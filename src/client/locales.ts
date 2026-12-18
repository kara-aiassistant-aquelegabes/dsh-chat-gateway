/**
 * UI dictionaries of the WhatsApp channel settings page.
 *
 * Keyed by the exact DSH locale ids `en`, `pt`, `es` and `zh`; every locale
 * carries the same key set and placeholder names.
 */
import en from './locales/en';
import es from './locales/es';
import pt from './locales/pt';
import zh from './locales/zh';
import type { LocaleDictionaries } from './types';

/** Keys of the UI dictionaries, taken from the English source. */
export type { UiDictionaryKey } from './locales/en';

/** Every UI dictionary, keyed by the exact DSH locale id. */
export const dictionaries: LocaleDictionaries = { en, pt, es, zh };
