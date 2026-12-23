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
/** Parse the small frontmatter subset skill files use. */
export function parseFrontmatter(raw) {
    const text = String(raw ?? '');
    if (!text.startsWith('---'))
        return { data: {}, body: text.trim() };
    const end = text.indexOf('\n---', 3);
    if (end < 0)
        return { data: {}, body: text.trim() };
    const header = text.slice(3, end);
    const body = text.slice(end + 4).replace(/^\n+/, '');
    const data = {};
    for (const line of header.split('\n')) {
        const match = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line.trim());
        if (match === null)
            continue;
        const key = match[1];
        const value = match[2];
        if (key === undefined || value === undefined)
            continue;
        data[key] = value.replace(/^["']|["']$/g, '').trim();
    }
    return { data, body: body.trim() };
}
/** Read and validate one skill file, returning undefined when it cannot publish. */
export function readSkillFile(file) {
    let raw;
    try {
        raw = fs.readFileSync(file, 'utf8');
    }
    catch {
        return undefined;
    }
    const { data, body } = parseFrontmatter(raw);
    const name = (data.name ?? '').trim();
    const description = (data.description ?? '').trim();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || description.length === 0)
        return undefined;
    return {
        name,
        description,
        ...(data.whenToUse === undefined ? {} : { whenToUse: data.whenToUse }),
        content: body,
    };
}
/** Convert a file URL to a plain path string for the registry. */
export function pathOf(file) {
    if (typeof file === 'string')
        return file;
    return file.protocol === 'file:' ? fileURLToPath(file) : file.href;
}
/** Build one skill entry with or without its body. */
function skillEntry(skill, path, includeContent) {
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
export function createSkillProvider(options) {
    const { logger } = options;
    const path = pathOf(options.file);
    let cached = { mtimeMs: -1, skill: undefined };
    /** Load the skill when its mtime changed, caching the parsed result. */
    function load() {
        let mtimeMs = -1;
        try {
            mtimeMs = fs.statSync(path).mtimeMs;
        }
        catch {
            return undefined;
        }
        if (cached.mtimeMs === mtimeMs)
            return cached.skill;
        const skill = readSkillFile(path);
        if (skill === undefined)
            logger?.warn?.(`skill file ${path} is missing a valid name or description`);
        cached = { mtimeMs, skill };
        return skill;
    }
    /** List the bundled skill without its body. */
    async function listSkills() {
        const skill = load();
        return skill === undefined ? [] : [skillEntry(skill, path, false)];
    }
    /** Return the bundled skill with its body for a direct read. */
    async function getSkill() {
        const skill = load();
        return skill === undefined ? undefined : skillEntry(skill, path, true);
    }
    return { name: PROVIDER_NAME, list: listSkills, get: getSkill };
}
/** Register the bundled skill on the optional skills service. */
export function registerSkill(ctx, log) {
    let mounted = false;
    /** Mount the provider on a scope that has the skills service. */
    const mount = (scope) => {
        if (mounted)
            return;
        const skills = scope.skills ?? readService(scope, 'skills');
        const registerProvider = skills?.registerProvider;
        if (typeof registerProvider !== 'function' || !skills)
            return;
        /** Register the provider and return the disposer for the effect. */
        const register = () => {
            try {
                const dispose = registerProvider.call(skills, () => createSkillProvider({ file: SKILL_FILE, logger: { warn: log } }));
                return () => {
                    if (typeof dispose === 'function')
                        dispose();
                };
            }
            catch (error) {
                log(`skill registration failed: ${error instanceof Error ? error.message : String(error)}`);
                return undefined;
            }
        };
        if (typeof scope.effect === 'function')
            scope.effect(register, 'kara-chat-gateway: skill');
        else
            register();
        mounted = true;
    };
    if (typeof ctx.inject === 'function')
        ctx.inject(['skills'], mount);
    else
        mount(ctx);
}
