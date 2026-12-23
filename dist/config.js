/**
 * Configuration schema and the entry point of the configuration helpers.
 *
 * The schema is the Plugin page form: the host projects every field from here,
 * so names, defaults and descriptions are user-facing text. Every editable
 * field is `.volatile()` because the host only applies volatile fields live;
 * anything else would remount the plugin and drop the WhatsApp socket on each
 * save. The plugin therefore reads values through {@link readField} at use
 * time instead of capturing them once.
 */
import z from '@deepseek-ai/schemastery';
import { defaultMessage } from './shared/message-defaults.js';
export * from './config-parse.js';
export * from './config-lookup.js';
export { resolveConfig } from './config-resolve.js';
export const DEFAULT_HELP = defaultMessage('help', 'pt-BR');
export const DEFAULT_PING = defaultMessage('ping', 'pt-BR');
export const DEFAULT_REFUSAL = defaultMessage('refusal', 'pt-BR');
export const DEFAULT_PAUSED = defaultMessage('paused', 'pt-BR');
export const DEFAULT_RESUMED = defaultMessage('resumed', 'pt-BR');
export const DEFAULT_SESSION_RESET = defaultMessage('sessionReset', 'pt-BR');
export const DEFAULT_SESSION_NONE = defaultMessage('sessionNone', 'pt-BR');
export const DEFAULT_UNKNOWN_COMMAND = defaultMessage('unknownCommand', 'pt-BR');
export const DEFAULT_SEND_USAGE = defaultMessage('sendUsage', 'pt-BR');
export const DEFAULT_SEND_FAILED = defaultMessage('sendFailed', 'pt-BR');
export const DEFAULT_MODEL_LIST = defaultMessage('modelList', 'pt-BR');
export const DEFAULT_MODEL_CHANGED = defaultMessage('modelChanged', 'pt-BR');
export const DEFAULT_MODEL_ERROR = defaultMessage('modelError', 'pt-BR');
export const DEFAULT_TURN_FAILED = defaultMessage('turnFailed', 'pt-BR');
export const DEFAULT_SESSION_LIST = defaultMessage('sessionList', 'pt-BR');
export const DEFAULT_SESSION_CHANGED = defaultMessage('sessionChanged', 'pt-BR');
export const DEFAULT_SESSION_UNKNOWN = defaultMessage('sessionUnknown', 'pt-BR');
export const DEFAULT_TURN_SUMMARY = defaultMessage('turnSummary', 'pt-BR');
/** Config schema for the Settings > Plugins form. */
export const Config = z.object({
    enabled: z
        .boolean()
        .default(false)
        .description('Open the WhatsApp channel. Off loads the plugin in a disabled state.')
        .volatile(),
    authDir: z
        .string().min(0).max(4096).step(1)
        .default('/root/.dsh/chat-gateway/whatsapp')
        .description('Directory that holds the WhatsApp device credential, inside the persisted volume.')
        .volatile(),
    workspace: z
        .string().min(0).max(4096).step(1)
        .default('')
        .description('Working directory the chat sessions run in. Empty uses the process working directory.')
        .volatile(),
    pairingReset: z
        .boolean()
        .default(false)
        .description('Turn on to wipe the stored credential and start a new QR pairing. Turn off afterwards.')
        .volatile(),
    pairingPhone: z
        .string().min(0).max(32).step(1)
        .default('')
        .description('Own number of the account being linked, E.164 digits. When set, pairing uses an 8-digit code instead of a QR.')
        .volatile(),
    routes: z
        .array(z.object({
        jid: z.string().default('').description('Phone number in E.164, or the full JID.'),
        preset: z.string().default('').description('Preset the session runs with.'),
        label: z.string().default('').description('Short name used in logs and the session title.'),
    }))
        .default([])
        .description('Authorized people, each with its own preset.'),
    routesText: z
        .string().min(0).max(50000).step(1)
        .default('')
        .description('Text mirror of routes, one per line: jid=preset[|label]. Used when the list above is empty.')
        .volatile(),
    defaultDmPreset: z
        .string().min(0).max(128).step(1)
        .default('')
        .description('Preset for an authorized JID that has no route of its own. Empty refuses the sender.')
        .volatile(),
    groupsText: z
        .string().min(0).max(50000).step(1)
        .default('')
        .description('Authorized groups, one per line: groupJid=preset|mode[|sender,sender]. Mode defaults to mention.')
        .volatile(),
    groupJid: z.string().default('').description('Legacy single group. Used only when groupsText is empty.'),
    groupPreset: z.string().default('').description('Legacy preset for the single group.'),
    groupMode: z
        .union([z.const('mention'), z.const('react'), z.const('always'), z.const('off')])
        .default('mention')
        .description('Legacy mode for the single group.'),
    groupSenders: z
        .array(z.string())
        .default([])
        .description('JIDs allowed to trigger a turn in the group. Empty means every route.'),
    groupSendersText: z
        .string().min(0).max(50000).step(1)
        .default('')
        .description('Text mirror of groupSenders, one JID per line. Used when the list above is empty.')
        .volatile(),
    foreignGroups: z
        .union([z.const('leave'), z.const('ignore')]).min(0).max(1).step(1)
        .default('leave')
        .description('What to do with a group outside the allowlist: leave it, or stay silent.')
        .volatile(),
    groupContextMessages: z
        .number().min(0).max(200).step(1)
        .default(15)
        .description('Recent group messages injected as context into each turn.')
        .volatile(),
    mediaInGroups: z
        .boolean()
        .default(true)
        .description('Process images received in the authorized group.')
        .volatile(),
    maxTurnsPerHour: z
        .number().min(1).max(600).step(1)
        .default(20)
        .description('Turns allowed per chat per hour. The brake for a busy group.')
        .volatile(),
    quietFrom: z
        .string().min(0).max(16).step(1)
        .default('23:00')
        .description('Silence window start, HH:MM.')
        .volatile(),
    quietTo: z
        .string().min(0).max(16).step(1)
        .default('07:00')
        .description('Silence window end, HH:MM.')
        .volatile(),
    quietExceptMentions: z
        .boolean()
        .default(true)
        .description('Let a mention through during the silence window.')
        .volatile(),
    reactFilterKeywords: z
        .string().min(0).max(4096).step(1)
        .default('')
        .description('Comma-separated words that let a message pass the react filter.')
        .volatile(),
    strangers: z
        .union([z.const('refuse'), z.const('ignore')]).min(0).max(1).step(1)
        .default('refuse')
        .description('Reply with the refusal line, or stay silent, when an unauthorized JID writes.')
        .volatile(),
    locale: z
        .union([z.const('en'), z.const('pt-BR'), z.const('es')]).min(0).max(2).step(1)
        .default('en')
        .description('Language of the default replies, English unless set. The page labels follow the DSH interface language.')
        .volatile(),
    messageRefusal: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_REFUSAL)
        .description('Text sent to an unauthorized number when strangers is set to refuse.')
        .volatile(),
    messagePaused: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_PAUSED)
        .description('Text sent while the channel is paused.')
        .volatile(),
    messageHelp: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_HELP)
        .description('Text returned by /help.')
        .volatile(),
    messagePing: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_PING)
        .description('Text returned by /ping. Variables: %connected_status%, %owned_number%, %preset%, %chat%.')
        .volatile(),
    messageResumed: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_RESUMED)
        .description('Text returned by /resume.')
        .volatile(),
    messageSessionReset: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_SESSION_RESET)
        .description('Text returned by /new when a session existed.')
        .volatile(),
    messageSessionNone: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_SESSION_NONE)
        .description('Text returned by /new when there was no session.')
        .volatile(),
    messageUnknownCommand: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_UNKNOWN_COMMAND)
        .description('Text returned for an unknown command. Variables: %command%.')
        .volatile(),
    messageSendUsage: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_SEND_USAGE)
        .description('Text returned by /send without a path.')
        .volatile(),
    messageSendFailed: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_SEND_FAILED)
        .description('Text returned when a file cannot be sent. Variables: %error%, %path%.')
        .volatile(),
    messageModelList: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_MODEL_LIST)
        .description('Text returned by /model without an argument. Variables: %active%, %models%.')
        .volatile(),
    messageModelChanged: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_MODEL_CHANGED)
        .description('Text returned when /model switches the chat. Variable: %model%.')
        .volatile(),
    messageModelError: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_MODEL_ERROR)
        .description('Text returned when /model refuses the request. Variable: %reason%.')
        .volatile(),
    messageTurnFailed: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_TURN_FAILED)
        .description('Text sent when a turn could not start. Variable: %reason%.')
        .volatile(),
    messageSessionList: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_SESSION_LIST)
        .description('Text returned by /sessions and by /set-session without an argument. Variables: %current%, %sessions%.')
        .volatile(),
    messageSessionChanged: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_SESSION_CHANGED)
        .description('Text returned when /set-session changes the session this chat uses. Variable: %session%.')
        .volatile(),
    messageSessionUnknown: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_SESSION_UNKNOWN)
        .description('Text returned when /set-session cannot resolve the session it was given.')
        .volatile(),
    messageTurnSummary: z
        .string().min(0).max(10000).step(1)
        .default(DEFAULT_TURN_SUMMARY)
        .description('Message that carries the summary of a turn a Web session asked about. Variables: %session%, %summary%.')
        .volatile(),
    sessionGroup: z
        .string().min(0).max(4096).step(1)
        .default('')
        .description('Workspace tab the chat sessions land in, as an absolute path. Empty uses the workspace field.')
        .volatile(),
    sessionTitleZone: z
        .string().min(0).max(64).step(1)
        .default('')
        .description('IANA timezone of the date in the session title. Empty uses the timezone the process runs in.')
        .volatile(),
    defaultModel: z
        .string()
        .default('')
        .description('Model every chat runs unless /model changes it, as provider/model. Empty uses the DSH default.')
        .volatile(),
    allowedModelsText: z
        .string().min(0).max(50000).step(1)
        .default('')
        .description('Models the gateway may use, one provider/model per line. Empty allows every model.')
        .volatile(),
    adoptGroupsText: z
        .string().min(0).max(50000).step(1)
        .default('')
        .description('Groups allowed to take back a session the Web interface already holds, one group JID per line. A listed group reuses the host agent with its own tool set; the operator accepts that risk by listing it.')
        .volatile(),
    notifyRoute: z
        .string().min(0).max(128).step(1)
        .default('')
        .description('Route (number or LID) that receives the questions a session sends through the WhatsApp tool. Empty turns the tool off.')
        .volatile(),
    sendInSubagents: z
        .boolean()
        .default(true)
        .description('Let delegated child sessions call whatsapp_send. Turn off to restrict the tool to root sessions.')
        .volatile(),
    askTimeoutMinutes: z
        .number().min(1).max(1440).step(1)
        .default(30)
        .description('How long a question waits in the chat before the message is revoked and the question moves to the Web interface.')
        .volatile(),
    bridgeReply: z
        .union([z.const('summary'), z.const('full')]).min(0).max(1).step(1)
        .default('summary')
        .description('What the chat receives from a Web session that asked a question there: only the summary of the turn, or the whole reply. Summary keeps the long answer in the interface.')
        .volatile(),
    summaryMaxChars: z
        .number().min(80).max(3500).step(1)
        .default(600)
        .description('Longest summary the chat accepts from a Web session. A longer one is cut at a word boundary.')
        .volatile(),
});
