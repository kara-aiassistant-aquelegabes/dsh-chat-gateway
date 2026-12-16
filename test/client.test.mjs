import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const PACKAGE_NAME = '@kara/dsh-chat-gateway';
const NS = 'kara-chat-gateway';
const PRIMITIVES_MODULE = '@deepseek-ai/dsh-client-ui-primitives/client';

/**
 * The client half runs in the browser through the module loader and React. This
 * test loads the same file with stubs, so the slot registration, the row key,
 * the summary render and the native control tree stay checkable without a
 * browser or a DSH process.
 */
function createPrimitives() {
  const primitives = {};
  for (const name of ['SegmentedTabs', 'Menu', 'Switch', 'Checkbox', 'Input', 'Button']) {
    const component = function primitive() {};
    Object.defineProperty(component, 'name', { value: name });
    primitives[name] = component;
  }
  return primitives;
}

function loadClient(options = {}) {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  let registration = null;
  const primitives = options.primitives || createPrimitives();
  const forcedStates = options.states || [];
  let stateIndex = 0;
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (initial) => {
      const index = stateIndex;
      stateIndex += 1;
      if (index in forcedStates) return [forcedStates[index], () => {}];
      return [typeof initial === 'function' ? initial() : initial, () => {}];
    },
    useEffect: () => {},
    useRef: (initial) => ({ current: initial ?? null }),
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useId: () => 'id',
  };
  const windowStub = {
    __ModuleLoader__: {
      load: (definition) => {
        registration = definition;
      },
    },
  };
  // eslint-disable-next-line no-new-func -- the bundle is an IIFE for the loader
  new Function('window', source)(windowStub);
  assert.ok(registration, 'the bundle must register itself with the loader');
  const module = registration.factory((name) => {
    if (name === 'react') return React;
    if (name === PRIMITIVES_MODULE) return primitives;
    throw new Error(`unexpected require: ${name}`);
  });
  return { registration, module, React, primitives, resetHooks: () => { stateIndex = 0; } };
}

function applyClient(module, options = {}) {
  const registered = [];
  const registeredDictionaries = [];
  const t = options.t || ((key) => key);
  const ctx = {
    locale: {
      bind: () => t,
      register: (ns, dicts) => {
        registeredDictionaries.push({ ns, dicts });
        return () => {};
      },
    },
    effect: (fn) => fn(() => {}),
    slots: {
      inject: (_name, fn) => fn(),
      register: (slotOptions, component) => {
        registered.push({ options: slotOptions, component });
        return () => {};
      },
    },
  };
  module.apply(ctx);
  return { registered, registeredDictionaries, ctx };
}

function makeT(dict) {
  return (key, params) => {
    let text = dict[key];
    if (text === undefined) text = key;
    if (params) {
      for (const [name, value] of Object.entries(params)) {
        text = text.split(`{${name}}`).join(String(value));
      }
    }
    return text;
  };
}

function setup(options = {}) {
  const client = loadClient(options);
  const dictionaries = client.module.helpers.dictionaries;
  const t = options.t || makeT(dictionaries[options.locale || 'en']);
  const applied = applyClient(client.module, { t });
  const component = applied.registered[0].component;
  return { ...client, ...applied, dictionaries, t, component };
}

