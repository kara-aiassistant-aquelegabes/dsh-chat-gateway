/**
 * Small durable state for the channel: pause flag, per-chat turn counters and
 * the pairing markers. Everything lives in one JSON file under the persisted
 * volume so a restart keeps the brake and the counters.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const EMPTY = {
  paused: false,
  turns: {},
  sessions: {},
  lastDm: {},
  lastAsker: {},
  sessionMenu: {},
  authInvalid: null,
  pairingStartedAt: null,
};

/** Read the state file, falling back to an empty state. */
export function readState(file) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    return { ...EMPTY, ...parsed, turns: parsed?.turns ?? {}, lastDm: parsed?.lastDm ?? {} };
  } catch {
    return { ...EMPTY, turns: {}, lastDm: {} };
  }
}

/** Replace the state file atomically. */
export function writeState(file, state) {
  mkdirSync(dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(temporary, file);
}

/** Merge a patch into the state file and return the result. */
export function updateState(file, patch) {
  const next = { ...readState(file), ...patch };
  writeState(file, next);
  return next;
}

/** Drop turn timestamps outside the one-hour window. */
export function pruneTurns(timestamps, now, windowMs = 60 * 60 * 1000) {
  const cutoff = now.getTime() - windowMs;
  return (Array.isArray(timestamps) ? timestamps : []).filter((value) => Number(value) > cutoff);
}

/**
 * Count one turn for a chat when it is under the limit.
 * @returns `{ allowed, count }` where count is the number of turns in the window.
 */
export function acquireTurn(file, chatId, now, limit) {
  const state = readState(file);
  const recent = pruneTurns(state.turns[chatId], now);
  if (recent.length >= limit) {
    if (recent.length !== (state.turns[chatId] ?? []).length) {
      writeState(file, { ...state, turns: { ...state.turns, [chatId]: recent } });
    }
    return { allowed: false, count: recent.length };
  }
  recent.push(now.getTime());
  writeState(file, { ...state, turns: { ...state.turns, [chatId]: recent } });
  return { allowed: true, count: recent.length };
}

/** Count turns for a chat inside the window without recording one. */
export function countTurns(file, chatId, now, windowMs = 60 * 60 * 1000) {
  return pruneTurns(readState(file).turns[chatId], now, windowMs).length;
}

/** Set the pause flag. */
export function setPaused(file, paused) {
  return updateState(file, { paused: Boolean(paused) });
}

/** Whether the channel is paused. */
export function isPaused(file) {
  return Boolean(readState(file).paused);
}

/** Record that WhatsApp logged the device out, so the plugin stops retrying. */
export function markAuthInvalid(file, reason) {
  return updateState(file, { authInvalid: { reason: String(reason ?? 'logged out'), at: new Date().toISOString() } });
}

/** Clear the logged-out marker after a successful pairing. */
export function clearAuthInvalid(file) {
  return updateState(file, { authInvalid: null });
}

/** Whether the stored credential was invalidated by WhatsApp. */
export function isAuthInvalid(file) {
  return Boolean(readState(file).authInvalid);
}

/** Record when the QR pairing started, for diagnostics. */
export function markPairingStarted(file) {
  return updateState(file, { pairingStartedAt: new Date().toISOString() });
}

/** Session id a chat is currently using, when `/new` rotated it. */
export function sessionForChat(file, user) {
  const sessions = readState(file).sessions ?? {};
  const value = sessions[String(user)];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Remember the session id a chat moved to, so a restart resumes it. */
export function setSessionForChat(file, user, sessionId) {
  const state = readState(file);
  const sessions = { ...(state.sessions ?? {}) };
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
export function setLastDm(file, user, jid) {
  const key = String(user ?? '').trim();
  const target = String(jid ?? '').trim();
  if (!key || !target) return null;
  const state = readState(file);
  const lastDm = { ...(state.lastDm ?? {}) };
  if (lastDm[key] === target) return state;
  lastDm[key] = target;
  return updateState(file, { lastDm });
}

/** Last jid a route wrote from, or null when it never wrote. */
export function lastDmFor(file, user) {
  const value = readState(file).lastDm?.[String(user ?? '').trim()];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Remember the session that last asked a question in a chat.
 *
 * `/set-session last` is the shortcut for the case the channel creates on its
 * own: a background session asks the operator, and the operator wants to keep
 * talking to that same session from the phone.
 */
export function setLastAsker(file, user, sessionId) {
  const key = String(user ?? '').trim();
  const target = String(sessionId ?? '').trim();
  if (!key || !target) return null;
  const state = readState(file);
  const lastAsker = { ...(state.lastAsker ?? {}) };
  if (lastAsker[key] === target) return state;
  lastAsker[key] = target;
  return updateState(file, { lastAsker });
}

/** Session that last asked in this chat, or null. */
export function lastAskerFor(file, user) {
  const value = readState(file).lastAsker?.[String(user ?? '').trim()];
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/**
 * Store the numbering `/sessions` printed, so `/set-session 3` resolves the same
 * entry even when the store changes between the two commands.
 */
export function setSessionMenu(file, user, ids, now = new Date()) {
  const key = String(user ?? '').trim();
  if (!key) return null;
  const state = readState(file);
  const menus = { ...(state.sessionMenu ?? {}) };
  const list = (Array.isArray(ids) ? ids : []).map(String).filter((id) => id.length > 0);
  menus[key] = { at: now.getTime(), ids: list };
  return updateState(file, { sessionMenu: menus });
}

/** Last menu printed in this chat, or null when there is none. */
export function sessionMenuFor(file, user) {
  const value = readState(file).sessionMenu?.[String(user ?? '').trim()];
  if (!value || !Array.isArray(value.ids) || value.ids.length === 0) return null;
  return { at: Number(value.at) || 0, ids: value.ids.map(String) };
}
