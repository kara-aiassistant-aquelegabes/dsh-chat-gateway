/**
 * Chat commands of the bridge: parsing, the session menu and every `/verb`.
 *
 * Each command keeps its exact reply template and log line; the larger ones
 * are split into named steps so the switch stays readable.
 */

import { tunables } from '../config-loader.js';
import { groupFor } from '../config.js';
import { dmSessionId, groupSessionId, parseGatewaySessionId } from '../keys.js';
import { renderTemplate } from '../messages.js';
import { chooseModel, formatModel } from '../models.js';
import { lastAskerFor, sessionMenuFor, setPaused, setSessionForChat, setSessionMenu } from '../state.js';
import { maskPhone } from '../text.js';
import { defaultZone } from '../titles.js';
import type { BridgeState } from '../bridge.js';
import type { InboundRecord, ResolvedConfig, SessionListRow } from '../types.js';

/** A command line split into its verb and argument. */
export interface ParsedCommand {
  readonly verb: string;
  readonly argument: string;
}

/** Command handling bound to one bridge instance. */
export interface Commands {
  handleCommand(
    record: InboundRecord,
    sessionId: string,
    command: ParsedCommand,
    snapshot: ResolvedConfig,
    canonicalUser: string,
  ): Promise<boolean>;
}

/** Shared arguments every command handler reads. */
interface CommandContext {
  readonly state: BridgeState;
  readonly record: InboundRecord;
  readonly sessionId: string;
  readonly snapshot: ResolvedConfig;
  readonly canonicalUser: string;
  readonly chatJid: string;
  readonly base: { readonly session: string; readonly chat: string; readonly command: string };
}

/** Split a command line into its verb and argument. */
export function parseCommand(text: unknown): ParsedCommand | null {
  const value = String(text ?? '').trim();
  if (!value.startsWith('/')) return null;
  const space = value.indexOf(' ');
  const verb = (space === -1 ? value : value.slice(0, space)).toLowerCase();
  const argument = space === -1 ? '' : value.slice(space + 1).trim();
  return { verb, argument };
}

/** Short stamp for the session menu: `dd/MM HH:mm` in the configured zone. */
export function shortStamp(ms: number, timeZone: string | null | undefined): string {
  if (!Number.isFinite(ms) || ms <= 0) return '';
  const zone = String(timeZone ?? '').trim() || defaultZone();
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: zone,
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toISOString().slice(5, 16).replace('T', ' ');
  }
}

/** One line of the session menu: when it was created and how to recognise it. */
export function sessionLabel(row: SessionListRow | null | undefined, timeZone: string | null | undefined): string {
  const id = String(row?.id ?? '');
  const parsed = parseGatewaySessionId(id);
  const name = parsed ? `chat ${parsed.user}` : id.replace(/^session-/, '').slice(0, 8);
  const stamp = shortStamp(Number(row?.createdAt) || 0, timeZone);
  return [stamp, name].filter(Boolean).join(' · ');
}

/**
 * Print the sessions a chat may be bound to, and remember the numbering.
 *
 * Only this chat's own sessions and the ones the gateway did not name are
 * listed: another number's conversation is not this operator's to open.
 */
export async function showSessions(
  state: BridgeState,
  record: InboundRecord,
  currentId: string,
  snapshot: ResolvedConfig,
  canonicalUser: string,
): Promise<void> {
  const listed = (await state.runtime.listSessions?.({ limit: tunables.bridge.sessionMenuSize * 2 })) ?? [];
  const rows = listed
    .filter((row) => {
      const parsed = parseGatewaySessionId(row.id);
      // The chat identity lives in the channel segment: a rotated DM session is
      // `chat:whatsapp:<user>:<user>-<stamp>`, so the last segment is not the
      // owner once `/new` has touched it.
      return !parsed || parsed.channel === canonicalUser;
    })
    .slice(0, tunables.bridge.sessionMenuSize);
  const menu = rows.map((row, index) => `${index + 1}. ${sessionLabel(row, snapshot.sessionTitleZone)}`);
  try {
    setSessionMenu(state.stateFile(), canonicalUser, rows.map((row) => row.id));
  } catch (error) {
    state.log(`session menu could not be stored: ${error instanceof Error ? error.message : String(error)}`);
  }
  await state.send(
    record.chatJid,
    renderTemplate(snapshot.messages.sessionList, {
      session: currentId,
      chat: record.chatUser ?? record.chatJid,
      current: currentId || '(chat)',
      sessions: menu.length > 0 ? menu.join('\n') : '-',
    }),
  );
}

/** Reply to `/help` with the configured help template. */
async function handleHelp(ctx: CommandContext): Promise<boolean> {
  await ctx.state.send(ctx.chatJid, renderTemplate(ctx.snapshot.messages.help, ctx.base));
  return true;
}

