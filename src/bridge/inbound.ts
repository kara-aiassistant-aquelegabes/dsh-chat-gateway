/**
 * Inbound records become chat turns.
 *
 * Duplicate suppression, identity resolution, commands, question answers,
 * pause state, group policy and the final agent follow-up each keep their
 * ordering and log lines from the original bridge.
 */

import { tunables } from '../config-loader.js';
import { anyGroupSenderAllowed, groupFor, routeForAny } from '../config.js';
import { decideInbound } from '../groups.js';
import { dmSessionId, groupSessionId } from '../keys.js';
import { formatModel, resolveModel } from '../models.js';
import { renderTemplate } from '../messages.js';
import { acquireTurn, countTurns, isPaused, sessionForChat, setLastDm } from '../state.js';
import { maskPhone } from '../text.js';
import { sessionTitleText } from '../titles.js';
import { parseCommand } from './commands.js';
import { quotedSessionFor } from './quote.js';
import type { BridgeState } from '../bridge.js';
import type { InboundDecision } from '../groups.js';
import type { AskApi } from './ask.js';
import type { Commands } from './commands.js';
import type { AgentEntry, ChatHooks, InboundRecord, ResolvedConfig } from '../types.js';

/** Inbound handling bound to one bridge instance. */
export interface Inbound {
  handleInbound(record: InboundRecord): Promise<void>;
}

/** Chat identity facts resolved for one inbound record. */
interface ChatContext {
  readonly kind: 'dm' | 'group';
  readonly senderIdentities: string[];
  readonly chatIdentities: string[];
  readonly canonicalUser: string;
  readonly boundSessionId: string;
  readonly sessionId: string;
  readonly quoted: boolean;
}

/** Drop a repeated message id inside the duplicate window. */
function duplicateDelivery(state: BridgeState, record: InboundRecord): boolean {
  // WhatsApp delivers the same message more than once in practice; the message
  // id is the only stable identity, so it is the key.
  const messageId = record.key?.id ? String(record.key.id) : '';
  if (!messageId) return false;
  const seen = state.delivered.get(messageId);
  if (seen !== undefined && Date.now() - seen < tunables.bridge.duplicateWindowMs) {
    state.log(`duplicate delivery ${messageId} ignored`);
    return true;
  }
  state.delivered.set(messageId, Date.now());
  if (state.delivered.size > tunables.bridge.deliveryCacheEntries) {
    const cutoff = Date.now() - tunables.bridge.duplicateWindowMs;
    for (const [key, at] of state.delivered) if (at < cutoff) state.delivered.delete(key);
  }
  return false;
}

/** Drop the same chat and text arriving under a different message id. */
function duplicateContent(state: BridgeState, record: InboundRecord): boolean {
  const contentKey = `${record.chatUser}:${String(record.text ?? '').trim()}`;
  if (contentKey.length <= 1) return false;
  const seenContent = state.recentContent.get(contentKey);
  if (seenContent !== undefined && Date.now() - seenContent < tunables.bridge.contentWindowMs) {
    state.log(`duplicate content from ${record.chatUser} ignored`);
    return true;
  }
  state.recentContent.set(contentKey, Date.now());
  if (state.recentContent.size > tunables.bridge.deliveryCacheEntries) {
    const cutoff = Date.now() - tunables.bridge.contentWindowMs;
    for (const [key, at] of state.recentContent) if (at < cutoff) state.recentContent.delete(key);
  }
  return false;
}

/** Resolve the canonical chat identity and session id, and remember the inbound target. */
function resolveChatContext(state: BridgeState, snapshot: ResolvedConfig, record: InboundRecord): ChatContext {
  const kind: 'dm' | 'group' = record.group ? 'group' : 'dm';
  const senderIdentities = record.senderIdentities ?? [record.senderUser];
  const chatIdentities = record.chatIdentities ?? [record.chatUser];
  // The session is keyed by the canonical identity the configuration names, so
  // a person keeps one conversation whichever addressing form arrived.
  const canonicalUser = record.group
    ? groupFor(snapshot, chatIdentities)?.user ?? record.chatUser
    : routeForAny(snapshot, senderIdentities)?.user ?? record.senderUser;
  const baseSessionId = record.group ? groupSessionId(canonicalUser) : dmSessionId(canonicalUser);
  // A rotated id survives the process: `/new` writes it to the state file.
  const boundSessionId =
    state.sessionVariants.get(canonicalUser) ?? sessionForChat(state.stateFile(), canonicalUser) ?? baseSessionId;
  return { kind, senderIdentities, chatIdentities, canonicalUser, boundSessionId, sessionId: boundSessionId, quoted: false };
}

