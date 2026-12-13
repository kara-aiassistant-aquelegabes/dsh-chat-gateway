/**
 * kara-chat-gateway: an in-process WhatsApp channel for DSH.
 *
 * One Baileys socket lives for the whole process. The form fields are volatile,
 * so the host applies edits without remounting the plugin: this module
 * reconciles the live configuration every couple of seconds and starts, stops
 * or re-pairs the driver accordingly. A change of channel state therefore never
 * needs a restart.
 */

import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createBridge } from './bridge.js';
import { Config, resolveConfig } from './config.js';
import { createWhatsAppDriver } from './drivers/whatsapp.js';
import { planTransition } from './lifecycle.js';
import { formatModel } from './models.js';
import { createRuntime } from './runtime.js';
import { buildAskTool } from './tools.js';
import { clearAuthInvalid, isAuthInvalid, markAuthInvalid, markPairingStarted } from './state.js';

export const name = 'kara-chat-gateway';

/** The agents service is the hard dependency; everything else is optional. */
export const inject = ['agents'];

export { Config };

const RECONCILE_MS = 2000;

/** Same-origin JSON route the configuration page reads the model catalog from. */
const MODELS_ROUTE = '/kara-chat-gateway/models';

/**
 * Process-scope channel holder. It outlives one plugin instance because a
 * volatile edit does not remount the plugin, and because a restart of the
 * plugin must not drop a healthy socket.
 */
const HOLDER = {
  driver: null,
  authDir: null,
  bridge: null,
  runtime: null,
  started: false,
  lastPairingReset: false,
  firstRun: true,
  timer: null,
  log: null,
};

function log(text) {
  (HOLDER.log ?? console.log)(`[chat-gateway] ${text}`);
}

/** A stable facade so a bridge never holds a stale driver instance. */
function driverFacade() {
  return {
    sendText: (...args) => HOLDER.driver.sendText(...args),
    deleteMessage: (...args) => HOLDER.driver.deleteMessage(...args),
    sendReaction: (...args) => HOLDER.driver.sendReaction(...args),
    sendTyping: (...args) => HOLDER.driver.sendTyping(...args),
    sendFile: (...args) => HOLDER.driver.sendFile(...args),
    leaveGroup: (...args) => HOLDER.driver.leaveGroup(...args),
    status: () => (HOLDER.driver ? HOLDER.driver.status() : { connected: false, ownUser: null, pairing: false, qr: null }),
  };
}

function stateFileFor(authDir) {
  return join(dirname(authDir), 'state.json');
}

function createDriver(authDir, getSnapshot) {
  const driver = createWhatsAppDriver({
    authDir,
    log,
    getPairingPhone: () => getSnapshot().pairingPhone,
    // Never let a rejection escape into the driver: an unhandled one is a fatal
    // load failure for the host, which is how one bad chat took the GUI down.
    onInbound: (record) =>
      Promise.resolve()
        .then(() => HOLDER.bridge?.handleInbound(record))
        .catch((error) => log(`inbound failed: ${error instanceof Error ? error.message : String(error)}`)),
    onGroupJoined: (groupJid) => {
      if (HOLDER.bridge?.isKnownGroup(groupJid)) return;
      log(`added to a group outside the allowlist: ${groupJid}`);
      if (HOLDER.bridge?.shouldLeaveForeignGroups()) {
        void driver.leaveGroup(groupJid).catch((error) => log(`groupLeave failed: ${error instanceof Error ? error.message : String(error)}`));
      }
    },
    onLoggedOut: (reason) => {
      HOLDER.started = false;
      markAuthInvalid(stateFileFor(authDir), reason);
      log('credential invalidated; turn on pairingReset to pair again');
    },
  });
  return driver;
}

/**
 * One socket per process, whatever the loader does with module instances.
 *
 * A remount hands this plugin a fresh module state, so `HOLDER` alone cannot see
 * a socket left behind by the previous instance. The live driver is recorded on
 * `globalThis` under a symbol and a stale one is stopped: two sockets on one
 * device credential make WhatsApp close one of them and the channel loops
 * between connected and reconnecting.
 */
const LIVE_SOCKET = Symbol.for('kara.chat-gateway.live-socket');

function adoptSocket() {
  const previous = globalThis[LIVE_SOCKET];
  if (previous && previous !== HOLDER.driver) {
    try {
      previous.stop();
    } catch {
      /* the old socket is already closed */
    }
  }
  globalThis[LIVE_SOCKET] = HOLDER.driver;
}

/** Replace the driver when the credential directory changes. */
function ensureDriver(authDir, getSnapshot) {
  if (HOLDER.driver && HOLDER.authDir === authDir) return false;
  if (HOLDER.driver) {
    HOLDER.driver.stop();
    HOLDER.started = false;
  }
  HOLDER.authDir = authDir;
  HOLDER.driver = createDriver(authDir, getSnapshot);
  adoptSocket();
  return Boolean(HOLDER.driver);
}

