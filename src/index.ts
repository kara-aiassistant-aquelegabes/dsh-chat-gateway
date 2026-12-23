/**
 * kara-chat-gateway: an in-process WhatsApp channel for DSH.
 *
 * One Baileys socket lives for the whole process. The form fields are volatile,
 * so the host applies edits without remounting the plugin: this module
 * reconciles the live configuration every couple of seconds and starts, stops
 * or re-pairs the driver accordingly.
 */

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createBridge } from './bridge.js';
import { resolveConfig } from './config.js';
import { tunables } from './config-loader.js';
import { clearLiveSocket, driverFacade, HOLDER, log, reconcile, stateFileFor } from './host.js';
import { registerModelsRoute } from './models-route.js';
import { createRuntime } from './runtime.js';
import { registerSkill } from './skill.js';
import { registerTools } from './tool-registration.js';
import type { SkillRegistryLike } from './skill.js';
import type { ToolRegistryLike, UserQuestionsService } from './tool-registration.js';
import type { WebServerLike } from './models-route.js';
import type { RuntimeContext } from './runtime.js';
import type { DriverStatus } from './types.js';

export { Config } from './config.js';

export const name = 'kara-chat-gateway';

/** The agents service is the hard dependency; everything else is optional. */
export const inject = ['agents'];

/** Plugin context surface the entry point reads. */
export interface PluginContext extends RuntimeContext {
  readonly inject?: (deps: readonly string[], callback: (child: PluginContext) => void) => unknown;
  readonly effect: (callback: () => unknown, label?: string) => unknown;
  readonly tools?: ToolRegistryLike;
  readonly skills?: SkillRegistryLike;
  readonly webServer?: WebServerLike;
  readonly userQuestions?: UserQuestionsService;
}

/** Result returned to the host when the plugin applies. */
export interface ApplyResult {
  readonly enabled: boolean;
  readonly authDir: string;
  readonly status: () => DriverStatus | null;
}

/**
 * Plugin entry.
 * @param ctx cordis context
 * @param rawConfig parsed Config (volatile fields are live references)
 */
export function apply(ctx: PluginContext, rawConfig: unknown = {}): ApplyResult {
  const raw = rawConfig ?? {};
  /** Resolve the current configuration snapshot on demand. */
  const getSnapshot = () => resolveConfig(raw);
  const initial = getSnapshot();
  for (const problem of initial.problems) log(`config: ${problem}`);

  mkdirSync(dirname(stateFileFor(initial.authDir)), { recursive: true });

  // The runtime and bridge are cheap and must exist before the driver can
  // deliver anything; they are rebuilt per plugin instance.
  //
  // The session cwd has to be the workspace path the tab is registered with: the
  // host validates a session against a workspace by comparing the stored cwd with
  // the workspace path.
  const sessionRoot = initial.sessionGroup || initial.workspace || undefined;
  const runtime = createRuntime(ctx, {
    cwd: sessionRoot,
    sessionPrefix: 'chat',
    log,
    workspacePath: sessionRoot,
    getSnapshot,
  });
  HOLDER.runtime = runtime;
  HOLDER.bridge = createBridge({ getSnapshot, runtime, driver: driverFacade(), log });
  HOLDER.bridge.wire();

  try {
    reconcile(getSnapshot);
  } catch (error) {
    log(`reconcile failed: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (!HOLDER.timer) {
    HOLDER.timer = setInterval(() => {
      try {
        reconcile(getSnapshot);
      } catch (error) {
        log(`reconcile failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }, tunables.host.reconcileMs);
    HOLDER.timer.unref?.();
    process.once('exit', () => {
      try {
        HOLDER.driver?.stop();
      } catch {
        /* process is going away */
      }
    });
  }

  ctx.effect(() => () => {
    if (HOLDER.timer) {
      clearInterval(HOLDER.timer);
      HOLDER.timer = null;
    }
    // The loader remounts this plugin with a fresh module instance after a
    // profile or package change, so the previous instance must take its socket
    // down: two live sockets on one device credential make WhatsApp close one.
    try {
      HOLDER.driver?.stop();
    } catch {
      /* the socket is already gone */
    }
    HOLDER.driver = null;
    HOLDER.started = false;
    HOLDER.bridge = null;
    HOLDER.runtime = null;
    clearLiveSocket();
  });

  // The page cannot read the llm service, so it asks this bundle's own route.
  // The registration goes through `ctx.inject` because `webServer` may not be
  // mounted yet when this plugin applies.
  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (child) => {
      child.effect(
        () => registerModelsRoute({ webServer: child.webServer, getSnapshot, getRuntime: () => HOLDER.runtime, log }) ?? (() => {}),
        'kara-chat-gateway: models route',
      );
    });
  } else {
    const webServer = typeof ctx.get === 'function' ? (ctx.get('webServer') as WebServerLike | undefined) : ctx.webServer;
    const dispose = registerModelsRoute({ webServer, getSnapshot, getRuntime: () => HOLDER.runtime, log });
    if (typeof dispose === 'function') ctx.effect(() => dispose, 'kara-chat-gateway: models route');
  }

  /**
   * The question tool lives on this plugin's context, so every session sees it:
   * reaching the operator is a property of the channel, not of a chat session.
   * The bridge is read at call time because a remount replaces it.
   */
  const toolsNow =
    typeof ctx.get === 'function' ? (ctx.get('tools') as ToolRegistryLike | undefined) : ctx.tools;
  if (toolsNow?.register) {
    ctx.effect(() => {
      const dispose = registerTools({ ctx, tools: toolsNow, getBridge: () => HOLDER.bridge, getSnapshot, log });
      return () => {
        if (typeof dispose === 'function') dispose();
      };
    }, 'kara-chat-gateway: tools');
  } else if (typeof ctx.inject === 'function') {
    // `tools` may not be mounted yet when this plugin applies; wait for it.
    ctx.inject(['tools'], (child) => {
      child.effect(() => {
        const dispose = registerTools({ ctx, tools: child.tools, getBridge: () => HOLDER.bridge, getSnapshot, log });
        return () => {
          if (typeof dispose === 'function') dispose();
        };
      }, 'kara-chat-gateway: tools');
    });
  } else {
    log('the tool registry is unavailable; whatsapp_ask and whatsapp_send are not registered');
  }

  registerSkill(ctx, log);

  log(initial.enabled ? `channel enabled (authDir=${initial.authDir})` : 'disabled: enable the channel on Settings > Plugins');
  return { enabled: initial.enabled, authDir: initial.authDir, status: () => HOLDER.driver?.status() ?? null };
}
