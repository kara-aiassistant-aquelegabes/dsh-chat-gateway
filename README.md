# @kara/dsh-chat-gateway

An in-process WhatsApp channel for [DeepSeek Harness](https://github.com/deepseek-ai/DeepSeek-Harness).
One Baileys socket runs inside the `dsh web` process, each authorized number
gets its own DSH preset, and one group at a time can be opened to a mention or
reaction policy. Everything is configured on the Plugins page.

Sessions show up in the DSH Web session list like any other session, so the
whole exchange is auditable with the normal session log.

Built on the MIT work of [dsh-overdrive](https://github.com/temotee2103/dsh-overdrive);
see [UPSTREAM.md](UPSTREAM.md) for exactly what came from there.

## Requirements

- DSH on the 0.2 line (`>=0.2.0-0 <0.2.2-0`)
- Node.js 20 or newer
- A WhatsApp account you are willing to link as a device. Use a secondary
  number: this is an unofficial client, WhatsApp's terms forbid it, and a ban
  would take the number with it.

## Install

```sh
# in the profile directory
pnpm add github:<owner>/dsh-chat-gateway#v0.1.0
```

Add `@kara/dsh-chat-gateway` to `dsh.profile.bundles` in the profile's
`package.json`, then run `pnpm install` and restart `dsh web`. The bundle ships
`cordis.patch.yml`, which inserts the plugin row with the channel disabled.

## Configure

Open **Settings → Plugins → kara-chat-gateway**. The form is generated from the
plugin's schema; every field applies live.

| Field | Meaning |
|---|---|
| `enabled` | Open the channel. Off loads the plugin disabled. |
| `authDir` | Where the WhatsApp device credential lives. Keep it on a persisted volume. |
| `workspace` | Working directory the chat sessions run in. Empty uses the process directory. |
| `pairingReset` | Turn on to discard the credential and start a new QR. Turn off afterwards. |
| `routes` | List of `{ jid, preset, label }`: authorized people and the preset each one runs. |
| `routesText` | Text mirror of `routes`, one `jid=preset[|label]` per line, used when the list is empty. |
| `defaultDmPreset` | Preset for an authorized JID with no route. Empty refuses unknown senders. |
| `groupsText` | Authorized groups, one `groupJid=preset\|mode[\|sender,sender]` per line. |
| `groupSenders` / `groupSendersText` | Default senders for a group line with no sender list. Empty uses every route. |
| `foreignGroups` | `leave` or `ignore` for any other group. |
| `groupJid`, `groupPreset`, `groupMode` | Legacy single group, used only when `groupsText` is empty. |
| `groupContextMessages` | Recent group messages injected as context. |
| `mediaInGroups` | Process images received in the group. |
| `maxTurnsPerHour` | Turns per chat per hour. |
| `quietFrom`, `quietTo`, `quietExceptMentions` | Silence window. |
| `reactFilterKeywords` | Words that let a message pass the react filter. |
| `strangers` | `refuse` (reply with the refusal line) or `ignore`. |
| `defaultModel` | Model a chat runs, as `provider/model`. Empty uses the DSH default. |
| `allowedModelsText` | Models the gateway may use, one `provider/model` per line. Empty allows every model. |

A `jid` accepts a phone number in E.164 (`5511999999999`), a number with
punctuation, or a full JID (`5511999999999@s.whatsapp.net`). A group JID looks
like `120363000000000000@g.us`.

## Models

The channel resolves the model per chat, in this order: the choice made with
`/model` in that chat, the `defaultModel` field, then the DSH default. The allow
list is a filter, not a preference: when it is not empty, anything outside it is
refused and the first allowed model runs instead, so a chat can never use a model
nobody ticked.

The Channel tab renders the catalog the host serves, as checkboxes. The page
reads it from this bundle's own `GET /kara-chat-gateway/models`, because the
browser cannot reach the `llm` service; if that route is unavailable the page
falls back to typing the ids.

`/model` in a chat lists the allowed models, with the active one in the header.
`/model 2` picks by the printed index, `/model provider/model` by id, and
`/model default` clears the choice. The agent is rebuilt on the next message,
because a DSH agent is bound to its model when it is created.

## Canned replies and variables

Every reply the plugin sends on its own is a field on the page, and any of them
may use `%name%` variables. An unknown placeholder is left as written, so a typo
shows up in the chat instead of disappearing.

### Language

`locale` (`en`, `pt-BR` or `es`, English by default) sets the language of the
default replies, and the defaults are written in the markup WhatsApp renders
(`*bold*` labels, `- ` bullets). A reply you never edited follows the language:
switch it and the text changes, with nothing else to do. A reply you edited keeps
your text in every language, and an empty field always resolves to the default.

The page shows the text that will actually be sent, so the language switch is
visible before saving. The page's own labels follow the DSH interface language,
not this field, so a Portuguese interface can drive an English channel.

| Field | Sent when | Variables |
|---|---|---|
| `messageHelp` | `/help` | `%session%`, `%chat%` |
| `messagePing` | `/ping` | `%connected_status%`, `%owned_number%`, `%preset%`, `%chat%` |
| `messageRefusal` | an unauthorized number writes, with `strangers: refuse` | `%chat%` |
| `messagePaused` | anything arrives while paused | `%session%`, `%chat%` |
| `messageResumed` | `/resume` | `%session%`, `%chat%` |
| `messageSessionReset` | `/new` with a live session | `%session%` |
| `messageSessionNone` | `/new` with no session | `%session%` |
| `messageUnknownCommand` | an unknown command | `%command%` |
| `messageSendUsage` | `/send` without a path | `%session%` |
| `messageSendFailed` | a file could not be sent | `%error%`, `%path%` |

`%owned_number%` is always masked to the last four digits, whatever the template
says, so a reply cannot leak the channel's own number.

The default `/ping` body is:

```
Conectado: %connected_status%
Número: %owned_number%
Preset: %preset%
```

## Groups

Authorized groups are a list, one per line in `groupsText`, each with its own
preset, mode and sender list:

```
120363000000000001@g.us=couple-preset|mention
120363000000000002@g.us=chat-group|always|5511999999999,5511888888888
```

The grammar is `groupJid=preset|mode[|sender,sender]`. The mode defaults to
`mention`, and an empty sender list falls back to `groupSenders`, then to the
routes. Lines starting with `#` are ignored, and a malformed line is reported in
the plugin log instead of silently disappearing.

The older single-group fields (`groupJid`, `groupPreset`, `groupMode`) still
work when `groupsText` is empty, so an existing configuration keeps behaving; a
legacy group with no preset is inactive.

Modes:

- `mention` answers only when the bot is mentioned, replied to, or addressed as
  `@<its number>`. Anything else costs nothing.
- `react` runs a cheap pre-filter (question mark, mention, or one of
  `reactFilterKeywords`); when it matches, the turn runs with instructions to
  react with `whatsapp_react` instead of writing, unless a reply is clearly
  needed.
- `always` answers every authorized sender.
- `off` is silence.

A third party mentioning the bot in an authorized group is still ignored: only
the senders of that group can trigger a turn.

## Sessions

| Conversation | Session id |
|---|---|
| Direct chat | `chat:whatsapp:<number>:<number>` |
| Group | `chat:whatsapp:<group-id>:group` |

The preset is mounted when the session is created. Changing a route's preset
takes effect on the next `/new`, not on the running session.

## Pairing

1. Enable the channel and turn `pairingReset` on.
2. The QR appears in the process log (`dsh web` output) and in
   `<authDir>/qr.txt`.
3. Scan it from the WhatsApp app on the phone that holds the account.
4. The credential is stored in `authDir`; a restart reconnects with no QR.

If WhatsApp reports the device as logged out, the plugin stops retrying and
writes the marker to `state.json`. Turn `pairingReset` on to pair again, and
remove the old device in the phone's linked-devices screen.

## Commands

`/help`, `/new`, `/ping`, `/pause`, `/resume`, `/send <path>`, `/model`.

`/pause` is the panic button: it stops every turn until `/resume`, and the
state survives a restart.

## Security

This plugin gives a WhatsApp chat the same tools the DSH session has. With a
`danger-full-access` permission preset, that means a message from an authorized
number can run shell commands as the DSH user. Keep the route list short, keep
`strangers` closed, and use `/pause` when the channel should be inert.

A group session is stricter by construction: its agent scope denies `bash`,
`pwsh`, `write`, `edit`, `str_replace_editor`, `subagent`, `subagent_fork` and
`workflow`, leaving reading, search, web and the scheduler. Pair it with a
preset that has no shell in the first place, like the `chat-group` preset in
this repository's documentation.

The socket sees every group the linked account belongs to, including ones
outside the allowlist; the plugin writes no message body to disk and, with
`foreignGroups: leave`, leaves those groups.

The pairing credential in `authDir` is a full device credential. Treat that
directory like a password.

## Development

```sh
npm ci --ignore-scripts --legacy-peer-deps
npm test
```

The test suite covers routing, group policy, session ids, chunking, state and
the channel lifecycle with no socket and no DSH process. Eleven integration
cases drive the real bridge and runtime through fake agents; they import the
`@deepseek-ai/*` packages the host supplies, so on a runner without them those
cases are skipped with a stated reason instead of failing.

## License

MIT. See [LICENSE](LICENSE) and [UPSTREAM.md](UPSTREAM.md).
