import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createBridge } from '../src/bridge.js';
import { resolveConfig } from '../src/config.js';
import { readState, setPaused } from '../src/state.js';

// The runtime imports the DSH packages the host supplies at run time. Where
// they are absent (a bare CI runner), these integration cases are skipped
// instead of failing, and the pure suites still cover policy and lifecycle.
let createRuntime = null;
let skipReason = false;
try {
  ({ createRuntime } = await import('../src/runtime.js'));
} catch (error) {
  skipReason = `DSH packages unavailable: ${String(error?.message ?? error).split('\n')[0]}`;
}
const t = skipReason ? (name, fn) => test(name, { skip: skipReason }, fn) : test;

const AUTH = '5511999999999';
const PARTNER = '5511888888888';
const STRANGER = '5511777777777';
const GROUP = '120363000000000000';
const OWN = '5511966666666';

/**
 * Build the whole inbound path with fakes: no socket, no DSH process. The fake
 * agent records followups and composes through a fake setup context, so the
 * runtime and bridge are exercised exactly as they run.
 */
function harness(overrides = {}, options = {}) {
  // `keepStateOf` reuses another harness's credential directory, so a test can
  // rebuild the bridge the way a restart does and still see the stored state.
  const inherited = options.keepStateOf?.authDir;
  const root = inherited ? join(inherited, '..') : mkdtempSync(join(tmpdir(), 'chat-gateway-e2e-'));
  const authDir = join(root, 'whatsapp');
  const sent = [];
  const deleted = [];
  const followups = [];
  const created = [];
  const sections = [];
  const mounts = [];
  const registeredTools = [];
  const restrictions = [];
  const logs = [];
  const listeners = [];
  /** Sessions the fake host holds, keyed by session id. */
  const liveAgents = new Map();
  /** Sessions the fake store knows about, as the durable backend would report them. */
  const storedSessions = [];

  const pluginServices = {
    agentDefaultModel: { currentSelection: () => ({ provider: 'test-provider', model: 'test-model' }) },
    attachments: { saveImage: async () => ({ id: 'attachment-1' }) },
    // The archive set the Web interface writes when a session is hidden.
    workspaceRegistry: { archivedSessionIds: [] },
    sessionPersistence: {
      list: async () => storedSessions.map((header) => ({ header })),
      stat: async (id) => {
        const header = storedSessions.find((entry) => String(entry.id) === String(id));
        return header ? { header } : undefined;
      },
    },
  };
  const agentServices = {
    agentPresets: {
      mount: async (_agentCtx, id) => {
        mounts.push(id);
      },
    },
    systemPrompt: {
      section: (definition) => {
        sections.push(definition);
        return () => {};
      },
    },
    tools: {
      register: (definition) => {
        registeredTools.push(definition.name);
        return () => {};
      },
      restrict: (restriction) => {
        restrictions.push(restriction);
        return () => {};
      },
    },
  };

  const ctx = {
    get: (name) => pluginServices[name],
    on: (event, handler) => {
      if (event === 'session/event') listeners.push(handler);
      return () => {};
    },
    effect: (fn) => fn(() => {}),
    agents: {
      // A session the host already holds, as the Web interface leaves it.
      get: (id) => liveAgents.get(String(id)) ?? undefined,
      roots: () => [...liveAgents.values()],
      currentInitiator: () => undefined,
      resume: async () => {
        throw new Error('session is not persisted');
      },
      create: async (options) => {
        created.push(options);
        if (options.setup) {
          await options.setup({ get: (name) => agentServices[name], on: () => () => {} });
        }
        return {
          agent: { followup: (message) => followups.push({ sessionId: String(options.sessionId), message }) },
          dispose: async () => {},
        };
      },
    },
  };

  const driver = {
    sendText: async (jid, text) => {
      const id = `sent-${sent.length + 1}`;
      sent.push({ jid, text, id });
      return { id };
    },
    deleteMessage: async (jid, key) => {
      deleted.push({ jid, key });
      return true;
    },
    sendReaction: async () => true,
    sendTyping: async () => {},
    sendFile: async () => true,
    leaveGroup: async () => true,
    status: () => ({ connected: true, ownUser: OWN, pairing: false, qr: null }),
  };

  const snapshot = () =>
    resolveConfig({
      enabled: true,
      authDir,
      workspace: '/app/data',
      // The canned replies are asserted in Portuguese below; the default locale
      // is English, so the harness pins the language it tests.
      locale: 'pt-BR',
      // The silence window is covered by the pure suite; here it must not
      // depend on the wall clock, so from === to disables it.
      quietFrom: '00:00',
      quietTo: '00:00',
      routes: [
        { jid: AUTH, preset: 'alpha', label: 'owner' },
        { jid: PARTNER, preset: 'beta' },
      ],
      groupJid: `${GROUP}@g.us`,
      groupPreset: 'chat-group',
      groupMode: 'mention',
      ...overrides,
    });

  const runtime = createRuntime(ctx, {
    cwd: options.cwd ?? '/app/data',
    sessionPrefix: 'chat',
    log: (line) => logs.push(line),
    getSnapshot: snapshot,
  });
  const bridge = createBridge({ getSnapshot: snapshot, runtime, driver, log: (line) => logs.push(line) });
  bridge.wire();

  const cleanup = () => {
    if (inherited) return; // the caller owns a shared directory
    rmSync(root, { recursive: true, force: true });
  };
  return {
    bridge,
    driver,
    sent,
    followups,
    created,
    sections,
    mounts,
    registeredTools,
    restrictions,
    logs,
    listeners,
    liveAgents,
    storedSessions,
    services: pluginServices,
    deleted,
    authDir,
    cleanup,
  };
}

