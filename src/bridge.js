/**
 * The bridge: inbound WhatsApp records become DSH turns, and DSH session
 * events become WhatsApp messages.
 *
 * All policy is delegated to `groups.js`, all delivery to the driver, and all
 * agent composition to `runtime.js`. This module only sequences them, keeps
 * the per-chat context ring and answers the chat commands.
 */

import { dirname, join } from 'node:path';
import { anyGroupSenderAllowed, groupFor, routeForAny } from './config.js';
import { deriveOutbound } from './derive.js';
import { decideInbound } from './groups.js';
import { dmSessionId, groupSessionId, jidForSession, parseGatewaySessionId } from './keys.js';
import { renderTemplate } from './messages.js';
import { sessionTitleText } from './titles.js';
import { chooseModel, formatModel, parseModel, resolveModel } from './models.js';
import { acquireTurn, countTurns, isPaused, sessionForChat, setPaused, setSessionForChat } from './state.js';
import { chunkText, maskPhone, plainForChat, splitSections } from './text.js';

/** Split a command line into its verb and argument. */
export function parseCommand(text) {
  const value = String(text ?? '').trim();
  if (!value.startsWith('/')) return null;
  const space = value.indexOf(' ');
  const verb = (space === -1 ? value : value.slice(0, space)).toLowerCase();
  const argument = space === -1 ? '' : value.slice(space + 1).trim();
  return { verb, argument };
}

/** How long a message id stays in the duplicate filter. */
const DUPLICATE_WINDOW_MS = 5 * 60 * 1000;
/** Cap of the duplicate filter, so a long-running process cannot grow it forever. */
const DELIVERY_CACHE = 500;
/** How long the same chat and text counts as a duplicate, in milliseconds. */
const CONTENT_WINDOW_MS = 1500;
/** How long the same text to the same chat counts as an outbound duplicate. */
const OUTBOUND_WINDOW_MS = 2000;

/**
 * Create the bridge.
 *
 * @param {object} options
 * @param {() => object} options.getSnapshot current resolved config
 * @param {object} options.runtime result of createRuntime
 * @param {object} options.driver WhatsApp driver facade
 * @param {(text: string) => void} options.log
 */
