/**
 * Fire-and-forget send path: registered targets, LID resolution, formatting,
 * failure outcomes and the guarantee that no session state is touched.
 */
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { readState, setLastDm, setPaused } from '../dist/state.js';
import { AUTH, GROUP, OWN, PARTNER, STRANGER, dm, harness } from './bridge-harness.ts';
import type { BridgeHarness } from './bridge-harness.ts';

/** State file paired with one harness. */
function stateFile(h: BridgeHarness): string {
  return join(dirname(h.authDir), 'state.json');
}

/** Run one send and return its result and the state snapshot around it. */
async function send(h: BridgeHarness, jid: string, text: string, sessionId = 'web-send-1') {
  const before = readState(stateFile(h));
  const result = await h.bridge.sendToRegistered({ jid, text, sessionId });
  return { result, before, after: readState(stateFile(h)) };
}

test('send delivers to a registered DM route by number and by full JID', async () => {
  const h = harness();
  try {
    const first = await send(h, AUTH, 'Notificacao **ok**');
    assert.equal(first.result.sent, true);
    assert.equal(first.result.jid, `${AUTH}@s.whatsapp.net`);
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0]?.jid, `${AUTH}@s.whatsapp.net`);
    assert.equal(h.sent[0]?.text, 'Notificacao *ok*');

    const second = await send(h, `${PARTNER}@s.whatsapp.net`, 'segunda');
    assert.equal(second.result.sent, true);
    assert.equal(h.sent.at(-1)?.jid, `${PARTNER}@s.whatsapp.net`);
  } finally {
    h.cleanup();
  }
});

test('send accepts an authorized group, including the legacy groupJid', async () => {
  const h = harness();
  try {
    const result = await send(h, `${GROUP}@g.us`, 'aviso do grupo');
    assert.equal(result.result.sent, true);
    assert.equal(result.result.jid, `${GROUP}@g.us`);
    assert.equal(h.sent.at(-1)?.jid, `${GROUP}@g.us`);
  } finally {
    h.cleanup();
  }
});

test('send accepts notifyRoute and resolves a route LID without rebuilding it', async () => {
  const lid = '123456789012345';
  const h = harness({
    routes: [
      { jid: `${lid}@lid`, preset: 'lid-preset' },
      { jid: AUTH, preset: 'alpha' },
    ],
    groupsText: '',
    groupJid: '',
    notifyRoute: PARTNER,
    defaultDmPreset: 'fallback',
  });
  try {
    // A bare LID number resolves to the configured @lid route.
    const bare = await send(h, lid, 'para o lid');
    assert.equal(bare.result.sent, true);
    assert.equal(bare.result.jid, `${lid}@lid`);
    assert.equal(h.sent.at(-1)?.jid, `${lid}@lid`);

    // notifyRoute outside routes needs a stored chat JID first.
    const beforeKnown = await send(h, PARTNER, 'sem jid ainda');
    assert.equal(beforeKnown.result.sent, false);
    assert.match(beforeKnown.result.error ?? '', /not written/);

    await h.bridge.handleInbound(dm(PARTNER, 'oi'));
    setLastDm(stateFile(h), PARTNER, `${PARTNER}@lid`);
    const known = await send(h, PARTNER, 'notify route resolvida');
    assert.equal(known.result.sent, true);
    assert.equal(known.result.jid, `${PARTNER}@lid`);
  } finally {
    h.cleanup();
  }
});

test('a DM route with a stored inbound chat JID sends to that JID', async () => {
  const h = harness();
  try {
    setLastDm(stateFile(h), AUTH, '123456789012345@lid');
    const { result } = await send(h, AUTH, 'mensagem lid');
    assert.equal(result.sent, true);
    assert.equal(result.jid, '123456789012345@lid');
    assert.equal(h.sent.at(-1)?.jid, '123456789012345@lid');
  } finally {
    h.cleanup();
  }
});