/** Unique message id per call: the bridge filters duplicate deliveries by id. */
let messageSeq = 0;
const nextKey = () => `key-${++messageSeq}`;

const dm = (senderUser, text = 'oi') => ({
  chatJid: `${senderUser}@s.whatsapp.net`,
  group: false,
  chatUser: senderUser,
  senderJid: `${senderUser}@s.whatsapp.net`,
  senderUser,
  text,
  mentioned: [],
  replyToUser: null,
  image: null,
  key: { id: nextKey(), remoteJid: `${senderUser}@s.whatsapp.net`, fromMe: false },
});

const groupMessage = (senderUser, text, extra = {}) => ({
  chatJid: `${GROUP}@g.us`,
  group: true,
  chatUser: GROUP,
  senderJid: `${senderUser}@s.whatsapp.net`,
  senderUser,
  text,
  mentioned: [],
  replyToUser: null,
  image: null,
  key: { id: nextKey(), remoteJid: `${GROUP}@g.us`, fromMe: false },
  ...extra,
});

t('an authorized direct message creates a session with its preset and reaches the agent', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(AUTH, 'olá'));
    assert.equal(h.followups.length, 1);
    assert.equal(h.followups[0].sessionId, `chat:whatsapp:${AUTH}:${AUTH}`);
    assert.equal(h.created.length, 1);
    assert.equal(h.created[0].meta.agentPreset, 'alpha');
    assert.equal(h.created[0].meta.cwd, '/app/data');
    assert.deepEqual(h.mounts, ['alpha']);
    assert.ok(h.sections.some((section) => section.name === 'kara-chat-gateway'));
    assert.ok(h.registeredTools.includes('whatsapp_react'));
    const content = h.followups[0].message.content;
    assert.match(content[0].text, /olá/);
  } finally {
    h.cleanup();
  }
});

t('a stranger gets the refusal line and no session', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(STRANGER, 'oi'));
    assert.equal(h.created.length, 0);
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0].jid, `${STRANGER}@s.whatsapp.net`);
    assert.match(h.sent[0].text, /não autorizado/);
  } finally {
    h.cleanup();
  }
});

t('a group message without a mention costs nothing', async () => {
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

t('a mentioned group message runs with the group preset and loses shell tools', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(groupMessage(AUTH, 'e aí', { mentioned: [OWN] }));
    assert.equal(h.created.length, 1);
    assert.equal(h.created[0].meta.agentPreset, 'chat-group');
    assert.equal(h.followups[0].sessionId, `chat:whatsapp:${GROUP}:group`);
    assert.deepEqual(h.mounts, ['chat-group']);
    const wide = h.restrictions.find((restriction) => (restriction.deny ?? []).includes('bash'));
    assert.ok(wide, 'group restriction must deny bash');
    assert.ok(wide.deny.includes('write'));
  } finally {
    h.cleanup();
  }
});

