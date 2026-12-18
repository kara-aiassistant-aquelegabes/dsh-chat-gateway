/**
 * Pure prompt and media helpers.
 *
 * Kept free of DSH imports so they can be tested, and imported by the runtime,
 * in an environment where the DSH packages are not installed (CI, for one).
 */
/** Input of channelNote, naming the kind of chat and its display label. */
export interface ChannelNoteInput {
    readonly kind?: unknown;
    readonly label?: unknown;
}
/** Resolve a supported image media type from a MIME string. */
export declare function imageMediaType(mime: unknown): string | null;
/** Prompt note that tells the model which channel it is answering on. */
export declare function channelNote({ kind, label }: ChannelNoteInput): string;
