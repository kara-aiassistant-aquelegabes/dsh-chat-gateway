/**
 * Session discovery and naming for the chat runtime.
 *
 * Sessions a chat may be bound to are read from the host persistence service;
 * the archive filter and the workspace check live here so the chat list never
 * offers a session the gateway could not open.
 */
import type { Agent } from '@deepseek-ai/dsh-agent';
import type { RuntimeBaseDeps } from '../runtime.js';
import type { SessionListRow, SessionStat } from '../types.js';
/** Workspace a session has to belong to before the gateway can open it. */
export declare function sessionWorkspace(cwd: string | undefined): string;
/**
 * Sessions archived in the Web interface.
 *
 * The archive set is registry-global and means "hidden from every grouping
 * surface"; reading the getter per call keeps the filter current.
 */
export declare function archivedSessions(deps: RuntimeBaseDeps): Set<string>;
/** Title DSH shows for a live session, when there is one. */
export declare function titleOf(deps: RuntimeBaseDeps, agent: Agent | null | undefined): string;
/**
 * Sessions a chat may be bound to, newest first.
 *
 * Subagent children, fork seeds, archived sessions and sessions from another
 * working directory are left out, so the menu only offers openable sessions.
 */
export declare function listSessions(deps: RuntimeBaseDeps, { limit }?: {
    limit?: number;
}): Promise<SessionListRow[]>;
/**
 * Header of one stored session, for validating a binding before it is written.
 *
 * A session from another working directory or archived in the interface is
 * answered as unknown, instead of failing at the first message.
 */
export declare function statSession(deps: RuntimeBaseDeps, id: string): Promise<SessionStat | null>;
/**
 * Give the session its explicit title, then push it to disk.
 *
 * A session that already has a title keeps it on resume, which preserves a
 * hand rename; `isNew` lets a freshly created session replace a derived name.
 */
export declare function ensureSessionTitle(deps: RuntimeBaseDeps, agent: Agent | null | undefined, text: string | undefined, isNew: boolean): void;