test('unregistered, invalid, group and defaultDmPreset-only targets are refused', async () => {
  const h = harness();
  try {
    const stranger = await send(h, STRANGER, 'nao pode');
    assert.equal(stranger.result.sent, false);
    assert.match(stranger.result.error ?? '', /not a registered/);
    const invalid = await send(h, 'not-a-jid', 'nao pode');
    assert.equal(invalid.result.sent, false);
    assert.match(invalid.result.error ?? '', /phone number or a full JID/);
    const group = await send(h, '120363000000009999@g.us', 'nao pode');
    assert.equal(group.result.sent, false);
    assert.match(group.result.error ?? '', /not a registered/);
    assert.equal(h.sent.length, 0);

    const open = harness({ defaultDmPreset: 'fallback', routes: [{ jid: AUTH, preset: 'alpha' }] });
    try {
      const refused = await send(open, STRANGER, 'nao pode');
      assert.equal(refused.result.sent, false);
      assert.match(refused.result.error ?? '', /not a registered/);
      assert.equal(open.sent.length, 0);
    } finally {
      open.cleanup();
    }
  } finally {
    h.cleanup();
  }
});

test('disabled, paused, disconnected and empty-text conditions return errors without sending', async () => {
  const disabled = harness({ enabled: false });
  try {
    const result = await send(disabled, AUTH, 'oi');
    assert.equal(result.result.sent, false);
    assert.match(result.result.error ?? '', /disabled/);
  } finally {
    disabled.cleanup();
  }
  const paused = harness();
  try {
    setPaused(stateFile(paused), true);
    const result = await send(paused, AUTH, 'oi');
    assert.equal(result.result.sent, false);
    assert.match(result.result.error ?? '', /paused/);
  } finally {
    paused.cleanup();
  }
  const down = harness();
  try {
    down.driver.status = () => ({ connected: false, ownUser: OWN, pairing: false, qr: null });
    const result = await send(down, AUTH, 'oi');
    assert.equal(result.result.sent, false);
    assert.match(result.result.error ?? '', /not connected/);
  } finally {
    down.cleanup();
  }
  const empty = harness();
  try {
    const result = await send(empty, AUTH, '   ');
    assert.equal(result.result.sent, false);
    assert.match(result.result.error ?? '', /text is required/);
    assert.equal(empty.sent.length, 0);
  } finally {
    empty.cleanup();
  }
});

test('multi-part sends map every accepted message id and do not suppress repeats', async () => {
  const h = harness();
  try {
    const first = await send(h, AUTH, 'parte um\n---\nparte dois');
    assert.equal(first.result.sent, true);
    assert.equal(h.sent.length, 2);
    assert.deepEqual(h.sent.map((entry) => entry.text), ['parte um', 'parte dois']);
    const map = first.after.sentMessages;
    for (const entry of h.sent) {
      assert.equal(map[entry.id]?.session, 'web-send-1');
      assert.equal(map[entry.id]?.jid, `${AUTH}@s.whatsapp.net`);
    }

    const repeat = await send(h, AUTH, 'parte um\n---\nparte dois');
    assert.equal(repeat.result.sent, true);
    assert.equal(h.sent.length, 4, 'identical sends are not suppressed');
  } finally {
    h.cleanup();
  }
});

test('send leaves session bindings and agent state untouched', async () => {
  const h = harness();
  try {
    const own = `chat:whatsapp:${AUTH}:${AUTH}`;
    await h.bridge.handleInbound(dm(AUTH, 'primeira'));
    assert.equal(h.followups.at(-1)?.sessionId, own);
    const createdBefore = h.created.length;
    const followupsBefore = h.followups.length;
    const before = readState(stateFile(h));
    const result = await h.bridge.sendToRegistered({ jid: AUTH, text: 'aviso', sessionId: 'web-other' });
    assert.equal(result.sent, true);
    const after = readState(stateFile(h));
    assert.deepEqual(after.sessions, before.sessions);
    assert.deepEqual(after.lastDm, before.lastDm);
    assert.deepEqual(after.lastAsker, before.lastAsker);
    assert.deepEqual(after.sessionMenu, before.sessionMenu);
    assert.equal(h.created.length, createdBefore, 'no agent is created');
    assert.equal(h.followups.length, followupsBefore, 'no turn is started');

    await h.bridge.handleInbound(dm(AUTH, 'proxima'));
    assert.equal(h.followups.at(-1)?.sessionId, own, 'the chat keeps its bound session');
  } finally {
    h.cleanup();
  }
});
