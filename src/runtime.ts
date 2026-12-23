/**
 * The DSH side of the bridge: one live agent per chat session, composed with
 * the preset the route assigns, plus the two channel-specific additions (a
 * system-prompt note and the reaction tool).
 *
 * The module owns the event bus, the model catalog and the default model, and
 * hands the session and agent details to the focused runtime submodules.
 */

import type { Agent, AgentOptions } from '@deepseek-ai/dsh-agent';
import type { SessionId } from '@deepseek-ai/dsh-session';
import { buildUserMessage, destroyAgent, ensureAgent } from './runtime/agents.js';
import { ensureQuotedAgent } from './runtime/quoted.js';
import { listSessions, statSession } from './runtime/sessions.js';
import type {
  AgentEntry,
  AgentEvent,
  ChatRuntime,
  EnsureAgentOptions,
  InboundMedia,
  ModelCatalogEntry,
  ModelSelection,
  ResolvedConfig,
  RuntimeOptions,
  SessionEvent,
} from './types.js';

export { channelNote, imageMediaType } from './notes.js';
export { buildReactTool } from './runtime/react-tool.js';
export type { ReactToolOptions } from './runtime/react-tool.js';

/** Plugin context surface the runtime reads. */
export interface RuntimeContext {
  readonly get?: (name: string) => unknown;
  readonly on?: (event: string, listener: (...args: unknown[]) => void) => unknown;
  readonly agents: AgentRegistryLike;
}

/** Agent-scoped context surface the setup callback reads. */
export interface RuntimeAgentContext {
  readonly get?: (name: string) => unknown;
  readonly on?: (event: string, listener: (...args: unknown[]) => void) => unknown;
}

/** One owned agent and its disposer, as the registry returns them. */
export interface AgentHandleLike {
  readonly agent: Agent;
  dispose(): Promise<void>;
}

/** Stable session metadata passed when creating an agent. */
export interface RuntimeCreateMeta {
  readonly cwd: string;
  readonly agentPreset?: string;
}

/** Options of one create call on the agents registry. */
export interface RuntimeCreateAgentOptions {
  readonly sessionId: SessionId;
  readonly meta: RuntimeCreateMeta;
  readonly agentOptions?: AgentOptions;
  readonly setup: RuntimeAgentSetup;
}

/** Options of one resume call on the agents registry. */
export interface RuntimeResumeAgentOptions {
  readonly resumeSessionId: SessionId;
  readonly agentOptions?: AgentOptions;
  readonly setup: RuntimeAgentSetup;
}

/** Setup callback that composes the agent's scoped world before publication. */
export type RuntimeAgentSetup = (agentCtx: RuntimeAgentContext) => Promise<void> | void;

/** Agents registry surface the runtime calls. */
export interface AgentRegistryLike {
  get?(id: SessionId): Agent | undefined;
  roots?(): readonly unknown[];
  create(options: RuntimeCreateAgentOptions): Promise<AgentHandleLike>;
  resume(options: RuntimeResumeAgentOptions): Promise<AgentHandleLike>;
}

/** Dependencies shared by the session and agent submodules. */
export interface RuntimeBaseDeps {
  readonly ctx: RuntimeContext;
  readonly cwd?: string;
  readonly sessionPrefix: string;
  readonly log: (text: string) => void;
  readonly workspacePath?: string;
  readonly getSnapshot?: () => ResolvedConfig;
  readonly get: <T>(name: string) => T | undefined;
}

/** Full dependencies of the agent submodule. */
export interface RuntimeDeps extends RuntimeBaseDeps {
  readonly publish: (sessionId: string, event: SessionEvent | AgentEvent) => void;
  readonly hostDefault: () => ModelSelection | null;
  readonly live: Map<string, AgentEntry>;
  readonly pending: Map<string, Promise<AgentEntry>>;
}

/** Service exposing the host's fallback model selection. */
interface AgentDefaultModelService {
  currentSelection?(): ModelSelection | null | undefined;
}

/** One provider entry reported by the llm service. */
interface LlmProviderLike {
  readonly provider?: unknown;
  readonly id?: unknown;
}

/** One model entry reported by the llm service. */
interface LlmModelInfoLike {
  readonly id?: unknown;
  readonly model?: unknown;
}

/** LLM service surface used to build the model catalog. */
interface LlmService {
  listProviders?(): ReadonlyArray<string | LlmProviderLike | null | undefined> | null | undefined;
  listModels?(
    provider: string,
  ):
    | Promise<ReadonlyArray<string | LlmModelInfoLike | null | undefined> | null | undefined>
    | ReadonlyArray<string | LlmModelInfoLike | null | undefined>
    | null
    | undefined;
}

