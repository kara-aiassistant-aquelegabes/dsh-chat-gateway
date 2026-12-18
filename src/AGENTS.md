# src

<!-- agents-index:begin -->
## Index

### `ask-registration.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `buildDescribeSession` | 53-67 | `ctx: AskRegistrationContext` | Build the session display label used in the question bubble. |
| `buildEscalate` | 76-108 | `ctx: AskRegistrationContext, log: (text: string) => void` | Hand the expired question to the interface. |
| `registerAskTool` | 111-137 | `{ ctx, tools, getBridge, log }: RegisterAskToolOptions` | Register the whatsapp_ask tool on the given tool registry. |

### `bridge.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `createBridge` | 100-281 | `{ getSnapshot, runtime, driver, log }: BridgeOptions` | Create the bridge. |
| `createBridge.stateFile` | 125-125 | none | State file follows the credential directory, so it moves with it. |
| `createBridge.rotateSession` | 154-165 | `canonicalUser: string, currentId: string` | Give a chat a fresh session id. |
| `createBridge.flushSummary` | 187-207 | `sessionId: string, jid: string` | Send the one message a finished bridged turn leaves in the chat. |
| `createBridge.wire` | 210-260 | none | Subscribe the outbound event handler that turns session events into chat messages. |
| `createBridge.isKnownGroup` | 263-266 | `groupJid: string` | Whether a group is authorized, for the join handler. |
| `createBridge.shouldLeaveForeignGroups` | 269-271 | none | Whether a group outside the allowlist should be left instead of ignored. |

### `config-loader.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `fail` | 68-70 | `path: string, expectation: string` | Fail with the full config path so a bad edit names the offending key. |
| `objectAt` | 73-79 | `record: UnknownRecord, key: string` | Read one nested object and fail when the key is missing or not an object. |
| `positiveInteger` | 82-88 | `record: UnknownRecord, section: string, key: string` | Read one positive integer and fail with the full path when it is invalid. |
| `parseTunables` | 91-138 | `raw: unknown` | Validate a raw parsed config.json object and return the typed tunables. |
| `loadTunables` | 141-144 | none | Read and validate config.json once at import time. |

### `config-lookup.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `routeFor` | 11-18 | `snapshot: ResolvedConfig, user: string` | Route for a DM sender, falling back to the configured default preset. |
| `groupSenderAllowed` | 21-23 | `group: GroupEntry \| null \| undefined, user: string` | Whether a group sender may trigger a turn in one authorized group. |
| `groupFor` | 31-38 | `snapshot: ResolvedConfig, users: string \| readonly string[]` | The authorized group a chat belongs to. |
| `routeForAny` | 48-60 | `snapshot: ResolvedConfig, users: string \| readonly string[]` | Route for a sender carrying several identities. |
| `anyGroupSenderAllowed` | 63-67 | `group: GroupEntry \| null \| undefined, users: string \| readonly string[]` | Whether any identity of a group sender is authorized in a given group. |

### `config-parse.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `readField` | 48-54 | `value: unknown` | Read a config field whether the loader handed back a live volatile reference or a plain value. |
| `digitsOnly` | 57-59 | `input: unknown` | Keep only digits. |
| `normalizeNumber` | 62-66 | `input: unknown` | Strip a phone number to digits, rejecting lengths WhatsApp does not use. |
| `parseJid` | 72-94 | `input: unknown` | Parse a phone number or JID. |
| `parseRouteLines` | 100-131 | `text: unknown` | Parse the text mirror: one `jid=preset[\|label]` per line, `#` starts a comment. |
| `parseJidList` | 134-148 | `text: unknown` | Parse the group-sender text mirror: one JID or number per line. |
| `parseGroupIdList` | 157-180 | `text: unknown` | Parse a group-id list: one JID per line, `#` starts a comment. |
| `isGroupMode` | 183-185 | `value: unknown` | Whether a value is one of the group trigger modes. |
| `parseGroupsText` | 193-243 | `text: unknown` | Parse the group list: one `groupJid=preset\|mode[\|sender,sender]` per line, `#` starts a comment. |
| `parseClock` | 246-250 | `value: unknown` | Parse `HH:MM` into minutes of the day, or null. |
| `inQuietHours` | 253-259 | `date: Date, quiet: QuietWindow \| null \| undefined` | Whether a date falls inside the silence window, handling windows that cross midnight. |

### `config-resolve.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `readConfigValue` | 30-34 | `raw: unknown, key: string` | Read one field of a raw configuration record without assuming its shape. |
| `readEntryField` | 37-40 | `entry: unknown, key: string` | Read one property from a raw list entry, or undefined when it is not an object. |
| `resolveConfig` | 55-249 | `raw: unknown = {}` | Turn raw config into an immutable runtime snapshot with validated routes and a normalized group policy. |
| `resolveConfig.field` | 58-61 | `key: string, fallback: unknown` | Read one config field with fallback and volatile unwrapping. |

