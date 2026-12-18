/**
 * Decide the transition for one reconcile tick.
 *
 * @param state a socket is expected to be running, the previous reset toggle,
 *   the logged-out marker and the credential directory of the live driver
 * @param snapshot resolved configuration
 * @returns `{ stop, reset, start, lastPairingReset, staleReset }`
 */
export function planTransition(state, snapshot) {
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
    if (changedDir && started)
        stop = true;
    if (reset && started)
        stop = true;
    if (!snapshot.enabled) {
        if (started)
            stop = true;
    }
    else if (reset) {
        start = true;
    }
    else if (!started || changedDir) {
        // A logged-out credential stays down until the operator asks for a reset.
        start = !(authInvalid && !snapshot.pairingReset);
    }
    return { stop, reset, start, lastPairingReset: Boolean(snapshot.pairingReset), staleReset };
}