/**
 * Bring the socket in line with the current configuration.
 * @param {() => object} getSnapshot live config reader
 */
function reconcile(getSnapshot) {
  const snapshot = getSnapshot();
  const stateFile = stateFileFor(snapshot.authDir);
  let authInvalid = false;
  try {
    authInvalid = isAuthInvalid(stateFile);
  } catch {
    /* an unreadable state file must not stop the channel */
  }

  const plan = planTransition(
    {
      started: HOLDER.started,
      lastPairingReset: HOLDER.lastPairingReset,
      authInvalid,
      authDir: HOLDER.authDir,
      hasCredential: existsSync(join(snapshot.authDir, 'creds.json')),
      firstRun: HOLDER.firstRun,
    },
    snapshot,
  );
  HOLDER.firstRun = false;
  HOLDER.lastPairingReset = plan.lastPairingReset;

  if (plan.staleReset) {
    log('pairingReset is still on from a previous session and the credential looks healthy; switch it off instead (no reset was performed)');
  }

  const replaced = ensureDriver(snapshot.authDir, getSnapshot);
  if (replaced) HOLDER.started = false;

  if (plan.stop && !replaced) {
    HOLDER.driver.stop();
    HOLDER.started = false;
    log('channel stopped');
  }
  if (plan.reset) {
    log('pairingReset is on: discarding the stored credential and pairing again');
    HOLDER.driver.resetCredential();
    clearAuthInvalid(stateFile);
    markPairingStarted(stateFile);
  }
  if (plan.start) {
    HOLDER.started = true;
    void HOLDER.driver.start().catch((error) => {
      HOLDER.started = false;
      log(`start failed: ${error instanceof Error ? error.message : String(error)}`);
    });
  }
}

/**
 * Plugin entry.
 * @param {object} ctx cordis context
 * @param {object} rawConfig parsed Config (volatile fields are live references)
 */
