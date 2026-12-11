# Upstream provenance

This package is a derived work. The parts listed below come from
`dsh-overdrive`, MIT licensed, and were rewritten for the DSH 0.2 plugin API
rather than copied verbatim.

| Field | Value |
|---|---|
| Source | https://github.com/temotee2103/dsh-overdrive |
| Base commit | `b551e3d` (2026-09-05) |
| Upstream package | `@dsh-overdrive/gateway-core` 0.2.1 |
| License | MIT |
| Taken on | 2026-12-11 |

## What came from upstream

- `gateway-core/src/keys.ts` — session id layout and sanitization
- `gateway-core/src/derive.ts` — session event to chat actions
- `gateway-core/src/native.ts` — the native bridge shape: one agent per chat
  session, prefix routing, the reaction seam
- `gateway-core/src/dsh-runtime.ts` — `ctx.agents` usage, model selection,
  image attachments
- `gateway-core/src/format.ts` — help and trajectory formatting
- `gateway/src/adapters/whatsapp.ts` — Baileys usage, text and media
  extraction, reconnect handling

## What changed in the port

- Peers moved from DSH 0.1.0-rc.6 to the 0.2 line, so the DSH compatibility
  gate accepts the package without an exemption and the plugin shares the
  host's `dsh-agent`, `dsh-llm` and `dsh-session` instances.
- The settings block (`settingsNamespace` + `register(..., { applies:
  'restart' })`) was removed: DSH 0.2 projects the exported `Config` schema
  into the Plugins page itself, and the only apply mode is live.
- `assistant/chunk` no longer exists as a session event, so the streaming path
  is gone; the driver shows a typing indicator per turn and delivers one
  message per `assistant/message`.
- The external gateway process, its HTTP protocol server, the status console,
  the cron scheduler, the memory store, the RSS feeds and the ASR path were
  dropped. The channel runs inside the DSH process and uses DSH's own
  scheduler, memory and tools.
- Routes are a list of `{ jid, preset }`, with group policy (mention, react,
  always, off) as a first-class feature instead of a single allowlist.
- Baileys moved from the 6.x line to 7.2.1.
- The approval path was removed: this deployment runs with an
  `approval: never` permission preset, so there is nothing to ask.

## Upstream files not used

`packages/sdk`, `packages/gateway` (adapters for Telegram, Discord, Slack,
Feishu, DingTalk, WeCom, WeChat), `packages/mock-dsh`, the Docker deployment
and the installers.
