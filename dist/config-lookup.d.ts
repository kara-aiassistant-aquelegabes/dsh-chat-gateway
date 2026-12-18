/**
 * Lookups over a resolved configuration snapshot.
 *
 * Every policy question the bridge asks (which preset a sender runs, whether a
 * group is authorized, whether a sender may trigger a turn) is answered here,
 * from the snapshot alone.
 */
import type { GroupEntry, ResolvedConfig, RouteEntry } from './types.js';
/** Route for a DM sender, falling back to the configured default preset. */
export declare function routeFor(snapshot: ResolvedConfig, user: string): RouteEntry | null;
/** Whether a group sender may trigger a turn in one authorized group. */
export declare function groupSenderAllowed(group: GroupEntry | null | undefined, user: string): boolean;
/**
 * The authorized group a chat belongs to.
 * @param snapshot resolved config
 * @param users chat identities
 * @returns the group entry, or null when the chat is not authorized
 */
export declare function groupFor(snapshot: ResolvedConfig, users: string | readonly string[]): GroupEntry | null;
/**
 * Route for a sender carrying several identities.
 *
 * WhatsApp's linked-identity (LID) addressing means the same person can arrive
 * as a LID or as the phone-number JID, and sometimes both in one message.
 * Matching the whole set keeps one route for one person without guessing which
 * form the server chose this time.
 */
export declare function routeForAny(snapshot: ResolvedConfig, users: string | readonly string[]): RouteEntry | null;
/** Whether any identity of a group sender is authorized in a given group. */
export declare function anyGroupSenderAllowed(group: GroupEntry | null | undefined, users: string | readonly string[]): boolean;
