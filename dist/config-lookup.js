/** Route for a DM sender, falling back to the configured default preset. */
export function routeFor(snapshot, user) {
    const route = snapshot.routeByUser.get(user);
    if (route)
        return route;
    if (snapshot.defaultDmPreset) {
        return { kind: 'dm', user, jid: `${user}@s.whatsapp.net`, preset: snapshot.defaultDmPreset, label: '' };
    }
    return null;
}
/** Whether a group sender may trigger a turn in one authorized group. */
export function groupSenderAllowed(group, user) {
    return group !== null && group !== undefined && group.senders.has(user);
}
/**
 * The authorized group a chat belongs to.
 * @param snapshot resolved config
 * @param users chat identities
 * @returns the group entry, or null when the chat is not authorized
 */
export function groupFor(snapshot, users) {
    const list = typeof users === 'string' ? [users] : users;
    for (const user of list) {
        const group = snapshot.groupByUser.get(user);
        if (group)
            return group;
    }
    return null;
}
/**
 * Route for a sender carrying several identities.
 *
 * WhatsApp's linked-identity (LID) addressing means the same person can arrive
 * as a LID or as the phone-number JID, and sometimes both in one message.
 * Matching the whole set keeps one route for one person without guessing which
 * form the server chose this time.
 */
export function routeForAny(snapshot, users) {
    const source = typeof users === 'string' ? [users] : users;
    const list = source.filter((user) => typeof user === 'string' && user.length > 0);
    for (const user of list) {
        const route = snapshot.routeByUser.get(user);
        if (route)
            return route;
    }
    const first = list[0];
    if (snapshot.defaultDmPreset && first) {
        return { kind: 'dm', user: first, jid: `${first}@s.whatsapp.net`, preset: snapshot.defaultDmPreset, label: '' };
    }
    return null;
}
/** Whether any identity of a group sender is authorized in a given group. */
export function anyGroupSenderAllowed(group, users) {
    if (group === null || group === undefined)
        return false;
    const list = typeof users === 'string' ? [users] : users;
    return list.some((user) => typeof user === 'string' && group.senders.has(user));
}
