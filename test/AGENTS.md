# test

<!-- agents-index:begin -->
## Index

### `bridge-harness.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `harness` | 90-284 | `overrides: HarnessOverrides = {}, options: HarnessBuildOptions = {}` | Build the whole inbound path with fakes: no socket, no DSH process. |
| `harness.snapshot` | 224-244 | none | Resolve the current configuration snapshot the runtime and bridge read. |
| `harness.cleanup` | 261-264 | none | Remove the temporary credential and state directory unless it is shared. |
| `nextKey` | 290-293 | none | Return one fresh message id for a fake delivery. |
| `dm` | 296-314 | `senderUser: string, text = 'oi'` | Build one direct-message inbound record from the sender's number. |
| `groupMessage` | 317-337 | `senderUser: string, text: string, extra: Partial<InboundRecord> = {}` | Build one group inbound record, with optional fields such as mentions. |
| `hostAgent` | 343-355 | `sessionId: string, { cwd = '/app/data' }: { cwd?: string } = {}` | A fake agent the host holds for a session: a live write handle in the Web interface looks exactly like this from inside the process. |
| `tick` | 358-358 | none | Wait a short beat so asynchronous listeners settle before assertions. |
| `emit` | 361-365 | `h: BridgeHarness, sessionId: string, event: TestSessionEvent` | Deliver one session event to the bridge as the runtime listener would. |

### `bridge-send.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `stateFile` | 13-15 | `h: BridgeHarness` | State file paired with one harness. |
| `send` | 18-22 | `h: BridgeHarness, jid: string, text: string, sessionId = 'web-send-1'` | Run one send and return its result and the state snapshot around it. |

### `client-harness.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `copySparse` | 166-173 | `source: readonly unknown[] \| undefined` | Copy an array keeping sparse holes as absent own properties. |
| `createPrimitives` | 176-185 | none | Build one stub component per native primitive, keeping its display name. |
| `createPrimitives.component` | 180-180 | none | Placeholder component exported under the primitive's display name. |
| `isRenderedNode` | 188-190 | `value: unknown` | Check whether a value is a structural node produced by the React stub. |
| `loadClient` | 193-259 | `options: LoadClientOptions = {}` | Evaluate the built lazy-CJS bundle with React and primitive stubs. |
| `loadClient.createElement` | 203-205 | `type: unknown, props: Record<string, unknown> \| null, ...children: unknown[]` | Create one React element node with normalized props. |
| `loadClient.useState` | 208-224 | `initial: unknown` | Provide forced or initial hook state and record every later update. |
| `loadClient.useState.setValue` | 216-222 | `next: unknown` | Replace the hook value and remember the update for assertions. |
| `loadClient.resetHooks` | 253-256 | none | Restart hook indexing and clear recorded updates before a fresh render. |
| `applyClient` | 262-279 | `module: ClientModule, options: ApplyClientOptions = {}` | Apply the client registration to a stub context and capture what it registers. |
| `makeT` | 282-293 | `dict: Record<string, string>` | Build a translator from a dictionary, falling back to the raw key. |
| `makeT.translate` | 284-291 | `key: string, params?: Record<string, unknown>` | Translate one key and fill its {name} placeholders. |
| `setup` | 296-306 | `options: SetupOptions = {}` | Load the client, bind a dictionary and capture the page component. |
| `walk` | 309-323 | `node: unknown, visit: (node: RenderedNode) => void` | Visit every rendered node, descending into arrays and child props. |
| `findAll` | 326-330 | `root: unknown, predicate: (node: RenderedNode) => boolean` | Collect every rendered node matching a predicate. |
| `renderPage` | 333-345 | `result: SetupResult, options: RenderPageOptions = {}` | Render the page view with a form snapshot and a recording mutate stub. |
| `renderSummary` | 348-355 | `result: SetupResult, values: Record<string, unknown>, t?: Translate` | Render the plugin card summary for the given stored values. |
| `pageWithTab` | 358-363 | `tab: string, options: PageOptions = {}` | Render the page with a forced active tab and the given draft options. |
| `textOf` | 366-368 | `node: unknown` | Serialize a rendered tree for text assertions. |
| `recordProp` | 371-375 | `node: RenderedNode, key: string` | Read an object-valued prop, failing when it is missing. |
| `listProp` | 378-382 | `node: RenderedNode, key: string` | Read an array-valued prop, failing when it is missing. |
| `callbackProp` | 385-389 | `node: RenderedNode, key: string` | Read a function-valued prop so a test can invoke it. |
| `dictValue` | 392-396 | `dict: Record<string, string>, key: string` | Read one dictionary entry, failing when the key is missing. |

