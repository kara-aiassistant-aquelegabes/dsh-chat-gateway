import assert from 'node:assert/strict';
import test from 'node:test';
import {
  Config,
  inQuietHours,
  parseClock,
  parseGroupIdList,
  parseJid,
  parseJidList,
  parseRouteLines,
  readField,
  resolveConfig,
  routeFor,
} from '../dist/config.js';

const AUTH = '5511999999999';
const PARTNER = '5511888888888';
const GROUP = '120363000000000000';

/** Local date at the given hour and minute. */
const at = (hour: number, minute = 0) => new Date(2026, 0, 1, hour, minute);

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
  const lid = parseJid('123456789012345@lid');
  assert.equal(lid?.kind, 'dm');
  assert.equal(lid?.user, '123456789012345');
  assert.equal(lid?.jid, '123456789012345@lid');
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
  assert.equal(routes[0]?.preset, 'owner-default');
  assert.equal(routes[0]?.label, '');
  assert.equal(routes[1]?.user, PARTNER);
  assert.equal(routes[1]?.preset, 'partner-preset');
  assert.equal(routes[1]?.label, 'partner');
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
  assert.equal(snapshot.routes[0]?.preset, 'first');
  assert.match(snapshot.problems[0] ?? '', /duplicated/);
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
  const first = snapshot.groups[0];
  assert.ok(first);
  assert.equal(first.user, GROUP);
  assert.equal(first.mode, 'react');
  assert.deepEqual([...first.senders], [PARTNER]);
  assert.deepEqual(snapshot.group.reactKeywords, ['kara', 'help']);
  assert.equal(snapshot.group.quiet.from, 1380);
});

test('a group list authorizes several groups with their own preset and mode', () => {
  const snapshot = resolveConfig({
    routes: [{ jid: AUTH, preset: 'owner-default' }],
    groupsText: [
      `${GROUP}@g.us=couple-preset|mention`,
      `120363000000009999@g.us=chat-group|always|${AUTH}`,
    ].join('\n'),
  });
  const first = snapshot.groups[0];
  const second = snapshot.groups[1];
  assert.equal(snapshot.groups.length, 2);
  assert.ok(first);
  assert.ok(second);
  assert.equal(first.preset, 'couple-preset');
  assert.equal(first.mode, 'mention');
  assert.equal(second.mode, 'always');
  assert.deepEqual([...second.senders], [AUTH], 'an inline sender list wins over the routes');
  assert.deepEqual([...first.senders], [AUTH], 'an empty sender list falls back to the routes');
  assert.equal(snapshot.groupByUser.get(GROUP)?.preset, 'couple-preset');
});

test('group senders default to the authorized routes', () => {
  const snapshot = resolveConfig({
    routes: [
      { jid: AUTH, preset: 'a' },
      { jid: PARTNER, preset: 'b' },
    ],
    groupsText: `${GROUP}@g.us=chat-group`,
  });
  const first = snapshot.groups[0];
  assert.ok(first);
  assert.deepEqual([...first.senders].sort(), [AUTH, PARTNER].sort());
});

test('resolveConfig reads volatile references', () => {
  const snapshot = resolveConfig({
    enabled: { get: () => true },
    routes: { get: () => [{ jid: AUTH, preset: 'from-live' }] },
    groupsText: { get: () => `${GROUP}@g.us=live-group|off` },
  });
  assert.equal(snapshot.enabled, true);
  assert.equal(snapshot.routes[0]?.preset, 'from-live');
  assert.equal(snapshot.groups[0]?.mode, 'off');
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
  assert.equal(readField(parsed.sendInSubagents), true);
  assert.equal(readField(parsed.groupMode), 'mention');
  assert.equal(readField(parsed.foreignGroups), 'leave');
  assert.equal(readField(parsed.maxTurnsPerHour), 20);
  assert.equal(readField(parsed.multiField), undefined);
  assert.equal(readField(parsed.locale), 'en');
});

test('sendInSubagents defaults to true and follows a false override', () => {
  assert.equal(resolveConfig({ routes: [] }).sendInSubagents, true);
  assert.equal(resolveConfig({ routes: [], sendInSubagents: false }).sendInSubagents, false);
  assert.equal(resolveConfig({ routes: [], sendInSubagents: { get: () => false } }).sendInSubagents, false);
});

test('the locale picks the default reply text', () => {
  const pt = resolveConfig({ routes: [], locale: 'pt-BR' });
  assert.equal(pt.messages.refusal, 'Número não autorizado neste canal.');
  assert.match(pt.messages.ping, /Conectado:/);

  const en = resolveConfig({ routes: [], locale: 'en' });
  assert.equal(en.messages.refusal, 'This number is not authorized on this channel.');
  assert.match(en.messages.ping, /Connected:/);
  assert.match(en.messages.help, /Channel commands/);

  const es = resolveConfig({ routes: [], locale: 'es' });
  assert.equal(es.messages.refusal, 'Número no autorizado en este canal.');
  assert.match(es.messages.help, /Comandos del canal/);
});