export function createBridge({ getSnapshot, runtime, driver, log }) {
  const lastInbound = new Map();
  const history = new Map();
  const leftGroups = new Set();
  const pausedNotice = new Set();
  /** Message ids already handled, with the time they were seen. */
  const delivered = new Map();
  /** Recent chat plus text pairs, for the duplicate that changes the message id. */
  const recentContent = new Map();
  /** Sessions already reported as having no reply target, to keep the log short. */
  const unroutable = new Set();
  /** Recent jid plus text pairs already delivered, to keep one bubble per answer. */
  const sentRecently = new Map();
  /** Per-chat model chosen with `/model`, keyed by the canonical chat user. */
  const modelOverrides = new Map();
  /**
   * Session id a chat is currently using, when `/new` rotated it away from the
   * base id. Keyed by the canonical chat user.
   */
  const sessionVariants = new Map();

  /**
   * Give a chat a fresh session id.
   *
   * DSH resumes a stored session when the id matches, so ending a conversation
   * means changing the id; otherwise the next message reopens the same one and
   * nothing new appears in the session list. The suffix stays inside the last
   * segment so the id keeps its four-part shape.
   */
  function rotateSession(canonicalUser, currentId) {
    const next = `${currentId}-${Date.now().toString(36)}`;
    sessionVariants.set(canonicalUser, next);
    try {
      setSessionForChat(stateFile(), canonicalUser, next);
    } catch (error) {
      log(`session rotation for ${canonicalUser} could not be stored: ${error instanceof Error ? error.message : String(error)}`);
    }
    lastInbound.delete(currentId);
    log(`session for ${canonicalUser} rotated to ${next}`);
    return next;
  }

  /** State file follows the credential directory, so it moves with it. */
  const stateFile = () => join(dirname(getSnapshot().authDir), 'state.json');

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

  async function send(jid, text) {
    // One bubble per answer, even when two sessions race for the same chat: a
    // session owned by the host can run its own turn for the same message, so the
    // same text would otherwise be delivered twice.
    const key = `${jid}:${String(text ?? '').trim()}`;
    const last = sentRecently.get(key);
    if (last !== undefined && Date.now() - last < OUTBOUND_WINDOW_MS) {
      log(`outbound duplicate to ${jid} suppressed`);
      return false;
    }
    sentRecently.set(key, Date.now());
    if (sentRecently.size > DELIVERY_CACHE) {
      const cutoff = Date.now() - OUTBOUND_WINDOW_MS;
      for (const [entry, at] of sentRecently) if (at < cutoff) sentRecently.delete(entry);
    }

    // A long answer is delivered as its sections, one WhatsApp message each: a
    // wall of text reads as noise in a chat, and separate bubbles are how the
    // conversation is read on the phone. `---` is the separator the channel note
    // asks the model to use.
    const sections = splitSections(plainForChat(text));
    for (const [index, section] of sections.entries()) {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, 350));
      for (const chunk of chunkText(section)) {
        try {
          await driver.sendText(jid, chunk);
        } catch (error) {
          log(`send to ${jid} failed: ${error instanceof Error ? error.message : String(error)}`);
          return false;
        }
      }
    }
    return sections.length > 0;
  }

  async function handleCommand(record, sessionId, command, snapshot, canonicalUser) {
    const chatJid = record.chatJid;
    const messages = snapshot.messages;
    const base = { session: sessionId, chat: record.chatUser ?? record.chatJid, command: command.verb };
    switch (command.verb) {
      case '/help':
        await send(chatJid, renderTemplate(messages.help, base));
        return true;
      case '/ping': {
        const status = driver.status();
        const groupEntry = record.group ? groupFor(snapshot, record.chatIdentities ?? [record.chatUser]) : null;
        const preset = record.group ? groupEntry?.preset : snapshot.routeByUser.get(record.senderUser)?.preset;
        await send(
          chatJid,
          renderTemplate(messages.ping, {
            ...base,
            connected_status: status.connected ? 'sim' : 'não',
            owned_number: status.ownUser ? maskPhone(status.ownUser) : 'desconhecido',
            preset: preset || 'não definido',
          }),
        );
        return true;
      }
      case '/model': {
        const argument = command.argument.trim();
        const allowed = snapshot.allowedModels ?? [];
        let options = allowed;
        if (options.length === 0) {
          const catalog = (await runtime.listModels?.()) ?? [];
          options = catalog.flatMap((entry) => entry.models.map((id) => `${entry.provider}/${id}`));
        }
        const active =
          formatModel(modelOverrides.get(record.chatUser)) || formatModel(snapshot.defaultModel) || 'host default';
        if (!argument) {
          const body = options.length > 0 ? options.map((id, index) => `${index + 1}. ${id}`).join('\n') : '(no model catalog available)';
          await send(chatJid, renderTemplate(messages.modelList, { ...base, active, models: body }));
          return true;
        }
        const choice = chooseModel(argument, options);
        if (choice && choice.kind === 'error') {
          await send(chatJid, renderTemplate(messages.modelError, { ...base, reason: choice.reason }));
          return true;
        }
        if (choice && choice.kind === 'set') {
          modelOverrides.set(record.chatUser, choice.selection);
          // The agent is bound to a model at creation, so it has to be rebuilt.
          await runtime.destroyAgent(sessionId);
          await send(chatJid, renderTemplate(messages.modelChanged, { ...base, model: formatModel(choice.selection) }));
          return true;
        }
        modelOverrides.delete(record.chatUser);
        await runtime.destroyAgent(sessionId);
        await send(chatJid, renderTemplate(messages.modelChanged, { ...base, model: 'host default' }));
        return true;
      }
      case '/new': {
        const destroyed = await runtime.destroyAgent(sessionId);
        // Disposing is not enough: the next message would resume the same stored
        // session, so `/new` would only look like a new conversation. Rotating
        // the id is what makes DSH show a new session in the list.
        const next = rotateSession(canonicalUser, sessionId);
        await send(chatJid, renderTemplate(destroyed ? messages.sessionReset : messages.sessionNone, { ...base, session: next }));
        return true;
      }
      case '/pause':
        setPaused(stateFile(), true);
        await send(chatJid, renderTemplate(messages.paused, base));
        return true;
      case '/resume':
        setPaused(stateFile(), false);
        pausedNotice.clear();
        await send(chatJid, renderTemplate(messages.resumed, base));
        return true;
      case '/send': {
        const target = command.argument.trim();
        if (!target) {
          await send(chatJid, renderTemplate(messages.sendUsage, base));
          return true;
        }
        try {
          await driver.sendFile(chatJid, target);
          log(`file ${target} sent to ${chatJid}`);
        } catch (error) {
          await send(
            chatJid,
            renderTemplate(messages.sendFailed, {
              ...base,
              path: target,
              error: error instanceof Error ? error.message : String(error),
            }),
          );
        }
        return true;
      }
      default:
        await send(chatJid, renderTemplate(messages.unknownCommand, base));
        return true;
    }
  }

  async function handleInbound(record) {
    const snapshot = getSnapshot();
    if (!snapshot.enabled) return;

    // WhatsApp delivers the same message more than once in practice (a retry, a
    // reconnect, a linked-device duplicate). Two deliveries used to start two
    // agents for one turn: one answered and the other fought over the session and
    // ended up lost. The message id is the only stable identity, so it is the key.
    const messageId = record.key?.id ? String(record.key.id) : '';
    if (messageId) {
      const seen = delivered.get(messageId);
      if (seen !== undefined && Date.now() - seen < DUPLICATE_WINDOW_MS) {
        log(`duplicate delivery ${messageId} ignored`);
        return;
      }
      delivered.set(messageId, Date.now());
      if (delivered.size > DELIVERY_CACHE) {
        const cutoff = Date.now() - DUPLICATE_WINDOW_MS;
        for (const [key, at] of delivered) if (at < cutoff) delivered.delete(key);
      }
    }

    // The same message can also arrive twice under different ids, once addressed
    // by the linked identity and once by the phone number, which is what the log
    // showed. Content is the only thing both deliveries share, so the second one
    // is dropped by the same chat plus the same text inside a short window.
    const contentKey = `${record.chatUser}:${String(record.text ?? '').trim()}`;
    if (contentKey.length > 1) {
      const seenContent = recentContent.get(contentKey);
      if (seenContent !== undefined && Date.now() - seenContent < CONTENT_WINDOW_MS) {
        log(`duplicate content from ${record.chatUser} ignored`);
        return;
      }
      recentContent.set(contentKey, Date.now());
      if (recentContent.size > DELIVERY_CACHE) {
        const cutoff = Date.now() - CONTENT_WINDOW_MS;
        for (const [key, at] of recentContent) if (at < cutoff) recentContent.delete(key);
      }
    }

    const kind = record.group ? 'group' : 'dm';
    const senderIdentities = record.senderIdentities ?? [record.senderUser];
    const chatIdentities = record.chatIdentities ?? [record.chatUser];
    // The session is keyed by the canonical identity the configuration names, so
    // a person keeps one conversation whichever addressing form arrived.
    const canonicalUser = record.group
      ? groupFor(snapshot, chatIdentities)?.user ?? record.chatUser
      : routeForAny(snapshot, senderIdentities)?.user ?? record.senderUser;
    const baseSessionId = record.group ? groupSessionId(canonicalUser) : dmSessionId(canonicalUser);
    // A rotated id survives the process: `/new` writes it to the state file, so a
    // restart resumes the session the operator is actually in instead of falling
    // back to the base id, which may belong to an older working directory.
    const sessionId = sessionVariants.get(canonicalUser) ?? sessionForChat(stateFile(), canonicalUser) ?? baseSessionId;
    lastInbound.set(sessionId, { jid: record.chatJid, key: record.key });

    const command = parseCommand(record.text);
    const isAuthorizedSender = record.group
      ? anyGroupSenderAllowed(groupFor(snapshot, chatIdentities), senderIdentities)
      : Boolean(routeForAny(snapshot, senderIdentities) || snapshot.defaultDmPreset);
    if (command && isAuthorizedSender) {
      await handleCommand(record, sessionId, command, snapshot, canonicalUser);
      return;
    }

    if (isPaused(stateFile())) {
      if (!record.group && !pausedNotice.has(canonicalUser)) {
        pausedNotice.add(canonicalUser);
        await send(record.chatJid, renderTemplate(snapshot.messages.paused, { session: sessionId, chat: canonicalUser }));
      }
      log(`${kind} ${record.chatJid} ignored: channel paused`);
      return;
    }

    const status = driver.status();
    const decision = decideInbound({
      snapshot,
      kind,
      chatUser: record.chatUser,
      senderUser: record.senderUser,
      chatIdentities,
      senderIdentities,
      ownUser: status.ownUser ?? '',
      ownIdentities: status.ownIdentities ?? [],
      text: record.text,
      mentioned: record.mentioned,
      replyToUser: record.replyToUser,
      now: new Date(),
      turnsThisHour: record.group ? countTurns(stateFile(), record.chatJid, new Date()) : 0,
    });

    if (decision.action === 'refuse') {
      log(`${kind} ${record.chatUser} refused: ${decision.reason}`);
      await send(record.chatJid, renderTemplate(snapshot.messages.refusal, { chat: record.senderUser }));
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
      // The mention fields are the difference between "the message carried no
      // mention" and "the mention used an identity the bot did not recognise",
      // which is exactly what the quiet-hours miss needed and nobody could see.
      const detail =
        decision.mention === undefined
          ? ''
          : ` (mention=${decision.mention}, mentioned=${decision.mentionedCount ?? 0}, own=${(status.ownIdentities ?? []).join('|') || 'unknown'})`;
      log(`${kind} ${record.chatJid} ignored: ${decision.reason}${detail}`);
      return;
    }

    if (record.group) {
      const counter = acquireTurn(stateFile(), record.chatJid, new Date(), snapshot.group.maxTurnsPerHour);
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
    const selection = resolveModel({
      override: modelOverrides.get(canonicalUser) ?? null,
      configured: snapshot.defaultModel ?? null,
      allowed: snapshot.allowedModels ?? [],
      hostDefault: runtime.hostDefault?.() ?? null,
    });
    // The session is named from the date, the chat and its id, so the session
    // list shows which conversation each one is instead of the first message. The
    // id comes from the runtime, because a stuck session lands on a different one.
    const title = sessionTitleText({ jid: record.chatJid, sessionId, timeZone: snapshot.sessionTitleZone });
    const titleFor = (id) => sessionTitleText({ jid: record.chatJid, sessionId: id, timeZone: snapshot.sessionTitleZone });
    const agent = await runtime.ensureAgent(sessionId, { preset: decision.preset, label, kind, hooks, selection, title, titleFor }).catch(async (error) => {
      // A failure here used to reject out of the driver callback and take the
      // whole Web process down with "fatal load failure". It is one chat's
      // problem: log it, tell the chat, keep the channel alive.
      const reason = error instanceof Error ? error.message : String(error);
      log(`agent for ${sessionId} could not start: ${reason}`);
      await send(record.chatJid, renderTemplate(snapshot.messages.turnFailed, { session: sessionId, chat: record.chatUser ?? record.chatJid, reason }));
      return null;
    });
    if (!agent) return;

    // The agent may have landed on a different id than the one requested (a stuck
    // session moves the chat to `#2`). Its events carry that id, so the reply
    // target has to be registered under it as well, or every event is skipped for
    // "no inbound JID" and the answer never leaves.
    if (agent.sessionId && agent.sessionId !== sessionId) {
      lastInbound.set(agent.sessionId, { jid: record.chatJid, key: record.key });
      log(`session ${sessionId} is running as ${agent.sessionId}`);
    }

    const context = record.group ? groupContext(canonicalUser, snapshot.group.contextMessages) : '';
    const body = `${context}${record.text}`.trim() || record.text;
    try {
      const message = await runtime.buildUserMessage(body, record.media);
      agent.followup(message);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      log(`turn for ${sessionId} failed to queue: ${reason}`);
      await send(record.chatJid, renderTemplate(snapshot.messages.turnFailed, { session: sessionId, chat: record.chatUser ?? record.chatJid, reason }));
      return;
    }
    if (record.group) remember(canonicalUser, record.senderUser, record.text, snapshot.group.contextMessages);
    log(`${kind} turn started: session=${sessionId} preset=${decision.preset} model=${formatModel(selection) || 'host default'}`);
  }

  function wire() {
    runtime.onSessionEvent((sessionId, event) => {
      const parsed = parseGatewaySessionId(sessionId);
      if (!parsed) return;
      // The reply goes to the JID the inbound message actually arrived on.
      // A chat addressed by a WhatsApp linked identity (LID) is `<lid>@lid`, and
      // a JID rebuilt as `<lid>@s.whatsapp.net` is accepted by the send call but
      // never delivered, which is why commands answered and turns did not.
      // No inbound JID means this session was not the one the message arrived on:
      // sending anyway produced a bubble nobody received, so skip it. One line per
      // session is enough; every event type repeated the same warning.
      const inbound = lastInbound.get(sessionId);
      if (!inbound?.jid) {
        if (!unroutable.has(sessionId)) {
          unroutable.add(sessionId);
          log(`${sessionId} has no inbound JID; its events are not sent to WhatsApp`);
        }
        return;
      }
      const jid = inbound.jid;
      for (const action of deriveOutbound(event)) {
        if (action.kind === 'busy') {
          log(`${sessionId} turn start`);
          void driver.sendTyping(jid, 'composing');
        } else if (action.kind === 'idle') {
          log(`${sessionId} turn end`);
          void driver.sendTyping(jid, 'paused');
        } else if (action.kind === 'text') {
          log(`${sessionId} reply ${action.text.length} chars to ${jid}: ${action.text.slice(0, 80)}`);
          void send(jid, action.text);
        } else if (action.kind === 'tool') {
          log(`${sessionId} tool ${action.label}`);
        }
      }
    });
  }

  /** Whether a group is authorized, for the join handler. */
  function isKnownGroup(groupJid) {
    const chatIdentities = [String(groupJid ?? '').split('@')[0].split(':')[0]];
    return groupFor(getSnapshot(), chatIdentities) !== null;
  }

  /** Whether a group outside the allowlist should be left instead of ignored. */
  function shouldLeaveForeignGroups() {
    return getSnapshot().group.foreign === 'leave';
  }

  return { handleInbound, wire, send, isKnownGroup, shouldLeaveForeignGroups };
}
