/**
 * Durable session events to chat-side actions.
 *
 * DSH 0.2 removed `assistant/chunk`; deltas no longer exist as session events.
 * The chat therefore shows a typing indicator for the whole turn and one
 * message per `assistant/message`, which is why the driver has no streaming
 * path at all.
 */
import type { SessionEvent } from './types.js';
/** One chat-side action derived from a session event. */
export type OutboundAction = {
    readonly kind: 'busy';
} | {
    readonly kind: 'idle';
} | {
    readonly kind: 'text';
    readonly text: string;
} | {
    readonly kind: 'tool';
    readonly label: string;
};
/** Concatenate the text blocks of an assistant message. */
export declare function extractAssistantText(event: SessionEvent | null | undefined): string;
/**
 * Map one session event to outbound actions.
 * @returns array of `{ kind: 'busy'|'idle' }`, `{ kind: 'text', text }` or `{ kind: 'tool', label }`.
 */
export declare function deriveOutbound(event: SessionEvent | null | undefined): OutboundAction[];
