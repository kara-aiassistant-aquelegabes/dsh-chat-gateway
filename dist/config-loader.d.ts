/** Windows, cache sizes and pacing of the bridge. */
export interface BridgeTunables {
    readonly duplicateWindowMs: number;
    readonly deliveryCacheEntries: number;
    readonly contentWindowMs: number;
    readonly outboundWindowMs: number;
    readonly bridgeTtlMs: number;
    readonly sessionMenuSize: number;
    readonly sessionMenuTtlMs: number;
    readonly sectionDelayMs: number;
    readonly groupHistoryChars: number;
}
/** Retry and ordering limits of the session runtime. */
export interface RuntimeTunables {
    readonly sectionOrder: number;
    readonly sessionListLimit: number;
    readonly attachRetries: number;
    readonly attachRetryDelayMs: number;
    readonly conflictRetryDelayMs: number;
}
/** Reconciliation cadence of the host plugin. */
export interface HostTunables {
    readonly reconcileMs: number;
}
/** Turn accounting window of the persisted state. */
export interface StateTunables {
    readonly turnWindowMs: number;
    readonly sentLinkTtlMs: number;
    readonly sentLinkLimit: number;
}
/** Limits of the chat text formatter. */
export interface TextTunables {
    readonly chunkLimit: number;
    readonly lineLimit: number;
}
/** Limits of the WhatsApp transport. */
export interface WhatsAppTunables {
    readonly maxImageBytes: number;
    readonly reconnectMinMs: number;
    readonly reconnectMaxMs: number;
}
/** Immutable tunables loaded from config.json. */
export interface Tunables {
    readonly bridge: BridgeTunables;
    readonly runtime: RuntimeTunables;
    readonly host: HostTunables;
    readonly state: StateTunables;
    readonly text: TextTunables;
    readonly whatsapp: WhatsAppTunables;
}
/** Validate a raw parsed config.json object and return the typed tunables. */
export declare function parseTunables(raw: unknown): Tunables;
/** Validated immutable tunables shared by every host module. */
export declare const tunables: Tunables;
