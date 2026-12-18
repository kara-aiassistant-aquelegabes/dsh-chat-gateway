import assert from 'node:assert/strict';
import test from 'node:test';
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools';
import type { AskAgent, AskQuestionInput, AskToolOptions, AskToolRegistry, EscalateInput } from '../dist/types.js';
import type { AskToolResult } from '../dist/tools.js';

// The tool definition needs the DSH tool package, which the host supplies.
let buildAskTool: ((options: AskToolOptions) => ToolDefinition) | null = null;
let skipReason: string | false = false;
try {
  ({ buildAskTool } = await import('../dist/tools.js'));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  skipReason = `DSH packages unavailable: ${message.split('\n')[0]}`;
}
const skip = skipReason;
/** Register a test that is skipped when the DSH packages are missing. */
const t: (name: string, fn: () => void | Promise<void>) => void = skip
  ? (name, fn) => {
      test(name, { skip }, fn);
    }
  : (name, fn) => {
      test(name, fn);
    };
/** Build the tool definition from a loaded module; tests are skipped when the import failed. */
const build = buildAskTool!;

const GROUP_SESSION = 'chat:whatsapp:120363000000000000:group';
const WEB_SESSION = '4f4d6b1a-1c2d-4e5f-8a9b-0c1d2e3f4a5b';

/** Minimal live agent fixture exposing only the session header the tool reads. */
function liveAgent(sessionId: string): AskAgent {
  return { session: { header: { id: sessionId } } };
}

/** Registry stub reporting whether the agent is live and a root session. */
function registryFor(agent: AskAgent, { live = true, root = true }: { live?: boolean; root?: boolean } = {}): AskToolRegistry {
  return {
    get: (id) => (live && String(id) === agent.session?.header?.id ? agent : undefined),
    roots: () => (root ? [agent] : []),
  };
}

/** Execute the tool with the minimal run context the tests need. */
function call(
  toolDef: ToolDefinition,
  args: Record<string, unknown>,
  agent: AskAgent,
  signal: AbortSignal = new AbortController().signal,
): Promise<AskToolResult> {
  const context = { agent, signal } as unknown as ToolRunContext;
  return toolDef.execute(args, context) as Promise<AskToolResult>;
}

