/**
 * What the chat receives when a turn that asked a question ends.
 *
 * A session the gateway did not start keeps its long-form reply in the DSH
 * interface; the phone gets one message that reads like a message from the
 * channel, not like a labelled excerpt. The model is asked to close its reply
 * with a standalone sentence, which is what the chat receives; when that fails,
 * a short reply is sent whole and a long one is cut with a pointer at the
 * interface.
 *
 * No DSH imports: this module is pure so the CI job can test it without the
 * harness installed.
 */
import { plainForChat } from './text.js';

/**
 * A labelled block is still accepted, for a model that writes one on its own or
 * carries the older instruction in its context. The label never reaches the
 * chat: the extracted block is the text after it.
 */
const MARKER = /^\s*(?:#{1,6}\s*)?\*{0,2}(resumo|resumen|summary)\*{0,2}\s*:?[ \t]*(.*)$/i;

/** How the summary body was obtained. */
export type SummaryMode = 'block' | 'whole' | 'closing' | 'digest' | 'none';

/** One message body composed for a finished turn. */
export interface TurnSummary {
  readonly text: string;
  readonly mode: SummaryMode;
  readonly withheld: boolean;
}

/** Input of composeTurnSummary. */
export interface ComposeSummaryInput {
  readonly texts?: readonly unknown[] | null;
  readonly maxChars?: number;
}

/** Whether one line opens a labelled block. */
export function isSummaryMarker(line: unknown): boolean {
  return MARKER.test(String(line ?? ''));
}

/**
 * The block a model wrote under a label, or null.
 *
 * The block starts on the label line, carries whatever follows the colon on the
 * same line, and runs to the end of that message. A trailing `---` separator is
 * dropped: it exists to split sections, not to end a summary.
 */
export function extractSummaryBlock(text: unknown): string | null {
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

/** Paragraphs of one message, without separators, headings or empty lines. */
export function paragraphsOf(text: unknown): string[] {
  return String(text ?? '')
    .split(/\n{2,}/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
    .filter((entry) => !/^\s*-{3,}\s*$/.test(entry))
    .filter((entry) => !/^#{1,6}\s+\S/.test(entry));
}

/**
 * The closing paragraph of a reply.
 *
 * A trailing question is not a report of what happened, so when there is another
 * paragraph before it, that one is the closing sentence.
 */
export function closingParagraph(text: unknown): string | null {
  const blocks = paragraphsOf(text);
  if (blocks.length === 0) return null;
  const last = blocks[blocks.length - 1] ?? '';
  if (/\?\s*$/.test(last) && blocks.length > 1) return blocks[blocks.length - 2] ?? last;
  return last;
}

/**
 * Cut text at a word or line boundary, marking the cut.
 *
 * A hard slice leaves half a word behind, which reads as a bug in the chat.
 */
export function clipText(text: unknown, limit: unknown): string {
  const value = String(text ?? '').trim();
  const ceiling = Math.max(1, Math.floor(Number(limit) || 0));
  if (value.length <= ceiling) return value;
  const window = value.slice(0, Math.max(1, ceiling - 1));
  const breakpoint = Math.max(window.lastIndexOf('\n'), window.lastIndexOf(' '));
  const body = (breakpoint > window.length * 0.5 ? window.slice(0, breakpoint) : window).trimEnd();
  return `${body}…`;
}

/**
 * Compose the one message body the chat receives for a finished turn.
 *
 * Order of preference: a labelled block the model wrote anyway, a reply that is
 * already short enough to be its own summary, the closing paragraph, and a cut
 * excerpt. `withheld` says whether the reply carries text the chat is not
 * getting, which is what decides whether the wrapper points at the interface.
 *
 * @param input assistant messages of the turn, in order, and the ceiling for the body
 * @returns `{ text, mode, withheld }`
 */
export function composeTurnSummary({ texts, maxChars = 600 }: ComposeSummaryInput): TurnSummary {
  const source = Array.isArray(texts) ? (texts as readonly unknown[]) : [];
  const list = source.map((entry) => plainForChat(String(entry ?? '')).trim()).filter((entry) => entry.length > 0);
  if (list.length === 0) return { text: '', mode: 'none', withheld: false };
  const limit = Math.max(40, Math.floor(Number(maxChars) || 600));
  // Anything but a single short paragraph leaves text behind: the marker line, the
  // paragraphs before the closing one, or the cut tail. That is what the wrapper's
  // pointer at the interface is for.
  /** Keep the given text as the summary, marking whether anything was withheld. */
  const keep = (text: string, mode: SummaryMode): TurnSummary => ({ text, mode, withheld: mode !== 'whole' });

  for (let index = list.length - 1; index >= 0; index -= 1) {
    const block = extractSummaryBlock(list[index]);
    if (block) return keep(clipText(block, limit), 'block');
  }

  const last = list[list.length - 1] ?? '';
  const paragraphs = paragraphsOf(last);
  if (list.length === 1 && paragraphs.length <= 1 && last.length <= limit) return keep(last, 'whole');

  const closing = closingParagraph(last);
  if (closing && closing.length <= limit) return keep(closing, 'closing');

  return keep(clipText(last, limit), 'digest');
}
