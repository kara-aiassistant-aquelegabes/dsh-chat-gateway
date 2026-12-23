/**
 * The bundled chat-gateway skill, exposed as a skill provider.
 *
 * The file is read on catalog lookup and cached by mtime, so editing
 * skill/SKILL.md changes the skill on the next turn without a reinstall. A
 * missing or malformed file publishes nothing and leaves the plugin working.
 */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readService } from './host.js';

/** Provider name used to label the skill. */
export const PROVIDER_NAME = 'chat-gateway';

/** A plugin-provided skill ranks below project and user copies. */
const RANK = 600;

/** Bundled skill file resolved from the package root. */
export const SKILL_FILE = new URL('../skill/SKILL.md', import.meta.url);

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
  readonly invocation: { readonly modelInvocable: boolean; readonly userInvocable: boolean };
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
export function parseFrontmatter(raw: unknown): Frontmatter {
  const text = String(raw ?? '');
  if (!text.startsWith('---')) return { data: {}, body: text.trim() };
  const end = text.indexOf('\n---', 3);
  if (end < 0) return { data: {}, body: text.trim() };
  const header = text.slice(3, end);
  const body = text.slice(end + 4).replace(/^\n+/, '');
  const data: Record<string, string> = {};
  for (const line of header.split('\n')) {
    const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line.trim());
    if (match === null) continue;
    const key = match[1];
    const value = match[2];
    if (key === undefined || value === undefined) continue;
    data[key] = value.replace(/^["']|["']$/g, '').trim();
  }
  return { data, body: body.trim() };
}

/** Read and validate one skill file, returning undefined when it cannot publish. */
export function readSkillFile(file: string): SkillFile | undefined {
  let raw: string;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
  const { data, body } = parseFrontmatter(raw);
  const name = (data.name ?? '').trim();
  const description = (data.description ?? '').trim();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || description.length === 0) return undefined;
  return {
    name,
    description,
    ...(data.whenToUse === undefined ? {} : { whenToUse: data.whenToUse }),
    content: body,
  };
}

/** Convert a file URL to a plain path string for the registry. */
export function pathOf(file: string | URL): string {
  if (typeof file === 'string') return file;
  return file.protocol === 'file:' ? fileURLToPath(file) : file.href;
}

/** Build one skill entry with or without its body. */
function skillEntry(skill: SkillFile, path: string, includeContent: boolean): SkillEntryLike {
  return {
    name: skill.name,
    description: skill.description,
    ...(skill.whenToUse === undefined ? {} : { whenToUse: skill.whenToUse }),
    invocation: { modelInvocable: true, userInvocable: true },
    source: 'plugin',
    provider: PROVIDER_NAME,
    rank: RANK,
    path,
    ...(includeContent ? { content: skill.content } : {}),
  };
}

/** Build the provider object `ctx.skills.registerProvider` expects. */
export function createSkillProvider(options: { readonly file: string | URL; readonly logger?: SkillLogger }): SkillProviderLike {
  const { logger } = options;
  const path = pathOf(options.file);
  let cached: { mtimeMs: number; skill: SkillFile | undefined } = { mtimeMs: -1, skill: undefined };

  /** Load the skill when its mtime changed, caching the parsed result. */
  function load(): SkillFile | undefined {
    let mtimeMs = -1;
    try {
      mtimeMs = fs.statSync(path).mtimeMs;
    } catch {
      return undefined;
    }
    if (cached.mtimeMs === mtimeMs) return cached.skill;
    const skill = readSkillFile(path);
    if (skill === undefined) logger?.warn?.(`skill file ${path} is missing a valid name or description`);
    cached = { mtimeMs, skill };
    return skill;
  }

  /** List the bundled skill without its body. */
  async function listSkills(): Promise<SkillEntryLike[]> {
    const skill = load();
    return skill === undefined ? [] : [skillEntry(skill, path, false)];
  }

  /** Return the bundled skill with its body for a direct read. */
  async function getSkill(): Promise<SkillEntryLike | undefined> {
    const skill = load();
    return skill === undefined ? undefined : skillEntry(skill, path, true);
  }

  return { name: PROVIDER_NAME, list: listSkills, get: getSkill };
}

/** Register the bundled skill on the optional skills service. */
export function registerSkill(ctx: SkillContext, log: (text: string) => void): void {
  let mounted = false;
  /** Mount the provider on a scope that has the skills service. */
  const mount = (scope: SkillContext): void => {
    if (mounted) return;
    const skills = scope.skills ?? readService<SkillRegistryLike>(scope, 'skills');
    const registerProvider = skills?.registerProvider;
    if (typeof registerProvider !== 'function' || !skills) return;
    /** Register the provider and return the disposer for the effect. */
    const register = () => {
      try {
        const dispose = registerProvider.call(skills, () => createSkillProvider({ file: SKILL_FILE, logger: { warn: log } }));
        return () => {
          if (typeof dispose === 'function') dispose();
        };
      } catch (error) {
        log(`skill registration failed: ${error instanceof Error ? error.message : String(error)}`);
        return undefined;
      }
    };
    if (typeof scope.effect === 'function') scope.effect(register, 'kara-chat-gateway: skill');
    else register();
    mounted = true;
  };
  if (typeof ctx.inject === 'function') ctx.inject(['skills'], mount);
  else mount(ctx);
}
