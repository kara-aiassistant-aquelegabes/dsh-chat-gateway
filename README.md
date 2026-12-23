# @kara/dsh-chat-gateway

An in-process WhatsApp channel for [DeepSeek Harness](https://github.com/deepseek-ai/DeepSeek-Harness).
One Baileys socket runs inside the `dsh web` process, each authorized number
runs its own DSH preset, several groups can be opened with their own preset and
policy, and everything is configured on the Plugins page.

Sessions appear in the DSH Web session list like any other session, inside the
workspace tab you choose, so the whole exchange is auditable with the normal
session log.

Beyond a plain chat channel, a session the Web interface already holds is reused
instead of copied, so a restart keeps the same id and the same history. Any
session can reach the operator on WhatsApp with `whatsapp_ask`, so a long task
that needs a decision does not wait for somebody to look at the browser.
`whatsapp_send` sends a one-way message to a registered chat, and a reply quoting
that message returns to the session that sent it. The plugin also ships the
`chat-gateway` skill, which lists the tools and when to use each one.

Built on the MIT work of [dsh-overdrive](https://github.com/temotee2103/dsh-overdrive);
see [UPSTREAM.md](UPSTREAM.md) for exactly what came from there.

## Requirements

- DSH on the 0.3 line (`>=0.3.0-0 <0.4.0`)
- Node.js 24 or newer
- A WhatsApp account you are willing to link as a device. Use a secondary
  number: this is an unofficial client, WhatsApp's terms forbid it, and a ban
  would take the number with it.

## Install

```sh
# in the profile directory
pnpm add github:<owner>/dsh-chat-gateway#v0.8.0
```

Add `@kara/dsh-chat-gateway` to `dsh.profile.bundles` in the profile's
`package.json`, then run `pnpm install` and restart `dsh web`. The bundle ships
`cordis.patch.yml`, which inserts the plugin row with the channel disabled, and
the client half that renders the configuration page.

Upgrading from 0.7.0 or earlier requires a restart after the install so open
sessions pick up the new `whatsapp_send` tool and the bundled skill; 0.7.0 also
moved the package entry to `dist/index.js` and the browser bundle to
`dist/client.js`, and a running host keeps the entry path it resolved at boot.

## Configuration page

**Settings → Plugins → kara-chat-gateway** opens a page of this plugin, split into
six tabs. Every field on the page is volatile, so a save applies within two
seconds and no restart is needed. Legacy fields the page does not edit
(`routes`, `groupJid`, `groupPreset`, `groupMode`, `groupSenders`) stay in the
config schema and take effect on the next plugin mount.

The page follows the DSH interface language and ships UI dictionaries in English
(`en`), Portuguese (`pt`), Spanish (`es`) and Simplified Chinese (`zh`); a
browser that asks for `pt-BR` or `zh-CN` is matched to the built-in host locale.
The `locale` field below only chooses the language of the canned replies.
Categories render with the native segmented tabs, single-choice fields use the
searchable select, boolean fields use switches, single-line fields use the
native input and the save action uses the native button.

| Tab | What it holds |
|---|---|
| Channel | `locale`, pairing (`pairingReset`, `pairingPhone`), `authDir`, `workspace`, `sessionGroup`, `sessionTitleZone`, the model catalog |
| Direct chats | `routesText`, `defaultDmPreset`, `notifyRoute`, `askTimeoutMinutes`, `bridgeReply`, `summaryMaxChars`, `strangers` |
| Groups | `groupsText`, `adoptGroupsText`, `groupSendersText`, `foreignGroups`, group context |
| Messages | the eighteen canned replies, and the list of variables they accept |
| Group limits | hourly cap, silence window, react filter |
| Options | the independent switches `enabled`, `mediaInGroups` and `sendInSubagents`, under the Channel, Groups and Tools headings |

| Field | Meaning |
|---|---|
| `enabled` | Open the channel. Off loads the plugin disabled. |
| `locale` | Language of the canned replies: `en` (default), `pt-BR` or `es`. The page labels follow the DSH interface language (`en`, `pt`, `es` or `zh`) instead. |
| `authDir` | Where the WhatsApp device credential lives. Keep it on a persisted volume. |
| `pairingReset` | Turn on to discard the credential and pair again. Turn off afterwards. |
| `pairingPhone` | Own number of the linked account, used for the pairing code. |
| `workspace` | Working directory the chat sessions run in. |
| `sessionGroup` | Absolute path of the workspace tab the sessions land in. Empty uses `workspace`. The sessions run in that directory too: the host validates a session against a workspace by comparing the stored cwd with the workspace path, so running in one directory and grouping under another is refused. |
| `sessionTitleZone` | IANA timezone of the date in the session title. Empty uses the timezone the process runs in. |
| `routesText` | Authorized people, one `jid=preset[\|label]` per line. |
| `defaultDmPreset` | Preset for an authorized JID with no route. Empty refuses the sender. |
| `strangers` | `refuse` (answer with the refusal line) or `ignore` (say nothing). |
| `groupsText` | Authorized groups, one `groupJid=preset\|mode[\|sender,sender]` per line. |
| `groupSendersText` | Default senders for a group line with no sender list. Empty uses every route. |
| `foreignGroups` | `leave` or `ignore` for any other group. |
| `groupContextMessages` | Recent group messages injected as context. |
| `mediaInGroups` | Process images received in a group. |
| `maxTurnsPerHour` | Turns per group per hour. |
| `quietFrom`, `quietTo`, `quietExceptMentions` | Silence window, groups only. |
| `reactFilterKeywords` | Words that let a group message pass the react filter. |
| `defaultModel` | Model a chat runs, as `provider/model`. Empty uses the DSH default. |
| `allowedModelsText` | Models the gateway may use, one `provider/model` per line. Empty allows every model. |
| `adoptGroupsText` | Groups allowed to take back a session the Web interface already holds, one group JID per line. Empty adopts no group. |
| `notifyRoute` | Route (number or LID) that receives the questions a session sends with `whatsapp_ask`. Empty turns the tool off. |
| `sendInSubagents` | Let delegated child sessions call `whatsapp_send`. On by default; off refuses children and keeps root sessions. |
| `askTimeoutMinutes` | How long the chat waits before the question moves to the Web interface. Default 30, capped at 1440. |
| `bridgeReply` | What a chat receives from a session the gateway did not name, when that session asked a question there: `summary` (default) or `full`. |
| `summaryMaxChars` | Longest summary sent to a chat, in characters. Default 600, range 80 to 3500. |
| `message*` | The eighteen canned replies, each a template. See below. |

A `jid` accepts a phone number in E.164 (`5511999999999`), a number with
punctuation, a full JID (`5511999999999@s.whatsapp.net`), a LID JID
(`123456789012345@lid`) or the 15-digit linked identity WhatsApp sometimes uses.
A group JID looks like
`120363000000000000@g.us`. A message is matched against every identity it carries,
so a route keeps working whichever form arrives.

## Canned replies and variables

Every reply the plugin sends on its own is a field on the page, and any of them may
use `%name%` variables. An unknown placeholder is left as written, so a typo shows
up in the chat instead of disappearing.

### Language

`locale` sets the language of the default replies, and the defaults are written in
the markup WhatsApp renders (`*bold*` labels, `- ` bullets). A reply you never
edited follows the language: switch it and the text changes, with nothing else to
do. A reply you edited keeps your text in every language, and an empty field
always resolves to the default. The page shows the text that will actually be
sent, so the switch is visible before saving.

### The eighteen replies

| Field | Sent when | Variables |
|---|---|---|
| `messageHelp` | `/help` | `%session%`, `%chat%` |
| `messagePing` | `/ping` | `%connected_status%`, `%owned_number%`, `%preset%`, `%chat%` |
| `messageRefusal` | an unauthorized number writes, with `strangers: refuse` | `%chat%` |
| `messagePaused` | anything arrives while paused | `%session%`, `%chat%` |
| `messageResumed` | `/resume` | `%session%`, `%chat%` |
| `messageSessionReset` | `/new` | `%session%` |
| `messageSessionNone` | `/new` when no agent was alive | `%session%` |
| `messageUnknownCommand` | an unknown command | `%command%` |
| `messageSendUsage` | `/send` without a path | `%session%` |
| `messageSendFailed` | a file could not be sent | `%error%`, `%path%` |
| `messageModelList` | `/model` with no argument | `%active%`, `%models%` |
| `messageModelChanged` | `/model` switched the chat | `%model%` |
| `messageModelError` | `/model` refused the request | `%reason%` |
| `messageTurnFailed` | a turn could not start | `%reason%` |
| `messageSessionList` | `/sessions`, and `/set-session` with no argument | `%current%`, `%sessions%` |
| `messageSessionChanged` | `/set-session` moved the chat to another session | `%session%` |
| `messageSessionUnknown` | `/set-session` could not open the session it was given | `%session%` |
| `messageTurnSummary` | the closing message of a turn a Web session asked about | `%session%`, `%summary%` |

`%owned_number%` is always masked to the last four digits, whatever the template
says, so a reply cannot leak the channel's own number.

## Delivery and chat style

A chat is not a document. The channel prompt tells the model to write the way
people write in a chat: one idea per message, two or three lines, answer first and
reason after, no headings, no tables, no preamble, no closing question.

The harness's own machinery stays out of the chat. The channel prompt forbids
narrating a conclusion check, an evidence correction, a learning record, a file read
or a tool call, and a check that changes the answer is delivered as the corrected
answer instead of a second summary.

When an answer genuinely needs length, the model separates its sections with a
line of three or more dashes (`---`), and the plugin sends each section as its own
WhatsApp message, 350 ms apart. A section still larger than the transport limit is
chunked again. A reply without a separator goes out as a single message.

Outbound text is shaped for what WhatsApp actually renders: `_italic_`, `*bold*`,
`~strikethrough~`, `` `inline` ``, triple-backtick monospace, `- ` bullets, `1. `
numbers and `> ` quotes. Markdown that WhatsApp ignores is converted instead of
dropped: a heading becomes a bold line, a table row becomes a bullet with `·`
separators, `**x**` becomes `*x*`, `~~x~~` becomes `~x~`, and a link keeps its
target as `text (url)`.

## Models

The channel resolves the model per chat, in this order: the choice made with
`/model` in that chat, the `defaultModel` field, then the DSH default. The allow
list is a filter, not a preference: when it is not empty, anything outside it is
refused and the first allowed model runs instead, so a chat can never use a model
nobody ticked.

The Channel tab renders the catalog the host serves as a searchable multi-select
built on native checkboxes, and the default model as a searchable select that
includes an empty DSH-default option. Stored allowed models that are no longer in
the current catalog stay as extra options so an existing allow list survives a
catalog change and can still be unticked. The page reads the catalog from this
bundle's own `GET /kara-chat-gateway/models`, because the browser cannot reach
the `llm` service; if that route fails or returns nothing, the page falls back to
the localized manual textarea for `allowedModelsText` and a text input for
`defaultModel`, and the error detail is shown with a localized prefix.

`/model` in a chat lists the allowed models, with the active one in the header.
`/model 2` picks by the printed index, `/model provider/model` by id, and
`/model default` clears the choice. The agent is rebuilt on the next message,
because a DSH agent is bound to its model when it is created.

## Groups

Authorized groups are a list, one per line in `groupsText`, each with its own
preset, mode and sender list:

```
120363000000000001@g.us=couple-preset|mention
120363000000000002@g.us=chat-group|always|5511999999999,5511888888888
```

The grammar is `groupJid=preset|mode[|sender,sender]`. The mode defaults to
`mention`, and an empty sender list falls back to `groupSendersText`, then to the
routes. Lines starting with `#` are ignored, and a malformed line is reported in
the plugin log instead of silently disappearing.

The older single-group fields (`groupJid`, `groupPreset`, `groupMode`) still work
when `groupsText` is empty, so an existing configuration keeps behaving; a legacy
group with no preset is inactive.

Modes:

- `mention` answers only when the bot is mentioned, replied to, or addressed as
  `@<its number>`. Anything else costs nothing.
- The mention is matched against **both identities of the account**, the phone number
  and the linked identity (LID). WhatsApp addresses the same account by both, and a
  mention inside a LID-addressed group carries the LID; comparing only the number is
  what made the bot miss its own mention, in the mention mode and in the quiet-hours
  exemption alike.
- An ignored group message logs `mention=`, `mentioned=` and `own=`, which separates
  "the message carried no mention" from "the mention used an identity the bot did not
  recognise".
- `react` runs a cheap pre-filter (question mark, mention, or one of
  `reactFilterKeywords`); when it matches, the turn runs with instructions to react
  with `whatsapp_react` instead of writing, unless a reply is clearly needed.
- `always` answers every authorized sender.
- `off` is silence.

A third party mentioning the bot in an authorized group is still ignored: only the
senders of that group can trigger a turn.

## Sessions

| Conversation | Session id |
|---|---|
| Direct chat | `chat:whatsapp:<identity>:<identity>` |
| Group | `chat:whatsapp:<group-id>:group` |
| After `/new` | the same id with a suffix, `chat:whatsapp:<identity>:<identity>-<stamp>` |

The preset is mounted when the session is created; changing a route's preset takes
effect on the next `/new`. `/new` also ends the conversation for real: it disposes
the agent and rotates the id, which is what makes a second session appear in the
DSH session list.

A session is named when it is created, as `{date}_{chat jid}_{session id}`, with the
date in the zone set by `sessionTitleZone` (empty uses the process timezone, an
unknown zone falls back to UTC). Without that, DSH would name it after the first
message, so a chat starting with "oi" would list as "oi". The rename is followed by
a durability barrier, because the sidebar builds its list from the stored log: a
title still in memory shows the session as "Untitled" until it is opened. A resumed
session keeps an existing title, so a rename done by hand survives, and a session
with no title at all gets the computed one.

The id after `/new` is persisted in `state.json`, so a restart resumes the session
the chat is actually in. A stored session created in a different working directory
is not reused: its cwd no longer matches the configured root, the host refuses the
workspace membership, and its turns would end with no output, so the chat moves to
a fresh id instead. When that happens, the tab and the title follow the id the
agent landed on, not the one requested.

WhatsApp can deliver the same message more than once (a retry, a reconnect, a
linked device). The bridge filters by message id for five minutes and, because one
message can also arrive under two ids when it is addressed both by the linked
identity and by the phone number, by the same chat plus the same text inside 1.5
seconds. A session with no inbound JID on record never sends a reply: that bubble
would be addressed to a rebuilt JID and silently dropped.

Each session is attached to the workspace tab named by `sessionGroup`, created
when that path is not registered yet. The session runs in that directory, because
the host validates a session against a workspace by comparing the stored cwd with
the workspace path. A failure to attach is logged and never blocks the turn.

A stored session whose write handle is stuck (usually left by a crash mid-turn)
cannot be reopened, so the chat continues on `...#2`, `...#3` after the error is
logged, instead of refusing every message. A session the Web interface is simply
holding open is not stuck, and is handled by the next section.

### Choosing the session from the chat

`/sessions` prints the sessions this chat may open, newest first, numbered, with the
one the chat is in:

```
*Sessões disponíveis*
atual: chat:whatsapp:5511999999999:5511999999999
1. 13/12 15:22 · 5102166e
2. 13/12 13:10 · chat 5511999999999
Use /set-session <número|id|last> ou /set-session off
```

`/set-session 1` binds the chat to that session; `/set-session <full id>` does the same
by id, `/set-session last` binds the session that most recently asked a question in
this chat, and `/set-session off` puts the chat back on its own id. With no argument,
`/set-session` prints the same list. The numbering is stored with the moment it was
printed, so a number from a list older than ten minutes is refused instead of opening
some other session.

The list only carries what this operator may open: sessions whose stored working
directory is the one the gateway runs in (`sessionGroup` when it is set, `workspace`
otherwise), without subagent children, fork seeds or sessions archived in the Web
interface, and without the direct sessions of another authorized person. That directory
is the whole rule: a session created elsewhere is answered as unknown instead of failing
later with the host's workspace refusal, and comparing against `workspace` alone refuses
every chat session of an install that groups them in a subfolder. An archived session is
answered the same way, because the operator hid it from every grouping surface on purpose.
The archive set is read from the workspace registry on each call, so unarchiving takes
effect without a restart. The binding is stored in `state.json`, so it survives a restart.

A session bound this way keeps its own prompt. It answers with the whole reply, in the
style of the interface it was created for, because the channel note is a section of the
sessions the gateway composes. Bind it to keep a working context alive, not to get the
short chat style.

## Reusing a session the interface holds

The Web interface keeps the write handle of the session it restored, and a second
owner for one session id is refused with
`session "..." is already owned by an active write handle`. Nothing is wedged: the
agent is alive in the same process, and `ctx.agents.get(id)` reaches it. The gateway
adopts that agent instead of resuming the session, so the chat keeps the same id,
the same history and the same title, and the reply shows up in both places.

| Conversation | Adopted when |
|---|---|
| Direct chat | always |
| Group | only when the group is listed in `adoptGroupsText` |

Adoption borrows the host's agent. The gateway subscribes to its events, queues
messages through `followup`, and never disposes it: `/new` closes the gateway entry
and leaves the host agent alone. When the host lets the agent go, the next message
reopens the stored session from disk and logs `the host released session`.

An adopted session keeps the prompt it was created with, so the channel note and
`whatsapp_react` do not appear in it. The preset decides the prose, and the chat
presets already carry the short-message rules.

Listing a group is a risk the operator takes by hand. The host agent carries the
tool set of the preset it was created with, and the gateway's own group restriction
(no shell, no file writes, no `subagent`) exists only on agents it created. A group
in `adoptGroupsText` therefore talks to an agent that may have `bash`, and the log
says so on every adoption:
`group session <id> adopted from the host with its own tool set (authorized by adoptGroupsText)`.

## Asking the operator from another session

`whatsapp_ask` is a tool every session sees, chat or Web. It sends the question to
the chat named by `notifyRoute` as an ordinary message, waits for the answer, and
returns it as the tool result, so a turn that needed a decision keeps going instead
of sitting blocked on a browser nobody is looking at.

A tool registered while a session is already open still reaches that session. The
loop assembles the tool list per request: `dsh-agent-loop` passes `assembly.tools` to
`buildRequest`, which puts that same array on the request and records it in the
session's `request/header`, and a session that gained a tool also logs a
`developer/message` with `tool-addition`. Measured on 2026-12-13 in one long session:
the `request/header` went from 141 to 142 tools at 04:19:11 and carried the same
142-tool list, same signature, in every later request. Four calls after that still
chose `ask_user_question`; the first `whatsapp_ask` call only happened after the
session was compacted at 14:35. So registration is not the obstacle: the tool is in
every request from the moment it is registered. What a long conversation does is keep
picking the tool it already knows, and dropping sixteen thousand transcript entries is
what changed the choice. The description still states the channel first and names
`ask_user_question` as the interface alternative, because that helps a model pick, but
do not expect it to reopen a decision the conversation has already settled.

```json
{
  "question": "Quais dessas opções devo seguir?",
  "options": [
    { "label": "Publicar agora (Recommended)", "description": "sobe com a tag" },
    { "label": "Esperar o teste", "description": "roda a suíte antes" }
  ]
}
```

The chat receives exactly this:

```
*DSH Chat Gateway*

Quais dessas opções devo seguir?

1. Publicar agora, sobe com a tag (recomendada)
2. Esperar o teste, roda a suíte antes

Responda com o número, ou escreva a resposta.
```

The first line is the session title, so a phone answering for several sessions knows
which one is asking. The recommended marker comes from the `(Recommended)` suffix
the tool description asks for, moved after the description and localized.

The operator answers with the option number, with the label, with the whole line
copied from the message, or with free text; a number outside the list is read as
free text. A reply quoting the question is matched to it, and when only one
question is open in that chat any message answers it.

**The result says where the answer came from.** `source` is `whatsapp` when the phone
answered and `web` when the chat message expired and the card took over, so a caller
can tell the two apart without guessing.

**The phone receives the closing sentence of the turn, never the reply.** A session the
gateway did not start writes for the interface it lives in, and that text used to be
forwarded to the chat message by message. It is not any more: while the turn runs, the
chat keeps only the typing indicator, and when the turn ends one message arrives with
the sentence the model wrote to close its reply, capped at `summaryMaxChars`. The tool
result carries `forward` when the phone is the one waiting, which is how the model
learns the convention at the moment it matters: a standalone sentence, no label and no
heading, so it reads on a phone by itself.

When the reply carries text the chat is not getting, the message is the `messageTurnSummary`
template around that sentence, which is where the channel speaks in its own voice:

```
*DSH Chat Gateway*

Release publicado e pin movido para 0.4.1.

O resto está no DSH web.
```

A reply that already fits is sent whole, with no wrapper, because there is nothing left
behind. With no usable closing sentence, the last paragraph is cut at a word boundary
and the same pointer appears. A labelled block under `Resumo:`, `Resumen:` or `Summary:`
is still read and the label is stripped, for a model that writes one on its own.
`bridgeReply: full` restores the old forwarding for an install that prefers it.

The report stops when the turn ends: a later turn of the same session is not mirrored,
even if it writes something. A chat that wants to keep talking to that session says so
with `/set-session`.

**The deadline hands the question back to the interface.** After
`askTimeoutMinutes` without an answer, the plugin revokes the chat message (a
Baileys revoke, so it disappears on both sides) and asks the same question through
the Web card, which is the `ctx.userQuestions` seam `ask_user_question` already
uses. The session keeps waiting there instead of going on without a decision, and
the answer typed in the browser becomes the tool result, with `source: web`. Because
the chat stopped being the one waiting, nothing else is sent there when the turn ends.
If no answer UI is available, the tool returns `timedOut` and the turn continues.

The tool refuses four other situations instead of hanging:

- a group chat, because a decision one person makes must not be posted where
  everyone reads it (the group agent also has the tool denied);
- a delegated child, the same rule `ask_user_question` applies;
- a channel that is paused;
- a channel with no `notifyRoute`, or whose route never wrote to the bot (which is
  what gives the delivery target).

## Sending a message without waiting

`whatsapp_send` is a tool every session sees, chat or Web. It sends one
fire-and-forget message and returns as soon as the socket accepts it:

```json
{
  "jid": "5511999999999",
  "text": "Release 0.8.0 published. The pin is updated."
}
```

Only chats already registered in the gateway are accepted: a direct route from
`routes` or `routesText`, an authorized group from `groupsText` or the legacy
`groupJid`, and `notifyRoute` when configured. A number allowed only by
`defaultDmPreset`, a group sender, an adopt-only group or any other number is
refused without sending. A direct route resolves to the last inbound chat JID
stored for it, so a LID-addressed chat sends to `@lid` and is never rebuilt as
`@s.whatsapp.net`; without a stored JID it uses the configured route JID.
`notifyRoute` outside the route list needs that stored chat JID before it can be
used, the same rule `whatsapp_ask` follows.

The message is formatted with `plainForChat`, split on sections and chunked like
any other reply. `sent: true` means the socket accepted every part; it is not a
delivery or read receipt. A disabled, paused or disconnected channel, an empty
text or an unregistered target returns `sent: false` with an error. If a later
part fails, the error says how many parts were already accepted and those ids
stay mapped. Repeated identical sends are allowed and are not suppressed.

`whatsapp_send` never opens a turn, never creates or resumes an agent for the
sender, and never changes `sessions`, `lastDm`, `lastAsker` or `sessionMenu` in
`state.json`. With `sendInSubagents` off, a delegated child session is refused
and root sessions still send.

## Quoting a sent message

Each message accepted by `whatsapp_send` records its message id and the chat
identity in the `sentMessages` map of `state.json`, linked to the session that
sent it. Entries expire after 30 days and the map is capped at 1000 entries, so
it survives a restart without growing forever.

When a person replies on WhatsApp quoting one of those messages, the reply runs
as a new user message in the session that sent the quoted message. The chat's
bound session is not changed: a later message without a quote still goes there.
The quoted session can be a live Web session outside the gateway workspace, or a
stored session resumed with the preset recorded in its header. The gateway does
not attach that session to the chat workspace, rename it, change its model or
apply the chat tool restrictions. That session's reply goes back to the WhatsApp
chat that quoted it, like any other chat turn.

A message without a quote, or quoting an unknown or expired id, follows the
chat's bound session. Commands with `/` always run in the bound session, and
authorization, pause state, group policy and rate limits are checked before any
quote routing. Quoting a `whatsapp_ask` question still answers that question;
quoting a `whatsapp_send` message while a question is open routes to its sender
session instead of being consumed by the single-question fallback. If the quoted
session cannot be opened, the chat receives the configured turn-failure reply
and the reason goes to the log; the message is not silently delivered to the
bound session.

## Bundled skill

The plugin publishes the `chat-gateway` skill through the host skill registry
when the `skills` service is available. The skill file lives in the package at
`skill/SKILL.md` and is read on catalog lookup, so a lockstep update needs no
separate install. It lists `whatsapp_send`, `whatsapp_ask` and `whatsapp_react`,
the recipient and session rules, the quote behaviour and usage examples. A
project or user copy with the same name overrides the bundled entry.

## Pairing

1. Set `pairingPhone` to the account's own number and turn `pairingReset` on.
2. The plugin asks WhatsApp for an eight-digit code and prints it in the
   `dsh web` output and in `<authDir>/pair-code.txt`.
3. In the phone, open **Linked devices → Link with phone number** and type it.
4. The credential is stored in `authDir`; a restart reconnects with no pairing.

A QR is still available when `pairingPhone` is empty: it rotates every few
seconds, so pairing by code is the reliable path when the only window to the
operator is a chat. If WhatsApp reports the device as logged out, the plugin stops
retrying and writes the marker to `state.json`; turn `pairingReset` on to pair
again, and remove the old device in the phone's linked-devices screen.

## Commands

| Command | Effect |
|---|---|
| `/help` | the command list |
| `/new` | end the session and start a new one |
| `/ping` | connection state, masked channel number and the chat's preset |
| `/pause` | the panic button: every turn stops until `/resume` |
| `/resume` | reopen the channel |
| `/send <path>` | send a local file to this chat |
| `/model [n\|id\|default]` | list or switch the model of this chat |
| `/sessions` | list the sessions this chat may open, and the one it is in |
| `/set-session [n\|id\|last\|off]` | bind the chat to another session, or put it back |

Only authorized senders can run commands. `/pause` survives a restart.

## Known issues

**A group is taken back from the interface only when it is listed.** With the group
missing from `adoptGroupsText`, a restart while that group session is open in the
Web interface moves the chat to `...#2`, which is a new session in the list. Direct
chats are always adopted.

**An adopted session keeps the host's prompt.** The channel note and
`whatsapp_react` are installed when the gateway creates an agent, so a session it
borrows from the interface answers with the plain preset. The preset still decides
the prose, and the chat presets carry the short-message rules.

**A question dies with the process.** The pending question lives in memory; a
restart interrupts the turn anyway, which is DSH's standard interrupted-turn path.
The operator also has to answer again, because the question message stays in the
chat.

**Several open questions need a quoted reply.** With two questions open in the same
chat, a message that does not quote one of them gets a short note listing how many
are open, and both stay waiting.

## Security

This plugin gives a WhatsApp chat the same tools the DSH session has. With a
`danger-full-access` permission preset, that means a message from an authorized
number can run shell commands as the DSH user. Keep the route list short, keep
`strangers` closed, and use `/pause` when the channel should be inert.

A group session is stricter by construction: its agent scope denies `bash`, `pwsh`,
`write`, `edit`, `str_replace_editor`, `subagent`, `subagent_fork` and `workflow`,
leaving reading, search, web and the scheduler. Pair it with a preset that has no
shell in the first place.

The socket sees every group the linked account belongs to, including ones outside
the allowlist; the plugin writes no message body to disk and, with
`foreignGroups: leave`, leaves those groups.

`whatsapp_send` accepts only configured destinations, and the quote map stores
message ids, chat JIDs and session ids, never message bodies. Turning off
`sendInSubagents` keeps delegated children from sending, and quote routing never
changes the chat's persisted binding.

The pairing credential in `authDir` is a full device credential. Treat that
directory like a password.

## Development

```sh
npm ci
npm run build
npm test
```

Hand-written source is TypeScript only: the host under `src/`, the browser
client under `src/client/`. `npm run build` compiles the host with `tsc` and
bundles the client into `dist/client.js`; `dist/` is committed because a
profile pin installs the GitHub tag without running build scripts. Run the
build after every source edit and commit the updated `dist/`.

`src/config.ts` is the user-managed configuration schema; `config.json` holds
only immutable constants that users do not manage at runtime and is read
through the single typed loader `src/config-loader.ts`. The reply defaults
live in `src/shared/message-defaults.ts`, shared by the host and the bundled
client. The tests run under Node 24 type stripping and import the built
modules from `dist/`.

The suite has 250 cases and covers routing, identity matching, group policy,
session ids and rotation, adoption of a live agent, question rendering and parsing,
the expiry hand-off to the interface, model resolution, text shaping and section
splitting, fire-and-forget delivery and its allowlist, quote routing and session
preservation, the bundled skill provider, state and the channel lifecycle with no
socket and no DSH process, plus the settings page contract: dictionary keys and
placeholders across `en`, `pt`, `es` and `zh`, locale metadata files, tab and
tabpanel semantics, searchable selects and multi-select, native switches,
localized summary and the absence of raw selects and boolean checkboxes. The
integration cases drive the real bridge and runtime through fake agents and use
the pinned `@deepseek-ai/*` dev copies, which `npm ci` installs from the
lockfile.

`README.md` and `CHANGELOG.md` are part of every change: a behaviour that lands
without a line here is an unfinished change.

## License

MIT. See [LICENSE](LICENSE) and [UPSTREAM.md](UPSTREAM.md).
