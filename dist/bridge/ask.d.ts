/**
 * Questions asked through the channel: sending, answer capture, expiry and
 * cancellation of the pending question bubbles.
 *
 * A question from a session the gateway did not start lands in the last chat
 * the notify route wrote from; the answer belongs to that turn, never to the
 * chat conversation.
 */
import type { BridgeState } from '../bridge.js';
import type { AskAnswer, AskQuestionInput, InboundRecord } from '../types.js';
/** Question handling bound to one bridge instance. */
export interface AskApi {
    ask(input: AskQuestionInput): Promise<AskAnswer>;
    captureAnswer(record: InboundRecord): Promise<boolean>;
}
/**
 * Read one inbound message as the answer to an open question.
 *
 * Consuming it here keeps the answer out of the chat session: the question was
 * asked by another session, and the reply belongs to that turn.
 */
export declare function captureAnswer(state: BridgeState, record: InboundRecord): Promise<boolean>;
/**
 * Ask the operator one question in the chat and wait for the answer.
 *
 * The target comes from `notifyRoute` and the last chat that route wrote from.
 * The wait ends on the answer, on the timeout, or when the turn is cancelled.
 */
export declare function ask(state: BridgeState, { sessionId, question, detail, options, multiSelect, timeoutMinutes, session, signal }: AskQuestionInput): Promise<AskAnswer>;
/** Build the question API bound to one bridge instance. */
export declare function createAsk(state: BridgeState): AskApi;
