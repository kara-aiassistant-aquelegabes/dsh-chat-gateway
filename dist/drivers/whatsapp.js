/**
 * WhatsApp transport built on Baileys.
 *
 * The driver owns the socket, the credential directory and normalization; it
 * knows nothing about presets or policy. Everything it produces is a plain
 * inbound record the bridge can decide on, and everything it offers is a
 * delivery primitive the bridge can call.
 *
 * Checked against Baileys 7.2.1: `makeWASocket`, `useMultiFileAuthState`,
 * `DisconnectReason`, `downloadMediaMessage`, `isJidGroup`, `jidNormalizedUser`,
 * `sock.sendMessage(jid, { text | react | image | document })`,
 * `sock.sendPresenceUpdate`, `sock.groupLeave`, and the events
 * `connection.update`, `creds.update`, `messages.upsert`, `groups.upsert`
 * and `group-participants.update`.
 */
import { DisconnectReason, makeWASocket, useMultiFileAuthState } from '@whiskeysockets/baileys';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { tunables } from '../config-loader.js';
import { identitiesOf, normalizeInbound, userFromJid } from '../inbound.js';
import { downloadInboundImage, isImagePath } from './media.js';
export { normalizeInbound, identitiesOf, userFromJid };
/** Read the Baileys status code out of a disconnect error, when it carries one. */
function disconnectStatus(error) {
    if (error === null || typeof error !== 'object' || !('output' in error))
        return undefined;
    const output = error.output;
    if (output === null || typeof output !== 'object')
        return undefined;
    const statusCode = output.statusCode;
    return typeof statusCode === 'number' ? statusCode : undefined;
}
/**
 * Create the WhatsApp driver.
 *
 * @param options credential directory, inbound and lifecycle callbacks, logger
 *   and the live pairing phone reader
 */
