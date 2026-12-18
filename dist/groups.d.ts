import type { ResolvedConfig } from './types.js';
/** Input of isMention. */
export interface MentionInput {
    readonly text?: string | null;
    readonly mentioned?: readonly unknown[] | null;
    readonly replyToUser?: string | null;
    readonly ownUser?: string | null;
    readonly ownIdentities?: readonly unknown[] | string | null;
}
/** Input of matchesReactFilter. */
export interface ReactFilterInput {
    readonly text?: unknown;
    readonly mention?: boolean;
    readonly keywords?: readonly string[] | null;
}
/** Input of decideInbound. */
export interface DecideInboundInput {
    readonly snapshot: ResolvedConfig;
    readonly kind: 'dm' | 'group';
    readonly chatUser: string;
    readonly senderUser: string;
    readonly chatIdentities?: readonly string[] | null;
    readonly senderIdentities?: readonly string[] | null;
    readonly ownUser?: string | null;
    readonly ownIdentities?: readonly unknown[] | string | null;
    readonly text?: string;
    readonly mentioned?: readonly string[] | null;
    readonly replyToUser?: string | null;
    readonly now?: Date;
    readonly turnsThisHour?: number;
}
/** Decision taken for one inbound message. */
export interface InboundDecision {
    readonly action: 'turn' | 'ignore' | 'refuse' | 'leave';
    readonly preset?: string;
    readonly routeUser?: string;
    readonly groupUser?: string;
    readonly reason: string;
    readonly reactOnly?: boolean;
    readonly mediaAllowed?: boolean;
    readonly mention?: boolean;
    readonly mentionedCount?: number;
}
/**
 * Every identity this account answers to, deduplicated.
 *
 * WhatsApp addresses the same account by phone number and by linked identity,
 * and a mention in a LID-addressed group carries the LID. Comparing only the
 * phone number made the bot miss its own mention there: the message fell through
 * the silence window and the group's mention mode.
 */
export declare function ownIdentitiesOf(ownUser: unknown, ownIdentities?: unknown): string[];
/** Does the message call this account: mention, reply to it, or typed @number. */
export declare function isMention({ text, mentioned, replyToUser, ownUser, ownIdentities }?: MentionInput): boolean;
/** Does the message pass the cheap react filter, so a turn is worth spending. */
export declare function matchesReactFilter({ text, mention, keywords }?: ReactFilterInput): boolean;
/**
 * Decide what to do with one inbound message.
 *
 * @param input snapshot, chat and sender identities, mention facts, clock and
 *   the turns already spent this hour
 * @returns `{ action, preset?, routeUser?, groupUser?, reason, reactOnly?, mediaAllowed? }`
 */
export declare function decideInbound({ snapshot, kind, chatUser, senderUser, chatIdentities, senderIdentities, ownUser, ownIdentities, text, mentioned, replyToUser, now, turnsThisHour, }: DecideInboundInput): InboundDecision;
