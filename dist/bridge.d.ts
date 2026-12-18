/**
 * The bridge: inbound WhatsApp records become DSH turns, and DSH session
 * events become WhatsApp messages.
 *
 * This module owns the per-chat maps and sequences the submodules; delivery,
 * commands, inbound handling and questions each live in their own file.
 */
import type { AskAnswer, AskQuestionOption, BridgeOptions, ChatBridge, ChatRuntime, DriverFacade, MessageKey, ModelSelection, ResolvedConfig } from './types.js';
export { parseCommand } from './bridge/commands.js';
/** One question waiting in a chat for the operator's answer. */
export interface PendingQuestion {
    readonly keys: MessageKey[];
    readonly options: AskQuestionOption[];
    readonly multiSelect: boolean;
    finish(value: AskAnswer): void;
}
/** A session that reports its turn summary to a chat after asking there. */
export interface BridgeEntry {
    readonly jid: string;
    readonly until: number;
    readonly label: string;
    texts: string[];
}
/** The inbound message a chat session last answered to. */
export interface InboundTarget {
    readonly jid: string;
    readonly key: MessageKey;
}
/** One recent group message kept as context for the next turn. */
export interface HistoryEntry {
    readonly who: string;
    readonly text: string;
}
/** Per-chat maps and services shared by the bridge submodules. */
export interface BridgeShared {
    readonly getSnapshot: () => ResolvedConfig;
    readonly runtime: ChatRuntime;
    readonly driver: DriverFacade;
    readonly log: (text: string) => void;
    readonly lastInbound: Map<string, InboundTarget>;
    readonly history: Map<string, HistoryEntry[]>;
    readonly leftGroups: Set<string>;
    readonly pausedNotice: Set<string>;
    readonly delivered: Map<string, number>;
    readonly recentContent: Map<string, number>;
    readonly unroutable: Set<string>;
    readonly sentRecently: Map<string, number>;
    readonly modelOverrides: Map<string, ModelSelection | null>;
    readonly sessionVariants: Map<string, string>;
    readonly pendingQuestions: Map<string, PendingQuestion[]>;
    readonly bridged: Map<string, BridgeEntry>;
    readonly chatTurns: Set<string>;
}
/** Shared state plus the helpers every bridge step calls. */
export interface BridgeState extends BridgeShared {
    readonly stateFile: () => string;
    readonly rotateSession: (canonicalUser: string, currentId: string) => string;
    readonly send: (jid: string, text: string) => Promise<boolean>;
    readonly remember: (groupChatUser: string, senderUser: string, text: string, limit: number) => void;
    readonly groupContext: (groupChatUser: string, limit: number) => string;
    readonly pendingFor: (chatJid: string) => PendingQuestion[] | null;
    readonly removePending: (chatJid: string, entry: PendingQuestion) => void;
}
/**
 * Create the bridge.
 *
 * @param options current resolved config, runtime, WhatsApp driver and logger
 */
export declare function createBridge({ getSnapshot, runtime, driver, log }: BridgeOptions): ChatBridge;