export function createWhatsAppDriver({ authDir, onInbound, onGroupJoined, onLoggedOut, log, getPairingPhone, }) {
    let socket = null;
    let connected = false;
    let ownUser = null;
    // The same account answers to a phone number and to a linked identity, and a
    // mention inside a LID-addressed group carries the LID. Both are the bot.
    let ownLid = null;
    let reconnectTimer = null;
    let reconnectDelay = tunables.whatsapp.reconnectMinMs;
    let stopped = false;
    let qrText = null;
    let pairingCodeRequested = false;
    let pairingCodeText = null;
    const qrPath = join(authDir, 'qr.txt');
    const codePath = join(authDir, 'pair-code.txt');
    /**
     * Ask WhatsApp for an 8-digit pairing code instead of a QR. The code is typed
     * on the phone, which works far better than scanning a rotating QR from a
     * chat window.
     */
    async function requestPairingCode(active) {
        const phone = String(getPairingPhone?.() ?? '').replace(/[^0-9]/g, '');
        if (!phone || pairingCodeRequested)
            return false;
        pairingCodeRequested = true;
        try {
            const code = await active.requestPairingCode(phone);
            pairingCodeText = code;
            try {
                mkdirSync(authDir, { recursive: true });
                writeFileSync(codePath, `${code}\n`, 'utf8');
            }
            catch {
                // Best effort: the log line and stdout still carry the code.
            }
            process.stdout.write(`\n[chat-gateway] WhatsApp pairing code: ${code}\n`);
            log('pairing code issued; type it in WhatsApp, Linked devices, Link with phone number');
            return true;
        }
        catch (error) {
            log(`pairing code request failed: ${error instanceof Error ? error.message : String(error)}`);
            pairingCodeRequested = false;
            return false;
        }
    }
    /** Delete the pairing files once a connection opens or the driver stops. */
    function clearQrFile() {
        qrText = null;
        pairingCodeText = null;
        for (const path of [qrPath, codePath]) {
            try {
                if (existsSync(path))
                    rmSync(path, { force: true });
            }
            catch {
                // A stale pairing file is harmless and the next pair overwrites it.
            }
        }
    }
    /** Render the pairing QR in the terminal and mirror it to a file. */
    function renderQr(qr) {
        qrText = qr;
        qrcode.generate(qr, { small: true }, (rendered) => {
            process.stdout.write(`\n[chat-gateway] WhatsApp pairing QR\n${rendered}\n`);
        });
        try {
            mkdirSync(authDir, { recursive: true });
            writeFileSync(qrPath, qr, 'utf8');
        }
        catch (error) {
            log(`QR could not be written to ${qrPath}: ${error instanceof Error ? error.message : String(error)}`);
        }
        log(`pairing QR available (file ${qrPath})`);
    }
    /** Schedule one reconnect with exponential backoff, unless one is pending. */
    function scheduleReconnect() {
        if (stopped)
            return;
        if (reconnectTimer)
            return;
        const delay = reconnectDelay;
        reconnectDelay = Math.min(reconnectDelay * 2, tunables.whatsapp.reconnectMaxMs);
        log(`reconnecting in ${Math.round(delay / 1000)}s`);
        reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            void start().catch((error) => log(`reconnect failed: ${error instanceof Error ? error.message : String(error)}`));
        }, delay);
    }
    /** Download any image of one record, then hand the record to the bridge. */
    async function deliverRecord(record) {
        if (record.image) {
            const media = await downloadInboundImage(record, log);
            if (media)
                record.media = media;
        }
        onInbound?.(record);
    }
    /** Open the socket, wire every event and start the credential saves. */
    async function start() {
        // A pairing reset stops the socket and immediately starts a new one, so a
        // fresh start clears the stopped flag instead of bailing out.
        stopped = false;
        mkdirSync(authDir, { recursive: true });
        const { state, saveCreds } = await useMultiFileAuthState(authDir);
        const created = makeWASocket({
            auth: state,
            printQRInTerminal: false,
            logger: pino({ level: 'silent' }),
            markOnlineOnConnect: false,
        });
        socket = created;
        created.ev.on('creds.update', saveCreds);
        created.ev.on('connection.update', (update) => {
            // A configured own number means the operator wants a pairing code, not a
            // rotating QR. Ask for the code on the first QR event, when the socket is
            // ready, and stop rendering QRs.
            const wantsCode = Boolean(String(getPairingPhone?.() ?? '').replace(/[^0-9]/g, ''));
            if (update.qr) {
                if (wantsCode)
                    void requestPairingCode(created);
                else
                    renderQr(update.qr);
            }
            if (update.connection === 'open') {
                connected = true;
                reconnectDelay = tunables.whatsapp.reconnectMinMs;
                ownUser = userFromJid(created.user?.id ?? '');
                ownLid = userFromJid(created.user?.lid ?? '');
                clearQrFile();
                log(`connected as ${ownUser || '(unknown)'}${ownLid ? ` (lid ${ownLid})` : ''}`);
            }
            if (update.connection === 'close') {
                connected = false;
                const status = disconnectStatus(update.lastDisconnect?.error);
                if (status === DisconnectReason.loggedOut) {
                    log('WhatsApp reported the device as logged out; pairing is required again');
                    stopped = true;
                    onLoggedOut?.('loggedOut');
                    return;
                }
                scheduleReconnect();
            }
        });
        created.ev.on('messages.upsert', ({ messages, type }) => {
            if (type !== 'notify')
                return;
            for (const raw of messages) {
                const record = normalizeInbound(raw);
                if (!record)
                    continue;
                void deliverRecord(record);
            }
        });
        /** Report every group of an upsert batch as newly joined. */
        const reportJoins = (groups) => {
            for (const group of groups ?? []) {
                const jid = group?.id;
                if (jid)
                    onGroupJoined?.(jid);
            }
        };
        created.ev.on('groups.upsert', reportJoins);
        created.ev.on('group-participants.update', (update) => {
            const added = update?.action === 'add' && Array.isArray(update.participants);
            const own = [ownUser, ownLid].filter((value) => value !== null);
            if (added && update.participants.some((participant) => own.includes(userFromJid(participant)))) {
                onGroupJoined?.(update.id);
            }
        });
    }
    /** The live socket, or null while the connection is down. */
    function requireSocket() {
        if (!socket || !connected)
            return null;
        return socket;
    }
    /**
     * Send one text message, splitting is the caller's job.
     * @returns the key of the sent message, or null when the socket is down. The
     *   key is what a reply has to quote, so a question can be correlated later.
     */
    async function sendText(jid, text) {
        const active = requireSocket();
        if (!active)
            return null;
        const sent = await active.sendMessage(jid, { text });
        return sent?.key ?? null;
    }
    /**
     * Revoke one sent message for everyone.
     *
     * A question that expired in the chat is deleted before it is handed to the
     * interface, so the chat never carries an option list that can no longer be
     * answered. Best effort: WhatsApp refuses after a window and when the socket is
     * down, and a failure here must not break the escalation.
     */
    async function deleteMessage(jid, key) {
        const active = requireSocket();
        if (!active || !key?.id)
            return false;
        try {
            await active.sendMessage(jid, { delete: key });
            return true;
        }
        catch {
            // Best effort: WhatsApp refuses after a window and when the socket is down.
            return false;
        }
    }
    /** React to one message. */
    async function sendReaction(jid, key, emoji) {
        const active = requireSocket();
        if (!active || !key)
            return false;
        await active.sendMessage(jid, { react: { text: emoji, key } });
        return true;
    }
    /** Show or clear the typing indicator. */
    async function sendTyping(jid, state) {
        const active = requireSocket();
        if (!active)
            return;
        try {
            await active.sendPresenceUpdate(state, jid);
        }
        catch {
            // Presence is cosmetic and must never break a reply.
        }
    }
    /** Send a local file as an image when possible, else as a document. */
    async function sendFile(jid, path) {
        const active = requireSocket();
        if (!active)
            return false;
        const data = readFileSync(path);
        if (isImagePath(path)) {
            await active.sendMessage(jid, { image: data, caption: path.split('/').pop() ?? '' });
            return true;
        }
        await active.sendMessage(jid, { document: data, fileName: path.split('/').pop() ?? 'file', mimetype: 'application/octet-stream' });
        return true;
    }
    /** Leave a group the account must not take part in. */
    async function leaveGroup(jid) {
        const active = requireSocket();
        if (!active)
            return false;
        await active.groupLeave(jid);
        return true;
    }
    /** Delete the stored credential and start a fresh pairing. */
    function resetCredential() {
        pairingCodeRequested = false;
        pairingCodeText = null;
        try {
            if (existsSync(authDir))
                rmSync(authDir, { recursive: true, force: true });
        }
        catch (error) {
            log(`credential directory could not be removed: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /** Close the socket and stop reconnecting. */
    function stop() {
        stopped = true;
        if (reconnectTimer) {
            clearTimeout(reconnectTimer);
            reconnectTimer = null;
        }
        try {
            socket?.end?.(new Error('gateway stopped'));
        }
        catch {
            // The socket is already closed.
        }
        socket = null;
        connected = false;
        clearQrFile();
    }
    /** Connection, identity and pairing state for the ping command and the UI. */
    function status() {
        const ownIdentities = [ownUser, ownLid].filter((value) => value !== null);
        return {
            connected,
            ownUser,
            ownLid,
            ownIdentities,
            pairing: qrText !== null || pairingCodeText !== null,
            qr: qrText,
            code: pairingCodeText,
        };
    }
    return {
        start,
        stop,
        sendText,
        deleteMessage,
        sendReaction,
        sendTyping,
        sendFile,
        leaveGroup,
        resetCredential,
        status,
    };
}
