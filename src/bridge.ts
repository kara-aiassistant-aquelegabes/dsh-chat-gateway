/**
 * The bridge: inbound WhatsApp records become DSH turns, and DSH session
 * events become WhatsApp messages.
 *
 * This module owns the per-chat maps and sequences the submodules; delivery,
 * commands, inbound handling and questions each live in their own file.
 */

import { dirname, join } from 'node:path';
import { groupFor } from './config.js';
import { deriveOutbound } from './derive.js';
import { parseGatewaySessionId } from './keys.js';
import { renderTemplate } from './messages.js';
import { setSessionForChat } from './state.js';
import { composeTurnSummary } from './summary.js';
import { createAsk } from './bridge/ask.js';
import { createCommands } from './bridge/commands.js';
import { createDelivery } from './bridge/delivery.js';
import { createInbound } from './bridge/inbound.js';
import { sendToRegistered } from './bridge/send.js';
import type {
  AskAnswer,
  AskQuestionOption,
  BridgeOptions,
  ChatBridge,
  ChatRuntime,
  DriverFacade,
  InboundRecord,
  MessageKey,
  ModelSelection,
  ResolvedConfig,
} from './types.js';

export { parseCommand } from './bridge/commands.js';

/** One question waiting in a chat for the operator's answer. */
export interface PendingQuestion {
  readonly keys: MessageKey[];
  readonly options: AskQuestionOption[];
  readonly multiSelect: boolean;
  finish(value: AskAnswer): void;
}

/** A session that reports its turn summary to a chat after asking there. */
export interface BridgeEntry {
  readonly jid: string;
  readonly until: number;
  readonly label: string;
  texts: string[];
}

/** The inbound message a chat session last answered to. */
export interface InboundTarget {
  readonly jid: string;
  readonly key: MessageKey;
}

/** One recent group message kept as context for the next turn. */
export interface HistoryEntry {
  readonly who: string;
  readonly text: string;
}

/** Per-chat maps and services shared by the bridge submodules. */
export interface BridgeShared {
  readonly getSnapshot: () => ResolvedConfig;
  readonly runtime: ChatRuntime;
  readonly driver: DriverFacade;
  readonly log: (text: string) => void;
  readonly lastInbound: Map<string, InboundTarget>;
  readonly history: Map<string, HistoryEntry[]>;
  readonly leftGroups: Set<string>;
  readonly pausedNotice: Set<string>;
  readonly delivered: Map<string, number>;
  readonly recentContent: Map<string, number>;
  readonly unroutable: Set<string>;
  readonly sentRecently: Map<string, number>;
  readonly modelOverrides: Map<string, ModelSelection | null>;
  readonly sessionVariants: Map<string, string>;
  readonly pendingQuestions: Map<string, PendingQuestion[]>;
  readonly bridged: Map<string, BridgeEntry>;
  readonly chatTurns: Set<string>;
}

/** Shared state plus the helpers every bridge step calls. */
export interface BridgeState extends BridgeShared {
  readonly stateFile: () => string;
  readonly rotateSession: (canonicalUser: string, currentId: string) => string;
  readonly send: (jid: string, text: string) => Promise<boolean>;
  readonly remember: (groupChatUser: string, senderUser: string, text: string, limit: number) => void;
  readonly groupContext: (groupChatUser: string, limit: number) => string;
  readonly pendingFor: (chatJid: string) => PendingQuestion[] | null;
  readonly removePending: (chatJid: string, entry: PendingQuestion) => void;
}

/**
 * Create the bridge.
 *
 * @param options current resolved config, runtime, WhatsApp driver and logger
 */
