/**
 * Configuration schema and the normalization that turns it into a runtime
 * snapshot.
 *
 * The schema is the Plugin page form: the host projects every field from here,
 * so names, defaults and descriptions are user-facing text. Every editable
 * field is `.volatile()` because the host only applies volatile fields live;
 * anything else would remount the plugin and drop the WhatsApp socket on each
 * save. The plugin therefore reads values through {@link readField} at use
 * time instead of capturing them once.
 */

import z from '@deepseek-ai/schemastery';
import { MESSAGES_BY_LOCALE, effectiveMessage, normalizeLocale } from './message-defaults.js';
import { parseModel, parseModelList } from './models.js';

const CLOCK = /^([01]?\d|2[0-4]):([0-5]\d)$/;

/** The Portuguese defaults double as the schema defaults; the locale table is the single source. */
const PT_BR_DEFAULTS = MESSAGES_BY_LOCALE['pt-BR'];

export const DEFAULT_HELP = PT_BR_DEFAULTS.help;
export const DEFAULT_PING = PT_BR_DEFAULTS.ping;
export const DEFAULT_REFUSAL = PT_BR_DEFAULTS.refusal;
export const DEFAULT_PAUSED = PT_BR_DEFAULTS.paused;
export const DEFAULT_RESUMED = PT_BR_DEFAULTS.resumed;
export const DEFAULT_SESSION_RESET = PT_BR_DEFAULTS.sessionReset;
export const DEFAULT_SESSION_NONE = PT_BR_DEFAULTS.sessionNone;
export const DEFAULT_UNKNOWN_COMMAND = PT_BR_DEFAULTS.unknownCommand;
export const DEFAULT_SEND_USAGE = PT_BR_DEFAULTS.sendUsage;
export const DEFAULT_SEND_FAILED = PT_BR_DEFAULTS.sendFailed;
export const DEFAULT_MODEL_LIST = PT_BR_DEFAULTS.modelList;
export const DEFAULT_MODEL_CHANGED = PT_BR_DEFAULTS.modelChanged;
export const DEFAULT_MODEL_ERROR = PT_BR_DEFAULTS.modelError;
export const DEFAULT_TURN_FAILED = PT_BR_DEFAULTS.turnFailed;
export const DEFAULT_SESSION_LIST = PT_BR_DEFAULTS.sessionList;
export const DEFAULT_SESSION_CHANGED = PT_BR_DEFAULTS.sessionChanged;
export const DEFAULT_SESSION_UNKNOWN = PT_BR_DEFAULTS.sessionUnknown;
export const DEFAULT_TURN_SUMMARY = PT_BR_DEFAULTS.turnSummary;