t('a third party inside the group is ignored even when mentioning the bot', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(groupMessage(STRANGER, 'oi', { mentioned: [OWN] }));
    assert.equal(h.created.length, 0);
    assert.ok(h.logs.some((line) => /sender is not authorized in this group/.test(line)));
  } finally {
    h.cleanup();
  }
});

t('an unauthorized group is left instead of answered', async () => {
  const h = harness({ foreignGroups: 'leave' });
  let left = null;
  h.driver.leaveGroup = async (jid) => {
    left = jid;
    return true;
  };
  try {
    await h.bridge.handleInbound({ ...groupMessage(AUTH, 'oi', { mentioned: [OWN] }), chatUser: '120363000000009999', chatJid: '120363000000009999@g.us' });
    assert.equal(left, '120363000000009999@g.us');
    assert.equal(h.created.length, 0);
  } finally {
    h.cleanup();
  }
});

t('an assistant message is delivered to the chat the inbound message came from', async () => {
  const h = harness();
  try {
    assert.equal(h.listeners.length, 1);
    // The inbound records the JID the reply must use; without it the reply is
    // skipped instead of being sent to a rebuilt and undeliverable JID.
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    h.listeners[0](
      { header: { id: `chat:whatsapp:${AUTH}:${AUTH}` } },
      { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'resposta' }] } } },
    );
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0].jid, `${AUTH}@s.whatsapp.net`);
    assert.equal(h.sent[0].text, 'resposta');
  } finally {
    h.cleanup();
  }
});

t('a session with no inbound JID does not send a reply', async () => {
  const h = harness();
  try {
    h.listeners[0](
      { header: { id: `chat:whatsapp:${AUTH}:${AUTH}` } },
      { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'resposta' }] } } },
    );
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(h.sent.length, 0);
    assert.ok(h.logs.some((line) => /no inbound JID/.test(line)));
  } finally {
    h.cleanup();
  }
});

t('a non-gateway session never reaches WhatsApp', async () => {
  const h = harness();
  try {
    h.listeners[0]({ header: { id: 'some-other-session' } }, { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: 'x' }] } } });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(h.sent.length, 0);
  } finally {
    h.cleanup();
  }
});

t('/pause silences the channel and /resume reopens it', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(AUTH, '/pause'));
    assert.equal(readState(join(h.authDir, '..', 'state.json')).paused, true);
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    assert.equal(h.followups.length, 0);
    assert.ok(h.sent.some((entry) => /Canal pausado/.test(entry.text)));
    await h.bridge.handleInbound(dm(AUTH, '/resume'));
    assert.equal(readState(join(h.authDir, '..', 'state.json')).paused, false);
    await h.bridge.handleInbound(dm(AUTH, 'voltou'));
    assert.equal(h.followups.length, 1);
  } finally {
    h.cleanup();
  }
});

t('the hourly limit stops a second group turn when the limit is one', async () => {
  const h = harness({ maxTurnsPerHour: 1 });
  try {
    await h.bridge.handleInbound(groupMessage(AUTH, 'primeira', { mentioned: [OWN] }));
    await h.bridge.handleInbound(groupMessage(PARTNER, 'segunda', { mentioned: [OWN], key: { id: 'key-3' } }));
    assert.equal(h.followups.length, 1);
    assert.ok(h.logs.some((line) => /hourly limit reached/.test(line)));
  } finally {
    h.cleanup();
  }
});

t('a paused state written before a message survives the process that wrote it', async () => {
  const h = harness();
  try {
    setPaused(join(h.authDir, '..', 'state.json'), true);
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    assert.equal(h.followups.length, 0);
  } finally {
    h.cleanup();
  }
});

t('the refusal line comes from the configuration', async () => {
  const h = harness({ messageRefusal: 'Quem e voce?' });
  try {
    await h.bridge.handleInbound(dm(STRANGER, 'oi'));
    assert.equal(h.created.length, 0);
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0].text, 'Quem e voce?');
  } finally {
    h.cleanup();
  }
});

t('strangers set to ignore keeps the chat silent', async () => {
  const h = harness({ strangers: 'ignore' });
  try {
    await h.bridge.handleInbound(dm(STRANGER, 'oi'));
    assert.equal(h.created.length, 0);
    assert.equal(h.sent.length, 0);
  } finally {
    h.cleanup();
  }
});

