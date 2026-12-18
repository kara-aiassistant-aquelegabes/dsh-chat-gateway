/**
 * Summary delivery for a turn that asked a question in a chat: the summary
 * block, the cut digest when no block exists and the full-reply override.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTH, dm, emit, harness, tick } from './bridge-harness.ts';

test('the turn that asked sends one summary and keeps the reply in the interface', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: 'web-session-5', question: 'q', session: 'release 0.4.0', signal: controller.signal });
    await tick();

    const before = h.sent.length;
    emit(h, 'web-session-5', {
      type: 'assistant/message',
      seq: 1,
      data: { message: { content: [{ type: 'text', text: 'Vou rodar a suíte antes de publicar.' }] } },
    });
    await tick();
    assert.equal(h.sent.length, before, 'nothing leaves the interface while the turn runs');

    emit(h, 'web-session-5', {
      type: 'assistant/message',
      seq: 2,
      data: {
        message: {
          content: [{ type: 'text', text: 'Explicação longa que fica no DSH web.\n\nResumo: pin atualizado e release publicado.' }],
        },
      },
    });
    emit(h, 'web-session-5', { type: 'turn/end', seq: 3 });
    await tick();

    const summary = h.sent.at(-1)!;
    assert.equal(summary.text, ['*release 0.4.0*', 'pin atualizado e release publicado.', '', 'O resto está no DSH web.'].join('\n'));
    assert.equal(h.sent.filter((entry) => /Explicação longa/.test(entry.text)).length, 0, 'the long reply never reaches the chat');
    assert.match(h.logs.join('\n'), /summary from web-session-5 .*\(block, withheld=true\)/);

    // After the turn ends the session stops reporting: a new text goes nowhere.
    emit(h, 'web-session-5', {
      type: 'assistant/message',
      seq: 4,
      data: { message: { content: [{ type: 'text', text: 'depois' }] } },
    });
    await tick();
    assert.equal(h.sent.at(-1)!.text, summary.text);

    controller.abort();
    await pending;
  } finally {
    h.cleanup();
  }
});

test('without a summary block the chat gets a cut reply with a pointer', async () => {
  const h = harness({ notifyRoute: AUTH, summaryMaxChars: 120 });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: 'web-session-7', question: 'q', signal: controller.signal });
    await tick();

    const long = `${'detalhe '.repeat(80)}fim.`;
    emit(h, 'web-session-7', {
      type: 'assistant/message',
      seq: 1,
      data: { message: { content: [{ type: 'text', text: long }] } },
    });
    emit(h, 'web-session-7', { type: 'turn/end', seq: 2 });
    await tick();

    const text = h.sent.at(-1)!.text;
    assert.match(text, /O resto está no DSH web/);
    assert.ok(text.length < 220, `expected a cut summary, got ${text.length} chars`);
    assert.match(h.logs.join('\n'), /\(digest, withheld=true\)/);

    controller.abort();
    await pending;
  } finally {
    h.cleanup();
  }
});

test('bridgeReply full keeps the whole reply going to the chat', async () => {
  const h = harness({ notifyRoute: AUTH, bridgeReply: 'full' });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: 'web-session-8', question: 'q', signal: controller.signal });
    await tick();

    emit(h, 'web-session-8', {
      type: 'assistant/message',
      seq: 1,
      data: { message: { content: [{ type: 'text', text: 'resposta inteira' }] } },
    });
    await tick();
    assert.match(h.sent.at(-1)!.text, /resposta inteira/);

    controller.abort();
    await pending;
  } finally {
    h.cleanup();
  }
});
