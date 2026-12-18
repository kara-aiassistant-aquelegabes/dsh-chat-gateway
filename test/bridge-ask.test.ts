/**
 * The question path of the bridge: a question from another session reaches the
 * configured chat, an answer settles it, and timeout, cancellation and a missing
 * notify route each have their own outcome.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTH, dm, harness, tick } from './bridge-harness.ts';

test('a question from another session is answered in the chat without opening a turn', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    // The route has to have written once: that chat is where the question lands.
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    assert.equal(h.followups.length, 1);

    const pending = h.bridge.ask({
      sessionId: 'web-session-1',
      question: 'Publico o release?',
      options: [{ label: 'Sim' }, { label: 'Não' }],
      session: 'tarefa longa',
    });
    await tick();
    const question = h.sent.at(-1)!;
    assert.equal(question.jid, `${AUTH}@s.whatsapp.net`);
    assert.match(question.text, /Publico o release\?/);
    assert.match(question.text, /tarefa longa/);

    await h.bridge.handleInbound({ ...dm(AUTH, '1'), quotedId: question.id });
    const answer = await pending;

    assert.deepEqual(answer, { answered: true, selected: ['Sim'], custom: '', source: 'whatsapp' });
    assert.equal(h.followups.length, 1, 'the answer never becomes a chat turn');
    assert.match(h.sent.at(-1)!.text, /Anotado: Sim/);
  } finally {
    h.cleanup();
  }
});

test('an answer with free text becomes the custom answer', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const pending = h.bridge.ask({ sessionId: 'web-session-2', question: 'Qual o nome?' });
    await tick();
    await h.bridge.handleInbound({ ...dm(AUTH, 'pode ser amanhã'), quotedId: h.sent.at(-1)!.id });
    assert.deepEqual(await pending, { answered: true, selected: [], custom: 'pode ser amanhã', source: 'whatsapp' });
  } finally {
    h.cleanup();
  }
});

test('a question nobody answers is revoked and reported as timed out', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const answer = await h.bridge.ask({ sessionId: 'web-session-3', question: 'q', timeoutMinutes: 0.001 });
    assert.equal(answer.answered, false);
    assert.equal(answer.timedOut, true);
    // The chat must not keep an option list nobody can answer any more.
    assert.equal(h.deleted.length, 1);
    assert.equal(h.deleted[0]!.jid, `${AUTH}@s.whatsapp.net`);
    assert.match(h.deleted[0]!.key.id!, /^sent-/);
    // The question text stays the last thing sent: no expiry notice in the chat.
    assert.match(h.sent.at(-1)!.text, /Responda com o número/);
  } finally {
    h.cleanup();
  }
});

test('cancelling the turn drops the question and revokes the message', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: 'web-session-4', question: 'q', signal: controller.signal });
    await tick();
    controller.abort();
    const answer = await pending;
    assert.equal(answer.cancelled, true);
    // A cancelled turn leaves no option list behind for an answer to land nowhere.
    assert.equal(h.deleted.length, 1);
  } finally {
    h.cleanup();
  }
});

test('without a notify route the question is refused with a reason', async () => {
  const h = harness();
  try {
    const answer = await h.bridge.ask({ sessionId: 'web-session-6', question: 'q' });
    assert.equal(answer.answered, false);
    assert.match(answer.error!, /notifyRoute is empty/);
    assert.equal(h.sent.length, 0);
  } finally {
    h.cleanup();
  }
});
