/**
 * Session identity for gateway conversations.
 *
 * A DM session is `chat:whatsapp:<number>:<number>` and a group session is
 * `chat:whatsapp:<group-id>:group`. The id is durable and readable in the DSH
 * Web session list, and it is the only thing the outbound path needs to know
 * where to deliver a reply.
 */

const SAFE = /[^A-Za-z0-9._+-]/g;

/** Session id options of a gateway conversation. */
export interface SessionIdOptions {
  readonly prefix?: string;
  readonly platform?: string;
}

/** Parts of a gateway session id. */
export interface ParsedGatewaySessionId {
  readonly platform: string;
  readonly channel: string;
  readonly user: string;
  readonly kind: 'group' | 'dm';
}

/** Replace every character that is unsafe in a session id path segment. */
export function sanitize(value: unknown): string {
  return String(value).replace(SAFE, '_');
}

/** Session id for a direct conversation. */
export function dmSessionId(user: unknown, { prefix = 'chat', platform = 'whatsapp' }: SessionIdOptions = {}): string {
  const safe = sanitize(user);
  return `${prefix}:${platform}:${safe}:${safe}`;
}

/** Session id for a group conversation. */
export function groupSessionId(user: unknown, { prefix = 'chat', platform = 'whatsapp' }: SessionIdOptions = {}): string {
  return `${prefix}:${platform}:${sanitize(user)}:group`;
}

/**
 * Read a gateway session id back into its parts.
 *
 * `/new` rotates an id by appending `-<stamp>` inside the last segment, so a
 * rotated group session arrives as `...:group-1x2y3z`. Reading only the exact
 * word `group` classified that session as a direct chat, which is why the
 * rotated form is checked by prefix.
 *
 * @returns `{ platform, channel, user, kind }`, or null for any other session.
 */
export function parseGatewaySessionId(id: unknown, prefix = 'chat'): ParsedGatewaySessionId | null {
  const parts = String(id).split(':');
  if (parts.length !== 4) return null;
  const [head, platform, channel, user] = parts;
  if (head !== prefix || !platform || !channel || !user) return null;
  const group = user === 'group' || user.startsWith('group-');
  return { platform, channel, user, kind: group ? 'group' : 'dm' };
}

/** Whether a session id names a group conversation. */
export function isGroupSession(id: unknown, prefix = 'chat'): boolean {
  return parseGatewaySessionId(id, prefix)?.kind === 'group';
}

/** WhatsApp JID a session delivers to, so outbound needs no extra map. */
export function jidForSession(parsed: ParsedGatewaySessionId | null | undefined): string | null {
  if (!parsed) return null;
  return parsed.kind === 'group' ? `${parsed.channel}@g.us` : `${parsed.channel}@s.whatsapp.net`;
}