/** Remember the last chat an authorized direct route wrote from. */
function storeLastDm(state: BridgeState, canonicalUser: string, record: InboundRecord): void {
  try {
    setLastDm(state.stateFile(), canonicalUser, record.chatJid);
  } catch (error) {
    state.log(`last chat for ${canonicalUser} could not be stored: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Tell a direct chat once that the channel is paused; returns true when handled. */
async function handlePaused(
  state: BridgeState,
  record: InboundRecord,
  snapshot: ResolvedConfig,
  sessionId: string,
  canonicalUser: string,
  kind: 'dm' | 'group',
): Promise<boolean> {
  if (!isPaused(state.stateFile())) return false;
  if (!record.group && !state.pausedNotice.has(canonicalUser)) {
    state.pausedNotice.add(canonicalUser);
    await state.send(record.chatJid, renderTemplate(snapshot.messages.paused, { session: sessionId, chat: canonicalUser }));
  }
  state.log(`${kind} ${record.chatJid} ignored: channel paused`);
  return true;
}

/** Leave an unauthorized group once, logging any failure. */
async function leaveGroup(state: BridgeState, record: InboundRecord): Promise<void> {
  if (state.leftGroups.has(record.chatJid)) return;
  state.leftGroups.add(record.chatJid);
  state.log(`leaving unauthorized group ${record.chatJid}`);
  try {
    await state.driver.leaveGroup(record.chatJid);
  } catch (error) {
    state.log(`groupLeave failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Log one ignored message with the mention fields that explain a quiet-hours miss. */
function logIgnored(
  state: BridgeState,
  record: InboundRecord,
  kind: 'dm' | 'group',
  decision: InboundDecision,
  ownIdentities: readonly string[],
): void {
  const detail =
    decision.mention === undefined
      ? ''
      : ` (mention=${decision.mention}, mentioned=${decision.mentionedCount ?? 0}, own=${ownIdentities.join('|') || 'unknown'})`;
  state.log(`${kind} ${record.chatJid} ignored: ${decision.reason}${detail}`);
}

/** Act on a refuse, leave or ignore decision; returns true when the message stops here. */
async function applyDecision(
  state: BridgeState,
  record: InboundRecord,
  snapshot: ResolvedConfig,
  kind: 'dm' | 'group',
  decision: InboundDecision,
  ownIdentities: readonly string[],
): Promise<boolean> {
  if (decision.action === 'refuse') {
    state.log(`${kind} ${record.chatUser} refused: ${decision.reason}`);
    await state.send(record.chatJid, renderTemplate(snapshot.messages.refusal, { chat: record.senderUser }));
    return true;
  }
  if (decision.action === 'leave') {
    await leaveGroup(state, record);
    return true;
  }
  if (decision.action === 'ignore') {
    logIgnored(state, record, kind, decision, ownIdentities);
    return true;
  }
  return false;
}

/** Hooks the runtime calls on the live agent of this chat. */
function buildHooks(state: BridgeState, sessionId: string): ChatHooks {
  return {
    react: async (emoji: string) => {
      const target = state.lastInbound.get(sessionId);
      if (!target || !emoji) return false;
      return state.driver.sendReaction(target.jid, target.key, emoji);
    },
  };
}

/** Queue one user message on the agent and mark the turn as a chat turn. */
async function queueFollowup(
  state: BridgeState,
  snapshot: ResolvedConfig,
  record: InboundRecord,
  context: ChatContext,
  agent: AgentEntry,
): Promise<boolean> {
  const { canonicalUser, sessionId } = context;
  const prefix = record.group ? state.groupContext(canonicalUser, snapshot.group.contextMessages) : '';
  const body = `${prefix}${record.text}`.trim() || record.text;
  try {
    const message = await state.runtime.buildUserMessage(body, record.media);
    agent.followup(message);
    // From here until `turn/end`, this turn answers in the chat that started it,
    // with the whole reply, even for a session bound by `/set-session`.
    state.chatTurns.add(sessionId);
    if (agent.sessionId && agent.sessionId !== sessionId) state.chatTurns.add(agent.sessionId);
    return true;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    state.log(`turn for ${sessionId} failed to queue: ${reason}`);
    await state.send(
      record.chatJid,
      renderTemplate(snapshot.messages.turnFailed, { session: sessionId, chat: record.chatUser ?? record.chatJid, reason }),
    );
    return false;
  }
}

/** Ensure the agent for this chat and start its turn. */
async function startTurn(
  state: BridgeState,
  snapshot: ResolvedConfig,
  record: InboundRecord,
  context: ChatContext,
  decision: InboundDecision,
): Promise<void> {
  const { canonicalUser, sessionId, kind } = context;
  const label = record.group ? '' : snapshot.routeByUser.get(record.senderUser)?.label ?? '';
  const hooks = buildHooks(state, sessionId);
  const selection = resolveModel({
    override: state.modelOverrides.get(canonicalUser) ?? null,
    configured: snapshot.defaultModel ?? null,
    allowed: snapshot.allowedModels ?? [],
    hostDefault: state.runtime.hostDefault?.() ?? null,
  });
  // The session is named from the date, the chat and its id.
  const title = sessionTitleText({ jid: record.chatJid, sessionId, timeZone: snapshot.sessionTitleZone });
  /** Compute the title for the id the agent actually landed on. */
  const titleFor = (id: string) => sessionTitleText({ jid: record.chatJid, sessionId: id, timeZone: snapshot.sessionTitleZone });
  const opened = context.quoted
    ? state.runtime.ensureQuotedAgent(sessionId, { kind, hooks })
    : state.runtime.ensureAgent(sessionId, { preset: decision.preset, label, kind, hooks, selection, title, titleFor });
  const agent = await opened
    .catch(async (error) => {
      // One chat's failure: log it, tell the chat, keep the channel alive.
      const reason = error instanceof Error ? error.message : String(error);
      state.log(`agent for ${sessionId} could not start: ${reason}`);
      await state.send(
        record.chatJid,
        renderTemplate(snapshot.messages.turnFailed, { session: sessionId, chat: record.chatUser ?? record.chatJid, reason }),
      );
      return null;
    });
  if (!agent) return;

  // The agent may have landed on a different id (a stuck session moves to `#2`).
  if (agent.sessionId && agent.sessionId !== sessionId) {
    state.lastInbound.set(agent.sessionId, { jid: record.chatJid, key: record.key });
    state.log(`session ${sessionId} is running as ${agent.sessionId}`);
  }
  if (!(await queueFollowup(state, snapshot, record, context, agent))) return;
  if (record.group) state.remember(canonicalUser, record.senderUser, record.text, snapshot.group.contextMessages);
  state.log(`${kind} turn started: session=${sessionId} preset=${decision.preset} model=${formatModel(selection) || 'host default'}`);
}

/** Handle one inbound WhatsApp record end to end. */
export async function handleInbound(
  state: BridgeState,
  record: InboundRecord,
  commands: Commands,
  askApi: AskApi,
): Promise<void> {
  const snapshot = state.getSnapshot();
  if (!snapshot.enabled) return;
  if (duplicateDelivery(state, record)) return;
  if (duplicateContent(state, record)) return;

  const chatContext = resolveChatContext(state, snapshot, record);
  const { kind, senderIdentities, chatIdentities, canonicalUser, sessionId } = chatContext;

  const command = parseCommand(record.text);
  const isAuthorizedSender = record.group
    ? anyGroupSenderAllowed(groupFor(snapshot, chatIdentities), senderIdentities)
    : Boolean(routeForAny(snapshot, senderIdentities) || snapshot.defaultDmPreset);
  if (command && isAuthorizedSender) {
    await commands.handleCommand(record, sessionId, command, snapshot, canonicalUser);
    return;
  }

  // Where a question sent by another session has to land; kept in the state file.
  if (!record.group && isAuthorizedSender) storeLastDm(state, canonicalUser, record);
  const quotedSession = quotedSessionFor(state, record);
  // A reply to an open question answers another session's turn, not this chat's.
  if (!quotedSession && !record.group && (await askApi.captureAnswer(record))) return;
  if (await handlePaused(state, record, snapshot, sessionId, canonicalUser, kind)) return;

  const status = state.driver.status();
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
    turnsThisHour: record.group ? countTurns(state.stateFile(), record.chatJid, new Date()) : 0,
  });
  if (await applyDecision(state, record, snapshot, kind, decision, status.ownIdentities ?? [])) return;

  if (record.group) {
    const counter = acquireTurn(state.stateFile(), record.chatJid, new Date(), snapshot.group.maxTurnsPerHour);
    if (!counter.allowed) {
      state.log(`group turn blocked: hourly limit reached (${counter.count})`);
      return;
    }
  }
  const targetContext: ChatContext =
    quotedSession && quotedSession !== sessionId ? { ...chatContext, sessionId: quotedSession, quoted: true } : chatContext;
  state.lastInbound.set(targetContext.sessionId, { jid: record.chatJid, key: record.key });
  if (targetContext.quoted) {
    state.log(`quoted reply from ${maskPhone(record.chatJid)} routed to session ${targetContext.sessionId}`);
  }
  await startTurn(state, snapshot, record, targetContext, decision);
}

/** Build the inbound handler bound to one bridge instance. */
export function createInbound(state: BridgeState, commands: Commands, askApi: AskApi): Inbound {
  return {
    handleInbound: (record) => handleInbound(state, record, commands, askApi),
  };
}