### `derive.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `extractAssistantText` | 19-31 | `event: SessionEvent \| null \| undefined` | Concatenate the text blocks of an assistant message. |
| `deriveOutbound` | 37-54 | `event: SessionEvent \| null \| undefined` | Map one session event to outbound actions. |

### `groups.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `listOrOne` | 58-60 | `list: readonly string[] \| null \| undefined, fallback: string` | Use the identity list when it has entries, otherwise the single fallback id. |
| `ownIdentitiesOf` | 70-78 | `ownUser: unknown, ownIdentities: unknown = []` | Every identity this account answers to, deduplicated. |
| `isMention` | 81-88 | `{ text = '', mentioned = [], replyToUser = null, ownUser, ownIdentities = [] }: MentionInput = {}` | Does the message call this account: mention, reply to it, or typed @number. |
| `matchesReactFilter` | 91-98 | `{ text = '', mention = false, keywords = [] }: ReactFilterInput = {}` | Does the message pass the cheap react filter, so a turn is worth spending. |
| `decideInbound` | 107-169 | `{ snapshot, kind, chatUser, senderUser, chatIdentities, senderIdentities, ownUser, ownIdentities = [], text = '', mentioned = [], replyToUser = null, now = new Date(), turnsThisHour = 0, }: DecideInboundInput` | Decide what to do with one inbound message. |

### `host.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `log` | 49-51 | `text: string` | Prefix one log line and send it to the installed logger or stdout. |
| `requireDriver` | 54-58 | none | Return the live driver, throwing when no socket was created yet. |
| `driverFacade` | 61-72 | none | A stable facade so a bridge never holds a stale driver instance. |
| `stateFileFor` | 75-77 | `authDir: string` | State file path for a credential directory; it follows the directory. |
| `createDriver` | 80-107 | `authDir: string, getSnapshot: () => ResolvedConfig` | Create the WhatsApp driver wired to the holder's bridge and state file. |
| `adoptSocket` | 119-129 | none | Record the live driver globally and stop a stale one. |
| `clearLiveSocket` | 132-134 | none | Clear the process-global live socket slot when the plugin instance is torn down. |
| `ensureDriver` | 137-147 | `authDir: string, getSnapshot: () => ResolvedConfig` | Replace the driver when the credential directory changes. |
| `reconcile` | 153-204 | `getSnapshot: () => ResolvedConfig` | Bring the socket in line with the current configuration. |

### `inbound.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `asRecord` | 10-12 | `value: unknown` | Read one plain object as a record, or null for anything else. |
| `nestedRecord` | 15-17 | `record: Record<string, unknown> \| null, key: string` | Read one nested object field of a record, or null when it is not an object. |
| `userFromJid` | 20-23 | `jid: unknown` | Digits-only account id from any JID. |
| `identitiesOf` | 26-33 | `...jids: unknown[]` | Every distinct account id carried by these JIDs, in order. |
| `extractText` | 36-47 | `message: unknown` | Extract the message text from every shape WhatsApp uses for plain text. |
| `extractMentions` | 50-54 | `message: unknown` | Mentioned account ids from the context info. |
| `extractReplyUser` | 57-61 | `message: unknown` | Account id of the message this one replies to, when it is a reply. |
| `extractQuotedId` | 70-79 | `message: unknown` | Id of the message this one quotes, when it is a reply. |
| `normalizeInbound` | 85-124 | `raw: unknown` | Normalize one Baileys message into the record the bridge consumes. |

### `index.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `apply` | 52-169 | `ctx: PluginContext, rawConfig: unknown = {}` | Plugin entry. |
| `apply.getSnapshot` | 55-55 | none | Resolve the current configuration snapshot on demand. |

### `keys.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `sanitize` | 27-29 | `value: unknown` | Replace every character that is unsafe in a session id path segment. |
| `dmSessionId` | 32-35 | `user: unknown, { prefix = 'chat', platform = 'whatsapp' }: SessionIdOptions = {}` | Session id for a direct conversation. |
| `groupSessionId` | 38-40 | `user: unknown, { prefix = 'chat', platform = 'whatsapp' }: SessionIdOptions = {}` | Session id for a group conversation. |
| `parseGatewaySessionId` | 52-59 | `id: unknown, prefix = 'chat'` | Read a gateway session id back into its parts. |
| `isGroupSession` | 62-64 | `id: unknown, prefix = 'chat'` | Whether a session id names a group conversation. |
| `jidForSession` | 67-70 | `parsed: ParsedGatewaySessionId \| null \| undefined` | WhatsApp JID a session delivers to, so outbound needs no extra map. |

