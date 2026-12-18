import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveConfig } from '../dist/config.js';
import { decideInbound, isMention, matchesReactFilter } from '../dist/groups.js';

const AUTH = '5511999999999';
const PARTNER = '5511888888888';
const STRANGER = '5511777777777';
const GROUP = '120363000000000000';
const OWN = '5511966666666';

/** Resolve the two-route, one-group fixture with per-case overrides. */
const base = (overrides: Record<string, unknown> = {}) =>
  resolveConfig({
    routes: [
      { jid: AUTH, preset: 'owner-default' },
      { jid: PARTNER, preset: 'partner-preset' },
    ],
    groupJid: `${GROUP}@g.us`,
    groupPreset: 'group-preset',
    ...overrides,
  });

/** Local date at the given hour and minute. */
const at = (hour = 12, minute = 0) => new Date(2026, 0, 1, hour, minute);

test('isMention reads mentions, replies and typed @number', () => {
  assert.equal(isMention({ text: 'oi', mentioned: [OWN], ownUser: OWN }), true);
  assert.equal(isMention({ text: 'oi', replyToUser: OWN, ownUser: OWN }), true);
  assert.equal(isMention({ text: `oi @${OWN}`, ownUser: OWN }), true);
  assert.equal(isMention({ text: 'oi', ownUser: OWN }), false);
  assert.equal(isMention({ text: `@${OWN}123`, ownUser: OWN }), false);
});

test('a mention addressed to the linked identity is still this account', () => {
  // WhatsApp delivers the same account as a phone number and as a LID, and the
  // mention inside a LID-addressed group carries the LID. Comparing only the
  // number made the bot miss its own mention there.
  const lid = '115900000000001';
  assert.equal(isMention({ text: 'oi', mentioned: [lid], ownUser: OWN, ownIdentities: [lid] }), true);
  assert.equal(isMention({ text: 'oi', replyToUser: lid, ownUser: OWN, ownIdentities: [lid] }), true);
  assert.equal(isMention({ text: `oi @${lid}`, ownUser: OWN, ownIdentities: [lid] }), true);
  assert.equal(isMention({ text: `@${lid}123`, ownUser: OWN, ownIdentities: [lid] }), false);
  assert.equal(isMention({ text: 'oi', mentioned: [lid], ownUser: OWN }), false, 'without the list the LID is not ours');
  assert.equal(isMention({ text: 'oi', mentioned: [lid], ownIdentities: [] }), false, 'no identity at all matches nothing');
});

test('matchesReactFilter accepts questions, mentions and keywords', () => {
  assert.equal(matchesReactFilter({ text: 'tudo bem?', keywords: [] }), true);
  assert.equal(matchesReactFilter({ text: 'nada', mention: true, keywords: [] }), true);
  assert.equal(matchesReactFilter({ text: 'kara ajuda', keywords: ['kara'] }), true);
  assert.equal(matchesReactFilter({ text: 'nada', keywords: ['kara'] }), false);
});

test('a direct message from an authorized number runs with its own preset', () => {
  const decision = decideInbound({
    snapshot: base(),
    kind: 'dm',
    chatUser: PARTNER,
    senderUser: PARTNER,
    ownUser: OWN,
    text: 'oi',
    now: at(),
  });
  assert.equal(decision.action, 'turn');
  assert.equal(decision.preset, 'partner-preset');
});

test('a stranger is refused or ignored according to the config', () => {
  const refuse = decideInbound({ snapshot: base(), kind: 'dm', chatUser: STRANGER, senderUser: STRANGER, ownUser: OWN, now: at() });
  assert.equal(refuse.action, 'refuse');
  const ignore = decideInbound({
    snapshot: base({ strangers: 'ignore' }),
    kind: 'dm',
    chatUser: STRANGER,
    senderUser: STRANGER,
    ownUser: OWN,
    now: at(),
  });
  assert.equal(ignore.action, 'ignore');
});

test('an unauthorized group is left or ignored, never answered', () => {
  const other = '120363000000009999';
  assert.equal(
    decideInbound({ snapshot: base(), kind: 'group', chatUser: other, senderUser: AUTH, ownUser: OWN, now: at() }).action,
    'leave',
  );
  assert.equal(
    decideInbound({ snapshot: base({ foreignGroups: 'ignore' }), kind: 'group', chatUser: other, senderUser: AUTH, ownUser: OWN, now: at() }).action,
    'ignore',
  );
});

