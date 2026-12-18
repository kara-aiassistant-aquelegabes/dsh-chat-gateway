/**
 * Chat commands of the bridge: parsing, the session menu and every `/verb`.
 *
 * Each command keeps its exact reply template and log line; the larger ones
 * are split into named steps so the switch stays readable.
 */
import type { BridgeState } from '../bridge.js';
import type { InboundRecord, ResolvedConfig, SessionListRow } from '../types.js';
/** A command line split into its verb and argument. */
export interface ParsedCommand {
    readonly verb: string;
    readonly argument: string;
}
/** Command handling bound to one bridge instance. */
export interface Commands {
    handleCommand(record: InboundRecord, sessionId: string, command: ParsedCommand, snapshot: ResolvedConfig, canonicalUser: string): Promise<boolean>;
}
/** Split a command line into its verb and argument. */
export declare function parseCommand(text: unknown): ParsedCommand | null;
/** Short stamp for the session menu: `dd/MM HH:mm` in the configured zone. */
export declare function shortStamp(ms: number, timeZone: string | null | undefined): string;
/** One line of the session menu: when it was created and how to recognise it. */
export declare function sessionLabel(row: SessionListRow | null | undefined, timeZone: string | null | undefined): string;
/**
 * Print the sessions a chat may be bound to, and remember the numbering.
 *
 * Only this chat's own sessions and the ones the gateway did not name are
 * listed: another number's conversation is not this operator's to open.
 */
export declare function showSessions(state: BridgeState, record: InboundRecord, currentId: string, snapshot: ResolvedConfig, canonicalUser: string): Promise<void>;
/** Build the command handler bound to one bridge instance. */
export declare function createCommands(state: BridgeState): Commands;
/** Dispatch one parsed command for a chat message. */
export declare function handleCommand(state: BridgeState, record: InboundRecord, sessionId: string, command: ParsedCommand, snapshot: ResolvedConfig, canonicalUser: string): Promise<boolean>;