/** Config schema for the Settings > Plugins form. */
export const Config = z.object({
  enabled: z
    .boolean()
    .default(false)
    .description('Open the WhatsApp channel. Off loads the plugin in a disabled state.')
    .volatile(),
  authDir: z
    .string()
    .default('/root/.dsh/chat-gateway/whatsapp')
    .description('Directory that holds the WhatsApp device credential, inside the persisted volume.')
    .volatile(),
  workspace: z
    .string()
    .default('')
    .description('Working directory the chat sessions run in. Empty uses the process working directory.')
    .volatile(),
  pairingReset: z
    .boolean()
    .default(false)
    .description('Turn on to wipe the stored credential and start a new QR pairing. Turn off afterwards.')
    .volatile(),
  pairingPhone: z
    .string()
    .default('')
    .description('Own number of the account being linked, E.164 digits. When set, pairing uses an 8-digit code instead of a QR.')
    .volatile(),
  routes: z
    .array(
      z.object({
        jid: z.string().default('').description('Phone number in E.164, or the full JID.'),
        preset: z.string().default('').description('Preset the session runs with.'),
        label: z.string().default('').description('Short name used in logs and the session title.'),
      }),
    )
    .default([])
    .description('Authorized people, each with its own preset.')
    .volatile(),
  routesText: z
    .string()
    .default('')
    .description('Text mirror of routes, one per line: jid=preset[|label]. Used when the list above is empty.')
    .volatile(),
  defaultDmPreset: z
    .string()
    .default('')
    .description('Preset for an authorized JID that has no route of its own. Empty refuses the sender.')
    .volatile(),
  groupsText: z
    .string()
    .default('')
    .description('Authorized groups, one per line: groupJid=preset|mode[|sender,sender]. Mode defaults to mention.')
    .volatile(),
  groupJid: z
    .string()
    .default('')
    .description('Legacy single group. Used only when groupsText is empty.')
    .volatile(),
  groupPreset: z.string().default('').description('Legacy preset for the single group.').volatile(),
  groupMode: z
    .union([z.const('mention'), z.const('react'), z.const('always'), z.const('off')])
    .default('mention')
    .description('Legacy mode for the single group.')
    .volatile(),
  groupSenders: z
    .array(z.string())
    .default([])
    .description('JIDs allowed to trigger a turn in the group. Empty means every route.')
    .volatile(),
  groupSendersText: z
    .string()
    .default('')
    .description('Text mirror of groupSenders, one JID per line. Used when the list above is empty.')
    .volatile(),
  foreignGroups: z
    .union([z.const('leave'), z.const('ignore')])
    .default('leave')
    .description('What to do with a group outside the allowlist: leave it, or stay silent.')
    .volatile(),
  groupContextMessages: z
    .number()
    .min(0)
    .max(200)
    .default(15)
    .description('Recent group messages injected as context into each turn.')
    .volatile(),
  mediaInGroups: z
    .boolean()
    .default(true)
    .description('Process images received in the authorized group.')
    .volatile(),
  maxTurnsPerHour: z
    .number()
    .min(1)
    .max(600)
    .default(20)
    .description('Turns allowed per chat per hour. The brake for a busy group.')
    .volatile(),
  quietFrom: z.string().default('23:00').description('Silence window start, HH:MM.').volatile(),
  quietTo: z.string().default('07:00').description('Silence window end, HH:MM.').volatile(),
  quietExceptMentions: z
    .boolean()
    .default(true)
    .description('Let a mention through during the silence window.')
    .volatile(),
  reactFilterKeywords: z
    .string()
    .default('')
    .description('Comma-separated words that let a message pass the react filter.')
    .volatile(),
  strangers: z
    .union([z.const('refuse'), z.const('ignore')])
    .default('refuse')
    .description('Reply with the refusal line, or stay silent, when an unauthorized JID writes.')
    .volatile(),
  locale: z
    .union([z.const('en'), z.const('pt-BR'), z.const('es')])
    .default('en')
    .description('Language of the default replies, English unless set. The page labels follow the DSH interface language.')
    .volatile(),
  messageRefusal: z
    .string()
    .default(DEFAULT_REFUSAL)
    .description('Text sent to an unauthorized number when strangers is set to refuse.')
    .volatile(),
  messagePaused: z
    .string()
    .default(DEFAULT_PAUSED)
    .description('Text sent while the channel is paused.')
    .volatile(),
  messageHelp: z
    .string()
    .default(DEFAULT_HELP)
    .description('Text returned by /help.')
    .volatile(),
  messagePing: z
    .string()
    .default(DEFAULT_PING)
    .description('Text returned by /ping. Variables: %connected_status%, %owned_number%, %preset%, %chat%.')
    .volatile(),
  messageResumed: z
    .string()
    .default(DEFAULT_RESUMED)
    .description('Text returned by /resume.')
    .volatile(),
  messageSessionReset: z
    .string()
    .default(DEFAULT_SESSION_RESET)
    .description('Text returned by /new when a session existed.')
    .volatile(),
  messageSessionNone: z
    .string()
    .default(DEFAULT_SESSION_NONE)
    .description('Text returned by /new when there was no session.')
    .volatile(),
  messageUnknownCommand: z
    .string()
    .default(DEFAULT_UNKNOWN_COMMAND)
    .description('Text returned for an unknown command. Variables: %command%.')
    .volatile(),
  messageSendUsage: z
    .string()
    .default(DEFAULT_SEND_USAGE)
    .description('Text returned by /send without a path.')
    .volatile(),
  messageSendFailed: z
    .string()
    .default(DEFAULT_SEND_FAILED)
    .description('Text returned when a file cannot be sent. Variables: %error%, %path%.')
    .volatile(),
  messageModelList: z
    .string()
    .default(DEFAULT_MODEL_LIST)
    .description('Text returned by /model without an argument. Variables: %active%, %models%.')
    .volatile(),
  messageModelChanged: z
    .string()
    .default(DEFAULT_MODEL_CHANGED)
    .description('Text returned when /model switches the chat. Variable: %model%.')
    .volatile(),
  messageModelError: z
    .string()
    .default(DEFAULT_MODEL_ERROR)
    .description('Text returned when /model refuses the request. Variable: %reason%.')
    .volatile(),
  messageTurnFailed: z
    .string()
    .default(DEFAULT_TURN_FAILED)
    .description('Text sent when a turn could not start. Variable: %reason%.')
    .volatile(),
  messageSessionList: z
    .string()
    .default(DEFAULT_SESSION_LIST)
    .description('Text returned by /sessions and by /set-session without an argument. Variables: %current%, %sessions%.')
    .volatile(),
  messageSessionChanged: z
    .string()
    .default(DEFAULT_SESSION_CHANGED)
    .description('Text returned when /set-session changes the session this chat uses. Variable: %session%.')
    .volatile(),
  messageSessionUnknown: z
    .string()
    .default(DEFAULT_SESSION_UNKNOWN)
    .description('Text returned when /set-session cannot resolve the session it was given.')
    .volatile(),
  messageTurnSummary: z
    .string()
    .default(DEFAULT_TURN_SUMMARY)
    .description(
      'Message that carries the summary of a turn a Web session asked about. Variables: %session%, %summary%.',
    )
    .volatile(),
  sessionGroup: z
    .string()
    .default('')
    .description('Workspace tab the chat sessions land in, as an absolute path. Empty uses the workspace field.')
    .volatile(),
  sessionTitleZone: z
    .string()
    .default('')
    .description('IANA timezone of the date in the session title. Empty uses the timezone the process runs in.')
    .volatile(),
  defaultModel: z
    .string()
    .default('')
    .description('Model every chat runs unless /model changes it, as provider/model. Empty uses the DSH default.')
    .volatile(),
  allowedModelsText: z
    .string()
    .default('')
    .description('Models the gateway may use, one provider/model per line. Empty allows every model.')
    .volatile(),
  adoptGroupsText: z
    .string()
    .default('')
    .description(
      'Groups allowed to take back a session the Web interface already holds, one group JID per line. A listed group reuses the host agent with its own tool set; the operator accepts that risk by listing it.',
    )
    .volatile(),
  notifyRoute: z
    .string()
    .default('')
    .description('Route (number or LID) that receives the questions a session sends through the WhatsApp tool. Empty turns the tool off.')
    .volatile(),
  askTimeoutMinutes: z
    .number()
    .min(1)
    .max(1440)
    .default(30)
    .description('How long a question waits in the chat before the message is revoked and the question moves to the Web interface.')
    .volatile(),
  bridgeReply: z
    .union([z.const('summary'), z.const('full')])
    .default('summary')
    .description(
      'What the chat receives from a Web session that asked a question there: only the summary of the turn, or the whole reply. Summary keeps the long answer in the interface.',
    )
    .volatile(),
  summaryMaxChars: z
    .number()
    .min(80)
    .max(3500)
    .default(600)
    .description('Longest summary the chat accepts from a Web session. A longer one is cut at a word boundary.')
    .volatile(),
});

