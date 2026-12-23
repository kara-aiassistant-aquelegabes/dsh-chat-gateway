/**
 * Small durable state for the channel: pause flag, per-chat turn counters and
 * the pairing markers. Everything lives in one JSON file under the persisted
 * volume so a restart keeps the brake and the counters.
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { tunables } from './config-loader.js';
import { userFromJid } from './inbound.js';

/** Numbering `/sessions` printed for one chat. */
export interface SessionMenuEntry {
  readonly at: number;
  readonly ids: string[];
}

/** One outbound message linked to the session that sent it. */
export interface SentMessageLink {
  readonly session: string;
  readonly jid: string;
  readonly at: number;
}

/** One message id to record, before the timestamp is attached. */
export interface SentMessageRecord {
  readonly id: string;
  readonly jid: string;
  readonly session: string;
}

/** Shape of the persisted state file. */
export interface ChannelState {
  paused: boolean;
  turns: Record<string, number[]>;
  sessions: Record<string, string>;
  lastDm: Record<string, string>;
  lastAsker: Record<string, string>;
  sessionMenu: Record<string, SessionMenuEntry>;
  sentMessages: Record<string, SentMessageLink>;
  authInvalid: { reason: string; at: string } | null;
  pairingStartedAt: string | null;
}

/** Turn accounting result. */
export interface TurnResult {
  readonly allowed: boolean;
  readonly count: number;
}

/** Read one stored map, falling back to an empty one. */
function mapAt<T>(value: unknown): Record<string, T> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, T>) : {};
}

/** Read the state file, falling back to an empty state. */
export function readState(file: string): ChannelState {
  try {
    const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
    const root = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
    const authInvalid = root?.authInvalid;
    return {
      paused: Boolean(root?.paused),
      turns: mapAt<number[]>(root?.turns),
      sessions: mapAt<string>(root?.sessions),
      lastDm: mapAt<string>(root?.lastDm),
      lastAsker: mapAt<string>(root?.lastAsker),
      sessionMenu: mapAt<SessionMenuEntry>(root?.sessionMenu),
      sentMessages: mapAt<SentMessageLink>(root?.sentMessages),
      authInvalid:
        authInvalid === null || authInvalid === undefined ? null : (authInvalid as { reason: string; at: string }),
      pairingStartedAt: typeof root?.pairingStartedAt === 'string' ? root.pairingStartedAt : null,
    };
  } catch {
    // A missing or unreadable state file starts empty instead of breaking the channel.
    return {
      paused: false,
      turns: {},
      sessions: {},
      lastDm: {},
      lastAsker: {},
      sessionMenu: {},
      sentMessages: {},
      authInvalid: null,
      pairingStartedAt: null,
    };
  }
}

