/**
 * Agents opened for a quoted reply from a WhatsApp chat.
 *
 * The target session belongs to whoever sent the quoted message, so it may be
 * a Web session outside the gateway workspace. The gateway adopts a live host
 * agent or resumes the stored session with its own preset, without attaching
 * the gateway workspace, renaming the session, changing its model or applying
 * the chat tool restrictions.
 */
import type { Agent } from '@deepseek-ai/dsh-agent';
import { SessionId } from '@deepseek-ai/dsh-session';
import type { AgentEntry, QuotedAgentOptions } from '../types.js';
import type { AgentHandleLike, RuntimeAgentSetup, RuntimeDeps } from '../runtime.js';
import { subscribeAgentEvents } from './agents.js';

/** Known state of one stored session and its preset. */
interface StoredSessionInfo {
  readonly known: boolean;
  readonly exists: boolean;
  readonly preset: string;
}

/** Stored session header fields read for a quoted reply. */
interface StoredHeaderLike {
  readonly id?: unknown;
  readonly agentPreset?: unknown;
}

/** One stored session snapshot as persistence reports it. */
interface StoredSnapshotLike {
  readonly header?: StoredHeaderLike | null;
}

/** Persistence surface used to read the stored preset of a quoted session. */
interface SessionPersistenceLike {
  stat?(id: SessionId): Promise<StoredSnapshotLike | null | undefined> | StoredSnapshotLike | null | undefined;
}

/** Preset mounting surface of an agent scope. */
interface AgentPresetsLike {
  mount?(agentCtx: unknown, preset: string): Promise<unknown> | unknown;
}

/** Look up the live host agent for one id and adopt it when its header matches. */
function adoptLiveAgent(deps: RuntimeDeps, sessionId: string, options: QuotedAgentOptions): AgentEntry | null {
  const agent: Agent | undefined = deps.ctx.agents.get?.(SessionId(sessionId));
  if (!agent || String(agent.session?.header?.id ?? '') !== sessionId) return null;
  const stop = subscribeAgentEvents(deps, sessionId, agent);
  const entry: AgentEntry = {
    sessionId,
    requestedId: sessionId,
    ...(options.hooks ? { hooks: options.hooks } : {}),
    adopted: true,
    agent,
    followup: (message) => agent.followup(message),
    dispose: async () => {
      if (typeof stop === 'function') stop();
    },
  };
  deps.live.set(sessionId, entry);
  deps.log(`quoted session ${sessionId} adopted from the host (already live)`);
  return entry;
}

/** Build the setup that mounts the stored preset of an external session. */
function quotedSetup(deps: RuntimeDeps, sessionId: string, preset: string): RuntimeAgentSetup {
  return async (agentCtx) => {
    if (!preset) return;
    const presets = agentCtx.get?.('agentPresets') as AgentPresetsLike | undefined;
    if (typeof presets?.mount !== 'function') return;
    try {
      await presets.mount(agentCtx, preset);
    } catch (error) {
      deps.log(
        `preset "${preset}" could not be mounted for quoted session ${sessionId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };
}

/** Read the stored session and its preset, when the persistence service answers. */
async function storedSession(deps: RuntimeDeps, sessionId: string): Promise<StoredSessionInfo> {
  const persistence = deps.get<SessionPersistenceLike>('sessionPersistence');
  if (typeof persistence?.stat !== 'function') return { known: false, exists: false, preset: '' };
  try {
    const snapshot = await persistence.stat(SessionId(sessionId));
    if (snapshot === null || snapshot === undefined) return { known: true, exists: false, preset: '' };
    const preset = String(snapshot?.header?.agentPreset ?? '').trim();
    return { known: true, exists: true, preset };
  } catch (error) {
    deps.log(`quoted session ${sessionId} could not be read: ${error instanceof Error ? error.message : String(error)}`);
    return { known: false, exists: false, preset: '' };
  }
}

/** Resume one stored session without attaching it to the gateway workspace. */
async function resumeQuotedAgent(deps: RuntimeDeps, sessionId: string, options: QuotedAgentOptions): Promise<AgentEntry> {
  const stored = await storedSession(deps, sessionId);
  if (stored.known && !stored.exists) throw new Error(`session ${sessionId} is not stored and is not live`);
  let handle: AgentHandleLike;
  try {
    handle = await deps.ctx.agents.resume({
      resumeSessionId: SessionId(sessionId),
      setup: quotedSetup(deps, sessionId, stored.preset),
    });
  } catch (error) {
    const adopted = adoptLiveAgent(deps, sessionId, options);
    if (adopted) return adopted;
    throw error;
  }
  const stop = subscribeAgentEvents(deps, sessionId, handle.agent);
  const entry: AgentEntry = {
    sessionId,
    requestedId: sessionId,
    ...(options.hooks ? { hooks: options.hooks } : {}),
    adopted: false,
    agent: handle.agent,
    followup: (message) => handle.agent.followup(message),
    dispose: async () => {
      if (typeof stop === 'function') stop();
      await handle.dispose();
    },
  };
  deps.live.set(sessionId, entry);
  deps.log(`quoted session ${sessionId} resumed${stored.preset ? ` with preset "${stored.preset}"` : ''}`);
  return entry;
}

/** Return the live entry for a quoted target session, opening it when needed. */
export async function ensureQuotedAgent(
  deps: RuntimeDeps,
  sessionId: string,
  options: QuotedAgentOptions,
): Promise<AgentEntry> {
  const existing = deps.live.get(sessionId);
  if (existing) {
    const stillLive =
      !existing.adopted || deps.ctx.agents.get?.(SessionId(existing.sessionId)) === existing.agent;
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
