/**
 * Native control usage of the settings page: searchable selects, switches,
 * multi-select, textareas and the model block fallback.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  callbackProp,
  dictValue,
  findAll,
  isRenderedNode,
  listProp,
  loadClient,
  makeT,
  pageWithTab,
  recordProp,
  renderPage,
  setup,
  textOf,
} from './client-harness.ts';
import type { SelectOption } from './client-harness.ts';

/** Expected searchable single-select fields with their tab, value and labels. */
interface SelectCase {
  tab: string;
  key: string;
  value: string;
  options: [string, string][];
}

test('the four select fields use searchable selects over native Menu', () => {
  const expected: SelectCase[] = [
    { tab: 'channel', key: 'locale', value: 'pt-BR', options: [['en', 'localeEn'], ['pt-BR', 'localePt'], ['es', 'localeEs']] },
    { tab: 'private', key: 'bridgeReply', value: 'summary', options: [['summary', 'bridgeReplySummary'], ['full', 'bridgeReplyFull']] },
    { tab: 'private', key: 'strangers', value: 'refuse', options: [['refuse', 'refuse'], ['ignore', 'ignoreStranger']] },
    { tab: 'groups', key: 'foreignGroups', value: 'leave', options: [['leave', 'leave'], ['ignore', 'ignore']] },
  ];
  for (const entry of expected) {
    const { page, rendered } = pageWithTab(entry.tab, { values: { [entry.key]: entry.value } });
    const en = page.dictionaries.en;
    const field = page.module.helpers.FIELDS.find((candidate) => candidate.key === entry.key);
    assert.ok(field, `${entry.key} field exists`);
    const selects = findAll(rendered, (node) => node.type === page.module.helpers.SearchableSelect);
    const select = selects.find((node) => node.props.label === dictValue(en, field.labelKey));
    assert.ok(select, `${entry.key} uses SearchableSelect`);
    const props = select.props;
    assert.equal(props.value, entry.value);
    const options = listProp<SelectOption>(select, 'options');
    assert.deepEqual(options.map((option) => option.value), entry.options.map(([value]) => value));
    assert.deepEqual(options.map((option) => option.label), entry.options.map(([, labelKey]) => dictValue(en, labelKey)));
    assert.equal(props.placeholder, dictValue(en, 'selectPlaceholder'));
    assert.equal(props.searchLabel, dictValue(en, 'searchOptions'));
    assert.equal(props.emptyMessage, dictValue(en, 'noOptions'));
    assert.equal(props.clearLabel, dictValue(en, 'clearSearch'));
    assert.equal(props.disabled, false);
    assert.equal(typeof props.onChange, 'function');
    assert.equal(findAll(rendered, (node) => node.type === 'select').length, 0, `${entry.key} has no native select`);
    assert.equal(findAll(rendered, (node) => node.type === 'option').length, 0, `${entry.key} has no native option`);
  }
});

test('the searchable select uses a native Button trigger inside the native Menu', () => {
  const client = loadClient();
  const dict = client.module.helpers.dictionaries.en;
  const changes: string[] = [];
  client.resetHooks();
  const tree = client.module.helpers.SearchableSelect({
    label: dictValue(dict, 'locale'),
    value: 'full',
    options: [
      { value: 'summary', label: dictValue(dict, 'bridgeReplySummary') },
      { value: 'full', label: dictValue(dict, 'bridgeReplyFull') },
    ],
    onChange: (next: unknown) => {
      changes.push(String(next));
    },
    placeholder: dictValue(dict, 'selectPlaceholder'),
    searchLabel: dictValue(dict, 'searchOptions'),
    emptyMessage: dictValue(dict, 'noOptions'),
    clearLabel: dictValue(dict, 'clearSearch'),
    disabled: false,
  });
  const menus = findAll(tree, (node) => node.type === client.primitives.Menu);
  assert.equal(menus.length, 1, 'SearchableSelect uses native Menu');
  const menu = menus[0];
  assert.ok(menu);
  const search = recordProp(menu, 'search');
  assert.equal(search.label, dictValue(dict, 'searchOptions'));
  assert.equal(search.clearLabel, dictValue(dict, 'clearSearch'));
  assert.equal(search.emptyMessage, dictValue(dict, 'noOptions'));
  assert.equal(menu.props.open, false);
  const items = listProp<{ id: string }>(menu, 'items');
  assert.deepEqual(items.map((item) => item.id), ['summary', 'full']);
  assert.equal(menu.props.selectedId, 'full');
  const anchor = menu.props.anchor;
  assert.ok(isRenderedNode(anchor), 'the menu anchor is a rendered node');
  assert.equal(anchor.type, client.primitives.Button, 'the trigger is the native Button');
  assert.equal(anchor.props['aria-label'], dictValue(dict, 'locale'));
  assert.equal(anchor.props['aria-haspopup'], 'menu');
  assert.equal(anchor.props['aria-expanded'], false);
  assert.equal(anchor.props.type, 'button');
  assert.equal(anchor.children?.[0], dictValue(dict, 'bridgeReplyFull'), 'the trigger shows the selected label');
  callbackProp(menu, 'onSelect')('summary');
  assert.deepEqual(changes, ['summary']);
  callbackProp(anchor, 'onClick')();
  assert.ok(client.stateUpdates.some((update) => update.index === 0 && update.value === true), 'clicking opens the menu');
});

