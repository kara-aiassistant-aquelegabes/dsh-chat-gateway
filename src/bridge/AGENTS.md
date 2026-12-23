# bridge

<!-- agents-index:begin -->
## Index

### `ask.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `captureAnswer` | 29-52 | `state: BridgeState, record: InboundRecord` | Read one inbound message as the answer to an open question. |
| `ask` | 60-167 | `state: BridgeState, { sessionId, question, detail = '', options = [], multiSelect = false, timeoutMinutes, session, signal }: AskQuestionInput` | Ask the operator one question in the chat and wait for the answer. |
| `ask.finish` | 126-133 | `value: AskAnswer` | Finish the question once, clearing the timeout and the pending entry. |
| `ask.revoke` | 135-140 | none | Revoke the question bubbles, best effort, one call per sent chunk. |
| `ask.onAbort` | 142-144 | none | Cancel the chat question when the asking turn is aborted. |
| `ask.expire` | 146-151 | none | Expire the question, revoke its bubbles and hand it back to the interface. |
| `createAsk` | 170-175 | `state: BridgeState` | Build the question API bound to one bridge instance. |

### `commands.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `parseCommand` | 48-55 | `text: unknown` | Split a command line into its verb and argument. |
| `shortStamp` | 58-72 | `ms: number, timeZone: string \| null \| undefined` | Short stamp for the session menu: `dd/MM HH:mm` in the configured zone. |
| `sessionLabel` | 75-81 | `row: SessionListRow \| null \| undefined, timeZone: string \| null \| undefined` | One line of the session menu: when it was created and how to recognise it. |
| `showSessions` | 89-121 | `state: BridgeState, record: InboundRecord, currentId: string, snapshot: ResolvedConfig, canonicalUser: string` | Print the sessions a chat may be bound to, and remember the numbering. |
| `handleHelp` | 124-127 | `ctx: CommandContext` | Reply to `/help` with the configured help template. |
| `handlePing` | 130-145 | `ctx: CommandContext` | Reply to `/ping` with connection state, the masked own number and the preset. |
| `handleModel` | 148-182 | `ctx: CommandContext, command: ParsedCommand` | List, choose or reset the model of this chat. |
| `handleNew` | 185-199 | `ctx: CommandContext` | End this chat's conversation by disposing the agent and rotating its session id. |
| `unbindSession` | 202-214 | `ctx: CommandContext` | Clear this chat's explicit session binding back to its chat id. |
| `bindToSession` | 217-244 | `ctx: CommandContext, wantedId: string \| null, argument: string` | Validate one resolved session id and bind the chat to it when it belongs here. |
| `handleSetSession` | 247-272 | `ctx: CommandContext, command: ParsedCommand` | Bind the chat to the session named by argument (`last`,`<n>` or an id). |
| `handleSend` | 275-296 | `ctx: CommandContext, command: ParsedCommand` | Send one local file to the chat, reporting a failure with the configured template. |
| `createCommands` | 299-304 | `state: BridgeState` | Build the command handler bound to one bridge instance. |
| `handleCommand` | 307-354 | `state: BridgeState, record: InboundRecord, sessionId: string, command: ParsedCommand, snapshot: ResolvedConfig, canonicalUser: string` | Dispatch one parsed command for a chat message. |

### `delivery.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `createDelivery` | 23-87 | `shared: BridgeShared` | Build the delivery helpers over the bridge's shared state. |
| `createDelivery.send` | 25-53 | `jid: string, text: string` | Send one chat message, suppressing outbound duplicates and splitting sections. |
| `createDelivery.remember` | 56-61 | `groupChatUser: string, senderUser: string, text: string, limit: number` | Keep one group message in the ring, bounded by the configured limit. |
| `createDelivery.groupContext` | 64-69 | `groupChatUser: string, limit: number` | Render the recent group messages as the context prefix of a turn. |
| `createDelivery.pendingFor` | 72-75 | `chatJid: string` | Questions still open in one chat. |
| `createDelivery.removePending` | 78-84 | `chatJid: string, entry: PendingQuestion` | Remove one answered or revoked question from a chat. |

### `inbound.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `duplicateDelivery` | 43-59 | `state: BridgeState, record: InboundRecord` | Drop a repeated message id inside the duplicate window. |
| `duplicateContent` | 62-76 | `state: BridgeState, record: InboundRecord` | Drop the same chat and text arriving under a different message id. |
| `resolveChatContext` | 79-93 | `state: BridgeState, snapshot: ResolvedConfig, record: InboundRecord` | Resolve the canonical chat identity and session id, and remember the inbound target. |
| `storeLastDm` | 96-102 | `state: BridgeState, canonicalUser: string, record: InboundRecord` | Remember the last chat an authorized direct route wrote from. |
| `handlePaused` | 105-120 | `state: BridgeState, record: InboundRecord, snapshot: ResolvedConfig, sessionId: string, canonicalUser: string, kind: 'dm' \| 'group'` | Tell a direct chat once that the channel is paused; returns true when handled. |
| `leaveGroup` | 123-132 | `state: BridgeState, record: InboundRecord` | Leave an unauthorized group once, logging any failure. |
| `logIgnored` | 135-147 | `state: BridgeState, record: InboundRecord, kind: 'dm' \| 'group', decision: InboundDecision, ownIdentities: readonly string[]` | Log one ignored message with the mention fields that explain a quiet-hours miss. |
| `applyDecision` | 150-172 | `state: BridgeState, record: InboundRecord, snapshot: ResolvedConfig, kind: 'dm' \| 'group', decision: InboundDecision, ownIdentities: readonly string[]` | Act on a refuse, leave or ignore decision; returns true when the message stops here. |
| `buildHooks` | 175-183 | `state: BridgeState, sessionId: string` | Hooks the runtime calls on the live agent of this chat. |
| `queueFollowup` | 186-213 | `state: BridgeState, snapshot: ResolvedConfig, record: InboundRecord, context: ChatContext, agent: AgentEntry` | Queue one user message on the agent and mark the turn as a chat turn. |
| `startTurn` | 216-260 | `state: BridgeState, snapshot: ResolvedConfig, record: InboundRecord, context: ChatContext, decision: InboundDecision` | Ensure the agent for this chat and start its turn. |
| `startTurn.titleFor` | 235-235 | `id: string` | Compute the title for the id the agent actually landed on. |
| `handleInbound` | 263-325 | `state: BridgeState, record: InboundRecord, commands: Commands, askApi: AskApi` | Handle one inbound WhatsApp record end to end. |
| `createInbound` | 328-332 | `state: BridgeState, commands: Commands, askApi: AskApi` | Build the inbound handler bound to one bridge instance. |

### `quote.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `quotedSessionFor` | 12-17 | `state: BridgeState, record: InboundRecord` | Session that sent the quoted whatsapp_send message, or null. |

### `send.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `rememberParts` | 16-32 | `state: BridgeState, jid: string, ids: readonly string[], sessionId: string` | Remember the ids of the parts already accepted by the socket, best effort. |
| `sendToRegistered` | 35-73 | `state: BridgeState, input: SendMessageInput` | Send one formatted message to a registered target without opening a turn. |
<!-- agents-index:end -->
