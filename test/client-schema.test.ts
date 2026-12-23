/**
 * Form metadata checks: FIELDS, TABS and SECTIONS shape, parity with the Host
 * Config schema from dist/config.js and source hygiene of src/client.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Config } from '../dist/config.js';
import { PRIMITIVES_MODULE, UI_LOCALES, dictValue, loadClient } from './client-harness.ts';

/** Minimal schemastery node view used to read bounds, defaults and constants. */
interface SchemaNodeView {
  type?: string;
  meta?: Record<string, unknown>;
  dict?: Record<string, SchemaNodeView>;
  list?: { type?: string; value?: unknown }[];
}

/** Raw element creation patterns forbidden in the client sources. */
const RAW_CONTROL_PATTERNS = [
  /(?:^|[^A-Za-z0-9_$])(?:h|create)\(\s*['"](?:button|input|select|option)['"]/u,
  /<(?:button|input|select|option)\b/u,
  /document\.createElement\(\s*['"](?:button|input|select|option)['"]/u,
];

/** Explicit any type patterns forbidden in the client test files. */
const ANY_PATTERNS = [/(?::\s*any\b)/u, /\bas\s+any\b/u, /<\s*any\s*>/u, /any\[\]/u];

/** Resolve one field path through the Config schema dicts. */
function resolveSchemaNode(schema: SchemaNodeView, path: readonly string[]): SchemaNodeView | undefined {
  let node: SchemaNodeView | undefined = schema;
  for (const segment of path) {
    const dict: Record<string, SchemaNodeView> | undefined = node?.dict;
    if (dict === undefined) return undefined;
    node = dict[segment];
  }
  return node;
}

/** Collect every volatile leaf path of the Config schema in dotted form. */
function collectVolatileLeaves(schema: SchemaNodeView): string[] {
  const leaves: string[] = [];
  /** Walk one schema node, recording volatile leaves as dotted paths. */
  function visit(node: SchemaNodeView, prefix: string[]): void {
    if (node.dict !== undefined) {
      for (const [key, child] of Object.entries(node.dict)) visit(child, [...prefix, key]);
      return;
    }
    if (node.meta?.volatile === true && prefix.length > 0) leaves.push(prefix.join('.'));
  }
  visit(schema, []);
  return leaves.sort();
}

/** List every TypeScript source file under a directory, recursively. */
function listTypeScriptFiles(dir: URL): URL[] {
  const files: URL[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) files.push(...listTypeScriptFiles(new URL(`${entry.name}/`, dir)));
    else if (entry.name.endsWith('.ts')) files.push(new URL(entry.name, dir));
  }
  return files;
}

test('the form metadata exports 47 fields, six tabs and three sections', () => {
  const helpers = loadClient().module.helpers;
  assert.equal(helpers.FIELDS.length, 47);
  assert.equal(helpers.fields, helpers.FIELDS, 'fields is an alias of FIELDS');
  assert.equal(helpers.TABS.length, 6);
  assert.equal(helpers.tabs, helpers.TABS, 'tabs is an alias of TABS');
  assert.equal(helpers.SECTIONS.length, 3);
  assert.deepEqual(helpers.TABS.map((tab) => tab.value), ['channel', 'private', 'groups', 'messages', 'limits', 'options']);
  assert.deepEqual(
    helpers.TABS.map((tab) => tab.labelKey),
    ['tabChannel', 'tabPrivate', 'tabGroups', 'tabMessages', 'tabLimits', 'tabOptions'],
  );
  assert.deepEqual(helpers.SECTIONS.map((section) => section.key), ['channel', 'groups', 'tools']);
  assert.deepEqual(helpers.SECTIONS.map((section) => section.labelKey), ['sectionChannel', 'sectionGroups', 'sectionTools']);
  assert.equal(new Set(helpers.TABS.map((tab) => tab.id)).size, 6);
  assert.equal(new Set(helpers.TABS.map((tab) => tab.panelId)).size, 6);
  for (const tab of helpers.TABS) {
    assert.match(tab.id, /^chat-gateway-tab-/);
    assert.match(tab.panelId, /^chat-gateway-panel-/);
  }
  const tabValues = new Set(helpers.TABS.map((tab) => tab.value));
  const sectionKeys = new Set(helpers.SECTIONS.map((section) => section.key));
  const fieldKeys = new Set<string>();
  const fieldPaths = new Set<string>();
  for (const field of helpers.FIELDS) {
    assert.ok(field.key.length > 0);
    assert.equal(fieldKeys.has(field.key), false, `field key ${field.key} is unique`);
    fieldKeys.add(field.key);
    assert.deepEqual(field.path, [field.key], `${field.key} path matches its key`);
    const dotted = field.path.join('.');
    assert.equal(fieldPaths.has(dotted), false, `path ${dotted} is unique`);
    fieldPaths.add(dotted);
    assert.ok(tabValues.has(field.tab), `${field.key} tab ${field.tab} exists`);
    if (field.section !== undefined) assert.ok(sectionKeys.has(field.section), `${field.key} section exists`);
  }
});

test('the bundle exports FIELDS, TABS, SECTIONS and the pure helpers', () => {
  const helpers = loadClient().module.helpers as unknown as Record<string, unknown>;
  for (const name of [
    'FIELDS', 'TABS', 'SECTIONS', 'dictionaries', 'variables', 'LOCALE_IDS', 'SearchableSelect',
    'SearchableMultiSelect', 'ModelsBlock', 'VariablesPanel', 'filterOptions', 'parseAllowedModels',
    'catalogModelIds', 'modelOptions', 'summaryOf', 'isDefaultText', 'defaultText', 'messageDefaults',
  ]) {
    assert.ok(name in helpers, `helpers.${name} exists`);
  }
  assert.ok(Array.isArray(helpers.FIELDS));
  assert.ok(Array.isArray(helpers.TABS));
  assert.ok(Array.isArray(helpers.SECTIONS));
});

test('every field carries the bounds and metadata the host schema requires', () => {
  const helpers = loadClient().module.helpers;
  const kinds = new Set(['boolean', 'select', 'number', 'text', 'model', 'area']);
  for (const field of helpers.FIELDS) {
    assert.ok(kinds.has(field.kind), `${field.key} kind ${field.kind}`);
    assert.ok(field.labelKey.length > 0, `${field.key} labelKey`);
    if (field.kind === 'boolean') {
      assert.equal(typeof field.defaultValue, 'boolean', `${field.key} boolean defaultValue`);
      continue;
    }
    if (field.kind === 'model') {
      assert.equal(field.min, undefined, `${field.key} model has no min`);
      assert.equal(field.max, undefined, `${field.key} model has no max`);
      assert.equal(field.step, undefined, `${field.key} model has no step`);
      continue;
    }
    for (const bound of ['min', 'max', 'step'] as const) {
      assert.equal(typeof field[bound], 'number', `${field.key} declares ${bound}`);
    }
    assert.ok((field.min ?? 0) <= (field.max ?? 0), `${field.key} min <= max`);
    assert.ok((field.step ?? 0) > 0, `${field.key} step > 0`);
    if (field.kind === 'select') {
      assert.ok(Array.isArray(field.options) && field.options.length > 0, `${field.key} options`);
      assert.equal(field.optionLabels?.length, field.options?.length, `${field.key} option label parity`);
    }
  }
});

test('every label, hint, tab and section key exists in all four dictionaries', () => {
  const helpers = loadClient().module.helpers;
  const keys = new Set<string>();
  for (const field of helpers.FIELDS) {
    keys.add(field.labelKey);
    if (field.hintKey !== undefined) keys.add(field.hintKey);
    for (const labelKey of field.optionLabels ?? []) keys.add(labelKey);
  }
  for (const tab of helpers.TABS) keys.add(tab.labelKey);
  for (const section of helpers.SECTIONS) keys.add(section.labelKey);
  for (const locale of UI_LOCALES) {
    const dict = helpers.dictionaries[locale];
    for (const key of keys) {
      assert.ok(dictValue(dict, key).trim().length > 0, `${locale}.${key}`);
    }
  }
});

test('the channel tab carries the session title zone and the model fields', () => {
  const helpers = loadClient().module.helpers;
  const byKey = new Map(helpers.FIELDS.map((field) => [field.key, field]));
  const zone = byKey.get('sessionTitleZone');
  assert.ok(zone);
  assert.deepEqual(zone.path, ['sessionTitleZone']);
  assert.equal(zone.kind, 'text');
  assert.equal(zone.tab, 'channel');
  assert.equal(zone.labelKey, 'sessionTitleZone');
  assert.equal(zone.hintKey, 'sessionTitleZoneHint');
  assert.equal(zone.min, 0);
  assert.equal(zone.max, 64);
  assert.equal(zone.step, 1);
  const model = byKey.get('defaultModel');
  assert.ok(model);
  assert.equal(model.kind, 'model');
  assert.equal(model.tab, 'channel');
  assert.equal(model.hidden, true);
  const allowed = byKey.get('allowedModelsText');
  assert.ok(allowed);
  assert.equal(allowed.kind, 'area');
  assert.equal(allowed.tab, 'channel');
  assert.equal(allowed.hidden, true);
});

test('the options tab holds the independent switches grouped by section', () => {
  const helpers = loadClient().module.helpers;
  const optionsFields = helpers.FIELDS.filter((field) => field.tab === 'options');
  assert.deepEqual(optionsFields.map((field) => field.key), ['enabled', 'mediaInGroups', 'sendInSubagents']);
  assert.deepEqual(optionsFields.map((field) => field.section), ['channel', 'groups', 'tools']);
  const enabled = optionsFields[0];
  const media = optionsFields[1];
  const sendInSubagents = optionsFields[2];
  assert.ok(enabled);
  assert.ok(media);
  assert.ok(sendInSubagents);
  assert.equal(enabled.kind, 'boolean');
  assert.equal(enabled.defaultValue, false);
  assert.equal(media.kind, 'boolean');
  assert.equal(media.defaultValue, true);
  assert.equal(sendInSubagents.kind, 'boolean');
  assert.equal(sendInSubagents.defaultValue, true);
  const byKey = new Map(helpers.FIELDS.map((field) => [field.key, field]));
  assert.equal(byKey.get('pairingReset')?.tab, 'channel');
  assert.equal(byKey.get('quietExceptMentions')?.tab, 'limits');
  assert.equal(byKey.get('quietFrom')?.tab, 'limits');
  assert.equal(byKey.get('quietTo')?.tab, 'limits');
  const usedSections = new Set(optionsFields.map((field) => field.section));
  assert.deepEqual([...usedSections].sort(), helpers.SECTIONS.map((section) => section.key).sort());
});

test('the form metadata matches the Host Config schema for every volatile field', () => {
  const helpers = loadClient().module.helpers;
  const schema = Config as unknown as SchemaNodeView;
  const volatile = collectVolatileLeaves(schema);
  const fieldPaths = helpers.FIELDS.map((field) => field.path.join('.')).sort();
  assert.deepEqual(volatile, fieldPaths, 'FIELDS covers exactly the volatile Config paths');
  for (const field of helpers.FIELDS) {
    const node = resolveSchemaNode(schema, field.path);
    assert.ok(node, `${field.key} exists in Config`);
    const meta = node.meta;
    assert.ok(meta !== undefined, `${field.key} has metadata`);
    assert.equal(meta.volatile, true, `${field.key} is volatile in Config`);
    assert.ok('default' in meta, `${field.key} has a Config default`);
    const dotted = field.path.join('.');
    if (field.kind === 'boolean') {
      assert.equal(node.type, 'boolean', `${dotted} schema type`);
      assert.equal(field.defaultValue, meta.default, `${field.key} defaultValue`);
      continue;
    }
    if (field.kind === 'model') {
      assert.equal(node.type, 'string', `${dotted} schema type`);
      assert.equal(typeof meta.default, 'string', `${field.key} default`);
      continue;
    }
    assert.equal(field.min, meta.min, `${field.key} min`);
    assert.equal(field.max, meta.max, `${field.key} max`);
    assert.equal(field.step, meta.step, `${field.key} step`);
    if (field.kind === 'number') {
      assert.equal(node.type, 'number', `${dotted} schema type`);
    } else if (field.kind === 'select') {
      assert.equal(node.type, 'union', `${dotted} schema type`);
      const constants = (node.list ?? []).map((entry) => entry.value);
      assert.deepEqual([...constants].sort(), [...(field.options ?? [])].sort(), `${field.key} options`);
      assert.ok(constants.includes(meta.default), `${field.key} default is one of its options`);
    } else {
      assert.equal(node.type, 'string', `${dotted} schema type`);
    }
  }
});

test('the client sources avoid raw controls and import the native primitives', () => {
  const sources = new Map<string, string>();
  for (const file of listTypeScriptFiles(new URL('../src/client/', import.meta.url))) {
    const path = fileURLToPath(file);
    sources.set(path.slice(path.indexOf('/src/client/') + '/src/client/'.length), readFileSync(file, 'utf8'));
  }
  for (const required of ['entry.ts', 'schema.ts', 'page.ts', 'models.ts', 'variables.ts', 'searchable-select.ts', 'searchable-multi-select.ts']) {
    assert.ok(sources.has(required), `${required} exists`);
  }
  for (const [name, source] of sources) {
    for (const pattern of RAW_CONTROL_PATTERNS) {
      assert.equal(pattern.test(source), false, `${name} must not create a raw control (${pattern})`);
    }
  }
  for (const name of ['page.ts', 'searchable-select.ts', 'searchable-multi-select.ts']) {
    assert.ok((sources.get(name) ?? '').includes(`from '${PRIMITIVES_MODULE}'`), `${name} imports the native primitives`);
  }
  const entry = sources.get('entry.ts') ?? '';
  for (const name of ['FIELDS', 'TABS', 'SECTIONS']) assert.ok(entry.includes(name), `entry.ts exposes ${name}`);
  const schema = sources.get('schema.ts') ?? '';
  for (const name of ['FIELDS', 'TABS', 'SECTIONS']) {
    assert.ok(schema.includes(`export const ${name}`), `schema.ts exports ${name}`);
  }
});

test('the client test files stay under 400 lines and contain no any type', () => {
  const testDir = new URL('./', import.meta.url);
  const testFiles = readdirSync(testDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^client.*\.ts$/.test(entry.name))
    .map((entry) => new URL(entry.name, testDir))
    .sort((left, right) => left.href.localeCompare(right.href));
  assert.ok(testFiles.length >= 6, 'the six client test files exist');
  for (const file of testFiles) {
    const source = readFileSync(file, 'utf8');
    const lines = source.split('\n');
    assert.ok(lines.length <= 400, `${file.pathname} has ${lines.length} lines, over the 400 ceiling`);
    for (const pattern of ANY_PATTERNS) {
      assert.equal(pattern.test(source), false, `${file.pathname} must not use any (${pattern})`);
    }
  }
});
