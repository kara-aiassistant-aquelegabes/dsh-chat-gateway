/**
 * Default texts of every canned reply, per content locale.
 *
 * The configuration stores whatever the operator typed. When the stored value is
 * empty or still equals one of these defaults, the effective text follows the
 * selected locale, so switching language also switches the default replies.
 * A value the operator edited is never touched.
 *
 * Both halves of the plugin import this module: the host resolves replies from
 * it and the browser client shows the same defaults on the Messages tab, so the
 * two tables cannot drift. The texts use the markup WhatsApp renders: *bold*
 * labels, "- " bullets and `inline` command names.
 */

/** Content locales the canned replies are written in. */
export const LOCALES = ['en', 'pt-BR', 'es'] as const;

/** One content locale of the canned replies. */
export type ContentLocale = (typeof LOCALES)[number];

const EN = {
  help: [
    '*Channel commands*',
    '- /help shows this list',
    '- /new closes the current session and opens another',
    '- /ping shows the connection state',
    '- /pause mutes the channel until /resume',
    '- /resume reopens the channel',
    '- /send <path> sends a local file to this chat',
    '- /model lists the models and switches this chat',
    '- /sessions lists the sessions and the one this chat is in',
    '- /set-session binds this chat to another session, or back with off',
  ].join('\n'),
  ping: ['*Connected:* %connected_status%', '*Number:* %owned_number%', '*Preset:* %preset%'].join('\n'),
  refusal: 'This number is not authorized on this channel.',
  paused: 'Channel paused. Use /resume to reopen.',
  resumed: 'Channel reopened.',
  sessionReset: 'Session closed. The next message opens a new one.',
  sessionNone: 'There was no session to close.',
  unknownCommand: 'Unknown command. Use /help.',
  sendUsage: 'Usage: /send <absolute path>',
  sendFailed: '*Send failed:* %error%',
  modelList: ['*Model:* %active%', '%models%'].join('\n'),
  modelChanged: '*Model set to:* %model%',
  modelError: 'I could not switch: %reason%',
  turnFailed: 'I could not run this turn: %reason%',
  sessionList: [
    '*Available sessions*',
    'current: %current%',
    '%sessions%',
    'Use /set-session <number|id|last> or /set-session off',
  ].join('\n'),
  sessionChanged: 'Session changed to %session%',
  sessionUnknown: 'I could not find the session %session%. Use /sessions and try again.',
  turnSummary: ['*%session%*', '%summary%', '', 'The rest is in the DSH web.'].join('\n'),
} as const;

/** Keys of one canned reply, in the order the page shows them. */
export type MessageKey = keyof typeof EN;

const PT_BR: Record<MessageKey, string> = {
  help: [
    '*Comandos do canal*',
    '- /help mostra esta lista',
    '- /new encerra a sessão atual e abre outra',
    '- /ping mostra o estado da conexão',
    '- /pause cala o canal até /resume',
    '- /resume reabre o canal',
    '- /send <caminho> envia um arquivo local para este chat',
    '- /model lista os modelos e troca o deste chat',
    '- /sessions lista as sessões e mostra em qual este chat está',
    '- /set-session vincula este chat a outra sessão, ou volta com off',
  ].join('\n'),
  ping: ['*Conectado:* %connected_status%', '*Número:* %owned_number%', '*Preset:* %preset%'].join('\n'),
  refusal: 'Número não autorizado neste canal.',
  paused: 'Canal pausado. Use /resume para reabrir.',
  resumed: 'Canal reaberto.',
  sessionReset: 'Sessão encerrada. A próxima mensagem abre outra.',
  sessionNone: 'Não havia sessão para encerrar.',
  unknownCommand: 'Comando desconhecido. Use /help.',
  sendUsage: 'Uso: /send <caminho absoluto>',
  sendFailed: '*Falha ao enviar:* %error%',
  modelList: ['*Modelo:* %active%', '%models%'].join('\n'),
  modelChanged: '*Modelo definido:* %model%',
  modelError: 'Não consegui trocar: %reason%',
  turnFailed: 'Não consegui rodar este turno: %reason%',
  sessionList: [
    '*Sessões disponíveis*',
    'atual: %current%',
    '%sessions%',
    'Use /set-session <número|id|last> ou /set-session off',
  ].join('\n'),
  sessionChanged: 'Sessão alterada para %session%',
  sessionUnknown: 'Não encontrei a sessão %session%. Use /sessions e tente de novo.',
  turnSummary: ['*%session%*', '%summary%', '', 'O resto está no DSH web.'].join('\n'),
};

