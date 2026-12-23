/**
 * The DSH side of the bridge: one live agent per chat session, composed with
 * the preset the route assigns, plus the two channel-specific additions (a
 * system-prompt note and the reaction tool).
 *
 * The module owns the event bus, the model catalog and the default model, and
 * hands the session and agent details to the focused runtime submodules.
 */
import { buildUserMessage, destroyAgent, ensureAgent } from './runtime/agents.js';
import { ensureQuotedAgent } from './runtime/quoted.js';
import { listSessions, statSession } from './runtime/sessions.js';
export { channelNote, imageMediaType } from './notes.js';
export { buildReactTool } from './runtime/react-tool.js';
/** Read the session id carried by one host session event payload. */
function eventSessionId(session) {
    if (session === null || typeof session !== 'object')
        return '';
    const header = session.header;
    if (header === null || typeof header !== 'object')
        return '';
    const id = header.id;
    return id === null || id === undefined ? '' : String(id);
}
/** Normalize one host session event to the loose shape the bridge consumes. */
function asSessionEvent(event) {
    if (event === null || typeof event !== 'object')
        return {};
    return event;
}
/**
 * Create the runtime that owns one live agent per chat session.
 *
 * @param ctx cordis context of the plugin
 */
export function createRuntime(ctx, options) {
    const { cwd, sessionPrefix = 'chat', model, log, workspacePath, getSnapshot } = options;
    const live = new Map();
    const listeners = new Set();
    const highestSeq = new Map();
    /** In-flight agent creations, so a duplicated delivery cannot race itself. */
    const pending = new Map();
    /**
     * Deliver one session event to every listener, once.
     *
     * The agent's own context and the plugin context both publish the same event,
     * and the sequence number keeps a doubled delivery from answering twice.
     */
    function publish(sessionId, event) {
        const seq = typeof event?.seq === 'number' ? event.seq : undefined;
        if (seq !== undefined) {
            if (seq <= (highestSeq.get(sessionId) ?? -1))
                return;
            highestSeq.set(sessionId, seq);
        }
        for (const listener of listeners) {
            try {
                listener(sessionId, event);
            }
            catch (error) {
                log(`session listener failed: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
    }
    ctx.on?.('session/event', (session, event) => {
        // Every session is published, not only the chat ones: a session that asked
        // the operator on WhatsApp reports its turn to that chat.
        const sessionId = eventSessionId(session);
        if (!sessionId)
            return;
        publish(sessionId, asSessionEvent(event));
    });
    /** Read one host service from the plugin context, typed structurally. */
    const get = (name) => {
        const value = typeof ctx.get === 'function' ? ctx.get(name) : undefined;
        return value === null || value === undefined ? undefined : value;
    };
    /** What the host would use with no plugin policy at all. */
    function hostDefault() {
        if (model?.provider && model?.model)
            return { provider: model.provider, model: model.model };
        const fallback = get('agentDefaultModel');
        const selection = fallback?.currentSelection?.();
        return selection ? { provider: selection.provider, model: selection.model } : null;
    }
    /**
     * The models the host serves, grouped by provider. Empty when the `llm`
     * service is unavailable, and the page falls back to a text field then.
     */
    async function listModels() {
        const llm = get('llm');
        if (!llm?.listProviders || !llm?.listModels)
            return [];
        const providers = llm.listProviders() ?? [];
        const catalog = [];
        for (const entry of providers) {
            const provider = typeof entry === 'string' ? entry : entry?.provider ?? entry?.id;
            if (!provider)
                continue;
            let models = [];
            try {
                models = (await llm.listModels(String(provider))) ?? [];
            }
            catch (error) {
                log(`listing models for ${provider} failed: ${error instanceof Error ? error.message : String(error)}`);
            }
            catalog.push({
                provider: String(provider),
                models: models
                    .map((item) => (typeof item === 'string' ? item : item?.id ?? item?.model))
                    .filter((id) => typeof id === 'string' && id.length > 0)
                    .map(String),
            });
        }
        return catalog;
    }
    const baseDeps = { ctx, cwd, sessionPrefix, log, workspacePath, getSnapshot, get };
    const deps = { ...baseDeps, publish, hostDefault, live, pending };
    /** Register one session-event listener for the bridge. */
    function onSessionEvent(callback) {
        listeners.add(callback);
        return () => listeners.delete(callback);
    }
    return {
        ensureAgent: (sessionId, agentOptions) => ensureAgent(deps, sessionId, agentOptions),
        ensureQuotedAgent: (sessionId, quotedOptions) => ensureQuotedAgent(deps, sessionId, quotedOptions),
        destroyAgent: (sessionId) => destroyAgent(deps, sessionId),
        buildUserMessage: (text, media) => buildUserMessage(deps, text, media),
        onSessionEvent,
        live,
        hostDefault,
        listModels,
        listSessions: (sessionOptions) => listSessions(baseDeps, sessionOptions),
        statSession: (id) => statSession(baseDeps, id),
    };
}
