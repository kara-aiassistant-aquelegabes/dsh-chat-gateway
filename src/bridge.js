/**
 * The bridge: inbound WhatsApp records become DSH turns, and DSH session
 * events become WhatsApp messages.
 *
 * All policy is delegated to `groups.js`, all delivery to the driver, and all
 * agent composition to `runtime.js`. This module only sequences them, keeps
 * the per-chat context ring and answers the chat commands.
 */

import { parseJid } from './config.js';
import { deriveOutbound } from './derive.js';
import { decideInbound } from './groups.js';
import { dmSessionId, groupSessionId, jidForSession, parseGatewaySessionId } from './keys.js';
import { acquireTurn, countTurns, isPaused, setPaused } from './state.js';
import { chunkText, plainForChat } from './text.js';

export const HELP_TEXT = [
  'Comandos do canal:',
  '/help mostra esta lista',
  '/new encerra a sessão atual e abre outra',
  '/ping mostra o estado da conexão',
  '/pause cala o canal até /resume',
  '/resume reabre o canal',
  '/send <caminho> envia um arquivo local para este chat',
].join('\n');

const REFUSAL = 'Número não autorizado neste canal.';
const PAUSED = 'Canal pausado. Use /resume para reabrir.';

/** Split a command line into its verb and argument. */
export function parseCommand(text) {
  const value = String(text ?? '').trim();
  if (!value.startsWith('/')) return null;
  const space = value.indexOf(' ');
  const verb = (space === -1 ? value : value.slice(0, space)).toLowerCase();
  const argument = space === -1 ? '' : value.slice(space + 1).trim();
  return { verb, argument };
}

/**
 * Create the bridge.
 *
 * @param {object} options
 * @param {() => object} options.getSnapshot current resolved config
 * @param {object} options.runtime result of createRuntime
 * @param {object} options.driver WhatsApp driver
 * @param {string} options.stateFile path to the state JSON
 * @param {(text: string) => void} options.log
 */
