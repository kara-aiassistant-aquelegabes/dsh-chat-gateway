import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { dmSessionId, groupSessionId, isGroupSession, jidForSession, parseGatewaySessionId } from '../dist/keys.js';
import {
  acquireTurn,
  clearAuthInvalid,
  countTurns,
  isAuthInvalid,
  isPaused,
  markAuthInvalid,
  setPaused,
} from '../dist/state.js';
import { chunkText, maskPhone, plainForChat, splitSections } from '../dist/text.js';

/** Temporary state directory paired with its recursive cleanup. */
const dir = () => {
  const path = mkdtempSync(join(tmpdir(), 'chat-gateway-test-'));
  return { path, cleanup: () => rmSync(path, { recursive: true, force: true }) };
};

test('session ids round-trip for a direct message and a group', () => {
  const dm = dmSessionId('5511999999999');
  assert.equal(dm, 'chat:whatsapp:5511999999999:5511999999999');
  const parsed = parseGatewaySessionId(dm);
  assert.equal(parsed?.kind, 'dm');
  assert.equal(parsed?.channel, '5511999999999');
  assert.equal(jidForSession(parsed), '5511999999999@s.whatsapp.net');

  const group = groupSessionId('120363000000000000');
  assert.equal(group, 'chat:whatsapp:120363000000000000:group');
  const parsedGroup = parseGatewaySessionId(group);
  assert.equal(parsedGroup?.kind, 'group');
  assert.equal(jidForSession(parsedGroup), '120363000000000000@g.us');
});

test('a foreign session id is not mistaken for a gateway session', () => {
  assert.equal(parseGatewaySessionId('random-session-id'), null);
  assert.equal(parseGatewaySessionId('dsh:whatsapp:1:2'), null);
  assert.equal(parseGatewaySessionId('chat:whatsapp:a'), null);
});

test('a rotated group id still reads as a group', () => {
  // `/new` appends the stamp inside the last segment, so the id keeps four
  // parts and the word stops being exactly "group".
  const rotated = 'chat:whatsapp:120363000000000000:group-1x2y3z';
  const parsed = parseGatewaySessionId(rotated);
  assert.equal(parsed?.kind, 'group');
  assert.equal(parsed?.channel, '120363000000000000');
  assert.equal(isGroupSession(rotated), true);
  assert.equal(isGroupSession(dmSessionId('5511999999999')), false);
  assert.equal(isGroupSession('random-session-id'), false);
});

test('chunkText splits on lines and hard-splits a long line', () => {
  assert.deepEqual(chunkText('a\nb', 3), ['a\nb']);
  const chunks = chunkText('aaaa\nbbbb\ncccc', 9);
  assert.deepEqual(chunks, ['aaaa\nbbbb', 'cccc']);
  assert.deepEqual(chunkText('x'.repeat(10), 4), ['xxxx', 'xxxx', 'xx']);
  assert.deepEqual(chunkText('', 10), []);
});

test('plainForChat converts Markdown into what WhatsApp renders', () => {
  const out = plainForChat('```js\nconst a = 1;\n```\n## título\n**forte** ~~velho~~\n| a | b |\n|---|---|\n| 1 | 2 |\n[doc](https://x.y)');
  assert.equal(out.includes('```'), false, 'the fence line would print its language tag');
  assert.equal(out.includes('## '), false);
  assert.match(out, /\*título\*/, 'a heading becomes a bold line');
  assert.match(out, /\*forte\*/, 'double asterisks become WhatsApp bold');
  assert.match(out, /~velho~/, 'double tildes become WhatsApp strikethrough');
  assert.match(out, /const a = 1;/, 'code content survives');
  assert.match(out, /- a · b/, 'a table row becomes a bullet');
  assert.doesNotMatch(out, /\|\s*---/, 'the divider row disappears');
  assert.match(out, /doc \(https:\/\/x\.y\)/, 'a link keeps its target as text');
});

test('splitSections turns the dash separator into separate messages', () => {
  assert.deepEqual(splitSections('uma linha\n---\noutra linha'), ['uma linha', 'outra linha']);
  assert.deepEqual(splitSections('sem separador, resposta curta'), ['sem separador, resposta curta']);
  assert.deepEqual(splitSections('a\n\n---\n\nb\n---\n---\nc'), ['a', 'b', 'c'], 'empty sections are dropped');
  assert.deepEqual(splitSections('texto\n--\nnao e separador'), ['texto\n--\nnao e separador'], 'two dashes stay literal');
});

test('maskPhone keeps the last four digits and the original length', () => {
  assert.equal(maskPhone('5511999999999'), '*********9999');
  assert.equal(maskPhone('+55 11 99999-9999'), '*********9999');
  assert.equal(maskPhone('1234'), '****');
  assert.equal(maskPhone(''), '');
  assert.equal(maskPhone('00001111'), '****1111');
});

test('turn counters run out at the limit and are pruned by the hour', () => {
  const { path, cleanup } = dir();
  try {
    const file = join(path, 'state.json');
    const now = new Date('2026-01-01T12:00:00Z');
    assert.equal(acquireTurn(file, 'chat', now, 2).allowed, true);
    assert.equal(acquireTurn(file, 'chat', now, 2).allowed, true);
    const third = acquireTurn(file, 'chat', now, 2);
    assert.equal(third.allowed, false);
    assert.equal(third.count, 2);
    assert.equal(countTurns(file, 'chat', now), 2);
    const later = new Date('2026-01-01T13:30:00Z');
    assert.equal(acquireTurn(file, 'chat', later, 2).allowed, true);
    assert.equal(countTurns(file, 'chat', later), 1);
  } finally {
    cleanup();
  }
});

test('pause and logged-out markers persist between reads', () => {
  const { path, cleanup } = dir();
  try {
    const file = join(path, 'state.json');
    assert.equal(isPaused(file), false);
    setPaused(file, true);
    assert.equal(isPaused(file), true);
    setPaused(file, false);
    assert.equal(isPaused(file), false);

    assert.equal(isAuthInvalid(file), false);
    markAuthInvalid(file, 'logged out');
    assert.equal(isAuthInvalid(file), true);
    clearAuthInvalid(file);
    assert.equal(isAuthInvalid(file), false);
  } finally {
    cleanup();
  }
});
