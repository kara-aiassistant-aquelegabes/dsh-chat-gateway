/**
 * Quote routing: a reply quoting a whatsapp_send message returns to the session
 * that sent it, while an unquoted message keeps the chat's bound session.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { tunables } from '../dist/config-loader.js';
import { readState, recordSentMessages, sentSessionFor, setLastDm, setPaused } from '../dist/state.js';
import { AUTH, GROUP, OWN, PARTNER, STRANGER, dm, groupMessage, harness, hostAgent, tick } from './bridge-harness.ts';
import type { BridgeHarness } from './bridge-harness.ts';

/** State file paired with one harness. */
function stateFile(h: BridgeHarness): string {
  return join(dirname(h.authDir), 'state.json');
}

/** Readable text of one recorded followup message, used for assertions. */
function messageText(value: unknown): string {
  return JSON.stringify(value);
}

test('a quoted reply reaches the sending Web session outside the gateway workspace', async () => {
  const h = harness({}, { cwd: '/app/data/whatsapp' });
  try {
    const sender = 'web-quote-session-1';
    const host = hostAgent(sender, { cwd: '/app/data' });
    h.liveAgents.set(sender, host.agent);
    const sent = await h.bridge.sendToRegistered({ jid: AUTH, text: 'aviso citavel', sessionId: sender });
    assert.equal(sent.sent, true);
    const messageId = h.sent.at(-1)!.id;
    const before = readState(stateFile(h));

    await h.bridge.handleInbound({ ...dm(AUTH, 'resposta com citacao'), quotedId: messageId });

    assert.equal(host.followups.length, 1, 'the quoting session receives the reply');
    assert.match(messageText(host.followups[0]), /resposta com citacao/);
    assert.equal(h.created.length, 0, 'no chat session is created for the quoted turn');
    const after = readState(stateFile(h));
    assert.deepEqual(after.sessions, before.sessions, 'the persisted binding does not change');
    assert.deepEqual(after.lastAsker, before.lastAsker, 'the quote does not become a last asker');

    await h.bridge.handleInbound(dm(AUTH, 'mensagem sem citacao'));
    assert.equal(host.followups.length, 1, 'without a quote the sender session is not used');
    assert.equal(h.created.at(-1)?.sessionId, `chat:whatsapp:${AUTH}:${AUTH}`);
    assert.match(messageText(h.followups.at(-1)?.message), /mensagem sem citacao/);
  } finally {
    h.cleanup();
  }
});

test('a quoted reply overrides an existing binding only for that message', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const bound = 'session-bound-quote-1';
    h.storedSessions.push({ id: bound, createdAt: Date.now(), cwd: '/app/data' });
    const boundHost = hostAgent(bound, { cwd: '/app/data' });
    h.liveAgents.set(bound, boundHost.agent);
    await h.bridge.handleInbound(dm(AUTH, '/sessions'));
    await h.bridge.handleInbound(dm(AUTH, '/set-session 1'));
    assert.equal(readState(stateFile(h)).sessions[AUTH], bound);

    const sender = 'web-quote-session-2';
    const senderHost = hostAgent(sender, { cwd: '/app/data' });
    h.liveAgents.set(sender, senderHost.agent);
    await h.bridge.sendToRegistered({ jid: AUTH, text: 'aviso vinculado', sessionId: sender });
    const messageId = h.sent.at(-1)!.id;

    await h.bridge.handleInbound({ ...dm(AUTH, 'volta para o remetente'), quotedId: messageId });
    assert.equal(senderHost.followups.length, 1);
    assert.equal(boundHost.followups.length, 0, 'the bound session skips the quoted message');
    assert.equal(readState(stateFile(h)).sessions[AUTH], bound);

    await h.bridge.handleInbound(dm(AUTH, 'agora sem citacao'));
    assert.equal(boundHost.followups.length, 1, 'the bound session receives the next unquoted message');
    assert.equal(senderHost.followups.length, 1);
    assert.equal(readState(stateFile(h)).sessions[AUTH], bound);
  } finally {
    h.cleanup();
  }
});

test('a quoted reply to a stored session resumes it with its header preset', async () => {
  const h = harness({}, { cwd: '/app/data/whatsapp' });
  try {
    const sender = 'session-stored-quote-1';
    h.storedSessions.push({ id: sender, createdAt: Date.now(), cwd: '/app/data', agentPreset: 'web-preset' });
    await h.bridge.sendToRegistered({ jid: AUTH, text: 'aviso guardado', sessionId: sender });
    const messageId = h.sent.at(-1)!.id;

    await h.bridge.handleInbound({ ...dm(AUTH, 'resposta guardada'), quotedId: messageId });

    assert.deepEqual(h.mounts, ['web-preset']);
    assert.equal(h.followups.length, 1);
    assert.equal(h.followups[0]?.sessionId, sender);
    assert.match(messageText(h.followups[0]?.message), /resposta guardada/);
    assert.equal(h.created.length, 0, 'the quoted session is resumed instead of creating a chat session');
  } finally {
    h.cleanup();
  }
});

