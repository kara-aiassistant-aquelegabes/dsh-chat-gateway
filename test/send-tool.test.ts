import assert from 'node:assert/strict';
import test from 'node:test';
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools';
import type { AskAgent, AskToolRegistry, SendMessageInput, SendMessageResult } from '../dist/types.js';
import type { SendToolOptions } from '../dist/send-tool.js';

// The tool definition needs the DSH tool package, which the host supplies.
let buildSendTool: ((options: SendToolOptions) => ToolDefinition) | null = null;
let skipReason: string | false = false;
try {
  ({ buildSendTool } = await import('../dist/send-tool.js'));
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
const build = buildSendTool!;

const WEB_SESSION = 'web-session-send-1';
const CHILD_SESSION = 'subagent-child-1';

/** Minimal live agent fixture exposing only the session header the tool reads. */
function liveAgent(sessionId: string): AskAgent {
  return { session: { header: { id: sessionId } } };
}

/** Execute the tool with the minimal run context the tests need. */
function call(
  toolDef: ToolDefinition,
  args: Record<string, unknown>,
  agent: AskAgent | undefined,
  signal: AbortSignal = new AbortController().signal,
): Promise<SendMessageResult> {
  const context = { agent, signal } as unknown as ToolRunContext;
  return toolDef.execute(args, context) as Promise<SendMessageResult>;
}

/** Registry stub with the given roots. */
function rootsRegistry(roots: readonly AskAgent[]): AskToolRegistry {
  return { roots: () => roots };
}

t('the description states the one-way contract, registered targets and quote replies', () => {
  const tool = build({ send: async () => ({ sent: true }) });
  const description = String(tool.description ?? '');
  assert.equal(tool.name, 'whatsapp_send');
  assert.match(description, /one-way WhatsApp message/);
  assert.match(description, /registered/);
  assert.match(description, /never waits for a reply/);
  assert.match(description, /does not open or change a chat session binding/);
  assert.match(description, /quoting this message/);
  assert.match(description, /whatsapp_ask/);
  const params = tool.parameters as { properties?: Record<string, unknown>; required?: string[] };
  assert.ok(params.properties?.jid);
  assert.ok(params.properties?.text);
  assert.deepEqual(params.required, ['jid', 'text']);
});

t('the tool sends the registered arguments with the caller session id', async () => {
  const seen: SendMessageInput[] = [];
  const tool = build({
    send: async (input) => {
      seen.push(input);
      return { sent: true, jid: '5511999999999@s.whatsapp.net' };
    },
  });
  const value = await call(tool, { jid: '5511999999999', text: ' status ok ' }, liveAgent(WEB_SESSION));
  assert.deepEqual(value, { sent: true, jid: '5511999999999@s.whatsapp.net' });
  assert.deepEqual(seen, [{ jid: '5511999999999', text: 'status ok', sessionId: WEB_SESSION }]);
});

t('an empty jid or text and a missing live session are refused before sending', async () => {
  let sent = false;
  const tool = build({
    send: async () => {
      sent = true;
      return { sent: true };
    },
  });
  const agent = liveAgent(WEB_SESSION);
  assert.match((await call(tool, { jid: ' ', text: 'oi' }, agent)).error ?? '', /jid is required/);
  assert.match((await call(tool, { jid: '5511999999999', text: '  ' }, agent)).error ?? '', /text is required/);
  assert.match((await call(tool, { jid: '5511999999999', text: 'oi' }, undefined)).error ?? '', /live session/);
  assert.equal(sent, false);
});

t('a failed send becomes an error result instead of a thrown call', async () => {
  const tool = build({
    send: async () => {
      throw new Error('socket down');
    },
  });
  const value = await call(tool, { jid: '5511999999999', text: 'oi' }, liveAgent(WEB_SESSION));
  assert.equal(value.sent, false);
  assert.match(value.error ?? '', /socket down/);
});

t('a bridge refusal keeps the structured error', async () => {
  const tool = build({ send: async () => ({ sent: false, error: 'jid is not a registered WhatsApp chat' }) });
  const value = await call(tool, { jid: '5511000000000', text: 'oi' }, liveAgent(WEB_SESSION));
  assert.equal(value.sent, false);
  assert.match(value.error ?? '', /not a registered/);
});

t('subagent sends work by default and are refused only when the toggle is off', async () => {
  let calls = 0;
  /** Count one send attempt and report success. */
  const send = async (): Promise<SendMessageResult> => {
    calls += 1;
    return { sent: true };
  };
  const child = liveAgent(CHILD_SESSION);
  const root = liveAgent(WEB_SESSION);
  const enabled = build({ send, subagentsAllowed: () => true, registry: rootsRegistry([]) });
  assert.deepEqual(await call(enabled, { jid: '5511999999999', text: 'oi' }, child), { sent: true });
  const disabled = build({ send, subagentsAllowed: () => false, registry: rootsRegistry([root]) });
  const refused = await call(disabled, { jid: '5511999999999', text: 'oi' }, child);
  assert.equal(refused.sent, false);
  assert.match(refused.error ?? '', /sendInSubagents is off/);
  assert.deepEqual(await call(disabled, { jid: '5511999999999', text: 'oi' }, root), { sent: true });
  const missingRoots = build({ send, subagentsAllowed: () => false, registry: {} });
  assert.match((await call(missingRoots, { jid: '5511999999999', text: 'oi' }, root)).error ?? '', /sendInSubagents is off/);
  assert.equal(calls, 2);
});
