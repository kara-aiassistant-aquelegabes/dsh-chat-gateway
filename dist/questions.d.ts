/** Wording of the scaffolding lines for one locale. */
interface QuestionTexts {
    readonly hint: string;
    readonly multi: string;
    readonly recommended: string;
    readonly answered: string;
    readonly unreadable: string;
    readonly several: string;
    readonly oneOnly: string;
}
/** One option as the model proposed it. */
export interface QuestionOption {
    readonly label?: unknown;
    readonly description?: unknown;
}
/** Input of renderQuestion. */
export interface QuestionRenderInput {
    readonly question?: unknown;
    readonly detail?: unknown;
    readonly options?: readonly QuestionOption[];
    readonly multiSelect?: boolean;
    readonly session?: unknown;
    readonly locale?: unknown;
}
/** Input of parseAnswer. */
export interface QuestionAnswerInput {
    readonly text?: unknown;
    readonly options?: readonly QuestionOption[];
    readonly multiSelect?: boolean;
    readonly locale?: unknown;
}
/** Input of describeAnswer. */
export interface DescribeAnswerInput {
    readonly selected?: readonly unknown[] | null;
    readonly custom?: unknown;
}
/** What one reply means as an answer, or why it could not be read. */
export interface ParsedAnswer {
    readonly selected?: string[];
    readonly custom?: string;
    readonly error?: string;
}
/** Bank of texts for the channel locale. */
export declare function questionTexts(locale: unknown): QuestionTexts;
/** Fill `%name%` placeholders, leaving unknown names untouched. */
declare function fill(text: unknown, values: Record<string, unknown>): string;
/**
 * Split a "(Recommended)" marker out of an option label.
 *
 * The model-facing convention, inherited from `ask_user_question`, is to put the
 * recommended option first and append `(Recommended)` to its label. In a chat
 * message the marker reads better after the description, so it is moved there.
 */
export declare function splitRecommended(label: unknown): {
    label: string;
    recommended: boolean;
};
/**
 * Render one question as the message the operator reads.
 *
 * The shape is the one the operator asked for: the question, then one numbered
 * line per option as `title, description (recommended)`, then how to answer.
 *
 * @param input the decision to make, its supporting text, the options, the
 *   multi-select flag, the asking session and the channel locale
 * @returns message body
 */
export declare function renderQuestion({ question, detail, options, multiSelect, session, locale, }?: QuestionRenderInput): string;
/**
 * Read a WhatsApp reply as the answer to one question.
 *
 * A reply made only of option numbers or labels selects those options; the whole
 * rendered line ("2. Title, description") counts as the label. Anything else is
 * free text. A reply that mixes a selection with words is taken as free text as a
 * whole, because guessing which half was meant is how an answer gets silently
 * rewritten.
 *
 * @param input what the operator wrote, the options, the multi-select flag and
 *   the channel locale
 * @returns `{ selected, custom }` or `{ error }`
 */
export declare function parseAnswer({ text, options, multiSelect, locale }?: QuestionAnswerInput): ParsedAnswer;
/** How the answer reads in the acknowledgement line. */
export declare function describeAnswer({ selected, custom }?: DescribeAnswerInput): string;
/**
 * A question is refused when it belongs to a group chat: a decision that only
 * one person can make must not be posted where several people read it.
 */
export declare function refusesGroup(sessionId: unknown): boolean;
export { fill as fillTemplate };
