/**
 * Page registration, summary, tab semantics and save flow of the browser
 * client, exercised against the built dist/client.js bundle with stubs.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NS,
  PACKAGE_NAME,
  UI_LOCALES,
  applyClient,
  callbackProp,
  dictValue,
  findAll,
  listProp,
  loadClient,
  makeT,
  pageWithTab,
  renderPage,
  renderSummary,
  setup,
  textOf,
} from './client-harness.ts';
import type { RenderedNode, TabDescriptor } from './client-harness.ts';

/** Find the single tabpanel of a rendered page, failing when missing. */
function tabpanelOf(rendered: unknown): RenderedNode {
  const panels = findAll(rendered, (node) => node.props.role === 'tabpanel');
  assert.equal(panels.length, 1, 'the page renders exactly one tabpanel');
  const panel = panels[0];
  assert.ok(panel);
  return panel;
}

test('the client half registers the row config slot under bundle#row', () => {
  const { registration, module } = loadClient();
  assert.equal(registration.id, PACKAGE_NAME);
  assert.deepEqual(module.inject, ['slots', 'locale']);
  const applied = applyClient(module);
  assert.equal(applied.registered.length, 1);
  const slot = applied.registered[0];
  assert.ok(slot);
  assert.equal(slot.options.name, 'plugins.row.config');
  assert.equal(slot.options.key, '@kara/dsh-chat-gateway#kara-chat-gateway');
  assert.equal(slot.options.locale, NS);
});

test('the page registers en, pt, es and zh dictionaries under the plugin namespace', () => {
  const { module } = loadClient();
  const applied = applyClient(module);
  assert.equal(applied.registeredDictionaries.length, 1);
  const registered = applied.registeredDictionaries[0];
  assert.ok(registered);
  assert.equal(registered.ns, NS);
  assert.deepEqual(Object.keys(registered.dicts).sort(), ['en', 'es', 'pt', 'zh']);
  assert.equal('pt-BR' in registered.dicts, false, 'pt-BR is mapped to the pt host locale');
  for (const locale of UI_LOCALES) {
    const dict = registered.dicts[locale];
    assert.ok(dict, `${locale} dictionary exists`);
    assert.ok(dictValue(dict, 'summary').trim().length > 0, `${locale} summary is not empty`);
  }
});

test('the card summary reports state, route count and group', () => {
  const result = setup({ locale: 'en' });
  const en = result.dictionaries.en;
  const rendered = renderSummary(result, {
    enabled: true,
    routesText: '5511999999999=alpha\n5511888888888=beta\n# comment',
    groupJid: '120363000000000000@g.us',
  });
  const expected = `${dictValue(en, 'summary')}: ${dictValue(en, 'summaryEnabled')}, ${dictValue(en, 'summaryRoutes').replace('{count}', '2')}, ${dictValue(en, 'summaryLegacyGroup')}`;
  assert.ok(textOf(rendered).includes(expected));
});

test('the card summary is localized in all four interface locales', () => {
  const result = setup({ locale: 'en' });
  const values = {
    enabled: true,
    routesText: '5511999999999=alpha\n5511888888888=beta',
    groupJid: '120363000000000000@g.us',
  };
  for (const locale of UI_LOCALES) {
    const dict = result.dictionaries[locale];
    const rendered = renderSummary(result, values, makeT(dict));
    const expected = `${dictValue(dict, 'summary')}: ${dictValue(dict, 'summaryEnabled')}, ${dictValue(dict, 'summaryRoutes').replace('{count}', '2')}, ${dictValue(dict, 'summaryLegacyGroup')}`;
    assert.ok(textOf(rendered).includes(expected), `${locale} summary`);
  }
  const pt = result.dictionaries.pt;
  const disabled = renderSummary(result, { enabled: false, groupsText: 'a=b\nc=d' }, makeT(pt));
  const expectedDisabled = `${dictValue(pt, 'summaryDisabled')}, ${dictValue(pt, 'summaryRoutes').replace('{count}', '0')}, ${dictValue(pt, 'summaryGroups').replace('{count}', '2')}`;
  assert.ok(textOf(disabled).includes(expectedDisabled));
});

