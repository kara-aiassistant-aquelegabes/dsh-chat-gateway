import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultZone, localDate, sessionTitleText } from '../dist/titles.js';

test('the title carries the date, the chat and the session id', () => {
  const title = sessionTitleText({
    jid: '120363000000000001@g.us',
    sessionId: 'chat:whatsapp:120363000000000001:group',
    now: new Date('2026-12-12T12:00:00Z'),
    timeZone: 'America/Sao_Paulo',
  });
  assert.equal(title, '2026-12-12_120363000000000001@g.us_chat:whatsapp:120363000000000001:group');
});

test('the date follows the configured zone, not UTC', () => {
  // 02:00 UTC on the 13th is 23:00 on the 12th in Sao Paulo.
  assert.equal(localDate(new Date('2026-12-13T02:00:00Z'), 'America/Sao_Paulo'), '2026-12-12');
  assert.equal(localDate(new Date('2026-12-13T03:00:00Z'), 'America/Sao_Paulo'), '2026-12-13');
  assert.equal(localDate(new Date('2026-12-13T02:00:00Z'), 'Europe/Lisbon'), '2026-12-13');
  assert.equal(localDate(new Date('2026-12-13T02:00:00Z'), 'UTC'), '2026-12-13');
});

test('an empty zone falls back to the process zone and an unknown one to UTC', () => {
  assert.equal(typeof defaultZone(), 'string');
  assert.ok(defaultZone().length > 0);
  // A zone the runtime cannot resolve yields the UTC date instead of throwing.
  assert.equal(localDate(new Date('2026-12-13T02:00:00Z'), 'Mars/Olympus'), '2026-12-13');
  assert.equal(localDate(new Date('2026-12-13T02:00:00Z'), ''), localDate(new Date('2026-12-13T02:00:00Z'), defaultZone()));
});

test('a missing chat still produces a usable title', () => {
  const title = sessionTitleText({
    jid: '',
    sessionId: 'chat:whatsapp:1:1',
    now: new Date('2026-01-02T12:00:00Z'),
    timeZone: 'America/Sao_Paulo',
  });
  assert.equal(title, '2026-01-02_chat_chat:whatsapp:1:1');
});
