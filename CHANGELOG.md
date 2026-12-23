# Changelog

## 0.8.0 — 2026-12-23

- Added the fire-and-forget `whatsapp_send` tool, registered on the plugin
  context for every session. It accepts only DM routes from `routes` or
  `routesText`, authorized groups from `groupsText` or the legacy `groupJid`,
  and `notifyRoute`; a number allowed only by `defaultDmPreset`, a group
  sender, an adopt-only group or any unregistered JID is refused without
  sending. The message is formatted with `plainForChat`, split on sections and
  chunked like any other reply; `sent: true` means the socket accepted every
  part, repeated sends are not suppressed, and a partial failure reports how
  many parts were accepted.
- Added the `sendInSubagents` volatile switch (default on) on the settings page,
  under a new Tools section of the Options tab with labels in `en`, `pt`, `es`
  and `zh`. When off, delegated child sessions are refused and root sessions
  keep sending. The send path never opens a turn or changes `sessions`,
  `lastDm`, `lastAsker` or `sessionMenu`.
- Outbound LID addressing is preserved: a registered direct route resolves to
  its stored inbound chat JID (which may be `@lid`) before the configured JID,
  and a configured or supplied `@lid` JID is accepted directly instead of being
  rebuilt as `@s.whatsapp.net`. `notifyRoute` outside the route list follows
  the same stored-chat-JID rule as `whatsapp_ask`.
- Added quote routing. Accepted `whatsapp_send` message ids, the target chat
  identity and the sending session are stored in the `sentMessages` map of
  `state.json` with a 30-day TTL and a 1000-entry cap. A reply quoting one of
  those messages runs as a user turn in the sending session, including a live
  Web session outside the gateway workspace or a stored session resumed with
  its header preset. The chat's bound session is not changed, an unquoted or
  unknown quote keeps using the bound session, commands and inbound policy are
  checked first, and an unavailable quoted session fails the turn instead of
  falling back. A quoted `whatsapp_ask` question still answers the question;
  quoting a `whatsapp_send` message takes priority over the single-question
  fallback.
- The plugin now publishes the bundled `chat-gateway` skill through a skill
  provider when the host exposes the optional `skills` service. The skill file
  at `skill/SKILL.md` documents `whatsapp_send`, `whatsapp_ask` and
  `whatsapp_react`, the recipient and session rules, quote routing and usage
  examples. The provider reads the file by mtime and a project or user copy
  overrides the bundled entry.
- Refreshed the TypeScript plugin scaffold (`engines.dsh`, canonical client
  tsconfig and vendored `scripts/build-client.mjs`, starter client test) and
  generalized tool registration into `src/tool-registration.ts`.
- 250 tests, including send allowlist and LID resolution, quote routing across
  workspaces and stored sessions, question precedence, the subagent toggle,
  the skill provider and the new form metadata. The compliance suite
  (`check-plugin.mjs`) passes with the two existing config-duplication warnings.

## 0.7.0 — 2026-12-18

- Ported the host, the browser client and the tests to TypeScript. The host is
  compiled by `tsc` to `dist/` with declarations and the client is bundled by
  `esbuild` into `dist/client.js`; `dist/` is committed so a GitHub tag install
  needs no build step. `main` is `dist/index.js`, `types` is `dist/index.d.ts`,
  `exports["./client"]` is `dist/client.js`, and the package requires Node 24.
- Split the files above the 400-line ceiling along responsibility boundaries:
  `config` into schema, parse, resolve and lookup modules; `bridge` into a
  composer plus delivery, commands, inbound and ask modules; `runtime` into a
  composer plus sessions, agents, open and react-tool modules; `index` into the
  plugin entry, host lifecycle, models route and ask registration; the
  WhatsApp driver into transport and media modules. The browser client is now
  `src/client/` modules with one bundle entry.
- Moved immutable tunables (dedupe windows, cache sizes, menu limits, retry and
  reconcile cadences, image and reconnect limits, chunk sizes) into a root
  `config.json` read once by the typed loader `src/config-loader.ts`. The
  canned reply defaults moved to `src/shared/message-defaults.ts`, shared by
  the host and the client bundle, so the two tables cannot drift.
- Brought the settings form metadata into the plugin standards: `FIELDS`,
  `TABS` and `SECTIONS` export through `helpers` with explicit `labelKey` and
  `hintKey`, boolean `defaultValue`, and schema-matching `min`/`max`/`step` for
  every field; `defaultModel` is a `model` field. `check-form-schema.mjs` and
  `audit-plugin.mjs` pass with zero problems.
- Added the Options tab for the independent switches `enabled` and
  `mediaInGroups`, under localized Channel and Groups headings. `pairingReset`
  stays next to `pairingPhone` and `quietExceptMentions` next to the quiet
  window. `sessionTitleZone` is now editable on the Channel tab. The searchable
  select and multi-select triggers and the clear action use the native
  `Button`; no raw `button`, `select` or `input` remains. UI copy gained five
  keys in all four exact locale dictionaries (`en`, `pt`, `es`, `zh`).
- Legacy fields the page does not edit (`routes`, `groupJid`, `groupPreset`,
  `groupMode`, `groupSenders`) left the volatile set; they remain in the config
  schema and take effect on the next mount. Text, select and area fields carry
  generous schema bounds so the form-schema parity check can compare bounds for
  every non-boolean, non-model field.
