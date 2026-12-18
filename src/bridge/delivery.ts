/**
 * Outbound delivery and per-chat context for the bridge.
 *
 * One bubble per answer even when two sessions race for the same chat, long
 * answers split into sections, and the group history ring read by the next
 * group turn.
 */

import { tunables } from '../config-loader.js';
import { chunkText, plainForChat, splitSections } from '../text.js';
import type { BridgeShared, PendingQuestion } from '../bridge.js';

/** Delivery and context helpers bound to one bridge instance. */
export interface Delivery {
  send(jid: string, text: string): Promise<boolean>;
  remember(groupChatUser: string, senderUser: string, text: string, limit: number): void;
  groupContext(groupChatUser: string, limit: number): string;
  pendingFor(chatJid: string): PendingQuestion[] | null;
  removePending(chatJid: string, entry: PendingQuestion): void;
}

/** Build the delivery helpers over the bridge's shared state. */
export function createDelivery(shared: BridgeShared): Delivery {
  /** Send one chat message, suppressing outbound duplicates and splitting sections. */
  async function send(jid: string, text: string): Promise<boolean> {
    // One bubble per answer, even when two sessions race for the same chat.
    const key = `${jid}:${String(text ?? '').trim()}`;
    const last = shared.sentRecently.get(key);
    if (last !== undefined && Date.now() - last < tunables.bridge.outboundWindowMs) {
      shared.log(`outbound duplicate to ${jid} suppressed`);
      return false;
    }
    shared.sentRecently.set(key, Date.now());
    if (shared.sentRecently.size > tunables.bridge.deliveryCacheEntries) {
      const cutoff = Date.now() - tunables.bridge.outboundWindowMs;
      for (const [entry, at] of shared.sentRecently) if (at < cutoff) shared.sentRecently.delete(entry);
    }

    // A long answer is delivered as its sections, one WhatsApp message each.
    const sections = splitSections(plainForChat(text));
    for (const [index, section] of sections.entries()) {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, tunables.bridge.sectionDelayMs));
      for (const chunk of chunkText(section)) {
        try {
          await shared.driver.sendText(jid, chunk);
        } catch (error) {
          shared.log(`send to ${jid} failed: ${error instanceof Error ? error.message : String(error)}`);
          return false;
        }
      }
    }
    return sections.length > 0;
  }

  /** Keep one group message in the ring, bounded by the configured limit. */
  function remember(groupChatUser: string, senderUser: string, text: string, limit: number): void {
    const list = shared.history.get(groupChatUser) ?? [];
    list.push({ who: senderUser, text: String(text ?? '').slice(0, tunables.bridge.groupHistoryChars) });
    while (list.length > Math.max(1, limit)) list.shift();
    shared.history.set(groupChatUser, list);
  }

  /** Render the recent group messages as the context prefix of a turn. */
  function groupContext(groupChatUser: string, limit: number): string {
    const list = shared.history.get(groupChatUser) ?? [];
    if (limit <= 0 || list.length === 0) return '';
    const lines = list.slice(-limit).map((entry) => `${entry.who}: ${entry.text}`);
    return `[Contexto do grupo, últimas ${lines.length} mensagens]\n${lines.join('\n')}\n[Fim do contexto]\n\n`;
  }

  /** Questions still open in one chat. */
  function pendingFor(chatJid: string): PendingQuestion[] | null {
    const list = shared.pendingQuestions.get(chatJid);
    return Array.isArray(list) && list.length > 0 ? list : null;
  }

  /** Remove one answered or revoked question from a chat. */
  function removePending(chatJid: string, entry: PendingQuestion): void {
    const list = shared.pendingQuestions.get(chatJid);
    if (!list) return;
    const index = list.indexOf(entry);
    if (index >= 0) list.splice(index, 1);
    if (list.length === 0) shared.pendingQuestions.delete(chatJid);
  }

  return { send, remember, groupContext, pendingFor, removePending };
}