/** Replace the state file atomically. */
export function writeState(file: string, state: ChannelState): void {
  mkdirSync(dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(temporary, file);
}

/** Merge a patch into the state file and return the result. */
export function updateState(file: string, patch: Partial<ChannelState>): ChannelState {
  const next: ChannelState = { ...readState(file), ...patch };
  writeState(file, next);
  return next;
}

/** Drop turn timestamps outside the accounting window. */
export function pruneTurns(timestamps: unknown, now: Date, windowMs = tunables.state.turnWindowMs): number[] {
  const cutoff = now.getTime() - windowMs;
  const list = Array.isArray(timestamps) ? (timestamps as readonly unknown[]) : [];
  const recent: number[] = [];
  for (const value of list) {
    if (Number(value) > cutoff) recent.push(Number(value));
  }
  return recent;
}

/**
 * Count one turn for a chat when it is under the limit.
 * @returns `{ allowed, count }` where count is the number of turns in the window.
 */
export function acquireTurn(file: string, chatId: string, now: Date, limit: number): TurnResult {
  const state = readState(file);
  const existing = state.turns[chatId];
  const recent = pruneTurns(existing, now);
  if (recent.length >= limit) {
    if (recent.length !== (existing ?? []).length) {
      writeState(file, { ...state, turns: { ...state.turns, [chatId]: recent } });
    }
    return { allowed: false, count: recent.length };
  }
  recent.push(now.getTime());
  writeState(file, { ...state, turns: { ...state.turns, [chatId]: recent } });
  return { allowed: true, count: recent.length };
}

/** Count turns for a chat inside the window without recording one. */
export function countTurns(file: string, chatId: string, now: Date, windowMs = tunables.state.turnWindowMs): number {
  return pruneTurns(readState(file).turns[chatId], now, windowMs).length;
}

/** Set the pause flag. */
export function setPaused(file: string, paused: unknown): ChannelState {
  return updateState(file, { paused: Boolean(paused) });
}

/** Whether the channel is paused. */
export function isPaused(file: string): boolean {
  return Boolean(readState(file).paused);
}

/** Record that WhatsApp logged the device out, so the plugin stops retrying. */
export function markAuthInvalid(file: string, reason: unknown): ChannelState {
  return updateState(file, { authInvalid: { reason: String(reason ?? 'logged out'), at: new Date().toISOString() } });
}

/** Clear the logged-out marker after a successful pairing. */
export function clearAuthInvalid(file: string): ChannelState {
  return updateState(file, { authInvalid: null });
}

/** Whether the stored credential was invalidated by WhatsApp. */
export function isAuthInvalid(file: string): boolean {
  return Boolean(readState(file).authInvalid);
}

/** Record when the QR pairing started, for diagnostics. */
export function markPairingStarted(file: string): ChannelState {
  return updateState(file, { pairingStartedAt: new Date().toISOString() });
}

/** Session id a chat is currently using, when `/new` rotated it. */
export function sessionForChat(file: string, user: unknown): string | null {
  const sessions = readState(file).sessions;
  const value = sessions[String(user)];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Remember the session id a chat moved to, so a restart resumes it. */
export function setSessionForChat(file: string, user: unknown, sessionId: unknown): ChannelState {
  const state = readState(file);
  const sessions = { ...state.sessions };
  if (sessionId) sessions[String(user)] = String(sessionId);
  else delete sessions[String(user)];
  return updateState(file, { sessions });
}

/**
 * Remember the chat a route last wrote from.
 *
 * A question from a session the gateway did not start has no inbound message to
 * answer to, so the delivery target has to survive a restart: the operator may
 * not have written anything since the process came up.
 */
export function setLastDm(file: string, user: unknown, jid: unknown): ChannelState | null {
  const key = String(user ?? '').trim();
  const target = String(jid ?? '').trim();
  if (!key || !target) return null;
  const state = readState(file);
  const lastDm = { ...state.lastDm };
  if (lastDm[key] === target) return state;
  lastDm[key] = target;
  return updateState(file, { lastDm });
}

/** Last jid a route wrote from, or null when it never wrote. */
export function lastDmFor(file: string, user: unknown): string | null {
  const value = readState(file).lastDm[String(user ?? '').trim()];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Remember the session that last asked a question in a chat.
 *
 * `/set-session last` is the shortcut for the case the channel creates on its
 * own: a background session asks the operator, and the operator wants to keep
 * talking to that same session from the phone.
 */
export function setLastAsker(file: string, user: unknown, sessionId: unknown): ChannelState | null {
  const key = String(user ?? '').trim();
  const target = String(sessionId ?? '').trim();
  if (!key || !target) return null;
  const state = readState(file);
  const lastAsker = { ...state.lastAsker };
  if (lastAsker[key] === target) return state;
  lastAsker[key] = target;
  return updateState(file, { lastAsker });
}

/** Session that last asked in this chat, or null. */
export function lastAskerFor(file: string, user: unknown): string | null {
  const value = readState(file).lastAsker[String(user ?? '').trim()];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Store the numbering `/sessions` printed, so `/set-session 3` resolves the same
 * entry even when the store changes between the two commands.
 */
export function setSessionMenu(file: string, user: unknown, ids: unknown, now = new Date()): ChannelState | null {
  const key = String(user ?? '').trim();
  if (!key) return null;
  const state = readState(file);
  const menus = { ...state.sessionMenu };
  const source = Array.isArray(ids) ? (ids as readonly unknown[]) : [];
  const list = source.map((id) => String(id)).filter((id) => id.length > 0);
  menus[key] = { at: now.getTime(), ids: list };
  return updateState(file, { sessionMenu: menus });
}

/** Last menu printed in this chat, or null when there is none. */
export function sessionMenuFor(file: string, user: unknown): SessionMenuEntry | null {
  const value = readState(file).sessionMenu[String(user ?? '').trim()];
  if (!value || !Array.isArray(value.ids) || value.ids.length === 0) return null;
  return { at: Number(value.at) || 0, ids: value.ids.map((id) => String(id)) };
}

/** Validate one stored outbound link, or return null when the shape is wrong. */
function sentLinkAt(value: unknown): SentMessageLink | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const entry = value as { readonly session?: unknown; readonly jid?: unknown; readonly at?: unknown };
  const session = typeof entry.session === 'string' ? entry.session.trim() : '';
  const jid = typeof entry.jid === 'string' ? entry.jid.trim() : '';
  const at = Number(entry.at);
  if (!session || !jid || !Number.isFinite(at)) return null;
  return { session, jid, at };
}

/**
 * Record the outbound message ids of one send and the session that sent them.
 *
 * The map is pruned by the configured TTL and entry limit before the write, so
 * it stays bounded without a cleanup job.
 */
export function recordSentMessages(
  file: string,
  entries: readonly SentMessageRecord[],
  now = Date.now(),
): ChannelState | null {
  const fresh = entries
    .map((entry) => ({
      id: String(entry.id ?? '').trim(),
      jid: String(entry.jid ?? '').trim(),
      session: String(entry.session ?? '').trim(),
    }))
    .filter((entry) => entry.id && entry.jid && entry.session);
  if (fresh.length === 0) return null;
  const state = readState(file);
  const next: Record<string, SentMessageLink> = {};
  for (const [id, raw] of Object.entries(state.sentMessages)) {
    const link = sentLinkAt(raw);
    if (!link || now - link.at > tunables.state.sentLinkTtlMs) continue;
    next[id] = link;
  }
  for (const entry of fresh) next[entry.id] = { session: entry.session, jid: entry.jid, at: now };
  const excess = Object.keys(next).length - tunables.state.sentLinkLimit;
  if (excess > 0) {
    const oldest = Object.entries(next)
      .sort((left, right) => left[1].at - right[1].at)
      .slice(0, excess)
      .map(([id]) => id);
    for (const id of oldest) delete next[id];
  }
  const updated: ChannelState = { ...state, sentMessages: next };
  writeState(file, updated);
  return updated;
}

/**
 * Session that sent a quoted outbound message in this chat, or null.
 *
 * Matching the chat identity keeps a quoted id from another conversation from
 * reaching the sender session.
 */
export function sentSessionFor(
  file: string,
  messageId: unknown,
  chatIdentities: readonly unknown[],
  now = Date.now(),
): string | null {
  const id = String(messageId ?? '').trim();
  if (!id) return null;
  const link = sentLinkAt(readState(file).sentMessages[id]);
  if (!link || now - link.at > tunables.state.sentLinkTtlMs) return null;
  const target = userFromJid(link.jid);
  const matches = chatIdentities.some((identity) => String(identity ?? '') === target);
  return matches ? link.session : null;
}