function walk(node, visit) {
  if (node === null || node === undefined || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  visit(node);
  const children = [];
  if (Array.isArray(node.children)) children.push(...node.children);
  else if (node.children !== undefined) children.push(node.children);
  if (node.props && node.props.children !== undefined && !children.includes(node.props.children)) {
    children.push(node.props.children);
  }
  for (const child of children) walk(child, visit);
}

function findAll(root, predicate) {
  const found = [];
  walk(root, (node) => {
    if (predicate(node)) found.push(node);
  });
  return found;
}

function renderPage(result, options = {}) {
  const values = options.values || {};
  return result.component({
    view: 'page',
    t: result.t,
    form: {
      state: {
        value: values,
        writable: options.writable !== false,
        revision: options.revision || 1,
      },
      mutate: options.mutate || (() => Promise.resolve(true)),
    },
  });
}

function pageWithTab(result, tab, options = {}) {
  const states = [];
  states[2] = tab;
  const page = setup({ ...options, states });
  return { page, rendered: renderPage(page, options) };
}

test('the client half registers the row config slot under bundle#row', () => {
  const { registration, module } = loadClient();
  assert.equal(registration.id, PACKAGE_NAME);
  assert.deepEqual(module.inject, ['slots', 'locale']);

  const applied = applyClient(module);
  assert.equal(applied.registered.length, 1);
  assert.equal(applied.registered[0].options.name, 'plugins.row.config');
  assert.equal(applied.registered[0].options.key, '@kara/dsh-chat-gateway#kara-chat-gateway');
  assert.equal(applied.registered[0].options.locale, NS);
});

test('the page registers en, pt, es and zh dictionaries with matching keys', () => {
  const { module } = loadClient();
  const applied = applyClient(module);
  assert.equal(applied.registeredDictionaries.length, 1);
  const registered = applied.registeredDictionaries[0];
  assert.equal(registered.ns, NS);
  assert.deepEqual(Object.keys(registered.dicts).sort(), ['en', 'es', 'pt', 'zh']);
  assert.equal(registered.dicts['pt-BR'], undefined, 'pt-BR is mapped to the pt host locale');

  const { en, pt, es, zh } = registered.dicts;
  const enKeys = Object.keys(en).sort();
  for (const [locale, dict] of [['pt', pt], ['es', es], ['zh', zh]]) {
    assert.deepEqual(Object.keys(dict).sort(), enKeys, `${locale} keys`);
    for (const key of enKeys) {
      assert.equal(typeof dict[key], 'string', `${locale}.${key} is a string`);
      assert.ok(dict[key].trim().length > 0, `${locale}.${key} is not empty`);
    }
  }
  const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  for (const key of enKeys) {
    const expected = placeholders(en[key]);
    for (const [locale, dict] of [['pt', pt], ['es', es], ['zh', zh]]) {
      assert.deepEqual(placeholders(dict[key]), expected, `${locale}.${key} placeholders`);
    }
  }
});

test('the metadata locale files cover en, pt, es and zh and the package exports them', () => {
  for (const locale of ['en', 'pt', 'es', 'zh']) {
    const path = new URL(`../locale/${locale}.json`, import.meta.url);
    assert.ok(existsSync(path), `locale/${locale}.json exists`);
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    assert.equal(typeof parsed.meta.title, 'string', `${locale} title`);
    assert.ok(parsed.meta.title.trim().length > 0, `${locale} title is not empty`);
    assert.equal(typeof parsed.meta.description, 'string', `${locale} description`);
    assert.ok(parsed.meta.description.trim().length > 0, `${locale} description is not empty`);
  }
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.version, '0.6.0');
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json');
  assert.ok(pkg.files.includes('locale'));
});

test('the channel reply language tables keep en, pt-BR and es', () => {
  const { module } = loadClient();
  const { LOCALE_IDS, variables } = module.helpers;
  assert.deepEqual([...LOCALE_IDS], ['en', 'pt-BR', 'es']);
  assert.deepEqual(Object.keys(module.messageDefaults).sort(), ['en', 'es', 'pt-BR']);
  for (const entry of variables) {
    for (const locale of ['en', 'pt-BR', 'es']) {
      assert.ok(String(entry[locale] ?? '').length > 0, `${entry.name}/${locale}`);
    }
  }
});