/** Reply to `/ping` with connection state, the masked own number and the preset. */
async function handlePing(ctx: CommandContext): Promise<boolean> {
  const { state, record, snapshot } = ctx;
  const status = state.driver.status();
  const groupEntry = record.group ? groupFor(snapshot, record.chatIdentities ?? [record.chatUser]) : null;
  const preset = record.group ? groupEntry?.preset : snapshot.routeByUser.get(record.senderUser)?.preset;
  await state.send(
    ctx.chatJid,
    renderTemplate(snapshot.messages.ping, {
      ...ctx.base,
      connected_status: status.connected ? 'sim' : 'não',
      owned_number: status.ownUser ? maskPhone(status.ownUser) : 'desconhecido',
      preset: preset || 'não definido',
    }),
  );
  return true;
}

/** List, choose or reset the model of this chat. */
async function handleModel(ctx: CommandContext, command: ParsedCommand): Promise<boolean> {
  const { state, record, snapshot } = ctx;
  const messages = snapshot.messages;
  const argument = command.argument.trim();
  const allowed = snapshot.allowedModels ?? [];
  let options = allowed;
  if (options.length === 0) {
    const catalog = (await state.runtime.listModels?.()) ?? [];
    options = catalog.flatMap((entry) => entry.models.map((id) => `${entry.provider}/${id}`));
  }
  const active =
    formatModel(state.modelOverrides.get(record.chatUser)) || formatModel(snapshot.defaultModel) || 'host default';
  if (!argument) {
    const body =
      options.length > 0 ? options.map((id, index) => `${index + 1}. ${id}`).join('\n') : '(no model catalog available)';
    await state.send(ctx.chatJid, renderTemplate(messages.modelList, { ...ctx.base, active, models: body }));
    return true;
  }
  const choice = chooseModel(argument, options);
  if (choice && choice.kind === 'error') {
    await state.send(ctx.chatJid, renderTemplate(messages.modelError, { ...ctx.base, reason: choice.reason }));
    return true;
  }
  if (choice && choice.kind === 'set') {
    state.modelOverrides.set(record.chatUser, choice.selection);
    // The agent is bound to a model at creation, so it has to be rebuilt.
    await state.runtime.destroyAgent(ctx.sessionId);
    await state.send(ctx.chatJid, renderTemplate(messages.modelChanged, { ...ctx.base, model: formatModel(choice.selection) }));
    return true;
  }
  state.modelOverrides.delete(record.chatUser);
  await state.runtime.destroyAgent(ctx.sessionId);
  await state.send(ctx.chatJid, renderTemplate(messages.modelChanged, { ...ctx.base, model: 'host default' }));
  return true;
}

/** End this chat's conversation by disposing the agent and rotating its session id. */
async function handleNew(ctx: CommandContext): Promise<boolean> {
  const { state } = ctx;
  const destroyed = await state.runtime.destroyAgent(ctx.sessionId);
  // Disposing is not enough: the next message would resume the same stored
  // session, so `/new` would only look like a new conversation.
  const next = state.rotateSession(ctx.canonicalUser, ctx.sessionId);
  await state.send(
    ctx.chatJid,
    renderTemplate(destroyed ? ctx.snapshot.messages.sessionReset : ctx.snapshot.messages.sessionNone, {
      ...ctx.base,
      session: next,
    }),
  );
  return true;
}

/** Clear this chat's explicit session binding back to its chat id. */
async function unbindSession(ctx: CommandContext): Promise<boolean> {
  const { state, record, canonicalUser } = ctx;
  state.sessionVariants.delete(canonicalUser);
  try {
    setSessionForChat(state.stateFile(), canonicalUser, '');
  } catch (error) {
    state.log(`binding for ${canonicalUser} could not be cleared: ${error instanceof Error ? error.message : String(error)}`);
  }
  const back = record.group ? groupSessionId(canonicalUser) : dmSessionId(canonicalUser);
  state.log(`session for ${canonicalUser} bound back to its chat id`);
  await state.send(ctx.chatJid, renderTemplate(ctx.snapshot.messages.sessionChanged, { ...ctx.base, session: back }));
  return true;
}

