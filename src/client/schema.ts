/**
 * Form metadata and message-default helpers of the settings page.
 *
 * Every field maps one to one onto a volatile field of the Host Config schema:
 * paths, bounds, steps and boolean defaults match the schema, and every label
 * and hint is a key present in all four UI dictionaries. The reply defaults
 * come from the shared host module so the two halves cannot drift.
 */
import {
  LOCALES,
  MESSAGES_BY_LOCALE,
  type ContentLocale,
} from '../shared/message-defaults';
import type {
  FieldDefinition,
  SectionDescriptor,
  TabDescriptor,
  Translate,
  VariableDescriptor,
} from './types';

/** Content language ids of the canned replies, in display order. */
export const LOCALE_IDS: readonly ContentLocale[] = [...LOCALES];

/** Tabs of the page, in order. Each field names the tab it belongs to. */
export const TABS: TabDescriptor[] = [
  { value: 'channel', labelKey: 'tabChannel', id: 'chat-gateway-tab-channel', panelId: 'chat-gateway-panel-channel' },
  { value: 'private', labelKey: 'tabPrivate', id: 'chat-gateway-tab-private', panelId: 'chat-gateway-panel-private' },
  { value: 'groups', labelKey: 'tabGroups', id: 'chat-gateway-tab-groups', panelId: 'chat-gateway-panel-groups' },
  { value: 'messages', labelKey: 'tabMessages', id: 'chat-gateway-tab-messages', panelId: 'chat-gateway-panel-messages' },
  { value: 'limits', labelKey: 'tabLimits', id: 'chat-gateway-tab-limits', panelId: 'chat-gateway-panel-limits' },
  { value: 'options', labelKey: 'tabOptions', id: 'chat-gateway-tab-options', panelId: 'chat-gateway-panel-options' },
];

/** Labeled subsections of the options tab, in display order. */
export const SECTIONS: SectionDescriptor[] = [
  { key: 'channel', labelKey: 'sectionChannel' },
  { key: 'groups', labelKey: 'sectionGroups' },
  { key: 'tools', labelKey: 'sectionTools' },
];

/**
 * Every placeholder a canned reply may use, with what the gateway puts in it.
 * The Messages tab lists this table, so the page shows the whole vocabulary
 * instead of forcing the operator to open the README.
 */
export const VARIABLES: VariableDescriptor[] = [
  { name: 'connected_status', en: 'connection state, yes or no', 'pt-BR': 'estado da conexao, sim ou nao', es: 'estado de la conexion, si o no' },
  { name: 'owned_number', en: 'the channel number, always masked to the last four digits', 'pt-BR': 'o numero do canal, sempre mascarado nos quatro ultimos digitos', es: 'el numero del canal, siempre enmascarado a los cuatro ultimos digitos' },
  { name: 'preset', en: 'the preset this chat runs', 'pt-BR': 'o preset deste chat', es: 'el preset de este chat' },
  { name: 'session', en: 'the session id', 'pt-BR': 'o id da sessao', es: 'el id de la sesion' },
  { name: 'chat', en: 'the chat identifier', 'pt-BR': 'o identificador do chat', es: 'el identificador del chat' },
  { name: 'command', en: 'the command the person typed', 'pt-BR': 'o comando que a pessoa digitou', es: 'el comando que escribio la persona' },
  { name: 'path', en: 'the path given to /send', 'pt-BR': 'o caminho dado ao /send', es: 'la ruta dada a /send' },
  { name: 'error', en: 'the error message when a send fails', 'pt-BR': 'a mensagem de erro quando o envio falha', es: 'el mensaje de error cuando el envio falla' },
  { name: 'reason', en: 'why a turn or a model change was refused', 'pt-BR': 'por que um turno ou troca de modelo foi recusado', es: 'por que se rechazo un turno o un cambio de modelo' },
  { name: 'model', en: 'the model chosen by /model', 'pt-BR': 'o modelo escolhido no /model', es: 'el modelo elegido en /model' },
  { name: 'active', en: 'the model the chat is using', 'pt-BR': 'o modelo que o chat esta usando', es: 'el modelo que usa el chat' },
  { name: 'models', en: 'the numbered list of allowed models', 'pt-BR': 'a lista numerada de modelos permitidos', es: 'la lista numerada de modelos permitidos' },
  { name: 'current', en: 'the session this chat is using', 'pt-BR': 'a sessao que este chat esta usando', es: 'la sesion que usa este chat' },
  { name: 'sessions', en: 'the numbered list of sessions, one per line', 'pt-BR': 'a lista numerada de sessoes, uma por linha', es: 'la lista numerada de sesiones, una por linea' },
  { name: 'summary', en: 'the sentence the session wrote about the turn', 'pt-BR': 'a frase que a sessao escreveu sobre o turno', es: 'la frase que la sesion escribio sobre el turno' },
];

