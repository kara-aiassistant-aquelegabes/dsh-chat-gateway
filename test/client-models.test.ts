/**
 * Model policy block: allow list parsing, catalog mapping, default model
 * options and the loading, failure and empty catalog fallbacks.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  callbackProp,
  dictValue,
  findAll,
  listProp,
  loadClient,
  makeT,
  textOf,
} from './client-harness.ts';

/** Fallback control stub that records the field key it renders. */
function fallbackControl(field: unknown): unknown {
  assert.ok(field !== null && typeof field === 'object' && 'key' in field);
  return { type: 'fallback-control', props: { key: field.key } };
}

test('the model allow list maps stored ids and preserves ones missing from the catalog', () => {
  const { module } = loadClient();
  const helpers = module.helpers;
  assert.deepEqual(helpers.parseAllowedModels('openai/a\n\n legado/x \nopenai/a\n'), ['openai/a', 'legado/x']);
  assert.deepEqual(helpers.parseAllowedModels(undefined), []);
  assert.deepEqual(
    helpers.catalogModelIds([
      { provider: 'openai', models: ['a', 'b'] },
      { provider: 'anthropic', models: ['c'] },
      { provider: 'empty', models: [] },
    ]),
    ['openai/a', 'openai/b', 'anthropic/c'],
  );
  assert.deepEqual(helpers.catalogModelIds(null), []);
  assert.deepEqual(helpers.catalogModelIds({ providers: [] }), []);
  assert.deepEqual(
    helpers.modelOptions(['openai/a', 'anthropic/c'], ['openai/a', 'legado/x']).map((option) => option.value),
    ['openai/a', 'anthropic/c', 'legado/x'],
  );
});

test('the model block keeps stored ids missing from the catalog and offers the default choices', () => {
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
  const observed: { draft: Record<string, unknown> | null } = { draft: null };
  const statuses: unknown[] = [];
  const tree = client.module.helpers.ModelsBlock({
    draft,
    setDraft: (updater: unknown) => {
      assert.equal(typeof updater, 'function');
      observed.draft = (updater as (current: Record<string, unknown>) => Record<string, unknown>)(draft);
    },
    setStatus: (status: unknown) => {
      statuses.push(status);
    },
    editable: true,
    tr: t,
    control: fallbackControl,
  });

  const multiSelects = findAll(tree, (node) => node.type === client.module.helpers.SearchableMultiSelect);
  assert.equal(multiSelects.length, 1, 'the allow list uses SearchableMultiSelect');
  const multi = multiSelects[0];
  assert.ok(multi);
  assert.equal(multi.props.label, dictValue(dict, 'modelsTitle'));
  assert.deepEqual(multi.props.values, ['openai/a', 'legado/x']);
  const multiOptions = listProp<{ value: string }>(multi, 'options');
  assert.deepEqual(
    multiOptions.map((option) => option.value),
    ['openai/a', 'openai/b', 'anthropic/c', 'legado/x'],
  );
  assert.equal(multi.props.placeholder, dictValue(dict, 'multiSelectPlaceholder'));
  assert.equal(multi.props.searchLabel, dictValue(dict, 'searchOptions'));
  assert.equal(multi.props.emptyMessage, dictValue(dict, 'noOptions'));
  assert.equal(multi.props.clearLabel, dictValue(dict, 'clearSelection'));
  assert.equal(multi.props.disabled, false);
  assert.equal(
    callbackProp(multi, 'summary')([{ label: 'a' }, { label: 'b' }]),
    dictValue(dict, 'modelsSelected').replace('{count}', '2'),
  );
  assert.ok(textOf(tree).includes(dictValue(dict, 'modelsSomeAllowed')));
  callbackProp(multi, 'onChange')(['anthropic/c', 'legado/x']);
  assert.equal(observed.draft?.allowedModelsText, 'anthropic/c\nlegado/x');
  assert.equal(statuses.at(-1), 'idle');

  const selects = findAll(tree, (node) => node.type === client.module.helpers.SearchableSelect);
  assert.equal(selects.length, 1, 'the default model uses SearchableSelect when the catalog loads');
  const defaultSelect = selects[0];
  assert.ok(defaultSelect);
  assert.equal(defaultSelect.props.label, dictValue(dict, 'defaultModel'));
  assert.equal(defaultSelect.props.value, 'legado/default');
  const defaultOptions = listProp<{ value: string; label: string }>(defaultSelect, 'options');
  assert.deepEqual(
    defaultOptions.map((option) => option.value),
    ['', 'openai/a', 'openai/b', 'anthropic/c', 'legado/default'],
  );
  assert.equal(defaultOptions[0]?.label, dictValue(dict, 'defaultModelNone'));
  callbackProp(defaultSelect, 'onChange')('openai/b');
  assert.equal(observed.draft?.defaultModel, 'openai/b');
  assert.equal(statuses.at(-1), 'idle');

  client.resetHooks();
  const emptyAllowed = client.module.helpers.ModelsBlock({
    draft: { allowedModelsText: '', defaultModel: '' },
    setDraft: () => {},
    setStatus: () => {},
    editable: true,
    tr: t,
    control: fallbackControl,
  });
  assert.ok(textOf(emptyAllowed).includes(dictValue(dict, 'modelsAllAllowed')));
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
    control: fallbackControl,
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
  assert.equal(findAll(tree, (node) => node.type === failed.module.helpers.SearchableSelect).length, 0);
});

test('the model block falls back to manual fields when the catalog is empty', () => {
  const empty = loadClient({ states: [[{ provider: 'openai', models: [] }], ''] });
  const dict = empty.module.helpers.dictionaries.en;
  const t = makeT(dict);
  const tree = empty.module.helpers.ModelsBlock({
    draft: { allowedModelsText: '', defaultModel: '' },
    setDraft: () => {},
    setStatus: () => {},
    editable: true,
    tr: t,
    control: fallbackControl,
  });
  assert.ok(textOf(tree).includes(dictValue(dict, 'modelsUnavailable')));
  assert.deepEqual(
    findAll(tree, (node) => node.type === 'fallback-control').map((node) => node.props.key),
    ['defaultModel', 'allowedModelsText'],
  );
  assert.equal(findAll(tree, (node) => node.type === empty.module.helpers.SearchableMultiSelect).length, 0);
});

test('the model block shows a loading note until the catalog arrives', () => {
  const pending = loadClient();
  const dict = pending.module.helpers.dictionaries.en;
  const t = makeT(dict);
  const tree = pending.module.helpers.ModelsBlock({
    draft: { allowedModelsText: '', defaultModel: '' },
    setDraft: () => {},
    setStatus: () => {},
    editable: true,
    tr: t,
    control: fallbackControl,
  });
  assert.ok(textOf(tree).includes(dictValue(dict, 'modelsLoading')));
  assert.equal(findAll(tree, (node) => node.type === pending.module.helpers.SearchableMultiSelect).length, 0);
  assert.equal(findAll(tree, (node) => node.type === pending.module.helpers.SearchableSelect).length, 0);
});