const ES: Record<MessageKey, string> = {
  help: [
    '*Comandos del canal*',
    '- /help muestra esta lista',
    '- /new cierra la sesión actual y abre otra',
    '- /ping muestra el estado de la conexión',
    '- /pause silencia el canal hasta /resume',
    '- /resume reabre el canal',
    '- /send <ruta> envía un archivo local a este chat',
    '- /model lista los modelos y cambia el de este chat',
    '- /sessions lista las sesiones y muestra en cuál está este chat',
    '- /set-session vincula este chat a otra sesión, o vuelve con off',
  ].join('\n'),
  ping: ['*Conectado:* %connected_status%', '*Número:* %owned_number%', '*Preset:* %preset%'].join('\n'),
  refusal: 'Número no autorizado en este canal.',
  paused: 'Canal en pausa. Usa /resume para reabrir.',
  resumed: 'Canal reabierto.',
  sessionReset: 'Sesión cerrada. El próximo mensaje abre otra.',
  sessionNone: 'No había sesión para cerrar.',
  unknownCommand: 'Comando desconocido. Usa /help.',
  sendUsage: 'Uso: /send <ruta absoluta>',
  sendFailed: '*Error al enviar:* %error%',
  modelList: ['*Modelo:* %active%', '%models%'].join('\n'),
  modelChanged: '*Modelo definido:* %model%',
  modelError: 'No pude cambiar: %reason%',
  turnFailed: 'No pude ejecutar este turno: %reason%',
  sessionList: [
    '*Sesiones disponibles*',
    'actual: %current%',
    '%sessions%',
    'Usa /set-session <número|id|last> o /set-session off',
  ].join('\n'),
  sessionChanged: 'Sesión cambiada a %session%',
  sessionUnknown: 'No encontré la sesión %session%. Usa /sessions e inténtalo de nuevo.',
  turnSummary: ['*%session%*', '%summary%', '', 'El resto está en el DSH web.'].join('\n'),
};

/** Every default text, keyed by content locale. */
export const MESSAGES_BY_LOCALE: Record<ContentLocale, Record<MessageKey, string>> = {
  en: EN as Record<MessageKey, string>,
  'pt-BR': PT_BR,
  es: ES,
};

/** Keys of a canned reply, in the order the page shows them. */
export const MESSAGE_KEYS: MessageKey[] = Object.keys(PT_BR) as MessageKey[];

/** Normalize anything into a supported content locale. */
export function normalizeLocale(value: unknown): ContentLocale {
  const raw = String(value ?? '').trim();
  if ((LOCALES as readonly string[]).includes(raw)) return raw as ContentLocale;
  const lower = raw.toLowerCase();
  if (lower === 'pt' || lower === 'pt-br' || lower === 'pt_br' || lower === 'ptbr') return 'pt-BR';
  if (lower.startsWith('es')) return 'es';
  if (lower.startsWith('en')) return 'en';
  return 'pt-BR';
}

/** The default text of one reply for a content locale. */
export function defaultMessage(key: MessageKey, locale: unknown): string {
  const table = MESSAGES_BY_LOCALE[normalizeLocale(locale)] ?? PT_BR;
  return table[key] ?? '';
}

/**
 * Every default this key ever had, across locales. A stored value matching one
 * of these is still "the default" and keeps following the locale.
 */
export function isDefaultMessage(key: MessageKey, value: unknown): boolean {
  const text = String(value ?? '').trim();
  if (text.length === 0) return true;
  return LOCALES.some((locale) => MESSAGES_BY_LOCALE[locale][key] === text);
}

/**
 * Effective text of a reply: the operator's own text when there is one, the
 * locale default otherwise.
 */
export function effectiveMessage(key: MessageKey, stored: unknown, locale: unknown): string {
  return isDefaultMessage(key, stored) ? defaultMessage(key, locale) : String(stored);
}
