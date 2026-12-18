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
import type { AgentEntry, AgentEvent, ChatRuntime, ModelSelection, ResolvedConfig, RuntimeOptions, SessionEvent } from './types.js';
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
/**
 * Create the runtime that owns one live agent per chat session.
 *
 * @param ctx cordis context of the plugin
 */
export declare function createRuntime(ctx: RuntimeContext, options: RuntimeOptions): ChatRuntime;
