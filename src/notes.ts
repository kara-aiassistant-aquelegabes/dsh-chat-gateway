/**
 * Pure prompt and media helpers.
 *
 * Kept free of DSH imports so they can be tested, and imported by the runtime,
 * in an environment where the DSH packages are not installed (CI, for one).
 */

const IMAGE_MEDIA_TYPES = new Map([
  ['image/png', 'image/png'],
  ['image/jpeg', 'image/jpeg'],
  ['image/jpg', 'image/jpeg'],
  ['image/webp', 'image/webp'],
  ['image/gif', 'image/gif'],
]);

/** Input of channelNote, naming the kind of chat and its display label. */
export interface ChannelNoteInput {
  readonly kind?: unknown;
  readonly label?: unknown;
}

/** Resolve a supported image media type from a MIME string. */
export function imageMediaType(mime: unknown): string | null {
  const head = String(mime ?? '').split(';')[0] ?? '';
  const normalized = head.trim().toLowerCase();
  return IMAGE_MEDIA_TYPES.get(normalized) ?? null;
}

/** Prompt note that tells the model which channel it is answering on. */
export function channelNote({ kind, label }: ChannelNoteInput): string {
  const who = label ? ` ${String(label)}` : '';
  const lines = [
    'You are answering on WhatsApp, not in the DSH Web interface.',
    `This conversation is a ${kind === 'group' ? 'WhatsApp group' : 'direct WhatsApp chat'}${who}.`,
    'Write the way people write in a chat: one idea per message, usually two or three lines. Answer first, then the reason.',
    'No headings, no tables, no long code blocks, no preamble and no closing question.',
    'If an answer really needs more, split it into sections and put a line with three dashes (---) between them. Each section is delivered as a separate WhatsApp message, so open every section with a complete sentence instead of a fragment that depends on the previous one.',
    'WhatsApp renders _italic_, *bold*, ~strikethrough~, `inline code`, triple-backtick monospace, bullet lines starting with "- " or "* ", numbered lines starting with "1. ", and quote lines starting with "> ". Markdown headings, tables and links do not render; the gateway converts them, so prefer the supported forms.',
  ];
  if (kind === 'group') {
    lines.push('In a group, staying silent is a valid answer. React with the whatsapp_react tool when a short acknowledgement fits better than a reply.');
    lines.push('If the message was not addressed to you, do not reply.');
  }
  lines.push('Internal machinery stays out of the chat: never narrate a conclusion check, an evidence correction, a learning record, a file read or a tool call. When a check changes the answer, send the corrected answer and nothing else.');
  lines.push('The person cannot see this DSH interface, so never point at panels, files or tools it cannot open.');
  return lines.join('\n');
}