export function createBridge({ getSnapshot, runtime, driver, log }: BridgeOptions): ChatBridge {
  const lastInbound = new Map<string, InboundTarget>();
  const history = new Map<string, HistoryEntry[]>();
  const leftGroups = new Set<string>();
  const pausedNotice = new Set<string>();
  /** Message ids already handled, with the time they were seen. */
  const delivered = new Map<string, number>();
  /** Recent chat plus text pairs, for the duplicate that changes the message id. */
  const recentContent = new Map<string, number>();
  /** Sessions already reported as having no reply target, to keep the log short. */
  const unroutable = new Set<string>();
  /** Recent jid plus text pairs already delivered, to keep one bubble per answer. */
  const sentRecently = new Map<string, number>();
  /** Per-chat model chosen with `/model`, keyed by the canonical chat user. */
  const modelOverrides = new Map<string, ModelSelection | null>();
  /** Session id a chat is currently using, when `/new` rotated it away from the base id. */
  const sessionVariants = new Map<string, string>();
  /** Questions waiting for an answer, keyed by the chat they were sent to. */
  const pendingQuestions = new Map<string, PendingQuestion[]>();
  /** Sessions whose turn reports to a chat because a question was asked there. */
  const bridged = new Map<string, BridgeEntry>();
  /** Sessions running a turn that an inbound chat message started. */
  const chatTurns = new Set<string>();

  /** State file follows the credential directory, so it moves with it. */
  const stateFile = (): string => join(dirname(getSnapshot().authDir), 'state.json');

  const shared: BridgeShared = {
    getSnapshot,
    runtime,
    driver,
    log,
    lastInbound,
    history,
    leftGroups,
    pausedNotice,
    delivered,
    recentContent,
    unroutable,
    sentRecently,
    modelOverrides,
    sessionVariants,
    pendingQuestions,
    bridged,
    chatTurns,
  };
  const delivery = createDelivery(shared);

  /**
   * Give a chat a fresh session id.
   *
   * DSH resumes a stored session when the id matches, so ending a conversation
   * means changing the id; the suffix stays inside the last segment.
   */
  function rotateSession(canonicalUser: string, currentId: string): string {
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

  const state: BridgeState = {
    ...shared,
    stateFile,
    rotateSession,
    send: delivery.send,
    remember: delivery.remember,
    groupContext: delivery.groupContext,
    pendingFor: delivery.pendingFor,
    removePending: delivery.removePending,
  };
  const commands = createCommands(state);
  const askApi = createAsk(state);
  const inbound = createInbound(state, commands, askApi);

  /**
   * Send the one message a finished bridged turn leaves in the chat.
   *
   * The phone gets the block the model marked as its summary, or a short cut of
   * the reply; the whole reply stays in the interface the session belongs to.
   */
  async function flushSummary(sessionId: string, jid: string): Promise<void> {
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
    let body = label ? `*${label}*\n${summary.text}` : summary.text;
    if (summary.withheld) {
      const rendered = renderTemplate(snapshot.messages.turnSummary, { session: label, summary: summary.text });
      body = label ? rendered : rendered.replace(/^\s*\n+/, '');
    }
    log(`summary from ${sessionId} to ${jid}: ${summary.text.length} chars (${summary.mode}, withheld=${summary.withheld})`);
    await delivery.send(jid, body);
  }

  /** Subscribe the outbound event handler that turns session events into chat messages. */
  function wire(): void {
    runtime.onSessionEvent((sessionId, event) => {
      const parsed = parseGatewaySessionId(sessionId);
      const bridge = parsed ? null : bridged.get(sessionId) ?? null;
      if (bridge && bridge.until < Date.now()) bridged.delete(sessionId);
      const live = bridge && bridge.until >= Date.now() ? bridge : null;
      // A turn an inbound chat message started answers in that chat with the
      // whole reply; a session that only asked a question reports the summary.
      const fromChat = chatTurns.has(sessionId) ? lastInbound.get(sessionId)?.jid ?? null : null;
      const summaryTurn = !fromChat && live !== null && getSnapshot().bridgeReply !== 'full';
      const target = fromChat
        ? { jid: fromChat, summary: false }
        : live
          ? { jid: live.jid, summary: summaryTurn }
          : parsed
            ? { jid: lastInbound.get(sessionId)?.jid ?? null, summary: false }
            : null;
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
            void delivery.send(target.jid, action.text);
          }
        } else if (action.kind === 'tool') {
          log(`${sessionId} tool ${action.label}`);
        }
      }
    });
  }

  /** Whether a group is authorized, for the join handler. */
  function isKnownGroup(groupJid: string): boolean {
    const chatIdentities = [String(groupJid ?? '').split('@')[0]?.split(':')[0] ?? ''];
    return groupFor(getSnapshot(), chatIdentities) !== null;
  }

  /** Whether a group outside the allowlist should be left instead of ignored. */
  function shouldLeaveForeignGroups(): boolean {
    return getSnapshot().group.foreign === 'leave';
  }

  return {
    handleInbound: inbound.handleInbound,
    wire,
    send: delivery.send,
    sendToRegistered: (input) => sendToRegistered(state, input),
    ask: askApi.ask,
    isKnownGroup,
    shouldLeaveForeignGroups,
  };
}