test('the card summary reports state, route count and group', () => {
  const { module } = loadClient();
  const applied = applyClient(module);
  const component = applied.registered[0].component;
  const en = module.helpers.dictionaries.en;
  const props = {
    view: 'summary',
    t: makeT(en),
    form: {
      state: {
        value: {
          enabled: true,
          routesText: '5511999999999=alpha\n5511888888888=beta\n# comment',
          groupJid: '120363000000000000@g.us',
        },
        writable: true,
        revision: 3,
      },
    },
  };
  const rendered = component(props);
  const text = JSON.stringify(rendered);
  assert.ok(text.includes(`${en.summary}: ${en.summaryEnabled}, ${en.summaryRoutes.replace('{count}', '2')}, ${en.summaryLegacyGroup}`));
});

test('the card summary is localized in all four interface locales', () => {
  const { module } = loadClient();
  const applied = applyClient(module);
  const component = applied.registered[0].component;
  const values = {
    enabled: true,
    routesText: '5511999999999=alpha\n5511888888888=beta',
    groupJid: '120363000000000000@g.us',
  };
  for (const locale of ['en', 'pt', 'es', 'zh']) {
    const dict = module.helpers.dictionaries[locale];
    const rendered = component({
      view: 'summary',
      t: makeT(dict),
      form: { state: { value: values, writable: true, revision: 1 } },
    });
    const expected =
      `${dict.summary}: ${dict.summaryEnabled}, ${dict.summaryRoutes.replace('{count}', '2')}, ${dict.summaryLegacyGroup}`;
    assert.ok(JSON.stringify(rendered).includes(expected), `${locale} summary`);
  }
  const pt = module.helpers.dictionaries.pt;
  const disabled = component({
    view: 'summary',
    t: makeT(pt),
    form: { state: { value: { enabled: false, groupsText: 'a=b\nc=d' }, writable: true, revision: 1 } },
  });
  assert.ok(
    JSON.stringify(disabled).includes(
      `${pt.summaryDisabled}, ${pt.summaryRoutes.replace('{count}', '0')}, ${pt.summaryGroups.replace('{count}', '2')}`,
    ),
  );
});

test('the page refuses to render without a form and marks a read-only entry', () => {
  const { module } = loadClient();
  const applied = applyClient(module);
  const component = applied.registered[0].component;
  const unavailable = JSON.stringify(component({ view: 'page', t: (key) => key, form: undefined }));
  assert.match(unavailable, /unavailable/);
  const readOnly = JSON.stringify(
    component({ view: 'page', t: (key) => key, form: { state: { value: {}, writable: false, revision: 1 } } }),
  );
  assert.match(readOnly, /readOnly/);
  assert.match(readOnly, /disabled/);
});

test('the page uses native SegmentedTabs and one matching tabpanel', () => {
  const result = setup({ locale: 'en' });
  const rendered = renderPage(result, { values: { enabled: false } });
  const segmented = findAll(rendered, (node) => node.type === result.primitives.SegmentedTabs);
  assert.equal(segmented.length, 1, 'one native tab list');
  const { items, value, label, onChange } = segmented[0].props;
  assert.equal(value, 'channel');
  assert.equal(label, result.dictionaries.en.tabsLabel);
  assert.equal(typeof onChange, 'function');
  assert.deepEqual(items.map((item) => item.value), ['channel', 'private', 'groups', 'messages', 'limits']);
  assert.deepEqual(
    items.map((item) => item.label),
    ['tabChannel', 'tabPrivate', 'tabGroups', 'tabMessages', 'tabLimits'].map((key) => result.dictionaries.en[key]),
  );
  assert.equal(new Set(items.map((item) => item.id)).size, 5);
  assert.equal(new Set(items.map((item) => item.panelId)).size, 5);
  for (const item of items) {
    assert.match(item.id, /^chat-gateway-tab-/);
    assert.match(item.panelId, /^chat-gateway-panel-/);
  }
  const panels = findAll(rendered, (node) => node.props && node.props.role === 'tabpanel');
  assert.equal(panels.length, 1, 'exactly one tabpanel');
  assert.equal(panels[0].props.id, items[0].panelId);
  assert.equal(panels[0].props['aria-labelledby'], items[0].id);
  assert.equal(findAll(rendered, (node) => node.type === 'div' && node.props && node.props.role === 'tablist').length, 0);
  assert.equal(findAll(rendered, (node) => node.props && node.props.role === 'tab').length, 0);
  assert.equal(findAll(panels[0], (node) => node.type === result.module.helpers.ModelsBlock).length, 1);
});