export function apply(ctx, rawConfig = {}) {
  const raw = rawConfig ?? {};
  const getSnapshot = () => resolveConfig(raw);
  const initial = getSnapshot();
  for (const problem of initial.problems) log(`config: ${problem}`);

  mkdirSync(dirname(stateFileFor(initial.authDir)), { recursive: true });

  // The runtime and bridge are cheap and must exist before the driver can
  // deliver anything; they are rebuilt per plugin instance.
  //
  // The session cwd has to be the workspace path the tab is registered with: the
  // host validates a session against a workspace by comparing the stored cwd with
  // the workspace path, so running in `/app/data` and grouping under
  // `/app/data/whatsapp` is refused with "its cwd resolves to '/app/data'".
  const sessionRoot = initial.sessionGroup || initial.workspace || undefined;
  HOLDER.runtime = createRuntime(ctx, {
    cwd: sessionRoot,
    sessionPrefix: 'chat',
    log,
    workspacePath: sessionRoot,
    getSnapshot,
  });
  HOLDER.bridge = createBridge({
    getSnapshot,
    runtime: HOLDER.runtime,
    driver: driverFacade(),
    log,
  });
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
    }, RECONCILE_MS);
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
    // down: two live sockets on one device credential make WhatsApp close one
    // and the channel loops between connected and reconnecting forever.
    try {
      HOLDER.driver?.stop();
    } catch {
      /* the socket is already gone */
    }
    HOLDER.driver = null;
    HOLDER.started = false;
    HOLDER.bridge = null;
    HOLDER.runtime = null;
    if (globalThis[LIVE_SOCKET]) globalThis[LIVE_SOCKET] = null;
  });

  // The page cannot read the llm service, so it asks this bundle's own route.
  // The payload is read-only: no writes, and only the catalog plus the policy.
  //
  // The registration goes through `ctx.inject` because `webServer` may not be
  // mounted yet when this plugin applies; reading it eagerly left the route at
  // 404 until the plugin happened to be remounted, which is what happened on
  // 12/12 when the page loaded before the HTTP surface existed.
  const registerModelsRoute = (webServer) => {
    if (!webServer?.register) {
      log('webServer is unavailable; the model catalog will fall back to a text field');
      return undefined;
    }
    const handler = async (req, res) => {
      const origin = req.headers?.origin;
      const host = req.headers?.host;
      if (origin && host) {
        let sameOrigin = false;
        try {
          sameOrigin = new URL(origin).host === host;
        } catch {
          sameOrigin = false;
        }
        if (!sameOrigin) {
          res.statusCode = 403;
          res.end(JSON.stringify({ error: 'cross-origin request refused' }));
          return;
        }
      }
      if (req.method !== 'GET') {
        res.statusCode = 405;
        res.end(JSON.stringify({ error: 'read-only route' }));
        return;
      }
      const snapshot = getSnapshot();
      let providers = [];
      try {
        providers = (await HOLDER.runtime?.listModels?.()) ?? [];
      } catch (error) {
        log(`model catalog failed: ${error instanceof Error ? error.message : String(error)}`);
      }
      const body = JSON.stringify({
        providers,
        defaultModel: snapshot.defaultModel ? formatModel(snapshot.defaultModel) : '',
        allowedModels: snapshot.allowedModels,
        hostDefault: formatModel(HOLDER.runtime?.hostDefault?.() ?? null),
      });
      res.setHeader('content-type', 'application/json; charset=utf-8');
      res.setHeader('cache-control', 'no-store');
      res.statusCode = 200;
      res.end(body);
    };
    return webServer.register({ kind: 'prefix', path: MODELS_ROUTE, handler });
  };

  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (child) => {
      child.effect(() => registerModelsRoute(child.webServer) ?? (() => {}), 'kara-chat-gateway: models route');
    });
  } else {
    const webServer = typeof ctx.get === 'function' ? ctx.get('webServer') : ctx.webServer;
    const dispose = registerModelsRoute(webServer);
    if (typeof dispose === 'function') ctx.effect(() => dispose, 'kara-chat-gateway: models route');
  }

  /**
   * The question tool lives on this plugin's context, so every session sees it:
   * reaching the operator is a property of the channel, not of a chat session.
   * The bridge is read at call time because a remount replaces it.
   */
  const registerAskTool = (tools) => {
    if (!tools?.register) {
      log('the tool registry is unavailable; whatsapp_ask is not registered');
      return undefined;
    }
    const describeSession = (agent) => {
      const session = agent?.session;
      try {
        const current = ctx.get?.('sessionTitle')?.get?.(session);
        const title = String(typeof current === 'string' ? current : current?.title ?? '').trim();
        if (title) return title;
      } catch {
        /* the title service is optional */
      }
      return String(session?.header?.id ?? '').split(':').pop() || 'DSH';
    };
    /**
     * Hand the expired question to the interface.
     *
     * `ctx.userQuestions` is the same seam `ask_user_question` uses, and the
     * answer UI for it is the Web card, so the session waits there exactly as it
     * would have without the channel. No answerer, or an agent the registry no
     * longer knows, returns null and the tool reports the timeout.
     */
    const escalate = async ({ question, detail, options, multiSelect, agent, signal }) => {
      const userQuestions = typeof ctx.get === 'function' ? ctx.get('userQuestions') : ctx.userQuestions;
      if (!userQuestions?.ask || !agent) {
        log('the question expired in the chat and userQuestions is unavailable; the turn goes on without it');
        return null;
      }
      try {
        const answer = await userQuestions.ask({
          questions: [
            {
              id: 'whatsapp_ask',
              question,
              ...(detail ? { detail } : {}),
              ...(options.length > 0 ? { options } : {}),
              ...(multiSelect ? { multiSelect: true } : {}),
            },
          ],
          agent,
          ...(signal ? { signal } : {}),
        });
        const item = answer?.answers?.[0] ?? { selected: [], custom: '' };
        return { answered: true, selected: [...(item.selected ?? [])], custom: item.custom ?? '', source: 'web' };
      } catch (error) {
        log(`the question could not be handed to the interface: ${error instanceof Error ? error.message : String(error)}`);
        return null;
      }
    };
    return tools.register(
      buildAskTool({
        ask: (input) => {
          const bridge = HOLDER.bridge;
          if (!bridge?.ask) {
            return Promise.resolve({ answered: false, selected: [], error: 'the channel is not ready' });
          }
          return bridge.ask(input);
        },
        describeSession,
        escalate,
        registry: ctx.agents,
        log,
      }),
    );
  };

  const toolsNow = typeof ctx.get === 'function' ? ctx.get('tools') : ctx.tools;
  if (toolsNow?.register) {
    ctx.effect(() => {
      const dispose = registerAskTool(toolsNow);
      return () => {
        if (typeof dispose === 'function') dispose();
      };
    }, 'kara-chat-gateway: whatsapp_ask');
  } else if (typeof ctx.inject === 'function') {
    // `tools` may not be mounted yet when this plugin applies, the same way the
    // HTTP surface was not. Wait for it instead of losing the registration.
    ctx.inject(['tools'], (child) => {
      child.effect(() => {
        const dispose = registerAskTool(child.tools);
        return () => {
          if (typeof dispose === 'function') dispose();
        };
      }, 'kara-chat-gateway: whatsapp_ask');
    });
  } else {
    log('the tool registry is unavailable; whatsapp_ask is not registered');
  }

  log(initial.enabled ? `channel enabled (authDir=${initial.authDir})` : 'disabled: enable the channel on Settings > Plugins');
  return { enabled: initial.enabled, authDir: initial.authDir, status: () => HOLDER.driver?.status() ?? null };
}
