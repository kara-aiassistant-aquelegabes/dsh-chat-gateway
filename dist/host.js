/**
 * Process-scope channel holder and socket lifecycle.
 *
 * One Baileys socket lives for the whole process. The holder outlives one
 * plugin instance because a volatile edit does not remount the plugin, and a
 * remount hands a fresh module state, so the live socket is also recorded on
 * `globalThis` under a symbol.
 */
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createWhatsAppDriver } from './drivers/whatsapp.js';
import { planTransition } from './lifecycle.js';
import { clearAuthInvalid, isAuthInvalid, markAuthInvalid, markPairingStarted } from './state.js';
/**
 * Process-scope channel holder.
 *
 * It outlives one plugin instance because a volatile edit does not remount the
 * plugin, and a plugin restart must not drop a healthy socket.
 */
export const HOLDER = {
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
/**
 * Read one optional host service from the narrow plugin context.
 *
 * This is the boundary where an unknown lookup becomes a structural service
 * type; call sites still guard the method they call.
 */
export function readService(ctx, name) {
    if (typeof ctx.get !== 'function')
        return undefined;
    const value = ctx.get(name);
    return value === null || value === undefined ? undefined : value;
}
/** Prefix one log line and send it to the installed logger or stdout. */
export function log(text) {
    (HOLDER.log ?? console.log)(`[chat-gateway] ${text}`);
}
/** Return the live driver, throwing when no socket was created yet. */
function requireDriver() {
    const driver = HOLDER.driver;
    if (!driver)
        throw new Error('the WhatsApp driver is not created');
    return driver;
}
/** A stable facade so a bridge never holds a stale driver instance. */
export function driverFacade() {
    return {
        sendText: (jid, text) => requireDriver().sendText(jid, text),
        deleteMessage: (jid, key) => requireDriver().deleteMessage(jid, key),
        sendReaction: (jid, key, emoji) => requireDriver().sendReaction(jid, key, emoji),
        sendTyping: (jid, state) => requireDriver().sendTyping(jid, state),
        sendFile: (jid, path) => requireDriver().sendFile(jid, path),
        leaveGroup: (jid) => requireDriver().leaveGroup(jid),
        status: () => HOLDER.driver ? HOLDER.driver.status() : { connected: false, ownUser: null, pairing: false, qr: null },
    };
}
/** State file path for a credential directory; it follows the directory. */
export function stateFileFor(authDir) {
    return join(dirname(authDir), 'state.json');
}
/** Create the WhatsApp driver wired to the holder's bridge and state file. */
export function createDriver(authDir, getSnapshot) {
    const driver = createWhatsAppDriver({
        authDir,
        log,
        getPairingPhone: () => getSnapshot().pairingPhone,
        // Never let a rejection escape into the driver: an unhandled one is a fatal
        // load failure for the host.
        onInbound: (record) => Promise.resolve()
            .then(() => HOLDER.bridge?.handleInbound(record))
            .catch((error) => log(`inbound failed: ${error instanceof Error ? error.message : String(error)}`)),
        onGroupJoined: (groupJid) => {
            if (HOLDER.bridge?.isKnownGroup(groupJid))
                return;
            log(`added to a group outside the allowlist: ${groupJid}`);
            if (HOLDER.bridge?.shouldLeaveForeignGroups()) {
                void driver
                    .leaveGroup(groupJid)
                    .catch((error) => log(`groupLeave failed: ${error instanceof Error ? error.message : String(error)}`));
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
/** Process-global slot holding the single live socket across module instances. */
const LIVE_SOCKET = Symbol.for('kara.chat-gateway.live-socket');
const globalRegistry = globalThis;
/**
 * Record the live driver globally and stop a stale one.
 *
 * Two sockets on one device credential make WhatsApp close one of them and the
 * channel loops between connected and reconnecting.
 */
function adoptSocket() {
    const previous = globalRegistry[LIVE_SOCKET];
    if (previous && previous !== HOLDER.driver) {
        try {
            previous.stop();
        }
        catch {
            /* the old socket is already closed */
        }
    }
    globalRegistry[LIVE_SOCKET] = HOLDER.driver;
}
/** Clear the process-global live socket slot when the plugin instance is torn down. */
export function clearLiveSocket() {
    if (globalRegistry[LIVE_SOCKET])
        globalRegistry[LIVE_SOCKET] = null;
}
/** Replace the driver when the credential directory changes. */
export function ensureDriver(authDir, getSnapshot) {
    if (HOLDER.driver && HOLDER.authDir === authDir)
        return false;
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
 * @param getSnapshot live config reader
 */
export function reconcile(getSnapshot) {
    const snapshot = getSnapshot();
    const stateFile = stateFileFor(snapshot.authDir);
    let authInvalid = false;
    try {
        authInvalid = isAuthInvalid(stateFile);
    }
    catch {
        /* an unreadable state file must not stop the channel */
    }
    const plan = planTransition({
        started: HOLDER.started,
        lastPairingReset: HOLDER.lastPairingReset,
        authInvalid,
        authDir: HOLDER.authDir,
        hasCredential: existsSync(join(snapshot.authDir, 'creds.json')),
        firstRun: HOLDER.firstRun,
    }, snapshot);
    HOLDER.firstRun = false;
    HOLDER.lastPairingReset = plan.lastPairingReset;
    if (plan.staleReset) {
        log('pairingReset is still on from a previous session and the credential looks healthy; switch it off instead (no reset was performed)');
    }
    const replaced = ensureDriver(snapshot.authDir, getSnapshot);
    if (replaced)
        HOLDER.started = false;
    const driver = HOLDER.driver;
    if (!driver)
        return;
    if (plan.stop && !replaced) {
        driver.stop();
        HOLDER.started = false;
        log('channel stopped');
    }
    if (plan.reset) {
        log('pairingReset is on: discarding the stored credential and pairing again');
        driver.resetCredential();
        clearAuthInvalid(stateFile);
        markPairingStarted(stateFile);
    }
    if (plan.start) {
        HOLDER.started = true;
        void driver.start().catch((error) => {
            HOLDER.started = false;
            log(`start failed: ${error instanceof Error ? error.message : String(error)}`);
        });
    }
}
