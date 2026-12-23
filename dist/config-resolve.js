/**
 * Turn the raw configuration into the immutable runtime snapshot.
 *
 * Every default, normalization and problem string of the channel lives here,
 * so the rest of the host reads one validated object and never the form state.
 */
import { effectiveMessage, normalizeLocale } from './shared/message-defaults.js';
import { parseModel, parseModelList } from './models.js';
import { digitsOnly, isGroupMode, parseClock, parseGroupIdList, parseGroupsText, parseJid, parseJidList, parseRouteLines, readField, } from './config-parse.js';
/** Read one field of a raw configuration record without assuming its shape. */
function readConfigValue(raw, key) {
    if (raw === null || raw === undefined)
        return undefined;
    if (typeof raw !== 'object')
        return undefined;
    return raw[key];
}
/** Read one property from a raw list entry, or undefined when it is not an object. */
function readEntryField(entry, key) {
    if (entry === null || entry === undefined || typeof entry !== 'object')
        return undefined;
    return entry[key];
}
/**
 * Turn raw config into an immutable runtime snapshot with validated routes and
 * a normalized group policy.
 */
export function resolveConfig(raw = {}) {
    const problems = [];
    /** Read one config field with fallback and volatile unwrapping. */
    const field = (key, fallback) => {
        const value = readField(readConfigValue(raw, key));
        return value === undefined || value === null ? fallback : value;
    };
    const routes = [];
    const seen = new Set();
    const structured = field('routes', []);
    if (Array.isArray(structured)) {
        for (const entry of structured) {
            const rawJid = readField(readEntryField(entry, 'jid'));
            const parsed = parseJid(rawJid);
            const preset = String(readField(readEntryField(entry, 'preset')) ?? '').trim();
            const label = String(readField(readEntryField(entry, 'label')) ?? '').trim();
            if (!parsed) {
                if (String(rawJid ?? '').trim())
                    problems.push(`route "${String(rawJid).trim()}" has an invalid JID`);
                continue;
            }
            if (parsed.kind !== 'dm') {
                problems.push(`route "${parsed.user}" is a group; groups use groupJid`);
                continue;
            }
            if (!preset) {
                problems.push(`route "${parsed.user}" has no preset`);
                continue;
            }
            if (seen.has(parsed.user)) {
                problems.push(`route "${parsed.user}" is duplicated; the first one wins`);
                continue;
            }
            seen.add(parsed.user);
            routes.push({ kind: 'dm', user: parsed.user, jid: parsed.jid, preset, label });
        }
    }
    if (routes.length === 0) {
        const parsed = parseRouteLines(field('routesText', ''));
        for (const route of parsed.routes) {
            if (seen.has(route.user))
                continue;
            seen.add(route.user);
            routes.push(route);
        }
        problems.push(...parsed.problems);
    }
    const senderUsers = [];
    const structuredSenders = field('groupSenders', []);
    if (Array.isArray(structuredSenders)) {
        for (const entry of structuredSenders) {
            const value = readField(entry);
            const parsed = parseJid(value);
            if (parsed)
                senderUsers.push(parsed.user);
            else if (String(value ?? '').trim())
                problems.push(`group sender "${String(value).trim()}" is invalid`);
        }
    }
    if (senderUsers.length === 0) {
        const parsed = parseJidList(field('groupSendersText', ''));
        senderUsers.push(...parsed.users);
        problems.push(...parsed.problems);
    }
    // Authorized groups: the list wins; the legacy single group still works when
    // the list is empty, so an older configuration keeps behaving.
    const defaultSenders = senderUsers.length > 0 ? senderUsers : routes.map((route) => route.user);
    const parsedGroups = parseGroupsText(field('groupsText', ''));
    problems.push(...parsedGroups.problems);
    const drafts = parsedGroups.groups.map((group) => ({
        ...group,
        senders: group.senders.length > 0 ? group.senders : defaultSenders.slice(),
    }));
    if (drafts.length === 0) {
        const legacyJid = parseJid(field('groupJid', ''));
        if (legacyJid && legacyJid.kind !== 'group') {
            problems.push(`groupJid "${legacyJid.user}" is not a group JID`);
        }
        else if (legacyJid) {
            const legacyPreset = String(field('groupPreset', '')).trim();
            if (!legacyPreset)
                problems.push('groupJid is set but groupPreset is empty; the group is inactive');
            else {
                const legacyMode = field('groupMode', 'mention');
                drafts.push({
                    jid: legacyJid.jid,
                    user: legacyJid.user,
                    preset: legacyPreset,
                    mode: isGroupMode(legacyMode) ? legacyMode : 'mention',
                    senders: defaultSenders.slice(),
                });
            }
        }
        else if (String(field('groupJid', '')).trim()) {
            problems.push(`groupJid "${String(field('groupJid', ''))}" is not a valid JID`);
        }
    }
    const quietFrom = parseClock(field('quietFrom', '23:00'));
    const quietTo = parseClock(field('quietTo', '07:00'));
    if (quietFrom === null || quietTo === null) {
        problems.push('quiet hours are invalid; the silence window is disabled');
    }
    const keywords = String(field('reactFilterKeywords', ''))
        .split(',')
        .map((word) => word.trim().toLowerCase())
        .filter(Boolean);
    // One conversion, so the list and the lookup share the same objects.
    const authorizedGroups = drafts.map((group) => ({ ...group, senders: new Set(group.senders) }));
    // The locale decides which default a reply still using its default follows.
    const locale = normalizeLocale(field('locale', 'en'));
    // Model policy: the allow list filters, and the default is a preference.
    const allowedModels = parseModelList(field('allowedModelsText', ''));
    const defaultModel = parseModel(field('defaultModel', ''));
    // A group only takes a session back when the operator listed it by hand.
    const adoptGroups = parseGroupIdList(field('adoptGroupsText', ''));
    problems.push(...adoptGroups.problems);
    const notifyRoute = digitsOnly(field('notifyRoute', ''));
    if (String(field('notifyRoute', '')).trim() && !notifyRoute) {
        problems.push('notifyRoute has no digits; the question tool stays off');
    }
    const configuredTimeout = Number(field('askTimeoutMinutes', 30));
    const askTimeoutMinutes = Number.isFinite(configuredTimeout) && configuredTimeout >= 1 ? Math.min(configuredTimeout, 1440) : 30;
    // What a chat receives from a session the gateway did not name. `summary` is the
    // default because the whole reply belongs to the interface; `full` is the way
    // back without moving the pin.
    const bridgeReply = field('bridgeReply', 'summary') === 'full' ? 'full' : 'summary';
    const configuredSummary = Number(field('summaryMaxChars', 600));
    const summaryMaxChars = Number.isFinite(configuredSummary) && configuredSummary >= 80 ? Math.min(Math.floor(configuredSummary), 3500) : 600;
    const messages = {
        refusal: effectiveMessage('refusal', field('messageRefusal', ''), locale),
        paused: effectiveMessage('paused', field('messagePaused', ''), locale),
        help: effectiveMessage('help', field('messageHelp', ''), locale),
        ping: effectiveMessage('ping', field('messagePing', ''), locale),
        resumed: effectiveMessage('resumed', field('messageResumed', ''), locale),
        sessionReset: effectiveMessage('sessionReset', field('messageSessionReset', ''), locale),
        sessionNone: effectiveMessage('sessionNone', field('messageSessionNone', ''), locale),
        unknownCommand: effectiveMessage('unknownCommand', field('messageUnknownCommand', ''), locale),
        sendUsage: effectiveMessage('sendUsage', field('messageSendUsage', ''), locale),
        sendFailed: effectiveMessage('sendFailed', field('messageSendFailed', ''), locale),
        modelList: effectiveMessage('modelList', field('messageModelList', ''), locale),
        modelChanged: effectiveMessage('modelChanged', field('messageModelChanged', ''), locale),
        modelError: effectiveMessage('modelError', field('messageModelError', ''), locale),
        turnFailed: effectiveMessage('turnFailed', field('messageTurnFailed', ''), locale),
        sessionList: effectiveMessage('sessionList', field('messageSessionList', ''), locale),
        sessionChanged: effectiveMessage('sessionChanged', field('messageSessionChanged', ''), locale),
        sessionUnknown: effectiveMessage('sessionUnknown', field('messageSessionUnknown', ''), locale),
        turnSummary: effectiveMessage('turnSummary', field('messageTurnSummary', ''), locale),
    };
    return {
        enabled: Boolean(field('enabled', false)),
        authDir: String(field('authDir', '/root/.dsh/chat-gateway/whatsapp')).trim(),
        workspace: String(field('workspace', '')).trim(),
        sessionGroup: String(field('sessionGroup', '')).trim(),
        sessionTitleZone: String(field('sessionTitleZone', '')).trim(),
        pairingReset: Boolean(field('pairingReset', false)),
        pairingPhone: String(field('pairingPhone', '')).replace(/[^0-9]/g, ''),
        defaultDmPreset: String(field('defaultDmPreset', '')).trim(),
        strangers: field('strangers', 'refuse') === 'ignore' ? 'ignore' : 'refuse',
        locale,
        allowedModels,
        defaultModel,
        adoptGroups: new Set(adoptGroups.users),
        notifyRoute,
        sendInSubagents: Boolean(field('sendInSubagents', true)),
        askTimeoutMinutes,
        bridgeReply,
        summaryMaxChars,
        messages,
        routes,
        routeByUser: new Map(routes.map((route) => [route.user, route])),
        groups: authorizedGroups,
        groupByUser: new Map(authorizedGroups.map((group) => [group.user, group])),
        group: {
            foreign: field('foreignGroups', 'leave') === 'ignore' ? 'ignore' : 'leave',
            contextMessages: Number(field('groupContextMessages', 15)) || 0,
            media: Boolean(field('mediaInGroups', true)),
            maxTurnsPerHour: Number(field('maxTurnsPerHour', 20)) || 20,
            quiet: {
                from: quietFrom,
                to: quietTo,
                exceptMentions: Boolean(field('quietExceptMentions', true)),
            },
            reactKeywords: keywords,
        },
        problems,
    };
}
