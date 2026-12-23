/**
 * Starter client bundle test kept compatible with this plugin's local client
 * harness: the loader registration, inject list and settings slot all survive
 * the build.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyClient, loadClient } from './client-harness.ts';

test('bundle registration, inject list and slot registration', () => {
  const client = loadClient();
  assert.equal(client.registration.id, '@kara/dsh-chat-gateway');
  assert.deepEqual(client.module.inject, ['slots', 'locale']);
  const applied = applyClient(client.module);
  assert.equal(applied.registered.length, 1);
  const slot = applied.registered[0];
  assert.ok(slot, 'the settings slot must register');
  assert.equal(slot.options.name, 'plugins.row.config');
  assert.equal(slot.options.key, '@kara/dsh-chat-gateway#kara-chat-gateway');
});
