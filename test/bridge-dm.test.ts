/**
 * Direct-message behavior of the bridge: authorization, reply routing, pause
 * and resume, canned commands, deduplication and the refusal configuration.
 */
import assert from 'node:assert/strict';
import { join } from 'node:path';
import test from 'node:test';
import { readState, setPaused } from '../dist/state.js';
import { AUTH, STRANGER, dm, harness } from './bridge-harness.ts';

test('an authorized direct message creates a session with its preset and reaches the agent', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(AUTH, 'olá'));
    assert.equal(h.followups.length, 1);
    assert.equal(h.followups[0]!.sessionId, `chat:whatsapp:${AUTH}:${AUTH}`);
    assert.equal(h.created.length, 1);
    assert.equal(h.created[0]!.meta.agentPreset, 'alpha');
    assert.equal(h.created[0]!.meta.cwd, '/app/data');
    assert.deepEqual(h.mounts, ['alpha']);
    assert.ok(h.sections.some((section) => section.name === 'kara-chat-gateway'));
    assert.ok(h.registeredTools.includes('whatsapp_react'));
    const content = h.followups[0]!.message.content;
    assert.match(content[0]!.text, /olá/);
  } finally {
    h.cleanup();
  }
});

test('a stranger gets the refusal line and no session', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(STRANGER, 'oi'));
    assert.equal(h.created.length, 0);
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0]!.jid, `${STRANGER}@s.whatsapp.net`);
    assert.match(h.sent[0]!.text, /não autorizado/);
  } finally {
    h.cleanup();
  }
});

test('an assistant message is delivered to the chat the inbound message came from', async () => {
  const h = harness();
  try {
    assert.equal(h.listeners.length, 1);
    // The inbound records the JID the reply must use; without it the reply is
    // skipped instead of being sent to a rebuilt and undeliverable JID.
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    h.listeners[0]!(
      { header: { id: `chat:whatsapp:${AUTH}:${AUTH}` } },
      { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'resposta' }] } } },
    );
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0]!.jid, `${AUTH}@s.whatsapp.net`);
    assert.equal(h.sent[0]!.text, 'resposta');
  } finally {
    h.cleanup();
  }
});

test('a session with no inbound JID does not send a reply', async () => {
  const h = harness();
  try {
    h.listeners[0]!(
      { header: { id: `chat:whatsapp:${AUTH}:${AUTH}` } },
      { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'resposta' }] } } },
    );
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(h.sent.length, 0);
    assert.ok(h.logs.some((line) => /no inbound JID/.test(line)));
  } finally {
    h.cleanup();
  }
});

test('a non-gateway session never reaches WhatsApp', async () => {
  const h = harness();
  try {
    h.listeners[0]!(
      { header: { id: 'some-other-session' } },
      { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'x' }] } } },
    );
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(h.sent.length, 0);
  } finally {
    h.cleanup();
  }
});

test('/pause silences the channel and /resume reopens it', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(AUTH, '/pause'));
    assert.equal(readState(join(h.authDir, '..', 'state.json')).paused, true);
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    assert.equal(h.followups.length, 0);
    assert.ok(h.sent.some((entry) => /Canal pausado/.test(entry.text)));
    await h.bridge.handleInbound(dm(AUTH, '/resume'));
    assert.equal(readState(join(h.authDir, '..', 'state.json')).paused, false);
    await h.bridge.handleInbound(dm(AUTH, 'voltou'));
    assert.equal(h.followups.length, 1);
  } finally {
    h.cleanup();
  }
});

test('a paused state written before a message survives the process that wrote it', async () => {
  const h = harness();
  try {
    setPaused(join(h.authDir, '..', 'state.json'), true);
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    assert.equal(h.followups.length, 0);
  } finally {
    h.cleanup();
  }
});

test('the refusal line comes from the configuration', async () => {
  const h = harness({ messageRefusal: 'Quem e voce?' });
  try {
    await h.bridge.handleInbound(dm(STRANGER, 'oi'));
    assert.equal(h.created.length, 0);
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0]!.text, 'Quem e voce?');
  } finally {
    h.cleanup();
  }
});

test('strangers set to ignore keeps the chat silent', async () => {
  const h = harness({ strangers: 'ignore' });
  try {
    await h.bridge.handleInbound(dm(STRANGER, 'oi'));
    assert.equal(h.created.length, 0);
    assert.equal(h.sent.length, 0);
  } finally {
    h.cleanup();
  }
});

test('the ping template fills the variables and masks the number', async () => {
  const h = harness({ messagePing: 'st=%connected_status% n=%owned_number% p=%preset%' });
  try {
    await h.bridge.handleInbound(dm(AUTH, '/ping'));
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0]!.text, 'st=sim n=*********6666 p=alpha');
  } finally {
    h.cleanup();
  }
});

test('an unknown command renders its own template', async () => {
  const h = harness({ messageUnknownCommand: 'não conheço %command%, use /help' });
  try {
    await h.bridge.handleInbound(dm(AUTH, '/xpto agora'));
    assert.equal(h.sent[0]!.text, 'não conheço /xpto, use /help');
  } finally {
    h.cleanup();
  }
});

test('a duplicated delivery is answered once', async () => {
  const h = harness();
  try {
    const message = dm(AUTH, 'oi');
    await h.bridge.handleInbound(message);
    await h.bridge.handleInbound({ ...message });
    assert.equal(h.followups.length, 1, 'the second delivery must not start a turn');
    assert.ok(h.logs.some((line) => /duplicate delivery/.test(line)));
  } finally {
    h.cleanup();
  }
});

test('the same text under a different message id is also one turn', async () => {
  const h = harness();
  try {
    // WhatsApp can deliver one message twice, addressed once by the linked
    // identity and once by the phone number, which changes the id but not the text.
    await h.bridge.handleInbound(dm(AUTH, 'teste duplicado'));
    await h.bridge.handleInbound(dm(AUTH, 'teste duplicado'));
    assert.equal(h.followups.length, 1);
    assert.ok(h.logs.some((line) => /duplicate content/.test(line)));
  } finally {
    h.cleanup();
  }
});

test('the same reply text reaches the chat once', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const jid = `${AUTH}@s.whatsapp.net`;
    const event = {
      type: 'assistant/message',
      data: { message: { content: [{ type: 'text', text: 'mesma resposta' }] } },
    };
    // Two sessions can answer the same chat when one is owned by the host; both
    // events carry the same session here, which is the narrowest form of the race.
    h.listeners[0]!({ header: { id: `chat:whatsapp:${AUTH}:${AUTH}` } }, event);
    h.listeners[0]!({ header: { id: `chat:whatsapp:${AUTH}:${AUTH}` } }, event);
    await new Promise((resolve) => setImmediate(resolve));
    const delivered = h.sent.filter((entry) => entry.jid === jid && entry.text === 'mesma resposta');
    assert.equal(delivered.length, 1, 'the second identical answer must be suppressed');
    assert.ok(h.logs.some((line) => /outbound duplicate/.test(line)));
  } finally {
    h.cleanup();
  }
});
