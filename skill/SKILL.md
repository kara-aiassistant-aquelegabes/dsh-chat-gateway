---
name: chat-gateway
description: "Use when a session needs to reach someone over WhatsApp through the DSH chat gateway: the operator is away from the interface, a one-way notification must reach a registered chat or group, an incoming message quotes something the gateway sent, or a short emoji reaction fits better than a reply. Load before calling whatsapp_send, whatsapp_ask or whatsapp_react."
whenToUse: "The task needs the operator's decision while they are away from the interface, a one-way notification to a registered WhatsApp chat, or a short emoji acknowledgement instead of a reply. Also when a WhatsApp message quotes something the gateway sent and needs to return to the right session."
---

# Chat gateway tools

The chat gateway exposes three WhatsApp tools. Pick the tool by whether a reply
is expected. All three require the channel to be enabled; a disabled, paused or
disconnected channel returns an error instead of queueing the call.

| Tool | Availability | What it does | Use it when |
| --- | --- | --- | --- |
| `whatsapp_send` | Every session, including group chats; delegated children only while `sendInSubagents` is on | Sends one one-way message to a registered chat and returns once the socket accepts it | A notification, status update or handoff needs to reach a registered chat and no answer is needed |
| `whatsapp_ask` | Every session except group chats and delegated children | Sends a question to the operator's WhatsApp chat and waits for the answer; on timeout revokes the message and moves the question to the Web card | A turn is blocked on a decision or answer and the person may be away from the interface |
| `whatsapp_react` | Only in gateway chat sessions that installed it | Reacts to the inbound message that triggered the current turn with one emoji | A short acknowledgement fits better than writing a reply |

## Recipient rules for whatsapp_send

`whatsapp_send` only accepts chats already registered in the gateway:

- a direct route from `routes` or `routesText`;
- an authorized group from `groupsText`, including the legacy `groupJid`;
- `notifyRoute`, when it is configured.

A number allowed only by `defaultDmPreset`, a group sender, an adopt-only group
or any number not in the configuration is refused. Never guess a JID or invent
a phone number: when the task needs a target that is not registered, ask the
operator to register it first.

The result is `{ "sent": true, "jid": "..." }` when the socket accepted every
part. `sent: true` confirms the socket accepted the message; it does not prove
the recipient read or received it. An unregistered target, empty text, a paused
channel or a disconnected socket returns `{ "sent": false, "error": "..." }`.
Repeated identical sends are allowed and are not suppressed. Markdown is adapted
to WhatsApp and long text is split like a normal reply.

`whatsapp_send` never opens a turn and never changes the chat's bound session.
When `sendInSubagents` is off, a delegated child session receives a refusal;
root sessions still send normally.

## Quoted replies

Every message sent by `whatsapp_send` is mapped to the session that sent it for
30 days. When a person replies on WhatsApp quoting that message:

- the inbound message is delivered as a new user message to the session that
  sent the quoted message, which may be a Web session or a session the chat is
  not bound to;
- that session's reply goes back to the WhatsApp chat;
- the chat's bound session does not change, so a later message without a quote
  still goes to the bound session.

A message without a quote, or quoting an unknown or expired message, goes to
the chat's bound session. Commands such as `/new`, `/model` and `/set-session`
continue to run in the bound session. Authorization, pause state, group policy
and rate limits still apply before any quote routing.

Quoting a `whatsapp_ask` question answers that question, as before. Quoting a
`whatsapp_send` message while a question is open routes to the sender session
instead of being consumed as the question's answer. Quote routing is not a way
to ask a question: use `whatsapp_ask` when you need the answer in the current
turn.

## Examples

Send a one-way notification from a long Web session:

```json
{
  "jid": "5511999999999",
  "text": "Release 0.8.0 published. The pin is updated."
}
```

If the operator replies quoting that message with "continue the task", the
reply returns to the Web session that sent it. A reply without a quote goes to
the chat's bound session.

Ask for a decision on the phone:

```json
{
  "question": "Publish this release now?",
  "options": [
    { "label": "Publish now (Recommended)", "description": "Tag and release" },
    { "label": "Wait for CI", "description": "Run the suite first" }
  ]
}
```

Use `whatsapp_send` for this case only after a decision is made. A question
that needs an answer belongs to `whatsapp_ask`, and asking in a group chat or
from a delegated child through `whatsapp_ask` is refused.

Acknowledge a short WhatsApp message without writing another message:

```json
{ "emoji": "👍" }
```

Do not use `whatsapp_react` outside a WhatsApp chat turn, do not use
`whatsapp_send` to request an answer, and do not send to a chat that is not
registered in the gateway.