test('the page refuses to render without a form and marks a read-only entry', () => {
  const result = setup({ locale: 'en' });
  result.resetHooks();
  const unavailable = result.component({ view: 'page', t: (key: string) => key, form: undefined });
  assert.match(textOf(unavailable), /unavailable/);
  result.resetHooks();
  const readOnly = result.component({
    view: 'page',
    t: (key: string) => key,
    form: { state: { value: {}, writable: false, revision: 1 } },
  });
  assert.match(textOf(readOnly), /readOnly/);
  assert.match(textOf(readOnly), /disabled/);
});

test('the page uses native SegmentedTabs with six tabs and one matching tabpanel', () => {
  const result = setup({ locale: 'en' });
  const en = result.dictionaries.en;
  const rendered = renderPage(result, { values: { enabled: false } });
  const segmented = findAll(rendered, (node) => node.type === result.primitives.SegmentedTabs);
  assert.equal(segmented.length, 1, 'one native tab list');
  const tabList = segmented[0];
  assert.ok(tabList);
  assert.equal(tabList.props.value, 'channel');
  assert.equal(tabList.props.label, dictValue(en, 'tabsLabel'));
  assert.equal(typeof tabList.props.onChange, 'function');
  const items = listProp<TabDescriptor & { label: string }>(tabList, 'items');
  assert.deepEqual(items.map((item) => item.value), ['channel', 'private', 'groups', 'messages', 'limits', 'options']);
  assert.deepEqual(
    items.map((item) => item.label),
    ['tabChannel', 'tabPrivate', 'tabGroups', 'tabMessages', 'tabLimits', 'tabOptions'].map((key) => dictValue(en, key)),
  );
  assert.equal(new Set(items.map((item) => item.id)).size, 6);
  assert.equal(new Set(items.map((item) => item.panelId)).size, 6);
  for (const item of items) {
    assert.match(item.id, /^chat-gateway-tab-/);
    assert.match(item.panelId, /^chat-gateway-panel-/);
  }
  const panel = tabpanelOf(rendered);
  const first = items[0];
  assert.ok(first);
  assert.equal(panel.props.id, first.panelId);
  assert.equal(panel.props['aria-labelledby'], first.id);
  assert.equal(findAll(rendered, (node) => node.type === 'div' && node.props.role === 'tablist').length, 0);
  assert.equal(findAll(rendered, (node) => node.props.role === 'tab').length, 0);
  assert.equal(findAll(panel, (node) => node.type === result.module.helpers.ModelsBlock).length, 1);
});

test('every tab renders its panel with matching ids and tab-specific content', () => {
  for (const tab of ['channel', 'private', 'groups', 'messages', 'limits', 'options']) {
    const { page, rendered } = pageWithTab(tab, { values: { locale: 'en' } });
    const en = page.dictionaries.en;
    const segmented = findAll(rendered, (node) => node.type === page.primitives.SegmentedTabs);
    const tabList = segmented[0];
    assert.ok(tabList, `${tab} has tab list`);
    const item = listProp<TabDescriptor>(tabList, 'items').find((entry) => entry.value === tab);
    assert.ok(item, `${tab} item exists`);
    const panel = tabpanelOf(rendered);
    assert.equal(panel.props.id, item.panelId, `${tab} panel id`);
    assert.equal(panel.props['aria-labelledby'], item.id, `${tab} aria-labelledby`);
    if (tab === 'channel') {
      assert.equal(findAll(panel, (node) => node.type === page.module.helpers.ModelsBlock).length, 1);
    }
    if (tab === 'private') {
      assert.equal(findAll(panel, (node) => node.type === 'textarea' && node.props.id === 'chat-gateway-routesText').length, 1);
    }
    if (tab === 'groups') {
      assert.equal(findAll(panel, (node) => node.type === 'textarea' && node.props.id === 'chat-gateway-groupsText').length, 1);
    }
    if (tab === 'messages') {
      assert.equal(findAll(panel, (node) => node.type === page.module.helpers.VariablesPanel).length, 1);
    }
    if (tab === 'limits') {
      assert.ok(textOf(panel).includes(dictValue(en, 'limitsHint')), 'limits hint inside the tabpanel');
    }
    if (tab === 'options') {
      const text = textOf(panel);
      assert.ok(text.includes(dictValue(en, 'sectionChannel')), 'channel section heading');
      assert.ok(text.includes(dictValue(en, 'sectionGroups')), 'groups section heading');
      assert.ok(text.includes(dictValue(en, 'sectionTools')), 'tools section heading');
    }
  }
});