t('the ping template fills the variables and masks the number', async () => {
  const h = harness({ messagePing: 'st=%connected_status% n=%owned_number% p=%preset%' });
  try {
    await h.bridge.handleInbound(dm(AUTH, '/ping'));
    assert.equal(h.sent.length, 1);
    assert.equal(h.sent[0].text, 'st=sim n=*********6666 p=alpha');
  } finally {
    h.cleanup();
  }
});

t('an unknown command renders its own template', async () => {
  const h = harness({ messageUnknownCommand: 'não conheço %command%, use /help' });
  try {
    await h.bridge.handleInbound(dm(AUTH, '/xpto agora'));
    assert.equal(h.sent[0].text, 'não conheço /xpto, use /help');
  } finally {
    h.cleanup();
  }
});

t('a duplicated delivery is answered once', async () => {
  const h = harness();
  try {
    const message = dm(AUTH, 'oi');
    await h.bridge.handleInbound(message);
    await h.bridge.handleInbound({ ...message });
    assert.equal(h.followups.length, 1, 'the second delivery must not start a turn');
    assert.ok(h.logs.some((line) => /duplicate delivery/.test(line)));
  } finally {
    h.cleanup();
  }
});

t('the same text under a different message id is also one turn', async () => {
  const h = harness();
  try {
    // WhatsApp can deliver one message twice, addressed once by the linked
    // identity and once by the phone number, which changes the id but not the text.
    await h.bridge.handleInbound(dm(AUTH, 'teste duplicado'));
    await h.bridge.handleInbound(dm(AUTH, 'teste duplicado'));
    assert.equal(h.followups.length, 1);
    assert.ok(h.logs.some((line) => /duplicate content/.test(line)));
  } finally {
    h.cleanup();
  }
});

t('the same reply text reaches the chat once', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const jid = `${AUTH}@s.whatsapp.net`;
    const event = {
      type: 'assistant/message',
      data: { message: { content: [{ type: 'text', text: 'mesma resposta' }] } },
    };
    // Two sessions can answer the same chat when one is owned by the host; both
    // events carry the same session here, which is the narrowest form of the race.
    h.listeners[0]({ header: { id: `chat:whatsapp:${AUTH}:${AUTH}` } }, event);
    h.listeners[0]({ header: { id: `chat:whatsapp:${AUTH}:${AUTH}` } }, event);
    await new Promise((resolve) => setImmediate(resolve));
    const delivered = h.sent.filter((entry) => entry.jid === jid && entry.text === 'mesma resposta');
    assert.equal(delivered.length, 1, 'the second identical answer must be suppressed');
    assert.ok(h.logs.some((line) => /outbound duplicate/.test(line)));
  } finally {
    h.cleanup();
  }
});

t('/new moves the chat to a different session id', async () => {
  const h = harness();
  try {
    await h.bridge.handleInbound(dm(AUTH, 'primeira'));
    const first = String(h.created.at(-1).sessionId);
    await h.bridge.handleInbound(dm(AUTH, '/new'));
    await h.bridge.handleInbound(dm(AUTH, 'segunda'));
    const second = String(h.created.at(-1).sessionId);
    assert.notEqual(second, first, 'the second message must open a new session');
    assert.ok(second.startsWith(first), 'the new id keeps the chat identity');

    // The rotated id is durable: a rebuilt bridge (a restart) resumes it.
    const rebuilt = harness({}, { keepStateOf: h });
    try {
      await rebuilt.bridge.handleInbound(dm(AUTH, 'depois do restart'));
      assert.equal(String(rebuilt.created.at(-1).sessionId), second, 'the restart resumes the rotated session');
    } finally {
      rebuilt.cleanup();
    }
  } finally {
    h.cleanup();
  }
});

t('/model lists the allowed models and switches this chat', async () => {
  const h = harness({ allowedModelsText: 'prov-1/model-a\nprov-1/model-b' });
  try {
    await h.bridge.handleInbound(dm(AUTH, '/model'));
    assert.match(h.sent[0].text, /1\. prov-1\/model-a/);
    assert.match(h.sent[0].text, /2\. prov-1\/model-b/);

    await h.bridge.handleInbound(dm(AUTH, '/model 2'));
    assert.match(h.sent[1].text, /prov-1\/model-b/);

    // The agent is bound to a model at creation, so the next message rebuilds it.
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const last = h.created.at(-1);
    assert.deepEqual(last.agentOptions, { provider: 'prov-1', model: 'model-b' });
  } finally {
    h.cleanup();
  }
});

