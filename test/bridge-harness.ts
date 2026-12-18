/**
 * Shared harness for the bridge end-to-end tests: it wires the real runtime and
 * bridge over fake host services, a fake agent registry and a fake driver, so
 * each test drives the full inbound path without a socket or a DSH process.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBridge } from '../dist/bridge.js';
import { resolveConfig } from '../dist/config.js';
import { createRuntime } from '../dist/runtime.js';
import type { RuntimeCreateAgentOptions, RuntimeContext } from '../dist/runtime.js';
import type { ChatBridge, DriverFacade, DriverStatus, InboundRecord, MessageKey } from '../dist/types.js';

/** Authorized direct-message number used by most cases. */
export const AUTH = '5511999999999';
/** Second authorized direct-message number, used as a group sender. */
export const PARTNER = '5511888888888';
/** Number with no route, used for refusal and group-sender cases. */
export const STRANGER = '5511777777777';
/** Group id the default harness configuration authorizes. */
export const GROUP = '120363000000000000';
/** The bot's own number, mentioned to address it in a group. */
export const OWN = '5511966666666';

/** One stored session header as the fake persistence layer reports it. */
export interface StoredSessionHeader {
  id: string;
  createdAt: number;
  cwd: string;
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
interface AgentServices {
  agentPresets: { mount(agentCtx: unknown, id: string): Promise<void> };
  systemPrompt: { section(definition: PromptSection): () => void };
  tools: {
    register(definition: { name: string }): () => void;
    restrict(restriction: ToolRestriction): () => void;
  };
}

/** Configuration overrides one harness build accepts. */
export type HarnessOverrides = Record<string, unknown>;

/** Options of one harness build. */
export interface HarnessBuildOptions {
  keepStateOf?: BridgeHarness;
  cwd?: string;
}

/** Everything a test needs to drive the bridge and inspect its effects. */
export interface BridgeHarness {
  bridge: ChatBridge;
  driver: FakeDriver;
  sent: SentMessage[];
  followups: RecordedFollowup[];
  created: RuntimeCreateAgentOptions[];
  sections: PromptSection[];
  mounts: string[];
  registeredTools: string[];
  restrictions: ToolRestriction[];
  logs: string[];
  listeners: SessionListener[];
  liveAgents: Map<string, HostAgent>;
  storedSessions: StoredSessionHeader[];
  services: PluginServices;
  deleted: DeletedMessage[];
  authDir: string;
  cleanup(): void;
}

/**
 * Build the whole inbound path with fakes: no socket, no DSH process. The fake
 * agent records followups and composes through a fake setup context, so the
 * runtime and bridge are exercised exactly as they run.
 */
export function harness(overrides: HarnessOverrides = {}, options: HarnessBuildOptions = {}): BridgeHarness {
  // `keepStateOf` reuses another harness's credential directory, so a test can
  // rebuild the bridge the way a restart does and still see the stored state.
  const inherited = options.keepStateOf?.authDir;
  const root = inherited ? join(inherited, '..') : mkdtempSync(join(tmpdir(), 'chat-gateway-e2e-'));
  const authDir = join(root, 'whatsapp');
  const sent: SentMessage[] = [];
  const deleted: DeletedMessage[] = [];
  const followups: RecordedFollowup[] = [];
  const created: RuntimeCreateAgentOptions[] = [];
  const sections: PromptSection[] = [];
  const mounts: string[] = [];
  const registeredTools: string[] = [];
  const restrictions: ToolRestriction[] = [];
  const logs: string[] = [];
  const listeners: SessionListener[] = [];
  /** Sessions the fake host holds, keyed by session id. */
  const liveAgents = new Map<string, HostAgent>();
  /** Sessions the fake store knows about, as the durable backend would report them. */
  const storedSessions: StoredSessionHeader[] = [];

  const pluginServices: PluginServices = {
    agentDefaultModel: { currentSelection: () => ({ provider: 'test-provider', model: 'test-model' }) },
    attachments: { saveImage: async () => ({ id: 'attachment-1' }) },
    // The archive set the Web interface writes when a session is hidden.
    workspaceRegistry: { archivedSessionIds: [] },
    sessionPersistence: {
      list: async () => storedSessions.map((header) => ({ header })),
      stat: async (id: string) => {
        const header = storedSessions.find((entry) => String(entry.id) === String(id));
        return header ? { header } : undefined;
      },
    },
  };
  const agentServices: AgentServices = {
    agentPresets: {
      mount: async (_agentCtx, id) => {
        mounts.push(id);
      },
    },
    systemPrompt: {
      section: (definition) => {
        sections.push(definition);
        return () => {};
      },
    },
    tools: {
      register: (definition) => {
        registeredTools.push(definition.name);
        return () => {};
      },
      restrict: (restriction) => {
        restrictions.push(restriction);
        return () => {};
      },
    },
  };

  const ctx = {
    get: (name: string) => pluginServices[name as keyof PluginServices],
    on: (event: string, handler: SessionListener) => {
      if (event === 'session/event') listeners.push(handler);
      return () => {};
    },
    effect: (fn: (cleanup: () => void) => unknown) => fn(() => {}),
    agents: {
      // A session the host already holds, as the Web interface leaves it.
      get: (id: string) => liveAgents.get(String(id)) ?? undefined,
      roots: () => [...liveAgents.values()],
      currentInitiator: () => undefined,
      resume: async () => {
        throw new Error('session is not persisted');
      },
      create: async (createOptions: RuntimeCreateAgentOptions) => {
        created.push(createOptions);
        if (createOptions.setup) {
          await createOptions.setup({
            get: (name: string) => agentServices[name as keyof AgentServices],
            on: () => () => {},
          });
        }
        return {
          agent: {
            followup: (message: unknown) =>
              followups.push({
                sessionId: String(createOptions.sessionId),
                message: message as RecordedFollowup['message'],
              }),
          },
          dispose: async () => {},
        };
      },
    },
  };

  const driver: FakeDriver = {
    sendText: async (jid, text) => {
      const id = `sent-${sent.length + 1}`;
      sent.push({ jid, text, id });
      return { id };
    },
    deleteMessage: async (jid, key) => {
      deleted.push({ jid, key });
      return true;
    },
    sendReaction: async () => true,
    sendTyping: async () => {},
    sendFile: async () => true,
    leaveGroup: async () => true,
    status: () => ({ connected: true, ownUser: OWN, pairing: false, qr: null }),
  };

  /** Resolve the current configuration snapshot the runtime and bridge read. */
  const snapshot = () =>
    resolveConfig({
      enabled: true,
      authDir,
      workspace: '/app/data',
      // The canned replies are asserted in Portuguese below; the default locale
      // is English, so the harness pins the language it tests.
      locale: 'pt-BR',
      // The silence window is covered by the pure suite; here it must not
      // depend on the wall clock, so from === to disables it.
      quietFrom: '00:00',
      quietTo: '00:00',
      routes: [
        { jid: AUTH, preset: 'alpha', label: 'owner' },
        { jid: PARTNER, preset: 'beta' },
      ],
      groupJid: `${GROUP}@g.us`,
      groupPreset: 'chat-group',
      groupMode: 'mention',
      ...overrides,
    });

  const runtime = createRuntime(ctx as unknown as RuntimeContext, {
    cwd: options.cwd ?? '/app/data',
    sessionPrefix: 'chat',
    log: (line) => logs.push(line),
    getSnapshot: snapshot,
  });
  const bridge = createBridge({
    getSnapshot: snapshot,
    runtime,
    driver: driver as unknown as DriverFacade,
    log: (line) => logs.push(line),
  });
  bridge.wire();

  /** Remove the temporary credential and state directory unless it is shared. */
  const cleanup = () => {
    if (inherited) return; // the caller owns a shared directory
    rmSync(root, { recursive: true, force: true });
  };
  return {
    bridge,
    driver,
    sent,
    followups,
    created,
    sections,
    mounts,
    registeredTools,
    restrictions,
    logs,
    listeners,
    liveAgents,
    storedSessions,
    services: pluginServices,
    deleted,
    authDir,
    cleanup,
  };
}

/** Unique message id per call: the bridge filters duplicate deliveries by id. */
let messageSeq = 0;

/** Return one fresh message id for a fake delivery. */
export function nextKey(): string {
  messageSeq += 1;
  return `key-${messageSeq}`;
}

/** Build one direct-message inbound record from the sender's number. */
export function dm(senderUser: string, text = 'oi'): InboundRecord {
  const jid = `${senderUser}@s.whatsapp.net`;
  return {
    chatJid: jid,
    group: false,
    chatUser: senderUser,
    chatIdentities: [senderUser],
    senderJid: jid,
    senderUser,
    senderIdentities: [senderUser],
    text,
    mentioned: [],
    replyToUser: null,
    quotedId: null,
    image: null,
    key: { id: nextKey(), remoteJid: jid, fromMe: false },
    raw: null,
  };
}

/** Build one group inbound record, with optional fields such as mentions. */
export function groupMessage(senderUser: string, text: string, extra: Partial<InboundRecord> = {}): InboundRecord {
  const senderJid = `${senderUser}@s.whatsapp.net`;
  const groupJid = `${GROUP}@g.us`;
  return {
    chatJid: groupJid,
    group: true,
    chatUser: GROUP,
    chatIdentities: [GROUP],
    senderJid,
    senderUser,
    senderIdentities: [senderUser],
    text,
    mentioned: [],
    replyToUser: null,
    quotedId: null,
    image: null,
    key: { id: nextKey(), remoteJid: groupJid, fromMe: false },
    raw: null,
    ...extra,
  };
}

/**
 * A fake agent the host holds for a session: a live write handle in the Web
 * interface looks exactly like this from inside the process.
 */
export function hostAgent(sessionId: string, { cwd = '/app/data' }: { cwd?: string } = {}) {
  const followups: unknown[] = [];
  const state = { disposed: 0 };
  const agent: HostAgent = {
    session: { header: { id: sessionId, cwd } },
    ctx: { on: () => () => {}, get: () => undefined },
    followup: (message) => followups.push(message),
    dispose: async () => {
      state.disposed += 1;
    },
  };
  return { agent, followups, state };
}

/** Wait a short beat so asynchronous listeners settle before assertions. */
export const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 10));

/** Deliver one session event to the bridge as the runtime listener would. */
export function emit(h: BridgeHarness, sessionId: string, event: TestSessionEvent): void {
  const listener = h.listeners[0];
  if (!listener) throw new Error('bridge did not register a session listener');
  listener({ header: { id: sessionId } }, event);
}
