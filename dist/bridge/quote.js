/**
 * Quote lookup for fire-and-forget messages.
 *
 * A reply quoting a message sent through whatsapp_send carries the session that
 * sent it only when the quoted id and the chat identity both match.
 */
import { sentSessionFor } from '../state.js';
/** Session that sent the quoted whatsapp_send message, or null. */
export function quotedSessionFor(state, record) {
    const quotedId = String(record.quotedId ?? '').trim();
    if (!quotedId)
        return null;
    const identities = record.chatIdentities?.length ? record.chatIdentities : [record.chatUser];
    return sentSessionFor(state.stateFile(), quotedId, identities);
}
