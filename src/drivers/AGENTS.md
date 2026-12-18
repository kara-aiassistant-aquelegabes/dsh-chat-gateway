# drivers

<!-- agents-index:begin -->
## Index

### `media.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `isImagePath` | 20-22 | `path: string` | Whether a local path should be sent as an image rather than a document. |
| `downloadInboundImage` | 28-41 | `record: InboundRecord, log: (text: string) => void` | Download the image of one inbound record and enforce the size limit. |

### `whatsapp.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `disconnectStatus` | 31-37 | `error: unknown` | Read the Baileys status code out of a disconnect error, when it carries one. |
| `createWhatsAppDriver` | 45-352 | `{ authDir, onInbound, onGroupJoined, onLoggedOut, log, getPairingPhone, }: WhatsAppDriverOptions` | Create the WhatsApp driver. |
| `createWhatsAppDriver.requestPairingCode` | 74-95 | `active: WASocket` | Ask WhatsApp for an 8-digit pairing code instead of a QR. |
| `createWhatsAppDriver.clearQrFile` | 98-108 | none | Delete the pairing files once a connection opens or the driver stops. |
| `createWhatsAppDriver.renderQr` | 111-123 | `qr: string` | Render the pairing QR in the terminal and mirror it to a file. |
| `createWhatsAppDriver.scheduleReconnect` | 126-136 | none | Schedule one reconnect with exponential backoff, unless one is pending. |
| `createWhatsAppDriver.deliverRecord` | 139-145 | `record: InboundRecord` | Download any image of one record, then hand the record to the bridge. |
| `createWhatsAppDriver.start` | 148-218 | none | Open the socket, wire every event and start the credential saves. |
| `createWhatsAppDriver.start.reportJoins` | 204-209 | `groups: readonly GroupMetadata[]` | Report every group of an upsert batch as newly joined. |
| `createWhatsAppDriver.requireSocket` | 221-224 | none | The live socket, or null while the connection is down. |
| `createWhatsAppDriver.sendText` | 231-236 | `jid: string, text: string` | Send one text message, splitting is the caller's job. |
| `createWhatsAppDriver.deleteMessage` | 246-256 | `jid: string, key: MessageKey \| null \| undefined` | Revoke one sent message for everyone. |
| `createWhatsAppDriver.sendReaction` | 259-264 | `jid: string, key: MessageKey \| null \| undefined, emoji: string` | React to one message. |
| `createWhatsAppDriver.sendTyping` | 267-275 | `jid: string, state: string` | Show or clear the typing indicator. |
| `createWhatsAppDriver.sendFile` | 278-288 | `jid: string, path: string` | Send a local file as an image when possible, else as a document. |
| `createWhatsAppDriver.leaveGroup` | 291-296 | `jid: string` | Leave a group the account must not take part in. |
| `createWhatsAppDriver.resetCredential` | 299-307 | none | Delete the stored credential and start a fresh pairing. |
| `createWhatsAppDriver.stop` | 310-324 | none | Close the socket and stop reconnecting. |
| `createWhatsAppDriver.status` | 327-338 | none | Connection, identity and pairing state for the ping command and the UI. |
<!-- agents-index:end -->
