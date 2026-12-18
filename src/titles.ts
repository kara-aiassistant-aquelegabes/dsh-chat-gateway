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
export function defaultZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof zone === 'string' && zone.length > 0) return zone;
  } catch {
    // The runtime refused to resolve its own zone; UTC is the documented fallback.
  }
  return 'UTC';
}

/** Date as `YYYY-MM-DD` in one zone, falling back to UTC for an unknown zone. */
export function localDate(now = new Date(), timeZone?: unknown): string {
  const zone = String(timeZone ?? '').trim() || defaultZone();
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    // An unknown zone is not worth failing a session title over; the UTC date is used.
    return now.toISOString().slice(0, 10);
  }
}

/**
 * Title for one chat session: `{date}_{jid}_{session id}`.
 *
 * The pieces are joined with underscores, so the result is a single line and the
 * session id stays readable in the list.
 */
export function sessionTitleText({ jid, sessionId, now = new Date(), timeZone }: SessionTitleInput): string {
  const chat = String(jid ?? '').trim() || 'chat';
  const id = String(sessionId ?? '').trim();
  return [localDate(now, timeZone), chat, id].filter((part) => part.length > 0).join('_');
}
