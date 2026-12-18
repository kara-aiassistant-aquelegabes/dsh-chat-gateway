/**
 * Inbound policy: the single place that decides whether a WhatsApp message
 * becomes a turn, which preset it runs with, and why a message was dropped.
 *
 * Pure functions only. The driver feeds the normalized facts and the bridge
 * acts on the decision, so the rules stay testable without a socket.
 */
import { anyGroupSenderAllowed, groupFor, inQuietHours, routeForAny } from './config.js';
/** Use the identity list when it has entries, otherwise the single fallback id. */
function listOrOne(list, fallback) {
    return list && list.length > 0 ? list : [fallback];
}
/**
 * Every identity this account answers to, deduplicated.
 *
 * WhatsApp addresses the same account by phone number and by linked identity,
 * and a mention in a LID-addressed group carries the LID. Comparing only the
 * phone number made the bot miss its own mention there: the message fell through
 * the silence window and the group's mention mode.
 */
export function ownIdentitiesOf(ownUser, ownIdentities = []) {
    const extra = Array.isArray(ownIdentities) ? ownIdentities : [ownIdentities];
    const own = [];
    for (const value of [ownUser, ...extra]) {
        const id = String(value ?? '').trim();
        if (id && !own.includes(id))
            own.push(id);
    }
    return own;
}
/** Does the message call this account: mention, reply to it, or typed @number. */
export function isMention({ text = '', mentioned = [], replyToUser = null, ownUser, ownIdentities = [] } = {}) {
    const own = ownIdentitiesOf(ownUser, ownIdentities);
    if (own.length === 0)
        return false;
    const listed = Array.isArray(mentioned) ? mentioned : [];
    const seen = [...listed, replyToUser].filter((value) => typeof value === 'string');
    if (own.some((id) => seen.includes(id)))
        return true;
    return own.some((id) => new RegExp(`(^|[^0-9])@?${id}(?![0-9])`).test(String(text)));
}
/** Does the message pass the cheap react filter, so a turn is worth spending. */
export function matchesReactFilter({ text = '', mention = false, keywords = [] } = {}) {
    if (mention)
        return true;
    const value = String(text ?? '');
    if (value.includes('?'))
        return true;
    const lower = value.toLowerCase();
    const list = keywords ?? [];
    return list.some((keyword) => keyword.length > 0 && lower.includes(keyword));
}
/**
 * Decide what to do with one inbound message.
 *
 * @param input snapshot, chat and sender identities, mention facts, clock and
 *   the turns already spent this hour
 * @returns `{ action, preset?, routeUser?, groupUser?, reason, reactOnly?, mediaAllowed? }`
 */
export function decideInbound({ snapshot, kind, chatUser, senderUser, chatIdentities, senderIdentities, ownUser, ownIdentities = [], text = '', mentioned = [], replyToUser = null, now = new Date(), turnsThisHour = 0, }) {
    const mentionedList = Array.isArray(mentioned) ? mentioned : [];
    const mention = isMention({ text, mentioned: mentionedList, replyToUser, ownUser, ownIdentities });
    const senders = listOrOne(senderIdentities, senderUser);
    const chats = listOrOne(chatIdentities, chatUser);
    if (kind === 'dm') {
        const route = routeForAny(snapshot, senders);
        if (!route) {
            return { action: snapshot.strangers === 'ignore' ? 'ignore' : 'refuse', reason: 'sender is not authorized' };
        }
        return { action: 'turn', preset: route.preset, routeUser: route.user, reason: 'authorized direct message', mediaAllowed: true };
    }
    const policy = snapshot.group;
    const group = groupFor(snapshot, chats);
    if (!group) {
        return { action: policy.foreign === 'leave' ? 'leave' : 'ignore', reason: 'group is not authorized' };
    }
    if (!anyGroupSenderAllowed(group, senders)) {
        return { action: 'ignore', reason: 'sender is not authorized in this group' };
    }
    if (!group.preset) {
        return { action: 'ignore', reason: 'group has no preset configured' };
    }
    if (group.mode === 'off') {
        return { action: 'ignore', reason: 'group mode is off' };
    }
    if (inQuietHours(now, policy.quiet) && !(mention && policy.quiet.exceptMentions)) {
        return { action: 'ignore', reason: 'quiet hours', mention, mentionedCount: mentionedList.length };
    }
    if (turnsThisHour >= policy.maxTurnsPerHour) {
        return { action: 'ignore', reason: `hourly limit reached (${policy.maxTurnsPerHour})` };
    }
    if (group.mode === 'mention' && !mention) {
        return { action: 'ignore', reason: 'group mode mention: not addressed', mention, mentionedCount: mentionedList.length };
    }
    if (group.mode === 'react' && !matchesReactFilter({ text, mention, keywords: policy.reactKeywords })) {
        return { action: 'ignore', reason: 'group mode react: filter did not match' };
    }
    return {
        action: 'turn',
        preset: group.preset,
        groupUser: group.user,
        reason: group.mode === 'react' ? 'group react filter matched' : 'group message addressed to the bot',
        reactOnly: group.mode === 'react',
        mediaAllowed: policy.media,
    };
}
