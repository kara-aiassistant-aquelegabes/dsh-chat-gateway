/**
 * Live chat agents: composition, adoption, workspace attach and user messages.
 *
 * One entry per chat session, with the preset mounted, the channel prompt note
 * and the reaction tool registered, and the event feed wired back to the
 * runtime's bridge listeners.
 */

import { mkdirSync } from 'node:fs';
import { installModelSelection } from '@deepseek-ai/dsh-agent';
import type { Agent, AgentOptions } from '@deepseek-ai/dsh-agent';
import { createUserMessage } from '@deepseek-ai/dsh-llm';
import type { ContentBlock, UserMessage } from '@deepseek-ai/dsh-llm';
import { SessionId } from '@deepseek-ai/dsh-session';
import { tunables } from '../config-loader.js';
import { channelNote, imageMediaType } from '../notes.js';
import { openSession } from './open.js';
import { buildReactTool } from './react-tool.js';
import { ensureSessionTitle } from './sessions.js';
import type { RuntimeAgentContext, RuntimeAgentSetup, RuntimeCreateMeta, RuntimeDeps } from '../runtime.js';
import type {
  AgentEntry,
  AgentEvent,
  ChatHooks,
  EnsureAgentOptions,
  InboundMedia,
  ModelSelection,
  SessionEvent,
} from '../types.js';

/** Preset mounting service exposed on an agent scope. */
interface AgentPresetsService {
  mount?(agentCtx: unknown, preset: string): Promise<unknown> | unknown;
}

/** System prompt service exposed on an agent scope. */
interface SystemPromptService {
  section?(input: { readonly name: string; readonly order: number; readonly text: string }): unknown;
}

/** Tool registry exposed on an agent scope. */
interface ToolsService {
  register?(tool: unknown): unknown;
  restrict?(restriction: { readonly deny: readonly string[] }): unknown;
}

/** Attachment store that persists downloaded images. */
interface AttachmentsService {
  saveImage?(input: { readonly data: Buffer; readonly mediaType: string; readonly name: string }): Promise<unknown> | unknown;
}

/** Workspace registry surface used to group chat sessions. */
interface WorkspaceLike {
  attachSession(sessionId: string): Promise<unknown> | unknown;
}

/** Registry that resolves and creates workspace tabs. */
interface WorkspaceRegistryService {
  resolveByPath(path: string): Promise<WorkspaceLike | null | undefined> | WorkspaceLike | null | undefined;
  create(path: string): Promise<WorkspaceLike> | WorkspaceLike;
}

/** Event source on a host agent scope. */
interface AgentEventSource {
  on?(event: string, listener: (...args: unknown[]) => void): unknown;
}

/** Read the agent-scoped event source, when the host agent exposes one. */
function agentEventSource(agent: Agent): AgentEventSource | null {
  const ctx = (agent as unknown as { readonly ctx?: unknown }).ctx;
  if (ctx === null || typeof ctx !== 'object') return null;
  return ctx as AgentEventSource;
}

/** Normalize one host event to the loose session-event shape the bridge reads. */
function asSessionEvent(event: unknown): SessionEvent {
  if (event === null || typeof event !== 'object') return {};
  return event as SessionEvent;
}

/** Read the error carried by one agent/error payload. */
function errorReason(payload: unknown): unknown {
  if (payload === null || typeof payload !== 'object') return undefined;
  return (payload as { readonly error?: unknown }).error;
}

