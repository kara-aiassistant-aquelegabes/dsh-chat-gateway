/**
 * Text shaping for chat delivery.
 *
 * WhatsApp rejects very large payloads and degrades long messages, so replies
 * are split on line boundaries with a hard fallback for a single long line.
 */

/** Split one reply into chunks no larger than `limit` characters. */
export function chunkText(text, limit = 3500) {
  const source = String(text ?? '');
  if (source.length <= limit) return source.length > 0 ? [source] : [];
  const chunks = [];
  let current = '';
  for (const line of source.split('\n')) {
    const candidate = current.length === 0 ? line : `${current}\n${line}`;
    if (candidate.length <= limit) {
      current = candidate;
      continue;
    }
    if (current.length > 0) {
      chunks.push(current);
      current = '';
    }
    if (line.length <= limit) {
      current = line;
      continue;
    }
    let rest = line;
    while (rest.length > limit) {
      chunks.push(rest.slice(0, limit));
      rest = rest.slice(limit);
    }
    current = rest;
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

/** Collapse a reply to a single line, for typing indicators and logs. */
export function oneLine(text, limit = 80) {
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > limit ? `${flat.slice(0, limit - 1)}…` : flat;
}

/**
 * WhatsApp renders *bold*, _italic_ and ```mono``` only. Strip the constructs
 * that would show as literal noise: fenced code markers and table pipes keep
 * their content, headings lose the hashes.
 */
export function plainForChat(text) {
  return String(text ?? '')
    .replace(/^```[a-zA-Z0-9_-]*\n?/gm, '')
    .replace(/^###### /gm, '')
    .replace(/^#{1,5} (.*)$/gm, '$1')
    .replace(/^\s*\|.*\|\s*$/gm, (row) => row.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim())
    .trim();
}
