/**
 * Group behavior of the bridge: mention policy, sender authorization, foreign
 * group handling, the hourly limit and the group turn restrictions.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTH, GROUP, OWN, PARTNER, STRANGER, groupMessage, harness } from './bridge-harness.ts';

test('a group message without a mention costs nothing', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(groupMessage(AUTH, 'bom dia'));
    assert.equal(h.created.length, 0);
    assert.equal(h.sent.length, 0);
    assert.ok(h.logs.some((line) => /group mode mention: not addressed/.test(line)));
  } finally {
    h.cleanup();
  }
});

test('a mentioned group message runs with the group preset and loses shell tools', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(groupMessage(AUTH, 'e aí', { mentioned: [OWN] }));
    assert.equal(h.created.length, 1);
    assert.equal(h.created[0]!.meta.agentPreset, 'chat-group');
    assert.equal(h.followups[0]!.sessionId, `chat:whatsapp:${GROUP}:group`);
    assert.deepEqual(h.mounts, ['chat-group']);
    const wide = h.restrictions.find((restriction) => (restriction.deny ?? []).includes('bash'));
    assert.ok(wide, 'group restriction must deny bash');
    assert.ok(wide.deny.includes('write'));
  } finally {
    h.cleanup();
  }
});

test('a third party inside the group is ignored even when mentioning the bot', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(groupMessage(STRANGER, 'oi', { mentioned: [OWN] }));
    assert.equal(h.created.length, 0);
    assert.ok(h.logs.some((line) => /sender is not authorized in this group/.test(line)));
  } finally {
    h.cleanup();
  }
});

test('an unauthorized group is left instead of answered', async () => {
  const h = harness({ foreignGroups: 'leave' });
  let left: string | null = null;
  h.driver.leaveGroup = async (jid) => {
    left = jid;
    return true;
  };
  try {
    await h.bridge.handleInbound({
      ...groupMessage(AUTH, 'oi', { mentioned: [OWN] }),
      chatUser: '120363000000009999',
      chatJid: '120363000000009999@g.us',
      chatIdentities: ['120363000000009999'],
    });
    assert.equal(left, '120363000000009999@g.us');
    assert.equal(h.created.length, 0);
  } finally {
    h.cleanup();
  }
});

test('the hourly limit stops a second group turn when the limit is one', async () => {
  const h = harness({ maxTurnsPerHour: 1 });
  try {
    await h.bridge.handleInbound(groupMessage(AUTH, 'primeira', { mentioned: [OWN] }));
    await h.bridge.handleInbound(
      groupMessage(PARTNER, 'segunda', { mentioned: [OWN], key: { id: 'key-3' } }),
    );
    assert.equal(h.followups.length, 1);
    assert.ok(h.logs.some((line) => /hourly limit reached/.test(line)));
  } finally {
    h.cleanup();
  }
});