/** Restrict the tools a chat session may call, falling back to the base list. */
function restrictTools(tools: ToolsService, kind: EnsureAgentOptions['kind'], log: (text: string) => void): void {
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
    tools.restrict?.({ deny: wanted });
  } catch (error) {
    try {
      tools.restrict?.({ deny: base });
    } catch {
      /* nothing to restrict */
    }
    log(`tool restriction fell back to the base list: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Build the unpublished setup callback that composes one agent's scoped world. */
function buildSetup(
  deps: RuntimeDeps,
  config: {
    readonly preset?: string;
    readonly label?: string;
    readonly kind: EnsureAgentOptions['kind'];
    readonly hooks?: ChatHooks;
    readonly selection: ModelSelection | null;
  },
): RuntimeAgentSetup {
  const { preset, label, kind, hooks, selection } = config;
  return async (agentCtx: RuntimeAgentContext): Promise<void> => {
    const presets = agentCtx.get?.('agentPresets') as AgentPresetsService | undefined;
    if (preset && presets?.mount) {
      try {
        await presets.mount(agentCtx, preset);
      } catch (error) {
        deps.log(`preset "${preset}" could not be mounted: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (selection) installModelSelection(agentCtx as unknown as Parameters<typeof installModelSelection>[0]);

    const prompt = agentCtx.get?.('systemPrompt') as SystemPromptService | undefined;
    if (prompt?.section) {
      prompt.section({
        name: 'kara-chat-gateway',
        order: tunables.runtime.sectionOrder,
        text: channelNote({ kind, label }),
      });
    }

    const tools = agentCtx.get?.('tools') as ToolsService | undefined;
    if (tools?.register && hooks?.react) {
      tools.register(
        buildReactTool({
          onReact: hooks.react,
          describe: kind === 'group' ? 'Use it instead of a reply when a short reaction is enough.' : '',
        }),
      );
    }
    if (tools?.restrict) restrictTools(tools, kind, deps.log);
  };
}

/** Subscribe to the agent's own event feed and report errors under the chat id. */
export function subscribeAgentEvents(deps: RuntimeDeps, sessionId: string, agent: Agent): unknown {
  const source = agentEventSource(agent);
  const stopAgentEvents = source?.on?.('session/event', (_session: unknown, event: unknown) => {
    deps.publish(sessionId, asSessionEvent(event));
  });
  source?.on?.('agent/error', (payload: unknown) => {
    const reason = errorReason(payload);
    deps.log(`agent error on ${sessionId}: ${reason instanceof Error ? reason.message : String(reason)}`);
  });
  return stopAgentEvents;
}

/**
 * Attach a session to the workspace tab it should appear in, creating the
 * workspace when that path is not registered yet. Failures are logged only.
 */