t('/model refuses a model outside the allowed list', async () => {
  const h = harness({ allowedModelsText: 'prov-1/model-a' });
  try {
    await h.bridge.handleInbound(dm(AUTH, '/model prov-9/outro'));
    assert.match(h.sent[0].text, /not in the allowed list|trocar/i);
    assert.equal(h.created.length, 0, 'no agent is rebuilt on a refusal');
  } finally {
    h.cleanup();
  }
});

/**
 * A fake agent the host holds for a session: a live write handle in the Web
 * interface looks exactly like this from inside the process.
 */
function hostAgent(sessionId, { cwd = '/app/data' } = {}) {
  const followups = [];
  const state = { disposed: 0 };
  const agent = {
    session: { header: { id: sessionId, cwd } },
    ctx: { on: () => () => {}, get: () => undefined },
    followup: (message) => followups.push(message),
    dispose: async () => {
      state.disposed += 1;
    },
  };
  return { agent, followups, state };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

t('a session the host already holds is reused instead of resumed or rebuilt', async () => {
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

t('an adopted entry is dropped when the host lets the agent go', async () => {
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

t('a group the operator did not list stays with the host', async () => {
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

t('a listed group takes the session back and the log says why', async () => {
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

t('a question from another session is answered in the chat without opening a turn', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    // The route has to have written once: that chat is where the question lands.
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    assert.equal(h.followups.length, 1);

    const pending = h.bridge.ask({
      sessionId: 'web-session-1',
      question: 'Publico o release?',
      options: [{ label: 'Sim' }, { label: 'Não' }],
      session: 'tarefa longa',
    });
    await tick();
    const question = h.sent.at(-1);
    assert.equal(question.jid, `${AUTH}@s.whatsapp.net`);
    assert.match(question.text, /Publico o release\?/);
    assert.match(question.text, /tarefa longa/);

    await h.bridge.handleInbound({ ...dm(AUTH, '1'), quotedId: question.id });
    const answer = await pending;

    assert.deepEqual(answer, { answered: true, selected: ['Sim'], custom: '', source: 'whatsapp' });
    assert.equal(h.followups.length, 1, 'the answer never becomes a chat turn');
    assert.match(h.sent.at(-1).text, /Anotado: Sim/);
  } finally {
    h.cleanup();
  }
});

t('an answer with free text becomes the custom answer', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const pending = h.bridge.ask({ sessionId: 'web-session-2', question: 'Qual o nome?' });
    await tick();
    await h.bridge.handleInbound({ ...dm(AUTH, 'pode ser amanhã'), quotedId: h.sent.at(-1).id });
    assert.deepEqual(await pending, { answered: true, selected: [], custom: 'pode ser amanhã', source: 'whatsapp' });
  } finally {
    h.cleanup();
  }
});

t('a question nobody answers is revoked and reported as timed out', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const answer = await h.bridge.ask({ sessionId: 'web-session-3', question: 'q', timeoutMinutes: 0.001 });
    assert.equal(answer.answered, false);
    assert.equal(answer.timedOut, true);
    // The chat must not keep an option list nobody can answer any more.
    assert.equal(h.deleted.length, 1);
    assert.equal(h.deleted[0].jid, `${AUTH}@s.whatsapp.net`);
    assert.match(h.deleted[0].key.id, /^sent-/);
    // The question text stays the last thing sent: no expiry notice in the chat.
    assert.match(h.sent.at(-1).text, /Responda com o número/);
  } finally {
    h.cleanup();
  }
});

t('cancelling the turn drops the question and revokes the message', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: 'web-session-4', question: 'q', signal: controller.signal });
    await tick();
    controller.abort();
    const answer = await pending;
    assert.equal(answer.cancelled, true);
    // A cancelled turn leaves no option list behind for an answer to land nowhere.
    assert.equal(h.deleted.length, 1);
  } finally {
    h.cleanup();
  }
});