/** Every editable field of the page, with the bounds and metadata of the Host schema. */
export const FIELDS: FieldDefinition[] = [
  { key: 'enabled', path: ['enabled'], kind: 'boolean', labelKey: 'enabled', defaultValue: false, tab: 'options', section: 'channel' },
  { key: 'locale', path: ['locale'], kind: 'select', labelKey: 'locale', options: ['en', 'pt-BR', 'es'], optionLabels: ['localeEn', 'localePt', 'localeEs'], min: 0, max: 2, step: 1, tab: 'channel' },
  { key: 'pairingReset', path: ['pairingReset'], kind: 'boolean', labelKey: 'pairing', defaultValue: false, tab: 'channel' },
  { key: 'pairingPhone', path: ['pairingPhone'], kind: 'text', labelKey: 'pairingPhone', min: 0, max: 32, step: 1, tab: 'channel' },
  { key: 'authDir', path: ['authDir'], kind: 'text', labelKey: 'authDir', min: 0, max: 4096, step: 1, tab: 'channel' },
  { key: 'workspace', path: ['workspace'], kind: 'text', labelKey: 'workspace', min: 0, max: 4096, step: 1, tab: 'channel' },
  { key: 'sessionGroup', path: ['sessionGroup'], kind: 'text', labelKey: 'sessionGroup', min: 0, max: 4096, step: 1, tab: 'channel' },
  { key: 'sessionTitleZone', path: ['sessionTitleZone'], kind: 'text', labelKey: 'sessionTitleZone', hintKey: 'sessionTitleZoneHint', min: 0, max: 64, step: 1, tab: 'channel' },
  { key: 'routesText', path: ['routesText'], kind: 'area', labelKey: 'routes', hintKey: 'routesHint', min: 0, max: 50000, step: 1, tab: 'private' },
  { key: 'defaultDmPreset', path: ['defaultDmPreset'], kind: 'text', labelKey: 'defaultPreset', min: 0, max: 128, step: 1, tab: 'private' },
  { key: 'notifyRoute', path: ['notifyRoute'], kind: 'text', labelKey: 'notifyRoute', min: 0, max: 128, step: 1, tab: 'private' },
  { key: 'askTimeoutMinutes', path: ['askTimeoutMinutes'], kind: 'number', labelKey: 'askTimeout', min: 1, max: 1440, step: 1, tab: 'private' },
  { key: 'bridgeReply', path: ['bridgeReply'], kind: 'select', labelKey: 'bridgeReply', options: ['summary', 'full'], optionLabels: ['bridgeReplySummary', 'bridgeReplyFull'], min: 0, max: 1, step: 1, tab: 'private' },
  { key: 'summaryMaxChars', path: ['summaryMaxChars'], kind: 'number', labelKey: 'summaryMaxChars', min: 80, max: 3500, step: 1, tab: 'private' },
  { key: 'groupsText', path: ['groupsText'], kind: 'area', labelKey: 'groups', hintKey: 'groupsHint', min: 0, max: 50000, step: 1, tab: 'groups' },
  { key: 'adoptGroupsText', path: ['adoptGroupsText'], kind: 'area', labelKey: 'adoptGroups', min: 0, max: 50000, step: 1, tab: 'groups' },
  { key: 'groupSendersText', path: ['groupSendersText'], kind: 'area', labelKey: 'groupSenders', min: 0, max: 50000, step: 1, tab: 'groups' },
  { key: 'foreignGroups', path: ['foreignGroups'], kind: 'select', labelKey: 'foreign', options: ['leave', 'ignore'], optionLabels: ['leave', 'ignore'], min: 0, max: 1, step: 1, tab: 'groups' },
  { key: 'groupContextMessages', path: ['groupContextMessages'], kind: 'number', labelKey: 'context', min: 0, max: 200, step: 1, tab: 'groups' },
  { key: 'mediaInGroups', path: ['mediaInGroups'], kind: 'boolean', labelKey: 'media', defaultValue: true, tab: 'options', section: 'groups' },
  { key: 'sendInSubagents', path: ['sendInSubagents'], kind: 'boolean', labelKey: 'sendInSubagents', defaultValue: true, tab: 'options', section: 'tools' },
  { key: 'maxTurnsPerHour', path: ['maxTurnsPerHour'], kind: 'number', labelKey: 'maxTurns', min: 1, max: 600, step: 1, tab: 'limits' },
  { key: 'quietFrom', path: ['quietFrom'], kind: 'text', labelKey: 'quietFrom', min: 0, max: 16, step: 1, tab: 'limits' },
  { key: 'quietTo', path: ['quietTo'], kind: 'text', labelKey: 'quietTo', min: 0, max: 16, step: 1, tab: 'limits' },
  { key: 'quietExceptMentions', path: ['quietExceptMentions'], kind: 'boolean', labelKey: 'quietMentions', defaultValue: true, tab: 'limits' },
  { key: 'reactFilterKeywords', path: ['reactFilterKeywords'], kind: 'text', labelKey: 'keywords', min: 0, max: 4096, step: 1, tab: 'limits' },
  { key: 'strangers', path: ['strangers'], kind: 'select', labelKey: 'strangers', options: ['refuse', 'ignore'], optionLabels: ['refuse', 'ignoreStranger'], min: 0, max: 1, step: 1, tab: 'private' },
  { key: 'messageRefusal', path: ['messageRefusal'], kind: 'area', labelKey: 'messageRefusal', message: 'refusal', vars: '%chat%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messagePaused', path: ['messagePaused'], kind: 'area', labelKey: 'messagePaused', message: 'paused', vars: '%session%, %chat%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageHelp', path: ['messageHelp'], kind: 'area', labelKey: 'messageHelp', message: 'help', vars: '%session%, %chat%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messagePing', path: ['messagePing'], kind: 'area', labelKey: 'messagePing', message: 'ping', vars: '%connected_status%, %owned_number%, %preset%, %chat%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageResumed', path: ['messageResumed'], kind: 'area', labelKey: 'messageResumed', message: 'resumed', vars: '%session%, %chat%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageSessionReset', path: ['messageSessionReset'], kind: 'area', labelKey: 'messageSessionReset', message: 'sessionReset', vars: '%session%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageSessionNone', path: ['messageSessionNone'], kind: 'area', labelKey: 'messageSessionNone', message: 'sessionNone', vars: '%session%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageUnknownCommand', path: ['messageUnknownCommand'], kind: 'area', labelKey: 'messageUnknownCommand', message: 'unknownCommand', vars: '%command%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageSendUsage', path: ['messageSendUsage'], kind: 'area', labelKey: 'messageSendUsage', message: 'sendUsage', vars: '%session%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageSendFailed', path: ['messageSendFailed'], kind: 'area', labelKey: 'messageSendFailed', message: 'sendFailed', vars: '%error%, %path%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageModelList', path: ['messageModelList'], kind: 'area', labelKey: 'messageModelList', message: 'modelList', vars: '%active%, %models%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageModelChanged', path: ['messageModelChanged'], kind: 'area', labelKey: 'messageModelChanged', message: 'modelChanged', vars: '%model%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageModelError', path: ['messageModelError'], kind: 'area', labelKey: 'messageModelError', message: 'modelError', vars: '%reason%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageTurnFailed', path: ['messageTurnFailed'], kind: 'area', labelKey: 'messageTurnFailed', message: 'turnFailed', vars: '%reason%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageSessionList', path: ['messageSessionList'], kind: 'area', labelKey: 'messageSessionList', message: 'sessionList', vars: '%current%, %sessions%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageSessionChanged', path: ['messageSessionChanged'], kind: 'area', labelKey: 'messageSessionChanged', message: 'sessionChanged', vars: '%session%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageSessionUnknown', path: ['messageSessionUnknown'], kind: 'area', labelKey: 'messageSessionUnknown', message: 'sessionUnknown', vars: '%session%', min: 0, max: 10000, step: 1, tab: 'messages' },
  { key: 'messageTurnSummary', path: ['messageTurnSummary'], kind: 'area', labelKey: 'messageTurnSummary', message: 'turnSummary', vars: '%session%, %summary%', min: 0, max: 10000, step: 1, tab: 'messages' },
  // Rendered by the model block on the Channel tab, kept here so the change
  // set and the save path cover them like every other field.
  { key: 'defaultModel', path: ['defaultModel'], kind: 'model', labelKey: 'defaultModel', tab: 'channel', hidden: true },
  { key: 'allowedModelsText', path: ['allowedModelsText'], kind: 'area', labelKey: 'allowedModels', hidden: true, min: 0, max: 50000, step: 1, tab: 'channel' },
];

