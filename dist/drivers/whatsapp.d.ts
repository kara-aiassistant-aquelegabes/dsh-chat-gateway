import { identitiesOf, normalizeInbound, userFromJid } from '../inbound.js';
import type { WhatsAppDriver, WhatsAppDriverOptions } from '../types.js';
export { normalizeInbound, identitiesOf, userFromJid };
/**
 * Create the WhatsApp driver.
 *
 * @param options credential directory, inbound and lifecycle callbacks, logger
 *   and the live pairing phone reader
 */
export declare function createWhatsAppDriver({ authDir, onInbound, onGroupJoined, onLoggedOut, log, getPairingPhone, }: WhatsAppDriverOptions): WhatsAppDriver;
