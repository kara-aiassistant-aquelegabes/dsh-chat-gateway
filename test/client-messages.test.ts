/**
 * Reply defaults, variable documentation and dictionary parity of the
 * settings page, checked against the shared source defaults and the built
 * Host Config when it exists.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { LOCALES, MESSAGE_KEYS, MESSAGES_BY_LOCALE } from '../src/shared/message-defaults.ts';
import type { MessageKey } from '../src/shared/message-defaults.ts';
import {
  CONTENT_LOCALES,
  UI_LOCALES,
  dictValue,
  findAll,
  loadClient,
  makeT,
  pageWithTab,
  textOf,
} from './client-harness.ts';

/** Minimal schemastery node view needed to read the reply defaults. */
interface SchemaNodeView {
  dict?: Record<string, SchemaNodeView>;
  meta?: Record<string, unknown>;
}

/** Narrow a dynamic config module import to its Config schema object. */
function configSchemaOf(loaded: unknown): SchemaNodeView {
  assert.ok(loaded !== null && typeof loaded === 'object' && 'Config' in loaded, 'dist/config.js exports Config');
  const config = loaded.Config;
  const isSchema = config !== null && (typeof config === 'object' || typeof config === 'function') && 'dict' in config;
  assert.ok(isSchema, 'Config is a schemastery object schema');
  return config as unknown as SchemaNodeView;
}

/** Resolve one field path through the Config schema dicts. */
function schemaNodeAt(schema: SchemaNodeView, path: readonly string[]): SchemaNodeView | undefined {
  let node: SchemaNodeView | undefined = schema;
  for (const segment of path) {
    const dict: Record<string, SchemaNodeView> | undefined = node?.dict;
    if (dict === undefined) return undefined;
    node = dict[segment];
  }
  return node;
}

/** Extract the {name} placeholders of a dictionary string in sorted order. */
function placeholdersOf(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').sort();
}

const configUrl = new URL('../dist/config.js', import.meta.url);
const configBuilt = existsSync(configUrl);

test('the page carries the same reply defaults as the shared host module', () => {
  const { module } = loadClient();
  assert.deepEqual(module.helpers.LOCALE_IDS, ['en', 'pt-BR', 'es']);
  assert.deepEqual(Object.keys(module.messageDefaults).sort(), ['en', 'es', 'pt-BR']);
  for (const locale of LOCALES) {
    for (const key of MESSAGE_KEYS) {
      assert.equal(module.messageDefaults[locale][key], MESSAGES_BY_LOCALE[locale][key], `${locale}/${key}`);
    }
  }
  assert.deepEqual(module.helpers.messageDefaults, MESSAGES_BY_LOCALE);
});

test(
  'the host Config defaults match the shared reply table',
  { skip: configBuilt ? false : 'dist/config.js is not built yet' },
  async () => {
    const loaded: unknown = await import(configUrl.href);
    const schema = configSchemaOf(loaded);
    const fields = loadClient().module.helpers.FIELDS.filter((field) => field.message !== undefined);
    assert.equal(fields.length, MESSAGE_KEYS.length, 'every canned reply has a Config field');
    for (const field of fields) {
      const node = schemaNodeAt(schema, field.path);
      assert.ok(node, `${field.key} exists in Config`);
      const meta = node.meta;
      assert.ok(meta !== undefined, `${field.key} has metadata`);
      const messageKey = field.message;
      assert.ok(messageKey !== undefined, `${field.key} names its reply key`);
      assert.equal(meta.default, MESSAGES_BY_LOCALE['pt-BR'][messageKey as MessageKey], `${field.key} default`);
    }
  },
);

test('a default reply follows the content language and a custom one does not', () => {
  const { module } = loadClient();
  const { isDefaultText, defaultText } = module.helpers;
  assert.equal(isDefaultText('refusal', ''), true);
  assert.equal(isDefaultText('refusal', 'Número não autorizado neste canal.'), true, 'the Portuguese default is a default');
  assert.equal(isDefaultText('refusal', 'This number is not authorized on this channel.'), true, 'the English default is a default');
  assert.equal(isDefaultText('refusal', 'Fale com o atendente.'), false);
  assert.equal(defaultText('refusal', 'en'), 'This number is not authorized on this channel.');
  assert.equal(defaultText('refusal', 'es'), 'Número no autorizado en este canal.');
  assert.equal(defaultText('refusal', 'pt-BR'), 'Número não autorizado neste canal.');
  assert.equal(defaultText('refusal', 'xx'), 'Número não autorizado neste canal.', 'an unknown locale falls back to Portuguese');
  const translated = pageWithTab('messages', { values: { locale: 'es' } });
  const areas = findAll(translated.rendered, (node) => node.type === 'textarea');
  const refusal = areas.find((node) => node.props.id === 'chat-gateway-messageRefusal');
  assert.ok(refusal);
  assert.equal(refusal.props.value, 'Número no autorizado en este canal.');
  const custom = pageWithTab('messages', { values: { locale: 'es', messageRefusal: 'Hable con soporte.' } });
  const customArea = findAll(custom.rendered, (node) => node.type === 'textarea').find(
    (node) => node.props.id === 'chat-gateway-messageRefusal',
  );
  assert.ok(customArea);
  assert.equal(customArea.props.value, 'Hable con soporte.');
});

