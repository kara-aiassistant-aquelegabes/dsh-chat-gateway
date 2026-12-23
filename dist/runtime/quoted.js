import { SessionId } from '@deepseek-ai/dsh-session';
import { subscribeAgentEvents } from './agents.js';
/** Look up the live host agent for one id and adopt it when its header matches. */
function adoptLiveAgent(deps, sessionId, options) {
    const agent = deps.ctx.agents.get?.(SessionId(sessionId));
    if (!agent || String(agent.session?.header?.id ?? '') !== sessionId)
        return null;
    const stop = subscribeAgentEvents(deps, sessionId, agent);
    const entry = {
        sessionId,
        requestedId: sessionId,
        ...(options.hooks ? { hooks: options.hooks } : {}),
        adopted: true,
        agent,
        followup: (message) => agent.followup(message),
        dispose: async () => {
            if (typeof stop === 'function')
                stop();
        },
    };
    deps.live.set(sessionId, entry);
    deps.log(`quoted session ${sessionId} adopted from the host (already live)`);
    return entry;
}
/** Build the setup that mounts the stored preset of an external session. */
function quotedSetup(deps, sessionId, preset) {
    return async (agentCtx) => {
        if (!preset)
            return;
        const presets = agentCtx.get?.('agentPresets');
        if (typeof presets?.mount !== 'function')
            return;
        try {
            await presets.mount(agentCtx, preset);
        }
        catch (error) {
            deps.log(`preset "${preset}" could not be mounted for quoted session ${sessionId}: ${error instanceof Error ? error.message : String(error)}`);
        }
    };
}
/** Read the stored session and its preset, when the persistence service answers. */
async function storedSession(deps, sessionId) {
    const persistence = deps.get('sessionPersistence');
    if (typeof persistence?.stat !== 'function')
        return { known: false, exists: false, preset: '' };
    try {
        const snapshot = await persistence.stat(SessionId(sessionId));
        if (snapshot === null || snapshot === undefined)
            return { known: true, exists: false, preset: '' };
        const preset = String(snapshot?.header?.agentPreset ?? '').trim();
        return { known: true, exists: true, preset };
    }
    catch (error) {
        deps.log(`quoted session ${sessionId} could not be read: ${error instanceof Error ? error.message : String(error)}`);
        return { known: false, exists: false, preset: '' };
    }
}
/** Resume one stored session without attaching it to the gateway workspace. */
async function resumeQuotedAgent(deps, sessionId, options) {
    const stored = await storedSession(deps, sessionId);
    if (stored.known && !stored.exists)
        throw new Error(`session ${sessionId} is not stored and is not live`);
    let handle;
    try {
        handle = await deps.ctx.agents.resume({
            resumeSessionId: SessionId(sessionId),
            setup: quotedSetup(deps, sessionId, stored.preset),
        });
    }
    catch (error) {
        const adopted = adoptLiveAgent(deps, sessionId, options);
        if (adopted)
            return adopted;
        throw error;
    }
    const stop = subscribeAgentEvents(deps, sessionId, handle.agent);
    const entry = {
        sessionId,
        requestedId: sessionId,
        ...(options.hooks ? { hooks: options.hooks } : {}),
        adopted: false,
        agent: handle.agent,
        followup: (message) => handle.agent.followup(message),
        dispose: async () => {
            if (typeof stop === 'function')
                stop();
            await handle.dispose();
        },
    };
    deps.live.set(sessionId, entry);
    deps.log(`quoted session ${sessionId} resumed${stored.preset ? ` with preset "${stored.preset}"` : ''}`);
    return entry;
}
/** Return the live entry for a quoted target session, opening it when needed. */
export async function ensureQuotedAgent(deps, sessionId, options) {
    const existing = deps.live.get(sessionId);
    if (existing) {
        const stillLive = !existing.adopted || deps.ctx.agents.get?.(SessionId(existing.sessionId)) === existing.agent;
        if (stillLive) {
            existing.hooks = options.hooks;
            return existing;
        }
        deps.live.delete(sessionId);
        deps.live.delete(existing.sessionId);
        deps.log(`the host released session ${existing.sessionId}; reopening it`);
    }
    const running = deps.pending.get(sessionId);
    if (running) {
        const entry = await running;
        entry.hooks = options.hooks;
        return entry;
    }
    const opening = (async () => adoptLiveAgent(deps, sessionId, options) ?? (await resumeQuotedAgent(deps, sessionId, options)))()
        .finally(() => deps.pending.delete(sessionId));
    deps.pending.set(sessionId, opening);
    return opening;
}
