import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCALES,
  MESSAGES_BY_LOCALE,
  MESSAGE_KEYS,
  defaultMessage,
  effectiveMessage,
  isDefaultMessage,
  normalizeLocale,
} from '../dist/shared/message-defaults.js';

test('all three content locales carry every message key', () => {
  for (const locale of LOCALES) {
    assert.deepEqual(Object.keys(MESSAGES_BY_LOCALE[locale]).sort(), [...MESSAGE_KEYS].sort(), locale);
  }
});

test('locale normalization accepts tags and falls back to pt-BR', () => {
  assert.equal(normalizeLocale('en'), 'en');
  assert.equal(normalizeLocale('pt-br'), 'pt-BR');
  assert.equal(normalizeLocale('pt'), 'pt-BR');
  assert.equal(normalizeLocale('es-MX'), 'es');
  assert.equal(normalizeLocale('english'), 'en');
  assert.equal(normalizeLocale(''), 'pt-BR');
  assert.equal(normalizeLocale(undefined), 'pt-BR');
});

test('a default value follows the locale and a custom value is kept', () => {
  const shipped = defaultMessage('paused', 'en');
  assert.equal(isDefaultMessage('paused', shipped), true);
  assert.equal(effectiveMessage('paused', shipped, 'es'), MESSAGES_BY_LOCALE.es.paused);
  assert.equal(effectiveMessage('paused', '', 'en'), MESSAGES_BY_LOCALE.en.paused);
  assert.equal(isDefaultMessage('paused', 'custom text'), false);
  assert.equal(effectiveMessage('paused', 'custom text', 'es'), 'custom text');
});
