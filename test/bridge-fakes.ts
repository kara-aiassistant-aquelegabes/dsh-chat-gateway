/** Fake host services and record shapes shared by the bridge test harness. */
import type { DriverStatus, MessageKey } from '../dist/types.js';

/** One stored session header as the fake persistence layer reports it. */
export interface StoredSessionHeader {
  id: string;
  createdAt: number;
  cwd: string;
  agentPreset?: string;
}

/** One session event delivered to the bridge listener; content is read as text. */
export interface TestSessionEvent {
  type?: string;
  seq?: number;
  data?: {
    message?: { content?: Array<{ type?: string; text: string }> };
  };
  error?: unknown;
  payload?: { error?: unknown } | null;
}

/** Listener signature the bridge registers for the session event feed. */
export type SessionListener = (session: { header: { id: string } }, event: TestSessionEvent) => unknown;

/** One outbound text the fake driver recorded. */
export interface SentMessage { jid: string; text: string; id: string; }

/** One message deletion the fake driver recorded. */
export interface DeletedMessage { jid: string; key: MessageKey; }

/** One followup a fake agent received, with its content read as text blocks. */
export interface RecordedFollowup {
  sessionId: string;
  message: { content: Array<{ text: string }> };
}

/** System-prompt section recorded by the fake prompt service. */
export interface PromptSection { name: string; order?: number; text?: string; }

/** Tool restriction recorded by the fake tools service. */
export interface ToolRestriction { deny: string[]; }

/** Driver facade the tests can override per scenario while calls are recorded. */
export interface FakeDriver {
  sendText(jid: string, text: string): Promise<{ id: string } | null>;
  deleteMessage(jid: string, key: MessageKey): Promise<boolean>;
  sendReaction(jid: string, key: MessageKey | null | undefined, emoji: string): Promise<boolean>;
  sendTyping(jid: string, state: string): Promise<void>;
  sendFile(jid: string, path: string): Promise<boolean>;
  leaveGroup(jid: string): Promise<boolean>;
  status(): DriverStatus;
}

/** Fake host agent the runtime adopts from the live registry. */
export interface HostAgent {
  session: { header: { id: string; cwd: string } };
  ctx: {
    on(event: string, listener: (...args: unknown[]) => void): () => void;
    get(name: string): unknown;
  };
  followup(message: unknown): void;
  dispose(): Promise<void>;
}

/** Services the runtime reads from the fake plugin context. */
export interface PluginServices {
  agentDefaultModel: { currentSelection(): { provider: string; model: string } };
  attachments: { saveImage(image: unknown): Promise<{ id: string }> };
  workspaceRegistry: { archivedSessionIds: string[] };
  sessionPersistence: {
    list(): Promise<Array<{ header: StoredSessionHeader }>>;
    stat(id: string): Promise<{ header: StoredSessionHeader } | undefined>;
  };
}

/** Services the agent-scoped setup callback reads from the fake context. */
export interface AgentServices {
  agentPresets: { mount(agentCtx: unknown, id: string): Promise<void> };
  systemPrompt: { section(definition: PromptSection): () => void };
  tools: {
    register(definition: { name: string }): () => void;
    restrict(restriction: ToolRestriction): () => void;
  };
}
