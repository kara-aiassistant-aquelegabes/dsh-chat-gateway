/**
 * Fire-and-forget delivery to a registered WhatsApp chat.
 *
 * This path never creates a turn or changes the chat's session binding. It
 * only writes to the outbound map that lets a quoted reply return to the
 * session that sent the message.
 */
import { tunables } from '../config-loader.js';
import { resolveRegisteredTarget } from '../recipients.js';
import { isPaused, lastDmFor, recordSentMessages } from '../state.js';
import { chunkText, maskPhone, plainForChat, splitSections } from '../text.js';
import type { BridgeState } from '../bridge.js';
import type { SendMessageInput, SendMessageResult } from '../types.js';

/** Remember the ids of the parts already accepted by the socket, best effort. */
function rememberParts(
  state: BridgeState,
  jid: string,
  ids: readonly string[],
  sessionId: string,
): void {
  const session = String(sessionId ?? '').trim();
  if (!session || ids.length === 0) return;
  try {
    recordSentMessages(
      state.stateFile(),
      ids.map((id) => ({ id, jid, session })),
    );
  } catch (error) {
    state.log(`outbound links for ${maskPhone(jid)} could not be stored: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Send one formatted message to a registered target without opening a turn. */
export async function sendToRegistered(state: BridgeState, input: SendMessageInput): Promise<SendMessageResult> {
  const snapshot = state.getSnapshot();
  if (!snapshot.enabled) return { sent: false, error: 'the channel is disabled; enable it on Settings > Plugins' };
  if (isPaused(state.stateFile())) return { sent: false, error: 'the channel is paused; use /resume before sending' };
  const target = resolveRegisteredTarget(snapshot, input.jid, (user) => lastDmFor(state.stateFile(), user));
  if ('error' in target) return { sent: false, error: target.error };
  const text = String(input.text ?? '').trim();
  if (!text) return { sent: false, error: 'text is required' };
  if (!state.driver.status().connected) return { sent: false, error: 'the WhatsApp socket is not connected' };
  const sections = splitSections(plainForChat(text));
  if (sections.length === 0) return { sent: false, error: 'the message is empty after formatting' };

  const ids: string[] = [];
  let parts = 0;
  for (const section of sections) {
    for (const chunk of chunkText(section)) {
      if (parts > 0) await new Promise((resolve) => setTimeout(resolve, tunables.bridge.sectionDelayMs));
      let key: Awaited<ReturnType<BridgeState['driver']['sendText']>> = null;
      try {
        key = await state.driver.sendText(target.jid, chunk);
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        rememberParts(state, target.jid, ids, input.sessionId);
        state.log(`fire-and-forget send to ${maskPhone(target.jid)} failed after ${parts} part(s): ${reason}`);
        return { sent: false, jid: target.jid, error: `the message could not be sent after ${parts} part(s): ${reason}` };
      }
      if (!key) {
        rememberParts(state, target.jid, ids, input.sessionId);
        state.log(`fire-and-forget send to ${maskPhone(target.jid)} stopped after ${parts} part(s): socket disconnected`);
        return { sent: false, jid: target.jid, error: `the WhatsApp socket is not connected after ${parts} part(s)` };
      }
      parts += 1;
      if (key.id) ids.push(String(key.id));
    }
  }
  rememberParts(state, target.jid, ids, input.sessionId);
  state.log(`fire-and-forget sent to ${maskPhone(target.jid)} from ${String(input.sessionId ?? '').split(':').pop() || '(unknown)'}: ${parts} part(s), ${text.length} chars`);
  return { sent: true, jid: target.jid };
}