t('the turn that asked sends one summary and keeps the reply in the interface', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: 'web-session-5', question: 'q', session: 'release 0.4.0', signal: controller.signal });
    await tick();

    const emit = (event) => h.listeners[0]({ header: { id: 'web-session-5' } }, event);
    const before = h.sent.length;
    emit({
      type: 'assistant/message',
      seq: 1,
      data: { message: { content: [{ type: 'text', text: 'Vou rodar a suíte antes de publicar.' }] } },
    });
    await tick();
    assert.equal(h.sent.length, before, 'nothing leaves the interface while the turn runs');

    emit({
      type: 'assistant/message',
      seq: 2,
      data: {
        message: {
          content: [{ type: 'text', text: 'Explicação longa que fica no DSH web.\n\nResumo: pin atualizado e release publicado.' }],
        },
      },
    });
    emit({ type: 'turn/end', seq: 3 });
    await tick();

    const summary = h.sent.at(-1);
    assert.equal(summary.text, ['*release 0.4.0*', 'pin atualizado e release publicado.', '', 'O resto está no DSH web.'].join('\n'));
    assert.equal(h.sent.filter((entry) => /Explicação longa/.test(entry.text)).length, 0, 'the long reply never reaches the chat');
    assert.match(h.logs.join('\n'), /summary from web-session-5 .*\(block, withheld=true\)/);

    // After the turn ends the session stops reporting: a new text goes nowhere.
    emit({ type: 'assistant/message', seq: 4, data: { message: { content: [{ type: 'text', text: 'depois' }] } } });
    await tick();
    assert.equal(h.sent.at(-1).text, summary.text);

    controller.abort();
    await pending;
  } finally {
    h.cleanup();
  }
});

t('without a summary block the chat gets a cut reply with a pointer', async () => {
  const h = harness({ notifyRoute: AUTH, summaryMaxChars: 120 });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: 'web-session-7', question: 'q', signal: controller.signal });
    await tick();

    const emit = (event) => h.listeners[0]({ header: { id: 'web-session-7' } }, event);
    const long = `${'detalhe '.repeat(80)}fim.`;
    emit({ type: 'assistant/message', seq: 1, data: { message: { content: [{ type: 'text', text: long }] } } });
    emit({ type: 'turn/end', seq: 2 });
    await tick();

    const text = h.sent.at(-1).text;
    assert.match(text, /O resto está no DSH web/);
    assert.ok(text.length < 220, `expected a cut summary, got ${text.length} chars`);
    assert.match(h.logs.join('\n'), /\(digest, withheld=true\)/);

    controller.abort();
    await pending;
  } finally {
    h.cleanup();
  }
});

t('bridgeReply full keeps the whole reply going to the chat', async () => {
  const h = harness({ notifyRoute: AUTH, bridgeReply: 'full' });
  try {
    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: 'web-session-8', question: 'q', signal: controller.signal });
    await tick();

    h.listeners[0]({ header: { id: 'web-session-8' } }, {
      type: 'assistant/message',
      seq: 1,
      data: { message: { content: [{ type: 'text', text: 'resposta inteira' }] } },
    });
    await tick();
    assert.match(h.sent.at(-1).text, /resposta inteira/);

    controller.abort();
    await pending;
  } finally {
    h.cleanup();
  }
});

t('/sessions lists this chat own sessions and the ones the gateway did not name', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    h.storedSessions.push({ id: 'session-aaaa1111-bbbb', createdAt: Date.now() - 60000, cwd: '/app/data' });
    h.storedSessions.push({ id: 'session-cccc2222-dddd', createdAt: Date.now(), cwd: '/app/data' });
    // Another number's conversation must never appear in this list.
    h.storedSessions.push({ id: `chat:whatsapp:${PARTNER}:${PARTNER}`, createdAt: Date.now(), cwd: '/app/data' });
    // A session from another workspace is not openable here.
    h.storedSessions.push({ id: 'session-eeee3333-ffff', createdAt: Date.now(), cwd: '/tmp/elsewhere' });

    await h.bridge.handleInbound(dm(AUTH, '/sessions'));
    const text = h.sent.at(-1).text;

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

t('/set-session by number binds the chat and off returns it to the chat id', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const target = `session-1234abcd-9999`;
    h.storedSessions.push({ id: target, createdAt: Date.now(), cwd: '/app/data' });
    // The host holds it, the way the Web interface does while a session is open.
    const host = hostAgent(target);
    h.liveAgents.set(target, host.agent);

    await h.bridge.handleInbound(dm(AUTH, '/sessions'));
    await h.bridge.handleInbound(dm(AUTH, '/set-session 1'));
    assert.match(h.sent.at(-1).text, new RegExp(`Sessão alterada para ${target}`));

    // The next message runs in that session instead of the chat one.
    await h.bridge.handleInbound(dm(AUTH, 'continuando o trabalho'));
    assert.equal(host.followups.length, 1, 'the bound session receives the message');

    await h.bridge.handleInbound(dm(AUTH, '/set-session off'));
    assert.match(h.sent.at(-1).text, new RegExp(`chat:whatsapp:${AUTH}:${AUTH}`));
    await h.bridge.handleInbound(dm(AUTH, 'volta ao chat'));
    assert.equal(h.followups.at(-1).sessionId, `chat:whatsapp:${AUTH}:${AUTH}`, 'the chat session takes it back');
  } finally {
    h.cleanup();
  }
});