test('every reply field declares the variables it accepts', () => {
  const { module } = loadClient();
  const fields = module.helpers.fields.filter((field) => field.message !== undefined);
  assert.equal(fields.length, 18, 'all eighteen canned replies are editable');
  const known = new Set(module.helpers.variables.map((entry) => entry.name));
  for (const field of fields) {
    const vars = field.vars ?? '';
    assert.ok(vars.includes('%'), `${field.key} must list its variables`);
    for (const match of vars.matchAll(/%(\w+)%/g)) {
      assert.ok(known.has(match[1] ?? ''), `${field.key} variable ${match[0]} is documented`);
    }
  }
  const ping = fields.find((field) => field.key === 'messagePing');
  assert.ok(ping);
  const pingVars = ping.vars ?? '';
  for (const name of ['%connected_status%', '%owned_number%', '%preset%']) {
    assert.ok(pingVars.includes(name), name);
  }
});

test('the variables panel documents every placeholder in the reply languages', () => {
  const client = loadClient();
  const { module } = client;
  const variables = module.helpers.variables;
  assert.equal(variables.length, 15);
  const names = variables.map((entry) => entry.name);
  const expected = [
    'connected_status',
    'owned_number',
    'preset',
    'session',
    'chat',
    'command',
    'path',
    'error',
    'reason',
    'model',
    'active',
    'models',
    'current',
    'sessions',
    'summary',
  ];
  for (const name of expected) assert.ok(names.includes(name), name);
  for (const entry of variables) {
    for (const locale of CONTENT_LOCALES) {
      assert.ok(entry[locale].length > 0, `${entry.name}/${locale}`);
    }
  }
  const dict = module.helpers.dictionaries.en;
  const t = makeT(dict);
  client.resetHooks();
  const panel = module.helpers.VariablesPanel({ tr: t, locale: 'es' });
  const text = textOf(panel);
  assert.ok(text.includes(dictValue(dict, 'varsTitle')));
  assert.ok(text.includes(dictValue(dict, 'varsHint')));
  for (const entry of variables) {
    assert.ok(text.includes(`%${entry.name}%`), `${entry.name} listed`);
    assert.ok(text.includes(entry.es), `${entry.name} documented in Spanish`);
  }
  const first = variables[0];
  assert.ok(first);
  client.resetHooks();
  const fallback = module.helpers.VariablesPanel({ tr: t, locale: 'xx' });
  assert.ok(textOf(fallback).includes(first['pt-BR']), 'an unknown locale falls back to Portuguese');
});

test('the dictionaries keep matching keys and placeholders across en, pt, es and zh', () => {
  const { module } = loadClient();
  const dictionaries = module.helpers.dictionaries;
  assert.deepEqual(Object.keys(dictionaries).sort(), ['en', 'es', 'pt', 'zh']);
  const en = dictionaries.en;
  const enKeys = Object.keys(en).sort();
  assert.equal(enKeys.length, 113, 'the four dictionaries carry 113 keys');
  for (const key of [
    'tabOptions',
    'sectionChannel',
    'sectionGroups',
    'sectionTools',
    'sessionTitleZone',
    'sessionTitleZoneHint',
    'sendInSubagents',
  ]) {
    assert.ok(enKeys.includes(key), `${key} exists`);
  }
  for (const locale of UI_LOCALES) {
    const dict = dictionaries[locale];
    assert.deepEqual(Object.keys(dict).sort(), enKeys, `${locale} keys`);
    for (const key of enKeys) {
      const value = dict[key];
      assert.equal(typeof value, 'string', `${locale}.${key} is a string`);
      assert.ok((value ?? '').trim().length > 0, `${locale}.${key} is not empty`);
      assert.deepEqual(placeholdersOf(value ?? ''), placeholdersOf(en[key] ?? ''), `${locale}.${key} placeholders`);
    }
  }
});

test('the metadata locale files cover en, pt, es and zh and the package exports them', () => {
  for (const locale of UI_LOCALES) {
    const path = new URL(`../locale/${locale}.json`, import.meta.url);
    assert.ok(existsSync(path), `locale/${locale}.json exists`);
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as { meta: { title: string; description: string } };
    assert.equal(typeof parsed.meta.title, 'string', `${locale} title`);
    assert.ok(parsed.meta.title.trim().length > 0, `${locale} title is not empty`);
    assert.equal(typeof parsed.meta.description, 'string', `${locale} description`);
    assert.ok(parsed.meta.description.trim().length > 0, `${locale} description is not empty`);
  }
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string;
    exports: Record<string, string>;
    files: string[];
  };
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/, 'the package carries a semver version');
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json');
  assert.ok(pkg.files.includes('locale/*.json'));
});
