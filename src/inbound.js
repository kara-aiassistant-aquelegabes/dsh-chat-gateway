/**
 * Message normalization: the pure half of the WhatsApp driver.
 *
 * Kept free of the socket library so the rules stay testable everywhere,
 * including a runner where Baileys is not installed.
 */

/** Digits-only account id from any JID. */
export function userFromJid(jid) {
  return String(jid ?? '').split('@')[0].split(':')[0];
}

/** Every distinct account id carried by these JIDs, in order. */
export function identitiesOf(...jids) {
  const users = [];
  for (const jid of jids) {
    const user = userFromJid(jid);
    if (user && !users.includes(user)) users.push(user);
  }
  return users;
}

/** Extract the message text from every shape WhatsApp uses for plain text. */
export function extractText(message) {
  if (!message) return '';
  if (typeof message.conversation === 'string') return message.conversation;
  const extended = message.extendedTextMessage?.text;
  if (typeof extended === 'string') return extended;
  const caption = message.imageMessage?.caption ?? message.videoMessage?.caption ?? message.documentMessage?.caption;
  return typeof caption === 'string' ? caption : '';
}

/** Mentioned account ids from the context info. */
export function extractMentions(message) {
  const mentioned = message?.extendedTextMessage?.contextInfo?.mentionedJid ?? [];
  return Array.isArray(mentioned) ? mentioned.map(userFromJid) : [];
}

/** Account id of the message this one replies to, when it is a reply. */
export function extractReplyUser(message) {
  const participant = message?.extendedTextMessage?.contextInfo?.participant;
  return participant ? userFromJid(participant) : null;
}

/**
 * Id of the message this one quotes, when it is a reply.
 *
 * Every message shape carries its own `contextInfo`, so a reply to an image
 * carries the id under `imageMessage` and not under `extendedTextMessage`.
 * Reading only the text shape is what made a quoted answer look unrelated.
 */
export function extractQuotedId(message) {
  if (!message || typeof message !== 'object') return null;
  for (const value of Object.values(message)) {
    const id = value && typeof value === 'object' ? value.contextInfo?.stanzaId : undefined;
    if (typeof id === 'string' && id.length > 0) return id;
  }
  return null;
}

/**
 * Normalize one Baileys message into the record the bridge consumes.
 * @returns normalized record, or null when the message carries nothing we use.
 */
export function normalizeInbound(raw) {
  if (!raw?.message) return null;
  if (raw.key?.fromMe) return null;
  const chatJid = raw.key?.remoteJid;
  if (!chatJid || chatJid === 'status@broadcast') return null;
  const group = String(chatJid).endsWith('@g.us');
  const senderJid = group ? raw.key?.participant : chatJid;
  if (!senderJid) return null;
  const text = extractText(raw.message);
  const image = raw.message.imageMessage;
  if (!text && !image) return null;

  // WhatsApp LID addressing can deliver the same person as a linked-identity
  // number, as the phone-number JID, or both, with the alternate in `*Alt`.
  const chatIdentities = identitiesOf(raw.key?.remoteJid, raw.key?.remoteJidAlt);
  const senderIdentities = group
    ? identitiesOf(raw.key?.participant, raw.key?.participantAlt, raw.participant)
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
    mentioned: extractMentions(raw.message),
    replyToUser: extractReplyUser(raw.message),
    quotedId: extractQuotedId(raw.message),
    image: image ? { mime: image.mimetype ?? 'image/jpeg' } : null,
    key: raw.key,
    raw,
  };
}
