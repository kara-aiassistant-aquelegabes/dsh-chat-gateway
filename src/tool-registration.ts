/**
 * Registration of the gateway tools on the plugin context.
 *
 * The tools live on this plugin's context, so every session sees them; the
 * bridge is read at call time because a remount replaces it.
 */

import { readService } from './host.js';
import { buildSendTool } from './send-tool.js';
import { buildAskTool } from './tools.js';
import type { AskAgent, AskAnswer, AskToolRegistry, ChatBridge, EscalateInput, ResolvedConfig } from './types.js';

/** Tool registry surface the plugin registers against. */
export interface ToolRegistryLike {
  register?(tool: unknown): unknown;
}

/** Session title service read for the asking session's display label. */
interface SessionTitleService {
  get?(session: unknown): string | { readonly title?: unknown } | null | undefined;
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

/** Build the session display label used in the question bubble. */
function buildDescribeSession(ctx: AskRegistrationContext) {
  return (agent: AskAgent): string => {
    const session = agent?.session;
    try {
      const titleService = readService<SessionTitleService>(ctx, 'sessionTitle');
      const current = titleService?.get?.(session);
      const title = String(typeof current === 'string' ? current : current?.title ?? '').trim();
      if (title) return title;
    } catch {
      /* the title service is optional */
    }
    return String(session?.header?.id ?? '').split(':').pop() || 'DSH';
  };
}

/**
 * Hand the expired question to the interface.
 *
 * `ctx.userQuestions` is the same seam `ask_user_question` uses, and the
 * answer UI for it is the Web card. No answerer, or a missing agent, returns
 * null and the tool reports the timeout.
 */
function buildEscalate(ctx: AskRegistrationContext, log: (text: string) => void) {
  return async ({ question, detail, options, multiSelect, agent, signal }: EscalateInput): Promise<AskAnswer | null> => {
    const userQuestions = readService<UserQuestionsService>(ctx, 'userQuestions') ?? ctx.userQuestions;
    const askUser = userQuestions?.ask;
    if (!askUser || !agent) {
      log('the question expired in the chat and userQuestions is unavailable; the turn goes on without it');
      return null;
    }
    try {
      const answer = await userQuestions.ask?.({
        questions: [
          {
            id: 'whatsapp_ask',
            question,
            ...(detail ? { detail } : {}),
            ...(options.length > 0 ? { options } : {}),
            ...(multiSelect ? { multiSelect: true } : {}),
          },
        ],
        agent,
        ...(signal ? { signal } : {}),
      });
      const item = answer?.answers?.[0] ?? { selected: [], custom: '' };
      return { answered: true, selected: [...(item.selected ?? [])], custom: item.custom ?? '', source: 'web' };
    } catch (error) {
      log(`the question could not be handed to the interface: ${error instanceof Error ? error.message : String(error)}`);
      return null;
    }
  };
}

/** Register the gateway tools on the given tool registry. */
export function registerTools({ ctx, tools, getBridge, getSnapshot, log }: RegisterToolsOptions): (() => void) | undefined {
  if (!tools) {
    log('the tool registry is unavailable; whatsapp_ask and whatsapp_send are not registered');
    return undefined;
  }
  const register = tools.register;
  if (!register) {
    log('the tool registry is unavailable; whatsapp_ask and whatsapp_send are not registered');
    return undefined;
  }
  const askDispose = register.call(
    tools,
    buildAskTool({
      ask: (input) => {
        const bridge = getBridge();
        if (!bridge?.ask) {
          return Promise.resolve({ answered: false, selected: [], error: 'the channel is not ready' });
        }
        return bridge.ask(input);
      },
      describeSession: buildDescribeSession(ctx),
      escalate: buildEscalate(ctx, log),
      registry: ctx.agents,
      log,
    }),
  );
  const sendDispose = register.call(
    tools,
    buildSendTool({
      send: (input) => {
        const bridge = getBridge();
        if (typeof bridge?.sendToRegistered !== 'function') {
          return Promise.resolve({ sent: false, error: 'the channel is not ready' });
        }
        return bridge.sendToRegistered(input);
      },
      registry: ctx.agents,
      subagentsAllowed: () => getSnapshot().sendInSubagents,
      log,
    }),
  );
  return () => {
    if (typeof sendDispose === 'function') sendDispose();
    if (typeof askDispose === 'function') askDispose();
  };
}
