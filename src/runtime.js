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

import { installModelSelection } from '@deepseek-ai/dsh-agent';
import { createUserMessage } from '@deepseek-ai/dsh-llm';
import { SessionId } from '@deepseek-ai/dsh-session';
import { defineTool } from '@deepseek-ai/dsh-tools';

const SECTION_ORDER = 450;
const IMAGE_MEDIA_TYPES = new Map([
  ['image/png', 'image/png'],
  ['image/jpeg', 'image/jpeg'],
  ['image/jpg', 'image/jpeg'],
  ['image/webp', 'image/webp'],
  ['image/gif', 'image/gif'],
]);

/** Resolve a supported image media type from a MIME string. */
export function imageMediaType(mime) {
  const normalized = String(mime ?? '').split(';')[0].trim().toLowerCase();
  return IMAGE_MEDIA_TYPES.get(normalized) ?? null;
}

/** Prompt note that tells the model which channel it is answering on. */
export function channelNote({ kind, label }) {
  const who = label ? ` ${label}` : '';
  const lines = [
    'You are answering on WhatsApp, not in the DSH Web interface.',
    `This conversation is a ${kind === 'group' ? 'WhatsApp group' : 'direct WhatsApp chat'}${who}.`,
    'Keep replies short and conversational: no tables, no long markdown blocks, no headings.',
    'WhatsApp renders only *bold*, _italic_ and monospace wrappers.',
  ];
  if (kind === 'group') {
    lines.push('In a group, staying silent is a valid answer. React with the whatsapp_react tool when a short acknowledgement fits better than a reply.');
    lines.push('If the message was not addressed to you, do not reply.');
  }
  lines.push('The person cannot see this DSH interface, so never point at panels, files or tools it cannot open.');
  return lines.join('\n');
}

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
export function createRuntime(ctx, { cwd, sessionPrefix = 'chat', model, log }) {
  const live = new Map();
  const selectionRef = { current: undefined, assembled: undefined };

  const get = (name) => (typeof ctx.get === 'function' ? ctx.get(name) : undefined);

  function resolveModelSelection() {
    if (model?.provider && model?.model) return { provider: model.provider, model: model.model };
    const fallback = get('agentDefaultModel');
    const selection = fallback?.currentSelection?.();
    return selection ?? undefined;
  }

  async function ensureAgent(sessionId, { preset, label, kind, hooks }) {
    const existing = live.get(sessionId);
    if (existing) {
      existing.hooks = hooks;
      return existing;
    }

    const selection = resolveModelSelection();
    const agentOptions = selection === undefined ? undefined : { provider: selection.provider, model: selection.model };
    selectionRef.current = selection;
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
      if (selection !== undefined) installModelSelection(agentCtx, selectionRef);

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
        const wide = [...base, 'bash', 'pwsh', 'write', 'edit', 'str_replace_editor', 'subagent', 'subagent_fork', 'workflow'];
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

    let handle;
    for (let attempt = 0; attempt < 3 && !handle; attempt += 1) {
      try {
        handle = await ctx.agents.resume({ resumeSessionId: SessionId(sessionId), agentOptions, setup });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (!/while it is live|already exists/.test(message)) break;
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }
    if (!handle) {
      handle = await ctx.agents.create({ sessionId: SessionId(sessionId), meta, agentOptions, setup });
    }

    const entry = {
      sessionId,
      preset,
      hooks,
      followup: (message) => handle.agent.followup(message),
      dispose: () => handle.dispose(),
    };
    live.set(sessionId, entry);
    return entry;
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
    ctx.on('session/event', (session, event) => {
      const sessionId = String(session?.header?.id ?? '');
      if (!sessionId.startsWith(`${sessionPrefix}:`)) return;
      callback(sessionId, event);
    });
  }

  return { ensureAgent, destroyAgent, buildUserMessage, onSessionEvent, live };
}
