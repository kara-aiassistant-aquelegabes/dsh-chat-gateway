/**
 * Model policy block of the Channel tab: the default model and the allow list.
 *
 * The catalog comes from the host through this bundle's own JSON route,
 * because the browser cannot read the llm service. When the catalog is
 * unavailable or empty the block renders the plain fallback controls.
 */
import * as React from 'react';
import { FIELDS, formatText } from './schema';
import { SearchableMultiSelect } from './searchable-multi-select';
import { SearchableSelect } from './searchable-select';
import { styles } from './styles';
import type { Draft, FieldDefinition, SaveStatus, SelectOption, Translate } from './types';

/** One provider entry of the host model catalog. */
export interface CatalogProvider {
  provider: string;
  models: readonly unknown[];
}

/** Props of the model policy block. */
export interface ModelsBlockProps {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  setStatus: (status: SaveStatus) => void;
  editable: boolean;
  tr: Translate;
  control: (field: FieldDefinition | undefined) => React.ReactElement | null;
}

/**
 * Turn the stored `allowedModelsText` into a deduplicated list, preserving
 * the order the operator wrote.
 *
 * @param text - stored multi-line text.
 * @returns unique model ids in written order.
 */
export function parseAllowedModels(text: unknown): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of String(text ?? '').split('\n')) {
    const id = raw.trim();
    if (id.length === 0 || seen.has(id)) continue;
    seen.add(id);
    list.push(id);
  }
  return list;
}

/**
 * Flatten the catalog route answer into unique `provider/model` ids.
 *
 * @param catalog - route answer or provider array.
 * @returns unique model ids in catalog order.
 */
export function catalogModelIds(catalog: unknown): string[] {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const entry of Array.isArray(catalog) ? catalog : []) {
    if (entry === null || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    if (!record.provider || !Array.isArray(record.models)) continue;
    for (const model of record.models) {
      const id = `${String(record.provider)}/${String(model)}`;
      if (seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

/**
 * Options of the model multi-select: the live catalog first, then stored ids
 * that are no longer in the catalog, so an existing allow list survives a
 * catalog change and can still be removed by hand.
 *
 * @param catalogIds - ids currently offered by the catalog.
 * @param stored - ids already stored in the draft.
 * @returns selectable model options.
 */
export function modelOptions(
  catalogIds: readonly string[] | undefined,
  stored: readonly string[] | undefined,
): SelectOption[] {
  const seen = new Set<string>();
  const options: SelectOption[] = [];
  for (const id of [...(catalogIds ?? []), ...(stored ?? [])]) {
    if (seen.has(id)) continue;
    seen.add(id);
    options.push({ value: id, label: id });
  }
  return options;
}

/**
 * Narrow the model route answer to valid provider entries.
 *
 * @param data - parsed JSON of the model route.
 * @returns provider entries of the catalog.
 */
function providersFrom(data: unknown): CatalogProvider[] {
  if (data === null || typeof data !== 'object') return [];
  const providers = (data as { providers?: unknown }).providers;
  if (!Array.isArray(providers)) return [];
  const result: CatalogProvider[] = [];
  for (const entry of providers) {
    if (entry === null || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    if (typeof record.provider !== 'string' || record.provider === '' || !Array.isArray(record.models)) continue;
    result.push({ provider: record.provider, models: record.models });
  }
  return result;
}

/**
 * Model policy for the channel: the default a chat runs and the list the
 * gateway may use. Its state belongs to the Channel tab mount, and it receives
 * the parent draft and setters so the unsaved edits live in one place.
 *
 * @param props - draft, setters, editability, translator and fallback control.
 * @returns the model fields block.
 */
export function ModelsBlock(props: ModelsBlockProps): React.ReactElement {
  const { draft, setDraft, setStatus, editable, tr, control } = props;
  const h = React.createElement;
  const [catalog, setCatalog] = React.useState<CatalogProvider[] | null>(null);
  const [loadError, setLoadError] = React.useState('');
  React.useEffect(() => {
    if (typeof fetch !== 'function' || typeof window === 'undefined') return undefined;
    let alive = true;
    fetch('/kara-chat-gateway/models', { headers: { accept: 'application/json' } })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: unknown) => {
        if (alive) setCatalog(providersFrom(data));
      })
      .catch((error: unknown) => {
        if (alive) setLoadError(error instanceof Error ? error.message : String(error));
      });
    return () => {
      alive = false;
    };
  }, []);

  const defaultField = FIELDS.find((field) => field.key === 'defaultModel');
  const allowedField = FIELDS.find((field) => field.key === 'allowedModelsText');
  const allowed = parseAllowedModels(draft.allowedModelsText);
  const catalogIds = catalog === null ? [] : catalogModelIds(catalog);

  /** Store the allow list as one model id per line and clear the save status. */
  function setAllowed(next: string[]): void {
    setDraft((current) => ({ ...current, allowedModelsText: next.join('\n') }));
    setStatus('idle');
  }

  /** Store the default model and clear the save status. */
  function setDefault(next: string): void {
    setDraft((current) => ({ ...current, defaultModel: next }));
    setStatus('idle');
  }

  if (loadError !== '') {
    const detail = formatText(tr, 'modelsErrorDetail', { detail: loadError });
    return h(
      'div',
      { style: styles.row },
      h('span', { style: styles.note }, `${formatText(tr, 'modelsUnavailable')} ${detail}`),
      control(defaultField),
      control(allowedField),
    );
  }
  if (catalog === null) return h('p', { style: styles.note }, formatText(tr, 'modelsLoading'));
  if (catalogIds.length === 0) {
    return h(
      'div',
      { style: styles.row },
      h('span', { style: styles.note }, formatText(tr, 'modelsUnavailable')),
      control(defaultField),
      control(allowedField),
    );
  }

  const storedDefault = String(draft.defaultModel ?? '').trim();
  const defaultOptions: SelectOption[] = [
    { value: '', label: formatText(tr, 'defaultModelNone') },
    ...catalogIds.map((id) => ({ value: id, label: id })),
    ...(storedDefault !== '' && !catalogIds.includes(storedDefault)
      ? [{ value: storedDefault, label: storedDefault }]
      : []),
  ];

  return h(
    'div',
    { style: styles.row },
    h(SearchableMultiSelect, {
      label: formatText(tr, 'modelsTitle'),
      values: allowed,
      options: modelOptions(catalogIds, allowed),
      onChange: setAllowed,
      summary: (selectedOptions: readonly SelectOption[]) =>
        formatText(tr, 'modelsSelected', { count: selectedOptions.length }),
      placeholder: formatText(tr, 'multiSelectPlaceholder'),
      searchLabel: formatText(tr, 'searchOptions'),
      emptyMessage: formatText(tr, 'noOptions'),
      clearLabel: formatText(tr, 'clearSelection'),
      disabled: !editable,
    }),
    h('span', { style: styles.note }, formatText(tr, allowed.length === 0 ? 'modelsAllAllowed' : 'modelsSomeAllowed')),
    h(SearchableSelect, {
      label: formatText(tr, 'defaultModel'),
      value: storedDefault,
      options: defaultOptions,
      onChange: setDefault,
      placeholder: formatText(tr, 'selectPlaceholder'),
      searchLabel: formatText(tr, 'searchOptions'),
      emptyMessage: formatText(tr, 'noOptions'),
      clearLabel: formatText(tr, 'clearSearch'),
      disabled: !editable,
    }),
  );
}
