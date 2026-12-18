/**
 * Configuration page for the WhatsApp channel, rendered on the Plugins page.
 *
 * The page registers into `plugins.row.config` under
 * `<package>#<row id>`, the key the Plugins page derives from the bundle and
 * the row its patch declares, so the row gets a Configure control and this form
 * opens on its own page. The page owner passes `form`, whose `state` is the
 * settings snapshot `{ value, writable, revision }` for the namespace named
 * after the row id.
 *
 * Every field maps one to one onto the Host Config schema, and the save writes
 * path operations, so the Host merges exactly what changed and keeps the
 * revision guard.
 */
import * as React from 'react';
import { Button, Input, SegmentedTabs, Switch } from '@deepseek-ai/dsh-client-ui-primitives/client';
import { ModelsBlock } from './models';
import { SearchableSelect } from './searchable-select';
import { FIELDS, SECTIONS, TABS, defaultText, formatText, isDefaultText } from './schema';
import { styles } from './styles';
import { VariablesPanel } from './variables';
import type {
  ConfigPageForm,
  Draft,
  FieldDefinition,
  FieldOperation,
  FormState,
  RowConfigProps,
  SaveStatus,
  Translate,
} from './types';

/**
 * Read the form draft from the settings snapshot.
 *
 * @param state - form snapshot supplied by the Plugins page.
 * @returns draft values keyed by field key.
 */
export function readDraft(state: FormState | undefined): Draft {
  const value = state?.value ?? {};
  const entries = FIELDS.map((field): [string, boolean | string] => {
    const raw = value[field.key];
    if (field.kind === 'boolean') return [field.key, raw === true];
    return [field.key, raw === undefined || raw === null ? '' : String(raw)];
  });
  return Object.fromEntries(entries);
}

/**
 * Path operations for every field whose draft differs from the snapshot.
 *
 * @param draft - edited draft values.
 * @param state - form snapshot supplied by the Plugins page.
 * @returns the set operations to send to `form.mutate`.
 */
export function changes(draft: Draft, state: FormState | undefined): FieldOperation[] {
  const value = state?.value ?? {};
  const ops: FieldOperation[] = [];
  for (const field of FIELDS) {
    const raw = value[field.key];
    if (field.kind === 'boolean') {
      const wanted = draft[field.key] === true;
      if (wanted !== (raw === true)) ops.push({ op: 'set', path: field.path, value: wanted });
      continue;
    }
    if (field.kind === 'number') {
      const wanted = Number(draft[field.key]);
      if (!Number.isFinite(wanted)) continue;
      if (wanted !== Number(raw)) ops.push({ op: 'set', path: field.path, value: wanted });
      continue;
    }
    const wanted = String(draft[field.key] ?? '');
    const current = raw === undefined || raw === null ? '' : String(raw);
    if (wanted !== current) ops.push({ op: 'set', path: field.path, value: wanted });
  }
  return ops;
}

/**
 * Summary line shown on the plugin card before it is opened.
 *
 * @param props - card props carrying the form snapshot and translator.
 * @param t - translator given explicitly, falling back to the props one.
 * @returns the localized summary line.
 */
export function summaryOf(props: RowConfigProps, t?: Translate): string {
  const translate = typeof t === 'function' ? t : props.t;
  const value = props.form?.state?.value ?? {};
  const routes = String(value.routesText || '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#')).length;
  const groups = String(value.groupsText || '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#')).length;
  const group =
    groups > 0
      ? formatText(translate, 'summaryGroups', { count: groups })
      : value.groupJid
        ? formatText(translate, 'summaryLegacyGroup')
        : formatText(translate, 'summaryNoGroup');
  const state = formatText(translate, value.enabled === true ? 'summaryEnabled' : 'summaryDisabled');
  return `${state}, ${formatText(translate, 'summaryRoutes', { count: routes })}, ${group}`;
}

/**
 * Render the row configuration page.
 *
 * Keeps the draft, status and active tab in one parent component so switching
 * tabs unmounts only the panel content and never discards unsaved edits.
 *
 * @param props - slot view, form model and translation function.
 * @returns summary text or the tabbed form.
 */
