/** Numbering `/sessions` printed for one chat. */
export interface SessionMenuEntry {
    readonly at: number;
    readonly ids: string[];
}
/** Shape of the persisted state file. */
export interface ChannelState {
    paused: boolean;
    turns: Record<string, number[]>;
    sessions: Record<string, string>;
    lastDm: Record<string, string>;
    lastAsker: Record<string, string>;
    sessionMenu: Record<string, SessionMenuEntry>;
    authInvalid: {
        reason: string;
        at: string;
    } | null;
    pairingStartedAt: string | null;
}
/** Turn accounting result. */
export interface TurnResult {
    readonly allowed: boolean;
    readonly count: number;
}
/** Read the state file, falling back to an empty state. */
export declare function readState(file: string): ChannelState;
/** Replace the state file atomically. */
export declare function writeState(file: string, state: ChannelState): void;
/** Merge a patch into the state file and return the result. */
export declare function updateState(file: string, patch: Partial<ChannelState>): ChannelState;
/** Drop turn timestamps outside the accounting window. */
export declare function pruneTurns(timestamps: unknown, now: Date, windowMs?: number): number[];
/**
 * Count one turn for a chat when it is under the limit.
 * @returns `{ allowed, count }` where count is the number of turns in the window.
 */
export declare function acquireTurn(file: string, chatId: string, now: Date, limit: number): TurnResult;
/** Count turns for a chat inside the window without recording one. */
export declare function countTurns(file: string, chatId: string, now: Date, windowMs?: number): number;
/** Set the pause flag. */
export declare function setPaused(file: string, paused: unknown): ChannelState;
/** Whether the channel is paused. */
export declare function isPaused(file: string): boolean;
/** Record that WhatsApp logged the device out, so the plugin stops retrying. */
export declare function markAuthInvalid(file: string, reason: unknown): ChannelState;
/** Clear the logged-out marker after a successful pairing. */
export declare function clearAuthInvalid(file: string): ChannelState;
/** Whether the stored credential was invalidated by WhatsApp. */
export declare function isAuthInvalid(file: string): boolean;
/** Record when the QR pairing started, for diagnostics. */
export declare function markPairingStarted(file: string): ChannelState;
/** Session id a chat is currently using, when `/new` rotated it. */
export declare function sessionForChat(file: string, user: unknown): string | null;
/** Remember the session id a chat moved to, so a restart resumes it. */
export declare function setSessionForChat(file: string, user: unknown, sessionId: unknown): ChannelState;
/**
 * Remember the chat a route last wrote from.
 *
 * A question from a session the gateway did not start has no inbound message to
 * answer to, so the delivery target has to survive a restart: the operator may
 * not have written anything since the process came up.
 */
export declare function setLastDm(file: string, user: unknown, jid: unknown): ChannelState | null;
/** Last jid a route wrote from, or null when it never wrote. */
export declare function lastDmFor(file: string, user: unknown): string | null;
/**
 * Remember the session that last asked a question in a chat.
 *
 * `/set-session last` is the shortcut for the case the channel creates on its
 * own: a background session asks the operator, and the operator wants to keep
 * talking to that same session from the phone.
 */
export declare function setLastAsker(file: string, user: unknown, sessionId: unknown): ChannelState | null;
/** Session that last asked in this chat, or null. */
export declare function lastAskerFor(file: string, user: unknown): string | null;
/**
 * Store the numbering `/sessions` printed, so `/set-session 3` resolves the same
 * entry even when the store changes between the two commands.
 */
export declare function setSessionMenu(file: string, user: unknown, ids: unknown, now?: Date): ChannelState | null;
/** Last menu printed in this chat, or null when there is none. */
export declare function sessionMenuFor(file: string, user: unknown): SessionMenuEntry | null;
