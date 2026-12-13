/**
 * The DSH side of the bridge: one live agent per chat session, composed with
 * the preset the route assigns, plus the two channel-specific additions (a
 * system-prompt note and the reaction tool).
 *
 * Everything here was checked against DSH 0.2.1: `agents.create` /
 * `agents.resume` accept `{ sessionId | resumeSessionId, meta, agentOptions,
 * setup }`, `agentPresets.mount(ctx, id)` binds a named preset,
 * `systemPrompt.section({ name, order, text })` is scope-filtered, and
 * `tools.register(defineTool(...))` / `tools.restrict({ deny })` act on the
 * calling agent scope.
 */

import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { installModelSelection } from '@deepseek-ai/dsh-agent';
import { createUserMessage } from '@deepseek-ai/dsh-llm';
import { SessionId } from '@deepseek-ai/dsh-session';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { channelNote, imageMediaType } from './notes.js';
import { parseGatewaySessionId } from './keys.js';

export { channelNote, imageMediaType };

const SECTION_ORDER = 450;

/** Build the reaction tool bound to one conversation. */
export function buildReactTool({ onReact, describe }) {
  return defineTool({
    name: 'whatsapp_react',
    description: `React to the WhatsApp message that triggered this turn with a single emoji instead of writing a reply. ${describe ?? ''}`.trim(),
    parameters: {
      emoji: { type: 'string', required: true, description: 'One emoji, for example 👍, ❤️, 😂 or 🤔.' },
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          reacted: { type: 'boolean', description: 'Whether the reaction was delivered.' },
        },
        additionalProperties: false,
      },
      render: (_args, value) => [{ type: 'text', text: value.reacted ? 'Reaction delivered.' : 'Reaction could not be delivered.' }],
    },
    isConcurrencySafe: () => false,
    execute: async (args) => ({ reacted: Boolean(await onReact(String(args.emoji ?? '').trim())) }),
  });
}

/**
 * Create the runtime that owns one live agent per chat session.
 *
 * @param {object} ctx cordis context of the plugin
 */
