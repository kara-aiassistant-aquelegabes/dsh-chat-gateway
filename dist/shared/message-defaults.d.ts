/**
 * Default texts of every canned reply, per content locale.
 *
 * The configuration stores whatever the operator typed. When the stored value is
 * empty or still equals one of these defaults, the effective text follows the
 * selected locale, so switching language also switches the default replies.
 * A value the operator edited is never touched.
 *
 * Both halves of the plugin import this module: the host resolves replies from
 * it and the browser client shows the same defaults on the Messages tab, so the
 * two tables cannot drift. The texts use the markup WhatsApp renders: *bold*
 * labels, "- " bullets and `inline` command names.
 */
/** Content locales the canned replies are written in. */
export declare const LOCALES: readonly ["en", "pt-BR", "es"];
/** One content locale of the canned replies. */
export type ContentLocale = (typeof LOCALES)[number];
declare const EN: {
    readonly help: string;
    readonly ping: string;
    readonly refusal: "This number is not authorized on this channel.";
    readonly paused: "Channel paused. Use /resume to reopen.";
    readonly resumed: "Channel reopened.";
    readonly sessionReset: "Session closed. The next message opens a new one.";
    readonly sessionNone: "There was no session to close.";
    readonly unknownCommand: "Unknown command. Use /help.";
    readonly sendUsage: "Usage: /send <absolute path>";
    readonly sendFailed: "*Send failed:* %error%";
    readonly modelList: string;
    readonly modelChanged: "*Model set to:* %model%";
    readonly modelError: "I could not switch: %reason%";
    readonly turnFailed: "I could not run this turn: %reason%";
    readonly sessionList: string;
    readonly sessionChanged: "Session changed to %session%";
    readonly sessionUnknown: "I could not find the session %session%. Use /sessions and try again.";
    readonly turnSummary: string;
};
/** Keys of one canned reply, in the order the page shows them. */
export type MessageKey = keyof typeof EN;
/** Every default text, keyed by content locale. */
export declare const MESSAGES_BY_LOCALE: Record<ContentLocale, Record<MessageKey, string>>;
/** Keys of a canned reply, in the order the page shows them. */
export declare const MESSAGE_KEYS: MessageKey[];
/** Normalize anything into a supported content locale. */
export declare function normalizeLocale(value: unknown): ContentLocale;
/** The default text of one reply for a content locale. */
export declare function defaultMessage(key: MessageKey, locale: unknown): string;
/**
 * Every default this key ever had, across locales. A stored value matching one
 * of these is still "the default" and keeps following the locale.
 */
export declare function isDefaultMessage(key: MessageKey, value: unknown): boolean;
/**
 * Effective text of a reply: the operator's own text when there is one, the
 * locale default otherwise.
 */
export declare function effectiveMessage(key: MessageKey, stored: unknown, locale: unknown): string;
export {};
