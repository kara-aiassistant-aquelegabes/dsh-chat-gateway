/** Concatenate the text blocks of an assistant message. */
export function extractAssistantText(event) {
    const message = event?.data?.message;
    if (message === null || typeof message !== 'object')
        return '';
    const content = message.content;
    if (!Array.isArray(content))
        return '';
    const parts = [];
    for (const block of content) {
        if (block === null || typeof block !== 'object')
            continue;
        const entry = block;
        if (entry.type === 'text' && typeof entry.text === 'string' && entry.text.length > 0)
            parts.push(entry.text);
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