t('/set-session last binds the session that asked here', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const target = 'session-5555aaaa-last';
    h.storedSessions.push({ id: target, createdAt: Date.now(), cwd: '/app/data' });
    h.liveAgents.set(target, hostAgent(target).agent);

    await h.bridge.handleInbound(dm(AUTH, 'oi'));
    const controller = new AbortController();
    const pending = h.bridge.ask({ sessionId: target, question: 'q', signal: controller.signal });
    await tick();
    await h.bridge.handleInbound({ ...dm(AUTH, '1'), quotedId: h.sent.at(-1).id });
    await pending;
    controller.abort();

    await h.bridge.handleInbound(dm(AUTH, '/set-session last'));
    assert.match(h.sent.at(-1).text, new RegExp(`Sessão alterada para ${target}`));
  } finally {
    h.cleanup();
  }
});

t('/set-session refuses an id it cannot open', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    // Known to the store, but from another workspace.
    h.storedSessions.push({ id: 'session-9999zzzz-0000', createdAt: Date.now(), cwd: '/tmp/elsewhere' });
    await h.bridge.handleInbound(dm(AUTH, '/set-session session-9999zzzz-0000'));
    assert.match(h.sent.at(-1).text, /Não encontrei a sessão session-9999zzzz-0000/);

    // A number without a fresh /sessions menu is refused as stale.
    await h.bridge.handleInbound(dm(AUTH, '/set-session 3'));
    assert.match(h.sent.at(-1).text, /Não encontrei a sessão #3/);
  } finally {
    h.cleanup();
  }
});

t('a binding works when the session group differs from the configured workspace', async () => {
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

    assert.match(h.sent.at(-1).text, new RegExp(`Sessão alterada para ${own}`));
    assert.doesNotMatch(h.logs.join('\n'), /refused/);
  } finally {
    h.cleanup();
  }
});

t('/sessions leaves out a session archived in the interface', async () => {
  const h = harness({ notifyRoute: AUTH });
  try {
    const live = 'session-live0001-aaaa';
    const archived = 'session-hidden02-bbbb';
    h.storedSessions.push({ id: live, createdAt: Date.now(), cwd: '/app/data' });
    h.storedSessions.push({ id: archived, createdAt: Date.now() - 1000, cwd: '/app/data' });
    h.services.workspaceRegistry.archivedSessionIds = [archived];

    await h.bridge.handleInbound(dm(AUTH, '/sessions'));
    const text = h.sent.at(-1).text;

    assert.match(text, /live0001/, 'the visible session is listed');
    assert.doesNotMatch(text, /hidden02/, 'an archived session is not listed');

    // And it cannot be bound by id either: the operator hid it on purpose.
    await h.bridge.handleInbound(dm(AUTH, `/set-session ${archived}`));
    assert.match(h.sent.at(-1).text, /Não encontrei a sessão session-hidden02-bbbb/);
  } finally {
    h.cleanup();
  }
});

t('without a notify route the question is refused with a reason', async () => {
  const h = harness();
  try {
    const answer = await h.bridge.ask({ sessionId: 'web-session-6', question: 'q' });
    assert.equal(answer.answered, false);
    assert.match(answer.error, /notifyRoute is empty/);
    assert.equal(h.sent.length, 0);
  } finally {
    h.cleanup();
  }
});