### `lifecycle.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `planTransition` | 43-72 | `state: LifecycleState, snapshot: ResolvedConfig` | Decide the transition for one reconcile tick. |

### `messages.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `renderTemplate` | 10-15 | `template: unknown, variables: Record<string, unknown> = {}` | Render `%name%` placeholders from a plain variables object. |

### `models-route.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `refuseCrossOrigin` | 47-61 | `req: HttpRequestLike, res: HttpResponseLike` | Refuse a cross-origin request and return true when it was refused. |
| `buildHandler` | 64-90 | `deps: ModelsRouteDeps` | Build the request handler that answers the model catalog payload. |
| `registerModelsRoute` | 93-100 | `deps: ModelsRouteDeps` | Register the models route on the host web server when it is available. |

### `models.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `formatModel` | 27-30 | `selection: ModelSelection \| null \| undefined` | A model reference as the configuration stores it: `provider/model`. |
| `parseModel` | 33-39 | `text: unknown` | Split `provider/model`; the model id may itself contain a slash. |
| `parseModelList` | 42-56 | `text: unknown` | Normalize a list of `provider/model` strings, dropping blanks and duplicates. |
| `isModelAllowed` | 59-62 | `selection: ModelSelection \| null \| undefined, allowed: readonly string[] \| null \| undefined` | Whether a selection is inside a list of `provider/model` strings. |
| `resolveModel` | 71-80 | `{ override, configured, allowed, hostDefault }: ResolveModelInput = {}` | Resolve the model a session should run. |
| `chooseModel` | 92-112 | `argument: unknown, options: readonly string[]` | Pick a model by what the operator typed after `/model`. |

### `notes.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `imageMediaType` | 23-27 | `mime: unknown` | Resolve a supported image media type from a MIME string. |
| `channelNote` | 30-47 | `{ kind, label }: ChannelNoteInput` | Prompt note that tells the model which channel it is answering on. |

### `questions.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `questionTexts` | 91-93 | `locale: unknown` | Bank of texts for the channel locale. |
| `fill` | 96-101 | `text: unknown, values: Record<string, unknown>` | Fill `%name%` placeholders, leaving unknown names untouched. |
| `splitRecommended` | 110-115 | `label: unknown` | Split a "(Recommended)" marker out of an option label. |
| `renderQuestion` | 127-162 | `{ question, detail, options = [], multiSelect = false, session = '', locale = 'pt-BR', }: QuestionRenderInput = {}` | Render one question as the message the operator reads. |
| `visibleLabel` | 165-167 | `option: QuestionOption \| null \| undefined` | The label the operator actually reads, without the recommended marker. |
| `renderedLine` | 170-174 | `option: QuestionOption \| null \| undefined` | The whole rendered line of one option, for a copied reply. |
| `matchOption` | 177-186 | `token: string, options: readonly QuestionOption[]` | Read one option token: a 1-based number, or the label itself. |
| `parseAnswer` | 201-235 | `{ text, options = [], multiSelect = false, locale = 'pt-BR' }: QuestionAnswerInput = {}` | Read a WhatsApp reply as the answer to one question. |
| `describeAnswer` | 238-242 | `{ selected = [], custom = '' }: DescribeAnswerInput = {}` | How the answer reads in the acknowledgement line. |
| `refusesGroup` | 248-250 | `sessionId: unknown` | A question is refused when it belongs to a group chat: a decision that only one person can make must not be posted where several people read it. |

### `runtime.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `eventSessionId` | 131-137 | `session: unknown` | Read the session id carried by one host session event payload. |
| `asSessionEvent` | 140-143 | `event: unknown` | Normalize one host session event to the loose shape the bridge consumes. |
| `createRuntime` | 150-250 | `ctx: RuntimeContext, options: RuntimeOptions` | Create the runtime that owns one live agent per chat session. |
| `createRuntime.publish` | 164-177 | `sessionId: string, event: SessionEvent \| AgentEvent` | Deliver one session event to every listener, once. |
| `createRuntime.get` | 188-191 | `name: string` | Read one host service from the plugin context, typed structurally. |
| `createRuntime.hostDefault` | 194-199 | none | What the host would use with no plugin policy at all. |
| `createRuntime.listModels` | 205-228 | none | The models the host serves, grouped by provider. |
| `createRuntime.onSessionEvent` | 234-237 | `callback: (sessionId: string, event: SessionEvent) => void` | Register one session-event listener for the bridge. |

