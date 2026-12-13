/**
 * What the chat receives when a turn that asked a question ends.
 *
 * A session the gateway did not start keeps its long-form reply in the DSH
 * interface; the phone gets only the block the model wrote under a marker, or a
 * short excerpt of the reply when it wrote none. The marker matters because the
 * operator answers a question and then wants to know what happened next, not to
 * receive the whole answer a second time on the phone.
 *
 * No DSH imports: this module is pure so the CI job can test it without the
 * harness installed.
 */

import { normalizeLocale } from './message-defaults.js';
import { plainForChat } from './text.js';

/**
 * Words that open a summary block. A model writes Portuguese here; the other
 * two are accepted so a session answering in English or Spanish is not lost.
 * The match is anchored at the start of the line, so a passing mention inside a
 * sentence ("o resumo: ...") never counts.
 */
const MARKER = /^\s*(?:#{1,6}\s*)?\*{0,2}(resumo|resumen|summary)\*{0,2}\s*:?[ \t]*(.*)$/i;

const TEXTS = {
  en: { pointer: '_(full reply in the DSH web interface)_' },
  'pt-BR': { pointer: '_(resposta completa no DSH web)_' },
  es: { pointer: '_(respuesta completa en el DSH web)_' },
};

/** Bank of texts for the channel locale. */
export function summaryTexts(locale) {
  return TEXTS[normalizeLocale(locale)] ?? TEXTS['pt-BR'];
}

/** Whether one line opens a summary block. */
export function isSummaryMarker(line) {
  return MARKER.test(String(line ?? ''));
}

/**
 * The block a model wrote under the marker, or null.
 *
 * The block starts on the marker line, carries whatever follows the colon on the
 * same line, and runs to the end of that message. A trailing `---` separator is
 * dropped: it exists to split sections, not to end a summary.
 *
 * @param {string} text one assistant message
 * @returns {string|null}
 */
export function extractSummaryBlock(text) {
  const lines = String(text ?? '').split('\n');
  for (const [index, line] of lines.entries()) {
    const match = MARKER.exec(line);
    if (!match) continue;
    const first = String(match[2] ?? '').trim();
    const rest = lines.slice(index + 1);
    const body = [first, ...rest].join('\n').trim();
    const trimmed = body
      .split('\n')
      .filter((entry, position, all) => !(position >= all.length - 2 && /^\s*-{3,}\s*$/.test(entry)))
      .join('\n')
      .trim();
    if (trimmed) return trimmed;
  }
  return null;
}

/**
 * Cut text at a word or line boundary, marking the cut.
 *
 * A hard slice leaves half a word behind, which reads as a bug in the chat.
 */
export function clipText(text, limit) {
  const value = String(text ?? '').trim();
  const ceiling = Math.max(1, Math.floor(Number(limit) || 0));
  if (value.length <= ceiling) return value;
  const window = value.slice(0, Math.max(1, ceiling - 1));
  const breakpoint = Math.max(window.lastIndexOf('\n'), window.lastIndexOf(' '));
  const body = (breakpoint > window.length * 0.5 ? window.slice(0, breakpoint) : window).trimEnd();
  return `${body}…`;
}

/** Prefix the summary with the session label, when there is one. */
function withLabel(text, label) {
  const head = String(label ?? '').trim();
  if (!head) return text;
  return `*${head}*\n${text}`;
}

/**
 * Compose the one message the chat receives for a finished turn.
 *
 * Three outcomes, in the order the operator would want them:
 * `block` when the model wrote a summary under the marker, `whole` when the
 * reply is already short enough to be its own summary, and `digest` when a long
 * reply has to be cut with a pointer at where the rest lives.
 *
 * @param {object} input
 * @param {string[]} input.texts assistant messages of the turn, in order
 * @param {string} [input.label] session title, shown above the summary
 * @param {string} [input.locale] channel locale
 * @param {number} [input.maxChars] ceiling for the summary body
 * @returns {{ text: string, mode: 'block'|'whole'|'digest'|'none' }}
 */
export function composeTurnSummary({ texts, label, locale, maxChars = 600 }) {
  const list = (Array.isArray(texts) ? texts : [])
    .map((entry) => plainForChat(String(entry ?? '')).trim())
    .filter((entry) => entry.length > 0);
  if (list.length === 0) return { text: '', mode: 'none' };
  const limit = Math.max(40, Math.floor(Number(maxChars) || 600));

  for (let index = list.length - 1; index >= 0; index -= 1) {
    const block = extractSummaryBlock(list[index]);
    if (block) return { text: withLabel(clipText(block, limit), label), mode: 'block' };
  }

  const last = list[list.length - 1];
  if (last.length <= limit) return { text: withLabel(last, label), mode: 'whole' };

  const pointer = summaryTexts(locale).pointer;
  const room = Math.max(40, limit - pointer.length - 2);
  return { text: withLabel(`${clipText(last, room)}\n${pointer}`, label), mode: 'digest' };
}
