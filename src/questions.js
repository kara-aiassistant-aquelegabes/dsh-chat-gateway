/**
 * One decision rendered for WhatsApp, and the reply read back into an answer.
 *
 * The wording here is scaffolding, not configuration: the line that tells the
 * operator how to answer has to agree with the parser below, so the two live in
 * the same module. The question itself comes from the model.
 */

import { normalizeLocale } from './message-defaults.js';
import { isGroupSession } from './keys.js';

const TEXTS = {
  en: {
    header: '*Decision waiting in %session%*',
    hint: 'Answer with the number, or write the answer.',
    multi: 'Several options may be picked, comma separated.',
    answered: 'Noted: %answer%',
    timeout: 'No answer, the session goes on without this decision.',
    unreadable: 'I could not read that as an answer. %hint%',
    several: '%count% questions are open. Answer by quoting the question message.',
    oneOnly: 'Pick one option only, or write the answer in words.',
  },
  'pt-BR': {
    header: '*Decisão esperando em %session%*',
    hint: 'Responda com o número, ou escreva a resposta.',
    multi: 'Pode escolher mais de uma, separadas por vírgula.',
    answered: 'Anotado: %answer%',
    timeout: 'Sem resposta, a sessão segue sem essa decisão.',
    unreadable: 'Não consegui ler isso como resposta. %hint%',
    several: 'Há %count% perguntas abertas. Responda citando a mensagem da pergunta.',
    oneOnly: 'Escolha uma opção só, ou escreva a resposta em palavras.',
  },
  es: {
    header: '*Decisión esperando en %session%*',
    hint: 'Responde con el número, o escribe la respuesta.',
    multi: 'Puedes elegir varias, separadas por coma.',
    answered: 'Anotado: %answer%',
    timeout: 'Sin respuesta, la sesión sigue sin esa decisión.',
    unreadable: 'No pude leer eso como respuesta. %hint%',
    several: 'Hay %count% preguntas abiertas. Responde citando el mensaje de la pregunta.',
    oneOnly: 'Elige una sola opción, o escribe la respuesta con palabras.',
  },
};

/** Bank of texts for the channel locale. */
export function questionTexts(locale) {
  return TEXTS[normalizeLocale(locale)] ?? TEXTS['pt-BR'];
}

/** Fill `%name%` placeholders, leaving unknown names untouched. */
function fill(text, values) {
  return String(text ?? '').replace(/%([a-z_]+)%/g, (whole, name) => {
    const value = values[name];
    return value === undefined || value === null ? whole : String(value);
  });
}

/**
 * Render one question as the message the operator reads.
 *
 * @param {object} input
 * @param {string} input.question the decision to make
 * @param {string} [input.detail] supporting text kept out of the options
 * @param {{label: string, description?: string}[]} [input.options]
 * @param {boolean} [input.multiSelect]
 * @param {string} [input.session] display label of the asking session
 * @param {string} [input.locale]
 * @returns {string} message body
 */
export function renderQuestion({ question, detail, options = [], multiSelect = false, session = '', locale = 'pt-BR' }) {
  const texts = questionTexts(locale);
  const lines = [];
  lines.push(fill(texts.header, { session: session || 'DSH' }));
  lines.push('');
  const body = String(question ?? '').trim();
  if (body) lines.push(body);
  const extra = String(detail ?? '').trim();
  if (extra) {
    lines.push('');
    lines.push(extra);
  }
  if (options.length > 0) {
    lines.push('');
    for (const [index, option] of options.entries()) {
      const description = String(option?.description ?? '').trim();
      lines.push(`${index + 1}. ${String(option?.label ?? '').trim()}${description ? ` (${description})` : ''}`);
    }
    lines.push('');
    lines.push(multiSelect ? `${texts.hint} ${texts.multi}` : texts.hint);
  } else {
    lines.push('');
    lines.push(texts.hint);
  }
  return lines.join('\n').trim();
}

/** Read one option token: a 1-based number, or the label itself. */
function matchOption(token, options) {
  const cleaned = token.replace(/[()[\].,;:]/g, '').trim();
  if (/^\d+$/.test(cleaned)) {
    const index = Number(cleaned) - 1;
    return index >= 0 && index < options.length ? String(options[index]?.label ?? '') : null;
  }
  const lower = cleaned.toLowerCase();
  const found = options.find((option) => String(option?.label ?? '').trim().toLowerCase() === lower);
  return found ? String(found.label) : null;
}

/**
 * Read a WhatsApp reply as the answer to one question.
 *
 * A reply made only of option numbers or labels selects those options; anything
 * else is free text. A reply that mixes a selection with words is taken as free
 * text as a whole, because guessing which half was meant is how an answer gets
 * silently rewritten.
 *
 * @param {object} input
 * @param {string} input.text what the operator wrote
 * @param {{label: string}[]} [input.options]
 * @param {boolean} [input.multiSelect]
 * @param {string} [input.locale]
 * @returns {{ selected: string[], custom: string } | { error: string }}
 */
export function parseAnswer({ text, options = [], multiSelect = false, locale = 'pt-BR' }) {
  const texts = questionTexts(locale);
  const value = String(text ?? '').trim();
  if (!value) return { error: 'an empty message is not an answer' };
  if (options.length === 0) return { selected: [], custom: value };

  const tokens = value
    .split(/[,;]/)
    .map((token) => token.trim())
    .filter(Boolean);
  const matched = [];
  let unmatched = 0;
  for (const token of tokens) {
    const label = matchOption(token, options);
    if (label === null) unmatched += 1;
    else if (!matched.includes(label)) matched.push(label);
  }
  if (unmatched > 0) {
    if (matched.length === 0) return { selected: [], custom: value };
    // A half-selection is not an answer: the operator picked one option and then
    // wrote something about it.
    return { error: texts.oneOnly };
  }
  if (matched.length > 1 && !multiSelect) return { error: texts.oneOnly };
  return { selected: matched, custom: '' };
}

/** How the answer reads in the acknowledgement line. */
export function describeAnswer({ selected = [], custom = '' }) {
  if (selected.length > 0) return selected.join(', ');
  return String(custom ?? '').trim();
}

/**
 * A question is refused when it belongs to a group chat: a decision that only
 * one person can make must not be posted where several people read it.
 */
export function refusesGroup(sessionId) {
  return isGroupSession(sessionId);
}

export { fill as fillTemplate };
