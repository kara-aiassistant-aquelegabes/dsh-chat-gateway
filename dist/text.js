/**
 * Text shaping for chat delivery.
 *
 * WhatsApp rejects very large payloads and degrades long messages, so replies
 * are split on line boundaries with a hard fallback for a single long line.
 */
import { tunables } from './config-loader.js';
/** Split one reply into chunks no larger than `limit` characters. */
export function chunkText(text, limit = tunables.text.chunkLimit) {
    const source = String(text ?? '');
    if (source.length <= limit)
        return source.length > 0 ? [source] : [];
    const chunks = [];
    let current = '';
    for (const line of source.split('\n')) {
        const candidate = current.length === 0 ? line : `${current}\n${line}`;
        if (candidate.length <= limit) {
            current = candidate;
            continue;
        }
        if (current.length > 0) {
            chunks.push(current);
            current = '';
        }
        if (line.length <= limit) {
            current = line;
            continue;
        }
        let rest = line;
        while (rest.length > limit) {
            chunks.push(rest.slice(0, limit));
            rest = rest.slice(limit);
        }
        current = rest;
    }
    if (current.length > 0)
        chunks.push(current);
    return chunks;
}
/** Collapse a reply to a single line, for typing indicators and logs. */
export function oneLine(text, limit = tunables.text.lineLimit) {
    const flat = String(text ?? '').replace(/\s+/g, ' ').trim();
    return flat.length > limit ? `${flat.slice(0, limit - 1)}…` : flat;
}
/**
 * Turn model Markdown into what WhatsApp actually renders.
 *
 * WhatsApp's own help page lists the supported syntax: `_italic_`, `*bold*`,
 * `~strike~`, triple-backtick monospace, single-backtick inline code, bullet
 * lists with `- ` or `* `, numbered lists, and `> ` quotes. It renders no
 * headings and no tables, so those are converted rather than stripped: a
 * heading becomes a bold line and a table row becomes a bullet with `·`
 * separators, because losing the data is worse than losing the layout.
 */
export function plainForChat(text) {
    const lines = String(text ?? '').split('\n');
    const out = [];
    let inFence = false;
    for (const line of lines) {
        if (/^\s*```/.test(line)) {
            // A fence line carries the language tag and would print it literally;
            // the code inside is kept as plain text.
            inFence = !inFence;
            continue;
        }
        if (inFence) {
            out.push(line);
            continue;
        }
        if (/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line))
            continue; // table divider
        if (/^\s*\|.*\|\s*$/.test(line)) {
            const cells = line
                .trim()
                .replace(/^\|/, '')
                .replace(/\|$/, '')
                .split('|')
                .map((cell) => cell.trim())
                .filter((cell) => cell.length > 0);
            if (cells.length > 0)
                out.push(`- ${cells.join(' · ')}`);
            continue;
        }
        let converted = line;
        if (/^\s*#{1,6}\s+/.test(converted)) {
            converted = `*${converted.replace(/^\s*#{1,6}\s+/, '').trim()}*`;
        }
        converted = converted
            .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '$1')
            .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
            .replace(/\*\*([^*]+)\*\*/g, '*$1*')
            .replace(/(^|\W)__([^_]+)__/g, '$1_$2_')
            .replace(/~~([^~]+)~~/g, '~$1~');
        out.push(converted);
    }
    return out.join('\n').trim();
}
/**
 * Cut one reply into the messages it should become.
 *
 * A line of three or more dashes is the section separator the channel note asks
 * the model to use. WhatsApp renders no horizontal rule, so the line carries no
 * meaning on its own; here it turns one long answer into several bubbles. A
 * reply with no separator comes back as a single section.
 */
export function splitSections(text) {
    const sections = [];
    let current = [];
    /** Flush the lines collected so far as one non-empty section. */
    const flush = () => {
        const joined = current.join('\n').trim();
        if (joined.length > 0)
            sections.push(joined);
        current = [];
    };
    for (const line of String(text ?? '').split('\n')) {
        if (/^\s*-{3,}\s*$/.test(line)) {
            flush();
            continue;
        }
        current.push(line);
    }
    flush();
    return sections;
}
/**
 * Mask a phone number for display, keeping the last four digits.
 * `5511999999999` becomes `*********9999`, the same length, so the shape stays
 * readable without printing somebody's number into a chat.
 */
export function maskPhone(value, keep = 4) {
    const digits = String(value ?? '').replace(/[^0-9]/g, '');
    if (digits.length === 0)
        return '';
    if (digits.length <= keep)
        return '*'.repeat(digits.length);
    return `${'*'.repeat(digits.length - keep)}${digits.slice(-keep)}`;
}