test('the four boolean fields use native Switch and no raw boolean checkbox', () => {
  const expected = [
    ['options', 'enabled', true],
    ['options', 'mediaInGroups', false],
    ['channel', 'pairingReset', false],
    ['limits', 'quietExceptMentions', true],
  ] as const;
  const seen = new Set<string>();
  for (const [tab, key, checked] of expected) {
    const { page, rendered } = pageWithTab(tab, { values: { [key]: checked } });
    const en = page.dictionaries.en;
    const field = page.module.helpers.FIELDS.find((candidate) => candidate.key === key);
    assert.ok(field, `${key} field exists`);
    const label = dictValue(en, field.labelKey);
    const switches = findAll(rendered, (node) => node.type === page.primitives.Switch);
    const active = switches.find((node) => node.props.label === label);
    assert.ok(active, `${tab}/${key} uses native Switch`);
    assert.equal(active.props.checked, checked);
    assert.equal(active.props.disabled, false);
    assert.equal(typeof active.props.onChange, 'function');
    const expectedLabels = page.module.helpers.FIELDS
      .filter((candidate) => candidate.kind === 'boolean' && candidate.tab === tab && candidate.hidden !== true)
      .map((candidate) => dictValue(en, candidate.labelKey))
      .sort();
    assert.deepEqual(switches.map((node) => node.props.label).sort(), expectedLabels);
    seen.add(label);
    assert.equal(
      findAll(rendered, (node) => node.type === 'input' && node.props.type === 'checkbox').length,
      0,
      `${key} has no raw boolean checkbox`,
    );
  }
  assert.equal(seen.size, 4, 'only the four boolean fields are switches');

  const readOnly = pageWithTab('channel', { writable: false });
  const switches = findAll(readOnly.rendered, (node) => node.type === readOnly.page.primitives.Switch);
  assert.ok(switches.length > 0);
  assert.ok(switches.every((node) => node.props.disabled === true));
  const save = findAll(readOnly.rendered, (node) => node.type === readOnly.page.primitives.Button)[0];
  assert.ok(save);
  assert.equal(save.props.disabled, true);
});

test('the page uses native Button, Input and textareas and no raw controls', () => {
  const channel = setup({ locale: 'en' });
  const channelPage = renderPage(channel, { values: { enabled: true, authDir: '/tmp/auth' } });
  const buttons = findAll(channelPage, (node) => node.type === channel.primitives.Button);
  assert.equal(buttons.length, 1, 'save uses native Button');
  assert.equal(buttons[0]?.children?.[0], dictValue(channel.dictionaries.en, 'save'));
  assert.equal(findAll(channelPage, (node) => node.type === 'input').length, 0, 'single-line fields use native Input');
  assert.ok(findAll(channelPage, (node) => node.type === channel.primitives.Input).length > 0);
  assert.equal(findAll(channelPage, (node) => node.type === 'select').length, 0);
  assert.equal(findAll(channelPage, (node) => node.type === 'option').length, 0);
  assert.equal(findAll(channelPage, (node) => node.type === 'button').length, 0);

  const privateTab = pageWithTab('private', { values: { routesText: 'a=b' } });
  assert.ok(findAll(privateTab.rendered, (node) => node.type === 'textarea').length >= 1, 'routes keep a textarea');
  assert.ok(findAll(privateTab.rendered, (node) => node.type === privateTab.page.primitives.Input).length > 0);

  const messages = pageWithTab('messages', { values: { locale: 'en' } });
  assert.equal(
    findAll(messages.rendered, (node) => node.type === 'textarea').length,
    18,
    'the eighteen reply templates keep textareas',
  );

  for (const tab of ['channel', 'private', 'groups', 'messages', 'limits', 'options']) {
    const { rendered } = pageWithTab(tab, { values: {} });
    for (const tag of ['select', 'option', 'input', 'button']) {
      assert.equal(findAll(rendered, (node) => node.type === tag).length, 0, `${tab} has no raw ${tag}`);
    }
    assert.equal(
      findAll(rendered, (node) => node.type === 'input' && node.props.type === 'checkbox').length,
      0,
      `${tab} has no raw boolean checkbox`,
    );
  }
});

