/**
 * Message normalization: the pure half of the WhatsApp driver.
 *
 * Kept free of the socket library so the rules stay testable everywhere,
 * including a runner where Baileys is not installed.
 */
import type { InboundRecord, MessageKey } from './types.js';

/** Read one plain object as a record, or null for anything else. */
function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** Read one nested object field of a record, or null when it is not an object. */
function nestedRecord(record: Record<string, unknown> | null, key: string): Record<string, unknown> | null {
  return record ? asRecord(record[key]) : null;
}

/** Digits-only account id from any JID. */
export function userFromJid(jid: unknown): string {
  const head = String(jid ?? '').split('@')[0] ?? '';
  return head.split(':')[0] ?? '';
}

/** Every distinct account id carried by these JIDs, in order. */
export function identitiesOf(...jids: unknown[]): string[] {
  const users: string[] = [];
  for (const jid of jids) {
    const user = userFromJid(jid);
    if (user && !users.includes(user)) users.push(user);
  }
  return users;
}

/** Extract the message text from every shape WhatsApp uses for plain text. */
export function extractText(message: unknown): string {
  const record = asRecord(message);
  if (!record) return '';
  if (typeof record.conversation === 'string') return record.conversation;
  const extended = nestedRecord(record, 'extendedTextMessage');
  if (extended && typeof extended.text === 'string') return extended.text;
  const caption =
    nestedRecord(record, 'imageMessage')?.caption ??
    nestedRecord(record, 'videoMessage')?.caption ??
    nestedRecord(record, 'documentMessage')?.caption;
  return typeof caption === 'string' ? caption : '';
}

/** Mentioned account ids from the context info. */
export function extractMentions(message: unknown): string[] {
  const context = nestedRecord(nestedRecord(asRecord(message), 'extendedTextMessage'), 'contextInfo');
  const mentioned = context?.mentionedJid ?? [];
  return Array.isArray(mentioned) ? (mentioned as readonly unknown[]).map(userFromJid) : [];
}

/** Account id of the message this one replies to, when it is a reply. */
export function extractReplyUser(message: unknown): string | null {
  const context = nestedRecord(nestedRecord(asRecord(message), 'extendedTextMessage'), 'contextInfo');
  const participant = context?.participant;
  return participant ? userFromJid(participant) : null;
}

/**
 * Id of the message this one quotes, when it is a reply.
 *
 * Every message shape carries its own `contextInfo`, so a reply to an image
 * carries the id under `imageMessage` and not under `extendedTextMessage`.
 * Reading only the text shape is what made a quoted answer look unrelated.
 */
export function extractQuotedId(message: unknown): string | null {
  const record = asRecord(message);
  if (!record) return null;
  for (const value of Object.values(record)) {
    const entry = asRecord(value);
    const id = entry ? nestedRecord(entry, 'contextInfo')?.stanzaId : undefined;
    if (typeof id === 'string' && id.length > 0) return id;
  }
  return null;
}

/**
 * Normalize one Baileys message into the record the bridge consumes.
 * @returns normalized record, or null when the message carries nothing we use.
 */
export function normalizeInbound(raw: unknown): InboundRecord | null {
  const root = asRecord(raw);
  const message = nestedRecord(root, 'message');
  if (!message) return null;
  const key = nestedRecord(root, 'key');
  if (!key) return null;
  if (key.fromMe) return null;
  const chatJid = key.remoteJid;
  if (typeof chatJid !== 'string' || !chatJid || chatJid === 'status@broadcast') return null;
  const group = chatJid.endsWith('@g.us');
  const senderJid = group ? (typeof key.participant === 'string' ? key.participant : '') : chatJid;
  if (!senderJid) return null;
  const text = extractText(message);
  const image = nestedRecord(message, 'imageMessage');
  if (!text && !image) return null;

  // WhatsApp LID addressing can deliver the same person as a linked-identity
  // number, as the phone-number JID, or both, with the alternate in `*Alt`.
  const chatIdentities = identitiesOf(key.remoteJid, key.remoteJidAlt);
  const senderIdentities = group
    ? identitiesOf(key.participant, key.participantAlt, root?.participant)
    : chatIdentities.slice();

  return {
    chatJid,
    group,
    chatUser: chatIdentities[0] ?? userFromJid(chatJid),
    chatIdentities,
    senderJid,
    senderUser: senderIdentities[0] ?? userFromJid(senderJid),
    senderIdentities,
    text,
    mentioned: extractMentions(message),
    replyToUser: extractReplyUser(message),
    quotedId: extractQuotedId(message),
    image: image ? { mime: typeof image.mimetype === 'string' ? image.mimetype : 'image/jpeg' } : null,
    key: key as unknown as MessageKey,
    raw,
  };
}
