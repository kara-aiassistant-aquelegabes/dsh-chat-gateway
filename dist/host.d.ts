/**
 * Process-scope channel holder and socket lifecycle.
 *
 * One Baileys socket lives for the whole process. The holder outlives one
 * plugin instance because a volatile edit does not remount the plugin, and a
 * remount hands a fresh module state, so the live socket is also recorded on
 * `globalThis` under a symbol.
 */
import type { ChatBridge, ChatRuntime, DriverFacade, ResolvedConfig, WhatsAppDriver } from './types.js';
/** Process-scope state of the channel, kept across plugin remounts. */
export interface ChannelHolder {
    driver: WhatsAppDriver | null;
    authDir: string | null;
    bridge: ChatBridge | null;
    runtime: ChatRuntime | null;
    started: boolean;
    lastPairingReset: boolean;
    firstRun: boolean;
    timer: NodeJS.Timeout | null;
    log: ((text: string) => void) | null;
}
/**
 * Process-scope channel holder.
 *
 * It outlives one plugin instance because a volatile edit does not remount the
 * plugin, and a plugin restart must not drop a healthy socket.
 */
export declare const HOLDER: ChannelHolder;
/** Narrow context surface used for optional host service lookups. */
export interface ServiceLookup {
    readonly get?: (name: string) => unknown;
}
/**
 * Read one optional host service from the narrow plugin context.
 *
 * This is the boundary where an unknown lookup becomes a structural service
 * type; call sites still guard the method they call.
 */
export declare function readService<T>(ctx: ServiceLookup, name: string): T | undefined;
/** Prefix one log line and send it to the installed logger or stdout. */
export declare function log(text: string): void;
/** A stable facade so a bridge never holds a stale driver instance. */
export declare function driverFacade(): DriverFacade;
/** State file path for a credential directory; it follows the directory. */
export declare function stateFileFor(authDir: string): string;
/** Create the WhatsApp driver wired to the holder's bridge and state file. */
export declare function createDriver(authDir: string, getSnapshot: () => ResolvedConfig): WhatsAppDriver;
/** Clear the process-global live socket slot when the plugin instance is torn down. */
export declare function clearLiveSocket(): void;
/** Replace the driver when the credential directory changes. */
export declare function ensureDriver(authDir: string, getSnapshot: () => ResolvedConfig): boolean;
/**
 * Bring the socket in line with the current configuration.
 * @param getSnapshot live config reader
 */
export declare function reconcile(getSnapshot: () => ResolvedConfig): void;
