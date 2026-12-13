/**
 * The bridge: inbound WhatsApp records become DSH turns, and DSH session
 * events become WhatsApp messages.
 *
 * All policy is delegated to `groups.js`, all delivery to the driver, and all
 * agent composition to `runtime.js`. This module only sequences them, keeps
 * the per-chat context ring and answers the chat commands.
 */

import { dirname, join } from 'node:path';
import { anyGroupSenderAllowed, groupFor, routeForAny } from './config.js';
import { deriveOutbound } from './derive.js';
import { decideInbound } from './groups.js';
import { dmSessionId, groupSessionId, jidForSession, parseGatewaySessionId } from './keys.js';
import { renderTemplate } from './messages.js';
import { composeTurnSummary } from './summary.js';
import { defaultZone, sessionTitleText } from './titles.js';
import { chooseModel, formatModel, parseModel, resolveModel } from './models.js';
import {
  acquireTurn,
  countTurns,
  isPaused,
  lastAskerFor,
  lastDmFor,
  sessionForChat,
  sessionMenuFor,
  setLastAsker,
  setLastDm,
  setPaused,
  setSessionForChat,
  setSessionMenu,
} from './state.js';
import { chunkText, maskPhone, plainForChat, splitSections } from './text.js';
import { describeAnswer, fillTemplate, parseAnswer, questionTexts, renderQuestion } from './questions.js';

/** Split a command line into its verb and argument. */
export function parseCommand(text) {
  const value = String(text ?? '').trim();
  if (!value.startsWith('/')) return null;
  const space = value.indexOf(' ');
  const verb = (space === -1 ? value : value.slice(0, space)).toLowerCase();
  const argument = space === -1 ? '' : value.slice(space + 1).trim();
  return { verb, argument };
}

/** How long a message id stays in the duplicate filter. */
const DUPLICATE_WINDOW_MS = 5 * 60 * 1000;
/** Cap of the duplicate filter, so a long-running process cannot grow it forever. */
const DELIVERY_CACHE = 500;
/** How long the same chat and text counts as a duplicate, in milliseconds. */
const CONTENT_WINDOW_MS = 1500;
/** How long the same text to the same chat counts as an outbound duplicate. */
const OUTBOUND_WINDOW_MS = 2000;
/** How long a session keeps reporting a chat after asking a question there. */
const BRIDGE_TTL_MS = 60 * 60 * 1000;
/** How many sessions `/sessions` prints, and `/set-session <n>` accepts. */
const SESSION_MENU_SIZE = 8;
/** How long the printed numbering stays valid, so a stale number is refused. */
const SESSION_MENU_TTL_MS = 10 * 60 * 1000;

/**
 * Create the bridge.
 *
 * @param {object} options
 * @param {() => object} options.getSnapshot current resolved config
 * @param {object} options.runtime result of createRuntime
 * @param {object} options.driver WhatsApp driver facade
 * @param {(text: string) => void} options.log
 */
