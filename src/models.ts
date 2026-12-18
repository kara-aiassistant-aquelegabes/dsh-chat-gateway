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
export type ChooseModelResult =
  | { readonly kind: 'set'; readonly selection: ModelSelection | null }
  | { readonly kind: 'error'; readonly reason: string }
  | null;

/** A model reference as the configuration stores it: `provider/model`. */
export function formatModel(selection: ModelSelection | null | undefined): string {
  if (!selection || !selection.provider || !selection.model) return '';
  return `${selection.provider}/${selection.model}`;
}

/** Split `provider/model`; the model id may itself contain a slash. */
export function parseModel(text: unknown): ModelSelection | null {
  const value = String(text ?? '').trim();
  if (!value) return null;
  const slash = value.indexOf('/');
  if (slash <= 0 || slash === value.length - 1) return null;
  return { provider: value.slice(0, slash), model: value.slice(slash + 1) };
}

/** Normalize a list of `provider/model` strings, dropping blanks and duplicates. */
export function parseModelList(text: unknown): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const raw of String(text ?? '').split('\n')) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const parsed = parseModel(line);
    if (!parsed) continue;
    const id = formatModel(parsed);
    if (seen.has(id)) continue;
    seen.add(id);
    list.push(id);
  }
  return list;
}

/** Whether a selection is inside a list of `provider/model` strings. */
export function isModelAllowed(selection: ModelSelection | null | undefined, allowed: readonly string[] | null | undefined): boolean {
  if (!allowed || allowed.length === 0) return true;
  return allowed.includes(formatModel(selection));
}

/**
 * Resolve the model a session should run.
 *
 * @param input override per-chat choice from `/model`, configured `defaultModel`,
 *   the allow list and what the host would use anyway
 * @returns the selection, or null to let the host decide
 */
export function resolveModel({ override, configured, allowed, hostDefault }: ResolveModelInput = {}): ModelSelection | null {
  const candidates = [override, configured, hostDefault].filter(
    (entry): entry is ModelSelection => Boolean(entry && entry.provider && entry.model),
  );
  for (const candidate of candidates) {
    if (isModelAllowed(candidate, allowed)) return { provider: candidate.provider, model: candidate.model };
  }
  if (allowed && allowed.length > 0) return parseModel(allowed[0]);
  return null;
}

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
export function chooseModel(argument: unknown, options: readonly string[]): ChooseModelResult {
  const value = String(argument ?? '').trim();
  if (!value) return null;
  if (value === 'default' || value === 'reset') return null;
  const index = Number(value);
  if (Number.isInteger(index) && String(index) === value) {
    if (index < 1 || index > options.length) return { kind: 'error', reason: 'index out of range' };
    return { kind: 'set', selection: parseModel(options[index - 1]) };
  }
  const exact = parseModel(value);
  if (exact) {
    if (options.length > 0 && !options.includes(formatModel(exact))) {
      return { kind: 'error', reason: 'not in the allowed list' };
    }
    return { kind: 'set', selection: exact };
  }
  const matches = options.filter((option) => option === value || option.endsWith(`/${value}`));
  if (matches.length === 1) return { kind: 'set', selection: parseModel(matches[0]) };
  if (matches.length > 1) return { kind: 'error', reason: 'ambiguous model id' };
  return { kind: 'error', reason: 'unknown model' };
}
