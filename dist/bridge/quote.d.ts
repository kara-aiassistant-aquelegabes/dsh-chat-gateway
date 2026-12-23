import type { BridgeState } from '../bridge.js';
import type { InboundRecord } from '../types.js';
/** Session that sent the quoted whatsapp_send message, or null. */
export declare function quotedSessionFor(state: BridgeState, record: InboundRecord): string | null;
