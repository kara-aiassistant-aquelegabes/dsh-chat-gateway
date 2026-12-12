import assert from 'node:assert/strict';
import test from 'node:test';
import { planTransition } from '../src/lifecycle.js';

const base = {
  enabled: true,
  authDir: '/root/.dsh/chat-gateway/whatsapp',
  pairingReset: false,
};

const state = (overrides = {}) => ({
  started: false,
  lastPairingReset: false,
  authInvalid: false,
  authDir: '/root/.dsh/chat-gateway/whatsapp',
  ...overrides,
});

test('disabled with no socket does nothing', () => {
  const plan = planTransition(state(), { ...base, enabled: false });
  assert.deepEqual([plan.stop, plan.reset, plan.start], [false, false, false]);
});

test('disabled with a running socket stops it', () => {
  const plan = planTransition(state({ started: true }), { ...base, enabled: false });
  assert.deepEqual([plan.stop, plan.reset, plan.start], [true, false, false]);
});

test('enabled with no socket starts it', () => {
  const plan = planTransition(state(), base);
  assert.deepEqual([plan.stop, plan.reset, plan.start], [false, false, true]);
});

test('enabled with a running socket is a no-op', () => {
  const plan = planTransition(state({ started: true }), base);
  assert.deepEqual([plan.stop, plan.reset, plan.start], [false, false, false]);
});

test('turning pairingReset on stops, resets and starts in one tick', () => {
  const plan = planTransition(state({ started: true }), { ...base, pairingReset: true });
  assert.deepEqual([plan.stop, plan.reset, plan.start], [true, true, true]);
  assert.equal(plan.lastPairingReset, true);
});

test('the reset edge fires once, not on every tick', () => {
  const plan = planTransition(state({ started: true, lastPairingReset: true }), { ...base, pairingReset: true });
  assert.deepEqual([plan.stop, plan.reset, plan.start], [false, false, false]);
});

test('a logged-out credential does not restart by itself', () => {
  const plan = planTransition(state({ authInvalid: true }), base);
  assert.deepEqual([plan.stop, plan.reset, plan.start], [false, false, false]);
});

test('a logged-out credential restarts after a reset is requested', () => {
  const plan = planTransition(state({ authInvalid: true }), { ...base, pairingReset: true });
  assert.deepEqual([plan.stop, plan.reset, plan.start], [false, true, true]);
});

test('changing the credential directory replaces the socket', () => {
  const plan = planTransition(state({ started: true }), { ...base, authDir: '/tmp/other' });
  assert.deepEqual([plan.stop, plan.reset, plan.start], [true, false, true]);
});

test('a disabled channel ignores a directory change', () => {
  const plan = planTransition(state({ started: false }), { ...base, enabled: false, authDir: '/tmp/other' });
  assert.deepEqual([plan.stop, plan.reset, plan.start], [false, false, false]);
});
