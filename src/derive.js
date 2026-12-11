/**
 * Durable session events to chat-side actions.
 *
 * DSH 0.2 removed `assistant/chunk`; deltas no longer exist as session events.
 * The chat therefore shows a typing indicator for the whole turn and one
 * message per `assistant/message`, which is why the driver has no streaming
 * path at all.
 */

/** Concatenate the text blocks of an assistant message. */
export function extractAssistantText(event) {
  const message = event?.data?.message;
  const content = message?.content;
  if (!Array.isArray(content)) return '';
  const parts = [];
  for (const block of content) {
    if (block?.type === 'text' && typeof block.text === 'string' && block.text.length > 0) parts.push(block.text);
  }
  return parts.join('');
}

/**
 * Map one session event to outbound actions.
 * @returns array of `{ kind: 'busy'|'idle' }`, `{ kind: 'text', text }` or `{ kind: 'tool', label }`.
 */
export function deriveOutbound(event) {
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
