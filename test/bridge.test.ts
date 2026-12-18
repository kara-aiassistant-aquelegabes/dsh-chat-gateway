import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveOutbound, extractAssistantText } from '../dist/derive.js';
import { parseCommand } from '../dist/bridge.js';
import { channelNote, imageMediaType } from '../dist/notes.js';

test('parseCommand splits verb and argument and ignores plain text', () => {
  assert.deepEqual(parseCommand('/new'), { verb: '/new', argument: '' });
  assert.deepEqual(parseCommand('  /send /tmp/a b.png '), { verb: '/send', argument: '/tmp/a b.png' });
  assert.equal(parseCommand('olá'), null);
  assert.equal(parseCommand(''), null);
});

test('extractAssistantText joins only text blocks', () => {
  const event = {
    type: 'assistant/message',
    data: { message: { content: [{ type: 'text', text: 'a' }, { type: 'image', attachment: {} }, { type: 'text', text: 'b' }] } },
  };
  assert.equal(extractAssistantText(event), 'ab');
  assert.equal(extractAssistantText({ data: {} }), '');
});

test('deriveOutbound maps the events the channel uses', () => {
  assert.deepEqual(deriveOutbound({ type: 'turn/start' }), [{ kind: 'busy' }]);
  assert.deepEqual(deriveOutbound({ type: 'turn/end' }), [{ kind: 'idle' }]);
  assert.deepEqual(deriveOutbound({ type: 'tool/call', data: { name: 'bash' } }), [{ kind: 'tool', label: 'bash' }]);
  assert.deepEqual(deriveOutbound({ type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'oi' }] } } }), [
    { kind: 'text', text: 'oi' },
  ]);
  assert.deepEqual(deriveOutbound({ type: 'assistant/message', data: { message: { content: [] } } }), []);
  assert.deepEqual(deriveOutbound({ type: 'user/message' }), []);
});

test('channelNote states the channel, and the group case adds silence guidance', () => {
  const direct = channelNote({ kind: 'dm', label: 'me' });
  assert.match(direct, /WhatsApp/);
  assert.match(direct, /direct WhatsApp chat me/);
  assert.doesNotMatch(direct, /silent is a valid answer/);
  const group = channelNote({ kind: 'group' });
  assert.match(group, /WhatsApp group/);
  assert.match(group, /silent is a valid answer/);
});

test('channelNote keeps the harness machinery out of the chat, in both kinds', () => {
  for (const note of [channelNote({ kind: 'dm' }), channelNote({ kind: 'group' })]) {
    assert.match(note, /never narrate a conclusion check/);
    assert.match(note, /send the corrected answer and nothing else/);
  }
});

test('imageMediaType accepts the four WhatsApp image types', () => {
  assert.equal(imageMediaType('image/jpeg; charset=binary'), 'image/jpeg');
  assert.equal(imageMediaType('image/png'), 'image/png');
  assert.equal(imageMediaType('image/webp'), 'image/webp');
  assert.equal(imageMediaType('image/heic'), null);
  assert.equal(imageMediaType(undefined), null);
});