test('the options tab groups the independent switches under localized sections', () => {
  const { page, rendered } = pageWithTab('options', {
    values: { enabled: true, mediaInGroups: false, sendInSubagents: false },
  });
  const en = page.dictionaries.en;
  const panel = tabpanelOf(rendered);
  const switches = findAll(panel, (node) => node.type === page.primitives.Switch);
  assert.deepEqual(
    switches.map((node) => node.props.label),
    [dictValue(en, 'enabled'), dictValue(en, 'media'), dictValue(en, 'sendInSubagents')],
  );
  assert.equal(switches[0]?.props.checked, true);
  assert.equal(switches[1]?.props.checked, false);
  assert.equal(switches[2]?.props.checked, false);
  const headings = findAll(panel, (node) => node.type === 'h3');
  assert.deepEqual(headings.map((node) => node.children?.[0]), [
    dictValue(en, 'sectionChannel'),
    dictValue(en, 'sectionGroups'),
    dictValue(en, 'sectionTools'),
  ]);
  assert.equal(findAll(panel, (node) => node.type === page.module.helpers.ModelsBlock).length, 0);
  for (const tab of ['channel', 'groups']) {
    const other = pageWithTab(tab, { values: { enabled: true, mediaInGroups: true, sendInSubagents: true } });
    const labels = findAll(other.rendered, (node) => node.type === other.page.primitives.Switch).map((node) => node.props.label);
    assert.equal(labels.includes(dictValue(en, 'enabled')), false, `${tab} hides enabled`);
    assert.equal(labels.includes(dictValue(en, 'media')), false, `${tab} hides media`);
    assert.equal(labels.includes(dictValue(en, 'sendInSubagents')), false, `${tab} hides sendInSubagents`);
  }
});

test('the channel tab renders the session title zone field and its hint', () => {
  const { page, rendered } = pageWithTab('channel', { values: { sessionTitleZone: 'America/Sao_Paulo' } });
  const en = page.dictionaries.en;
  const field = page.module.helpers.FIELDS.find((candidate) => candidate.key === 'sessionTitleZone');
  assert.ok(field);
  assert.equal(field.kind, 'text');
  assert.equal(field.tab, 'channel');
  assert.equal(field.labelKey, 'sessionTitleZone');
  assert.equal(field.hintKey, 'sessionTitleZoneHint');
  assert.equal(field.min, 0);
  assert.equal(field.max, 64);
  assert.equal(field.step, 1);
  const inputs = findAll(rendered, (node) => node.type === page.primitives.Input);
  const input = inputs.find((node) => node.props.id === 'chat-gateway-sessionTitleZone');
  assert.ok(input, 'sessionTitleZone uses native Input');
  assert.equal(input.props.value, 'America/Sao_Paulo');
  assert.equal(input.props.min, 0);
  assert.equal(input.props.max, 64);
  assert.equal(input.props.step, 1);
  assert.equal(input.props.disabled, false);
  const hint = findAll(rendered, (node) => node.type === 'span' && node.children?.[0] === dictValue(en, 'sessionTitleZoneHint'));
  assert.equal(hint.length, 1, 'the hint is localized and rendered');
});

test('the page labels follow the DSH interface language, not the plugin content locale', () => {
  /** Build the fake translator that prefixes every key. */
  const translate = (key: string): string => `DICT:${key}`;
  const result = setup({ locale: 'en', t: translate });
  const rendered = renderPage(result, { values: { locale: 'es' } });
  const text = textOf(rendered);
  assert.match(text, /DICT:tabChannel/, 'tab labels come from the DSH dictionary');
  assert.match(text, /DICT:tabsLabel/, 'the tab list label comes from the DSH dictionary');
  assert.match(text, /DICT:locale/, 'the language field itself is translated by the DSH dictionary');
  assert.match(text, /DICT:sessionTitleZone/, 'new channel labels come from the DSH dictionary');
  assert.equal(text.includes('Language of the default replies'), false, 'the content locale does not drive labels');
  const options = pageWithTab('options', { t: translate });
  const optionsText = textOf(options.rendered);
  assert.match(optionsText, /DICT:enabled/, 'options switches come from the DSH dictionary');
  assert.match(optionsText, /DICT:sectionChannel/, 'section headings come from the DSH dictionary');
});