### `client-messages.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `configSchemaOf` | 29-35 | `loaded: unknown` | Narrow a dynamic config module import to its Config schema object. |
| `schemaNodeAt` | 38-46 | `schema: SchemaNodeView, path: readonly string[]` | Resolve one field path through the Config schema dicts. |
| `placeholdersOf` | 49-51 | `text: string` | Extract the {name} placeholders of a dictionary string in sorted order. |

### `client-models.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `fallbackControl` | 18-21 | `field: unknown` | Fallback control stub that records the field key it renders. |

### `client-page.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `tabpanelOf` | 27-33 | `rendered: unknown` | Find the single tabpanel of a rendered page, failing when missing. |
| `translate` | 235-235 | `key: string` | Build the fake translator that prefixes every key. |
| `mutate` | 275-278 | `ops: readonly unknown[], revision: number \| undefined` | Record the save call and resolve with the accepted flag. |
| `mutate` | 309-310 | none | Resolve or reject a save to drive the refused and failed statuses. |

### `client-schema.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `resolveSchemaNode` | 31-39 | `schema: SchemaNodeView, path: readonly string[]` | Resolve one field path through the Config schema dicts. |
| `collectVolatileLeaves` | 42-54 | `schema: SchemaNodeView` | Collect every volatile leaf path of the Config schema in dotted form. |
| `collectVolatileLeaves.visit` | 45-51 | `node: SchemaNodeView, prefix: string[]` | Walk one schema node, recording volatile leaves as dotted paths. |
| `listTypeScriptFiles` | 57-64 | `dir: URL` | List every TypeScript source file under a directory, recursively. |

### `config-loader.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `sample` | 7-39 | `overrides: Record<string, Record<string, unknown>> = {}` | Minimal valid config.json object with one value overridden per section. |

### `config.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `at` | 21-21 | `hour: number, minute = 0` | Local date at the given hour and minute. |

### `groups.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `base` | 13-22 | `overrides: Record<string, unknown> = {}` | Resolve the two-route, one-group fixture with per-case overrides. |
| `at` | 25-25 | `hour = 12, minute = 0` | Local date at the given hour and minute. |

### `lifecycle.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `state` | 15-21 | `overrides: Partial<LifecycleState> = {}` | Lifecycle tick state with the socket stopped and a healthy credential by default. |
| `snapshot` | 24-25 | `overrides: Record<string, unknown> = {}` | Narrow a deliberately partial snapshot fixture to the resolved config type. |

### `primitives.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `dir` | 19-22 | none | Temporary state directory paired with its recursive cleanup. |

### `quote-route.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `stateFile` | 16-18 | `h: BridgeHarness` | State file paired with one harness. |
| `messageText` | 21-23 | `value: unknown` | Readable text of one recorded followup message, used for assertions. |

### `send-tool.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `liveAgent` | 32-34 | `sessionId: string` | Minimal live agent fixture exposing only the session header the tool reads. |
| `call` | 37-45 | `toolDef: ToolDefinition, args: Record<string, unknown>, agent: AskAgent \| undefined, signal: AbortSignal = new AbortController().signal` | Execute the tool with the minimal run context the tests need. |
| `rootsRegistry` | 48-50 | `roots: readonly AskAgent[]` | Registry stub with the given roots. |
| `send` | 117-120 | none | Count one send attempt and report success. |

### `tools.test.ts`

| Function | Lines | Parameters | Description |
| --- | --- | --- | --- |
| `liveAgent` | 32-34 | `sessionId: string` | Minimal live agent fixture exposing only the session header the tool reads. |
| `registryFor` | 37-42 | `agent: AskAgent, { live = true, root = true }: { live?: boolean; root?: boolean } = {}` | Registry stub reporting whether the agent is live and a root session. |
| `call` | 45-53 | `toolDef: ToolDefinition, args: Record<string, unknown>, agent: AskAgent, signal: AbortSignal = new AbortController().signal` | Execute the tool with the minimal run context the tests need. |
<!-- agents-index:end -->
