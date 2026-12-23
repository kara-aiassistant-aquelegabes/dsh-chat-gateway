/** Provider name used to label the skill. */
export declare const PROVIDER_NAME = "chat-gateway";
/** Bundled skill file resolved from the package root. */
export declare const SKILL_FILE: import("url").URL;
/** Parsed frontmatter fields and trimmed body of a skill file. */
export interface Frontmatter {
    readonly data: Record<string, string>;
    readonly body: string;
}
/** One validated skill file. */
export interface SkillFile {
    readonly name: string;
    readonly description: string;
    readonly whenToUse?: string;
    readonly content: string;
}
/** One catalog entry a bundled skill provider returns. */
export interface SkillEntryLike {
    readonly name: string;
    readonly description: string;
    readonly whenToUse?: string;
    readonly invocation: {
        readonly modelInvocable: boolean;
        readonly userInvocable: boolean;
    };
    readonly source: string;
    readonly provider: string;
    readonly rank: number;
    readonly path: string;
    readonly content?: string;
}
/** Provider object registered with the skills service. */
export interface SkillProviderLike {
    readonly name: string;
    list(): Promise<readonly SkillEntryLike[]>;
    get(): Promise<SkillEntryLike | undefined>;
}
/** Skills service surface read through the optional host service. */
export interface SkillRegistryLike {
    registerProvider?(create: () => SkillProviderLike): (() => void) | void;
}
/** Narrow context used to mount the skill provider. */
export interface SkillContext {
    readonly get?: (name: string) => unknown;
    readonly skills?: SkillRegistryLike;
    readonly effect?: (callback: () => (() => void) | void, label?: string) => unknown;
    readonly inject?: (deps: readonly string[], callback: (scope: SkillContext) => void) => unknown;
}
/** Logger surface for a malformed or missing skill file. */
export interface SkillLogger {
    warn?(message: string): void;
}
/** Parse the small frontmatter subset skill files use. */
export declare function parseFrontmatter(raw: unknown): Frontmatter;
/** Read and validate one skill file, returning undefined when it cannot publish. */
export declare function readSkillFile(file: string): SkillFile | undefined;
/** Convert a file URL to a plain path string for the registry. */
export declare function pathOf(file: string | URL): string;
/** Build the provider object `ctx.skills.registerProvider` expects. */
export declare function createSkillProvider(options: {
    readonly file: string | URL;
    readonly logger?: SkillLogger;
}): SkillProviderLike;
/** Register the bundled skill on the optional skills service. */
export declare function registerSkill(ctx: SkillContext, log: (text: string) => void): void;