t('the description names the channel first and separates it from the interface card', () => {
  const tool = build({ ask: async () => ({}) });
  const description = String(tool.description ?? '');
  assert.match(description, /^Send a message to the operator's WhatsApp chat/, description.slice(0, 60));
  assert.match(description, /ask_user_question/);
  assert.match(description, /card here/);
  assert.match(description, /reaches the phone/);
  assert.match(description, /Not available in group chats/);
  assert.match(description, /closing sentence/, 'the closing-sentence convention is stated in the description');
  assert.equal(tool.name, 'whatsapp_ask');
});

t('the tool asks the bridge and returns the answer', async () => {
  const seen: AskQuestionInput[] = [];
  const tool = build({
    ask: async (input) => {
      seen.push(input);
      return { answered: true, selected: ['Sim'], custom: '' };
    },
    describeSession: () => 'tarefa longa',
  });
  const agent = liveAgent(WEB_SESSION);
  const value = await call(tool, { question: 'Publico?', options: [{ label: 'Sim', description: 'agora' }] }, agent);
  assert.deepEqual(value, { answered: true, selected: ['Sim'], custom: '' });
  assert.equal(seen.length, 1);
  assert.equal(seen[0]?.sessionId, WEB_SESSION);
  assert.equal(seen[0]?.session, 'tarefa longa');
  assert.deepEqual(seen[0]?.options, [{ label: 'Sim', description: 'agora' }]);
});

t('a group chat never reaches the operator through this tool', async () => {
  let asked = false;
  const tool = build({
    ask: async () => {
      asked = true;
      return { answered: true, selected: [], custom: '' };
    },
  });
  const value = await call(tool, { question: 'Publico?' }, liveAgent(GROUP_SESSION));
  assert.equal(asked, false);
  assert.match(value.error ?? '', /group chat/);
  assert.deepEqual(value.selected, []);
});

t('a delegated child is refused, like ask_user_question does', async () => {
  const agent = liveAgent(WEB_SESSION);
  const tool = build({
    ask: async () => assert.fail('must not ask'),
    registry: registryFor(agent, { root: false }),
  });
  const value = await call(tool, { question: 'Publico?' }, agent);
  assert.match(value.error ?? '', /delegated child/);
});

t('a session that is not live is refused', async () => {
  const agent = liveAgent(WEB_SESSION);
  const tool = build({ ask: async () => assert.fail('must not ask'), registry: registryFor(agent, { live: false }) });
  const value = await call(tool, { question: 'Publico?' }, agent);
  assert.match(value.error ?? '', /not live/);
});

t('an empty question is refused before anything is sent', async () => {
  const tool = build({ ask: async () => assert.fail('must not ask') });
  const value = await call(tool, { question: '   ' }, liveAgent(WEB_SESSION));
  assert.match(value.error ?? '', /question is required/);
});

t('a failed ask becomes an error result instead of a thrown call', async () => {
  const tool = build({
    ask: async () => {
      throw new Error('socket down');
    },
  });
  const value = await call(tool, { question: 'Publico?' }, liveAgent(WEB_SESSION));
  assert.equal(value.answered, false);
  assert.match(value.error ?? '', /socket down/);
});

t('a timeout result keeps the shape the model reads', async () => {
  const tool = build({ ask: async () => ({ answered: false, timedOut: true }) });
  const value = await call(tool, { question: 'Publico?' }, liveAgent(WEB_SESSION));
  assert.deepEqual(value, { answered: false, selected: [], timedOut: true });
});

t('an expired chat question is handed to the interface and its answer returned', async () => {
  const seen: EscalateInput[] = [];
  const tool = build({
    ask: async () => ({ answered: false, timedOut: true }),
    escalate: async (input) => {
      seen.push(input);
      return { answered: true, selected: ['Sim'], custom: '' };
    },
  });
  const agent = liveAgent(WEB_SESSION);
  const value = await call(tool, { question: 'Publico?', options: [{ label: 'Sim' }] }, agent);
  assert.deepEqual(value, { answered: true, selected: ['Sim'], custom: '' });
  assert.equal(seen.length, 1);
  assert.equal(seen[0]?.question, 'Publico?');
  assert.deepEqual(seen[0]?.options, [{ label: 'Sim' }]);
  assert.equal(seen[0]?.agent, agent);
});

t('a chat answer never reaches the interface', async () => {
  let escalated = false;
  const tool = build({
    ask: async () => ({ answered: true, selected: ['Não'], custom: '' }),
    escalate: async () => {
      escalated = true;
      return null;
    },
  });
  const value = await call(tool, { question: 'Publico?' }, liveAgent(WEB_SESSION));
  assert.equal(escalated, false);
  assert.deepEqual(value, { answered: true, selected: ['Não'], custom: '' });
});

t('a timeout with no interface answerer is reported as a timeout', async () => {
  const tool = build({
    ask: async () => ({ answered: false, timedOut: true }),
    escalate: async () => null,
  });
  const value = await call(tool, { question: 'Publico?' }, liveAgent(WEB_SESSION));
  assert.equal(value.answered, false);
  assert.equal(value.timedOut, true);
  assert.match(value.error ?? '', /interface could not take the question/);
});

t('an answer from the phone carries its source and asks for the summary block', async () => {
  const tool = build({
    ask: async () => ({ answered: true, selected: ['Sim'], custom: '', source: 'whatsapp' }),
  });
  const value = await call(tool, { question: 'Publico?' }, liveAgent(WEB_SESSION));
  assert.equal(value.source, 'whatsapp');
  assert.equal(value.answered, true);
  assert.match(value.forward ?? '', /closing sentence/);
  assert.match(value.forward ?? '', /interface/);
});

t('an answer from the interface card carries source web and no forwarding', async () => {
  const tool = build({
    ask: async () => ({ answered: false, timedOut: true }),
    escalate: async () => ({ answered: true, selected: ['Esperar'], custom: '', source: 'web' }),
  });
  const value = await call(tool, { question: 'Publico?' }, liveAgent(WEB_SESSION));
  assert.equal(value.source, 'web');
  assert.equal(value.answered, true);
  assert.equal(value.forward, undefined, 'nothing is forwarded to a phone that did not answer');
});

t('a failure carries no source and no forwarding', async () => {
  const tool = build({
    ask: async () => {
      throw new Error('socket down');
    },
  });
  const value = await call(tool, { question: 'Publico?' }, liveAgent(WEB_SESSION));
  assert.equal(value.source, undefined);
  assert.equal(value.forward, undefined);
});