export function createRuntime(ctx, { cwd, sessionPrefix = 'chat', model, log, workspacePath, getSnapshot }) {
  const live = new Map();
  const selectionRef = { current: undefined, assembled: undefined };
  const listeners = new Set();
  const highestSeq = new Map();
  /** In-flight agent creations, so a duplicated delivery cannot race itself. */
  const pending = new Map();

  /**
   * Deliver one session event to every listener, once.
   *
   * A session publishes into the context that owns its agent, which is the
   * `agents` service and not this plugin, so the plugin-level subscription alone
   * never fires. The agent's own context is subscribed as well, and the sequence
   * number keeps a doubled delivery from answering twice.
   */
  function publish(sessionId, event) {
    const seq = typeof event?.seq === 'number' ? event.seq : undefined;
    if (seq !== undefined) {
      if (seq <= (highestSeq.get(sessionId) ?? -1)) return;
      highestSeq.set(sessionId, seq);
    }
    for (const listener of listeners) {
      try {
        listener(sessionId, event);
      } catch (error) {
        log(`session listener failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  ctx.on('session/event', (session, event) => {
    // Every session is published, not only the chat ones: a session that asked
    // the operator on WhatsApp reports its turn to that chat, and its id belongs
    // to no chat. The bridge decides what to do with an unknown id.
    const sessionId = String(session?.header?.id ?? '');
    if (!sessionId) return;
    publish(sessionId, event);
  });

  const get = (name) => (typeof ctx.get === 'function' ? ctx.get(name) : undefined);

  /** What the host would use with no plugin policy at all. */
  function hostDefault() {
    if (model?.provider && model?.model) return { provider: model.provider, model: model.model };
    const fallback = get('agentDefaultModel');
    const selection = fallback?.currentSelection?.();
    return selection ? { provider: selection.provider, model: selection.model } : null;
  }

  /**
   * The models the host serves, grouped by provider. Empty when the `llm`
   * service is unavailable, and the page falls back to a text field then.
   */
  async function listModels() {
    const llm = get('llm');
    if (!llm?.listProviders || !llm?.listModels) return [];
    const providers = llm.listProviders() ?? [];
    const catalog = [];
    for (const entry of providers) {
      const provider = typeof entry === 'string' ? entry : entry?.provider ?? entry?.id;
      if (!provider) continue;
      let models = [];
      try {
        models = (await llm.listModels(provider)) ?? [];
      } catch (error) {
        log(`listing models for ${provider} failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      catalog.push({
        provider: String(provider),
        models: models
          .map((item) => (typeof item === 'string' ? item : item?.id ?? item?.model))
          .filter((id) => typeof id === 'string' && id.length > 0)
          .map(String),
      });
    }
    return catalog;
  }

  /** Workspace a session has to belong to before the gateway can open it. */
  function sessionWorkspace() {
    return cwd ?? process.cwd();
  }

  /**
   * Sessions archived in the Web interface.
   *
   * The archive set is registry-global and means "hidden from every grouping
   * surface", so a chat offering one of those as a binding would contradict the
   * interface the operator already used to hide it. Reading the getter per call
   * keeps the filter current without a subscription.
   */
  function archivedSessions() {
    const registry = get('workspaceRegistry');
    const list = registry?.archivedSessionIds;
    return new Set((Array.isArray(list) ? list : []).map((id) => String(id)));
  }

  /** Title DSH shows for a live session, when there is one. */
  function titleOf(agent) {
    if (!agent?.session) return '';
    try {
      const current = ctx.get?.('sessionTitle')?.get?.(agent.session);
      return String(typeof current === 'string' ? current : current?.title ?? '').trim();
    } catch {
      return '';
    }
  }

  /**
   * Sessions a chat may be bound to, newest first.
   *
   * The store is workspace-scoped and a session carries the cwd it was created
   * with, so anything from another directory is dropped here instead of failing
   * at the first message. Subagent children, fork seeds and sessions the operator
   * archived in the interface are left out: a chat bound to one of those would be
   * talking to a fragment or to something already hidden on purpose.
   *
   * @param {{ limit?: number }} [options]
   * @returns {Promise<{id: string, createdAt: number, alive: boolean, title: string}[]>}
   */
  async function listSessions({ limit = 8 } = {}) {
    const persistence = get('sessionPersistence');
    if (!persistence?.list) return [];
    let snapshots = [];
    try {
      snapshots = (await persistence.list()) ?? [];
    } catch (error) {
      log(`listing sessions failed: ${error instanceof Error ? error.message : String(error)}`);
      return [];
    }
    const wanted = resolve(sessionWorkspace());
    const archived = archivedSessions();
    const rows = [];
    for (const snapshot of snapshots) {
      const header = snapshot?.header ?? {};
      const id = String(header.id ?? '');
      if (!id) continue;
      if (header.cwd && resolve(String(header.cwd)) !== wanted) continue;
      if (header.origin === 'subagent') continue;
      if (header.isSeeded) continue;
      if (archived.has(id)) continue;
      const agent = ctx.agents?.get?.(SessionId(id)) ?? null;
      rows.push({ id, createdAt: Number(header.createdAt) || 0, alive: Boolean(agent), title: titleOf(agent) });
    }
    rows.sort((left, right) => right.createdAt - left.createdAt);
    const size = Math.max(1, Math.floor(Number(limit) || 8));
    return rows.slice(0, size);
  }

  /**
   * Header of one stored session, for validating a binding before it is written.
   *
   * A session carries the working directory it was created in, and the gateway
   * can only open one from the directory it runs in (`sessionGroup` when set,
   * `workspace` otherwise). Anything else is answered as unknown here, instead
   * of failing at the first message with the host's workspace refusal. An
   * archived session is answered the same way: the operator hid it from every
   * grouping surface, so a chat must not bring it back.
   */
  async function statSession(id) {
    const persistence = get('sessionPersistence');
    if (!persistence?.stat || !id) return null;
    try {
      const snapshot = await persistence.stat(SessionId(String(id)));
      if (!snapshot?.header) return null;
      const stored = snapshot.header.cwd ?? null;
      if (stored && resolve(String(stored)) !== resolve(sessionWorkspace())) return null;
      const settled = String(snapshot.header.id ?? id);
      if (archivedSessions().has(settled)) return null;
      return { id: settled, cwd: stored };
    } catch {
      return null;
    }
  }

  async function ensureAgent(sessionId, options) {
    const existing = live.get(sessionId);
    if (existing) {
      // An adopted entry points at the host's agent, which the host may dispose
      // on its own. A stale entry would swallow every message from then on, so
      // it is dropped and rebuilt from the stored session.
      const stillLive = !existing.adopted || ctx.agents?.get?.(SessionId(existing.sessionId)) === existing.agent;
      if (stillLive) {
        existing.hooks = options.hooks;
        return existing;
      }
      live.delete(sessionId);
      live.delete(existing.sessionId);
      log(`the host released session ${existing.sessionId}; reopening it`);
    }
    // Two deliveries of the same chat must not both create an agent: one wins,
    // the other gets "session already exists" and used to crash the process.
    const running = pending.get(sessionId);
    if (running) {
      const entry = await running;
      entry.hooks = options.hooks;
      return entry;
    }
    const creation = createAgentEntry(sessionId, options).finally(() => pending.delete(sessionId));
    pending.set(sessionId, creation);
    return creation;
  }

  async function createAgentEntry(sessionId, { preset, label, kind, hooks, selection: wanted, title, titleFor }) {
    const selection = wanted?.provider && wanted?.model ? { provider: wanted.provider, model: wanted.model } : hostDefault();
    const agentOptions = selection ? { provider: selection.provider, model: selection.model } : undefined;
    selectionRef.current = selection ?? undefined;
    selectionRef.assembled = undefined;

    const setup = async (agentCtx) => {
      const presets = agentCtx.get?.('agentPresets');
      if (preset && presets?.mount) {
        try {
          await presets.mount(agentCtx, preset);
        } catch (error) {
          log(`preset "${preset}" could not be mounted: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      if (selection) installModelSelection(agentCtx, selectionRef);

      const prompt = agentCtx.get?.('systemPrompt');
      if (prompt?.section) {
        prompt.section({ name: 'kara-chat-gateway', order: SECTION_ORDER, text: channelNote({ kind, label }) });
      }

      const tools = agentCtx.get?.('tools');
      if (tools?.register && hooks?.react) {
        tools.register(buildReactTool({ onReact: hooks.react, describe: kind === 'group' ? 'Use it instead of a reply when a short reaction is enough.' : '' }));
      }
      if (tools?.restrict) {
        // A group runs without shell or file writes. `restrict` refuses names
        // the catalog does not know, so a wider list falls back to the base one
        // instead of breaking the agent.
        const base = ['ask_user_question', 'present'];
        const wide = [
          ...base,
          'bash',
          'pwsh',
          'write',
          'edit',
          'str_replace_editor',
          'subagent',
          'subagent_fork',
          'workflow',
          // A question one person answers must not be posted in a group, so the
          // channel's own ask tool is refused there too.
          'whatsapp_ask',
        ];
        const wanted = kind === 'group' ? wide : base;
        try {
          tools.restrict({ deny: wanted });
        } catch (error) {
          try {
            tools.restrict({ deny: base });
          } catch {
            /* nothing to restrict */
          }
          log(`tool restriction fell back to the base list: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
    };

    const meta = { cwd: cwd ?? process.cwd() };
    if (preset) meta.agentPreset = preset;

    // Resume first: the session usually exists after a restart. The errors are
    // logged because the previous version swallowed them and then failed on
    // create with "session already exists", which took the whole process down.
    const CONFLICT = /already owned|already exists|cannot be grouped/i;
    const MISSING = /not found|no stored|does not exist/i;
    /** Whether the handle below came from a create rather than a resume. */
    let createdNow = false;

    /**
     * A session carries the cwd it was created with. DSH validates the workspace
     * membership and the agent scope against it, so a session created before the
     * working directory changed cannot be reused: it refuses to join the tab and
     * its turns end with no output. Such a session is treated like a stuck one and
     * the chat continues on a fresh id.
     */
    function cwdMismatch(handle) {
      const stored = handle?.agent?.session?.header?.cwd;
      const wanted = cwd ?? process.cwd();
      if (typeof stored !== 'string' || stored.length === 0) return null;
      if (resolve(stored) === resolve(wanted)) return null;
      return stored;
    }

    /**
     * The agent the host already holds for this session, when it is safe to use.
     *
     * The Web interface keeps the write handle of the session it restored, and a
     * second `resume` for the same id is refused as already owned. The agent
     * behind that handle is reachable in-process, so the chat keeps the same
     * session instead of moving to `#2`: the entry drives the host agent and
     * never disposes it.
     *
     * A group is adopted only when the operator listed it in `adoptGroupsText`.
     * The host agent carries the tool set of the preset it was created with, and
     * the gateway's own group restriction does not reach it, so the risk is the
     * operator's to accept.
     */
    function adoptable(id) {
      const registry = ctx.agents;
      if (typeof registry?.get !== 'function') return null;
      let agent;
      try {
        agent = registry.get(SessionId(id));
      } catch (error) {
        log(`session ${id} could not be looked up for adoption: ${error instanceof Error ? error.message : String(error)}`);
        return null;
      }
      if (!agent) return null;
      if (String(agent?.session?.header?.id ?? '') !== id) return null;
      const stored = cwdMismatch(agent);
      if (stored) {
        log(`session ${id} is live but was created in ${stored}; the chat keeps its own session`);
        return null;
      }
      const parsed = parseGatewaySessionId(id, sessionPrefix);
      if (parsed?.kind === 'group') {
        const allowed = getSnapshot?.()?.adoptGroups;
        if (!(allowed instanceof Set) || !allowed.has(parsed.channel)) {
          log(`group session ${id} is with the host; list the group in adoptGroupsText to take it back`);
          return null;
        }
        log(`group session ${id} adopted from the host with its own tool set (authorized by adoptGroupsText)`);
        return agent;
      }
      log(`session ${id} adopted from the host (already live)`);
      return agent;
    }

    /** One attempt to open an agent on an exact session id. */
    async function openAgent(id) {
      try {
        const resumed = await ctx.agents.resume({ resumeSessionId: SessionId(id), agentOptions, setup });
        const stored = cwdMismatch(resumed);
        if (stored) {
          await resumed.dispose().catch(() => {});
          throw new Error(`session ${id} cannot be grouped under ${cwd}: it was created in ${stored}`);
        }
        return resumed;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (CONFLICT.test(message)) {
          log(`resume ${id} failed: ${message}`);
          throw error;
        }
        // A rotated id has no stored session yet, which is the normal path, not a
        // failure worth a scary line.
        log(MISSING.test(message) ? `session ${id} does not exist yet; creating it` : `resume ${id} failed: ${message}`);
      }
      try {
        const created = await ctx.agents.create({ sessionId: SessionId(id), meta, agentOptions, setup });
        createdNow = true;
        return created;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        log(`create ${id} failed: ${message}`);
        if (CONFLICT.test(message)) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          return ctx.agents.resume({ resumeSessionId: SessionId(id), agentOptions, setup });
        }
        throw error;
      }
    }

    let handle;
    // The id the agent actually ended up on, which differs from the requested one
    // when the stored session is stuck. The workspace tab, the title and the event
    // routing all have to follow this, not the id we asked for.
    let effectiveId = sessionId;
    // The host's own agent, when this entry borrows one instead of owning it.
    let adopted = null;
    try {
      adopted = adoptable(sessionId);
    } catch (error) {
      log(`adoption check for ${sessionId} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (adopted) {
      handle = { agent: adopted, dispose: async () => {} };
    } else {
      try {
        handle = await openAgent(sessionId);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!CONFLICT.test(message)) throw error;
        // The stored session is stuck: a write handle nobody released, usually
        // after a crash mid-turn. It cannot be reopened in this process, so the
        // chat continues on a fresh one instead of refusing every message.
        for (let attempt = 2; attempt <= 4 && !handle; attempt += 1) {
          const fallbackId = `${sessionId}#${attempt}`;
          try {
            handle = await openAgent(fallbackId);
            effectiveId = fallbackId;
            log(`session ${sessionId} is stuck (${message}); continuing on ${fallbackId}`);
          } catch (next) {
            const reason = next instanceof Error ? next.message : String(next);
            log(`fallback ${fallbackId} failed: ${reason}`);
            if (!CONFLICT.test(reason)) throw next;
          }
        }
        if (!handle) throw error;
      }
    }

    // The session publishes into the context that owns the agent. Subscribing
    // there is what actually delivers the assistant text; the plugin-level
    // subscription stays as the fallback for a host that forwards it.
    const stopAgentEvents = handle.agent?.ctx?.on?.('session/event', (_session, event) => {
      publish(sessionId, event);
    });
    handle.agent?.ctx?.on?.('agent/error', (payload) => {
      const reason = payload?.error;
      log(`agent error on ${sessionId}: ${reason instanceof Error ? reason.message : String(reason)}`);
    });

    // Name the session before the first message settles a title from its text.
    // A session that already has a title keeps it, so a rename done by hand in the
    // session list survives a resume. The title carries the id the agent landed
    // on, not the one we asked for.
    ensureSessionTitle(handle.agent, typeof titleFor === 'function' ? titleFor(effectiveId) : title, createdNow);

    // Put the session in its workspace tab. DSH groups the session list by
    // Workspace, and a session created in-process belongs to none, so it would
    // sit in "ungrouped" until somebody dragged it by hand. The tab has to be the
    // one the agent landed on: attaching the requested id grouped the old session
    // and left the new one ungrouped.
    await attachWorkspace(effectiveId);

    const entry = {
      // The id the agent actually runs on. When a stuck session pushes the chat to
      // `#2`, this is `#2`, and everything keyed by session has to use it: the
      // reply target, the title and the workspace tab.
      sessionId: effectiveId,
      requestedId: sessionId,
      preset,
      hooks,
      // Set when the entry borrows the host's agent, so teardown leaves it alone
      // and a host disposal is noticed on the next message.
      adopted: Boolean(adopted),
      agent: handle.agent,
      followup: (message) => handle.agent.followup(message),
      dispose: async () => {
        if (typeof stopAgentEvents === 'function') stopAgentEvents();
        // The host owns an adopted agent: this entry only borrowed it.
        if (adopted) return;
        await handle.dispose();
      },
    };
    live.set(sessionId, entry);
    if (effectiveId !== sessionId) live.set(effectiveId, entry);
    return entry;
  }

  /**
   * Attach a session to the workspace tab it should appear in, creating the
   * workspace when that path is not registered yet. A failure here is cosmetic,
   * so it is logged and never thrown.
   */
  /**
   * Give the session its explicit title, then push it to disk.
   *
   * DSH names a session from its first user message, so a chat starting with "oi"
   * would be listed as "oi". The title service pins an explicit title instead.
   * A session that already has one keeps it on resume, which is what preserves a
   * rename done by hand in the session list.
   *
   * The title is a session event, so it has to reach the stored log before the
   * sidebar rebuilds its list: without the durability barrier the session shows as
   * "Untitled" until it is opened, and opening it folds the event that names it.
   */
  function ensureSessionTitle(agent, text, isNew) {
    const service = get('sessionTitle');
    const session = agent?.session;
    if (!service?.rename || !session || !text) return;
    try {
      const current = service.get?.(session);
      const existing = String(typeof current === 'string' ? current : current?.title ?? '').trim();
      if (existing.length > 0 && !isNew) return;
      service.rename(session, text);
      log(`session ${session.id} named "${text}"`);
    } catch (error) {
      log(`session ${session.id} could not be renamed: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    const persistence = get('sessionPersistence');
    if (persistence?.flushAll) {
      Promise.resolve()
        .then(() => persistence.flushAll())
        .catch((error) => log(`title flush failed: ${error instanceof Error ? error.message : String(error)}`));
    }
  }

  async function attachWorkspace(sessionId) {
    const target = String(workspacePath ?? '').trim();
    if (!target) {
      log('no workspace path configured; the chat sessions stay ungrouped');
      return;
    }
    // The host registers this service as `workspaceRegistry`; `workspaces` is kept
    // as a fallback for a host that renames it. Asking the wrong name returned
    // undefined and the attach vanished without a line in the log.
    const workspaces = get('workspaceRegistry') ?? get('workspaces');
    if (!workspaces?.resolveByPath || !workspaces?.create) {
      log('the workspace registry is unavailable; the chat sessions stay ungrouped');
      return;
    }
    try {
      // The workspace path has to exist on disk: resolving and creating both
      // canonicalize it, and a missing directory makes the attach fail silently.
      try {
        mkdirSync(target, { recursive: true });
      } catch (error) {
        log(`workspace directory ${target} could not be created: ${error instanceof Error ? error.message : String(error)}`);
      }
      const existing = await workspaces.resolveByPath(target);
      const workspace = existing ?? (await workspaces.create(target));
      // The attach reads the stored session header to validate the cwd, and a
      // session created a moment ago may not be listed yet. Retry briefly.
      let attached = false;
      let lastError;
      for (let attempt = 0; attempt < 4 && !attached; attempt += 1) {
        try {
          await workspace.attachSession(sessionId);
          attached = true;
        } catch (error) {
          lastError = error;
          const message = error instanceof Error ? error.message : String(error);
          if (!/holds no such session|no cwd|not found/i.test(message)) throw error;
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }
      if (!attached) throw lastError;
      if (!existing) log(`created the workspace tab ${target} for the chat sessions`);
      log(`session ${sessionId} attached to the workspace tab ${target}`);
    } catch (error) {
      log(`workspace attach for ${sessionId} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async function destroyAgent(sessionId) {
    const entry = live.get(sessionId);
    if (!entry) return false;
    live.delete(sessionId);
    try {
      await entry.dispose();
    } catch (error) {
      log(`disposing ${sessionId} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    return true;
  }

  async function saveImage(media) {
    const mediaType = imageMediaType(media.mime);
    if (!mediaType) return null;
    const attachments = get('attachments');
    if (!attachments?.saveImage) return null;
    try {
      return await attachments.saveImage({ data: media.data, mediaType, name: 'whatsapp-image' });
    } catch (error) {
      log(`image could not be stored: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  }

  async function buildUserMessage(text, media) {
    const content = [{ type: 'text', text }];
    if (media?.kind === 'image' && media.data) {
      const ref = await saveImage(media);
      if (ref) content.push({ type: 'image', attachment: ref });
      else content[0] = { type: 'text', text: `${text}\n[image received but not attached]`.trim() };
    } else if (media?.kind) {
      content[0] = { type: 'text', text: `${text}\n[${media.kind} received; only images are passed through]`.trim() };
    }
    return createUserMessage({ content, source: { kind: 'user' } });
  }

  function onSessionEvent(callback) {
    listeners.add(callback);
    return () => listeners.delete(callback);
  }

  return { ensureAgent, destroyAgent, buildUserMessage, onSessionEvent, live, hostDefault, listModels, listSessions, statSession };
}