test('every tab renders its panel with matching ids and tab-specific content inside it', () => {
  for (const tab of ['channel', 'private', 'groups', 'messages', 'limits']) {
    const { page, rendered } = pageWithTab(setup({ locale: 'en' }), tab, { values: { locale: 'en' } });
    const segmented = findAll(rendered, (node) => node.type === page.primitives.SegmentedTabs);
    const item = segmented[0].props.items.find((entry) => entry.value === tab);
    const panels = findAll(rendered, (node) => node.props && node.props.role === 'tabpanel');
    assert.equal(panels.length, 1, `${tab} has one panel`);
    assert.equal(panels[0].props.id, item.panelId, `${tab} panel id`);
    assert.equal(panels[0].props['aria-labelledby'], item.id, `${tab} aria-labelledby`);
    if (tab === 'channel') {
      assert.equal(findAll(panels[0], (node) => node.type === page.module.helpers.ModelsBlock).length, 1);
    }
    if (tab === 'messages') {
      assert.equal(findAll(panels[0], (node) => node.type === page.module.helpers.VariablesPanel).length, 1);
    }
    if (tab === 'limits') {
      const text = JSON.stringify(panels[0]);
      assert.ok(text.includes(page.dictionaries.en.limitsHint), 'limits hint inside the tabpanel');
    }
  }
});

test('the four select fields use searchable selects over native Menu', () => {
  const expected = [
    {
      tab: 'channel',
      key: 'locale',
      value: 'pt-BR',
      options: [
        ['en', 'localeEn'],
        ['pt-BR', 'localePt'],
        ['es', 'localeEs'],
      ],
    },
    {
      tab: 'private',
      key: 'bridgeReply',
      value: 'summary',
      options: [
        ['summary', 'bridgeReplySummary'],
        ['full', 'bridgeReplyFull'],
      ],
    },
    {
      tab: 'private',
      key: 'strangers',
      value: 'refuse',
      options: [
        ['refuse', 'refuse'],
        ['ignore', 'ignoreStranger'],
      ],
    },
    {
      tab: 'groups',
      key: 'foreignGroups',
      value: 'leave',
      options: [
        ['leave', 'leave'],
        ['ignore', 'ignore'],
      ],
    },
  ];
  for (const entry of expected) {
    const { page, rendered } = pageWithTab(setup({ locale: 'en' }), entry.tab, {
      values: { [entry.key]: entry.value },
    });
    const dict = page.dictionaries.en;
    const field = page.module.helpers.fields.find((candidate) => candidate.key === entry.key);
    const selects = findAll(rendered, (node) => node.type === page.module.helpers.SearchableSelect);
    const select = selects.find((node) => node.props.label === dict[field.label]);
    assert.ok(select, `${entry.key} uses SearchableSelect`);
    const props = select.props;
    assert.equal(props.value, entry.value);
    assert.deepEqual(
      props.options.map((option) => option.value),
      entry.options.map(([value]) => value),
    );
    assert.deepEqual(
      props.options.map((option) => option.label),
      entry.options.map(([, labelKey]) => dict[labelKey]),
    );
    assert.equal(props.placeholder, dict.selectPlaceholder);
    assert.equal(props.searchLabel, dict.searchOptions);
    assert.equal(props.emptyMessage, dict.noOptions);
    assert.equal(props.clearLabel, dict.clearSearch);
    assert.equal(props.disabled, false);
    assert.equal(typeof props.onChange, 'function');
    assert.equal(findAll(rendered, (node) => node.type === 'select').length, 0, `${entry.key} has no native select`);
  }

  const client = setup({ locale: 'en' });
  client.resetHooks();
  let selected = null;
  const tree = client.module.helpers.SearchableSelect({
    label: client.dictionaries.en.locale,
    value: 'full',
    options: [
      { value: 'summary', label: client.dictionaries.en.bridgeReplySummary },
      { value: 'full', label: client.dictionaries.en.bridgeReplyFull },
    ],
    onChange: (next) => {
      selected = next;
    },
    placeholder: client.dictionaries.en.selectPlaceholder,
    searchLabel: client.dictionaries.en.searchOptions,
    emptyMessage: client.dictionaries.en.noOptions,
    clearLabel: client.dictionaries.en.clearSearch,
    disabled: false,
  });
  const menus = findAll(tree, (node) => node.type === client.primitives.Menu);
  assert.equal(menus.length, 1, 'SearchableSelect uses native Menu');
  assert.equal(menus[0].props.search.label, client.dictionaries.en.searchOptions);
  assert.equal(menus[0].props.search.clearLabel, client.dictionaries.en.clearSearch);
  assert.equal(menus[0].props.search.emptyMessage, client.dictionaries.en.noOptions);
  assert.deepEqual(menus[0].props.items.map((item) => item.id), ['summary', 'full']);
  assert.equal(menus[0].props.selectedId, 'full');
  menus[0].props.onSelect('summary');
  assert.equal(selected, 'summary');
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
});

