import assert from 'node:assert/strict';
import test from 'node:test';
import { localDate, sessionTitleText } from '../src/titles.js';

test('the title carries the date, the chat and the session id', () => {
  const title = sessionTitleText({
    jid: '120363000000000001@g.us',
    sessionId: 'chat:whatsapp:120363000000000001:group',
    now: new Date('2026-12-12T12:00:00Z'),
  });
  assert.equal(title, '2026-12-12_120363000000000001@g.us_chat:whatsapp:120363000000000001:group');
});

test('the date follows Sao Paulo, not UTC', () => {
  // 02:00 UTC on the 13th is 23:00 on the 12th in Sao Paulo.
  assert.equal(localDate(new Date('2026-12-13T02:00:00Z')), '2026-12-12');
  assert.equal(localDate(new Date('2026-12-13T03:00:00Z')), '2026-12-13');
});

test('a missing chat still produces a usable title', () => {
  const title = sessionTitleText({ jid: '', sessionId: 'chat:whatsapp:1:1', now: new Date('2026-01-02T12:00:00Z') });
  assert.equal(title, '2026-01-02_chat_chat:whatsapp:1:1');
});
