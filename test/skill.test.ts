/**
 * The bundled chat-gateway skill: valid frontmatter, provider shape and
 * registration through the optional skills service.
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  PROVIDER_NAME,
  SKILL_FILE,
  createSkillProvider,
  parseFrontmatter,
  pathOf,
  readSkillFile,
  registerSkill,
} from '../dist/skill.js';
import type { SkillContext, SkillEntryLike, SkillProviderLike } from '../dist/skill.js';

test('the bundled skill has valid frontmatter and teaches all three tools', () => {
  const skill = readSkillFile(pathOf(SKILL_FILE));
  assert.ok(skill, 'the shipped skill must parse');
  assert.equal(skill.name, 'chat-gateway');
  assert.ok(skill.description.length > 40);
  assert.match(skill.description, /whatsapp_send/);
  assert.match(skill.description, /whatsapp_ask/);
  assert.match(skill.description, /whatsapp_react/);
  assert.ok(skill.whenToUse && skill.whenToUse.length > 0);
  assert.match(skill.content, /whatsapp_send/);
  assert.match(skill.content, /whatsapp_ask/);
  assert.match(skill.content, /whatsapp_react/);
  assert.match(skill.content, /registered/);
  assert.match(skill.content, /Quoted replies/);
  assert.match(skill.content, /sendInSubagents/);
  assert.match(skill.content, /5511999999999/);
});

test('the provider returns string path and separate list and detail entries', async () => {
  const provider = createSkillProvider({ file: SKILL_FILE });
  const [entry] = await provider.list();
  const detail = await provider.get();
  assert.ok(entry);
  assert.ok(detail);
  assert.equal(provider.name, PROVIDER_NAME);
  assert.equal(entry.provider, PROVIDER_NAME);
  assert.equal(typeof entry.path, 'string');
  assert.ok(entry.path.endsWith('/skill/SKILL.md'));
  assert.equal(entry.content, undefined);
  assert.equal(detail.content?.includes('Chat gateway tools'), true);
  for (const record of [entry, detail]) {
    assert.equal(typeof record.name, 'string');
    assert.equal(typeof record.description, 'string');
    assert.equal(typeof record.source, 'string');
    assert.equal(record.provider, PROVIDER_NAME);
    assert.equal(typeof record.rank, 'number');
    assert.equal(record.invocation.modelInvocable, true);
    assert.equal(record.invocation.userInvocable, true);
    if (record.whenToUse !== undefined) assert.equal(typeof record.whenToUse, 'string');
  }
});

test('a missing or invalid skill file publishes nothing', async () => {
  const missing = createSkillProvider({ file: new URL('../skill/nope.md', import.meta.url) });
  assert.deepEqual(await missing.list(), []);
  assert.equal(await missing.get(), undefined);

  const dir = mkdtempSync(join(tmpdir(), 'chat-gateway-skill-'));
  try {
    const file = join(dir, 'SKILL.md');
    writeFileSync(file, '---\nname: Not A Slug\ndescription: x\n---\nbody\n');
    const invalid = createSkillProvider({ file, logger: { warn() {} } });
    assert.deepEqual(await invalid.list(), []);
    assert.equal(await invalid.get(), undefined);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('parseFrontmatter keeps body text and strips surrounding quotes', () => {
  const parsed = parseFrontmatter('---\nname: x-y\ndescription: "quoted"\nwhenToUse: when needed\n---\n# Title\n');
  assert.equal(parsed.data.name, 'x-y');
  assert.equal(parsed.data.description, 'quoted');
  assert.equal(parsed.data.whenToUse, 'when needed');
  assert.equal(parsed.body, '# Title');
  const plain = parseFrontmatter('  just text\n');
  assert.deepEqual(plain.data, {});
  assert.equal(plain.body, 'just text');
});

test('registerSkill registers the provider in an effect and disposes it', async () => {
  let provider: SkillProviderLike | undefined;
  let effectDispose: (() => void) | undefined;
  let disposed = false;
  const skills = {
    registerProvider(create: () => SkillProviderLike): () => void {
      provider = create();
      return () => {
        disposed = true;
      };
    },
  };
  const ctx: SkillContext = {
    skills,
    effect(callback) {
      const result = callback();
      effectDispose = typeof result === 'function' ? result : undefined;
      return effectDispose;
    },
  };
  registerSkill(ctx, () => {});
  assert.ok(provider);
  assert.equal(provider.name, 'chat-gateway');
  const entries: readonly SkillEntryLike[] = await provider.list();
  assert.equal(entries[0]?.name, 'chat-gateway');
  assert.equal(typeof effectDispose, 'function');
  effectDispose?.();
  assert.equal(disposed, true);
});

test('registerSkill waits for a late skills service through inject', () => {
  let callback: ((scope: SkillContext) => void) | undefined;
  const ctx: SkillContext = {
    inject(_deps, mount) {
      callback = mount;
      return undefined;
    },
  };
  registerSkill(ctx, () => {});
  assert.ok(callback);
  let called = false;
  const scope: SkillContext = {
    skills: {
      registerProvider() {
        called = true;
        return () => {};
      },
    },
    effect(run) {
      run();
      return undefined;
    },
  };
  callback(scope);
  assert.equal(called, true);
});
