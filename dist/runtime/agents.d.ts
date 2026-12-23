/**
 * Live chat agents: composition, adoption, workspace attach and user messages.
 *
 * One entry per chat session, with the preset mounted, the channel prompt note
 * and the reaction tool registered, and the event feed wired back to the
 * runtime's bridge listeners.
 */
import type { Agent } from '@deepseek-ai/dsh-agent';
import type { UserMessage } from '@deepseek-ai/dsh-llm';
import type { RuntimeDeps } from '../runtime.js';
import type { AgentEntry, EnsureAgentOptions, InboundMedia } from '../types.js';
/** Subscribe to the agent's own event feed and report errors under the chat id. */
export declare function subscribeAgentEvents(deps: RuntimeDeps, sessionId: string, agent: Agent): unknown;
/**
 * Attach a session to the workspace tab it should appear in, creating the
 * workspace when that path is not registered yet. Failures are logged only.
 */
export declare function attachWorkspace(deps: RuntimeDeps, sessionId: string): Promise<void>;
/**
 * Create one live agent entry for a chat session.
 *
 * Adoption of a host-held agent, stuck-session fallback and the final entry
 * (including the event subscription and title) happen here.
 */
export declare function createAgentEntry(deps: RuntimeDeps, sessionId: string, { preset, label, kind, hooks, selection: wanted, title, titleFor }: EnsureAgentOptions): Promise<AgentEntry>;
/** Return the live entry for a chat session, creating it when needed. */
export declare function ensureAgent(deps: RuntimeDeps, sessionId: string, options: EnsureAgentOptions): Promise<AgentEntry>;
/** Dispose the live entry of one chat session and forget it. */
export declare function destroyAgent(deps: RuntimeDeps, sessionId: string): Promise<boolean>;
/** Store a downloaded WhatsApp image as a DSH attachment, or null. */
export declare function saveImage(deps: RuntimeDeps, media: InboundMedia): Promise<unknown>;
/** Build the user message a chat turn receives, attaching an image when possible. */
export declare function buildUserMessage(deps: RuntimeDeps, text: string, media?: InboundMedia | null): Promise<UserMessage>;
