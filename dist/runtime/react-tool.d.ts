/**
 * Reaction tool bound to one chat conversation.
 *
 * A short emoji acknowledgement is the alternative to writing a reply, so the
 * tool only reaches the message that triggered the current turn.
 */
/** Options that bind the reaction tool to one chat conversation. */
export interface ReactToolOptions {
    /** Deliver one emoji as a reaction to the inbound message. */
    readonly onReact: (emoji: string) => boolean | Promise<boolean>;
    /** Extra guidance appended to the tool description. */
    readonly describe?: string | null;
}
/** Build the reaction tool bound to one conversation. */
export declare function buildReactTool({ onReact, describe }: ReactToolOptions): import("@deepseek-ai/dsh-tools").ToolDefinition;
