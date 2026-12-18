/**
 * Reaction tool bound to one chat conversation.
 *
 * A short emoji acknowledgement is the alternative to writing a reply, so the
 * tool only reaches the message that triggered the current turn.
 */

import { defineTool } from '@deepseek-ai/dsh-tools';

/** Options that bind the reaction tool to one chat conversation. */
export interface ReactToolOptions {
  /** Deliver one emoji as a reaction to the inbound message. */
  readonly onReact: (emoji: string) => boolean | Promise<boolean>;
  /** Extra guidance appended to the tool description. */
  readonly describe?: string | null;
}

/** Build the reaction tool bound to one conversation. */
export function buildReactTool({ onReact, describe }: ReactToolOptions) {
  return defineTool({
    name: 'whatsapp_react',
    description: `React to the WhatsApp message that triggered this turn with a single emoji instead of writing a reply. ${describe ?? ''}`.trim(),
    parameters: {
      emoji: { type: 'string', required: true, description: 'One emoji, for example 👍, ❤️, 😂 or 🤔.' },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          reacted: { type: 'boolean', description: 'Whether the reaction was delivered.' },
        },
        additionalProperties: false,
      },
      render: (_args, value) => [
        { type: 'text', text: value.reacted ? 'Reaction delivered.' : 'Reaction could not be delivered.' },
      ],
    },
    isConcurrencySafe: () => false,
    execute: async (args) => ({ reacted: Boolean(await onReact(String(args.emoji ?? '').trim())) }),
  });
}
