/**
 * kara-chat-gateway: an in-process WhatsApp channel for DSH.
 *
 * The plugin keeps one Baileys socket alive for the whole process, resolves
 * the current configuration on every inbound message (the form fields are
 * volatile, so the host applies edits without remounting the plugin), and
 * drives one agent per chat session with the preset the route assigns.
 */

import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createBridge } from './bridge.js';
import { Config, resolveConfig } from './config.js';
import { createWhatsAppDriver } from './drivers/whatsapp.js';
import { createRuntime } from './runtime.js';
import { clearAuthInvalid, isAuthInvalid, markAuthInvalid, markPairingStarted } from './state.js';

export const name = 'kara-chat-gateway';

/** The agents service is the hard dependency; everything else is optional. */
export const inject = ['agents'];

export { Config };

/**
 * Live drivers are process scope on purpose: a config edit must not drop the
 * WhatsApp socket, so the registry outlives one plugin instance and a fresh
 * apply reuses whatever is already connected.
 */
const REGISTRY = new Map();

function log(text) {
  console.log(`[chat-gateway] ${text}`);
}

function stopDriver(entry) {
  try {
    entry.driver.stop();
  } catch (error) {
    log(`driver stop failed: ${error instanceof Error ? error.message : String(error)}`);
  }
  REGISTRY.delete(entry.authDir);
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

  if (!initial.enabled) {
    for (const entry of [...REGISTRY.values()]) stopDriver(entry);
    log('disabled: enable the channel on Settings > Plugins');
    return { enabled: false };
  }

  const authDir = initial.authDir;
  const stateFile = join(dirname(authDir), 'state.json');
  mkdirSync(dirname(stateFile), { recursive: true });

  let entry = REGISTRY.get(authDir);
  if (!entry) {
    const holder = {
      authDir,
      pristine: true,
      bridge: null,
      runtime: null,
      lastPairingReset: false,
      timer: null,
      driver: null,
    };
    holder.driver = createWhatsAppDriver({
      authDir,
      log,
      onInbound: (record) => holder.bridge?.handleInbound(record),
      onGroupJoined: (groupJid) => {
        const wanted = holder.bridge ? getSnapshot().group.jid?.jid : null;
        if (wanted && groupJid === wanted) return;
        log(`added to a group outside the allowlist: ${groupJid}`);
        if (getSnapshot().group.foreign === 'leave') {
          void holder.driver.leaveGroup(groupJid).catch((error) => log(`groupLeave failed: ${error instanceof Error ? error.message : String(error)}`));
        }
      },
      onLoggedOut: (reason) => {
        markAuthInvalid(stateFile, reason);
        log('credential invalidated; turn on pairingReset to pair again');
      },
    });
    REGISTRY.set(authDir, holder);
    entry = holder;
    process.once('exit', () => {
      try {
        holder.driver.stop();
      } catch {
        /* process is going away */
      }
    });
  }

  const runtime = createRuntime(ctx, { cwd: initial.workspace || undefined, sessionPrefix: 'chat', log });
  const bridge = createBridge({ getSnapshot, runtime, driver: entry.driver, stateFile, log });
  entry.bridge = bridge;
  entry.runtime = runtime;
  bridge.wire();

  // Pairing reset is a rising edge on a volatile boolean: act once per flip.
  const handlePairing = (snapshot) => {
    if (snapshot.pairingReset === entry.lastPairingReset) return;
    entry.lastPairingReset = snapshot.pairingReset;
    if (!snapshot.pairingReset) return;
    log('pairingReset is on: discarding the stored credential and pairing again');
    entry.driver.resetCredential();
    entry.driver.stop();
    clearAuthInvalid(stateFile);
    markPairingStarted(stateFile);
    void entry.driver.start().catch((error) => log(`pairing restart failed: ${error instanceof Error ? error.message : String(error)}`));
  };
  handlePairing(getSnapshot());

  if (entry.pristine) {
    entry.pristine = false;
    if (isAuthInvalid(stateFile)) {
      log('stored credential was logged out; turn on pairingReset to pair again');
    } else {
      void entry.driver.start().catch((error) => log(`start failed: ${error instanceof Error ? error.message : String(error)}`));
    }
  }

  if (!entry.timer) {
    entry.timer = setInterval(() => {
      try {
        handlePairing(getSnapshot());
      } catch (error) {
        log(`config poll failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }, 2000);
    entry.timer.unref?.();
  }

  ctx.effect(() => () => {
    if (entry.timer) {
      clearInterval(entry.timer);
      entry.timer = null;
    }
  });

  log(`channel enabled (authDir=${authDir})`);
  return { enabled: true, authDir, status: () => entry.driver.status() };
}