test('a third party inside the authorized group is ignored even when mentioning the bot', () => {
  const decision = decideInbound({
    snapshot: base(),
    kind: 'group',
    chatUser: GROUP,
    senderUser: STRANGER,
    ownUser: OWN,
    text: `@${OWN} oi`,
    mentioned: [OWN],
    now: at(),
  });
  assert.equal(decision.action, 'ignore');
  assert.match(decision.reason, /sender is not authorized/);
});

test('mention mode answers only when addressed', () => {
  const snapshot = base();
  const quiet = decideInbound({ snapshot, kind: 'group', chatUser: GROUP, senderUser: AUTH, ownUser: OWN, text: 'bom dia', now: at() });
  assert.equal(quiet.action, 'ignore');
  const called = decideInbound({
    snapshot,
    kind: 'group',
    chatUser: GROUP,
    senderUser: AUTH,
    ownUser: OWN,
    text: 'e aí',
    mentioned: [OWN],
    now: at(),
  });
  assert.equal(called.action, 'turn');
  assert.equal(called.preset, 'group-preset');
});

test('react mode spends a turn only when the filter matches', () => {
  const snapshot = base({ groupMode: 'react', reactFilterKeywords: 'kara' });
  const skipped = decideInbound({ snapshot, kind: 'group', chatUser: GROUP, senderUser: AUTH, ownUser: OWN, text: 'nada', now: at() });
  assert.equal(skipped.action, 'ignore');
  const question = decideInbound({ snapshot, kind: 'group', chatUser: GROUP, senderUser: AUTH, ownUser: OWN, text: 'vamos sair?', now: at() });
  assert.equal(question.action, 'turn');
  assert.equal(question.reactOnly, true);
});

test('quiet hours block a turn unless a mention is exempt', () => {
  const snapshot = base({ quietFrom: '23:00', quietTo: '07:00' });
  const night = at(1);
  assert.equal(
    decideInbound({ snapshot, kind: 'group', chatUser: GROUP, senderUser: AUTH, ownUser: OWN, text: 'oi', now: night }).reason,
    'quiet hours',
  );
  const mentioned = decideInbound({
    snapshot,
    kind: 'group',
    chatUser: GROUP,
    senderUser: AUTH,
    ownUser: OWN,
    text: 'oi',
    mentioned: [OWN],
    now: night,
  });
  assert.equal(mentioned.action, 'turn');
  const lid = '115900000000001';
  const viaLid = decideInbound({
    snapshot,
    kind: 'group',
    chatUser: GROUP,
    senderUser: AUTH,
    ownUser: OWN,
    ownIdentities: [OWN, lid],
    text: 'oi',
    mentioned: [lid],
    now: night,
  });
  assert.equal(viaLid.action, 'turn', 'a LID mention breaks the silence window');
  const strict = base({ quietFrom: '23:00', quietTo: '07:00', quietExceptMentions: false });
  assert.equal(
    decideInbound({
      snapshot: strict,
      kind: 'group',
      chatUser: GROUP,
      senderUser: AUTH,
      ownUser: OWN,
      text: 'oi',
      mentioned: [OWN],
      now: night,
    }).action,
    'ignore',
  );
});

test('the hourly limit stops a group turn', () => {
  const decision = decideInbound({
    snapshot: base(),
    kind: 'group',
    chatUser: GROUP,
    senderUser: AUTH,
    ownUser: OWN,
    text: 'oi',
    mentioned: [OWN],
    now: at(),
    turnsThisHour: 20,
  });
  assert.equal(decision.action, 'ignore');
  assert.match(decision.reason, /hourly limit/);
});

test('a legacy group without a preset is not authorized at all', () => {
  const decision = decideInbound({
    snapshot: base({ groupPreset: '' }),
    kind: 'group',
    chatUser: GROUP,
    senderUser: AUTH,
    ownUser: OWN,
    text: 'oi',
    mentioned: [OWN],
    now: at(),
  });
  assert.equal(decision.action, 'leave', 'an inactive group falls under the foreign-group policy');
  assert.match(decision.reason, /group is not authorized/);
  assert.ok(base({ groupPreset: '' }).problems.some((problem) => /groupPreset is empty/.test(problem)));
});
