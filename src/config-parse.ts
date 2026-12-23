/**
 * Parsing and normalization helpers for the configuration text fields.
 *
 * Every helper is pure and exported so the configuration side and the tests
 * can exercise the exact same rules the resolver uses.
 */
import type { GroupMode, QuietWindow, RouteEntry } from './types.js';

const CLOCK = /^([01]?\d|2[0-4]):([0-5]\d)$/;

/** Trigger modes a group line may name. */
export const GROUP_MODES: readonly GroupMode[] = ['mention', 'react', 'always', 'off'];

/** Parsed phone number or JID. */
export type ParsedJid = { readonly kind: 'dm'; readonly user: string; readonly jid: string } | { readonly kind: 'group'; readonly user: string; readonly jid: string };

/** Direct routes read from the text mirror. */
export interface ParsedRouteList {
  readonly routes: RouteEntry[];
  readonly problems: string[];
}

/** Account ids read from a one-per-line list. */
export interface ParsedUserList {
  readonly users: string[];
  readonly problems: string[];
}

/** One authorized group line before senders become a set. */
export interface ParsedGroup {
  readonly jid: string;
  readonly user: string;
  readonly preset: string;
  readonly mode: GroupMode;
  readonly senders: string[];
}

/** Authorized groups read from the text mirror. */
export interface ParsedGroupList {
  readonly groups: ParsedGroup[];
  readonly problems: string[];
}

/**
 * Read a config field whether the loader handed back a live volatile
 * reference or a plain value.
 */
export function readField(value: unknown): unknown {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const candidate = value as { get?: () => unknown };
    if (typeof candidate.get === 'function') return candidate.get();
  }
  return value;
}

/** Keep only digits. */
export function digitsOnly(input: unknown): string {
  return String(input ?? '').replace(/[^0-9]/g, '');
}

/** Strip a phone number to digits, rejecting lengths WhatsApp does not use. */
export function normalizeNumber(input: unknown): string | null {
  const digits = digitsOnly(input);
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

/**
 * Parse a phone number or JID.
 * @returns `{ kind, user, jid }` where kind is 'dm' or 'group'; null when invalid.
 */
export function parseJid(input: unknown): ParsedJid | null {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  const at = raw.indexOf('@');
  if (at === -1) {
    const user = normalizeNumber(raw);
    return user ? { kind: 'dm', user, jid: `${user}@s.whatsapp.net` } : null;
  }
  const server = raw.slice(at + 1).toLowerCase();
  // A device suffix (":12") belongs to the linked device, not to the account.
  const user = digitsOnly(raw.slice(0, at).split(':')[0]);
  if (!user) return null;
  if (server === 'g.us') {
    // Group ids are numeric and longer than a phone number.
    if (user.length < 8 || user.length > 30) return null;
    return { kind: 'group', user, jid: `${user}@g.us` };
  }
  if (server === 's.whatsapp.net' || server === 'c.us') {
    if (user.length < 8 || user.length > 15) return null;
    return { kind: 'dm', user, jid: `${user}@s.whatsapp.net` };
  }
  if (server === 'lid') {
    if (user.length < 8 || user.length > 20) return null;
    return { kind: 'dm', user, jid: `${user}@lid` };
  }
  return null;
}

/**
 * Parse the text mirror: one `jid=preset[|label]` per line, `#` starts a comment.
 * @returns `{ routes, problems }`.
 */
export function parseRouteLines(text: unknown): ParsedRouteList {
  const routes: RouteEntry[] = [];
  const problems: string[] = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const eq = line.indexOf('=');
    if (eq === -1) {
      problems.push(`route "${line}" has no "="`);
      continue;
    }
    const left = line.slice(0, eq).trim();
    const value = line.slice(eq + 1);
    const [presetPart, labelPart] = value.split('|');
    const parsed = parseJid(left);
    const preset = String(presetPart ?? '').trim();
    if (!parsed) {
      problems.push(`route "${left}" has an invalid JID`);
      continue;
    }
    if (parsed.kind !== 'dm') {
      problems.push(`route "${left}" is a group; the group goes in its own field`);
      continue;
    }
    if (!preset) {
      problems.push(`route "${left}" has no preset`);
      continue;
    }
    routes.push({ ...parsed, preset, label: String(labelPart ?? '').trim() });
  }
  return { routes, problems };
}