/**
 * Read a config field whether the loader handed back a live volatile
 * reference or a plain value.
 */
export function readField(value) {
  if (value !== null && typeof value === 'object' && typeof value.get === 'function' && !Array.isArray(value)) {
    return value.get();
  }
  return value;
}

/** Keep only digits. */
export function digitsOnly(input) {
  return String(input ?? '').replace(/[^0-9]/g, '');
}

/** Strip a phone number to digits, rejecting lengths WhatsApp does not use. */
export function normalizeNumber(input) {
  const digits = digitsOnly(input);
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

/**
 * Parse a phone number or JID.
 * @returns `{ kind, user, jid }` where kind is 'dm' or 'group'; null when invalid.
 */
export function parseJid(input) {
  const raw = String(input ?? '').trim();
  if (!raw) return null;
  const at = raw.indexOf('@');
  if (at === -1) {
    const user = normalizeNumber(raw);
    return user ? { kind: 'dm', user, jid: `${user}@s.whatsapp.net` } : null;
  }
  const server = raw.slice(at + 1).toLowerCase();
  // A device suffix (":12") belongs to the linked device, not to the account.
  const user = digitsOnly(raw.slice(0, at).split(':')[0]);
  if (!user) return null;
  if (server === 'g.us') {
    // Group ids are numeric and longer than a phone number.
    if (user.length < 8 || user.length > 30) return null;
    return { kind: 'group', user, jid: `${user}@g.us` };
  }
  if (server === 's.whatsapp.net' || server === 'c.us') {
    if (user.length < 8 || user.length > 15) return null;
    return { kind: 'dm', user, jid: `${user}@s.whatsapp.net` };
  }
  return null;
}

/**
 * Parse the text mirror: one `jid=preset[|label]` per line, `#` starts a comment.
 * @returns `{ routes, problems }`.
 */
export function parseRouteLines(text) {
  const routes = [];
  const problems = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const eq = line.indexOf('=');
    if (eq === -1) {
      problems.push(`route "${line}" has no "="`);
      continue;
    }
    const left = line.slice(0, eq).trim();
    const value = line.slice(eq + 1);
    const [presetPart, labelPart] = value.split('|');
    const parsed = parseJid(left);
    const preset = String(presetPart ?? '').trim();
    if (!parsed) {
      problems.push(`route "${left}" has an invalid JID`);
      continue;
    }
    if (parsed.kind !== 'dm') {
      problems.push(`route "${left}" is a group; the group goes in its own field`);
      continue;
    }
    if (!preset) {
      problems.push(`route "${left}" has no preset`);
      continue;
    }
    routes.push({ ...parsed, preset, label: String(labelPart ?? '').trim() });
  }
  return { routes, problems };
}

