/**
 * Registration of the gateway tools on the plugin context.
 *
 * The tools live on this plugin's context, so every session sees them; the
 * bridge is read at call time because a remount replaces it.
 */
import type { AskToolRegistry, ChatBridge, ResolvedConfig } from './types.js';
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
/** Plugin context surface the tool registration reads. */
export interface AskRegistrationContext {
    readonly get?: (name: string) => unknown;
    readonly agents?: AskToolRegistry;
    readonly userQuestions?: UserQuestionsService;
}
/** Options of registerTools. */
export interface RegisterToolsOptions {
    readonly ctx: AskRegistrationContext;
    readonly tools?: ToolRegistryLike | null;
    readonly getBridge: () => ChatBridge | null;
    readonly getSnapshot: () => ResolvedConfig;
    readonly log: (text: string) => void;
}
/** Register the gateway tools on the given tool registry. */
export declare function registerTools({ ctx, tools, getBridge, getSnapshot, log }: RegisterToolsOptions): (() => void) | undefined;
export {};
