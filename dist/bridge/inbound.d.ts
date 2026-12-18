/**
 * Inbound records become chat turns.
 *
 * Duplicate suppression, identity resolution, commands, question answers,
 * pause state, group policy and the final agent follow-up each keep their
 * ordering and log lines from the original bridge.
 */
import type { BridgeState } from '../bridge.js';
import type { AskApi } from './ask.js';
import type { Commands } from './commands.js';
import type { InboundRecord } from '../types.js';
/** Inbound handling bound to one bridge instance. */
export interface Inbound {
    handleInbound(record: InboundRecord): Promise<void>;
}
/** Handle one inbound WhatsApp record end to end. */
export declare function handleInbound(state: BridgeState, record: InboundRecord, commands: Commands, askApi: AskApi): Promise<void>;
/** Build the inbound handler bound to one bridge instance. */
export declare function createInbound(state: BridgeState, commands: Commands, askApi: AskApi): Inbound;
