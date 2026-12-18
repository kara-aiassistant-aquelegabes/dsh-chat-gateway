/**
 * Session titles for the chat sessions.
 *
 * DSH names a session automatically from its first message, which reads badly in
 * the session list for a chat that starts with "oi". The plugin renames the
 * session right after creating it, with the date, the chat identifier and the
 * session id, so two sessions of the same chat are told apart at a glance.
 *
 * The timezone of that date is a configuration field. Empty means the zone the
 * process already runs in, so the title follows the container clock instead of a
 * value baked into the code.
 */
/** Input of sessionTitleText. */
export interface SessionTitleInput {
    readonly jid?: unknown;
    readonly sessionId?: unknown;
    readonly now?: Date;
    readonly timeZone?: unknown;
}
/** Timezone the process resolves for itself, or UTC when the runtime refuses. */
export declare function defaultZone(): string;
/** Date as `YYYY-MM-DD` in one zone, falling back to UTC for an unknown zone. */
export declare function localDate(now?: Date, timeZone?: unknown): string;
/**
 * Title for one chat session: `{date}_{jid}_{session id}`.
 *
 * The pieces are joined with underscores, so the result is a single line and the
 * session id stays readable in the list.
 */
export declare function sessionTitleText({ jid, sessionId, now, timeZone }: SessionTitleInput): string;
