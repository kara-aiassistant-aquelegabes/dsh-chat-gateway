import type { ResolvedConfig } from './types.js';
/** Resolution of one requested destination. */
export type RecipientResolution = {
    readonly jid: string;
} | {
    readonly error: string;
};
/**
 * Resolve one requested destination to its addressable chat JID.
 *
 * @param snapshot current resolved configuration
 * @param rawJid phone number or full JID given by the caller
 * @param lastDm stored last inbound JID of a direct route, when known
 * @returns the JID to send to, or an error without listing registered targets
 */
export declare function resolveRegisteredTarget(snapshot: ResolvedConfig, rawJid: unknown, lastDm: (user: string) => string | null): RecipientResolution;