/** Parse the group-sender text mirror: one JID or number per line. */
export function parseJidList(text) {  const users = [];
  const problems = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const parsed = parseJid(line);
    if (!parsed) {
      problems.push(`sender "${line}" is not a valid JID`);
      continue;
    }
    users.push(parsed.user);
  }
  return { users, problems };
}

const GROUP_MODES = ['mention', 'react', 'always', 'off'];

/**
 * Parse a group-id list: one JID per line, `#` starts a comment.
 *
 * A bare numeric id longer than a phone number is accepted too, because the
 * group ids are copied from WhatsApp without the `@g.us` suffix all the time.
 * @returns `{ users, problems }`
 */
export function parseGroupIdList(text) {
  const users = [];
  const problems = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const parsed = parseJid(line);
    if (parsed && parsed.kind === 'group') {
      users.push(parsed.user);
      continue;
    }
    if (parsed && parsed.kind === 'dm') {
      problems.push(`adopt group "${line}" is a phone number, not a group JID`);
      continue;
    }
    const digits = digitsOnly(line);
    if (!line.includes('@') && digits.length > 15 && digits.length <= 30) {
      users.push(digits);
      continue;
    }
    problems.push(`adopt group "${line}" is not a valid group JID`);
  }
  return { users, problems };
}

/**
 * Parse the group list: one `groupJid=preset|mode[|sender,sender]` per line,
 * `#` starts a comment. The mode defaults to `mention`, and the senders default
 * to the routes.
 * @returns `{ groups, problems }` where each group is `{ jid, user, preset, mode, senders }`.
 */
