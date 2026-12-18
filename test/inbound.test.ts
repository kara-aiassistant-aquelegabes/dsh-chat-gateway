import assert from 'node:assert/strict';
import test from 'node:test';
import { anyGroupSenderAllowed, resolveConfig, routeForAny } from '../dist/config.js';
import { decideInbound } from '../dist/groups.js';
import { identitiesOf, normalizeInbound } from '../dist/inbound.js';

const PN = '5511999999999';
const PARTNER_PN = '5511888888888';
// Synthetic linked-identity numbers: the real ones are personal data and this
// repository is public.
const LID = '170000000000001';
const PARTNER_LID = '150000000000002';
const GROUP = '120363000000000000';
const OWN = '5513966666666';

test('a direct message arrives with both identities and keeps the canonical one', () => {
  const record = normalizeInbound({
    key: { remoteJid: `${LID}@lid`, remoteJidAlt: `${PN}@s.whatsapp.net`, fromMe: false },
    message: { conversation: 'oi' },
  });
  assert.ok(record);
  assert.equal(record.group, false);
  assert.deepEqual(record.senderIdentities, [LID, PN]);
  assert.equal(record.chatUser, LID, 'the raw remote JID stays first for compatibility');
});

test('a reply carries the id of the message it quotes, whatever its shape', () => {
  const textReply = normalizeInbound({
    key: { remoteJid: `${PN}@s.whatsapp.net`, fromMe: false },
    message: {
      extendedTextMessage: { text: '1', contextInfo: { stanzaId: 'wamid-1', participant: `${PN}@s.whatsapp.net` } },
    },
  });
  assert.ok(textReply);
  assert.equal(textReply.quotedId, 'wamid-1');

  // A reply to an image carries the id under the image shape, not the text one.
  const imageReply = normalizeInbound({
    key: { remoteJid: `${PN}@s.whatsapp.net`, fromMe: false },
    message: { imageMessage: { mimetype: 'image/jpeg', contextInfo: { stanzaId: 'wamid-2' } } },
  });
  assert.ok(imageReply);
  assert.equal(imageReply.quotedId, 'wamid-2');

  const plain = normalizeInbound({
    key: { remoteJid: `${PN}@s.whatsapp.net`, fromMe: false },
    message: { conversation: 'oi' },
  });
  assert.ok(plain);
  assert.equal(plain.quotedId, null);
});

test('a group message collects the participant identities', () => {
  const record = normalizeInbound({
    key: {
      remoteJid: `${GROUP}@g.us`,
      participant: `${LID}@lid`,
      participantAlt: `${PN}@s.whatsapp.net`,
      fromMe: false,
    },
    message: { conversation: 'oi' },
  });
  assert.ok(record);
  assert.equal(record.group, true);
  assert.deepEqual(record.senderIdentities, [LID, PN]);
  assert.deepEqual(record.chatIdentities, [GROUP]);
});

test('identitiesOf dedups and ignores empty values', () => {
  assert.deepEqual(identitiesOf(`${LID}@lid`, `${LID}@lid`, '', undefined, `${PN}@s.whatsapp.net`), [LID, PN]);
});

test('a route matching any identity authorizes the sender', () => {
  const snapshot = resolveConfig({ routes: [{ jid: PN, preset: 'alpha' }] });
  const route = routeForAny(snapshot, [LID, PN]);
  assert.equal(route?.preset, 'alpha');
  assert.equal(route?.user, PN, 'the session must be keyed by the number the configuration names');
  assert.equal(routeForAny(snapshot, [LID]), null);
  assert.equal(routeForAny(snapshot, [LID, '5599999999999'])?.preset, undefined, 'an unmatched pair falls through to the default');
});

test('the default preset still applies when no identity matches a route', () => {
  const snapshot = resolveConfig({ routes: [], defaultDmPreset: 'fallback' });
  assert.equal(routeForAny(snapshot, [LID])?.preset, 'fallback');
});

test('a group sender may match through any identity', () => {
  const snapshot = resolveConfig({
    routes: [],
    groupsText: `${GROUP}@g.us=chat-group|mention|${PARTNER_PN}`,
  });
  const group = snapshot.groupByUser.get(GROUP);
  assert.equal(anyGroupSenderAllowed(group, [PARTNER_LID, PARTNER_PN]), true);
  assert.equal(anyGroupSenderAllowed(group, [PARTNER_LID]), false);
});

test('the decision turns a LID message into a turn keyed by the number', () => {
  const snapshot = resolveConfig({
    routes: [{ jid: PN, preset: 'alpha' }],
    quietFrom: '00:00',
    quietTo: '00:00',
  });
  const decision = decideInbound({
    snapshot,
    kind: 'dm',
    chatUser: LID,
    senderUser: LID,
    chatIdentities: [LID],
    senderIdentities: [LID, PN],
    ownUser: OWN,
    text: 'oi',
  });
  assert.equal(decision.action, 'turn');
  assert.equal(decision.preset, 'alpha');
  assert.equal(decision.routeUser, PN);
});

test('a group is authorized through its configured identity and refuses a stranger', () => {
  const snapshot = resolveConfig({
    routes: [{ jid: PN, preset: 'alpha' }],
    groupJid: `${GROUP}@g.us`,
    groupPreset: 'chat-group',
    groupSenders: [PN, PARTNER_PN],
    quietFrom: '00:00',
    quietTo: '00:00',
  });
  const allowed = decideInbound({
    snapshot,
    kind: 'group',
    chatUser: GROUP,
    senderUser: PARTNER_LID,
    chatIdentities: [GROUP],
    senderIdentities: [PARTNER_LID, PARTNER_PN],
    ownUser: OWN,
    text: 'oi',
    mentioned: [OWN],
  });
  assert.equal(allowed.action, 'turn');
  const stranger = decideInbound({
    snapshot,
    kind: 'group',
    chatUser: GROUP,
    senderUser: LID,
    chatIdentities: [GROUP],
    senderIdentities: [LID],
    ownUser: OWN,
    text: 'oi',
    mentioned: [OWN],
  });
  assert.equal(stranger.action, 'ignore');
  assert.match(stranger.reason, /sender is not authorized/);
});
