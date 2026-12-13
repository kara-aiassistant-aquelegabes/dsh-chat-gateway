import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

/**
 * The client half runs in the browser through the module loader and React. This
 * test loads the same file with stubs, so the slot registration, the row key and
 * the summary render stay checkable without a browser or a DSH process.
 */
function loadClient() {
  const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
  let registration = null;
  const React = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: () => {},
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
    throw new Error(`unexpected require: ${name}`);
  });
  return { registration, module, React };
}

test('the client half registers the row config slot under bundle#row', () => {
  const { registration, module } = loadClient();
  assert.equal(registration.id, '@kara/dsh-chat-gateway');
  assert.deepEqual(module.inject, ['slots', 'locale']);

  const registered = [];
  const ctx = {
    locale: {
      bind: () => (key) => key,
      register: () => () => {},
    },
    effect: (fn) => fn(() => {}),
    slots: {
      inject: (_name, fn) => fn(),
      register: (options, component) => {
        registered.push({ options, component });
        return () => {};
      },
    },
  };
  module.apply(ctx);
  assert.equal(registered.length, 1);
  assert.equal(registered[0].options.name, 'plugins.row.config');
  assert.equal(registered[0].options.key, '@kara/dsh-chat-gateway#kara-chat-gateway');
  assert.equal(registered[0].options.locale, 'kara-chat-gateway');
});

test('the card summary reports state, route count and group', () => {
  const { module } = loadClient();
  const registered = [];
  module.apply({
    locale: { bind: () => (key) => key, register: () => () => {} },
    effect: (fn) => fn(() => {}),
    slots: {
      inject: (_name, fn) => fn(),
      register: (options, component) => {
        registered.push({ options, component });
        return () => {};
      },
    },
  });
  const component = registered[0].component;
  const props = {
    view: 'summary',
    t: (key) => key,
    form: {
      state: {
        value: { enabled: true, routesText: '5511999999999=alpha\n5511888888888=beta\n# comment', groupJid: '120363000000000000@g.us' },
        writable: true,
        revision: 3,
      },
    },
  };
  const rendered = component(props);
  const text = JSON.stringify(rendered);
  assert.match(text, /enabled/);
  assert.match(text, /2 route/);
  assert.match(text, /group set/);
});

test('the page refuses to render without a form and marks a read-only entry', () => {
  const { module } = loadClient();
  const registered = [];
  module.apply({
    locale: { bind: () => (key) => key, register: () => () => {} },
    effect: (fn) => fn(() => {}),
    slots: {
      inject: (_name, fn) => fn(),
      register: (options, component) => {
        registered.push({ options, component });
        return () => {};
      },
    },
  });
  const component = registered[0].component;
  const unavailable = JSON.stringify(component({ view: 'page', t: (key) => key, form: undefined }));
  assert.match(unavailable, /unavailable/);
  const readOnly = JSON.stringify(component({ view: 'page', t: (key) => key, form: { state: { value: {}, writable: false, revision: 1 } } }));
  assert.match(readOnly, /readOnly/);
  assert.match(readOnly, /disabled/);
});

test('the page is split into tabs and opens on the channel one', () => {
  const { module } = loadClient();
  const registered = [];
  module.apply({
    locale: { bind: () => (key) => key, register: () => () => {} },
    effect: (fn) => fn(() => {}),
    slots: {
      inject: (_name, fn) => fn(),
      register: (options, component) => {
        registered.push({ options, component });
        return () => {};
      },
    },
  });
  const component = registered[0].component;
  const rendered = component({
    view: 'page',
    t: (key) => key,
    form: { state: { value: { enabled: false }, writable: true, revision: 1 } },
  });
  const text = JSON.stringify(rendered);
  for (const tab of ['tabChannel', 'tabPrivate', 'tabGroups', 'tabMessages', 'tabLimits']) {
    assert.match(text, new RegExp(tab), tab);
  }
  assert.match(text, /tablist/);
  // The channel tab is open, so its controls are rendered and the others are
  // not. The draft prop carries every key, so match the control ids instead.
  assert.match(text, /chat-gateway-pairingPhone/);
  assert.doesNotMatch(text, /chat-gateway-routesText/);
  assert.doesNotMatch(text, /chat-gateway-messagePing/);

  // Exactly one tab carries the selected marker. A border-based indicator used
  // to leak the marker onto every tab, so the rule is asserted, not assumed.
  const tabs = [];
  const walk = (node) => {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node.props?.role === 'tab') tabs.push(node.props);
    if (node.children) walk(node.children);
    if (node.props?.children) walk(node.props.children);
  };
  walk(rendered);
  assert.equal(tabs.length, 5, 'five tab buttons');
  assert.equal(tabs.filter((props) => props['aria-selected'] === true).length, 1);
  const selected = tabs.find((props) => props['aria-selected'] === true);
  const unselected = tabs.filter((props) => props['aria-selected'] !== true);
  assert.equal(selected.style.fontWeight, 600, 'the selected tab is emphasised');
  for (const props of unselected) {
    assert.equal(props.style.fontWeight, undefined, 'other tabs must not be emphasised');
    assert.equal(props.style.borderBottomColor, undefined, 'no per-tab underline colour');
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
  const registered = [];
  module.apply({
    locale: { bind: () => (key) => `DICT:${key}`, register: () => () => {} },
    effect: (fn) => fn(() => {}),
    slots: {
      inject: (_name, fn) => fn(),
      register: (options, component) => {
        registered.push({ options, component });
        return () => {};
      },
    },
  });
  const component = registered[0].component;
  // The configuration asks for Spanish while the interface is whatever the DSH
  // translator says: the labels must come from the translator.
  const rendered = component({
    view: 'page',
    t: (key) => `DICT:${key}`,
    form: { state: { value: { locale: 'es' }, writable: true, revision: 1 } },
  });
  const text = JSON.stringify(rendered);
  assert.match(text, /DICT:tabChannel/, 'tab labels come from the DSH dictionary');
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