export function parseGroupsText(text) {
  const groups = [];
  const problems = [];
  for (const rawLine of String(text ?? '').split('\n')) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const eq = line.indexOf('=');
    if (eq === -1) {
      problems.push(`group "${line}" has no "="`);
      continue;
    }
    const left = line.slice(0, eq).trim();
    const parts = line.slice(eq + 1).split('|');
    const parsed = parseJid(left);
    if (!parsed) {
      problems.push(`group "${left}" has an invalid JID`);
      continue;
    }
    if (parsed.kind !== 'group') {
      problems.push(`group "${left}" is not a group JID`);
      continue;
    }
    const preset = String(parts[0] ?? '').trim();
    if (!preset) {
      problems.push(`group "${left}" has no preset`);
      continue;
    }
    const modeRaw = String(parts[1] ?? '').trim().toLowerCase();
    if (modeRaw && !GROUP_MODES.includes(modeRaw)) {
      problems.push(`group "${left}" has an unknown mode "${modeRaw}"`);
      continue;
    }
    const senders = [];
    for (const sender of String(parts[2] ?? '').split(',')) {
      const trimmed = sender.trim();
      if (!trimmed) continue;
      const senderJid = parseJid(trimmed);
      if (!senderJid) {
        problems.push(`group "${left}" has an invalid sender "${trimmed}"`);
        continue;
      }
      senders.push(senderJid.user);
    }
    groups.push({ jid: parsed.jid, user: parsed.user, preset, mode: modeRaw || 'mention', senders });
  }
  return { groups, problems };
}

