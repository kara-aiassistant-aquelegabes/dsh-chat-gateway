import type { BridgeState } from '../bridge.js';
import type { SendMessageInput, SendMessageResult } from '../types.js';
/** Send one formatted message to a registered target without opening a turn. */
export declare function sendToRegistered(state: BridgeState, input: SendMessageInput): Promise<SendMessageResult>;
