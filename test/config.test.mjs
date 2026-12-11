import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Config,
  inQuietHours,
  parseClock,
  parseJid,
  parseJidList,
  parseRouteLines,
  readField,
  resolveConfig,
  routeFor,
} from '../src/config.js';

const AUTH = '5511999999999';
const PARTNER = '5511888888888';
const GROUP = '120363000000000000';

test('parseJid accepts a plain phone number in several spellings', () => {
  for (const input of [AUTH, `+${AUTH}`, '+55 (11) 99999-9999', '5511999999999@s.whatsapp.net']) {
    const parsed = parseJid(input);
    assert.equal(parsed?.user, AUTH, input);
    assert.equal(parsed?.kind, 'dm');
    assert.equal(parsed?.jid, `${AUTH}@s.whatsapp.net`);
  }
});

test('parseJid strips the device suffix and reads group JIDs', () => {
  assert.equal(parseJid(`${AUTH}:12@s.whatsapp.net`)?.user, AUTH);
  const group = parseJid(`${GROUP}@g.us`);
  assert.equal(group?.kind, 'group');
  assert.equal(group?.user, GROUP);
});

test('parseJid rejects what WhatsApp would not deliver to', () => {
  for (const input of ['', '123', 'abc', '5511999999999@newsletter', '1'.repeat(20)]) {
    assert.equal(parseJid(input), null, input);
  }
});

test('parseRouteLines reads jid=preset and an optional label', () => {
  const { routes, problems } = parseRouteLines(`
    # comment
    ${AUTH}=owner-default
    +55 11 88888-8888 = partner-preset | partner
    ${GROUP}@g.us=group-preset
    nonsense
  `);
  assert.deepEqual(problems, [`route "${GROUP}@g.us" is a group; the group goes in its own field`, 'route "nonsense" has no "="']);
  assert.equal(routes.length, 2);
  assert.equal(routes[0].preset, 'owner-default');
  assert.equal(routes[0].label, '');
  assert.equal(routes[1].user, PARTNER);
  assert.equal(routes[1].preset, 'partner-preset');
  assert.equal(routes[1].label, 'partner');
});

test('parseJidList reads one JID per line', () => {
  const { users, problems } = parseJidList(`${AUTH}\n+55 11 88888-8888\nbad`);
  assert.deepEqual(users, [AUTH, PARTNER]);
  assert.equal(problems.length, 1);
});

test('parseClock and inQuietHours handle a window that crosses midnight', () => {
  assert.equal(parseClock('23:00'), 1380);
  assert.equal(parseClock('7:5'), null);
  const quiet = { from: parseClock('23:00'), to: parseClock('07:00') };
  const at = (hour, minute = 0) => new Date(2026, 0, 1, hour, minute);
  assert.equal(inQuietHours(at(23, 30), quiet), true);
  assert.equal(inQuietHours(at(2), quiet), true);
  assert.equal(inQuietHours(at(7), quiet), false);
  assert.equal(inQuietHours(at(12), quiet), false);
  assert.equal(inQuietHours(at(12), { from: null, to: null }), false);
});

test('resolveConfig prefers the structured routes and falls back to text', () => {
  const structured = resolveConfig({
    routes: [{ jid: AUTH, preset: 'from-array' }],
    routesText: `${PARTNER}=from-text`,
  });
  assert.deepEqual(structured.routes.map((route) => route.preset), ['from-array']);

  const textOnly = resolveConfig({ routes: [], routesText: `${PARTNER}=from-text` });
  assert.deepEqual(textOnly.routes.map((route) => route.user), [PARTNER]);
  assert.deepEqual(textOnly.problems, []);
});

test('resolveConfig records a duplicate instead of adding it twice', () => {
  const snapshot = resolveConfig({
    routes: [
      { jid: AUTH, preset: 'first' },
      { jid: `+${AUTH}`, preset: 'second' },
    ],
  });
  assert.equal(snapshot.routes.length, 1);
  assert.equal(snapshot.routes[0].preset, 'first');
  assert.match(snapshot.problems[0], /duplicated/);
});

test('resolveConfig normalizes the group policy', () => {
  const snapshot = resolveConfig({
    routes: [{ jid: AUTH, preset: 'owner-default' }],
    groupJid: `${GROUP}@g.us`,
    groupPreset: 'chat-group',
    groupSendersText: `${PARTNER}`,
    groupMode: 'react',
    reactFilterKeywords: ' kara , help ',
    quietFrom: '23:00',
    quietTo: '07:00',
  });
  assert.equal(snapshot.group.jid?.user, GROUP);
  assert.equal(snapshot.group.mode, 'react');
  assert.deepEqual([...snapshot.group.senders], [PARTNER]);
  assert.deepEqual(snapshot.group.reactKeywords, ['kara', 'help']);
  assert.equal(snapshot.group.quiet.from, 1380);
});

test('group senders default to the authorized routes', () => {
  const snapshot = resolveConfig({
    routes: [
      { jid: AUTH, preset: 'a' },
      { jid: PARTNER, preset: 'b' },
    ],
  });
  assert.deepEqual([...snapshot.group.senders].sort(), [AUTH, PARTNER].sort());
});

test('resolveConfig reads volatile references', () => {
  const snapshot = resolveConfig({
    enabled: { get: () => true },
    routes: { get: () => [{ jid: AUTH, preset: 'from-live' }] },
    groupMode: { get: () => 'off' },
  });
  assert.equal(snapshot.enabled, true);
  assert.equal(snapshot.routes[0].preset, 'from-live');
  assert.equal(snapshot.group.mode, 'off');
});

test('routeFor falls back to the default preset and refuses the rest', () => {
  const snapshot = resolveConfig({ routes: [], defaultDmPreset: 'fallback' });
  assert.equal(routeFor(snapshot, PARTNER)?.preset, 'fallback');
  const strict = resolveConfig({ routes: [] });
  assert.equal(routeFor(strict, PARTNER), null);
});

test('Config exposes the documented defaults', () => {
  const parsed = Config({});
  assert.equal(readField(parsed.enabled), false);
  assert.equal(readField(parsed.groupMode), 'mention');
  assert.equal(readField(parsed.foreignGroups), 'leave');
  assert.equal(readField(parsed.maxTurnsPerHour), 20);
  assert.equal(readField(parsed.multiField), undefined);
});