- Added per-folder `AGENTS.md` indexes and `config.json`/`Config` split
  compliance; peers moved to `*` with exact `0.3.0-rc.1` and `schemastery`
  `3.20.0` dev pins; `package-lock.json` was regenerated from a clean tree with
  no local links; CI runs on Node 24 with `npm ci`, the test suite and a
  committed `dist/` check.
- Runtime behavior, message texts, config paths, state file format and the
  `whatsapp_ask` contract are unchanged. The host and client entry paths moved,
  so an existing running `dsh web` needs a restart to load 0.7.0.
- 220 tests, including the ported bridge/runtime suites split by scenario,
  Config schema parity between the built host and the client metadata, the
  shared reply-default table, the config loader validation and the client
  source hygiene checks.

## 0.6.0 — 2026-12-16

- Aligned the configuration page with the DSH plugin UI standards. The five
  categories now render on the native `SegmentedTabs`, with one `tabpanel` whose
  `id` and `aria-labelledby` match the selected tab. The model block, the
  variables reference and the group-limits hint render inside that panel, and the
  unsaved draft stays in the page parent while tabs switch.
- The four single-choice fields (`locale`, `bridgeReply`, `foreignGroups`,
  `strangers`) and the default model use the local searchable select built on
  the native `Menu`, with localized search, placeholder, empty and clear labels.
  The four boolean fields use the native `Switch`, single-line fields use the
  native `Input`, the save action uses the native `Button`, and multiline reply
  and route fields keep textareas. The undefined `--dsw-alias-bg-l2` fallback and
  hardcoded colors were replaced with theme tokens; no raw `<select>` or boolean
  checkbox remains.
- The model allow list uses a searchable multi-select built on native `Input` and
  `Checkbox`. Stored allowed ids that are missing from the current catalog stay
  as extra options, and the default model select carries an empty DSH-default
  option. When the catalog route fails or returns nothing, the page falls back to
  the manual textarea and text input, and the fetch error detail now has a
  localized prefix.
- Interface copy registers under the exact host locale keys `{ en, pt, es, zh }`;
  the former `pt-BR` UI dictionary is `pt` and Simplified Chinese is complete.
  The card summary is localized, and metadata locale files
  `locale/{en,pt,es,zh}.json` ship through `./locale/*.json`. The channel
  reply-language content tables (`MESSAGE_DEFAULTS`, `VARIABLES`, `LOCALE_IDS`
  and the config locale enum) stay `en`, `pt-BR` and `es`.
- 193 tests, including dictionary key and placeholder parity, metadata files, tab
  and tabpanel semantics, searchable controls, switches, model option
  preservation and the catalog fallback.

## 0.5.0 — 2026-12-13

- Compatible with DSH 0.3.0-rc.1. The `@deepseek-ai/*` peer ranges moved from the
  0.2 line to `>=0.3.0-0 <0.4.0`, which is what the runtime's plugin gate reads.
- No call site changed. The gateway already creates and resumes agents through
  `ctx.agents` with the `sessionId`/`resumeSessionId` options that 0.3.0
  documents, builds messages with `createUserMessage`, identifies sessions with
  `SessionId`, and restricts tools with `restrict({ deny })`; all four names and
  shapes survive the upgrade.
- `installModelSelection` is still called with the selection reference. 0.3.0
  takes the agent context alone and owns the selection on the agent, while the
  initial provider/model still travels in `agentOptions`, so the extra argument
  is ignored rather than wrong.
- 181 tests, unchanged.

## 0.4.3 — 2026-12-13

- `/sessions` and `/set-session` no longer offer a session archived in the Web
  interface. The archive set is registry-global, read from `workspaceRegistry` on every
  call, so unarchiving takes effect without a restart. An archived id given to
  `/set-session` is answered as unknown, the same way the interface stops showing it.
- 181 tests, including an archived session that is neither listed nor bound.

## 0.4.2 — 2026-12-13

- Fixed a live bug: `/set-session` refused every real session with "could not find that
  session". The bridge compared the stored cwd against `workspace`, but a chat session
  runs in `sessionGroup` when it is set, which is the value `/sessions` already used to
  list them. The directory check moved into `runtime.statSession`, which knows the
  runtime root, and the bridge checks only the owner now.
- A regression test covers the production shape: `workspace` at the parent directory and
  the sessions stored under `sessionGroup`.
- The README states which directory a session has to belong to before a chat can bind it.
- 180 tests.

## 0.4.1 — 2026-12-13

- The chat no longer receives a labelled fragment. The model is asked to close its reply
  with one standalone sentence, and that sentence is what the phone gets; a labelled
  block under `Resumo:` is still read, with the label stripped, for a model that writes
  one anyway or carries the older instruction in its context.
- The wrapper is the `messageTurnSummary` template, so the channel speaks in its own
  voice around the sentence ("O resto está no DSH web.") and the wording is editable on
  the page like every other reply. A reply that already fits the cap is sent whole, with
  no wrapper, because nothing is left behind.
- `withheld` decides the wrapper instead of a length guess: only a single short paragraph
  goes out bare, and every other case points at the interface.
- 179 tests, including the closing-sentence extraction, the trailing-question skip and the
  bare short reply.

## 0.4.0 — 2026-12-13