test('the searchable multi-select uses native Checkbox options, Input search and Button actions', () => {
  const client = loadClient({ states: [true, ''] });
  const dict = client.module.helpers.dictionaries.en;
  let selected: string[] | null = null;
  const tree = client.module.helpers.SearchableMultiSelect({
    label: dictValue(dict, 'modelsTitle'),
    values: ['openai/a'],
    options: [
      { value: 'openai/a', label: 'openai/a' },
      { value: 'legado/x', label: 'legado/x' },
    ],
    onChange: (next: unknown) => {
      selected = next as string[];
    },
    summary: (chosen: unknown) => `count:${Array.isArray(chosen) ? chosen.length : 0}`,
    placeholder: dictValue(dict, 'multiSelectPlaceholder'),
    searchLabel: dictValue(dict, 'searchOptions'),
    emptyMessage: dictValue(dict, 'noOptions'),
    clearLabel: dictValue(dict, 'clearSelection'),
    disabled: false,
  });
  const inputs = findAll(tree, (node) => node.type === client.primitives.Input);
  assert.equal(inputs.length, 1, 'the search field is native Input');
  assert.equal(inputs[0]?.props.placeholder, dictValue(dict, 'searchOptions'));
  assert.equal(inputs[0]?.props['aria-label'], dictValue(dict, 'searchOptions'));
  const checkboxes = findAll(tree, (node) => node.type === client.primitives.Checkbox);
  const first = checkboxes[0];
  const second = checkboxes[1];
  assert.ok(first);
  assert.ok(second);
  assert.deepEqual(checkboxes.map((node) => node.props.label), ['openai/a', 'legado/x']);
  assert.equal(first.props.checked, true);
  assert.equal(second.props.checked, false);
  const buttons = findAll(tree, (node) => node.type === client.primitives.Button);
  assert.equal(buttons.length, 2, 'trigger and clear use native Button');
  const trigger = buttons[0];
  const clear = buttons[1];
  assert.ok(trigger);
  assert.ok(clear);
  assert.equal(trigger.props['aria-label'], dictValue(dict, 'modelsTitle'));
  assert.equal(trigger.props['aria-expanded'], true);
  assert.ok(textOf(tree).includes('count:1'), 'the trigger shows the localized summary');
  assert.equal(clear.children?.[0], dictValue(dict, 'clearSelection'));
  assert.equal(clear.props.disabled, false);
  callbackProp(clear, 'onClick')();
  assert.deepEqual(selected, []);
  callbackProp(first, 'onChange')(false);
  assert.deepEqual(selected, []);
  callbackProp(second, 'onChange')(true);
  assert.deepEqual(selected, ['openai/a', 'legado/x']);
  assert.equal(
    findAll(tree, (node) => node.type === 'input' && node.props.type === 'checkbox').length,
    0,
    'options use native Checkbox, not raw checkboxes',
  );
});

test('search filters options ignoring case and diacritics', () => {
  const { module } = loadClient();
  const options = [
    { value: 'a', label: 'Árvore' },
    { value: 'b', label: 'Banana' },
    { value: 'c', label: 'Café' },
  ];
  assert.deepEqual(module.helpers.filterOptions(options, 'ar').map((option) => option.value), ['a']);
  assert.deepEqual(module.helpers.filterOptions(options, 'cafe').map((option) => option.value), ['c']);
  assert.deepEqual(module.helpers.filterOptions(options, '').map((option) => option.value), ['a', 'b', 'c']);
  assert.deepEqual(module.helpers.filterOptions(options, 'zzz'), []);
  assert.deepEqual(module.helpers.filterOptions(options, 'ÁRVORE').map((option) => option.value), ['a']);
});

test('the model block falls back to manual fields when the catalog fails', () => {
  const failed = loadClient({ states: [null, '503'] });
  const dict = failed.module.helpers.dictionaries.en;
  const t = makeT(dict);
  const tree = failed.module.helpers.ModelsBlock({
    draft: { allowedModelsText: 'x/y', defaultModel: 'a/b' },
    setDraft: () => {},
    setStatus: () => {},
    editable: true,
    tr: t,
    control: (field: unknown) => {
      assert.ok(field !== null && typeof field === 'object' && 'key' in field);
      return { type: 'fallback-control', props: { key: field.key } };
    },
  });
  const text = textOf(tree);
  assert.ok(text.includes(dictValue(dict, 'modelsUnavailable')));
  assert.ok(text.includes(dictValue(dict, 'modelsErrorDetail').replace('{detail}', '503')));
  assert.equal(text.includes('modelsErrorDetail'), false, 'the error detail prefix is localized');
  assert.deepEqual(
    findAll(tree, (node) => node.type === 'fallback-control').map((node) => node.props.key),
    ['defaultModel', 'allowedModelsText'],
  );
  assert.equal(findAll(tree, (node) => node.type === failed.module.helpers.SearchableMultiSelect).length, 0);
});
