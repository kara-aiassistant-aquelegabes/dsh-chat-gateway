import assert from 'node:assert/strict';
import test from 'node:test';
import { TEMPLATE_VARIABLES, renderTemplate } from '../dist/messages.js';

test('renderTemplate fills placeholders from the variables', () => {
  const out = renderTemplate('Conectado: %connected_status%, Número: %owned_number%, Preset: %preset%', {
    connected_status: 'sim',
    owned_number: '*********9999',
    preset: 'couple-preset',
  });
  assert.equal(out, 'Conectado: sim, Número: *********9999, Preset: couple-preset');
});

test('an unknown placeholder stays literal so a typo is visible', () => {
  assert.equal(renderTemplate('valor: %nao_existe%', { preset: 'x' }), 'valor: %nao_existe%');
  assert.equal(renderTemplate('%preset%', {}), '%preset%');
});

test('a placeholder with a value of zero or false still renders', () => {
  assert.equal(renderTemplate('%count% %flag%', { count: 0, flag: false }), '0 false');
});

test('a template without placeholders is returned unchanged', () => {
  assert.equal(renderTemplate('texto simples'), 'texto simples');
  assert.equal(renderTemplate(undefined), '');
});

test('the documented variable list covers what the bridge fills', () => {
  for (const name of ['connected_status', 'owned_number', 'preset', 'session', 'chat', 'path', 'error', 'command', 'count']) {
    assert.ok(TEMPLATE_VARIABLES.includes(name), name);
  }
});