- A session the gateway did not start no longer floods the chat with its reply. While
  the turn that asked a question runs, the chat sees only the typing indicator; when the
  turn ends, one message arrives with the block the model wrote under `Resumo:`
  (`Resumen:` and `Summary:` accepted), capped by `summaryMaxChars`. With no block, the
  reply goes whole when it fits and is cut at a word boundary with a pointer to the
  interface otherwise. `bridgeReply: full` restores the old forwarding.
- `whatsapp_ask` says which channel answered: `source: whatsapp` when the phone replied,
  `source: web` when the message expired and the interface card took the question. The
  result also carries `forward` when the phone is the one waiting, which is where the
  model reads the summary convention.
- `/sessions` lists the sessions a chat may open, numbered and newest first, and
  `/set-session [n|id|last|off]` binds the chat to one of them. `last` picks the session
  that most recently asked a question in that chat. Other people's direct sessions,
  subagent children and sessions from another workspace are never listed or bound.
- Outbound routing follows the turn instead of the session id format, so a chat bound to
  a session the gateway did not name still receives its answers.
- The README corrects the claim about tool catalogs: the `request/header` carried
  `whatsapp_ask` from the moment it was registered, and what changed the model's choice
  after four misses was a compaction, not the description.
- 183 tests, including the three summary modes, the `source` and `forward` fields, and
  `/sessions` and `/set-session`.

## 0.3.2 — 2026-12-13