test('the four boolean fields use native Switch and no raw boolean checkbox', () => {
  const expected = [
    ['channel', 'enabled', true],
    ['channel', 'pairingReset', false],
    ['groups', 'mediaInGroups', false],
    ['limits', 'quietExceptMentions', true],
  ];
  const seen = new Set();
  for (const [tab, key, checked] of expected) {
    const { page, rendered } = pageWithTab(setup({ locale: 'en' }), tab, {
      values: { [key]: checked },
    });
    const field = page.module.helpers.fields.find((candidate) => candidate.key === key);
    const label = page.dictionaries.en[field.label];
    const switches = findAll(rendered, (node) => node.type === page.primitives.Switch);
    const sw = switches.find((node) => node.props.label === label);
    assert.ok(sw, `${tab}/${key} uses native Switch`);
    assert.equal(sw.props.checked, checked);
    assert.equal(sw.props.disabled, false);
    assert.equal(typeof sw.props.onChange, 'function');
    assert.deepEqual(
      switches.map((node) => node.props.label).sort(),
      page.module.helpers.fields
        .filter((candidate) => candidate.kind === 'boolean' && candidate.tab === tab && candidate.hidden !== true)
        .map((candidate) => page.dictionaries.en[candidate.label])
        .sort(),
    );
    for (const node of switches) seen.add(node.props.label);
    assert.equal(
      findAll(rendered, (node) => node.type === 'input' && node.props && node.props.type === 'checkbox').length,
      0,
      `${key} has no raw boolean checkbox`,
    );
  }
  assert.equal(seen.size, 4, 'only the four boolean fields are switches');

  const states = [];
  states[2] = 'channel';
  const readOnly = setup({ locale: 'en', states });
  const rendered = renderPage(readOnly, { writable: false });
  const sw = findAll(rendered, (node) => node.type === readOnly.primitives.Switch);
  assert.ok(sw.length > 0);
  assert.ok(sw.every((node) => node.props.disabled === true));
  const save = findAll(rendered, (node) => node.type === readOnly.primitives.Button);
  assert.equal(save[0].props.disabled, true);
});

