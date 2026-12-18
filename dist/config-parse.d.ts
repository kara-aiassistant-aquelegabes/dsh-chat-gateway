/**
 * Parsing and normalization helpers for the configuration text fields.
 *
 * Every helper is pure and exported so the configuration side and the tests
 * can exercise the exact same rules the resolver uses.
 */
import type { GroupMode, QuietWindow, RouteEntry } from './types.js';
/** Trigger modes a group line may name. */
export declare const GROUP_MODES: readonly GroupMode[];
/** Parsed phone number or JID. */
export type ParsedJid = {
    readonly kind: 'dm';
    readonly user: string;
    readonly jid: string;
} | {
    readonly kind: 'group';
    readonly user: string;
    readonly jid: string;
};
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
export declare function readField(value: unknown): unknown;
/** Keep only digits. */
export declare function digitsOnly(input: unknown): string;
/** Strip a phone number to digits, rejecting lengths WhatsApp does not use. */
export declare function normalizeNumber(input: unknown): string | null;
/**
 * Parse a phone number or JID.
 * @returns `{ kind, user, jid }` where kind is 'dm' or 'group'; null when invalid.
 */
export declare function parseJid(input: unknown): ParsedJid | null;
/**
 * Parse the text mirror: one `jid=preset[|label]` per line, `#` starts a comment.
 * @returns `{ routes, problems }`.
 */
export declare function parseRouteLines(text: unknown): ParsedRouteList;
/** Parse the group-sender text mirror: one JID or number per line. */
export declare function parseJidList(text: unknown): ParsedUserList;
/**
 * Parse a group-id list: one JID per line, `#` starts a comment.
 *
 * A bare numeric id longer than a phone number is accepted too, because the
 * group ids are copied from WhatsApp without the `@g.us` suffix all the time.
 * @returns `{ users, problems }`
 */
export declare function parseGroupIdList(text: unknown): ParsedUserList;
/** Whether a value is one of the group trigger modes. */
export declare function isGroupMode(value: unknown): value is GroupMode;
/**
 * Parse the group list: one `groupJid=preset|mode[|sender,sender]` per line,
 * `#` starts a comment. The mode defaults to `mention`, and the senders default
 * to the routes.
 * @returns `{ groups, problems }` where each group is `{ jid, user, preset, mode, senders }`.
 */
export declare function parseGroupsText(text: unknown): ParsedGroupList;
/** Parse `HH:MM` into minutes of the day, or null. */
export declare function parseClock(value: unknown): number | null;
/** Whether a date falls inside the silence window, handling windows that cross midnight. */
export declare function inQuietHours(date: Date, quiet: QuietWindow | null | undefined): boolean;