### `state.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `mapAt` | 35-37 | `value: unknown` | Read one stored map, falling back to an empty one. |
| `readState` | 40-69 | `file: string` | Read the state file, falling back to an empty state. |
| `writeState` | 72-77 | `file: string, state: ChannelState` | Replace the state file atomically. |
| `updateState` | 80-84 | `file: string, patch: Partial<ChannelState>` | Merge a patch into the state file and return the result. |
| `pruneTurns` | 87-95 | `timestamps: unknown, now: Date, windowMs = tunables.state.turnWindowMs` | Drop turn timestamps outside the accounting window. |
| `acquireTurn` | 101-114 | `file: string, chatId: string, now: Date, limit: number` | Count one turn for a chat when it is under the limit. |
| `countTurns` | 117-119 | `file: string, chatId: string, now: Date, windowMs = tunables.state.turnWindowMs` | Count turns for a chat inside the window without recording one. |
| `setPaused` | 122-124 | `file: string, paused: unknown` | Set the pause flag. |
| `isPaused` | 127-129 | `file: string` | Whether the channel is paused. |
| `markAuthInvalid` | 132-134 | `file: string, reason: unknown` | Record that WhatsApp logged the device out, so the plugin stops retrying. |
| `clearAuthInvalid` | 137-139 | `file: string` | Clear the logged-out marker after a successful pairing. |
| `isAuthInvalid` | 142-144 | `file: string` | Whether the stored credential was invalidated by WhatsApp. |
| `markPairingStarted` | 147-149 | `file: string` | Record when the QR pairing started, for diagnostics. |
| `sessionForChat` | 152-156 | `file: string, user: unknown` | Session id a chat is currently using, when `/new` rotated it. |
| `setSessionForChat` | 159-165 | `file: string, user: unknown, sessionId: unknown` | Remember the session id a chat moved to, so a restart resumes it. |
| `setLastDm` | 174-183 | `file: string, user: unknown, jid: unknown` | Remember the chat a route last wrote from. |
| `lastDmFor` | 186-189 | `file: string, user: unknown` | Last jid a route wrote from, or null when it never wrote. |
| `setLastAsker` | 198-207 | `file: string, user: unknown, sessionId: unknown` | Remember the session that last asked a question in a chat. |
| `lastAskerFor` | 210-213 | `file: string, user: unknown` | Session that last asked in this chat, or null. |
| `setSessionMenu` | 219-228 | `file: string, user: unknown, ids: unknown, now = new Date()` | Store the numbering `/sessions` printed, so `/set-session 3` resolves the same entry even when the store changes between the two commands. |
| `sessionMenuFor` | 231-235 | `file: string, user: unknown` | Last menu printed in this chat, or null when there is none. |

### `summary.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `isSummaryMarker` | 40-42 | `line: unknown` | Whether one line opens a labelled block. |
| `extractSummaryBlock` | 51-67 | `text: unknown` | The block a model wrote under a label, or null. |
| `paragraphsOf` | 70-77 | `text: unknown` | Paragraphs of one message, without separators, headings or empty lines. |
| `closingParagraph` | 85-91 | `text: unknown` | The closing paragraph of a reply. |
| `clipText` | 98-106 | `text: unknown, limit: unknown` | Cut text at a word or line boundary, marking the cut. |
| `composeTurnSummary` | 119-143 | `{ texts, maxChars = 600 }: ComposeSummaryInput` | Compose the one message body the chat receives for a finished turn. |
| `composeTurnSummary.keep` | 128-128 | `text: string, mode: SummaryMode` | Anything but a single short paragraph leaves text behind: the marker line, the paragraphs before the closing one, or the cut tail. |

### `text.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `chunkText` | 10-38 | `text: unknown, limit = tunables.text.chunkLimit` | Split one reply into chunks no larger than `limit` characters. |
| `oneLine` | 41-44 | `text: unknown, limit = tunables.text.lineLimit` | Collapse a reply to a single line, for typing indicators and logs. |
| `plainForChat` | 56-96 | `text: unknown` | Turn model Markdown into what WhatsApp actually renders. |
| `splitSections` | 106-124 | `text: unknown` | Cut one reply into the messages it should become. |
| `splitSections.flush` | 110-114 | none | Flush the lines collected so far as one non-empty section. |
| `maskPhone` | 131-136 | `value: unknown, keep = 4` | Mask a phone number for display, keeping the last four digits. |

### `titles.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `defaultZone` | 23-31 | none | Timezone the process resolves for itself, or UTC when the runtime refuses. |
| `localDate` | 34-47 | `now = new Date(), timeZone?: unknown` | Date as `YYYY-MM-DD` in one zone, falling back to UTC for an unknown zone. |
| `sessionTitleText` | 55-59 | `{ jid, sessionId, now = new Date(), timeZone }: SessionTitleInput` | Title for one chat session: `{date}_{jid}_{session id}`. |

### `tools.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `buildAskTool` | 47-164 | `{ ask, describeSession, escalate, registry, log = () => {} }: AskToolOptions` | Build the whatsapp_ask tool definition for the plugin context. |
| `buildAskTool.failure` | 107-107 | `error: string` | Build a failure result carrying the model-facing error. |
<!-- agents-index:end -->
