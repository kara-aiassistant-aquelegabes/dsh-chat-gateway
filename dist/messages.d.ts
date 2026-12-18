/**
 * Template rendering for the canned replies.
 *
 * Every built-in message is a template string with `%name%` placeholders. An
 * unknown placeholder stays literal, so a typo shows up in the chat instead of
 * silently becoming an empty string.
 */
/** Render `%name%` placeholders from a plain variables object. */
export declare function renderTemplate(template: unknown, variables?: Record<string, unknown>): string;
/** Placeholder names this plugin fills, for documentation and for tests. */
export declare const TEMPLATE_VARIABLES: string[];