/** Parse `HH:MM` into minutes of the day, or null. */
export function parseClock(value) {
  const match = CLOCK.exec(String(value ?? '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Whether a date falls inside the silence window, handling windows that cross midnight. */
export function inQuietHours(date, quiet) {
  if (!quiet || quiet.from === null || quiet.to === null || quiet.from === quiet.to) return false;
  const minutes = date.getHours() * 60 + date.getMinutes();
  return quiet.from < quiet.to
    ? minutes >= quiet.from && minutes < quiet.to
    : minutes >= quiet.from || minutes < quiet.to;
}

/**
 * Turn raw config into an immutable runtime snapshot with validated routes and
 * a normalized group policy.
 */
export function resolveConfig(raw = {}) {
  const problems = [];
  const field = (key, fallback) => {
    const value = readField(raw?.[key]);
    return value === undefined || value === null ? fallback : value;
  };

  const routes = [];
  const seen = new Set();
  const structured = field('routes', []);
  if (Array.isArray(structured)) {
    for (const entry of structured) {
      const rawJid = readField(entry?.jid);
      const parsed = parseJid(rawJid);
      const preset = String(readField(entry?.preset) ?? '').trim();
      const label = String(readField(entry?.label) ?? '').trim();
      if (!parsed) {
        if (String(rawJid ?? '').trim()) problems.push(`route "${String(rawJid).trim()}" has an invalid JID`);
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
      routes.push({ ...parsed, preset, label });
    }
  }
  if (routes.length === 0) {
    const parsed = parseRouteLines(field('routesText', ''));
    for (const route of parsed.routes) {
      if (seen.has(route.user)) continue;
      seen.add(route.user);
      routes.push(route);
    }
    problems.push(...parsed.problems);
  }

  const senderUsers = [];
  const structuredSenders = field('groupSenders', []);
  if (Array.isArray(structuredSenders)) {
    for (const entry of structuredSenders) {
      const parsed = parseJid(readField(entry));
      if (parsed) senderUsers.push(parsed.user);
      else if (String(readField(entry) ?? '').trim()) problems.push(`group sender "${String(readField(entry)).trim()}" is invalid`);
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
  const groups = parsedGroups.groups.map((group) => ({
    ...group,
    senders: group.senders.length > 0 ? group.senders : defaultSenders.slice(),
  }));
  if (groups.length === 0) {
    const legacyJid = parseJid(field('groupJid', ''));
    if (legacyJid && legacyJid.kind !== 'group') {
      problems.push(`groupJid "${legacyJid.user}" is not a group JID`);
    } else if (legacyJid) {
      const legacyPreset = String(field('groupPreset', '')).trim();
      if (!legacyPreset) problems.push('groupJid is set but groupPreset is empty; the group is inactive');
      else {
        const legacyMode = field('groupMode', 'mention');
        groups.push({
          jid: legacyJid.jid,
          user: legacyJid.user,
          preset: legacyPreset,
          mode: GROUP_MODES.includes(legacyMode) ? legacyMode : 'mention',
          senders: defaultSenders.slice(),
        });
      }
    } else if (String(field('groupJid', '')).trim()) {
      problems.push(`groupJid "${field('groupJid', '')}" is not a valid JID`);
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
  const authorizedGroups = groups.map((group) => ({ ...group, senders: new Set(group.senders) }));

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
  const askTimeoutMinutes =
    Number.isFinite(configuredTimeout) && configuredTimeout >= 1 ? Math.min(configuredTimeout, 1440) : 30;

  // What a chat receives from a session the gateway did not name. `summary` is the
  // default because the whole reply belongs to the interface; `full` is the way
  // back without moving the pin.
  const bridgeReply = field('bridgeReply', 'summary') === 'full' ? 'full' : 'summary';
  const configuredSummary = Number(field('summaryMaxChars', 600));
  const summaryMaxChars =
    Number.isFinite(configuredSummary) && configuredSummary >= 80 ? Math.min(Math.floor(configuredSummary), 3500) : 600;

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
    askTimeoutMinutes,
    bridgeReply,
    summaryMaxChars,
    messages: {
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
    },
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

/** Route for a DM sender, falling back to the configured default preset. */
export function routeFor(snapshot, user) {
  const route = snapshot.routeByUser.get(user);
  if (route) return route;
  if (snapshot.defaultDmPreset) {
    return { kind: 'dm', user, jid: `${user}@s.whatsapp.net`, preset: snapshot.defaultDmPreset, label: '' };
  }
  return null;
}

/** Whether a group sender may trigger a turn. */
/** Whether a group sender may trigger a turn in one authorized group. */
export function groupSenderAllowed(group, user) {
  return Boolean(group) && group.senders.has(user);
}

/**
 * The authorized group a chat belongs to.
 * @param {object} snapshot resolved config
 * @param {string[]} users chat identities
 * @returns the group entry, or null when the chat is not authorized
 */
export function groupFor(snapshot, users) {
  const list = Array.isArray(users) ? users : [users];
  for (const user of list) {
    const group = snapshot.groupByUser.get(user);
    if (group) return group;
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
  const list = (Array.isArray(users) ? users : [users]).filter((user) => typeof user === 'string' && user.length > 0);
  for (const user of list) {
    const route = snapshot.routeByUser.get(user);
    if (route) return route;
  }
  if (snapshot.defaultDmPreset && list.length > 0) {
    return { kind: 'dm', user: list[0], jid: `${list[0]}@s.whatsapp.net`, preset: snapshot.defaultDmPreset, label: '' };
  }
  return null;
}

/** Whether any identity of a group sender is authorized in a given group. */
export function anyGroupSenderAllowed(group, users) {
  const list = Array.isArray(users) ? users : [users];
  return Boolean(group) && list.some((user) => typeof user === 'string' && group.senders.has(user));
}
