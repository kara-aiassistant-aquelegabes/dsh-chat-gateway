/**
 * The tool a session calls to reach the operator on WhatsApp.
 *
 * It is registered on the plugin's own context, so every session sees it, the
 * same way the shipped tool plugins register theirs. Two refusals keep it
 * honest: a group chat never gets it, because a decision only one person can
 * make must not be posted where everyone reads it, and a delegated child never
 * gets it, for the same reason `ask_user_question` refuses one.
 */
import { defineTool } from '@deepseek-ai/dsh-tools';
import { refusesGroup } from './questions.js';
const DESCRIPTION = [
    "Send a message to the operator's WhatsApp chat and wait for the reply.",
    'Use this instead of ask_user_question whenever the person is away from this interface: that tool shows a card here, this one reaches the phone.',
    'The message carries the question and the numbered options; the operator answers with a number, the label, or free text, preferably quoting the message.',
    'If nobody answers before the timeout, the message is revoked and the question moves to the interface card, where the session keeps waiting.',
    'The answer comes back as this result and the turn keeps going.',
    'When the operator answers on the phone, that phone receives only your closing sentence: end the reply with one standalone sentence, two at most, saying what you did and the state it left, written so it reads on its own. No label and no heading. Everything before it stays in the interface.',
    'Not available in group chats.',
].join(' ');
/** What the result tells the model when the phone is the one reporting back. */
const FORWARD_SUMMARY = 'The phone receives only your closing sentence: end the reply with one standalone sentence, two at most, saying what you did and the state it left, written so it reads on its own on a phone. No label and no heading. The rest of the reply stays in the interface.';
/**
 * Build the whatsapp_ask tool definition for the plugin context.
 *
 * @param options the bridge entry point, the session label reader, the
 *   interface escalation, the live-root registry and the logger
 */
export function buildAskTool({ ask, describeSession, escalate, registry, log = () => { } }) {
    return defineTool({
        name: 'whatsapp_ask',
        description: DESCRIPTION,
        parameters: {
            question: {
                type: 'string',
                required: true,
                description: 'The decision, written to be read on a phone, in one or two sentences.',
            },
            detail: {
                type: 'string',
                description: 'Context the phone needs to decide. Kept out of the option lines.',
            },
            options: {
                type: 'array',
                description: 'Selectable answers, in the order they should appear, the recommended one first. Append "(Recommended)" to its label; the channel moves the marker after the description and localizes it.',
                items: {
                    type: 'object',
                    additionalProperties: true,
                    properties: {
                        label: { type: 'string', required: true, description: 'Short answer label.' },
                        description: { type: 'string', description: 'One line of context for this option.' },
                    },
                },
            },
            multi_select: {
                type: 'boolean',
                description: 'Whether more than one option may be chosen. Defaults to false.',
            },
            timeout_minutes: {
                type: 'number',
                description: 'Shorten the wait in the chat before the question moves to the interface, in minutes.',
            },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    answered: { type: 'boolean', required: true },
                    selected: { type: 'array', required: true, items: { type: 'string' } },
                    custom: { type: 'string' },
                    source: {
                        type: 'string',
                        description: "Which channel produced the answer: 'whatsapp' when the phone answered, 'web' when the question expired in the chat and the interface card answered.",
                    },
                    forward: { type: 'string', description: 'Present when the phone is waiting for the summary of this turn.' },
                    timedOut: { type: 'boolean' },
                    cancelled: { type: 'boolean' },
                    error: { type: 'string' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
        },
        isConcurrencySafe: () => false,
        async execute(args, exec) {
            /** Build a failure result carrying the model-facing error. */
            const failure = (error) => ({ answered: false, selected: [], error });
            const agent = exec.agent;
            if (!agent)
                return failure('the call has no live session to ask from');
            const sessionId = String(agent.session?.header?.id ?? '');
            if (!sessionId)
                return failure('the call has no live session to ask from');
            if (refusesGroup(sessionId)) {
                return failure('whatsapp_ask is not available in a group chat: a decision one person makes must not be posted where everyone reads it');
            }
            if (registry && typeof registry.get === 'function' && registry.get(sessionId) !== agent) {
                return failure('the calling session is not live; ask from the session itself');
            }
            if (registry && typeof registry.roots === 'function' && !registry.roots().includes(agent)) {
                return failure('a delegated child session cannot ask the operator; put the question in your final result instead');
            }
            const question = String(args?.question ?? '').trim();
            if (!question)
                return failure('question is required');
            const rawOptions = Array.isArray(args?.options) ? args.options : [];
            const options = rawOptions
                .map((option) => {
                const label = String(option?.label ?? '').trim();
                const description = String(option?.description ?? '').trim();
                return label ? { label, ...(description ? { description } : {}) } : null;
            })
                .filter((option) => option !== null);
            const detail = String(args?.detail ?? '').trim();
            const multiSelect = Boolean(args?.multi_select);
            try {
                const answer = await ask({
                    sessionId,
                    question,
                    detail,
                    options,
                    multiSelect,
                    timeoutMinutes: args?.timeout_minutes,
                    session: typeof describeSession === 'function' ? describeSession(agent) : sessionId,
                    signal: exec.signal,
                });
                if (answer?.timedOut && typeof escalate === 'function') {
                    // The chat message is gone by now, so the question moves to the
                    // interface and the session keeps waiting there instead of going on
                    // without a decision.
                    const handed = await escalate({ question, detail, options, multiSelect, agent, signal: exec.signal });
                    if (handed)
                        return { answered: false, selected: [], ...handed };
                    return { answered: false, selected: [], timedOut: true, error: 'no answer in the chat and the interface could not take the question' };
                }
                // The phone that answered is the one that has to hear the outcome, and it
                // hears only the summary block: the whole reply belongs to the interface.
                const result = { answered: false, selected: [], ...(answer ?? {}) };
                if (result.answered && result.source === 'whatsapp')
                    result.forward = FORWARD_SUMMARY;
                return result;
            }
            catch (error) {
                const reason = error instanceof Error ? error.message : String(error);
                log(`whatsapp_ask failed on ${sessionId}: ${reason}`);
                return failure(`the question could not be asked: ${reason}`);
            }
        },
    });
}