test('an unavailable quoted session fails the turn instead of falling back', async () => {
  const h = harness();
  try {
    const missing = 'session-missing-quote';
    await h.bridge.sendToRegistered({ jid: AUTH, text: 'aviso para sessao sumida', sessionId: missing });
    const messageId = h.sent.at(-1)!.id;
    await h.bridge.handleInbound({ ...dm(AUTH, 'resposta para sessao sumida'), quotedId: messageId });
    assert.equal(h.created.length, 0, 'no chat session is created as fallback');
    assert.equal(h.followups.length, 0, 'the bound session does not receive the message');
    assert.match(h.sent.at(-1)!.text, /Não consegui rodar este turno/);
    assert.ok(h.logs.some((line) => /is not stored and is not live/.test(line)));
  } finally {
    h.cleanup();
  }
});

test('a question answer is captured and a quote to a send message routes beside it', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const sender = 'web-ask-quote';
    const host = hostAgent(sender, { cwd: '/app/data' });
    h.liveAgents.set(sender, host.agent);
    setLastDm(stateFile(h), AUTH, `${AUTH}@s.whatsapp.net`);
    const pending = h.bridge.ask({ sessionId: sender, question: 'Publica?', options: [{ label: 'Sim' }] });
    await tick();
    const questionId = h.sent.at(-1)!.id;
    await h.bridge.sendToRegistered({ jid: AUTH, text: 'aviso com pergunta aberta', sessionId: sender });
    const sendId = h.sent.at(-1)!.id;

    await h.bridge.handleInbound({ ...dm(AUTH, 'resposta ao aviso'), quotedId: sendId });
    assert.equal(host.followups.length, 1, 'the quote to send routes to the sender session');

    await h.bridge.handleInbound({ ...dm(AUTH, '1'), quotedId: questionId });
    const answer = await pending;
    assert.deepEqual(answer, { answered: true, selected: ['Sim'], custom: '', source: 'whatsapp' });
    assert.equal(host.followups.length, 1, 'the question answer does not become a turn');
  } finally {
    h.cleanup();
  }
});

test('a quoted reply in an authorized group routes to the sender session', async () => {
  const h = harness();
  try {
    const sender = 'web-group-quote';
    const host = hostAgent(sender, { cwd: '/app/data' });
    h.liveAgents.set(sender, host.agent);
    await h.bridge.sendToRegistered({ jid: `${GROUP}@g.us`, text: 'aviso no grupo', sessionId: sender });
    const messageId = h.sent.at(-1)!.id;
    await h.bridge.handleInbound(
      groupMessage(AUTH, `@${OWN} resposta no grupo`, { mentioned: [OWN], quotedId: messageId }),
    );
    assert.equal(host.followups.length, 1);
    assert.equal(h.created.length, 0);
  } finally {
    h.cleanup();
  }
});

test('pause and sender authorization still block quote routing', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const sender = 'web-policy-quote';
    const host = hostAgent(sender, { cwd: '/app/data' });
    h.liveAgents.set(sender, host.agent);
    await h.bridge.sendToRegistered({ jid: AUTH, text: 'aviso de politica', sessionId: sender });
    const messageId = h.sent.at(-1)!.id;

    setPaused(stateFile(h), true);
    await h.bridge.handleInbound({ ...dm(AUTH, 'resposta pausada'), quotedId: messageId });
    assert.equal(host.followups.length, 0);
    assert.match(h.sent.at(-1)!.text, /Canal pausado/);

    setPaused(stateFile(h), false);
    await h.bridge.handleInbound({ ...dm(STRANGER, 'resposta estranha'), quotedId: messageId });
    assert.equal(host.followups.length, 0);
    assert.match(h.sent.at(-1)!.text, /Número não autorizado/);
  } finally {
    h.cleanup();
  }
});

test('quoted links expire by TTL and only match the target chat identity', () => {
  const dir = mkdtempSync(join(tmpdir(), 'chat-gateway-links-'));
  try {
    const file = join(dir, 'state.json');
    const now = 1_000_000;
    recordSentMessages(file, [{ id: 'm1', jid: `${AUTH}@s.whatsapp.net`, session: 'session-a' }], now);
    assert.equal(sentSessionFor(file, 'm1', [AUTH], now + 1), 'session-a');
    assert.equal(sentSessionFor(file, 'm1', [PARTNER], now + 1), null, 'another chat does not match');
    assert.equal(sentSessionFor(file, 'm1', [AUTH], now + tunables.state.sentLinkTtlMs + 1), null);
    assert.equal(sentSessionFor(file, 'missing', [AUTH], now + 1), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