/** Validate one resolved session id and bind the chat to it when it belongs here. */
async function bindToSession(
  ctx: CommandContext,
  wantedId: string | null,
  argument: string,
): Promise<boolean> {
  const { state, snapshot, canonicalUser } = ctx;
  const messages = snapshot.messages;
  // The runtime answers null for an id it cannot open, including a session
  // created in another working directory.
  const target = wantedId ? await state.runtime.statSession?.(wantedId) : null;
  // A session of another chat is not this operator's to open.
  const owner = target ? parseGatewaySessionId(target.id) : null;
  const ownChat = !owner || owner.channel === canonicalUser;
  if (!target || !ownChat) {
    state.log(`session binding for ${canonicalUser} refused: ${wantedId ?? '(none)'}`);
    await state.send(ctx.chatJid, renderTemplate(messages.sessionUnknown, { ...ctx.base, session: wantedId ?? argument }));
    return true;
  }
  state.sessionVariants.set(canonicalUser, target.id);
  try {
    setSessionForChat(state.stateFile(), canonicalUser, target.id);
  } catch (error) {
    state.log(`binding for ${canonicalUser} could not be stored: ${error instanceof Error ? error.message : String(error)}`);
  }
  state.log(`session for ${canonicalUser} bound to ${target.id}`);
  await state.send(ctx.chatJid, renderTemplate(messages.sessionChanged, { ...ctx.base, session: target.id }));
  return true;
}

/** Bind the chat to the session named by argument (`last`,`<n>` or an id). */
async function handleSetSession(ctx: CommandContext, command: ParsedCommand): Promise<boolean> {
  const { state, record, snapshot, canonicalUser } = ctx;
  const messages = snapshot.messages;
  const argument = command.argument.trim();
  if (!argument) {
    // With no argument this is the same question as `/sessions`.
    await showSessions(state, record, ctx.sessionId, snapshot, canonicalUser);
    return true;
  }
  const lowered = argument.toLowerCase();
  if (lowered === 'off') return unbindSession(ctx);
  let wantedId: string | null = null;
  if (lowered === 'last') {
    wantedId = lastAskerFor(state.stateFile(), canonicalUser);
  } else if (/^\d+$/.test(argument)) {
    const menu = sessionMenuFor(state.stateFile(), canonicalUser);
    if (!menu || Date.now() - menu.at > tunables.bridge.sessionMenuTtlMs) {
      await state.send(ctx.chatJid, renderTemplate(messages.sessionUnknown, { ...ctx.base, session: `#${argument}` }));
      return true;
    }
    wantedId = menu.ids[Number(argument) - 1] ?? null;
  } else {
    wantedId = argument;
  }
  return bindToSession(ctx, wantedId, argument);
}

/** Send one local file to the chat, reporting a failure with the configured template. */
async function handleSend(ctx: CommandContext, command: ParsedCommand): Promise<boolean> {
  const { state, snapshot } = ctx;
  const target = command.argument.trim();
  if (!target) {
    await state.send(ctx.chatJid, renderTemplate(snapshot.messages.sendUsage, ctx.base));
    return true;
  }
  try {
    await state.driver.sendFile(ctx.chatJid, target);
    state.log(`file ${target} sent to ${ctx.chatJid}`);
  } catch (error) {
    await state.send(
      ctx.chatJid,
      renderTemplate(snapshot.messages.sendFailed, {
        ...ctx.base,
        path: target,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
  }
  return true;
}

/** Build the command handler bound to one bridge instance. */
export function createCommands(state: BridgeState): Commands {
  return {
    handleCommand: (record, sessionId, command, snapshot, canonicalUser) =>
      handleCommand(state, record, sessionId, command, snapshot, canonicalUser),
  };
}

/** Dispatch one parsed command for a chat message. */
export async function handleCommand(
  state: BridgeState,
  record: InboundRecord,
  sessionId: string,
  command: ParsedCommand,
  snapshot: ResolvedConfig,
  canonicalUser: string,
): Promise<boolean> {
  const context: CommandContext = {
    state,
    record,
    sessionId,
    snapshot,
    canonicalUser,
    chatJid: record.chatJid,
    base: { session: sessionId, chat: record.chatUser ?? record.chatJid, command: command.verb },
  };
  const messages = snapshot.messages;
  switch (command.verb) {
    case '/help':
      return handleHelp(context);
    case '/ping':
      return handlePing(context);
    case '/model':
      return handleModel(context, command);
    case '/new':
      return handleNew(context);
    case '/sessions':
      await showSessions(state, record, sessionId, snapshot, canonicalUser);
      return true;
    case '/set-session':
      return handleSetSession(context, command);
    case '/pause':
      setPaused(state.stateFile(), true);
      await state.send(context.chatJid, renderTemplate(messages.paused, context.base));
      return true;
    case '/resume':
      setPaused(state.stateFile(), false);
      state.pausedNotice.clear();
      await state.send(context.chatJid, renderTemplate(messages.resumed, context.base));
      return true;
    case '/send':
      return handleSend(context, command);
    default:
      await state.send(context.chatJid, renderTemplate(messages.unknownCommand, context.base));
      return true;
  }
}