test('a reply still holding another language default follows the locale', () => {
  // What an older configuration stores: the Portuguese default as a literal.
  const snapshot = resolveConfig({
    routes: [],
    locale: 'en',
    messageRefusal: 'Número não autorizado neste canal.',
  });
  assert.equal(snapshot.messages.refusal, 'This number is not authorized on this channel.');
  assert.equal(snapshot.locale, 'en');
});

test('a reply the operator edited survives every locale', () => {
  for (const locale of ['en', 'pt-BR', 'es']) {
    const snapshot = resolveConfig({ routes: [], locale, messageRefusal: 'Fale com o atendente.' });
    assert.equal(snapshot.messages.refusal, 'Fale com o atendente.', locale);
  }
});

test('an unknown locale falls back to Portuguese Brazil', () => {
  assert.equal(resolveConfig({ routes: [], locale: 'fr' }).locale, 'pt-BR');
  assert.equal(resolveConfig({ routes: [], locale: 'pt' }).locale, 'pt-BR');
  assert.equal(resolveConfig({ routes: [], locale: 'en-US' }).locale, 'en');
  assert.equal(resolveConfig({ routes: [], locale: 'es-MX' }).locale, 'es');
});

test('the model policy reaches the snapshot', () => {
  const snapshot = resolveConfig({
    routes: [],
    defaultModel: 'prov-1/model-a',
    allowedModelsText: 'prov-1/model-a\nprov-1/model-b\n',
  });
  assert.deepEqual(snapshot.allowedModels, ['prov-1/model-a', 'prov-1/model-b']);
  assert.deepEqual(snapshot.defaultModel, { provider: 'prov-1', model: 'model-a' });

  const empty = resolveConfig({ routes: [] });
  assert.deepEqual(empty.allowedModels, []);
  assert.equal(empty.defaultModel, null);
});

test('parseGroupIdList takes a JID, a bare long number and a comment', () => {
  const parsed = parseGroupIdList(`${GROUP}@g.us\n# comentario\n120363000000000001\n`);
  assert.deepEqual(parsed.users, [GROUP, '120363000000000001']);
  assert.deepEqual(parsed.problems, []);
});

test('parseGroupIdList refuses a phone number and junk', () => {
  const parsed = parseGroupIdList(`${AUTH}\nabc\n`);
  assert.deepEqual(parsed.users, []);
  assert.equal(parsed.problems.length, 2);
});

test('the adoption list and the question settings reach the snapshot', () => {
  const snapshot = resolveConfig({
    routes: [],
    adoptGroupsText: `${GROUP}@g.us`,
    notifyRoute: `${AUTH}@lid`,
    askTimeoutMinutes: 5,
  });
  assert.equal(snapshot.adoptGroups instanceof Set, true);
  assert.equal(snapshot.adoptGroups.has(GROUP), true);
  assert.equal(snapshot.notifyRoute, AUTH);
  assert.equal(snapshot.askTimeoutMinutes, 5);

  const empty = resolveConfig({ routes: [] });
  assert.equal(empty.adoptGroups.size, 0);
  assert.equal(empty.notifyRoute, '');
  assert.equal(empty.askTimeoutMinutes, 30);
});

test('a nonsense question timeout falls back to the default', () => {
  assert.equal(resolveConfig({ routes: [], askTimeoutMinutes: 0 }).askTimeoutMinutes, 30);
  assert.equal(resolveConfig({ routes: [], askTimeoutMinutes: 99999 }).askTimeoutMinutes, 1440);
});

test('the summary settings default to a summary and a sane ceiling', () => {
  const empty = resolveConfig({ routes: [] });
  assert.equal(empty.bridgeReply, 'summary');
  assert.equal(empty.summaryMaxChars, 600);

  const chosen = resolveConfig({ routes: [], bridgeReply: 'full', summaryMaxChars: 240 });
  assert.equal(chosen.bridgeReply, 'full');
  assert.equal(chosen.summaryMaxChars, 240);

  // Anything else is the summary, because the whole reply belongs to the interface.
  assert.equal(resolveConfig({ routes: [], bridgeReply: 'xpto' }).bridgeReply, 'summary');
});

test('a nonsense summary ceiling falls back to the default', () => {
  assert.equal(resolveConfig({ routes: [], summaryMaxChars: 10 }).summaryMaxChars, 600);
  assert.equal(resolveConfig({ routes: [], summaryMaxChars: 99999 }).summaryMaxChars, 3500);
  assert.equal(resolveConfig({ routes: [], summaryMaxChars: 120.9 }).summaryMaxChars, 120);
});
