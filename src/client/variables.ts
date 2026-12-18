/**
 * Documentation block for the Messages tab: every placeholder the replies
 * accept, in one list.
 *
 * It reads the channel content locale (`en`, `pt-BR`, `es`) rather than the
 * host UI locale, so the descriptions match the language of the canned
 * replies being edited.
 */
import * as React from 'react';
import type { ContentLocale } from '../shared/message-defaults';
import { LOCALE_IDS, VARIABLES, formatText } from './schema';
import { styles } from './styles';
import type { Translate } from './types';

/** Props of the variable documentation panel. */
export interface VariablesPanelProps {
  tr: Translate;
  locale?: unknown;
}

/**
 * Resolve the stored content locale for the variable descriptions.
 *
 * @param value - stored locale value from the draft.
 * @returns one of the three content locale ids, defaulting to Portuguese.
 */
function resolveLocale(value: unknown): ContentLocale {
  if (typeof value === 'string' && (LOCALE_IDS as readonly string[]).includes(value)) {
    return value as ContentLocale;
  }
  return 'pt-BR';
}

/**
 * Render the placeholder table of the Messages tab.
 *
 * @param props - translator and current content locale.
 * @returns the variable documentation block.
 */
export function VariablesPanel({ tr: panelTr, locale: panelLocale }: VariablesPanelProps): React.ReactElement {
  const h = React.createElement;
  const lang = resolveLocale(panelLocale);
  return h(
    'div',
    { style: styles.row },
    h('span', { style: styles.label }, formatText(panelTr, 'varsTitle')),
    h('span', { style: styles.note }, formatText(panelTr, 'varsHint')),
    h(
      'div',
      { style: styles.varsList },
      ...VARIABLES.map((entry) =>
        h(
          'span',
          { key: entry.name, style: styles.varsRow },
          h('code', { style: styles.varsName }, `%${entry.name}%`),
          h('span', { style: styles.varsDoc }, entry[lang] ?? entry.en),
        ),
      ),
    ),
  );
}
