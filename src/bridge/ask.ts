/**
 * Questions asked through the channel: sending, answer capture, expiry and
 * cancellation of the pending question bubbles.
 *
 * A question from a session the gateway did not start lands in the last chat
 * the notify route wrote from; the answer belongs to that turn, never to the
 * chat conversation.
 */

import { tunables } from '../config-loader.js';
import { describeAnswer, fillTemplate, parseAnswer, questionTexts, renderQuestion } from '../questions.js';
import { isPaused, lastDmFor, setLastAsker } from '../state.js';
import { chunkText, plainForChat } from '../text.js';
import type { BridgeState, PendingQuestion } from '../bridge.js';
import type { AskAnswer, AskQuestionInput, InboundRecord, MessageKey } from '../types.js';

/** Question handling bound to one bridge instance. */
export interface AskApi {
  ask(input: AskQuestionInput): Promise<AskAnswer>;
  captureAnswer(record: InboundRecord): Promise<boolean>;
}

/**
 * Read one inbound message as the answer to an open question.
 *
 * Consuming it here keeps the answer out of the chat session: the question was
 * asked by another session, and the reply belongs to that turn.
 */
export async function captureAnswer(state: BridgeState, record: InboundRecord): Promise<boolean> {
  const list = state.pendingFor(record.chatJid);
  if (!list) return false;
  const locale = state.getSnapshot().locale;
  const texts = questionTexts(locale);
  let entry: PendingQuestion | null = null;
  if (record.quotedId) {
    entry = list.find((item) => item.keys.some((key) => String(key?.id) === String(record.quotedId))) ?? null;
  }
  if (!entry && list.length === 1) entry = list[0] ?? null;
  if (!entry) {
    await state.send(record.chatJid, fillTemplate(texts.several, { count: list.length }));
    return true;
  }
  const parsed = parseAnswer({ text: record.text, options: entry.options, multiSelect: entry.multiSelect, locale });
  if (parsed.error) {
    await state.send(record.chatJid, fillTemplate(texts.unreadable, { hint: texts.hint }));
    return true;
  }
  state.removePending(record.chatJid, entry);
  await state.send(record.chatJid, fillTemplate(texts.answered, { answer: describeAnswer(parsed) }));
  entry.finish({ answered: true, selected: parsed.selected, custom: parsed.custom, source: 'whatsapp' });
  return true;
}

/**
 * Ask the operator one question in the chat and wait for the answer.
 *
 * The target comes from `notifyRoute` and the last chat that route wrote from.
 * The wait ends on the answer, on the timeout, or when the turn is cancelled.
 */
export async function ask(
  state: BridgeState,
  { sessionId, question, detail = '', options = [], multiSelect = false, timeoutMinutes, session, signal }: AskQuestionInput,
): Promise<AskAnswer> {
  const snapshot = state.getSnapshot();
  const locale = snapshot.locale;
  if (isPaused(state.stateFile())) {
    return { answered: false, error: 'the channel is paused; use /resume before asking' };
  }
  if (!snapshot.notifyRoute) {
    return { answered: false, error: 'notifyRoute is empty; set it to the route that should receive questions' };
  }
  const found = lastDmFor(state.stateFile(), snapshot.notifyRoute);
  if (!found) {
    return {
      answered: false,
      error: `route ${snapshot.notifyRoute} has not written to the channel yet; there is no chat to ask in`,
    };
  }
  const target = found;

  const body = plainForChat(
    renderQuestion({ question, detail, options, multiSelect, session: session || sessionId, locale }),
  );
  const keys: MessageKey[] = [];
  const chunks = chunkText(body);
  for (const [index, chunk] of chunks.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, tunables.bridge.sectionDelayMs));
    let key: MessageKey | null = null;
    try {
      key = await state.driver.sendText(target, chunk);
    } catch (error) {
      return {
        answered: false,
        error: `the question could not be sent: ${error instanceof Error ? error.message : String(error)}`,
      };
    }
    if (key?.id) keys.push(key);
  }
  if (keys.length === 0) return { answered: false, error: 'the WhatsApp socket is not connected' };

  const configured = snapshot.askTimeoutMinutes;
  const wanted = Number(timeoutMinutes);
  const minutes = Number.isFinite(wanted) && wanted > 0 ? Math.min(wanted, configured) : configured;

  // The asking session reports to this chat until its turn ends. Texts already
  // kept by an earlier question of the same turn are preserved.
  const prior = state.bridged.get(sessionId);
  state.bridged.set(sessionId, {
    jid: target,
    until: Date.now() + tunables.bridge.bridgeTtlMs,
    label: String(session || prior?.label || '').trim(),
    texts: prior && prior.until > Date.now() ? [...(prior.texts ?? [])] : [],
  });
  try {
    // What `/set-session last` binds: the session that just asked here.
    setLastAsker(state.stateFile(), snapshot.notifyRoute, sessionId);
  } catch (error) {
    state.log(`the session that asked could not be stored: ${error instanceof Error ? error.message : String(error)}`);
  }

  return await new Promise<AskAnswer>((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const entry: PendingQuestion = { keys, options, multiSelect, finish };
    /** Finish the question once, clearing the timeout and the pending entry. */
    function finish(value: AskAnswer): void {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      signal?.removeEventListener?.('abort', onAbort);
      state.removePending(target, entry);
      resolve(value);
    }
    /** Revoke the question bubbles, best effort, one call per sent chunk. */
    async function revoke(): Promise<void> {
      for (const key of keys) {
        const removed = await state.driver.deleteMessage(target, key).catch(() => false);
        if (!removed) state.log(`question message ${key.id} could not be deleted from ${target}`);
      }
    }
    /** Cancel the chat question when the asking turn is aborted. */
    function onAbort(): void {
      void revoke().finally(() => finish({ answered: false, cancelled: true }));
    }
    /** Expire the question, revoke its bubbles and hand it back to the interface. */
    async function expire(): Promise<void> {
      if (settled) return;
      await revoke();
      state.bridged.delete(sessionId);
      finish({ answered: false, timedOut: true });
    }
    timer = setTimeout(() => {
      void expire();
    }, Math.round(minutes * 60 * 1000));
    timer.unref?.();
    if (signal) {
      if (signal.aborted) {
        onAbort();
        return;
      }
      signal.addEventListener('abort', onAbort, { once: true });
    }
    const list = state.pendingQuestions.get(target) ?? [];
    list.push(entry);
    state.pendingQuestions.set(target, list);
  });
}

/** Build the question API bound to one bridge instance. */
export function createAsk(state: BridgeState): AskApi {
  return {
    ask: (input) => ask(state, input),
    captureAnswer: (record) => captureAnswer(state, record),
  };
}
