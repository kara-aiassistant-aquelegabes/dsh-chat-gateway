/**
 * kara-chat-gateway: an in-process WhatsApp channel for DSH.
 *
 * One Baileys socket lives for the whole process. The form fields are volatile,
 * so the host applies edits without remounting the plugin: this module
 * reconciles the live configuration every couple of seconds and starts, stops
 * or re-pairs the driver accordingly.
 */
import type { SkillRegistryLike } from './skill.js';
import type { ToolRegistryLike, UserQuestionsService } from './tool-registration.js';
import type { WebServerLike } from './models-route.js';
import type { RuntimeContext } from './runtime.js';
import type { DriverStatus } from './types.js';
export { Config } from './config.js';
export declare const name = "kara-chat-gateway";
/** The agents service is the hard dependency; everything else is optional. */
export declare const inject: string[];
/** Plugin context surface the entry point reads. */
export interface PluginContext extends RuntimeContext {
    readonly inject?: (deps: readonly string[], callback: (child: PluginContext) => void) => unknown;
    readonly effect: (callback: () => unknown, label?: string) => unknown;
    readonly tools?: ToolRegistryLike;
    readonly skills?: SkillRegistryLike;
    readonly webServer?: WebServerLike;
    readonly userQuestions?: UserQuestionsService;
}
/** Result returned to the host when the plugin applies. */
export interface ApplyResult {
    readonly enabled: boolean;
    readonly authDir: string;
    readonly status: () => DriverStatus | null;
}
/**
 * Plugin entry.
 * @param ctx cordis context
 * @param rawConfig parsed Config (volatile fields are live references)
 */
export declare function apply(ctx: PluginContext, rawConfig?: unknown): ApplyResult;