/** Parse the group-sender text mirror: one JID or number per line. */
export function parseJidList(text: unknown): ParsedUserList {
  const users: string[] = [];
  const problems: string[] = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const parsed = parseJid(line);
    if (!parsed) {
      problems.push(`sender "${line}" is not a valid JID`);
      continue;
    }
    users.push(parsed.user);
  }
  return { users, problems };
}

/**
 * Parse a group-id list: one JID per line, `#` starts a comment.
 *
 * A bare numeric id longer than a phone number is accepted too, because the
 * group ids are copied from WhatsApp without the `@g.us` suffix all the time.
 * @returns `{ users, problems }`
 */
export function parseGroupIdList(text: unknown): ParsedUserList {
  const users: string[] = [];
  const problems: string[] = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const parsed = parseJid(line);
    if (parsed && parsed.kind === 'group') {
      users.push(parsed.user);
      continue;
    }
    if (parsed && parsed.kind === 'dm') {
      problems.push(`adopt group "${line}" is a phone number, not a group JID`);
      continue;
    }
    const digits = digitsOnly(line);
    if (!line.includes('@') && digits.length > 15 && digits.length <= 30) {
      users.push(digits);
      continue;
    }
    problems.push(`adopt group "${line}" is not a valid group JID`);
  }
  return { users, problems };
}

/** Whether a value is one of the group trigger modes. */
export function isGroupMode(value: unknown): value is GroupMode {
  return typeof value === 'string' && (GROUP_MODES as readonly string[]).includes(value);
}

/**
 * Parse the group list: one `groupJid=preset|mode[|sender,sender]` per line,
 * `#` starts a comment. The mode defaults to `mention`, and the senders default
 * to the routes.
 * @returns `{ groups, problems }` where each group is `{ jid, user, preset, mode, senders }`.
 */
export function parseGroupsText(text: unknown): ParsedGroupList {
  const groups: ParsedGroup[] = [];
  const problems: string[] = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const eq = line.indexOf('=');
    if (eq === -1) {
      problems.push(`group "${line}" has no "="`);
      continue;
    }
    const left = line.slice(0, eq).trim();
    const parts = line.slice(eq + 1).split('|');
    const parsed = parseJid(left);
    if (!parsed) {
      problems.push(`group "${left}" has an invalid JID`);
      continue;
    }
    if (parsed.kind !== 'group') {
      problems.push(`group "${left}" is not a group JID`);
      continue;
    }
    const preset = String(parts[0] ?? '').trim();
    if (!preset) {
      problems.push(`group "${left}" has no preset`);
      continue;
    }
    const modeRaw = String(parts[1] ?? '').trim().toLowerCase();
    let mode: GroupMode = 'mention';
    if (modeRaw) {
      if (!isGroupMode(modeRaw)) {
        problems.push(`group "${left}" has an unknown mode "${modeRaw}"`);
        continue;
      }
      mode = modeRaw;
    }
    const senders: string[] = [];
    for (const sender of String(parts[2] ?? '').split(',')) {
      const trimmed = sender.trim();
      if (!trimmed) continue;
      const senderJid = parseJid(trimmed);
      if (!senderJid) {
        problems.push(`group "${left}" has an invalid sender "${trimmed}"`);
        continue;
      }
      senders.push(senderJid.user);
    }
    groups.push({ jid: parsed.jid, user: parsed.user, preset, mode, senders });
  }
  return { groups, problems };
}

/** Parse `HH:MM` into minutes of the day, or null. */
export function parseClock(value: unknown): number | null {
  const match = CLOCK.exec(String(value ?? '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Whether a date falls inside the silence window, handling windows that cross midnight. */
export function inQuietHours(date: Date, quiet: QuietWindow | null | undefined): boolean {
  if (!quiet || quiet.from === null || quiet.to === null || quiet.from === quiet.to) return false;
  const minutes = date.getHours() * 60 + date.getMinutes();
  return quiet.from < quiet.to
    ? minutes >= quiet.from && minutes < quiet.to
    : minutes >= quiet.from || minutes < quiet.to;
}
