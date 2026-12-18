/**
 * Template rendering for the canned replies.
 *
 * Every built-in message is a template string with `%name%` placeholders. An
 * unknown placeholder stays literal, so a typo shows up in the chat instead of
 * silently becoming an empty string.
 */

/** Render `%name%` placeholders from a plain variables object. */
export function renderTemplate(template: unknown, variables: Record<string, unknown> = {}): string {
  return String(template ?? '').replace(/%([a-zA-Z_][a-zA-Z0-9_]*)%/g, (match, name: string) => {
    const value = variables[name];
    return value === undefined || value === null ? match : String(value);
  });
}

/** Placeholder names this plugin fills, for documentation and for tests. */
export const TEMPLATE_VARIABLES: string[] = [
  'connected_status',
  'owned_number',
  'preset',
  'session',
  'chat',
  'path',
  'error',
  'command',
  'count',
  'current',
  'sessions',
  'summary',
];