test('the page starts from the snapshot draft and disables save until a field changes', () => {
  const result = setup({ locale: 'en' });
  const rendered = renderPage(result, {
    values: {
      enabled: true,
      authDir: '/tmp/auth',
      maxTurnsPerHour: 20,
      askTimeoutMinutes: 30,
      summaryMaxChars: 600,
      groupContextMessages: 15,
    },
  });
  const buttons = findAll(rendered, (node) => node.type === result.primitives.Button);
  assert.equal(buttons.length, 1, 'save uses native Button');
  const save = buttons[0];
  assert.ok(save);
  assert.equal(save.props.disabled, true);
  assert.equal(save.children?.[0], dictValue(result.dictionaries.en, 'save'));
  assert.equal(textOf(rendered).includes(dictValue(result.dictionaries.en, 'dirty')), false);
});

test('save writes only the changed fields as path operations and tracks the status', async () => {
  const draft = { enabled: true, authDir: '/tmp/new', maxTurnsPerHour: '50' };
  const mutateCalls: { ops: readonly unknown[]; revision: number | undefined }[] = [];
  /** Record the save call and resolve with the accepted flag. */
  const mutate = (ops: readonly unknown[], revision: number | undefined): Promise<boolean> => {
    mutateCalls.push({ ops, revision });
    return Promise.resolve(true);
  };
  const { page, rendered } = pageWithTab('channel', {
    states: [draft],
    values: { enabled: false, authDir: '/tmp/auth', maxTurnsPerHour: 20 },
    revision: 7,
    mutate,
  });
  const en = page.dictionaries.en;
  const save = findAll(rendered, (node) => node.type === page.primitives.Button)[0];
  assert.ok(save);
  assert.equal(save.props.disabled, false);
  assert.ok(textOf(rendered).includes(dictValue(en, 'dirty')));
  assert.equal(page.stateUpdates.length, 0, 'rendering alone writes no state');
  callbackProp(save, 'onClick')();
  assert.equal(mutateCalls.length, 1);
  const call = mutateCalls[0];
  assert.ok(call);
  assert.equal(call.revision, 7);
  assert.deepEqual(call.ops, [
    { op: 'set', path: ['enabled'], value: true },
    { op: 'set', path: ['authDir'], value: '/tmp/new' },
    { op: 'set', path: ['maxTurnsPerHour'], value: 50 },
  ]);
  await Promise.resolve();
  const statuses = page.stateUpdates.filter((update) => update.index === 1).map((update) => update.value);
  assert.deepEqual(statuses, ['saving', 'saved']);
});

test('a refused or failed save records the matching status', async () => {
  for (const kind of ['refused', 'failed'] as const) {
    /** Resolve or reject a save to drive the refused and failed statuses. */
    const mutate = (): Promise<boolean> =>
      kind === 'refused' ? Promise.resolve(false) : Promise.reject(new Error('save broke'));
    const { page, rendered } = pageWithTab('channel', {
      states: [{ authDir: '/tmp/other' }],
      values: { authDir: '/tmp/auth' },
      mutate,
    });
    const save = findAll(rendered, (node) => node.type === page.primitives.Button)[0];
    assert.ok(save);
    callbackProp(save, 'onClick')();
    await Promise.resolve();
    const statuses = page.stateUpdates.filter((update) => update.index === 1).map((update) => update.value);
    assert.deepEqual(statuses, ['saving', kind]);
  }
});

test('editing an Input updates the draft and clears the save status', () => {
  const { page, rendered } = pageWithTab('channel', {
    states: [{ authDir: '/tmp/old' }],
    values: { authDir: '/tmp/old' },
  });
  const inputs = findAll(rendered, (node) => node.type === page.primitives.Input);
  const input = inputs.find((node) => node.props.id === 'chat-gateway-authDir');
  assert.ok(input);
  callbackProp(input, 'onChange')({ target: { value: '/tmp/edited' } });
  const draftUpdate = page.stateUpdates.find((update) => update.index === 0);
  assert.ok(draftUpdate);
  const nextDraft = draftUpdate.value as Record<string, unknown>;
  assert.equal(nextDraft.authDir, '/tmp/edited');
  const statusUpdate = page.stateUpdates.find((update) => update.index === 1);
  assert.ok(statusUpdate);
  assert.equal(statusUpdate.value, 'idle');
});