test('the model allow list maps stored ids and preserves ones missing from the catalog', () => {
  const { module } = loadClient();
  const helpers = module.helpers;
  assert.deepEqual(helpers.parseAllowedModels('openai/a\n\n legado/x \nopenai/a\n'), ['openai/a', 'legado/x']);
  assert.deepEqual(
    helpers.catalogModelIds([
      { provider: 'openai', models: ['a', 'b'] },
      { provider: 'anthropic', models: ['c'] },
      { provider: 'empty', models: [] },
    ]),
    ['openai/a', 'openai/b', 'anthropic/c'],
  );
  assert.deepEqual(
    helpers.modelOptions(['openai/a', 'anthropic/c'], ['openai/a', 'legado/x']).map((option) => option.value),
    ['openai/a', 'anthropic/c', 'legado/x'],
  );

  const client = loadClient({
    states: [
      [
        { provider: 'openai', models: ['a', 'b'] },
        { provider: 'anthropic', models: ['c'] },
      ],
      '',
    ],
  });
  const dict = client.module.helpers.dictionaries.en;
  const t = makeT(dict);
  const draft = { allowedModelsText: 'openai/a\nlegado/x', defaultModel: 'legado/default' };
  let updatedDraft = null;
  const statuses = [];
  const tree = client.module.helpers.ModelsBlock({
    draft,
    setDraft: (updater) => {
      updatedDraft = updater(draft);
    },
    setStatus: (status) => {
      statuses.push(status);
    },
    editable: true,
    tr: t,
    control: (field) => ({ type: 'fallback-control', props: { key: field.key } }),
  });

  const multiSelects = findAll(tree, (node) => node.type === client.module.helpers.SearchableMultiSelect);
  assert.equal(multiSelects.length, 1, 'the allow list uses SearchableMultiSelect');
  const multi = multiSelects[0].props;
  assert.equal(multi.label, dict.modelsTitle);
  assert.deepEqual(multi.values, ['openai/a', 'legado/x']);
  assert.deepEqual(
    multi.options.map((option) => option.value),
    ['openai/a', 'openai/b', 'anthropic/c', 'legado/x'],
  );
  assert.equal(multi.placeholder, dict.multiSelectPlaceholder);
  assert.equal(multi.searchLabel, dict.searchOptions);
  assert.equal(multi.emptyMessage, dict.noOptions);
  assert.equal(multi.clearLabel, dict.clearSelection);
  assert.equal(multi.summary([{ label: 'a' }, { label: 'b' }]), dict.modelsSelected.replace('{count}', '2'));
  assert.equal(multi.disabled, false);
  multi.onChange(['anthropic/c', 'legado/x']);
  assert.equal(updatedDraft.allowedModelsText, 'anthropic/c\nlegado/x');
  assert.equal(statuses.at(-1), 'idle');

  const selects = findAll(tree, (node) => node.type === client.module.helpers.SearchableSelect);
  assert.equal(selects.length, 1, 'the default model uses SearchableSelect when the catalog loads');
  const defaultSelect = selects[0].props;
  assert.equal(defaultSelect.label, dict.defaultModel);
  assert.equal(defaultSelect.value, 'legado/default');
  assert.deepEqual(
    defaultSelect.options.map((option) => option.value),
    ['', 'openai/a', 'openai/b', 'anthropic/c', 'legado/default'],
  );
  assert.equal(defaultSelect.options[0].label, dict.defaultModelNone);
  defaultSelect.onChange('openai/b');
  assert.equal(updatedDraft.defaultModel, 'openai/b');
});

test('the model multi-select uses native Checkbox options and Input search', () => {
  const client = loadClient({ states: [true, ''] });
  const dict = client.module.helpers.dictionaries.en;
  const tree = client.module.helpers.SearchableMultiSelect({
    label: dict.modelsTitle,
    values: ['openai/a'],
    options: [
      { value: 'openai/a', label: 'openai/a' },
      { value: 'legado/x', label: 'legado/x' },
    ],
    onChange: () => {},
    summary: (selected) => `count:${selected.length}`,
    placeholder: dict.multiSelectPlaceholder,
    searchLabel: dict.searchOptions,
    emptyMessage: dict.noOptions,
    clearLabel: dict.clearSelection,
    disabled: false,
  });
  const inputs = findAll(tree, (node) => node.type === client.primitives.Input);
  assert.equal(inputs.length, 1, 'the search field is native Input');
  assert.equal(inputs[0].props.placeholder, dict.searchOptions);
  assert.equal(inputs[0].props['aria-label'], dict.searchOptions);
  const checkboxes = findAll(tree, (node) => node.type === client.primitives.Checkbox);
  assert.deepEqual(
    checkboxes.map((node) => node.props.label),
    ['openai/a', 'legado/x'],
  );
  assert.equal(checkboxes[0].props.checked, true);
  assert.equal(checkboxes[1].props.checked, false);
  assert.equal(JSON.stringify(tree).includes('count:1'), true, 'the trigger shows the localized summary');
  assert.equal(
    findAll(tree, (node) => node.type === 'input' && node.props && node.props.type === 'checkbox').length,
    0,
    'options use native Checkbox, not raw checkboxes',
  );
});

