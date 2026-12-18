/**
 * Channel lifecycle as a pure decision.
 *
 * The plugin cannot remount on a settings edit (the form writes volatile
 * fields, and volatile edits are applied without remounting), so every tick
 * asks this function what the socket should do next. Keeping it pure means the
 * transitions are testable without a socket.
 *
 * One guard lives here on purpose: `pairingReset` left switched on would wipe a
 * healthy credential every time the process starts, so a reset found already on
 * at startup, with a usable credential and no logged-out marker, is consumed
 * without acting, and the caller is told to ask the operator to switch it off.
 */
import type { ResolvedConfig } from './types.js';

/** Lifecycle inputs of one reconcile tick. */
export interface LifecycleState {
  readonly started: boolean;
  readonly lastPairingReset: boolean;
  readonly authInvalid: boolean;
  readonly hasCredential?: boolean;
  readonly firstRun?: boolean;
  readonly authDir: string | null;
}

/** What the socket should do on this tick. */
export interface TransitionPlan {
  readonly stop: boolean;
  readonly reset: boolean;
  readonly start: boolean;
  readonly lastPairingReset: boolean;
  readonly staleReset: boolean;
}

/**
 * Decide the transition for one reconcile tick.
 *
 * @param state a socket is expected to be running, the previous reset toggle,
 *   the logged-out marker and the credential directory of the live driver
 * @param snapshot resolved configuration
 * @returns `{ stop, reset, start, lastPairingReset, staleReset }`
 */
export function planTransition(state: LifecycleState, snapshot: ResolvedConfig): TransitionPlan {
  const { started, lastPairingReset, authInvalid, authDir } = state;
  const firstRun = state.firstRun === true;
  const hasCredential = state.hasCredential === true;
  const changedDir = Boolean(authDir) && authDir !== snapshot.authDir;

  // A reset that arrives while the process is already running is an operator
  // action. One that is merely still on at startup, with a healthy credential,
  // is a leftover and must not cost a pairing.
  const staleReset = firstRun && Boolean(snapshot.pairingReset) && hasCredential && !authInvalid;
  const previous = staleReset ? Boolean(snapshot.pairingReset) : lastPairingReset;
  const reset = Boolean(snapshot.pairingReset) && snapshot.pairingReset !== previous;

  let stop = false;
  let start = false;

  if (changedDir && started) stop = true;
  if (reset && started) stop = true;

  if (!snapshot.enabled) {
    if (started) stop = true;
  } else if (reset) {
    start = true;
  } else if (!started || changedDir) {
    // A logged-out credential stays down until the operator asks for a reset.
    start = !(authInvalid && !snapshot.pairingReset);
  }

  return { stop, reset, start, lastPairingReset: Boolean(snapshot.pairingReset), staleReset };
}