export async function attachWorkspace(deps: RuntimeDeps, sessionId: string): Promise<void> {
  const target = String(deps.workspacePath ?? '').trim();
  if (!target) {
    deps.log('no workspace path configured; the chat sessions stay ungrouped');
    return;
  }
  const registry =
    deps.get<WorkspaceRegistryService>('workspaceRegistry') ?? deps.get<WorkspaceRegistryService>('workspaces');
  if (!registry || typeof registry.resolveByPath !== 'function' || typeof registry.create !== 'function') {
    deps.log('the workspace registry is unavailable; the chat sessions stay ungrouped');
    return;
  }
  try {
    try {
      mkdirSync(target, { recursive: true });
    } catch (error) {
      deps.log(`workspace directory ${target} could not be created: ${error instanceof Error ? error.message : String(error)}`);
    }
    const existing = await registry.resolveByPath(target);
    const workspace = existing ?? (await registry.create(target));
    let attached = false;
    let lastError: unknown;
    for (let attempt = 0; attempt < tunables.runtime.attachRetries && !attached; attempt += 1) {
      try {
        await workspace.attachSession(sessionId);
        attached = true;
      } catch (error) {
        lastError = error;
        const message = error instanceof Error ? error.message : String(error);
        if (!/holds no such session|no cwd|not found/i.test(message)) throw error;
        await new Promise((resolveDelay) => setTimeout(resolveDelay, tunables.runtime.attachRetryDelayMs));
      }
    }
    if (!attached) throw lastError;
    if (!existing) deps.log(`created the workspace tab ${target} for the chat sessions`);
    deps.log(`session ${sessionId} attached to the workspace tab ${target}`);
  } catch (error) {
    deps.log(`workspace attach for ${sessionId} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Create one live agent entry for a chat session.
 *
 * Adoption of a host-held agent, stuck-session fallback and the final entry
 * (including the event subscription and title) happen here.
 */
export async function createAgentEntry(
  deps: RuntimeDeps,
  sessionId: string,
  { preset, label, kind, hooks, selection: wanted, title, titleFor }: EnsureAgentOptions,
): Promise<AgentEntry> {
  const selection: ModelSelection | null =
    wanted?.provider && wanted?.model ? { provider: wanted.provider, model: wanted.model } : deps.hostDefault();
  const agentOptions: AgentOptions | undefined = selection
    ? { provider: selection.provider, model: selection.model }
    : undefined;
  const setup = buildSetup(deps, { preset, label, kind, hooks, selection });
  const meta: RuntimeCreateMeta = preset
    ? { cwd: deps.cwd ?? process.cwd(), agentPreset: preset }
    : { cwd: deps.cwd ?? process.cwd() };
  const opened = await openSession(sessionId, {
    ctx: deps.ctx,
    cwd: deps.cwd,
    sessionPrefix: deps.sessionPrefix,
    getSnapshot: deps.getSnapshot,
    log: deps.log,
    meta,
    agentOptions,
    setup,
  });
  const { handle, effectiveId, adopted, createdNow } = opened;
  const stopAgentEvents = subscribeAgentEvents(deps, sessionId, handle.agent);
  ensureSessionTitle(deps, handle.agent, typeof titleFor === 'function' ? titleFor(effectiveId) : title, createdNow);
  await attachWorkspace(deps, effectiveId);

  const entry: AgentEntry = {
    sessionId: effectiveId,
    requestedId: sessionId,
    preset,
    hooks,
    adopted,
    agent: handle.agent,
    followup: (message) => handle.agent.followup(message),
    dispose: async () => {
      if (typeof stopAgentEvents === 'function') stopAgentEvents();
      // The host owns an adopted agent: this entry only borrowed it.
      if (adopted) return;
      await handle.dispose();
    },
  };
  deps.live.set(sessionId, entry);
  if (effectiveId !== sessionId) deps.live.set(effectiveId, entry);
  return entry;
}

/** Return the live entry for a chat session, creating it when needed. */
export async function ensureAgent(deps: RuntimeDeps, sessionId: string, options: EnsureAgentOptions): Promise<AgentEntry> {
  const existing = deps.live.get(sessionId);
  if (existing) {
    // An adopted entry points at the host's agent, which the host may dispose
    // on its own; a stale entry is dropped and rebuilt from the stored session.
    const stillLive = !existing.adopted || deps.ctx.agents.get?.(SessionId(existing.sessionId)) === existing.agent;
    if (stillLive) {
      existing.hooks = options.hooks;
      return existing;
    }
    deps.live.delete(sessionId);
    deps.live.delete(existing.sessionId);
    deps.log(`the host released session ${existing.sessionId}; reopening it`);
  }
  // Two deliveries of the same chat must not both create an agent.
  const running = deps.pending.get(sessionId);
  if (running) {
    const entry = await running;
    entry.hooks = options.hooks;
    return entry;
  }
  const creation = createAgentEntry(deps, sessionId, options).finally(() => deps.pending.delete(sessionId));
  deps.pending.set(sessionId, creation);
  return creation;
}

/** Dispose the live entry of one chat session and forget it. */
export async function destroyAgent(deps: RuntimeDeps, sessionId: string): Promise<boolean> {
  const entry = deps.live.get(sessionId);
  if (!entry) return false;
  deps.live.delete(sessionId);
  try {
    await entry.dispose();
  } catch (error) {
    deps.log(`disposing ${sessionId} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  return true;
}

/** Store a downloaded WhatsApp image as a DSH attachment, or null. */
export async function saveImage(deps: RuntimeDeps, media: InboundMedia): Promise<unknown> {
  const mediaType = imageMediaType(media.mime);
  if (!mediaType) return null;
  const attachments = deps.get<AttachmentsService>('attachments');
  if (!attachments?.saveImage) return null;
  try {
    return await attachments.saveImage({ data: media.data, mediaType, name: 'whatsapp-image' });
  } catch (error) {
    deps.log(`image could not be stored: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

/** Build the user message a chat turn receives, attaching an image when possible. */
export async function buildUserMessage(
  deps: RuntimeDeps,
  text: string,
  media?: InboundMedia | null,
): Promise<UserMessage> {
  const content: ContentBlock[] = [{ type: 'text', text }];
  if (media?.kind === 'image' && media.data) {
    const ref = await saveImage(deps, media);
    if (ref) content.push({ type: 'image', attachment: ref } as unknown as ContentBlock);
    else content[0] = { type: 'text', text: `${text}\n[image received but not attached]`.trim() };
  } else if (media?.kind) {
    content[0] = { type: 'text', text: `${text}\n[${media.kind} received; only images are passed through]`.trim() };
  }
  return createUserMessage({ content, source: { kind: 'user' } });
}
