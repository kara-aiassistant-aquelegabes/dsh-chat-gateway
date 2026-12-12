/**
 * Channel lifecycle as a pure decision.
 *
 * The plugin cannot remount on a settings edit (the form writes volatile
 * fields, and volatile edits are applied without remounting), so every tick
 * asks this function what the socket should do next. Keeping it pure means the
 * transitions are testable without a socket.
 */

/**
 * Decide the transition for one reconcile tick.
 *
 * @param {object} state
 * @param {boolean} state.started a socket is expected to be running
 * @param {boolean} state.lastPairingReset previous value of the reset toggle
 * @param {boolean} state.authInvalid the stored credential was logged out
 * @param {string|null} state.authDir credential directory of the live driver
 * @param {object} snapshot resolved configuration
 * @returns {{ stop: boolean, reset: boolean, start: boolean, lastPairingReset: boolean }}
 */
export function planTransition(state, snapshot) {
  const { started, lastPairingReset, authInvalid, authDir } = state;
  const changedDir = Boolean(authDir) && authDir !== snapshot.authDir;
  const reset = Boolean(snapshot.pairingReset) && snapshot.pairingReset !== lastPairingReset;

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

  return { stop, reset, start, lastPairingReset: Boolean(snapshot.pairingReset) };
}
