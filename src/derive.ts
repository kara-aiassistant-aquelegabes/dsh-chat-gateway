/**
 * Durable session events to chat-side actions.
 *
 * DSH 0.2 removed `assistant/chunk`; deltas no longer exist as session events.
 * The chat therefore shows a typing indicator for the whole turn and one
 * message per `assistant/message`, which is why the driver has no streaming
 * path at all.
 */
import type { SessionEvent } from './types.js';

/** One chat-side action derived from a session event. */
export type OutboundAction =
  | { readonly kind: 'busy' }
  | { readonly kind: 'idle' }
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'tool'; readonly label: string };

/** Concatenate the text blocks of an assistant message. */
export function extractAssistantText(event: SessionEvent | null | undefined): string {
  const message = event?.data?.message;
  if (message === null || typeof message !== 'object') return '';
  const content = (message as { content?: unknown }).content;
  if (!Array.isArray(content)) return '';
  const parts: string[] = [];
  for (const block of content as readonly unknown[]) {
    if (block === null || typeof block !== 'object') continue;
    const entry = block as { type?: unknown; text?: unknown };
    if (entry.type === 'text' && typeof entry.text === 'string' && entry.text.length > 0) parts.push(entry.text);
  }
  return parts.join('');
}

/**
 * Map one session event to outbound actions.
 * @returns array of `{ kind: 'busy'|'idle' }`, `{ kind: 'text', text }` or `{ kind: 'tool', label }`.
 */
export function deriveOutbound(event: SessionEvent | null | undefined): OutboundAction[] {
  switch (event?.type) {
    case 'turn/start':
      return [{ kind: 'busy' }];
    case 'turn/end':
      return [{ kind: 'idle' }];
    case 'assistant/message': {
      const text = extractAssistantText(event);
      return text ? [{ kind: 'text', text }] : [];
    }
    case 'tool/call': {
      const name = typeof event?.data?.name === 'string' ? event.data.name : 'tool';
      return [{ kind: 'tool', label: name }];
    }
    default:
      return [];
  }
}
