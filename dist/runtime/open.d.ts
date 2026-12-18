/**
 * Opening and adopting agents for a chat session.
 *
 * Resume first, adoption of a host-held agent when it is safe, and a fresh
 * fallback id when the stored session is stuck: every path ends with one live
 * handle and the id the agent actually landed on.
 */
import type { Agent, AgentOptions } from '@deepseek-ai/dsh-agent';
import type { AgentHandleLike, RuntimeAgentSetup, RuntimeContext, RuntimeCreateMeta } from '../runtime.js';
import type { ResolvedConfig } from '../types.js';
/** Dependencies of the adoption check. */
export interface AdoptDeps {
    readonly ctx: RuntimeContext;
    readonly cwd?: string;
    readonly sessionPrefix: string;
    readonly getSnapshot?: () => ResolvedConfig;
    readonly log: (text: string) => void;
}
/** Dependencies of one open attempt on an exact session id. */
export interface OpenAttemptDeps {
    readonly ctx: RuntimeContext;
    readonly cwd?: string;
    readonly log: (text: string) => void;
    readonly meta: RuntimeCreateMeta;
    readonly agentOptions?: AgentOptions;
    readonly setup: RuntimeAgentSetup;
}
/** Full dependencies of opening a chat session, including adoption. */
export interface OpenDeps extends AdoptDeps, OpenAttemptDeps {
}
/** One opened handle and whether creating it was what succeeded. */
export interface OpenAttempt {
    readonly handle: AgentHandleLike;
    readonly createdNow: boolean;
}
/** Result of opening a chat session on its effective id. */
export interface OpenedSession {
    readonly handle: AgentHandleLike;
    readonly effectiveId: string;
    readonly adopted: boolean;
    readonly createdNow: boolean;
}
/**
 * A session carries the cwd it was created with.
 *
 * DSH validates workspace membership against it, so a session created before
 * the working directory changed is treated like a stuck one.
 */
export declare function cwdMismatch(handle: unknown, cwd: string | undefined): string | null;
/**
 * The agent the host already holds for this session, when it is safe to use.
 *
 * A group is adopted only when the operator listed it in `adoptGroupsText`,
 * because the host agent keeps its own tool set.
 */
export declare function adoptable(id: string, deps: AdoptDeps): Agent | null;
/** One attempt to open an agent on an exact session id, resuming first. */
export declare function openAgent(id: string, deps: OpenAttemptDeps): Promise<OpenAttempt>;
/**
 * Continue a stuck session on a fresh fallback id (`#2`, `#3`, `#4`).
 *
 * A write handle nobody released cannot be reopened in this process, so the
 * chat moves to the next free id instead of refusing every message.
 */
export declare function openStuckFallback(sessionId: string, original: unknown, deps: OpenDeps): Promise<OpenedSession>;
/** Open a chat session, preferring adoption and falling back when stuck. */
export declare function openSession(sessionId: string, deps: OpenDeps): Promise<OpenedSession>;
