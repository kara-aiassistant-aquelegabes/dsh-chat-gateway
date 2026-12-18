/**
 * Session identity for gateway conversations.
 *
 * A DM session is `chat:whatsapp:<number>:<number>` and a group session is
 * `chat:whatsapp:<group-id>:group`. The id is durable and readable in the DSH
 * Web session list, and it is the only thing the outbound path needs to know
 * where to deliver a reply.
 */
/** Session id options of a gateway conversation. */
export interface SessionIdOptions {
    readonly prefix?: string;
    readonly platform?: string;
}
/** Parts of a gateway session id. */
export interface ParsedGatewaySessionId {
    readonly platform: string;
    readonly channel: string;
    readonly user: string;
    readonly kind: 'group' | 'dm';
}
/** Replace every character that is unsafe in a session id path segment. */
export declare function sanitize(value: unknown): string;
/** Session id for a direct conversation. */
export declare function dmSessionId(user: unknown, { prefix, platform }?: SessionIdOptions): string;
/** Session id for a group conversation. */
export declare function groupSessionId(user: unknown, { prefix, platform }?: SessionIdOptions): string;
/**
 * Read a gateway session id back into its parts.
 *
 * `/new` rotates an id by appending `-<stamp>` inside the last segment, so a
 * rotated group session arrives as `...:group-1x2y3z`. Reading only the exact
 * word `group` classified that session as a direct chat, which is why the
 * rotated form is checked by prefix.
 *
 * @returns `{ platform, channel, user, kind }`, or null for any other session.
 */
export declare function parseGatewaySessionId(id: unknown, prefix?: string): ParsedGatewaySessionId | null;
/** Whether a session id names a group conversation. */
export declare function isGroupSession(id: unknown, prefix?: string): boolean;
/** WhatsApp JID a session delivers to, so outbound needs no extra map. */
export declare function jidForSession(parsed: ParsedGatewaySessionId | null | undefined): string | null;
