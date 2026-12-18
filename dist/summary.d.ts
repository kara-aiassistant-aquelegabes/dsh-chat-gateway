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
export declare function isSummaryMarker(line: unknown): boolean;
/**
 * The block a model wrote under a label, or null.
 *
 * The block starts on the label line, carries whatever follows the colon on the
 * same line, and runs to the end of that message. A trailing `---` separator is
 * dropped: it exists to split sections, not to end a summary.
 */
export declare function extractSummaryBlock(text: unknown): string | null;
/** Paragraphs of one message, without separators, headings or empty lines. */
export declare function paragraphsOf(text: unknown): string[];
/**
 * The closing paragraph of a reply.
 *
 * A trailing question is not a report of what happened, so when there is another
 * paragraph before it, that one is the closing sentence.
 */
export declare function closingParagraph(text: unknown): string | null;
/**
 * Cut text at a word or line boundary, marking the cut.
 *
 * A hard slice leaves half a word behind, which reads as a bug in the chat.
 */
export declare function clipText(text: unknown, limit: unknown): string;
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
export declare function composeTurnSummary({ texts, maxChars }: ComposeSummaryInput): TurnSummary;
