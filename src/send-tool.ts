/**
 * The fire-and-forget WhatsApp send tool.
 *
 * It is registered on the plugin context, so every session sees it unless
 * `sendInSubagents` is off and the caller is a delegated child. A successful
 * send maps its message ids to this session, so a reply quoting the message
 * comes back here instead of the chat's bound session.
 */
import { defineTool } from '@deepseek-ai/dsh-tools';
import type { ToolDefinition } from '@deepseek-ai/dsh-tools';
import type { AskToolRegistry, SendMessageInput, SendMessageResult } from './types.js';

const DESCRIPTION = [
  'Send a one-way WhatsApp message to a chat already registered in the gateway: a direct route, an authorized group, or notifyRoute.',
  'Use this for a notification or status message instead of asking a question; it returns as soon as the socket accepts the message and never waits for a reply.',
  'It does not open or change a chat session binding, and any JID not registered in the gateway is refused without sending.',
  'If the operator replies quoting this message, the reply is delivered to this session; a message without a quote goes to the chat bound session.',
  'Use whatsapp_ask when a decision or answer is needed.',
].join(' ');

/** Options of buildSendTool. */
export interface SendToolOptions {
  /** Deliver the message through the bridge send path. */
  readonly send: (input: SendMessageInput) => Promise<SendMessageResult | null | undefined>;
  /** Live-root check registry used when subagent sends are off. */
  readonly registry?: AskToolRegistry;
  /** Whether delegated child sessions may call the tool. */
  readonly subagentsAllowed?: () => boolean;
  /** Logger for unexpected failures. */
  readonly log?: (text: string) => void;
}

/**
 * Build the whatsapp_send tool definition for the plugin context.
 *
 * @param options the send entry point, the live-root registry, the subagent
 *   policy reader and the logger
 */
export function buildSendTool({
  send,
  registry,
  subagentsAllowed = () => true,
  log = () => {},
}: SendToolOptions): ToolDefinition {
  return defineTool({
    name: 'whatsapp_send',
    description: DESCRIPTION,
    parameters: {
      jid: {
        type: 'string',
        required: true,
        description: 'Phone number in E.164 or full JID of a chat already registered in the gateway.',
      },
      text: {
        type: 'string',
        required: true,
        description: 'Message body. Markdown is adapted to WhatsApp and a long message is split like a normal reply.',
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          sent: { type: 'boolean', required: true },
          jid: { type: 'string' },
          error: { type: 'string' },
        },
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    isConcurrencySafe: () => false,
    async execute(args, exec) {
      /** Build a failure result carrying the model-facing error. */
      const failure = (error: string): SendMessageResult => ({ sent: false, error });
      const agent = exec.agent;
      const sessionId = String(agent?.session?.header?.id ?? '').trim();
      if (!agent || !sessionId) return failure('the call has no live session to send from');
      const jid = String(args?.jid ?? '').trim();
      const text = String(args?.text ?? '').trim();
      if (!jid) return failure('jid is required');
      if (!text) return failure('text is required');
      const allowSubagents = typeof subagentsAllowed === 'function' ? subagentsAllowed() : true;
      if (!allowSubagents) {
        const roots = registry && typeof registry.roots === 'function' ? registry.roots() : null;
        if (!Array.isArray(roots) || !roots.includes(agent)) {
          return failure('delegated child sessions cannot send WhatsApp messages while sendInSubagents is off');
        }
      }
      try {
        const result = await send({ jid, text, sessionId });
        return result ?? failure('the channel is not ready');
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        log(`whatsapp_send failed on ${sessionId}: ${reason}`);
        return failure(`the message could not be sent: ${reason}`);
      }
    },
  });
}
