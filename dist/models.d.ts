/**
 * Model selection for a chat session.
 *
 * Three inputs decide which model a turn uses, in this order: the per-chat
 * override set by `/model`, the `defaultModel` field of the configuration, and
 * the host default. The allow list is a filter, not a preference: when it is not
 * empty, anything outside it is refused and the first allowed model is used
 * instead, so a chat can never run a model the operator did not tick.
 */
import type { ModelSelection } from './types.js';
/** Input of resolveModel. */
export interface ResolveModelInput {
    readonly override?: ModelSelection | null;
    readonly configured?: ModelSelection | null;
    readonly allowed?: readonly string[] | null;
    readonly hostDefault?: ModelSelection | null;
}
/** Result of choosing a model from the `/model` argument. */
export type ChooseModelResult = {
    readonly kind: 'set';
    readonly selection: ModelSelection | null;
} | {
    readonly kind: 'error';
    readonly reason: string;
} | null;
/** A model reference as the configuration stores it: `provider/model`. */
export declare function formatModel(selection: ModelSelection | null | undefined): string;
/** Split `provider/model`; the model id may itself contain a slash. */
export declare function parseModel(text: unknown): ModelSelection | null;
/** Normalize a list of `provider/model` strings, dropping blanks and duplicates. */
export declare function parseModelList(text: unknown): string[];
/** Whether a selection is inside a list of `provider/model` strings. */
export declare function isModelAllowed(selection: ModelSelection | null | undefined, allowed: readonly string[] | null | undefined): boolean;
/**
 * Resolve the model a session should run.
 *
 * @param input override per-chat choice from `/model`, configured `defaultModel`,
 *   the allow list and what the host would use anyway
 * @returns the selection, or null to let the host decide
 */
export declare function resolveModel({ override, configured, allowed, hostDefault }?: ResolveModelInput): ModelSelection | null;
/**
 * Pick a model by what the operator typed after `/model`.
 *
 * Accepts a full `provider/model`, a bare model id when it is unambiguous, or a
 * `1`-based index into the list the command printed.
 *
 * @param argument the text after `/model`
 * @param options the ids in the order the command listed them
 * @returns null clears the override
 */
export declare function chooseModel(argument: unknown, options: readonly string[]): ChooseModelResult;
