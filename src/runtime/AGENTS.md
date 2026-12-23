# runtime

<!-- agents-index:begin -->
## Index

### `agents.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `agentEventSource` | 69-73 | `agent: Agent` | Read the agent-scoped event source, when the host agent exposes one. |
| `asSessionEvent` | 76-79 | `event: unknown` | Normalize one host event to the loose session-event shape the bridge reads. |
| `errorReason` | 82-85 | `payload: unknown` | Read the error carried by one agent/error payload. |
| `restrictTools` | 88-115 | `tools: ToolsService, kind: EnsureAgentOptions['kind'], log: (text: string) => void` | Restrict the tools a chat session may call, falling back to the base list. |
| `buildSetup` | 118-160 | `deps: RuntimeDeps, config: { readonly preset?: string; readonly label?: string; readonly kind: EnsureAgentOptions['kind']; readonly hooks?: ChatHooks; readonly selection: ModelSelection \| null; }` | Build the unpublished setup callback that composes one agent's scoped world. |
| `subscribeAgentEvents` | 163-173 | `deps: RuntimeDeps, sessionId: string, agent: Agent` | Subscribe to the agent's own event feed and report errors under the chat id. |
| `attachWorkspace` | 179-218 | `deps: RuntimeDeps, sessionId: string` | Attach a session to the workspace tab it should appear in, creating the workspace when that path is not registered yet. |
| `createAgentEntry` | 226-273 | `deps: RuntimeDeps, sessionId: string, { preset, label, kind, hooks, selection: wanted, title, titleFor }: EnsureAgentOptions` | Create one live agent entry for a chat session. |
| `ensureAgent` | 276-300 | `deps: RuntimeDeps, sessionId: string, options: EnsureAgentOptions` | Return the live entry for a chat session, creating it when needed. |
| `destroyAgent` | 303-313 | `deps: RuntimeDeps, sessionId: string` | Dispose the live entry of one chat session and forget it. |
| `saveImage` | 316-327 | `deps: RuntimeDeps, media: InboundMedia` | Store a downloaded WhatsApp image as a DSH attachment, or null. |
| `buildUserMessage` | 330-344 | `deps: RuntimeDeps, text: string, media?: InboundMedia \| null` | Build the user message a chat turn receives, attaching an image when possible. |

### `open.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `handleCwd` | 60-69 | `handle: unknown` | Read the stored cwd from a resume handle's agent session header, when present. |
| `cwdMismatch` | 77-83 | `handle: unknown, cwd: string \| undefined` | A session carries the cwd it was created with. |
| `adoptable` | 91-120 | `id: string, deps: AdoptDeps` | The agent the host already holds for this session, when it is safe to use. |
| `openAgent` | 123-168 | `id: string, deps: OpenAttemptDeps` | One attempt to open an agent on an exact session id, resuming first. |
| `openStuckFallback` | 176-197 | `sessionId: string, original: unknown, deps: OpenDeps` | Continue a stuck session on a fresh fallback id (`#2`, `#3`, `#4`). |
| `openSession` | 200-223 | `sessionId: string, deps: OpenDeps` | Open a chat session, preferring adoption and falling back when stuck. |

### `quoted.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `adoptLiveAgent` | 45-63 | `deps: RuntimeDeps, sessionId: string, options: QuotedAgentOptions` | Look up the live host agent for one id and adopt it when its header matches. |
| `quotedSetup` | 66-79 | `deps: RuntimeDeps, sessionId: string, preset: string` | Build the setup that mounts the stored preset of an external session. |
| `storedSession` | 82-94 | `deps: RuntimeDeps, sessionId: string` | Read the stored session and its preset, when the persistence service answers. |
| `resumeQuotedAgent` | 97-127 | `deps: RuntimeDeps, sessionId: string, options: QuotedAgentOptions` | Resume one stored session without attaching it to the gateway workspace. |
| `ensureQuotedAgent` | 130-157 | `deps: RuntimeDeps, sessionId: string, options: QuotedAgentOptions` | Return the live entry for a quoted target session, opening it when needed. |

### `react-tool.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `buildReactTool` | 19-41 | `{ onReact, describe }: ReactToolOptions` | Build the reaction tool bound to one conversation. |

### `sessions.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `sessionWorkspace` | 49-51 | `cwd: string \| undefined` | Workspace a session has to belong to before the gateway can open it. |
| `archivedSessions` | 59-63 | `deps: RuntimeBaseDeps` | Sessions archived in the Web interface. |
| `titleOf` | 66-74 | `deps: RuntimeBaseDeps, agent: Agent \| null \| undefined` | Title DSH shows for a live session, when there is one. |
| `listSessions` | 82-112 | `deps: RuntimeBaseDeps, { limit = tunables.runtime.sessionListLimit }: { limit?: number } = {}` | Sessions a chat may be bound to, newest first. |
| `statSession` | 120-135 | `deps: RuntimeBaseDeps, id: string` | Header of one stored session, for validating a binding before it is written. |
| `ensureSessionTitle` | 143-168 | `deps: RuntimeBaseDeps, agent: Agent \| null \| undefined, text: string \| undefined, isNew: boolean` | Give the session its explicit title, then push it to disk. |
<!-- agents-index:end -->