/** Shared reply defaults, re-exported so the client mirrors the host table. */
export const messageDefaults = MESSAGES_BY_LOCALE;

/**
 * Default reply table for one content locale, falling back to Portuguese.
 *
 * @param locale - stored content locale, possibly unknown.
 * @returns the reply table of that locale.
 */
function tableFor(locale: unknown): Record<string, string> {
  if (typeof locale === 'string' && (LOCALES as readonly string[]).includes(locale)) {
    return MESSAGES_BY_LOCALE[locale as ContentLocale];
  }
  return MESSAGES_BY_LOCALE['pt-BR'];
}

/**
 * Whether a stored text is empty or still one of the shipped defaults.
 *
 * @param messageKey - key of the canned reply.
 * @param text - stored text.
 * @returns true when the text follows the locale default.
 */
export function isDefaultText(messageKey: string, text: unknown): boolean {
  const value = String(text ?? '').trim();
  if (value.length === 0) return true;
  return LOCALES.some((locale) => tableFor(locale)[messageKey] === value);
}

/**
 * Default text of a reply in one content locale.
 *
 * @param messageKey - key of the canned reply.
 * @param locale - stored content locale.
 * @returns the shipped default, or an empty string for an unknown key.
 */
export function defaultText(messageKey: string, locale: unknown): string {
  return tableFor(locale)[messageKey] ?? '';
}

/**
 * Replace `{name}` placeholders when a translator ignores params.
 *
 * @param t - translation function, or undefined to echo the key.
 * @param key - dictionary key.
 * @param params - placeholder values keyed by name.
 * @returns the translated text with placeholders filled.
 */
export function formatText(t: Translate | undefined, key: string, params?: Record<string, unknown>): string {
  let text = typeof t === 'function' ? t(key, params) : key;
  if (typeof text !== 'string') text = String(text);
  if (params !== undefined) {
    for (const [name, value] of Object.entries(params)) {
      const token = `{${name}}`;
      if (text.includes(token)) text = text.split(token).join(String(value));
    }
  }
  return text;
}
