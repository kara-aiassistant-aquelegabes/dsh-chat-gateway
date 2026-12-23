import type { ToolDefinition } from '@deepseek-ai/dsh-tools';
import type { AskToolRegistry, SendMessageInput, SendMessageResult } from './types.js';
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
export declare function buildSendTool({ send, registry, subagentsAllowed, log, }: SendToolOptions): ToolDefinition;