test('the model block falls back to the manual fields when the catalog fails or is empty', () => {
  const fallbackControl = (field) => ({ type: 'fallback-control', props: { key: field.key } });
  const failed = loadClient({ states: [null, '503'] });
  const dict = failed.module.helpers.dictionaries.en;
  const t = makeT(dict);
  const failedTree = failed.module.helpers.ModelsBlock({
    draft: { allowedModelsText: 'x/y', defaultModel: 'a/b' },
    setDraft: () => {},
    setStatus: () => {},
    editable: true,
    tr: t,
    control: fallbackControl,
  });
  const failedText = JSON.stringify(failedTree);
  assert.ok(failedText.includes(dict.modelsUnavailable));
  assert.ok(failedText.includes(dict.modelsErrorDetail.replace('{detail}', '503')));
  assert.equal(failedText.includes('modelsErrorDetail'), false, 'the error detail prefix is localized');
  assert.deepEqual(
    findAll(failedTree, (node) => node.type === 'fallback-control').map((node) => node.props.key),
    ['defaultModel', 'allowedModelsText'],
  );
  assert.equal(findAll(failedTree, (node) => node.type === failed.module.helpers.SearchableMultiSelect).length, 0);

  const empty = loadClient({ states: [[{ provider: 'openai', models: [] }], ''] });
  const emptyTree = empty.module.helpers.ModelsBlock({
    draft: { allowedModelsText: '', defaultModel: '' },
    setDraft: () => {},
    setStatus: () => {},
    editable: true,
    tr: t,
    control: fallbackControl,
  });
  assert.ok(JSON.stringify(emptyTree).includes(dict.modelsUnavailable));
  assert.equal(findAll(emptyTree, (node) => node.type === empty.module.helpers.SearchableMultiSelect).length, 0);
});

test('the page uses native Button, Input and textareas and no raw select or boolean checkbox', () => {
  const channel = setup({ locale: 'en' });
  const channelPage = renderPage(channel, { values: { enabled: true, authDir: '/tmp/auth' } });
  const buttons = findAll(channelPage, (node) => node.type === channel.primitives.Button);
  assert.equal(buttons.length, 1, 'save uses native Button');
  assert.equal(buttons[0].children[0], channel.dictionaries.en.save);
  assert.equal(findAll(channelPage, (node) => node.type === 'input').length, 0, 'single-line fields use native Input');
  assert.ok(findAll(channelPage, (node) => node.type === channel.primitives.Input).length > 0);
  assert.equal(findAll(channelPage, (node) => node.type === 'select').length, 0);
  assert.equal(findAll(channelPage, (node) => node.type === 'option').length, 0);

  const privatePage = pageWithTab(setup({ locale: 'en' }), 'private', { values: { routesText: 'a=b' } });
  assert.ok(findAll(privatePage.rendered, (node) => node.type === 'textarea').length >= 1, 'routes keep a textarea');
  assert.ok(findAll(privatePage.rendered, (node) => node.type === privatePage.page.primitives.Input).length > 0);

  const messagesPage = pageWithTab(setup({ locale: 'en' }), 'messages', { values: { locale: 'en' } });
  assert.equal(
    findAll(messagesPage.rendered, (node) => node.type === 'textarea').length,
    18,
    'the eighteen reply templates keep textareas',
  );

  for (const tab of ['channel', 'private', 'groups', 'messages', 'limits']) {
    const { rendered } = pageWithTab(setup({ locale: 'en' }), tab, { values: {} });
    assert.equal(findAll(rendered, (node) => node.type === 'select').length, 0, `${tab} has no raw select`);
    assert.equal(
      findAll(rendered, (node) => node.type === 'input' && node.props && node.props.type === 'checkbox').length,
      0,
      `${tab} has no raw boolean checkbox`,
    );
  }
});

