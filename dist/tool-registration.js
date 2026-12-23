/**
 * Registration of the gateway tools on the plugin context.
 *
 * The tools live on this plugin's context, so every session sees them; the
 * bridge is read at call time because a remount replaces it.
 */
import { readService } from './host.js';
import { buildSendTool } from './send-tool.js';
import { buildAskTool } from './tools.js';
/** Build the session display label used in the question bubble. */
function buildDescribeSession(ctx) {
    return (agent) => {
        const session = agent?.session;
        try {
            const titleService = readService(ctx, 'sessionTitle');
            const current = titleService?.get?.(session);
            const title = String(typeof current === 'string' ? current : current?.title ?? '').trim();
            if (title)
                return title;
        }
        catch {
            /* the title service is optional */
        }
        return String(session?.header?.id ?? '').split(':').pop() || 'DSH';
    };
}
/**
 * Hand the expired question to the interface.
 *
 * `ctx.userQuestions` is the same seam `ask_user_question` uses, and the
 * answer UI for it is the Web card. No answerer, or a missing agent, returns
 * null and the tool reports the timeout.
 */
function buildEscalate(ctx, log) {
    return async ({ question, detail, options, multiSelect, agent, signal }) => {
        const userQuestions = readService(ctx, 'userQuestions') ?? ctx.userQuestions;
        const askUser = userQuestions?.ask;
        if (!askUser || !agent) {
            log('the question expired in the chat and userQuestions is unavailable; the turn goes on without it');
            return null;
        }
        try {
            const answer = await userQuestions.ask?.({
                questions: [
                    {
                        id: 'whatsapp_ask',
                        question,
                        ...(detail ? { detail } : {}),
                        ...(options.length > 0 ? { options } : {}),
                        ...(multiSelect ? { multiSelect: true } : {}),
                    },
                ],
                agent,
                ...(signal ? { signal } : {}),
            });
            const item = answer?.answers?.[0] ?? { selected: [], custom: '' };
            return { answered: true, selected: [...(item.selected ?? [])], custom: item.custom ?? '', source: 'web' };
        }
        catch (error) {
            log(`the question could not be handed to the interface: ${error instanceof Error ? error.message : String(error)}`);
            return null;
        }
    };
}
/** Register the gateway tools on the given tool registry. */
export function registerTools({ ctx, tools, getBridge, getSnapshot, log }) {
    if (!tools) {
        log('the tool registry is unavailable; whatsapp_ask and whatsapp_send are not registered');
        return undefined;
    }
    const register = tools.register;
    if (!register) {
        log('the tool registry is unavailable; whatsapp_ask and whatsapp_send are not registered');
        return undefined;
    }
    const askDispose = register.call(tools, buildAskTool({
        ask: (input) => {
            const bridge = getBridge();
            if (!bridge?.ask) {
                return Promise.resolve({ answered: false, selected: [], error: 'the channel is not ready' });
            }
            return bridge.ask(input);
        },
        describeSession: buildDescribeSession(ctx),
        escalate: buildEscalate(ctx, log),
        registry: ctx.agents,
        log,
    }));
    const sendDispose = register.call(tools, buildSendTool({
        send: (input) => {
            const bridge = getBridge();
            if (typeof bridge?.sendToRegistered !== 'function') {
                return Promise.resolve({ sent: false, error: 'the channel is not ready' });
            }
            return bridge.sendToRegistered(input);
        },
        registry: ctx.agents,
        subagentsAllowed: () => getSnapshot().sendInSubagents,
        log,
    }));
    return () => {
        if (typeof sendDispose === 'function')
            sendDispose();
        if (typeof askDispose === 'function')
            askDispose();
    };
}
