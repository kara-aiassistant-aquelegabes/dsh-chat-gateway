/**
 * Configuration schema and the entry point of the configuration helpers.
 *
 * The schema is the Plugin page form: the host projects every field from here,
 * so names, defaults and descriptions are user-facing text. Every editable
 * field is `.volatile()` because the host only applies volatile fields live;
 * anything else would remount the plugin and drop the WhatsApp socket on each
 * save. The plugin therefore reads values through {@link readField} at use
 * time instead of capturing them once.
 */
import z from '@deepseek-ai/schemastery';
export * from './config-parse.js';
export * from './config-lookup.js';
export { resolveConfig } from './config-resolve.js';
export declare const DEFAULT_HELP: string;
export declare const DEFAULT_PING: string;
export declare const DEFAULT_REFUSAL: string;
export declare const DEFAULT_PAUSED: string;
export declare const DEFAULT_RESUMED: string;
export declare const DEFAULT_SESSION_RESET: string;
export declare const DEFAULT_SESSION_NONE: string;
export declare const DEFAULT_UNKNOWN_COMMAND: string;
export declare const DEFAULT_SEND_USAGE: string;
export declare const DEFAULT_SEND_FAILED: string;
export declare const DEFAULT_MODEL_LIST: string;
export declare const DEFAULT_MODEL_CHANGED: string;
export declare const DEFAULT_MODEL_ERROR: string;
export declare const DEFAULT_TURN_FAILED: string;
export declare const DEFAULT_SESSION_LIST: string;
export declare const DEFAULT_SESSION_CHANGED: string;
export declare const DEFAULT_SESSION_UNKNOWN: string;
export declare const DEFAULT_TURN_SUMMARY: string;
/** Config schema for the Settings > Plugins form. */
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    enabled: z<boolean, boolean, "volatile-defined">;
    authDir: z<string, string, "volatile-defined">;
    workspace: z<string, string, "volatile-defined">;
    pairingReset: z<boolean, boolean, "volatile-defined">;
    pairingPhone: z<string, string, "volatile-defined">;
    routes: z<({
        jid?: string | null | undefined;
        preset?: string | null | undefined;
        label?: string | null | undefined;
    } & import("@deepseek-ai/cosmokit").Dict)[], Schemastery.ObjectT<NoInfer<{
        jid: z<string, string, "defined">;
        preset: z<string, string, "defined">;
        label: z<string, string, "defined">;
    }>>[], "defined">;
    routesText: z<string, string, "volatile-defined">;
    defaultDmPreset: z<string, string, "volatile-defined">;
    groupsText: z<string, string, "volatile-defined">;
    groupJid: z<string, string, "defined">;
    groupPreset: z<string, string, "defined">;
    groupMode: z<"mention" | "react" | "always" | "off", "mention" | "react" | "always" | "off", "defined">;
    groupSenders: z<string[], string[], "defined">;
    groupSendersText: z<string, string, "volatile-defined">;
    foreignGroups: z<"leave" | "ignore", "leave" | "ignore", "volatile-defined">;
    groupContextMessages: z<number, number, "volatile-defined">;
    mediaInGroups: z<boolean, boolean, "volatile-defined">;
    maxTurnsPerHour: z<number, number, "volatile-defined">;
    quietFrom: z<string, string, "volatile-defined">;
    quietTo: z<string, string, "volatile-defined">;
    quietExceptMentions: z<boolean, boolean, "volatile-defined">;
    reactFilterKeywords: z<string, string, "volatile-defined">;
    strangers: z<"ignore" | "refuse", "ignore" | "refuse", "volatile-defined">;
    locale: z<"en" | "pt-BR" | "es", "en" | "pt-BR" | "es", "volatile-defined">;
    messageRefusal: z<string, string, "volatile-defined">;
    messagePaused: z<string, string, "volatile-defined">;
    messageHelp: z<string, string, "volatile-defined">;
    messagePing: z<string, string, "volatile-defined">;
    messageResumed: z<string, string, "volatile-defined">;
    messageSessionReset: z<string, string, "volatile-defined">;
    messageSessionNone: z<string, string, "volatile-defined">;
    messageUnknownCommand: z<string, string, "volatile-defined">;
    messageSendUsage: z<string, string, "volatile-defined">;
    messageSendFailed: z<string, string, "volatile-defined">;
    messageModelList: z<string, string, "volatile-defined">;
    messageModelChanged: z<string, string, "volatile-defined">;
    messageModelError: z<string, string, "volatile-defined">;
    messageTurnFailed: z<string, string, "volatile-defined">;
    messageSessionList: z<string, string, "volatile-defined">;
    messageSessionChanged: z<string, string, "volatile-defined">;
    messageSessionUnknown: z<string, string, "volatile-defined">;
    messageTurnSummary: z<string, string, "volatile-defined">;
    sessionGroup: z<string, string, "volatile-defined">;
    sessionTitleZone: z<string, string, "volatile-defined">;
    defaultModel: z<string, string, "volatile-defined">;
    allowedModelsText: z<string, string, "volatile-defined">;
    adoptGroupsText: z<string, string, "volatile-defined">;
    notifyRoute: z<string, string, "volatile-defined">;
    sendInSubagents: z<boolean, boolean, "volatile-defined">;
    askTimeoutMinutes: z<number, number, "volatile-defined">;
    bridgeReply: z<"summary" | "full", "summary" | "full", "volatile-defined">;
    summaryMaxChars: z<number, number, "volatile-defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    enabled: z<boolean, boolean, "volatile-defined">;
    authDir: z<string, string, "volatile-defined">;
    workspace: z<string, string, "volatile-defined">;
    pairingReset: z<boolean, boolean, "volatile-defined">;
    pairingPhone: z<string, string, "volatile-defined">;
    routes: z<({
        jid?: string | null | undefined;
        preset?: string | null | undefined;
        label?: string | null | undefined;
    } & import("@deepseek-ai/cosmokit").Dict)[], Schemastery.ObjectT<NoInfer<{
        jid: z<string, string, "defined">;
        preset: z<string, string, "defined">;
        label: z<string, string, "defined">;
    }>>[], "defined">;
    routesText: z<string, string, "volatile-defined">;
    defaultDmPreset: z<string, string, "volatile-defined">;
    groupsText: z<string, string, "volatile-defined">;
    groupJid: z<string, string, "defined">;
    groupPreset: z<string, string, "defined">;
    groupMode: z<"mention" | "react" | "always" | "off", "mention" | "react" | "always" | "off", "defined">;
    groupSenders: z<string[], string[], "defined">;
    groupSendersText: z<string, string, "volatile-defined">;
    foreignGroups: z<"leave" | "ignore", "leave" | "ignore", "volatile-defined">;
    groupContextMessages: z<number, number, "volatile-defined">;
    mediaInGroups: z<boolean, boolean, "volatile-defined">;
    maxTurnsPerHour: z<number, number, "volatile-defined">;
    quietFrom: z<string, string, "volatile-defined">;
    quietTo: z<string, string, "volatile-defined">;
    quietExceptMentions: z<boolean, boolean, "volatile-defined">;
    reactFilterKeywords: z<string, string, "volatile-defined">;
    strangers: z<"ignore" | "refuse", "ignore" | "refuse", "volatile-defined">;
    locale: z<"en" | "pt-BR" | "es", "en" | "pt-BR" | "es", "volatile-defined">;
    messageRefusal: z<string, string, "volatile-defined">;
    messagePaused: z<string, string, "volatile-defined">;
    messageHelp: z<string, string, "volatile-defined">;
    messagePing: z<string, string, "volatile-defined">;
    messageResumed: z<string, string, "volatile-defined">;
    messageSessionReset: z<string, string, "volatile-defined">;
    messageSessionNone: z<string, string, "volatile-defined">;
    messageUnknownCommand: z<string, string, "volatile-defined">;
    messageSendUsage: z<string, string, "volatile-defined">;
    messageSendFailed: z<string, string, "volatile-defined">;
    messageModelList: z<string, string, "volatile-defined">;
    messageModelChanged: z<string, string, "volatile-defined">;
    messageModelError: z<string, string, "volatile-defined">;
    messageTurnFailed: z<string, string, "volatile-defined">;
    messageSessionList: z<string, string, "volatile-defined">;
    messageSessionChanged: z<string, string, "volatile-defined">;
    messageSessionUnknown: z<string, string, "volatile-defined">;
    messageTurnSummary: z<string, string, "volatile-defined">;
    sessionGroup: z<string, string, "volatile-defined">;
    sessionTitleZone: z<string, string, "volatile-defined">;
    defaultModel: z<string, string, "volatile-defined">;
    allowedModelsText: z<string, string, "volatile-defined">;
    adoptGroupsText: z<string, string, "volatile-defined">;
    notifyRoute: z<string, string, "volatile-defined">;
    sendInSubagents: z<boolean, boolean, "volatile-defined">;
    askTimeoutMinutes: z<number, number, "volatile-defined">;
    bridgeReply: z<"summary" | "full", "summary" | "full", "volatile-defined">;
    summaryMaxChars: z<number, number, "volatile-defined">;
}>>, "plain">;