/** Read the session id carried by one host session event payload. */
function eventSessionId(session: unknown): string {
  if (session === null || typeof session !== 'object') return '';
  const header = (session as { readonly header?: unknown }).header;
  if (header === null || typeof header !== 'object') return '';
  const id = (header as { readonly id?: unknown }).id;
  return id === null || id === undefined ? '' : String(id);
}

/** Normalize one host session event to the loose shape the bridge consumes. */
function asSessionEvent(event: unknown): SessionEvent {
  if (event === null || typeof event !== 'object') return {};
  return event as SessionEvent;
}

/**
 * Create the runtime that owns one live agent per chat session.
 *
 * @param ctx cordis context of the plugin
 */
export function createRuntime(ctx: RuntimeContext, options: RuntimeOptions): ChatRuntime {
  const { cwd, sessionPrefix = 'chat', model, log, workspacePath, getSnapshot } = options;
  const live = new Map<string, AgentEntry>();
  const listeners = new Set<(sessionId: string, event: SessionEvent) => void>();
  const highestSeq = new Map<string, number>();
  /** In-flight agent creations, so a duplicated delivery cannot race itself. */
  const pending = new Map<string, Promise<AgentEntry>>();

  /**
   * Deliver one session event to every listener, once.
   *
   * The agent's own context and the plugin context both publish the same event,
   * and the sequence number keeps a doubled delivery from answering twice.
   */
  function publish(sessionId: string, event: SessionEvent | AgentEvent): void {
    const seq = typeof event?.seq === 'number' ? event.seq : undefined;
    if (seq !== undefined) {
      if (seq <= (highestSeq.get(sessionId) ?? -1)) return;
      highestSeq.set(sessionId, seq);
    }
    for (const listener of listeners) {
      try {
        listener(sessionId, event);
      } catch (error) {
        log(`session listener failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  ctx.on?.('session/event', (session: unknown, event: unknown) => {
    // Every session is published, not only the chat ones: a session that asked
    // the operator on WhatsApp reports its turn to that chat.
    const sessionId = eventSessionId(session);
    if (!sessionId) return;
    publish(sessionId, asSessionEvent(event));
  });

  /** Read one host service from the plugin context, typed structurally. */
  const get = <T>(name: string): T | undefined => {
    const value = typeof ctx.get === 'function' ? ctx.get(name) : undefined;
    return value === null || value === undefined ? undefined : (value as T);
  };

  /** What the host would use with no plugin policy at all. */
  function hostDefault(): ModelSelection | null {
    if (model?.provider && model?.model) return { provider: model.provider, model: model.model };
    const fallback = get<AgentDefaultModelService>('agentDefaultModel');
    const selection = fallback?.currentSelection?.();
    return selection ? { provider: selection.provider, model: selection.model } : null;
  }

  /**
   * The models the host serves, grouped by provider. Empty when the `llm`
   * service is unavailable, and the page falls back to a text field then.
   */
  async function listModels(): Promise<ModelCatalogEntry[]> {
    const llm = get<LlmService>('llm');
    if (!llm?.listProviders || !llm?.listModels) return [];
    const providers = llm.listProviders() ?? [];
    const catalog: ModelCatalogEntry[] = [];
    for (const entry of providers) {
      const provider = typeof entry === 'string' ? entry : entry?.provider ?? entry?.id;
      if (!provider) continue;
      let models: ReadonlyArray<string | LlmModelInfoLike | null | undefined> = [];
      try {
        models = (await llm.listModels(String(provider))) ?? [];
      } catch (error) {
        log(`listing models for ${provider} failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      catalog.push({
        provider: String(provider),
        models: models
          .map((item) => (typeof item === 'string' ? item : item?.id ?? item?.model))
          .filter((id): id is string => typeof id === 'string' && id.length > 0)
          .map(String),
      });
    }
    return catalog;
  }

  const baseDeps: RuntimeBaseDeps = { ctx, cwd, sessionPrefix, log, workspacePath, getSnapshot, get };
  const deps: RuntimeDeps = { ...baseDeps, publish, hostDefault, live, pending };

  /** Register one session-event listener for the bridge. */
  function onSessionEvent(callback: (sessionId: string, event: SessionEvent) => void): () => boolean {
    listeners.add(callback);
    return () => listeners.delete(callback);
  }

  return {
    ensureAgent: (sessionId: string, agentOptions: EnsureAgentOptions) => ensureAgent(deps, sessionId, agentOptions),
    ensureQuotedAgent: (sessionId: string, quotedOptions) => ensureQuotedAgent(deps, sessionId, quotedOptions),
    destroyAgent: (sessionId: string) => destroyAgent(deps, sessionId),
    buildUserMessage: (text: string, media?: InboundMedia | null) => buildUserMessage(deps, text, media),
    onSessionEvent,
    live,
    hostDefault,
    listModels,
    listSessions: (sessionOptions?: { limit?: number }) => listSessions(baseDeps, sessionOptions),
    statSession: (id: string) => statSession(baseDeps, id),
  };
}
