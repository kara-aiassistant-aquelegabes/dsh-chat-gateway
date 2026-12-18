/** Split one reply into chunks no larger than `limit` characters. */
export declare function chunkText(text: unknown, limit?: number): string[];
/** Collapse a reply to a single line, for typing indicators and logs. */
export declare function oneLine(text: unknown, limit?: number): string;
/**
 * Turn model Markdown into what WhatsApp actually renders.
 *
 * WhatsApp's own help page lists the supported syntax: `_italic_`, `*bold*`,
 * `~strike~`, triple-backtick monospace, single-backtick inline code, bullet
 * lists with `- ` or `* `, numbered lists, and `> ` quotes. It renders no
 * headings and no tables, so those are converted rather than stripped: a
 * heading becomes a bold line and a table row becomes a bullet with `·`
 * separators, because losing the data is worse than losing the layout.
 */
export declare function plainForChat(text: unknown): string;
/**
 * Cut one reply into the messages it should become.
 *
 * A line of three or more dashes is the section separator the channel note asks
 * the model to use. WhatsApp renders no horizontal rule, so the line carries no
 * meaning on its own; here it turns one long answer into several bubbles. A
 * reply with no separator comes back as a single section.
 */
export declare function splitSections(text: unknown): string[];
/**
 * Mask a phone number for display, keeping the last four digits.
 * `5511999999999` becomes `*********9999`, the same length, so the shape stays
 * readable without printing somebody's number into a chat.
 */
export declare function maskPhone(value: unknown, keep?: number): string;
