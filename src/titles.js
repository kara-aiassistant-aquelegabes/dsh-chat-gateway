/**
 * Session titles for the chat sessions.
 *
 * DSH names a session automatically from its first message, which reads badly in
 * the session list for a chat that starts with "oi". The plugin renames the
 * session right after creating it, with the date in the couple's timezone, the
 * chat identifier and the session id, so two sessions of the same chat are told
 * apart at a glance.
 */

/** São Paulo date as `YYYY-MM-DD`, without depending on the process timezone. */
export function localDate(now = new Date(), timeZone = 'America/Sao_Paulo') {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/**
 * Title for one chat session: `{date}_{jid}_{session id}`.
 *
 * The pieces are joined with underscores, so the result is a single line with no
 * colons from the session id at the front, which keeps it readable in the list.
 */
export function sessionTitleText({ jid, sessionId, now = new Date(), timeZone = 'America/Sao_Paulo' }) {
  const chat = String(jid ?? '').trim() || 'chat';
  const id = String(sessionId ?? '').trim();
  return [localDate(now, timeZone), chat, id].filter((part) => part.length > 0).join('_');
}