test('the page carries the same reply defaults as the host', async () => {
  const { module } = loadClient();
  const { MESSAGES_BY_LOCALE, MESSAGE_KEYS } = await import('../src/message-defaults.js');
  for (const locale of ['en', 'pt-BR', 'es']) {
    for (const key of MESSAGE_KEYS) {
      assert.equal(module.messageDefaults[locale][key], MESSAGES_BY_LOCALE[locale][key], `${locale}/${key}`);
    }
  }
});

test('a default reply follows the language and a custom one does not', () => {
  const { module } = loadClient();
  const { isDefaultText, defaultText } = module.helpers;
  assert.equal(isDefaultText('refusal', ''), true);
  assert.equal(isDefaultText('refusal', 'Número não autorizado neste canal.'), true, 'the Portuguese default is still a default');
  assert.equal(isDefaultText('refusal', 'Fale com o atendente.'), false);
  assert.equal(defaultText('refusal', 'en'), 'This number is not authorized on this channel.');
  assert.equal(defaultText('refusal', 'es'), 'Número no autorizado en este canal.');
  assert.equal(defaultText('refusal', 'xx'), 'Número não autorizado neste canal.', 'an unknown locale falls back to Portuguese');
});

test('the page labels follow the DSH interface language, not the plugin locale', () => {
  const { module } = loadClient();
  const applied = applyClient(module, { t: (key) => `DICT:${key}` });
  const component = applied.registered[0].component;
  // The configuration asks for Spanish while the interface is whatever the DSH
  // translator says: the labels must come from the translator.
  const rendered = component({
    view: 'page',
    t: (key) => `DICT:${key}`,
    form: { state: { value: { locale: 'es' }, writable: true, revision: 1 } },
  });
  const text = JSON.stringify(rendered);
  assert.match(text, /DICT:tabChannel/, 'tab labels come from the DSH dictionary');
  assert.match(text, /DICT:tabsLabel/, 'the tab list label comes from the DSH dictionary');
  assert.match(text, /DICT:enabled/, 'field labels come from the DSH dictionary');
  assert.match(text, /DICT:locale/, 'the language field itself is translated by the DSH dictionary');
});

test('every reply field declares the variables it accepts', () => {
  const { module } = loadClient();
  const fields = module.helpers.fields.filter((field) => field.message);
  assert.equal(fields.length, 18, 'all eighteen canned replies are editable');
  for (const field of fields) {
    assert.ok(field.vars && field.vars.includes('%'), `${field.key} must list its variables`);
  }
  const ping = fields.find((field) => field.key === 'messagePing');
  for (const name of ['%connected_status%', '%owned_number%', '%preset%']) {
    assert.ok(ping.vars.includes(name), name);
  }
});

test('the variables section documents every placeholder in three languages', () => {
  const { module } = loadClient();
  const variables = module.helpers.variables;
  assert.equal(variables.length, 15);
  const names = variables.map((entry) => entry.name);
  for (const name of ['connected_status', 'owned_number', 'preset', 'session', 'chat', 'command', 'path', 'error', 'reason', 'model', 'active', 'models', 'current', 'sessions', 'summary']) {
    assert.ok(names.includes(name), name);
  }
  for (const entry of variables) {
    for (const locale of ['en', 'pt-BR', 'es']) {
      assert.ok(String(entry[locale] ?? '').length > 0, `${entry.name}/${locale}`);
    }
  }
});
