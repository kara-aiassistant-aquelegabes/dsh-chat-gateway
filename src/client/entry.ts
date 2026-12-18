/**
 * Browser entry of the WhatsApp channel settings page.
 *
 * Registers the four UI dictionaries and the row configuration page in
 * `plugins.row.config`, keyed `<package>#<row id>`. The bundled registration
 * wraps this module in the lazy-CJS contract `window.__ModuleLoader__.load`.
 *
 * @module @kara/dsh-chat-gateway/client
 */
import { dictionaries } from './locales';
import { ModelsBlock, catalogModelIds, modelOptions, parseAllowedModels } from './models';
import { RowConfigPage, summaryOf } from './page';
import {
  FIELDS,
  LOCALE_IDS,
  SECTIONS,
  TABS,
  VARIABLES,
  defaultText,
  isDefaultText,
  messageDefaults,
} from './schema';
import { SearchableSelect, filterOptions } from './searchable-select';
import { SearchableMultiSelect } from './searchable-multi-select';
import { VariablesPanel } from './variables';
import type { ClientContext } from './types';

/** Locale namespace owned by this client half. */
const NS = 'kara-chat-gateway';

/** Bundle and row this page configures; the page keys the slot by this pair. */
const ROW_KEY = '@kara/dsh-chat-gateway#kara-chat-gateway';

/** Cordis injection list of the client half. */
export const inject = ['slots', 'locale'];

/**
 * Register the dictionaries and the row configuration slot.
 *
 * @param ctx - client context carrying slots and locale services.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register(NS, dictionaries), 'kara-chat-gateway: dictionaries');
  ctx.slots.inject('plugins.row.config', () =>
    ctx.slots.register({ name: 'plugins.row.config', key: ROW_KEY, locale: NS }, RowConfigPage),
  );
}

/** Shared default reply table, re-exported for tests and host parity checks. */
export { messageDefaults };

/** Pure helpers and metadata exported for tests and the form schema checker. */
export const helpers = {
  FIELDS,
  TABS,
  SECTIONS,
  dictionaries,
  variables: VARIABLES,
  LOCALE_IDS,
  SearchableSelect,
  SearchableMultiSelect,
  ModelsBlock,
  VariablesPanel,
  filterOptions,
  parseAllowedModels,
  catalogModelIds,
  modelOptions,
  summaryOf,
  isDefaultText,
  defaultText,
  messageDefaults,
  fields: FIELDS,
  tabs: TABS,
};