export function createBridge({ getSnapshot, runtime, driver, log }) {
  const lastInbound = new Map();
  const history = new Map();
  const leftGroups = new Set();
  const pausedNotice = new Set();
  /** Message ids already handled, with the time they were seen. */
  const delivered = new Map();
  /** Recent chat plus text pairs, for the duplicate that changes the message id. */
  const recentContent = new Map();
  /** Sessions already reported as having no reply target, to keep the log short. */
  const unroutable = new Set();
  /** Recent jid plus text pairs already delivered, to keep one bubble per answer. */
  const sentRecently = new Map();
  /** Per-chat model chosen with `/model`, keyed by the canonical chat user. */
  const modelOverrides = new Map();
  /**
   * Session id a chat is currently using, when `/new` rotated it away from the
   * base id. Keyed by the canonical chat user.
   */
  const sessionVariants = new Map();
  /**
   * Questions waiting for an answer, keyed by the chat they were sent to.
   *
   * A reply quoting the question message answers that one; with a single
   * question open, any message from the chat answers it.
   */
  const pendingQuestions = new Map();
  /**
   * Sessions whose turn reports to a chat because a question was asked there.
   * The entry lives until the turn ends, so the summary of the turn reaches the
   * phone that answered the question.
   */
  const bridged = new Map();
  /**
   * Sessions running a turn that an inbound chat message started.
   *
   * A chat bound with `/set-session` to a session that is not a gateway chat has
   * no id shape to route by, so the turn itself says where the answer goes and
   * whether it keeps the whole reply.
   */
  const chatTurns = new Set();

  /**
   * Give a chat a fresh session id.
   *
   * DSH resumes a stored session when the id matches, so ending a conversation
   * means changing the id; otherwise the next message reopens the same one and
   * nothing new appears in the session list. The suffix stays inside the last
   * segment so the id keeps its four-part shape.
   */
  function rotateSession(canonicalUser, currentId) {
    const next = `${currentId}-${Date.now().toString(36)}`;
    sessionVariants.set(canonicalUser, next);
    try {
      setSessionForChat(stateFile(), canonicalUser, next);
    } catch (error) {
      log(`session rotation for ${canonicalUser} could not be stored: ${error instanceof Error ? error.message : String(error)}`);
    }
    lastInbound.delete(currentId);
    log(`session for ${canonicalUser} rotated to ${next}`);
    return next;
  }

  /** State file follows the credential directory, so it moves with it. */
  const stateFile = () => join(dirname(getSnapshot().authDir), 'state.json');

  function remember(groupChatUser, senderUser, text, limit) {
    const list = history.get(groupChatUser) ?? [];
    list.push({ who: senderUser, text: String(text ?? '').slice(0, 500) });
    while (list.length > Math.max(1, limit)) list.shift();
    history.set(groupChatUser, list);
  }

  function groupContext(groupChatUser, limit) {
    const list = history.get(groupChatUser) ?? [];
    if (limit <= 0 || list.length === 0) return '';
    const lines = list.slice(-limit).map((entry) => `${entry.who}: ${entry.text}`);
    return `[Contexto do grupo, últimas ${lines.length} mensagens]\n${lines.join('\n')}\n[Fim do contexto]\n\n`;
  }

  async function send(jid, text) {
    // One bubble per answer, even when two sessions race for the same chat: a
    // session owned by the host can run its own turn for the same message, so the
    // same text would otherwise be delivered twice.
    const key = `${jid}:${String(text ?? '').trim()}`;
    const last = sentRecently.get(key);
    if (last !== undefined && Date.now() - last < OUTBOUND_WINDOW_MS) {
      log(`outbound duplicate to ${jid} suppressed`);
      return false;
    }
    sentRecently.set(key, Date.now());
    if (sentRecently.size > DELIVERY_CACHE) {
      const cutoff = Date.now() - OUTBOUND_WINDOW_MS;
      for (const [entry, at] of sentRecently) if (at < cutoff) sentRecently.delete(entry);
    }

    // A long answer is delivered as its sections, one WhatsApp message each: a
    // wall of text reads as noise in a chat, and separate bubbles are how the
    // conversation is read on the phone. `---` is the separator the channel note
    // asks the model to use.
    const sections = splitSections(plainForChat(text));
    for (const [index, section] of sections.entries()) {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, 350));
      for (const chunk of chunkText(section)) {
        try {
          await driver.sendText(jid, chunk);
        } catch (error) {
          log(`send to ${jid} failed: ${error instanceof Error ? error.message : String(error)}`);
          return false;
        }
      }
    }
    return sections.length > 0;
  }

  /** Questions still open in one chat. */
  function pendingFor(chatJid) {
    const list = pendingQuestions.get(chatJid);
    return Array.isArray(list) && list.length > 0 ? list : null;
  }

  function removePending(chatJid, entry) {
    const list = pendingQuestions.get(chatJid);
    if (!list) return;
    const index = list.indexOf(entry);
    if (index >= 0) list.splice(index, 1);
    if (list.length === 0) pendingQuestions.delete(chatJid);
  }

  /**
   * Read one inbound message as the answer to an open question.
   *
   * Consuming it here keeps the answer out of the chat session: the question was
   * asked by another session, and the reply belongs to that turn.
   *
   * @returns whether the message was consumed
   */
  async function captureAnswer(record) {
    const list = pendingFor(record.chatJid);
    if (!list) return false;
    const locale = getSnapshot().locale;
    const texts = questionTexts(locale);
    let entry = null;
    if (record.quotedId) {
      entry = list.find((item) => item.keys.some((key) => String(key?.id) === String(record.quotedId))) ?? null;
    }
    if (!entry && list.length === 1) entry = list[0];
    if (!entry) {
      await send(record.chatJid, fillTemplate(texts.several, { count: list.length }));
      return true;
    }
    const parsed = parseAnswer({ text: record.text, options: entry.options, multiSelect: entry.multiSelect, locale });
    if (parsed.error) {
      await send(record.chatJid, fillTemplate(texts.unreadable, { hint: texts.hint }));
      return true;
    }
    removePending(record.chatJid, entry);
    await send(record.chatJid, fillTemplate(texts.answered, { answer: describeAnswer(parsed) }));
    entry.finish({ answered: true, selected: parsed.selected, custom: parsed.custom, source: 'whatsapp' });
    return true;
  }

  /**
   * Ask the operator one question in the chat and wait for the answer.
   *
   * A session the gateway did not start has no inbound message to answer to, so
   * the target comes from `notifyRoute` and from the last chat that route wrote
   * from. The wait ends on the answer, on the timeout, or when the turn that
   * asked is cancelled.
   *
   * @param {object} input
   * @param {string} input.sessionId the session asking
   * @param {string} input.question the decision to make
   * @param {string} [input.detail]
   * @param {{label: string, description?: string}[]} [input.options]
   * @param {boolean} [input.multiSelect]
   * @param {number} [input.timeoutMinutes] shorter than the configured ceiling
   * @param {string} [input.session] display label of the asking session
   * @param {AbortSignal} [input.signal]
   * @returns {Promise<object>} the answer, or why there is none
   */
  async function ask({ sessionId, question, detail = '', options = [], multiSelect = false, timeoutMinutes, session, signal }) {
    const snapshot = getSnapshot();
    const locale = snapshot.locale;
    if (isPaused(stateFile())) {
      return { answered: false, error: 'the channel is paused; use /resume before asking' };
    }
    if (!snapshot.notifyRoute) {
      return { answered: false, error: 'notifyRoute is empty; set it to the route that should receive questions' };
    }
    const target = lastDmFor(stateFile(), snapshot.notifyRoute);
    if (!target) {
      return { answered: false, error: `route ${snapshot.notifyRoute} has not written to the channel yet; there is no chat to ask in` };
    }

    const body = plainForChat(
      renderQuestion({ question, detail, options, multiSelect, session: session || sessionId, locale }),
    );
    const keys = [];
    const chunks = chunkText(body);
    for (const [index, chunk] of chunks.entries()) {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, 350));
      let key = null;
      try {
        key = await driver.sendText(target, chunk);
      } catch (error) {
        return { answered: false, error: `the question could not be sent: ${error instanceof Error ? error.message : String(error)}` };
      }
      if (key?.id) keys.push(key);
    }
    if (keys.length === 0) return { answered: false, error: 'the WhatsApp socket is not connected' };

    const configured = snapshot.askTimeoutMinutes;
    const wanted = Number(timeoutMinutes);
    const minutes = Number.isFinite(wanted) && wanted > 0 ? Math.min(wanted, configured) : configured;

    // The asking session reports to this chat until its turn ends. What reaches
    // the phone is the summary composed at the end, never the reply itself: the
    // long answer belongs to the interface the session lives in. Texts already
    // kept by an earlier question of the same turn are preserved, so two
    // questions do not cost the first half of the summary.
    const prior = bridged.get(sessionId);
    bridged.set(sessionId, {
      jid: target,
      until: Date.now() + BRIDGE_TTL_MS,
      label: String(session || prior?.label || '').trim(),
      texts: prior && prior.until > Date.now() ? [...(prior.texts ?? [])] : [],
    });
    try {
      // What `/set-session last` binds: the session that just asked here.
      setLastAsker(stateFile(), snapshot.notifyRoute, sessionId);
    } catch (error) {
      log(`the session that asked could not be stored: ${error instanceof Error ? error.message : String(error)}`);
    }

    return await new Promise((resolve) => {
      let settled = false;
      let timer = null;
      const entry = { keys, options, multiSelect, finish };
      function finish(value) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        signal?.removeEventListener?.('abort', onAbort);
        removePending(target, entry);
        resolve(value);
      }
      /** Revoke the question bubbles, best effort, one call per sent chunk. */
      async function revoke() {
        for (const key of keys) {
          const removed = await driver.deleteMessage(target, key).catch(() => false);
          if (!removed) log(`question message ${key.id} could not be deleted from ${target}`);
        }
      }
      function onAbort() {
        // The turn was cancelled in the interface: the chat must not keep an
        // option list whose answer would land nowhere.
        void revoke().finally(() => finish({ answered: false, cancelled: true }));
      }
      /**
       * The chat waited long enough: the message is revoked and the question goes
       * back to the interface, where the session keeps waiting for an answer.
       * Deleting first keeps the chat from carrying an option list nobody can use.
       */
      async function expire() {
        if (settled) return;
        await revoke();
        bridged.delete(sessionId);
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
      const list = pendingQuestions.get(target) ?? [];
      list.push(entry);
      pendingQuestions.set(target, list);
    });
  }

  /** Short stamp for the session menu: `dd/MM HH:mm` in the configured zone. */
  function shortStamp(ms, timeZone) {
    if (!Number.isFinite(ms) || ms <= 0) return '';
    const zone = String(timeZone ?? '').trim() || defaultZone();
    try {
      return new Intl.DateTimeFormat('pt-BR', {
        timeZone: zone,
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(ms));
    } catch {
      return new Date(ms).toISOString().slice(5, 16).replace('T', ' ');
    }
  }

  /** One line of the session menu: when it was created and how to recognise it. */
  function sessionLabel(row, timeZone) {
    const id = String(row?.id ?? '');
    const parsed = parseGatewaySessionId(id);
    const name = parsed ? `chat ${parsed.user}` : id.replace(/^session-/, '').slice(0, 8);
    const stamp = shortStamp(Number(row?.createdAt) || 0, timeZone);
    return [stamp, name].filter(Boolean).join(' · ');
  }

  /**
   * Print the sessions a chat may be bound to, and remember the numbering.
   *
   * Ids are long, so the menu numbers them; `/set-session <n>` reads that
   * numbering from the state file instead of listing again. Only this chat's own
   * sessions and the ones the gateway did not name are listed: another number's
   * conversation is not this operator's to open.
   */
  async function showSessions(record, currentId, snapshot, canonicalUser) {
    const listed = (await runtime.listSessions?.({ limit: SESSION_MENU_SIZE * 2 })) ?? [];
    const rows = listed
      .filter((row) => {
        const parsed = parseGatewaySessionId(row.id);
        // The chat identity lives in the channel segment: a rotated DM session is
        // `chat:whatsapp:<user>:<user>-<stamp>`, so the last segment is not the
        // owner once `/new` has touched it.
        return !parsed || parsed.channel === canonicalUser;
      })
      .slice(0, SESSION_MENU_SIZE);
    const menu = rows.map((row, index) => `${index + 1}. ${sessionLabel(row, snapshot.sessionTitleZone)}`);
    try {
      setSessionMenu(stateFile(), canonicalUser, rows.map((row) => row.id));
    } catch (error) {
      log(`session menu could not be stored: ${error instanceof Error ? error.message : String(error)}`);
    }
    await send(
      record.chatJid,
      renderTemplate(snapshot.messages.sessionList, {
        session: currentId,
        chat: record.chatUser ?? record.chatJid,
        current: currentId || '(chat)',
        sessions: menu.length > 0 ? menu.join('\n') : '-',
      }),
    );
  }

  async function handleCommand(record, sessionId, command, snapshot, canonicalUser) {
    const chatJid = record.chatJid;
    const messages = snapshot.messages;
    const base = { session: sessionId, chat: record.chatUser ?? record.chatJid, command: command.verb };
    switch (command.verb) {
      case '/help':
        await send(chatJid, renderTemplate(messages.help, base));
        return true;
      case '/ping': {
        const status = driver.status();
        const groupEntry = record.group ? groupFor(snapshot, record.chatIdentities ?? [record.chatUser]) : null;
        const preset = record.group ? groupEntry?.preset : snapshot.routeByUser.get(record.senderUser)?.preset;
        await send(
          chatJid,
          renderTemplate(messages.ping, {
            ...base,
            connected_status: status.connected ? 'sim' : 'não',
            owned_number: status.ownUser ? maskPhone(status.ownUser) : 'desconhecido',
            preset: preset || 'não definido',
          }),
        );
        return true;
      }
      case '/model': {
        const argument = command.argument.trim();
        const allowed = snapshot.allowedModels ?? [];
        let options = allowed;
        if (options.length === 0) {
          const catalog = (await runtime.listModels?.()) ?? [];
          options = catalog.flatMap((entry) => entry.models.map((id) => `${entry.provider}/${id}`));
        }
        const active =
          formatModel(modelOverrides.get(record.chatUser)) || formatModel(snapshot.defaultModel) || 'host default';
        if (!argument) {
          const body = options.length > 0 ? options.map((id, index) => `${index + 1}. ${id}`).join('\n') : '(no model catalog available)';
          await send(chatJid, renderTemplate(messages.modelList, { ...base, active, models: body }));
          return true;
        }
        const choice = chooseModel(argument, options);
        if (choice && choice.kind === 'error') {
          await send(chatJid, renderTemplate(messages.modelError, { ...base, reason: choice.reason }));
          return true;
        }
        if (choice && choice.kind === 'set') {
          modelOverrides.set(record.chatUser, choice.selection);
          // The agent is bound to a model at creation, so it has to be rebuilt.
          await runtime.destroyAgent(sessionId);
          await send(chatJid, renderTemplate(messages.modelChanged, { ...base, model: formatModel(choice.selection) }));
          return true;
        }
        modelOverrides.delete(record.chatUser);
        await runtime.destroyAgent(sessionId);
        await send(chatJid, renderTemplate(messages.modelChanged, { ...base, model: 'host default' }));
        return true;
      }
      case '/new': {
        const destroyed = await runtime.destroyAgent(sessionId);
        // Disposing is not enough: the next message would resume the same stored
        // session, so `/new` would only look like a new conversation. Rotating
        // the id is what makes DSH show a new session in the list.
        const next = rotateSession(canonicalUser, sessionId);
        await send(chatJid, renderTemplate(destroyed ? messages.sessionReset : messages.sessionNone, { ...base, session: next }));
        return true;
      }
      case '/sessions':
        await showSessions(record, sessionId, snapshot, canonicalUser);
        return true;
      case '/set-session': {
        const argument = command.argument.trim();
        if (!argument) {
          // With no argument this is the same question as `/sessions`: which one am
          // I in, and which ones may I pick.
          await showSessions(record, sessionId, snapshot, canonicalUser);
          return true;
        }
        const lowered = argument.toLowerCase();
        if (lowered === 'off') {
          sessionVariants.delete(canonicalUser);
          try {
            setSessionForChat(stateFile(), canonicalUser, '');
          } catch (error) {
            log(`binding for ${canonicalUser} could not be cleared: ${error instanceof Error ? error.message : String(error)}`);
          }
          const back = record.group ? groupSessionId(canonicalUser) : dmSessionId(canonicalUser);
          log(`session for ${canonicalUser} bound back to its chat id`);
          await send(chatJid, renderTemplate(messages.sessionChanged, { ...base, session: back }));
          return true;
        }
        let wantedId = null;
        if (lowered === 'last') {
          wantedId = lastAskerFor(stateFile(), canonicalUser);
        } else if (/^\d+$/.test(argument)) {
          const menu = sessionMenuFor(stateFile(), canonicalUser);
          if (!menu || Date.now() - menu.at > SESSION_MENU_TTL_MS) {
            await send(chatJid, renderTemplate(messages.sessionUnknown, { ...base, session: `#${argument}` }));
            return true;
          }
          wantedId = menu.ids[Number(argument) - 1] ?? null;
        } else {
          wantedId = argument;
        }
        // The runtime answers null for an id it cannot open, including a session
        // created in another working directory: it knows its own root, and the
        // configured `workspace` is not it once `sessionGroup` names a subfolder.
        const target = wantedId ? await runtime.statSession?.(wantedId) : null;
        // A session of another chat is not this operator's to open: binding it
        // would hand one conversation's context to another number. The chat
        // identity is the channel segment, which `/new` never rewrites.
        const owner = target ? parseGatewaySessionId(target.id) : null;
        const ownChat = !owner || owner.channel === canonicalUser;
        if (!target || !ownChat) {
          log(`session binding for ${canonicalUser} refused: ${wantedId ?? '(none)'}`);
          await send(chatJid, renderTemplate(messages.sessionUnknown, { ...base, session: wantedId ?? argument }));
          return true;
        }
        sessionVariants.set(canonicalUser, target.id);
        try {
          setSessionForChat(stateFile(), canonicalUser, target.id);
        } catch (error) {
          log(`binding for ${canonicalUser} could not be stored: ${error instanceof Error ? error.message : String(error)}`);
        }
        log(`session for ${canonicalUser} bound to ${target.id}`);
        await send(chatJid, renderTemplate(messages.sessionChanged, { ...base, session: target.id }));
        return true;
      }
      case '/pause':
        setPaused(stateFile(), true);
        await send(chatJid, renderTemplate(messages.paused, base));
        return true;
      case '/resume':
        setPaused(stateFile(), false);
        pausedNotice.clear();
        await send(chatJid, renderTemplate(messages.resumed, base));
        return true;
      case '/send': {
        const target = command.argument.trim();
        if (!target) {
          await send(chatJid, renderTemplate(messages.sendUsage, base));
          return true;
        }
        try {
          await driver.sendFile(chatJid, target);
          log(`file ${target} sent to ${chatJid}`);
        } catch (error) {
          await send(
            chatJid,
            renderTemplate(messages.sendFailed, {
              ...base,
              path: target,
              error: error instanceof Error ? error.message : String(error),
            }),
          );
        }
        return true;
      }
      default:
        await send(chatJid, renderTemplate(messages.unknownCommand, base));
        return true;
    }
  }

  async function handleInbound(record) {
    const snapshot = getSnapshot();
    if (!snapshot.enabled) return;

    // WhatsApp delivers the same message more than once in practice (a retry, a
    // reconnect, a linked-device duplicate). Two deliveries used to start two
    // agents for one turn: one answered and the other fought over the session and
    // ended up lost. The message id is the only stable identity, so it is the key.
    const messageId = record.key?.id ? String(record.key.id) : '';
    if (messageId) {
      const seen = delivered.get(messageId);
      if (seen !== undefined && Date.now() - seen < DUPLICATE_WINDOW_MS) {
        log(`duplicate delivery ${messageId} ignored`);
        return;
      }
      delivered.set(messageId, Date.now());
      if (delivered.size > DELIVERY_CACHE) {
        const cutoff = Date.now() - DUPLICATE_WINDOW_MS;
        for (const [key, at] of delivered) if (at < cutoff) delivered.delete(key);
      }
    }

    // The same message can also arrive twice under different ids, once addressed
    // by the linked identity and once by the phone number, which is what the log
    // showed. Content is the only thing both deliveries share, so the second one
    // is dropped by the same chat plus the same text inside a short window.
    const contentKey = `${record.chatUser}:${String(record.text ?? '').trim()}`;
    if (contentKey.length > 1) {
      const seenContent = recentContent.get(contentKey);
      if (seenContent !== undefined && Date.now() - seenContent < CONTENT_WINDOW_MS) {
        log(`duplicate content from ${record.chatUser} ignored`);
        return;
      }
      recentContent.set(contentKey, Date.now());
      if (recentContent.size > DELIVERY_CACHE) {
        const cutoff = Date.now() - CONTENT_WINDOW_MS;
        for (const [key, at] of recentContent) if (at < cutoff) recentContent.delete(key);
      }
    }

    const kind = record.group ? 'group' : 'dm';
    const senderIdentities = record.senderIdentities ?? [record.senderUser];
    const chatIdentities = record.chatIdentities ?? [record.chatUser];
    // The session is keyed by the canonical identity the configuration names, so
    // a person keeps one conversation whichever addressing form arrived.
    const canonicalUser = record.group
      ? groupFor(snapshot, chatIdentities)?.user ?? record.chatUser
      : routeForAny(snapshot, senderIdentities)?.user ?? record.senderUser;
    const baseSessionId = record.group ? groupSessionId(canonicalUser) : dmSessionId(canonicalUser);
    // A rotated id survives the process: `/new` writes it to the state file, so a
    // restart resumes the session the operator is actually in instead of falling
    // back to the base id, which may belong to an older working directory.
    const sessionId = sessionVariants.get(canonicalUser) ?? sessionForChat(stateFile(), canonicalUser) ?? baseSessionId;
    lastInbound.set(sessionId, { jid: record.chatJid, key: record.key });

    const command = parseCommand(record.text);
    const isAuthorizedSender = record.group
      ? anyGroupSenderAllowed(groupFor(snapshot, chatIdentities), senderIdentities)
      : Boolean(routeForAny(snapshot, senderIdentities) || snapshot.defaultDmPreset);
    if (command && isAuthorizedSender) {
      await handleCommand(record, sessionId, command, snapshot, canonicalUser);
      return;
    }

    if (!record.group && isAuthorizedSender) {
      // Where a question sent by another session has to land. Kept in the state
      // file because the operator may not write anything after a restart.
      try {
        setLastDm(stateFile(), canonicalUser, record.chatJid);
      } catch (error) {
        log(`last chat for ${canonicalUser} could not be stored: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    // A reply to an open question is consumed here, before the channel policy:
    // it answers another session's turn, not this chat's conversation.
    if (!record.group && (await captureAnswer(record))) return;

    if (isPaused(stateFile())) {
      if (!record.group && !pausedNotice.has(canonicalUser)) {
        pausedNotice.add(canonicalUser);
        await send(record.chatJid, renderTemplate(snapshot.messages.paused, { session: sessionId, chat: canonicalUser }));
      }
      log(`${kind} ${record.chatJid} ignored: channel paused`);
      return;
    }

    const status = driver.status();
    const decision = decideInbound({
      snapshot,
      kind,
      chatUser: record.chatUser,
      senderUser: record.senderUser,
      chatIdentities,
      senderIdentities,
      ownUser: status.ownUser ?? '',
      ownIdentities: status.ownIdentities ?? [],
      text: record.text,
      mentioned: record.mentioned,
      replyToUser: record.replyToUser,
      now: new Date(),
      turnsThisHour: record.group ? countTurns(stateFile(), record.chatJid, new Date()) : 0,
    });

    if (decision.action === 'refuse') {
      log(`${kind} ${record.chatUser} refused: ${decision.reason}`);
      await send(record.chatJid, renderTemplate(snapshot.messages.refusal, { chat: record.senderUser }));
      return;
    }
    if (decision.action === 'leave') {
      if (!leftGroups.has(record.chatJid)) {
        leftGroups.add(record.chatJid);
        log(`leaving unauthorized group ${record.chatJid}`);
        try {
          await driver.leaveGroup(record.chatJid);
        } catch (error) {
          log(`groupLeave failed: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      return;
    }
    if (decision.action === 'ignore') {
      // The mention fields are the difference between "the message carried no
      // mention" and "the mention used an identity the bot did not recognise",
      // which is exactly what the quiet-hours miss needed and nobody could see.
      const detail =
        decision.mention === undefined
          ? ''
          : ` (mention=${decision.mention}, mentioned=${decision.mentionedCount ?? 0}, own=${(status.ownIdentities ?? []).join('|') || 'unknown'})`;
      log(`${kind} ${record.chatJid} ignored: ${decision.reason}${detail}`);
      return;
    }

    if (record.group) {
      const counter = acquireTurn(stateFile(), record.chatJid, new Date(), snapshot.group.maxTurnsPerHour);
      if (!counter.allowed) {
        log(`group turn blocked: hourly limit reached (${counter.count})`);
        return;
      }
    }

    const label = record.group ? '' : snapshot.routeByUser.get(record.senderUser)?.label ?? '';
    const hooks = {
      react: async (emoji) => {
        const target = lastInbound.get(sessionId);
        if (!target || !emoji) return false;
        return driver.sendReaction(target.jid, target.key, emoji);
      },
    };
    const selection = resolveModel({
      override: modelOverrides.get(canonicalUser) ?? null,
      configured: snapshot.defaultModel ?? null,
      allowed: snapshot.allowedModels ?? [],
      hostDefault: runtime.hostDefault?.() ?? null,
    });
    // The session is named from the date, the chat and its id, so the session
    // list shows which conversation each one is instead of the first message. The
    // id comes from the runtime, because a stuck session lands on a different one.
    const title = sessionTitleText({ jid: record.chatJid, sessionId, timeZone: snapshot.sessionTitleZone });
    const titleFor = (id) => sessionTitleText({ jid: record.chatJid, sessionId: id, timeZone: snapshot.sessionTitleZone });
    const agent = await runtime.ensureAgent(sessionId, { preset: decision.preset, label, kind, hooks, selection, title, titleFor }).catch(async (error) => {
      // A failure here used to reject out of the driver callback and take the
      // whole Web process down with "fatal load failure". It is one chat's
      // problem: log it, tell the chat, keep the channel alive.
      const reason = error instanceof Error ? error.message : String(error);
      log(`agent for ${sessionId} could not start: ${reason}`);
      await send(record.chatJid, renderTemplate(snapshot.messages.turnFailed, { session: sessionId, chat: record.chatUser ?? record.chatJid, reason }));
      return null;
    });
    if (!agent) return;

    // The agent may have landed on a different id than the one requested (a stuck
    // session moves the chat to `#2`). Its events carry that id, so the reply
    // target has to be registered under it as well, or every event is skipped for
    // "no inbound JID" and the answer never leaves.
    if (agent.sessionId && agent.sessionId !== sessionId) {
      lastInbound.set(agent.sessionId, { jid: record.chatJid, key: record.key });
      log(`session ${sessionId} is running as ${agent.sessionId}`);
    }

    const context = record.group ? groupContext(canonicalUser, snapshot.group.contextMessages) : '';
    const body = `${context}${record.text}`.trim() || record.text;
    try {
      const message = await runtime.buildUserMessage(body, record.media);
      agent.followup(message);
      // From here until `turn/end`, this turn answers in the chat that started it,
      // with the whole reply, even when the session is one the gateway did not
      // name (`/set-session`).
      chatTurns.add(sessionId);
      if (agent.sessionId && agent.sessionId !== sessionId) chatTurns.add(agent.sessionId);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      log(`turn for ${sessionId} failed to queue: ${reason}`);
      await send(record.chatJid, renderTemplate(snapshot.messages.turnFailed, { session: sessionId, chat: record.chatUser ?? record.chatJid, reason }));
      return;
    }
    if (record.group) remember(canonicalUser, record.senderUser, record.text, snapshot.group.contextMessages);
    log(`${kind} turn started: session=${sessionId} preset=${decision.preset} model=${formatModel(selection) || 'host default'}`);
  }

  /**
   * Send the one message a finished bridged turn leaves in the chat.
   *
   * The texts were kept here instead of being forwarded as they arrived. The
   * whole reply is written for the interface the session belongs to; the phone
   * gets the block the model marked as its summary, or a short cut of the reply.
   */
  async function flushSummary(sessionId, jid) {
    const entry = bridged.get(sessionId);
    bridged.delete(sessionId);
    if (!entry) return;
    const snapshot = getSnapshot();
    const summary = composeTurnSummary({ texts: entry.texts ?? [], maxChars: snapshot.summaryMaxChars });
    if (!summary.text) {
      log(`summary for ${sessionId} has nothing to send`);
      return;
    }
    const label = String(entry.label ?? '').trim();
    // A reply the chat did not receive in full gets the channel's own sentence
    // around the summary, so it never reads as a fragment cut out of a document.
    // A reply that already fits needs no wrapper at all.
    let body = label ? `*${label}*\n${summary.text}` : summary.text;
    if (summary.withheld) {
      const rendered = renderTemplate(snapshot.messages.turnSummary, { session: label, summary: summary.text });
      body = label ? rendered : rendered.replace(/^\s*\n+/, '');
    }
    log(`summary from ${sessionId} to ${jid}: ${summary.text.length} chars (${summary.mode}, withheld=${summary.withheld})`);
    await send(jid, body);
  }

  function wire() {
    runtime.onSessionEvent((sessionId, event) => {
      const parsed = parseGatewaySessionId(sessionId);
      const bridge = parsed ? null : bridged.get(sessionId) ?? null;
      if (bridge && bridge.until < Date.now()) bridged.delete(sessionId);
      const live = bridge && bridge.until >= Date.now() ? bridge : null;
      // A turn an inbound chat message started answers in that chat with the
      // whole reply, whatever the session id looks like: `/set-session` can bind
      // a chat to a session the gateway did not name. A session that only asked a
      // question reports the summary of its turn instead.
      const fromChat = chatTurns.has(sessionId) ? lastInbound.get(sessionId)?.jid ?? null : null;
      // The reply goes to the JID the inbound message actually arrived on.
      // A chat addressed by a WhatsApp linked identity (LID) is `<lid>@lid`, and
      // a JID rebuilt as `<lid>@s.whatsapp.net` is accepted by the send call but
      // never delivered, which is why commands answered and turns did not.
      // No inbound JID means this session was not the one the message arrived on:
      // sending anyway produced a bubble nobody received, so skip it. One line per
      // session is enough; every event type repeated the same warning.
      const summaryTurn = !fromChat && live && getSnapshot().bridgeReply !== 'full';
      const target = fromChat ? { jid: fromChat, summary: false } : live ? { jid: live.jid, summary: summaryTurn } : parsed ? { jid: lastInbound.get(sessionId)?.jid ?? null, summary: false } : null;
      if (!target?.jid) {
        if (!unroutable.has(sessionId)) {
          unroutable.add(sessionId);
          log(`${sessionId} has no inbound JID; its events are not sent to WhatsApp`);
        }
        return;
      }
      for (const action of deriveOutbound(event)) {
        if (action.kind === 'busy') {
          log(`${sessionId} turn start`);
          void driver.sendTyping(target.jid, 'composing');
        } else if (action.kind === 'idle') {
          log(`${sessionId} turn end`);
          void driver.sendTyping(target.jid, 'paused');
          chatTurns.delete(sessionId);
          if (target.summary) void flushSummary(sessionId, target.jid);
          else if (live) bridged.delete(sessionId);
        } else if (action.kind === 'text') {
          if (target.summary) {
            // Kept for the summary; nothing leaves the interface now.
            if (live) {
              live.texts.push(action.text);
              log(`${sessionId} reply kept in the interface: ${action.text.length} chars`);
            }
          } else {
            log(`${sessionId} reply ${action.text.length} chars to ${target.jid}: ${action.text.slice(0, 80)}`);
            void send(target.jid, action.text);
          }
        } else if (action.kind === 'tool') {
          log(`${sessionId} tool ${action.label}`);
        }
      }
    });
  }

  /** Whether a group is authorized, for the join handler. */
  function isKnownGroup(groupJid) {
    const chatIdentities = [String(groupJid ?? '').split('@')[0].split(':')[0]];
    return groupFor(getSnapshot(), chatIdentities) !== null;
  }

  /** Whether a group outside the allowlist should be left instead of ignored. */
  function shouldLeaveForeignGroups() {
    return getSnapshot().group.foreign === 'leave';
  }

  return { handleInbound, wire, send, ask, isKnownGroup, shouldLeaveForeignGroups };
}