export function RowConfigPage(props: RowConfigProps): React.ReactElement {
  const { view, form, t } = props;
  const h = React.createElement;
  const state = form?.state;
  const revision = state?.revision;
  const [draft, setDraft] = React.useState<Draft>(() => readDraft(state));
  const [status, setStatus] = React.useState<SaveStatus>('idle');
  const [activeTab, setActiveTab] = React.useState<string>(TABS[0]?.value ?? 'channel');

  React.useEffect(() => {
    setDraft(readDraft(state));
    setStatus('idle');
  }, [revision]);

  if (view === 'summary') return h('span', null, `${t('summary')}: ${summaryOf(props, t)}`);
  if (form === undefined) return h('p', { style: styles.note }, t('unavailable'));

  // The page labels follow the DSH interface language. The `locale` field
  // governs the canned replies only, so a Portuguese interface can drive an
  // English channel and the other way round.
  const activeForm: ConfigPageForm = form;
  const tr = t;
  const editable = state?.writable === true && status !== 'saving';
  const pending = changes(draft, state).length;
  const locale = typeof draft.locale === 'string' && draft.locale !== '' ? draft.locale : 'en';

  /** Update one draft field and clear the previous save status. */
  function setField(key: string, next: boolean | string): void {
    setDraft((current) => ({ ...current, [key]: next }));
    setStatus('idle');
  }

  /** Build a change handler that writes the target value of one field to the draft. */
  function update(key: string): (event: { target: { value: string } }) => void {
    return (event) => {
      setField(key, event.target.value);
    };
  }

  /** Save every field whose draft differs from the Host snapshot. */
  function save(): void {
    const ops = changes(draft, state);
    if (ops.length === 0) return;
    setStatus('saving');
    Promise.resolve(activeForm.mutate(ops, state?.revision)).then(
      (accepted) => setStatus(accepted === false ? 'refused' : 'saved'),
      () => setStatus('failed'),
    );
  }

  /** Render one field descriptor through its matching native control. */
  function control(field: FieldDefinition | undefined): React.ReactElement | null {
    if (field === undefined) return null;
    const id = `chat-gateway-${field.key}`;
    const raw = draft[field.key];
    const value = typeof raw === 'string' ? raw : '';
    if (field.kind === 'boolean') {
      const label = formatText(tr, field.labelKey);
      return h(
        'div',
        { key: field.key, style: styles.row },
        h('span', { style: styles.label }, label),
        h(Switch, {
          checked: raw === true,
          onChange: (next: boolean) => setField(field.key, next),
          label,
          disabled: !editable,
          title: label,
        }),
      );
    }
    if (field.kind === 'select') {
      const label = formatText(tr, field.labelKey);
      const options = field.options.map((option, index) => ({
        value: option,
        label: formatText(tr, field.optionLabels[index] ?? option),
      }));
      return h(
        'div',
        { key: field.key, style: styles.row },
        h(SearchableSelect, {
          label,
          value,
          options,
          onChange: (next: string) => setField(field.key, next),
          placeholder: formatText(tr, 'selectPlaceholder'),
          searchLabel: formatText(tr, 'searchOptions'),
          emptyMessage: formatText(tr, 'noOptions'),
          clearLabel: formatText(tr, 'clearSearch'),
          disabled: !editable,
        }),
      );
    }
    if (field.kind === 'area') {
      // A reply nobody customised shows the default of the selected language,
      // so changing the language visibly changes the text before saving.
      const shown = field.message !== undefined && isDefaultText(field.message, value)
        ? defaultText(field.message, locale)
        : value;
      return h(
        'div',
        { key: field.key, style: styles.row },
        h('label', { htmlFor: id, style: styles.label }, formatText(tr, field.labelKey)),
        h('textarea', { id, style: styles.area, value: shown, disabled: !editable, onChange: update(field.key), spellCheck: false }),
        field.hintKey !== undefined
          ? h('span', { style: styles.hint }, formatText(tr, field.hintKey))
          : null,
        field.vars !== undefined
          ? h('span', { style: styles.hint }, `${formatText(tr, 'varsLabel')}: ${field.vars}`)
          : null,
      );
    }
    return h(
      'div',
      { key: field.key, style: styles.row },
      h('label', { htmlFor: id, style: styles.label }, formatText(tr, field.labelKey)),
      h(Input, {
        id,
        type: field.kind === 'number' ? 'number' : 'text',
        min: field.kind === 'model' ? undefined : field.min,
        max: field.kind === 'model' ? undefined : field.max,
        step: field.kind === 'model' ? undefined : field.step,
        value,
        disabled: !editable,
        onChange: update(field.key),
        spellCheck: false,
      }),
      field.hintKey !== undefined
        ? h('span', { style: styles.hint }, formatText(tr, field.hintKey))
        : null,
    );
  }

  /** Render the fields of the active tab, grouping sectioned fields under localized headings. */
  function renderTabFields(fields: readonly FieldDefinition[]): React.ReactNode[] {
    const groupedSections = SECTIONS.filter((section) => fields.some((field) => field.section === section.key));
    if (groupedSections.length === 0) return fields.map((field) => control(field));
    const ungrouped = fields.filter((field) => field.section === undefined).map((field) => control(field));
    const groups = groupedSections.map((section) =>
      h(
        'div',
        { key: `section-${section.key}`, style: styles.section },
        h('h3', { style: styles.sectionTitle }, formatText(tr, section.labelKey)),
        fields.filter((field) => field.section === section.key).map((field) => control(field)),
      ),
    );
    return [...ungrouped, ...groups];
  }

  const visibleFields = FIELDS.filter((field) => field.tab === activeTab && field.hidden !== true);
  const tabItems = TABS.map((tab) => ({
    value: tab.value,
    label: formatText(tr, tab.labelKey),
    id: tab.id,
    panelId: tab.panelId,
  }));
  const activeEntry = TABS.find((tab) => tab.value === activeTab);
  const panelId = activeEntry?.panelId ?? `chat-gateway-panel-${activeTab}`;
  const tabId = activeEntry?.id ?? `chat-gateway-tab-${activeTab}`;
  const panelChildren: React.ReactNode[] = [...renderTabFields(visibleFields)];
  if (activeTab === 'channel') {
    panelChildren.push(h(ModelsBlock, { key: 'models', draft, setDraft, setStatus, editable, tr, control }));
  }
  if (activeTab === 'messages') {
    panelChildren.push(h(VariablesPanel, { key: 'variables', tr, locale: draft.locale }));
  }
  if (activeTab === 'limits') {
    panelChildren.push(h('p', { key: 'limits-hint', style: styles.note }, formatText(tr, 'limitsHint')));
  }

  return h(
    'div',
    { style: styles.page },
    h('h3', { style: styles.title }, formatText(tr, 'title')),
    h('p', { style: styles.note }, formatText(tr, 'intro')),
    state && state.writable !== true ? h('p', { style: styles.note }, formatText(tr, 'readOnly')) : null,
    h(SegmentedTabs, {
      items: tabItems,
      value: activeTab,
      onChange: setActiveTab,
      label: formatText(tr, 'tabsLabel'),
    }),
    h(
      'div',
      {
        style: styles.panel,
        role: 'tabpanel',
        id: panelId,
        'aria-labelledby': tabId,
      },
      ...panelChildren,
    ),
    h(
      'div',
      { style: styles.footer },
      h(
        Button,
        { type: 'button', variant: 'primary', disabled: !editable || pending === 0, onClick: save },
        status === 'saving' ? formatText(tr, 'saving') : formatText(tr, 'save'),
      ),
      h(
        'span',
        { style: styles.status },
        status === 'saved'
          ? formatText(tr, 'saved')
          : status === 'refused'
            ? formatText(tr, 'refused')
            : status === 'failed'
              ? formatText(tr, 'failed')
              : pending > 0
                ? formatText(tr, 'dirty')
                : '',
      ),
    ),
  );
}