export function createBridge({ getSnapshot, runtime, driver, stateFile, log }) {
  const lastInbound = new Map();
  const history = new Map();
  const leftGroups = new Set();
  const pausedNotice = new Set();

  function remember(groupChatUser, senderUser, text, limit) {
    const list = history.get(groupChatUser) ?? [];
    list.push({ who: senderUser, text: String(text ?? '').slice(0, 500) });
    while (list.length > Math.max(1, limit)) list.shift();
    history.set(groupChatUser, list);
  }

  function groupContext(groupChatUser, limit) {
    const list = history.get(groupChatUser) ?? [];
    if (limit <= 0 || list.length === 0) return '';
    const lines = list.slice(-limit).map((entry) => `${entry.who}: ${entry.text}`);
    return `[Contexto do grupo, últimas ${lines.length} mensagens]\n${lines.join('\n')}\n[Fim do contexto]\n\n`;
  }

  async function send(sessionId, jid, text) {
    const chunks = chunkText(plainForChat(text));
    for (const chunk of chunks) {
      try {
        await driver.sendText(jid, chunk);
      } catch (error) {
        log(`send to ${jid} failed: ${error instanceof Error ? error.message : String(error)}`);
        return false;
      }
    }
    return true;
  }

  async function handleCommand(record, sessionId, command, snapshot) {
    const chatJid = record.chatJid;
    switch (command.verb) {
      case '/help':
        await send(sessionId, chatJid, HELP_TEXT);
        return true;
      case '/ping': {
        const status = driver.status();
        const route = record.group ? snapshot.group.preset : snapshot.routeByUser.get(record.senderUser)?.preset;
        await send(
          sessionId,
          chatJid,
          [`Conectado: ${status.connected ? 'sim' : 'não'}`, `Número: ${status.ownUser || 'desconhecido'}`, `Preset: ${route || 'não definido'}`].join('\n'),
        );
        return true;
      }
      case '/new': {
        const destroyed = await runtime.destroyAgent(sessionId);
        await send(sessionId, chatJid, destroyed ? 'Sessão encerrada. A próxima mensagem abre outra.' : 'Não havia sessão para encerrar.');
        return true;
      }
      case '/pause':
        setPaused(stateFile, true);
        await send(sessionId, chatJid, PAUSED);
        return true;
      case '/resume':
        setPaused(stateFile, false);
        pausedNotice.clear();
        await send(sessionId, chatJid, 'Canal reaberto.');
        return true;
      case '/send': {
        const target = command.argument.trim();
        if (!target) {
          await send(sessionId, chatJid, 'Uso: /send <caminho absoluto>');
          return true;
        }
        try {
          await driver.sendFile(chatJid, target);
          log(`file ${target} sent to ${chatJid}`);
        } catch (error) {
          await send(sessionId, chatJid, `Falha ao enviar: ${error instanceof Error ? error.message : String(error)}`);
        }
        return true;
      }
      default:
        await send(sessionId, chatJid, 'Comando desconhecido. Use /help.');
        return true;
    }
  }

  async function handleInbound(record) {
    const snapshot = getSnapshot();
    if (!snapshot.enabled) return;

    const sessionId = record.group ? groupSessionId(record.chatUser) : dmSessionId(record.senderUser);
    const kind = record.group ? 'group' : 'dm';
    lastInbound.set(sessionId, { jid: record.chatJid, key: record.key });

    const command = parseCommand(record.text);
    const isAuthorizedSender = record.group ? snapshot.group.senders.has(record.senderUser) : Boolean(snapshot.routeByUser.get(record.senderUser) || snapshot.defaultDmPreset);
    if (command && isAuthorizedSender) {
      await handleCommand(record, sessionId, command, snapshot);
      return;
    }

    if (isPaused(stateFile)) {
      if (!record.group && !pausedNotice.has(record.chatUser)) {
        pausedNotice.add(record.chatUser);
        await send(sessionId, record.chatJid, PAUSED);
      }
      log(`${kind} message ignored: channel paused`);
      return;
    }

    const decision = decideInbound({
      snapshot,
      kind,
      chatUser: record.chatUser,
      senderUser: record.senderUser,
      ownUser: driver.status().ownUser ?? '',
      text: record.text,
      mentioned: record.mentioned,
      replyToUser: record.replyToUser,
      now: new Date(),
      turnsThisHour: record.group ? countTurns(stateFile, record.chatJid, new Date()) : 0,
    });

    if (decision.action === 'refuse') {
      log(`${kind} ${record.chatUser} refused: ${decision.reason}`);
      await send(sessionId, record.chatJid, REFUSAL);
      return;
    }
    if (decision.action === 'leave') {
      if (!leftGroups.has(record.chatJid)) {
        leftGroups.add(record.chatJid);
        log(`leaving unauthorized group ${record.chatJid}`);
        try {
          await driver.leaveGroup(record.chatJid);
        } catch (error) {
          log(`groupLeave failed: ${error instanceof Error ? error.message : String(error)}`);
        }
      }
      return;
    }
    if (decision.action === 'ignore') {
      log(`${kind} ${record.chatJid} ignored: ${decision.reason}`);
      return;
    }

    if (record.group) {
      const counter = acquireTurn(stateFile, record.chatJid, new Date(), snapshot.group.maxTurnsPerHour);
      if (!counter.allowed) {
        log(`group turn blocked: hourly limit reached (${counter.count})`);
        return;
      }
    }

    const label = record.group ? '' : snapshot.routeByUser.get(record.senderUser)?.label ?? '';
    const hooks = {
      react: async (emoji) => {
        const target = lastInbound.get(sessionId);
        if (!target || !emoji) return false;
        return driver.sendReaction(target.jid, target.key, emoji);
      },
    };
    const agent = await runtime.ensureAgent(sessionId, { preset: decision.preset, label, kind, hooks });

    const context = record.group ? groupContext(record.chatUser, snapshot.group.contextMessages) : '';
    const body = `${context}${record.text}`.trim() || record.text;
    const message = await runtime.buildUserMessage(body, record.media);
    agent.followup(message);
    if (record.group) remember(record.chatUser, record.senderUser, record.text, snapshot.group.contextMessages);
    log(`${kind} turn started: session=${sessionId} preset=${decision.preset}`);
  }

  function wire() {
    runtime.onSessionEvent((sessionId, event) => {
      const parsed = parseGatewaySessionId(sessionId);
      if (!parsed) return;
      const jid = jidForSession(parsed);
      for (const action of deriveOutbound(event)) {
        if (action.kind === 'busy') {
          void driver.sendTyping(jid, 'composing');
        } else if (action.kind === 'idle') {
          void driver.sendTyping(jid, 'paused');
        } else if (action.kind === 'text') {
          void send(sessionId, jid, action.text);
        } else if (action.kind === 'tool') {
          log(`${sessionId} tool ${action.label}`);
        }
      }
    });
  }

  return { handleInbound, wire, send };
}

// Re-exported for tests that exercise the command parser without a socket.
export { parseJid };
