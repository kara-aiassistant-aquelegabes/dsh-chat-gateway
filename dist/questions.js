/**
 * One decision rendered for WhatsApp, and the reply read back into an answer.
 *
 * The wording here is scaffolding, not configuration: the line that tells the
 * operator how to answer has to agree with the parser below, so the two live in
 * the same module. The question itself comes from the model.
 */
import { normalizeLocale } from './shared/message-defaults.js';
import { isGroupSession } from './keys.js';
const TEXTS = {
    en: {
        hint: 'Answer with the number, or write the answer.',
        multi: 'Several options may be picked, comma separated.',
        recommended: 'recommended',
        answered: 'Noted: %answer%',
        unreadable: 'I could not read that as an answer. %hint%',
        several: '%count% questions are open. Answer by quoting the question message.',
        oneOnly: 'Pick one option only, or write the answer in words.',
    },
    'pt-BR': {
        hint: 'Responda com o número, ou escreva a resposta.',
        multi: 'Pode escolher mais de uma, separadas por vírgula.',
        recommended: 'recomendada',
        answered: 'Anotado: %answer%',
        unreadable: 'Não consegui ler isso como resposta. %hint%',
        several: 'Há %count% perguntas abertas. Responda citando a mensagem da pergunta.',
        oneOnly: 'Escolha uma opção só, ou escreva a resposta em palavras.',
    },
    es: {
        hint: 'Responde con el número, o escribe la respuesta.',
        multi: 'Puedes elegir varias, separadas por coma.',
        recommended: 'recomendada',
        answered: 'Anotado: %answer%',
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
 * Split a "(Recommended)" marker out of an option label.
 *
 * The model-facing convention, inherited from `ask_user_question`, is to put the
 * recommended option first and append `(Recommended)` to its label. In a chat
 * message the marker reads better after the description, so it is moved there.
 */
export function splitRecommended(label) {
    const raw = String(label ?? '').trim();
    const match = /\s*\((recommended|recomendada|recomendado)\)\s*$/i.exec(raw);
    if (!match)
        return { label: raw, recommended: false };
    return { label: raw.slice(0, match.index).trim(), recommended: true };
}
/**
 * Render one question as the message the operator reads.
 *
 * The shape is the one the operator asked for: the question, then one numbered
 * line per option as `title, description (recommended)`, then how to answer.
 *
 * @param input the decision to make, its supporting text, the options, the
 *   multi-select flag, the asking session and the channel locale
 * @returns message body
 */
export function renderQuestion({ question, detail, options = [], multiSelect = false, session = '', locale = 'pt-BR', } = {}) {
    const texts = questionTexts(locale);
    const lines = [];
    const title = String(session ?? '').trim();
    if (title) {
        lines.push(`*${title}*`);
        lines.push('');
    }
    const body = String(question ?? '').trim();
    if (body)
        lines.push(body);
    const extra = String(detail ?? '').trim();
    if (extra) {
        lines.push('');
        lines.push(extra);
    }
    if (options.length > 0) {
        lines.push('');
        for (const [index, option] of options.entries()) {
            const { label, recommended } = splitRecommended(option?.label);
            const description = String(option?.description ?? '').trim();
            const parts = [label, description].filter(Boolean);
            const mark = recommended ? ` (${texts.recommended})` : '';
            lines.push(`${index + 1}. ${parts.join(', ')}${mark}`);
        }
    }
    lines.push('');
    lines.push(multiSelect ? `${texts.hint} ${texts.multi}` : texts.hint);
    return lines.join('\n').trim();
}
/** The label the operator actually reads, without the recommended marker. */
function visibleLabel(option) {
    return splitRecommended(option?.label).label;
}
/** The whole rendered line of one option, for a copied reply. */
function renderedLine(option) {
    const label = visibleLabel(option);
    const description = String(option?.description ?? '').trim();
    return [label, description].filter(Boolean).join(', ');
}
/** Read one option token: a 1-based number, or the label itself. */
function matchOption(token, options) {
    const cleaned = token.replace(/[()[\].,;:]/g, '').trim();
    if (/^\d+$/.test(cleaned)) {
        const index = Number(cleaned) - 1;
        return index >= 0 && index < options.length ? String(options[index]?.label ?? '') : null;
    }
    const lower = cleaned.toLowerCase();
    const found = options.find((option) => visibleLabel(option).toLowerCase() === lower);
    return found ? String(found.label) : null;
}
/**
 * Read a WhatsApp reply as the answer to one question.
 *
 * A reply made only of option numbers or labels selects those options; the whole
 * rendered line ("2. Title, description") counts as the label. Anything else is
 * free text. A reply that mixes a selection with words is taken as free text as a
 * whole, because guessing which half was meant is how an answer gets silently
 * rewritten.
 *
 * @param input what the operator wrote, the options, the multi-select flag and
 *   the channel locale
 * @returns `{ selected, custom }` or `{ error }`
 */
export function parseAnswer({ text, options = [], multiSelect = false, locale = 'pt-BR' } = {}) {
    const texts = questionTexts(locale);
    const value = String(text ?? '').trim();
    if (!value)
        return { error: 'an empty message is not an answer' };
    if (options.length === 0)
        return { selected: [], custom: value };
    // A copied line counts: the number is stripped, then the whole "title,
    // description" is compared against what the message showed.
    const copied = options.find((option) => {
        const line = renderedLine(option).toLowerCase();
        const withoutNumber = value.replace(/^\d+\.\s*/, '').toLowerCase();
        return line.length > 0 && (line === value.toLowerCase() || line === withoutNumber);
    });
    if (copied)
        return { selected: [String(copied.label)], custom: '' };
    const tokens = value
        .split(/[,;]/)
        .map((token) => token.trim())
        .filter(Boolean);
    const matched = [];
    let unmatched = 0;
    for (const token of tokens) {
        const label = matchOption(token, options);
        if (label === null)
            unmatched += 1;
        else if (!matched.includes(label))
            matched.push(label);
    }
    if (unmatched > 0) {
        if (matched.length === 0)
            return { selected: [], custom: value };
        // A half-selection is not an answer: the operator picked one option and then
        // wrote something about it.
        return { error: texts.oneOnly };
    }
    if (matched.length > 1 && !multiSelect)
        return { error: texts.oneOnly };
    return { selected: matched, custom: '' };
}
/** How the answer reads in the acknowledgement line. */
export function describeAnswer({ selected = [], custom = '' } = {}) {
    const list = selected ?? [];
    if (list.length > 0)
        return list.map((label) => splitRecommended(label).label).join(', ');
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
