/**
 * Shared structural types of the host modules.
 *
 * Every module that crosses a boundary (configuration, inbound records, driver
 * facade, runtime and bridge) takes its shapes from here, so the modules cannot
 * drift and the browser half never has to import host code.
 */
import type { Agent } from '@deepseek-ai/dsh-agent';
import type { UserMessage } from '@deepseek-ai/dsh-llm';
import type { ContentLocale, MessageKey as MessageTextKey } from './shared/message-defaults.js';
/** Provider and model id of a model selection. */
export interface ModelSelection {
    readonly provider: string;
    readonly model: string;
}
/** Trigger mode of one authorized group. */
export type GroupMode = 'mention' | 'react' | 'always' | 'off';
/** Authorized direct-message route. */
export interface RouteEntry {
    readonly kind: 'dm';
    readonly user: string;
    readonly jid: string;
    readonly preset: string;
    readonly label: string;
}
/** Authorized group with its resolved sender set. */
export interface GroupEntry {
    readonly jid: string;
    readonly user: string;
    readonly preset: string;
    readonly mode: GroupMode;
    readonly senders: Set<string>;
}
/** Text of every canned reply, keyed like the shared message table. */
export type ResolvedMessages = Record<MessageTextKey, string>;
/** Silence window of the group policy, in minutes of the day. */
export interface QuietWindow {
    readonly from: number | null;
    readonly to: number | null;
}
/** Silence window with the mention exemption of the resolved policy. */
export interface QuietPolicy extends QuietWindow {
    readonly exceptMentions: boolean;
}
/** Group behavior of the resolved configuration. */
export interface GroupPolicy {
    readonly foreign: 'leave' | 'ignore';
    readonly contextMessages: number;
    readonly media: boolean;
    readonly maxTurnsPerHour: number;
    readonly quiet: QuietPolicy;
    readonly reactKeywords: string[];
}
/** Immutable runtime snapshot returned by resolveConfig. */
export interface ResolvedConfig {
    readonly enabled: boolean;
    readonly authDir: string;
    readonly workspace: string;
    readonly sessionGroup: string;
    readonly sessionTitleZone: string;
    readonly pairingReset: boolean;
    readonly pairingPhone: string;
    readonly defaultDmPreset: string;
    readonly strangers: 'refuse' | 'ignore';
    readonly locale: ContentLocale;
    readonly allowedModels: string[];
    readonly defaultModel: ModelSelection | null;
    readonly adoptGroups: Set<string>;
    readonly notifyRoute: string;
    readonly sendInSubagents: boolean;
    readonly askTimeoutMinutes: number;
    readonly bridgeReply: 'summary' | 'full';
    readonly summaryMaxChars: number;
    readonly messages: ResolvedMessages;
    readonly routes: RouteEntry[];
    readonly routeByUser: Map<string, RouteEntry>;
    readonly groups: GroupEntry[];
    readonly groupByUser: Map<string, GroupEntry>;
    readonly group: GroupPolicy;
    readonly problems: string[];
}
/** WhatsApp message key carried back to Baileys for quotes, reactions and deletes. */
export interface MessageKey {
    readonly id?: string | null;
    readonly remoteJid?: string | null;
    readonly fromMe?: boolean | null;
    readonly participant?: string | null;
    readonly remoteJidAlt?: string;
    readonly participantAlt?: string;
}
/** Image metadata the driver keeps while it downloads the payload. */
export interface InboundImage {
    readonly mime: string;
}
/** Downloaded image payload attached by the driver before delivery. */
export interface InboundMedia {
    readonly kind: 'image';
    readonly data: Buffer;
    readonly mime: string;
}
/** Normalized inbound message the driver hands to the bridge. */
export interface InboundRecord {
    readonly chatJid: string;
    readonly group: boolean;
    readonly chatUser: string;
    readonly chatIdentities: string[];
    readonly senderJid: string;
    readonly senderUser: string;
    readonly senderIdentities: string[];
    readonly text: string;
    readonly mentioned: string[];
    readonly replyToUser: string | null;
    readonly quotedId: string | null;
    readonly image: InboundImage | null;
    media?: InboundMedia | null;
    readonly key: MessageKey;
    readonly raw: unknown;
}
/** Loose payload of one durable session event. */
export interface SessionEventData {
    readonly message?: unknown;
    readonly name?: unknown;
}
/** Loose shape of one session event the bridge reacts to. */
export interface SessionEvent {
    readonly type?: string;
    readonly seq?: number;
    readonly data?: SessionEventData | null;
}
/** Loose shape of one agent-scoped event the runtime reports. */
export interface AgentEvent {
    readonly type?: string;
    readonly seq?: number;
    readonly error?: unknown;
    readonly payload?: {
        readonly error?: unknown;
    } | null;
    readonly data?: SessionEventData | null;
}
/** Connection and pairing state reported by the WhatsApp driver. */
export interface DriverStatus {
    readonly connected: boolean;
    readonly ownUser: string | null;
    readonly ownLid?: string | null;
    readonly ownIdentities?: string[];
    readonly pairing: boolean;
    readonly qr: string | null;
    readonly code?: string | null;
}
/** Delivery primitives the bridge calls on the live socket. */
export interface DriverFacade {
    sendText(jid: string, text: string): Promise<MessageKey | null>;
    deleteMessage(jid: string, key: MessageKey | null | undefined): Promise<boolean>;
    sendReaction(jid: string, key: MessageKey | null | undefined, emoji: string): Promise<boolean>;
    sendTyping(jid: string, state: string): Promise<void>;
    sendFile(jid: string, path: string): Promise<boolean>;
    leaveGroup(jid: string): Promise<boolean>;
    status(): DriverStatus;
}
/** Input of the fire-and-forget send entry point. */
export interface SendMessageInput {
    readonly jid: string;
    readonly text: string;
    readonly sessionId: string;
}
/** Result returned by the fire-and-forget send entry point. */
export interface SendMessageResult {
    readonly sent: boolean;
    readonly jid?: string;
    readonly error?: string;
}
/** Full driver surface owned by the plugin lifecycle. */
export interface WhatsAppDriver extends DriverFacade {
    start(): Promise<void>;
    stop(): void;
    resetCredential(): void;
}
/** Options of createWhatsAppDriver. */
export interface WhatsAppDriverOptions {
    readonly authDir: string;
    readonly onInbound?: (record: InboundRecord) => void | Promise<void>;
    readonly onGroupJoined?: (groupJid: string) => void;
    readonly onLoggedOut?: (reason: string) => void;
    readonly log: (text: string) => void;
    readonly getPairingPhone?: () => string;
}
/** One provider and the model ids it serves in the catalog. */
export interface ModelCatalogEntry {
    readonly provider: string;
    readonly models: string[];
}
/** One session row offered by `/sessions`. */
export interface SessionListRow {
    readonly id: string;
    readonly createdAt: number;
    readonly alive: boolean;
    readonly title: string;
}
/** Stored session header summary read before binding a chat to it. */
export interface SessionStat {
    readonly id: string;
    readonly cwd: string | null;
}
/** Channel hooks the bridge gives the runtime for one chat session. */
export interface ChatHooks {
    react?: (emoji: string) => boolean | Promise<boolean>;
}
/** Options the bridge passes to runtime.ensureAgent. */
export interface EnsureAgentOptions {
    readonly preset?: string;
    readonly label?: string;
    readonly kind: 'dm' | 'group';
    readonly hooks?: ChatHooks;
    readonly selection?: ModelSelection | null;
    readonly title?: string;
    readonly titleFor?: (id: string) => string;
}
/** Options the bridge passes to runtime.ensureQuotedAgent. */
export interface QuotedAgentOptions {
    readonly kind: 'dm' | 'group';
    readonly hooks?: ChatHooks;
}
/** One live agent owned (or adopted) by the runtime. */
export interface AgentEntry {
    sessionId: string;
    requestedId: string;
    preset?: string;
    hooks?: ChatHooks;
    adopted: boolean;
    agent: Agent;
    followup(message: UserMessage): void;
    dispose(): Promise<void>;
}
/** Options of createRuntime. */
export interface RuntimeOptions {
    readonly cwd?: string;
    readonly sessionPrefix?: string;
    readonly model?: ModelSelection;
    readonly log: (text: string) => void;
    readonly workspacePath?: string;
    readonly getSnapshot?: () => ResolvedConfig;
}
/** Public surface of the session runtime used by bridge and index. */
export interface ChatRuntime {
    ensureAgent(sessionId: string, options: EnsureAgentOptions): Promise<AgentEntry>;
    ensureQuotedAgent(sessionId: string, options: QuotedAgentOptions): Promise<AgentEntry>;
    destroyAgent(sessionId: string): Promise<boolean>;
    buildUserMessage(text: string, media?: InboundMedia | null): Promise<UserMessage>;
    onSessionEvent(callback: (sessionId: string, event: SessionEvent) => void): () => boolean;
    live: Map<string, AgentEntry>;
    hostDefault(): ModelSelection | null;
    listModels(): Promise<ModelCatalogEntry[]>;
    listSessions(options?: {
        limit?: number;
    }): Promise<SessionListRow[]>;
    statSession(id: string): Promise<SessionStat | null>;
}
/** One option of a question asked through the channel. */
export interface AskQuestionOption {
    readonly label: string;
    readonly description?: string;
}
/** Input of the bridge entry point the whatsapp_ask tool calls. */
export interface AskQuestionInput {
    readonly sessionId: string;
    readonly question: string;
    readonly detail?: string;
    readonly options?: AskQuestionOption[];
    readonly multiSelect?: boolean;
    readonly timeoutMinutes?: number;
    readonly session?: string;
    readonly signal?: AbortSignal;
}
/** Answer or refusal returned by the bridge and the tool. */
export interface AskAnswer {
    answered?: boolean;
    selected?: string[];
    custom?: string;
    source?: string;
    forward?: string;
    timedOut?: boolean;
    cancelled?: boolean;
    error?: string;
}
/** Live session handle the tool reads its identity from. */
export interface AskAgent {
    readonly session?: {
        readonly header?: {
            readonly id?: string;
        };
    };
}
/** Question handed to the Web interface card when the chat wait expires. */
export interface EscalateInput {
    readonly question: string;
    readonly detail: string;
    readonly options: AskQuestionOption[];
    readonly multiSelect: boolean;
    readonly agent: AskAgent;
    readonly signal?: AbortSignal;
}
/** Live-root check registry read by the whatsapp_ask tool. */
export interface AskToolRegistry {
    get?(id: string): unknown;
    roots?(): readonly unknown[];
}
/** Options of buildAskTool. */
export interface AskToolOptions {
    readonly ask: (input: AskQuestionInput) => Promise<AskAnswer | null | undefined>;
    readonly describeSession?: (agent: AskAgent) => string;
    readonly escalate?: (input: EscalateInput) => Promise<AskAnswer | null>;
    readonly registry?: AskToolRegistry;
    readonly log?: (text: string) => void;
}
/** Options of createBridge. */
export interface BridgeOptions {
    readonly getSnapshot: () => ResolvedConfig;
    readonly runtime: ChatRuntime;
    readonly driver: DriverFacade;
    readonly log: (text: string) => void;
}
/** Public surface of the bridge. */
export interface ChatBridge {
    handleInbound(record: InboundRecord): Promise<void>;
    wire(): void;
    send(jid: string, text: string): Promise<boolean>;
    sendToRegistered(input: SendMessageInput): Promise<SendMessageResult>;
    ask(input: AskQuestionInput): Promise<AskAnswer>;
    isKnownGroup(groupJid: string): boolean;
    shouldLeaveForeignGroups(): boolean;
}
