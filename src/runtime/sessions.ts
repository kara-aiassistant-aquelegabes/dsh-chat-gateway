/**
 * Session discovery and naming for the chat runtime.
 *
 * Sessions a chat may be bound to are read from the host persistence service;
 * the archive filter and the workspace check live here so the chat list never
 * offers a session the gateway could not open.
 */

import { resolve } from 'node:path';
import { SessionId } from '@deepseek-ai/dsh-session';
import type { Agent } from '@deepseek-ai/dsh-agent';
import { tunables } from '../config-loader.js';
import type { RuntimeBaseDeps } from '../runtime.js';
import type { SessionListRow, SessionStat } from '../types.js';

/** Header fields the session list reads from a stored session. */
interface SessionHeaderLike {
  readonly id?: unknown;
  readonly cwd?: unknown;
  readonly createdAt?: unknown;
  readonly origin?: unknown;
  readonly isSeeded?: unknown;
}

/** One stored session snapshot as the persistence service reports it. */
interface SessionSnapshotLike {
  readonly header?: SessionHeaderLike | null;
}

/** Session persistence service used for listing and stat reads. */
interface SessionPersistenceService {
  list?(): Promise<readonly SessionSnapshotLike[] | null | undefined> | readonly SessionSnapshotLike[] | null | undefined;
  stat?(id: SessionId): Promise<SessionSnapshotLike | null | undefined> | SessionSnapshotLike | null | undefined;
  flushAll?(): void | Promise<unknown>;
}

/** Session title service that pins an explicit title on a session. */
interface SessionTitleService {
  get?(session: unknown): string | { readonly title?: unknown } | null | undefined;
  rename?(session: unknown, title: string): void;
}

/** Workspace registry surface the runtime reads and creates workspaces through. */
interface WorkspaceRegistryService {
  readonly archivedSessionIds?: unknown;
}

/** Workspace a session has to belong to before the gateway can open it. */
export function sessionWorkspace(cwd: string | undefined): string {
  return cwd ?? process.cwd();
}

/**
 * Sessions archived in the Web interface.
 *
 * The archive set is registry-global and means "hidden from every grouping
 * surface"; reading the getter per call keeps the filter current.
 */
export function archivedSessions(deps: RuntimeBaseDeps): Set<string> {
  const registry = deps.get<WorkspaceRegistryService>('workspaceRegistry');
  const list = registry?.archivedSessionIds;
  return new Set((Array.isArray(list) ? list : []).map((id) => String(id)));
}

/** Title DSH shows for a live session, when there is one. */
export function titleOf(deps: RuntimeBaseDeps, agent: Agent | null | undefined): string {
  if (!agent?.session) return '';
  try {
    const current = deps.get<SessionTitleService>('sessionTitle')?.get?.(agent.session);
    return String(typeof current === 'string' ? current : current?.title ?? '').trim();
  } catch {
    return '';
  }
}

/**
 * Sessions a chat may be bound to, newest first.
 *
 * Subagent children, fork seeds, archived sessions and sessions from another
 * working directory are left out, so the menu only offers openable sessions.
 */
export async function listSessions(
  deps: RuntimeBaseDeps,
  { limit = tunables.runtime.sessionListLimit }: { limit?: number } = {},
): Promise<SessionListRow[]> {
  const persistence = deps.get<SessionPersistenceService>('sessionPersistence');
  if (!persistence?.list) return [];
  let snapshots: readonly SessionSnapshotLike[] = [];
  try {
    snapshots = (await persistence.list()) ?? [];
  } catch (error) {
    deps.log(`listing sessions failed: ${error instanceof Error ? error.message : String(error)}`);
    return [];
  }
  const wanted = resolve(sessionWorkspace(deps.cwd));
  const archived = archivedSessions(deps);
  const rows: SessionListRow[] = [];
  for (const snapshot of snapshots) {
    const header = snapshot?.header ?? {};
    const id = String(header.id ?? '');
    if (!id) continue;
    if (header.cwd && resolve(String(header.cwd)) !== wanted) continue;
    if (header.origin === 'subagent') continue;
    if (header.isSeeded) continue;
    if (archived.has(id)) continue;
    const agent = deps.ctx.agents.get?.(SessionId(id)) ?? null;
    rows.push({ id, createdAt: Number(header.createdAt) || 0, alive: Boolean(agent), title: titleOf(deps, agent) });
  }
  rows.sort((left, right) => right.createdAt - left.createdAt);
  const size = Math.max(1, Math.floor(Number(limit) || tunables.runtime.sessionListLimit));
  return rows.slice(0, size);
}

/**
 * Header of one stored session, for validating a binding before it is written.
 *
 * A session from another working directory or archived in the interface is
 * answered as unknown, instead of failing at the first message.
 */
export async function statSession(deps: RuntimeBaseDeps, id: string): Promise<SessionStat | null> {
  const persistence = deps.get<SessionPersistenceService>('sessionPersistence');
  if (!persistence?.stat || !id) return null;
  try {
    const snapshot = await persistence.stat(SessionId(String(id)));
    if (!snapshot?.header) return null;
    const rawCwd = snapshot.header.cwd;
    const stored = rawCwd === null || rawCwd === undefined ? null : String(rawCwd);
    if (stored && resolve(String(stored)) !== resolve(sessionWorkspace(deps.cwd))) return null;
    const settled = String(snapshot.header.id ?? id);
    if (archivedSessions(deps).has(settled)) return null;
    return { id: settled, cwd: stored };
  } catch {
    return null;
  }
}

/**
 * Give the session its explicit title, then push it to disk.
 *
 * A session that already has a title keeps it on resume, which preserves a
 * hand rename; `isNew` lets a freshly created session replace a derived name.
 */
export function ensureSessionTitle(
  deps: RuntimeBaseDeps,
  agent: Agent | null | undefined,
  text: string | undefined,
  isNew: boolean,
): void {
  const service = deps.get<SessionTitleService>('sessionTitle');
  const session = agent?.session;
  if (!service?.rename || !session || !text) return;
  try {
    const current = service.get?.(session);
    const existing = String(typeof current === 'string' ? current : current?.title ?? '').trim();
    if (existing.length > 0 && !isNew) return;
    service.rename(session, text);
    deps.log(`session ${String(session.id)} named "${text}"`);
  } catch (error) {
    deps.log(`session ${String(session.id)} could not be renamed: ${error instanceof Error ? error.message : String(error)}`);
    return;
  }
  const persistence = deps.get<SessionPersistenceService>('sessionPersistence');
  if (persistence?.flushAll) {
    Promise.resolve()
      .then(() => persistence.flushAll?.())
      .catch((error) => deps.log(`title flush failed: ${error instanceof Error ? error.message : String(error)}`));
  }
}
