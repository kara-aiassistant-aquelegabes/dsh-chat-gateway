/**
 * Resolution of WhatsApp destinations already registered in the gateway.
 *
 * Only configured direct routes, authorized groups and the notify route are
 * accepted. A route with a stored inbound chat JID resolves to that JID so a
 * LID-addressed chat is never rebuilt as a phone-number JID.
 */
import { parseJid } from './config-parse.js';
import type { ResolvedConfig } from './types.js';

/** Resolution of one requested destination. */
export type RecipientResolution = { readonly jid: string } | { readonly error: string };

/**
 * Resolve one requested destination to its addressable chat JID.
 *
 * @param snapshot current resolved configuration
 * @param rawJid phone number or full JID given by the caller
 * @param lastDm stored last inbound JID of a direct route, when known
 * @returns the JID to send to, or an error without listing registered targets
 */
export function resolveRegisteredTarget(
  snapshot: ResolvedConfig,
  rawJid: unknown,
  lastDm: (user: string) => string | null,
): RecipientResolution {
  const parsed = parseJid(rawJid);
  if (!parsed) return { error: 'jid must be a phone number or a full JID' };
  if (parsed.kind === 'group') {
    const group = snapshot.groupByUser.get(parsed.user);
    return group ? { jid: group.jid } : { error: 'jid is not a registered WhatsApp chat' };
  }
  const route = snapshot.routeByUser.get(parsed.user);
  if (route) {
    const actual = lastDm(route.user);
    if (actual) return { jid: actual };
    return { jid: parsed.jid.endsWith('@lid') ? parsed.jid : route.jid };
  }
  if (snapshot.notifyRoute && snapshot.notifyRoute === parsed.user) {
    const actual = lastDm(snapshot.notifyRoute);
    if (actual) return { jid: actual };
    if (parsed.jid.endsWith('@lid')) return { jid: parsed.jid };
    return { error: 'notifyRoute has not written to the channel yet; there is no chat to send to' };
  }
  return { error: 'jid is not a registered WhatsApp chat' };
}
