import type { ToolDefinition } from '@deepseek-ai/dsh-tools';
import type { AskToolOptions } from './types.js';
/** Shape of the result the tool returns to the model. */
export interface AskToolResult {
    answered: boolean;
    selected: string[];
    custom?: string;
    source?: string;
    forward?: string;
    timedOut?: boolean;
    cancelled?: boolean;
    error?: string;
}
/**
 * Build the whatsapp_ask tool definition for the plugin context.
 *
 * @param options the bridge entry point, the session label reader, the
 *   interface escalation, the live-root registry and the logger
 */
export declare function buildAskTool({ ask, describeSession, escalate, registry, log }: AskToolOptions): ToolDefinition;
