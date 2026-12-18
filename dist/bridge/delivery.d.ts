/**
 * Outbound delivery and per-chat context for the bridge.
 *
 * One bubble per answer even when two sessions race for the same chat, long
 * answers split into sections, and the group history ring read by the next
 * group turn.
 */
import type { BridgeShared, PendingQuestion } from '../bridge.js';
/** Delivery and context helpers bound to one bridge instance. */
export interface Delivery {
    send(jid: string, text: string): Promise<boolean>;
    remember(groupChatUser: string, senderUser: string, text: string, limit: number): void;
    groupContext(groupChatUser: string, limit: number): string;
    pendingFor(chatJid: string): PendingQuestion[] | null;
    removePending(chatJid: string, entry: PendingQuestion): void;
}
/** Build the delivery helpers over the bridge's shared state. */
export declare function createDelivery(shared: BridgeShared): Delivery;
