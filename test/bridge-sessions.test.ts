/**
 * Session management of the bridge: /new, /model, adoption of live host agents,
 * /sessions and /set-session binding, workspace matching and archived sessions.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { AUTH, GROUP, OWN, PARTNER, dm, groupMessage, harness, hostAgent, tick } from './bridge-harness.ts';

test('/new moves the chat to a different session id', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(AUTH, 'primeira'));
    const first = String(h.created.at(-1)!.sessionId);
    await h.bridge.handleInbound(dm(AUTH, '/new'));
    await h.bridge.handleInbound(dm(AUTH, 'segunda'));
    const second = String(h.created.at(-1)!.sessionId);
    assert.notEqual(second, first, 'the second message must open a new session');
    assert.ok(second.startsWith(first), 'the new id keeps the chat identity');

    // The rotated id is durable: a rebuilt bridge (a restart) resumes it.
    const rebuilt = harness({}, { keepStateOf: h });
    try {
      await rebuilt.bridge.handleInbound(dm(AUTH, 'depois do restart'));
      assert.equal(String(rebuilt.created.at(-1)!.sessionId), second, 'the restart resumes the rotated session');
    } finally {
      rebuilt.cleanup();
    }
  } finally {
    h.cleanup();
  }
});

test('/model lists the allowed models and switches this chat', async () => {
  const h = harness({ allowedModelsText: 'prov-1/model-a\nprov-1/model-b' });
  try {
    await h.bridge.handleInbound(dm(AUTH, '/model'));
    assert.match(h.sent[0]!.text, /1\. prov-1\/model-a/);
    assert.match(h.sent[0]!.text, /2\. prov-1\/model-b/);

    await h.bridge.handleInbound(dm(AUTH, '/model 2'));
    assert.match(h.sent[1]!.text, /prov-1\/model-b/);

    // The agent is bound to a model at creation, so the next message rebuilds it.
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const last = h.created.at(-1)!;
    assert.deepEqual(last.agentOptions, { provider: 'prov-1', model: 'model-b' });
  } finally {
    h.cleanup();
  }
});

test('/model refuses a model outside the allowed list', async () => {
  const h = harness({ allowedModelsText: 'prov-1/model-a' });
  try {
    await h.bridge.handleInbound(dm(AUTH, '/model prov-9/outro'));
    assert.match(h.sent[0]!.text, /not in the allowed list|trocar/i);
    assert.equal(h.created.length, 0, 'no agent is rebuilt on a refusal');
  } finally {
    h.cleanup();
  }
});

test('a session the host already holds is reused instead of resumed or rebuilt', async () => {
  const h = harness();
  try {
    const id = `chat:whatsapp:${AUTH}:${AUTH}`;
    const host = hostAgent(id);
    h.liveAgents.set(id, host.agent);

    await h.bridge.handleInbound(dm(AUTH, 'olá'));

    assert.equal(h.created.length, 0, 'no second agent is created');
    assert.equal(host.followups.length, 1, 'the host agent receives the message');
    assert.equal(h.followups.length, 0, 'the gateway own followup list stays empty');

    // A second message reuses the same entry instead of adopting twice.
    await h.bridge.handleInbound(dm(AUTH, 'e agora?'));
    assert.equal(host.followups.length, 2);
    assert.equal(h.created.length, 0);

    // `/new` disposes the gateway entry, never the host agent.
    await h.bridge.handleInbound(dm(AUTH, '/new'));
    assert.equal(host.state.disposed, 0, 'the host keeps its agent');
  } finally {
    h.cleanup();
  }
});

test('an adopted entry is dropped when the host lets the agent go', async () => {
  const h = harness();
  try {
    const id = `chat:whatsapp:${AUTH}:${AUTH}`;
    const host = hostAgent(id);
    h.liveAgents.set(id, host.agent);
    await h.bridge.handleInbound(dm(AUTH, 'olá'));
    assert.equal(host.followups.length, 1);

    // The Web interface drops the session; the next message rebuilds from disk.
    h.liveAgents.delete(id);
    await h.bridge.handleInbound(dm(AUTH, 'de novo'));
    assert.equal(h.created.length, 1, 'a fresh agent is composed');
    assert.match(h.logs.join('\n'), /host released session/);
  } finally {
    h.cleanup();
  }
});

test('a group the operator did not list stays with the host', async () => {
  const h = harness();
  try {
    const id = `chat:whatsapp:${GROUP}:group`;
    h.liveAgents.set(id, hostAgent(id).agent);
    await h.bridge.handleInbound(groupMessage(AUTH, `@${OWN} oi`, { mentioned: [OWN] }));
    assert.equal(h.created.length, 1, 'the chat keeps its own session');
    assert.match(h.logs.join('\n'), /list the group in adoptGroupsText/);
  } finally {
    h.cleanup();
  }
});

test('a listed group takes the session back and the log says why', async () => {
  const h = harness({ adoptGroupsText: `${GROUP}@g.us` });
  try {
    const id = `chat:whatsapp:${GROUP}:group`;
    const host = hostAgent(id);
    h.liveAgents.set(id, host.agent);
    await h.bridge.handleInbound(groupMessage(AUTH, `@${OWN} oi`, { mentioned: [OWN] }));
    assert.equal(h.created.length, 0);
    assert.equal(host.followups.length, 1);
    assert.match(h.logs.join('\n'), /authorized by adoptGroupsText/);
  } finally {
    h.cleanup();
  }
});

test('/sessions lists this chat own sessions and the ones the gateway did not name', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    h.storedSessions.push({ id: 'session-aaaa1111-bbbb', createdAt: Date.now() - 60000, cwd: '/app/data' });
    h.storedSessions.push({ id: 'session-cccc2222-dddd', createdAt: Date.now(), cwd: '/app/data' });
    // Another number's conversation must never appear in this list.
    h.storedSessions.push({ id: `chat:whatsapp:${PARTNER}:${PARTNER}`, createdAt: Date.now(), cwd: '/app/data' });
    // A session from another workspace is not openable here.
    h.storedSessions.push({ id: 'session-eeee3333-ffff', createdAt: Date.now(), cwd: '/tmp/elsewhere' });

    await h.bridge.handleInbound(dm(AUTH, '/sessions'));
    const text = h.sent.at(-1)!.text;

    assert.match(text, /Sessões disponíveis/);
    assert.match(text, new RegExp(`atual: chat:whatsapp:${AUTH}:${AUTH}`));
    assert.match(text, /1\. .*cccc2222/, 'the newest session is first');
    assert.match(text, /2\. .*aaaa1111/);
    assert.doesNotMatch(text, new RegExp(PARTNER), 'another chat session is not listed');
    assert.doesNotMatch(text, /eeee3333/, 'a session from another workspace is not listed');
  } finally {
    h.cleanup();
  }
});

test('/set-session by number binds the chat and off returns it to the chat id', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const target = `session-1234abcd-9999`;
    h.storedSessions.push({ id: target, createdAt: Date.now(), cwd: '/app/data' });
    // The host holds it, the way the Web interface does while a session is open.
    const host = hostAgent(target);
    h.liveAgents.set(target, host.agent);

    await h.bridge.handleInbound(dm(AUTH, '/sessions'));
    await h.bridge.handleInbound(dm(AUTH, '/set-session 1'));
    assert.match(h.sent.at(-1)!.text, new RegExp(`Sessão alterada para ${target}`));

    // The next message runs in that session instead of the chat one.
    await h.bridge.handleInbound(dm(AUTH, 'continuando o trabalho'));
    assert.equal(host.followups.length, 1, 'the bound session receives the message');

    await h.bridge.handleInbound(dm(AUTH, '/set-session off'));
    assert.match(h.sent.at(-1)!.text, new RegExp(`chat:whatsapp:${AUTH}:${AUTH}`));
    await h.bridge.handleInbound(dm(AUTH, 'volta ao chat'));
    assert.equal(h.followups.at(-1)!.sessionId, `chat:whatsapp:${AUTH}:${AUTH}`, 'the chat session takes it back');
  } finally {
    h.cleanup();
  }
});

test('/set-session last binds the session that asked here', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const target = 'session-5555aaaa-last';
    h.storedSessions.push({ id: target, createdAt: Date.now(), cwd: '/app/data' });
    h.liveAgents.set(target, hostAgent(target).agent);

    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: target, question: 'q', signal: controller.signal });
    await tick();
    await h.bridge.handleInbound({ ...dm(AUTH, '1'), quotedId: h.sent.at(-1)!.id });
    await pending;
    controller.abort();

    await h.bridge.handleInbound(dm(AUTH, '/set-session last'));
    assert.match(h.sent.at(-1)!.text, new RegExp(`Sessão alterada para ${target}`));
  } finally {
    h.cleanup();
  }
});

test('/set-session refuses an id it cannot open', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    // Known to the store, but from another workspace.
    h.storedSessions.push({ id: 'session-9999zzzz-0000', createdAt: Date.now(), cwd: '/tmp/elsewhere' });
    await h.bridge.handleInbound(dm(AUTH, '/set-session session-9999zzzz-0000'));
    assert.match(h.sent.at(-1)!.text, /Não encontrei a sessão session-9999zzzz-0000/);

    // A number without a fresh /sessions menu is refused as stale.
    await h.bridge.handleInbound(dm(AUTH, '/set-session 3'));
    assert.match(h.sent.at(-1)!.text, /Não encontrei a sessão #3/);
  } finally {
    h.cleanup();
  }
});

test('a binding works when the session group differs from the configured workspace', async () => {
  // The production shape: `workspace` is /app/data and `sessionGroup` is
  // /app/data/whatsapp, so the runtime runs in the subfolder and every stored
  // session carries it as cwd. Comparing against `workspace` refused every real
  // session, which is what a live test caught.
  const h = harness({ notifyRoute: AUTH, workspace: '/app/data' }, { cwd: '/app/data/whatsapp' });
  try {
    const own = `chat:whatsapp:${AUTH}:${AUTH}`;
    h.storedSessions.push({ id: own, createdAt: Date.now(), cwd: '/app/data/whatsapp' });
    // The host holds the chat session, the way the Web interface can.
    const host = hostAgent(own, { cwd: '/app/data/whatsapp' });
    h.liveAgents.set(own, host.agent);

    await h.bridge.handleInbound(dm(AUTH, '/sessions'));
    await h.bridge.handleInbound(dm(AUTH, '/set-session 1'));

    assert.match(h.sent.at(-1)!.text, new RegExp(`Sessão alterada para ${own}`));
    assert.doesNotMatch(h.logs.join('\n'), /refused/);
  } finally {
    h.cleanup();
  }
});

test('/sessions leaves out a session archived in the interface', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const live = 'session-live0001-aaaa';
    const archived = 'session-hidden02-bbbb';
    h.storedSessions.push({ id: live, createdAt: Date.now(), cwd: '/app/data' });
    h.storedSessions.push({ id: archived, createdAt: Date.now() - 1000, cwd: '/app/data' });
    h.services.workspaceRegistry.archivedSessionIds = [archived];

    await h.bridge.handleInbound(dm(AUTH, '/sessions'));
    const text = h.sent.at(-1)!.text;

    assert.match(text, /live0001/, 'the visible session is listed');
    assert.doesNotMatch(text, /hidden02/, 'an archived session is not listed');

    // And it cannot be bound by id either: the operator hid it on purpose.
    await h.bridge.handleInbound(dm(AUTH, `/set-session ${archived}`));
    assert.match(h.sent.at(-1)!.text, /Não encontrei a sessão session-hidden02-bbbb/);
  } finally {
    h.cleanup();
  }
});
