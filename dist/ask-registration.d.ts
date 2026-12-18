/**
 * Registration of the whatsapp_ask tool on the plugin context.
 *
 * The tool lives on this plugin's context, so every session sees it; the
 * bridge is read at call time because a remount replaces it.
 */
import type { AskToolRegistry, ChatBridge } from './types.js';
/** Tool registry surface the plugin registers against. */
export interface ToolRegistryLike {
    register?(tool: unknown): unknown;
}
/** One answer item returned by the interface question service. */
interface UserQuestionAnswerItem {
    readonly selected?: readonly string[] | null;
    readonly custom?: string | null;
}
/** Answer payload returned by the interface question service. */
interface UserQuestionsAnswer {
    readonly answers?: readonly UserQuestionAnswerItem[] | null;
}
/** Interface question service that shows the Web answer card. */
export interface UserQuestionsService {
    ask?(input: unknown): Promise<UserQuestionsAnswer | null | undefined> | UserQuestionsAnswer | null | undefined;
}
/** Plugin context surface the ask registration reads. */
export interface AskRegistrationContext {
    readonly get?: (name: string) => unknown;
    readonly agents?: AskToolRegistry;
    readonly userQuestions?: UserQuestionsService;
}
/** Options of registerAskTool. */
export interface RegisterAskToolOptions {
    readonly ctx: AskRegistrationContext;
    readonly tools?: ToolRegistryLike | null;
    readonly getBridge: () => ChatBridge | null;
    readonly log: (text: string) => void;
}
/** Register the whatsapp_ask tool on the given tool registry. */
export declare function registerAskTool({ ctx, tools, getBridge, log }: RegisterAskToolOptions): unknown;
export {};
