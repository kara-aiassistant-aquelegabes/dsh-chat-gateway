/**
 * Opening and adopting agents for a chat session.
 *
 * Resume first, adoption of a host-held agent when it is safe, and a fresh
 * fallback id when the stored session is stuck: every path ends with one live
 * handle and the id the agent actually landed on.
 */
import { resolve } from 'node:path';
import { SessionId } from '@deepseek-ai/dsh-session';
import { tunables } from '../config-loader.js';
import { parseGatewaySessionId } from '../keys.js';
/** Conflict failures that mean the session is already owned or cannot be grouped. */
const CONFLICT = /already owned|already exists|cannot be grouped/i;
/** Missing-session failures that are normal for a freshly rotated id. */
const MISSING = /not found|no stored|does not exist/i;
/** Read the stored cwd from a resume handle's agent session header, when present. */
function handleCwd(handle) {
    if (handle === null || typeof handle !== 'object')
        return undefined;
    const agent = handle.agent;
    if (agent === null || typeof agent !== 'object')
        return undefined;
    const session = agent.session;
    if (session === null || typeof session !== 'object')
        return undefined;
    const header = session.header;
    if (header === null || typeof header !== 'object')
        return undefined;
    return header.cwd;
}
/**
 * A session carries the cwd it was created with.
 *
 * DSH validates workspace membership against it, so a session created before
 * the working directory changed is treated like a stuck one.
 */
export function cwdMismatch(handle, cwd) {
    const stored = handleCwd(handle);
    const wanted = cwd ?? process.cwd();
    if (typeof stored !== 'string' || stored.length === 0)
        return null;
    if (resolve(stored) === resolve(wanted))
        return null;
    return stored;
}
/**
 * The agent the host already holds for this session, when it is safe to use.
 *
 * A group is adopted only when the operator listed it in `adoptGroupsText`,
 * because the host agent keeps its own tool set.
 */
export function adoptable(id, deps) {
    const registry = deps.ctx.agents;
    if (typeof registry?.get !== 'function')
        return null;
    let agent;
    try {
        agent = registry.get(SessionId(id));
    }
    catch (error) {
        deps.log(`session ${id} could not be looked up for adoption: ${error instanceof Error ? error.message : String(error)}`);
        return null;
    }
    if (!agent)
        return null;
    if (String(agent?.session?.header?.id ?? '') !== id)
        return null;
    const stored = cwdMismatch(agent, deps.cwd);
    if (stored) {
        deps.log(`session ${id} is live but was created in ${stored}; the chat keeps its own session`);
        return null;
    }
    const parsed = parseGatewaySessionId(id, deps.sessionPrefix);
    if (parsed?.kind === 'group') {
        const allowed = deps.getSnapshot?.()?.adoptGroups;
        if (!(allowed instanceof Set) || !allowed.has(parsed.channel)) {
            deps.log(`group session ${id} is with the host; list the group in adoptGroupsText to take it back`);
            return null;
        }
        deps.log(`group session ${id} adopted from the host with its own tool set (authorized by adoptGroupsText)`);
        return agent;
    }
    deps.log(`session ${id} adopted from the host (already live)`);
    return agent;
}
/** One attempt to open an agent on an exact session id, resuming first. */
export async function openAgent(id, deps) {
    try {
        const resumed = await deps.ctx.agents.resume({
            resumeSessionId: SessionId(id),
            agentOptions: deps.agentOptions,
            setup: deps.setup,
        });
        const stored = cwdMismatch(resumed, deps.cwd);
        if (stored) {
            await resumed.dispose().catch(() => { });
            throw new Error(`session ${id} cannot be grouped under ${deps.cwd}: it was created in ${stored}`);
        }
        return { handle: resumed, createdNow: false };
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (CONFLICT.test(message)) {
            deps.log(`resume ${id} failed: ${message}`);
            throw error;
        }
        deps.log(MISSING.test(message) ? `session ${id} does not exist yet; creating it` : `resume ${id} failed: ${message}`);
    }
    try {
        const created = await deps.ctx.agents.create({
            sessionId: SessionId(id),
            meta: deps.meta,
            agentOptions: deps.agentOptions,
            setup: deps.setup,
        });
        return { handle: created, createdNow: true };
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        deps.log(`create ${id} failed: ${message}`);
        if (CONFLICT.test(message)) {
            await new Promise((resolveDelay) => setTimeout(resolveDelay, tunables.runtime.conflictRetryDelayMs));
            const resumed = await deps.ctx.agents.resume({
                resumeSessionId: SessionId(id),
                agentOptions: deps.agentOptions,
                setup: deps.setup,
            });
            return { handle: resumed, createdNow: false };
        }
        throw error;
    }
}
/**
 * Continue a stuck session on a fresh fallback id (`#2`, `#3`, `#4`).
 *
 * A write handle nobody released cannot be reopened in this process, so the
 * chat moves to the next free id instead of refusing every message.
 */
export async function openStuckFallback(sessionId, original, deps) {
    const message = original instanceof Error ? original.message : String(original);
    let handle;
    let createdNow = false;
    let effectiveId = sessionId;
    for (let attempt = 2; attempt <= 4 && !handle; attempt += 1) {
        const fallbackId = `${sessionId}#${attempt}`;
        try {
            const opened = await openAgent(fallbackId, deps);
            handle = opened.handle;
            createdNow = opened.createdNow;
            effectiveId = fallbackId;
            deps.log(`session ${sessionId} is stuck (${message}); continuing on ${fallbackId}`);
        }
        catch (next) {
            const reason = next instanceof Error ? next.message : String(next);
            deps.log(`fallback ${fallbackId} failed: ${reason}`);
            if (!CONFLICT.test(reason))
                throw next;
        }
    }
    if (!handle)
        throw original;
    return { handle, effectiveId, adopted: false, createdNow };
}
/** Open a chat session, preferring adoption and falling back when stuck. */
export async function openSession(sessionId, deps) {
    let adopted = null;
    try {
        adopted = adoptable(sessionId, deps);
    }
    catch (error) {
        deps.log(`adoption check for ${sessionId} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (adopted) {
        return {
            handle: { agent: adopted, dispose: async () => { } },
            effectiveId: sessionId,
            adopted: true,
            createdNow: false,
        };
    }
    try {
        const opened = await openAgent(sessionId, deps);
        return { handle: opened.handle, effectiveId: sessionId, adopted: false, createdNow: opened.createdNow };
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!CONFLICT.test(message))
            throw error;
        return openStuckFallback(sessionId, error, deps);
    }
}