- The tool description now starts with the channel ("Send a message to the operator's
  WhatsApp chat and wait for the reply") and names `ask_user_question` as the
  interface alternative, so a model choosing between two ask tools prefers this one
  when the person is away.
- Investigated first, and the premise was wrong: an old session is not missing the
  tool. A session created on 11/12 and one created on 13/12 carried byte-identical
  tool lists (142 tools, same hash, same schema), the old one logged
  `tool-addition: whatsapp_ask`, and both ran the same model route. What differed was
  the model's choice in the long conversation, not the catalog.
- The parameter descriptions say what the phone needs: the decision written to be read
  there, context kept out of the option lines, and the `(Recommended)` marker the
  channel moves after the description.
- The README records the evidence, so "an old session cannot use a new tool" does not
  become folklore.
- 156 tests, including the description's shape and the words that separate the two
  ask tools.

## 0.3.1 — 2026-12-13

- Cancelling the turn in the interface now revokes the chat question as well. The
  message used to stay, and an answer typed after the cancellation became an
  unrelated chat turn with no question behind it.
- 155 tests, including the revoke on cancellation.

## 0.3.0 — 2026-12-13

- The question message now reads the way the operator asked for it: the session title,
  the question, then one numbered line per option as `title, description
  (recommended)`, then how to answer. The `(Recommended)` suffix the model appends to
  a label is moved after the description and localized (`recomendada`), so the marker
  does not sit inside the option name.
- The answer parser accepts the whole line copied from the message, with or without
  its number, and matches a label whose recommended marker was never typed. The
  acknowledgement shows the label without the marker.
- `askTimeoutMinutes` now means how long the chat waits before the question moves
  back to the Web interface. On expiry the plugin revokes the chat message with a
  Baileys `delete` and asks the same question through `ctx.userQuestions`, the seam
  `ask_user_question` already uses, so the session keeps waiting in the interface
  instead of going on without a decision. The browser answer becomes the tool result.
  Without an answer UI the tool returns `timedOut`, as before.
- The asking session stops reporting its turn to the chat once the question is
  revoked, so a later answer typed in the browser does not leak into WhatsApp.
- `driver.deleteMessage` is a new best-effort path: WhatsApp refuses after its own
  window and when the socket is down, and a refusal never breaks the escalation.
- 155 tests, including the message shape, the recommended marker in every spelling,
  a copied option line, the revoke on expiry and the hand-off to the interface.

## 0.2.1 — 2026-12-13

- `whatsapp_ask` is registered as soon as the tool registry exists, instead of only
  through `ctx.inject`. The shipped tool plugins register on their own context, and
  doing the same removes the dependency on the order the profile mounts `tools`; the
  injected path stays as the fallback for a host where the registry arrives later.
- 148 tests, unchanged.

## 0.2.0 — 2026-12-13

- A session the Web interface already holds is adopted instead of resumed. The host
  keeps the write handle of the session it restored, so a second owner is refused as
  `already owned by an active write handle`; the agent behind that handle is reachable
  in-process with `ctx.agents.get()`, and the chat now keeps the same id, the same
  history and the same title across a restart. The entry subscribes to the host
  agent's events, queues through `followup`, never disposes it, and is dropped when
  the host lets the agent go.
- A group is adopted only when its JID is listed in `adoptGroupsText`. The host agent
  carries the tool set of the preset it was created with, and the gateway's own group
  restriction exists only on agents it created, so the operator accepts that risk by
  listing the group. Every adoption logs that the agent came with its own tool set.
- `whatsapp_ask`: a tool every session sees, chat or Web. It sends the question to the
  chat named by `notifyRoute`, waits for the answer, and returns it as the tool
  result, so a long turn keeps going instead of waiting for somebody to open the
  browser. The answer takes a number, a label or free text, and the same tool returns
  `timedOut` after `askTimeoutMinutes`.
- While a question is open, the asking session reports its turn to that chat until
  the turn ends, so the answer's follow-up arrives on the phone as well.
- A reply that answers an open question never becomes a chat turn: the bridge
  consumes it, acknowledges it, and resolves the question. Commands still run, and
  the correlation uses the quoted message id, falling back to the single open
  question in that chat.
- The tool refuses a group chat, a delegated child, a paused channel and a missing
  route with a reason instead of hanging, and the group agent has the tool denied.
- `sendText` returns the key of the sent message, which is what a reply quotes.
- `parseGatewaySessionId` reads a rotated group id (`...:group-1x2y3z`) as a group.
  It classified that id as a direct chat, which would have made the group policy
  and the question refusal wrong for a chat that ran `/new`.
- The last chat a route wrote from is stored in `state.json`, because a question from
  another session has no inbound message to answer to and the target has to survive a
  restart.
- 148 tests, including adoption, the host releasing an agent, a listed and an
  unlisted group, the question round trip, free text, timeout, cancellation, the
  turn report and the refusals.

## 0.1.41 — 2026-12-13

- A mention is matched against both identities of the account, the phone number and
  the linked identity (LID). WhatsApp addresses the same account by both, and a
  mention inside a LID-addressed group carries the LID, so the bot missed its own
  mention: the group's `mention` mode never fired and the quiet-hours exemption was
  skipped, which surfaced as "ignored: quiet hours" after a mention. The driver now
  records `ownLid` from the credential and passes `ownIdentities` to the decision, and
  the same identity set decides whether the bot itself was added to a group.
- An ignored group message logs `mention=`, `mentioned=` and `own=`. The old line said
  "quiet hours" and nothing else, so the difference between "no mention in the
  payload" and "a mention with an identity the bot did not recognise" was invisible.
- 114 tests, including a LID mention, a LID reply and a LID mention breaking the
  silence window.

## 0.1.40 — 2026-12-12

- The channel prompt keeps the harness machinery out of the chat: a conclusion
  check, an evidence correction, a learning record, a file read and a tool call are
  not narrated, and a check that changes the answer arrives as the corrected answer
  instead of a second summary. The rule sits in the channel note, so it covers every
  preset the channel mounts, groups included, without a copy in each persona.
- 113 tests, including the note in both the direct and the group case.

## 0.1.39 — 2026-12-12

- The reply target is registered under the id the agent actually runs on. When a
  stuck session moved the chat to `#2`, the inbound JID was keyed by the requested
  id, so every `#2` event was skipped for "no inbound JID" and the answer never
  left that session. The entry now carries `sessionId` (effective) and
  `requestedId`, and the bridge keys both.
- The no-target warning is one line per session instead of one per event; a turn
  produced a dozen of them.
- One bubble per answer: the same text to the same chat within two seconds is
  suppressed, because a session owned by the host can run its own turn for the same
  message and would otherwise deliver the reply twice.
- 112 tests, including the effective-id registration and the outbound duplicate.

## 0.1.38 — 2026-12-12

- A duplicate is now caught by content too, not only by message id. WhatsApp can
  deliver one message twice, addressed once through the linked identity and once
  through the phone number: the id changes, the text does not, and the filter by
  id let the second through as a second turn. The same chat plus the same text
  inside 1.5 seconds counts as one message.
- A reply is no longer sent when the session has no inbound JID on record. That
  case produced a bubble addressed to a rebuilt `@s.whatsapp.net` JID that
  WhatsApp silently drops, so it is skipped and logged instead.
- 111 tests, including the different-id duplicate and the reply without a target.

## 0.1.37 — 2026-12-12

- The workspace attach and the session title now use the id the agent actually
  landed on. When a stuck session moved the chat to `#2`, the plugin attached and
  named the *requested* id: the old session joined the tab, the new one stayed
  ungrouped, and the title carried the wrong id.
- A duplicated delivery no longer starts two turns. WhatsApp repeats messages in
  practice (retry, reconnect, linked device), and two deliveries raced two agents
  for one chat: one answered on `@lid`, the other on `@s.whatsapp.net` where the
  message is dropped, which is what the log showed. The bridge now filters by
  message id for five minutes.
- 109 tests, including the duplicate case and unique message ids in the harness.

## 0.1.36 — 2026-12-12

- The title reaches the stored log as soon as the session is named: a durability
  barrier runs after the rename, so the sidebar does not rebuild its list from a
  log without the title and show the session as "Untitled" until it is opened. The
  title itself was already stored correctly, which the session log confirms.
- A resumed session with no title at all gets the computed one, which covers chats
  created before this feature. A session that already has a title keeps it, so a
  rename done by hand in the session list survives.
- 108 tests.

## 0.1.35 — 2026-12-12

- A session created in an older working directory is no longer reused. Its stored
  cwd no longer matches the configured root, so the host refused the workspace
  membership and the turn started and ended with no output at all. The runtime now
  treats that as a conflict and continues the chat on a fresh id, which lands in
  the right tab and answers.
- The rotated id is durable: `/new` writes it to `state.json`, so a restart resumes
  the session the operator is actually in instead of the base id. Without that,
  every restart fell back to the old id and hit exactly the failure above.
- 108 tests, including a rebuilt bridge that resumes the rotated id from the
  shared state file.

## 0.1.34 — 2026-12-12

- A new session is named when it is created, instead of inheriting the first
  message as its title. The title is `{date}_{chat jid}_{session id}`, through the
  host's `sessionTitle` service. Only a freshly created session is renamed, so a
  title set by hand in the session list survives a resume.
- The date's timezone is the new `sessionTitleZone` field. Empty uses the timezone
  the process runs in, and an unknown zone falls back to UTC instead of throwing.
- `resume ... not found` stopped reading as a failure: a rotated id has no stored
  session yet, and that is the normal path, so it now logs `does not exist yet;
  creating it` and only real errors keep the failure wording.
- New `src/titles.js` with the date and title helpers, and four tests covering the
  configured zone, the process default, the unknown-zone fallback and the
  midnight boundary.

## 0.1.33 — 2026-12-12

- The chat sessions run in the workspace tab's directory. The host attaches a
  session to a workspace only when the stored cwd equals the workspace path, so
  running in `/app/data` while grouping under `/app/data/whatsapp` was refused with
  `its cwd resolves to '/app/data'`. `sessionGroup` now sets both.
- `mkdirSync` is actually imported: the previous release called it without the
  import and logged `mkdirSync is not defined` on every attach.
- The README documents the cwd rule, since it explains why the tab path and the
  working directory have to agree.

## 0.1.32 — 2026-12-12

- Fixed the workspace tab being ignored. The host registers the service as
  `workspaceRegistry`, and the plugin asked for `workspaces`: the lookup returned
  undefined, the attach returned before doing anything, and nothing reached the
  log either. The registry is now read by its real name, with the old one as a
  fallback, and a missing registry or an empty path is logged instead of vanishing.
- The attach retries briefly while the new session is not yet listed by the
  persistence snapshot, which is what "holds no such session" means right after
  creation.

## 0.1.31 — 2026-12-12

- Long answers arrive as separate messages. A line of three or more dashes is a
  section separator: the gateway splits the reply there and sends each section
  as its own WhatsApp bubble, 350 ms apart, so a wall of text becomes a readable
  sequence. Section bodies are still chunked at the transport limit.
- The channel note now teaches the chat register: one idea per message, two or
  three lines, answer first, no preamble, no closing question, and the dash rule
  only when the answer genuinely needs length.
- 104 tests, including the splitter and the two-dash non-separator case.

## 0.1.30 — 2026-12-12

- `/new` now opens a really new session. Disposing the agent was not enough: the
  next message resumed the same stored session, so nothing appeared in the DSH
  session list. The chat keeps a rotated id (`chat:whatsapp:<n>:<n>-<suffix>`),
  which is what makes a second session visible.
- The workspace attach creates its directory first and logs both outcomes, so the
  tab the sessions land in can be checked from the log instead of guessed.
- 103 tests, including the rotation after `/new`.

## 0.1.29 — 2026-12-12

- A chat whose stored session is stuck now keeps working. The failure was
  `session "..." is already owned by an active write handle`: a claim that
  nobody released, usually left by a failed create, and no resume can reopen it
  in that process. Instead of refusing every message, the runtime moves that chat
  to a fresh session id (`...#2`, `...#3`) after logging the original error, and
  the reply routing stays bound to the original chat.
- The resume and create errors are logged once each, with the real message, and
  the conflict path retries a resume before giving up on the id.

## 0.1.28 — 2026-12-12

- The Messages tab now carries a section listing every placeholder a reply may
  use, with what the gateway puts in each one, instead of only a per-field hint.
  The twelve names are `%connected_status%`, `%owned_number%`, `%preset%`,
  `%session%`, `%chat%`, `%command%`, `%path%`, `%error%`, `%reason%`, `%model%`,
  `%active%` and `%models%`, documented in the three languages.
- The per-field hint stays, so a single field still shows what it accepts.
- 102 tests, including one that the table covers the twelve names in the three
  languages.

## 0.1.27 — 2026-12-12

- Fixed the page going blank when switching tabs. The model block was a helper
  called during the page render, so its `useState` and `useEffect` disappeared
  from the hook order as soon as the tab changed; React refuses that render and
  unmounts the subtree, which is why every tab vanished. It is now a real
  component that mounts and unmounts with the Channel tab.
- The tab test matches control ids instead of the whole render, because the
  draft prop legitimately carries every configuration key.

## 0.1.26 — 2026-12-12

- Chat sessions land in their workspace tab. DSH groups the session list by
  Workspace and a session created in-process belongs to none, so it sat in
  "ungrouped". The runtime now resolves the workspace by path, creates it when it
  does not exist, and attaches the session after the agent is created.
- New `sessionGroup` field: the absolute path of the tab the chat sessions land
  in. Empty falls back to the `workspace` field. A failure to attach is logged
  and never blocks the turn.
- Every reply field now shows the variables it accepts under the textarea, so the
  page no longer hides the `%name%` list in the README.
- 101 tests, including one that every editable reply declares its variables.

## 0.1.25 — 2026-12-12

- Fixed a crash that took `dsh web` down with `fatal load failure: session "..."
  already exists`. The agent creation failed, the rejection escaped the driver
  callback, and the host treated it as a fatal load failure. Three changes:
  creations are serialized per session so a duplicated delivery cannot race
  itself, a failed resume is logged instead of swallowed and a create that
  answers "already exists" retries the resume once, and the inbound path is
  wrapped so one bad chat cannot take the process down.
- Every inbound failure now answers in the chat with `messageTurnFailed`
  (`%reason%`) instead of passing silently.
- The resume and create errors carry their real message in the log, which is
  what the previous version hid.
- The four model and failure replies gained page labels in the three
  dictionaries; they were showing raw keys.
- 100 tests.

## 0.1.24 — 2026-12-12

- Fixed the replies that were produced but never arrived. A chat addressed by a
  WhatsApp linked identity (LID) arrives on `<lid>@lid`, and the reply target was
  rebuilt from the session id as `<lid>@s.whatsapp.net`: the send call succeeds
  and WhatsApp discards the message. Commands were delivered because they answer
  on the exact JID the message arrived on, which is why only those worked.
- The outbound target is now the last inbound JID for that session, with the
  session id as the fallback. The typing indicator follows the same target.
- The reply log line carries the target and the first 80 characters, so the next
  failure shows where the text went instead of only its length.
- 100 tests.

## 0.1.23 — 2026-12-12

- Fixed the model catalog route answering 404 on a fresh boot. It was registered
  by reading `webServer` eagerly inside `apply`, and that service is not mounted
  yet at that point, so the route only appeared after an incidental remount. The
  registration now runs inside `ctx.inject(['webServer'], ...)`, and the page
  falls back to the text field when the service never arrives.
- The handler reads the runtime lazily, so a request that arrives during a
  remount answers with the current catalog instead of throwing.
- Verification: `GET /kara-chat-gateway/models` must answer 200 with JSON on a
  fresh boot, before any remount.

## 0.1.22 — 2026-12-12

- Fixed the reconnect loop found in the Web log: `connected as ...` and
  `reconnecting in 3s` alternating forever. The loader remounts the plugin with a
  fresh module instance after a package or profile change, and the previous
  instance never stopped its socket, so two sockets shared one device credential
  and WhatsApp kept closing one of them.
- The dispose path now stops the driver and clears the holder, and the live
  socket is recorded on `globalThis` under a symbol so a new instance stops a
  stale one before opening its own. One socket per process, whatever the loader
  does with module instances.
- 100 tests; the loop itself only shows in the real process, so the check is the
  log after a restart.

## 0.1.21 — 2026-12-12

- **Model policy.** `defaultModel` picks the model every chat runs, and
  `allowedModelsText` limits what the gateway may use, one `provider/model` per
  line. The allow list is a filter, not a preference: a chat can never run a
  model outside it, and an empty list allows everything. Resolution order is the
  `/model` choice of that chat, then `defaultModel`, then the DSH default.
- **`/model` in the chat.** Without an argument it lists the allowed models with
  the active one on top; `/model 2` picks by index, `/model provider/model` by
  id, `/model default` clears the choice. The agent is rebuilt on the next
  message, because a DSH agent is bound to its model when it is created.
- **Checkboxes on the page.** The Channel tab renders the catalog the host
  serves as a checkbox list, read from this bundle's own
  `GET /kara-chat-gateway/models` route; when the route or the `llm` service is
  unavailable it falls back to typing the ids.
- Three more configurable replies (`messageModelList`, `messageModelChanged`,
  `messageModelError`), translated in the three locales.
- 100 tests, including the model resolution order, the allow-list filter, the
  index and id selection, and the `/model` round trip against the fake runtime.

## 0.1.20 — 2026-12-12

- Fixed the reason a normal message got no answer while commands worked: the
  session publishes `session/event` into the context that owns the agent (the
  `agents` service), not into the plugin context, so the plugin-level
  subscription never fired and every turn ended without a reply. The runtime now
  also subscribes on the agent's own context, the way `dsh-subagent` does, and
  de-duplicates by event sequence so a doubled delivery cannot answer twice.
- Diagnostics for the next failure: `agent error on <session>` when the agent
  reports one, and `turn start`, `turn end` and `reply <n> chars` per session, so
  the log shows whether an event reached the gateway at all.
- 90 tests; the turn path is still covered by the fake-runtime integration tests.

## 0.1.19 — 2026-12-12

- `locale` now defaults to `en`. It governs the canned replies only: the page
  labels keep following the DSH interface language, so a Portuguese interface can
  drive an English channel and the other way round. A Spanish dictionary joins
  the two others, for an interface running in Spanish.
- `strangers` moved to the Direct chats tab, where the decision actually applies.
  The last tab is now "Group limits" and says so: the hourly cap, the silence
  window and the react filter only touch group turns.
- A test pins the split: with the configuration in Spanish and the interface
  translator stubbed, every label comes from the translator.

## 0.1.18 — 2026-12-12

- New `locale` field with `en`, `pt-BR` and `es`, defaulting to `pt-BR`. It
  selects the language of the default replies: an empty field, or one still
  holding a shipped default in any language, resolves to the default of the
  current locale, so switching language switches those texts. A reply the
  operator edited keeps their text in every language.
- The default replies are written in WhatsApp markup: `*bold*` labels and `- `
  bullets in the help list, bold labels in `/ping` and in the failure line.
- The page shows the text that will actually be sent, so a language switch is
  visible before saving, and the language field sits at the top of the Channel
  tab.
- `src/message-defaults.js` is the single source of the defaults; the client half
  carries a copy because it runs in the browser, and a test compares the two
  tables key by key so they cannot drift.
- Tests for the locale resolution, the "still a default" rule, the custom text
  that survives, the unknown-locale fallback and the client/host parity. 89
  tests total.

## 0.1.17 — 2026-12-12

- Outbound formatting now follows WhatsApp's own list, taken from its help page:
  `_italic_`, `*bold*`, `~strikethrough~`, `` `inline` ``, triple-backtick
  monospace, `- ` or `* ` bullets, `1. ` numbered lines and `> ` quotes.
- Markdown that WhatsApp does not render is converted instead of stripped: a
  heading becomes a bold line, a table row becomes a bullet with `·` separators
  and the divider row disappears, `**x**` becomes `*x*`, `~~x~~` becomes `~x~`,
  and a link keeps its target as `text (url)`. Code fences lose the language tag
  because WhatsApp would print it.
- The channel prompt tells the model the same list, so it writes in forms that
  render instead of relying on the conversion.
- The formatting test covers the heading, table, link, double-asterisk and
  double-tilde cases.

## 0.1.16 — 2026-12-12

- The tabs are plain `div` elements with `role="tab"` and keyboard handling
  instead of `button`. The host page ships its own button styling that survived
  an inline reset, so every tab kept rendering as a bordered control even after
  0.1.15 removed the underline. A div has no native chrome to fight.
- The tab style now also resets `boxShadow`, `outline` and `appearance` in case
  the host styling reaches the element anyway.

## 0.1.15 — 2026-12-12

- Fixed the tab indicator: the active tab used a bottom border colour, and the
  border of every tab rendered as a visible underline, so all five looked
  selected. The marker is now a filled pill plus a heavier label, and no tab
  sets a border colour at all.
- The panels sit in their own `role="tabpanel"` container, and a test asserts
  that exactly one tab carries the selected marker and that the others set
  neither weight nor border colour.

## 0.1.14 — 2026-12-12

- The configuration page is split into tabs: Channel (enable, pairing, paths),
  Direct chats (routes), Groups (list, senders, foreign policy, media and
  context), Messages (the ten templates) and Limits (hourly cap, silence
  window, react filter, unknown numbers). A dot marks a tab with unsaved
  changes, so nothing is lost by switching tabs before saving.
- The save bar stays at the bottom outside the tab panels, and the pending
  count is global, not per tab.
- A test asserts the five tabs render, the tablist role is present, and only
  the open tab's fields are mounted.

## 0.1.13 — 2026-12-12

- More than one authorized group, each with its own preset, mode and sender
  list. `groupsText` takes one `groupJid=preset|mode[|sender,sender]` per line;
  the mode defaults to `mention` and an empty sender list falls back to
  `groupSenders`, then to the routes.
- The legacy `groupJid` / `groupPreset` / `groupMode` fields still work when
  `groupsText` is empty, so an existing configuration keeps behaving. A legacy
  group with no preset is now reported and left inactive instead of half
  configured.
- The group identity lookup, the join handler, the `/ping` preset line and the
  plugin card summary all follow the list.
- Tests for the group grammar, the inline sender list, the fallbacks and the
  legacy path. 82 tests total.

## 0.1.12 — 2026-12-12

- Every canned reply is a configurable template: `messageHelp`, `messagePing`,
  `messageRefusal`, `messagePaused`, `messageResumed`, `messageSessionReset`,
  `messageSessionNone`, `messageUnknownCommand`, `messageSendUsage` and
  `messageSendFailed`. Each default reproduces the text this plugin used to
  hardcode, so an untouched install behaves the same.
- Templates take `%name%` variables: `%connected_status%`, `%owned_number%`,
  `%preset%`, `%session%`, `%chat%`, `%path%`, `%error%`, `%command%` and
  `%count%`. An unknown placeholder stays literal instead of vanishing, so a
  typo is visible in the chat.
- `%owned_number%` is always masked to its last four digits.
- The default `/ping` body is now a template with the three variables.
- Seven tests for the renderer and two integration cases for the rendered
  `/ping` and unknown-command replies.
- 81 tests total.

## 0.1.11 — 2026-12-12

- The canned replies are configurable on the page: `messageRefusal` (what an
  unauthorized number receives), `messagePaused` (what a paused channel
  answers) and `messageHelp` (the `/help` body). Each falls back to the text
  this plugin used to hardcode.
- `/ping` masks the channel's own number, keeping the last four digits
  (`*********9999`), so a command cannot print a phone number into the chat.
- `strangers: ignore` is documented as the silent option for an unauthorized
  number; the refusal line is only sent when it is set to `refuse`.
- 74 tests, including the configurable refusal, the silent stranger and the
  masking.

## 0.1.10 — 2026-12-12

- WhatsApp linked-identity (LID) addressing is handled. A message can arrive
  keyed by a long LID instead of the phone number, with the alternate identity
  in `remoteJidAlt` / `participantAlt`; the driver now collects every identity
  the message carries, routes and group senders match against the whole set, and
  the session is keyed by the number the configuration names. Before this, a
  route written with a phone number refused a message delivered under a LID.
- The normalization moved to `src/inbound.js`, free of the socket library, so
  the identity rules are testable on a runner without Baileys.
- Five tests cover the LID cases with synthetic identifiers.
- 71 tests total.

## 0.1.9 — 2026-12-11

- Pairing by code: a new `pairingPhone` field takes the own number of the
  account being linked, and the driver asks WhatsApp for the 8-digit pairing
  code (`requestPairingCode`) instead of rendering a QR. Typing eight characters
  on the phone beats scanning a QR that rotates every few seconds from a chat
  window. The code is logged and written to `<authDir>/pair-code.txt`, and the
  file is removed once connected.
- The pairing files are cleared together on connect and on stop, so a stale
  code cannot be mistaken for a live one.

## 0.1.8 — 2026-12-11

- The plugin card summary now shows the live state (`enabled`, route count and
  whether a group is set) instead of the static label the 0.1.7 page rendered.
- Three client-half tests load the browser bundle with stubs and assert the
  loader id, the `plugins.row.config` key `@kara/dsh-chat-gateway#kara-chat-gateway`,
  the summary text, and the no-form and read-only states.

## 0.1.7 — 2026-12-11

- Configuration page on the Plugins screen. The package now ships a client half
  (`dsh.client`, `./client` export) that registers into the `plugins.row.config`
  slot under `@kara/dsh-chat-gateway#kara-chat-gateway`. Without it the row had
  no Configure control: the Plugins page does not generate a page from the
  schema on its own, it renders the pages plugins contribute.
- The page edits every field through path operations with the host revision
  guard, in English and Brazilian Portuguese, and shows a summary line on the
  plugin card.
- The integration harness disables the silence window, so the suite no longer
  depends on the wall clock (it used to fail between 23:00 and 07:00).

## 0.1.6 — 2026-12-11

- `pairingReset` left switched on no longer wipes a healthy credential when
  the process restarts. A reset found already on at startup, with a usable
  credential and no logged-out marker, is consumed without acting and logged as
  a leftover, so the documented "turn it on, pair, turn it off" flow stays
  safe against an accidental reload. A reset switched on while the process runs
  is still honoured, and a missing or logged-out credential still pairs.
- Four more lifecycle cases cover those branches.

## 0.1.5 — 2026-12-11

- Eleven integration tests drive the real bridge and runtime through fake
  agents: authorized direct message, stranger refusal, group mention policy,
  third-party ignore, foreign-group departure, outbound delivery to the owning
  chat, isolation from non-gateway sessions, pause and resume, the hourly
  limit, and a pause written by another process.
- The channel prompt and the image MIME helper moved to `src/notes.js`, which
  imports nothing from DSH, so those cases run on a bare runner; the
  integration file skips itself with a stated reason when the host packages are
  absent.
- CI is green again: the runner has no DSH host, so the suite must not require
  one.

## 0.1.4 — 2026-12-11

- The channel now follows the live configuration instead of reading it once at
  mount. Volatile fields do not remount the plugin, so a previous version could
  ignore `enabled` toggled on the page; a reconcile tick now starts, stops and
  re-pairs the socket, and replaces it when `authDir` changes.
- The lifecycle decision is a pure function (`planTransition`) with its own
  tests, including the logged-out-credential and directory-change cases.
- The bridge reads the state file from the current `authDir`, so pause and turn
  counters follow the credential directory.

## 0.1.3 — 2026-12-11

- Every dropped message now logs the chat it came from, so an unauthorized
  group is identifiable from the log even when the join event never fired.

## 0.1.2 — 2026-12-11

- Fixed pairing: `pairingReset` used to stop the socket and then call `start()`,
  which saw the instance as stopped and returned without opening a QR. A fresh
  start now clears that flag, and the credential is removed only after the old
  socket is closed.
- A group join is compared against the configured group before the log line, so
  the configured group is never reported as foreign.

## 0.1.1 — 2026-12-11

- Group sessions run without shell or file writes: the agent scope denies
  `bash`, `pwsh`, `write`, `edit`, `str_replace_editor`, `subagent`,
  `subagent_fork` and `workflow` in addition to `ask_user_question` and
  `present`, and falls back to the base list when a catalog does not carry one
  of those names.
- `workspace` field: the chat sessions run in the configured directory instead
  of the credential directory.

## 0.1.0 — 2026-12-11

First release.

- In-process WhatsApp channel for DSH: one Baileys socket inside the `dsh web`
  process, no sidecar and no extra port.
- Routes as a list of `{ jid, preset, label }`: every authorized number runs
  its own DSH preset, and the session is created with that preset mounted.
- Single-group policy with four modes (`mention`, `react`, `always`, `off`),
  authorized senders per group, silence window, hourly turn limit, group
  context injection and refusal or departure from unauthorized groups.
- Session ids are readable in the DSH Web session list:
  `chat:whatsapp:<number>:<number>` for a direct chat and
  `chat:whatsapp:<group-id>:group` for the group.
- Channel-specific agent composition: a system-prompt note, a scoped
  `whatsapp_react` tool, and a tool restriction that removes
  `ask_user_question` and `present`.
- Settings page form generated from the exported `Config` schema; every field
  is volatile, so edits apply live without remounting the plugin or dropping
  the socket.
- Pairing by QR: rendered in the process log and written to
  `<authDir>/qr.txt`; `pairingReset` discards the credential and starts a new
  one.
- Commands: `/help`, `/new`, `/ping`, `/pause`, `/resume`, `/send <path>`.
- Images are downloaded with `downloadMediaMessage` and passed to the model as
  an image block; other media types are announced as text.
- 30 unit tests for routing, policy, session ids, chunking and state.
