import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseTunables, tunables } from '../dist/config-loader.js';

/** Minimal valid config.json object with one value overridden per section. */
function sample(overrides: Record<string, Record<string, unknown>> = {}): unknown {
  return {
    bridge: {
      duplicateWindowMs: 300000,
      deliveryCacheEntries: 500,
      contentWindowMs: 1500,
      outboundWindowMs: 2000,
      bridgeTtlMs: 3600000,
      sessionMenuSize: 8,
      sessionMenuTtlMs: 600000,
      sectionDelayMs: 350,
      groupHistoryChars: 500,
      ...overrides.bridge,
    },
    runtime: {
      sectionOrder: 450,
      sessionListLimit: 8,
      attachRetries: 4,
      attachRetryDelayMs: 500,
      conflictRetryDelayMs: 800,
      ...overrides.runtime,
    },
    host: { reconcileMs: 2000, ...overrides.host },
    state: {
      turnWindowMs: 3600000,
      sentLinkTtlMs: 2592000000,
      sentLinkLimit: 1000,
      ...overrides.state,
    },
    text: { chunkLimit: 3500, lineLimit: 80, ...overrides.text },
    whatsapp: { maxImageBytes: 8388608, reconnectMinMs: 3000, reconnectMaxMs: 60000, ...overrides.whatsapp },
  };
}

test('the shipped config.json matches the tunables the host loads', () => {
  const file = new URL('../config.json', import.meta.url);
  const raw = JSON.parse(readFileSync(file, 'utf8')) as unknown;
  assert.deepEqual(tunables, parseTunables(raw));
});

test('the loaded tunables and every section are frozen', () => {
  assert.equal(Object.isFrozen(tunables), true);
  for (const section of Object.values(tunables)) {
    assert.equal(Object.isFrozen(section), true);
  }
});

test('a missing section or non-integer value fails with the config path', () => {
  assert.throws(() => parseTunables({}), /config\.json: bridge must be an object/);
  assert.throws(() => parseTunables(sample({ bridge: { sessionMenuSize: 0 } })), /bridge\.sessionMenuSize/);
  assert.throws(() => parseTunables(sample({ runtime: { attachRetries: 1.5 } })), /runtime\.attachRetries/);
  assert.throws(() => parseTunables(sample({ text: { chunkLimit: '3500' } })), /text\.chunkLimit/);
  assert.throws(() => parseTunables(null), /config\.json: root must be an object/);
});
