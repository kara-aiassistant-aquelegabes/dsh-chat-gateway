/**
 * Message normalization: the pure half of the WhatsApp driver.
 *
 * Kept free of the socket library so the rules stay testable everywhere,
 * including a runner where Baileys is not installed.
 */
import type { InboundRecord } from './types.js';
/** Digits-only account id from any JID. */
export declare function userFromJid(jid: unknown): string;
/** Every distinct account id carried by these JIDs, in order. */
export declare function identitiesOf(...jids: unknown[]): string[];
/** Extract the message text from every shape WhatsApp uses for plain text. */
export declare function extractText(message: unknown): string;
/** Mentioned account ids from the context info. */
export declare function extractMentions(message: unknown): string[];
/** Account id of the message this one replies to, when it is a reply. */
export declare function extractReplyUser(message: unknown): string | null;
/**
 * Id of the message this one quotes, when it is a reply.
 *
 * Every message shape carries its own `contextInfo`, so a reply to an image
 * carries the id under `imageMessage` and not under `extendedTextMessage`.
 * Reading only the text shape is what made a quoted answer look unrelated.
 */
export declare function extractQuotedId(message: unknown): string | null;
/**
 * Normalize one Baileys message into the record the bridge consumes.
 * @returns normalized record, or null when the message carries nothing we use.
 */
export declare function normalizeInbound(raw: unknown): InboundRecord | null;
