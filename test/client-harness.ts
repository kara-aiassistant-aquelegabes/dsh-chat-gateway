/** Shared harness for the browser client tests: evaluates the built bundle with stubs and renders the page tree. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** Package name the client bundle registers under. */
export const PACKAGE_NAME = '@kara/dsh-chat-gateway';
/** Locale namespace the client registers its dictionaries in. */
export const NS = 'kara-chat-gateway';
/** Module specifier of the native UI primitives. */
export const PRIMITIVES_MODULE = '@deepseek-ai/dsh-client-ui-primitives/client';
/** Exact DSH interface locale ids of the UI dictionaries. */
export const UI_LOCALES = ['en', 'pt', 'es', 'zh'] as const;
/** Content locale ids of the canned reply defaults. */
export const CONTENT_LOCALES = ['en', 'pt-BR', 'es'] as const;
/** Native primitive component names stubbed for the bundle. */
const PRIMITIVE_NAMES = ['SegmentedTabs', 'Menu', 'Switch', 'Checkbox', 'Input', 'Button'] as const;

/** One exact DSH interface locale id. */
export type DictionaryLocale = (typeof UI_LOCALES)[number];
/** One content locale id of the canned replies. */
export type ContentLocale = (typeof CONTENT_LOCALES)[number];
/** Translator function bound to the plugin locale namespace. */
export type Translate = (key: string, params?: Record<string, unknown>) => string;
/** UI dictionaries keyed by the four exact DSH locale ids. */
export type Dictionaries = Record<DictionaryLocale, Record<string, string>>;
/** One name of a native UI primitive stubbed by the harness. */
export type PrimitiveName = (typeof PRIMITIVE_NAMES)[number];

/** Select option passed to the searchable controls. */
export interface SelectOption { value: string; label: string; disabled?: boolean; }

/** Field metadata entry exported by the client bundle. */
export interface FieldDescriptor {
  key: string; path: string[]; kind: string; labelKey: string; hintKey?: string; defaultValue?: boolean;
  options?: string[]; optionLabels?: string[]; min?: number; max?: number; step?: number;
  tab: string; section?: string; hidden?: boolean; message?: string; vars?: string;
}

/** Tab metadata entry exported by the client bundle. */
export interface TabDescriptor { value: string; labelKey: string; id: string; panelId: string; }

/** Section metadata entry exported by the client bundle. */
export interface SectionDescriptor { key: string; labelKey: string; }

/** Placeholder documentation row exported by the client bundle. */
export interface VariableDescriptor { name: string; en: string; 'pt-BR': string; es: string; }

/** One structural node produced by the React stub. */
export interface RenderedNode { type: unknown; props: Record<string, unknown>; children?: unknown[]; }

/** Callable stub standing in for one native UI primitive. */
export interface PrimitiveStub { (...args: unknown[]): unknown; name: string; }

/** Named native primitive stubs keyed by component name. */
export type Primitives = Record<PrimitiveName, PrimitiveStub>;

/** One recorded state setter call from the React stub. */
export interface StateUpdate { index: number; value: unknown; }

/** Minimal React runtime the client bundle receives through require('react'). */
export interface ReactStub {
  createElement: (type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) => RenderedNode;
  useState: (initial: unknown) => [unknown, (next: unknown) => void];
  useEffect: (effect: () => unknown, deps?: readonly unknown[]) => void;
  useRef: (initial: unknown) => { current: unknown };
  useCallback: (callback: unknown) => unknown;
  useMemo: (factory: () => unknown) => unknown;
  useId: () => string;
}

/** Callable React component exported by the client bundle. */
export type ClientComponent = (props: Record<string, unknown>) => RenderedNode;

/** Pure helpers and metadata exported under helpers. */
export interface ClientHelpers {
  FIELDS: FieldDescriptor[]; TABS: TabDescriptor[]; SECTIONS: SectionDescriptor[];
  dictionaries: Dictionaries; variables: VariableDescriptor[]; LOCALE_IDS: ContentLocale[];
  SearchableSelect: ClientComponent; SearchableMultiSelect: ClientComponent;
  ModelsBlock: ClientComponent; VariablesPanel: ClientComponent;
  filterOptions: <T extends { label: string }>(options: readonly T[], query: unknown) => T[];
  parseAllowedModels: (text: unknown) => string[];
  catalogModelIds: (catalog: unknown) => string[];
  modelOptions: (catalogIds: readonly string[] | undefined, stored: readonly string[] | undefined) => SelectOption[];
  summaryOf: (props: SummaryProps, t?: Translate) => string;
  isDefaultText: (messageKey: string, text: unknown) => boolean;
  defaultText: (messageKey: string, locale: unknown) => string;
  messageDefaults: Record<ContentLocale, Record<string, string>>;
  fields: FieldDescriptor[]; tabs: TabDescriptor[];
}

/** Module exports the client bundle must provide. */
export interface ClientModule {
  inject: string[]; apply: (ctx: ClientContextStub) => void;
  helpers: ClientHelpers; messageDefaults: Record<ContentLocale, Record<string, string>>;
}

/** Registration record the bundle hands to window.__ModuleLoader__.load. */
export interface ClientRegistration { id: string; factory: (require: (name: string) => unknown) => unknown; }

/** Snapshot of a form field table as the Plugins page supplies it. */
export interface FormSnapshot { value?: Record<string, unknown>; writable?: boolean; revision?: number; }

/** Form model stub passed to the page component. */
export interface FormStub {
  state?: FormSnapshot | undefined;
  mutate?: (ops: readonly unknown[], revision: number | undefined) => unknown;
}

/** Summary view props accepted by the summaryOf helper. */
export interface SummaryProps { view?: string; t?: Translate; form?: { state?: FormSnapshot | undefined } | undefined; }

/** Slot registry stub the client context exposes. */
export interface ClientContextStub {
  effect: (callback: () => (() => void) | void, label?: string) => unknown;
  locale: { bind: () => Translate; register: (ns: string, dicts: Dictionaries) => () => void; };
  slots: {
    inject: (name: string, callback: () => unknown) => unknown;
    register: (options: { name: string; key: string; locale: string }, component: ClientComponent) => () => void;
  };
}

/** One page registration captured from applying the client. */
export interface SlotRegistration { options: { name: string; key: string; locale: string }; component: ClientComponent; }

/** One dictionary registration captured from applying the client. */
export interface RegisteredDictionaries { ns: string; dicts: Dictionaries; }

/** Result of applying the client to a stub context. */
export interface AppliedClient {
  registered: SlotRegistration[]; registeredDictionaries: RegisteredDictionaries[]; ctx: ClientContextStub;
}

/** Options of loadClient. */
export interface LoadClientOptions { primitives?: Primitives; states?: unknown[]; }

/** Options of applyClient. */
export interface ApplyClientOptions { t?: Translate; }

/** Result of loadClient. */
export interface ClientHandle {
  registration: ClientRegistration; module: ClientModule; React: ReactStub; primitives: Primitives;
  resetHooks: () => void; stateUpdates: StateUpdate[];
}

/** Options of setup. */
export interface SetupOptions extends LoadClientOptions { locale?: DictionaryLocale; t?: Translate; }

/** Combined result of loading and applying the client. */
export interface SetupResult extends ClientHandle, AppliedClient {
  dictionaries: Dictionaries; t: Translate; component: ClientComponent;
}

/** Options of renderPage. */
export interface RenderPageOptions {
  values?: Record<string, unknown>; writable?: boolean; revision?: number;
  mutate?: (ops: readonly unknown[], revision: number | undefined) => unknown;
}

/** Options accepted by pageWithTab. */
export interface PageOptions extends SetupOptions, RenderPageOptions {}

/** Result of rendering the page on one tab. */
export interface PageWithTabResult { page: SetupResult; rendered: RenderedNode; }

/** Copy an array keeping sparse holes as absent own properties. */
function copySparse(source: readonly unknown[] | undefined): unknown[] {
  const copy: unknown[] = [];
  if (source === undefined) return copy;
  for (let index = 0; index < source.length; index += 1) {
    if (Object.prototype.hasOwnProperty.call(source, index)) copy[index] = source[index];
  }
  return copy;
}

/** Build one stub component per native primitive, keeping its display name. */
export function createPrimitives(): Primitives {
  const primitives = {} as Primitives;
  for (const name of PRIMITIVE_NAMES) {
    /** Placeholder component exported under the primitive's display name. */
    const component = function primitive(): unknown { return null; };
    Object.defineProperty(component, 'name', { value: name });
    primitives[name] = component as PrimitiveStub;
  }
  return primitives;
}

/** Check whether a value is a structural node produced by the React stub. */
export function isRenderedNode(value: unknown): value is RenderedNode {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && 'type' in value && 'props' in value;
}

/** Evaluate the built lazy-CJS bundle with React and primitive stubs. */
export function loadClient(options: LoadClientOptions = {}): ClientHandle {
  const source = readFileSync(new URL('../dist/client.js', import.meta.url), 'utf8');
  const registrations: ClientRegistration[] = [];
  const primitives = options.primitives ?? createPrimitives();
  const forcedStates = copySparse(options.states);
  const hookValues: unknown[] = [];
  const stateUpdates: StateUpdate[] = [];
  let stateIndex = 0;

  /** Create one React element node with normalized props. */
  function createElement(type: unknown, props: Record<string, unknown> | null, ...children: unknown[]): RenderedNode {
    return { type, props: props ?? {}, children };
  }

  /** Provide forced or initial hook state and record every later update. */
  function useState(initial: unknown): [unknown, (next: unknown) => void] {
    const index = stateIndex;
    stateIndex += 1;
    const current = Object.prototype.hasOwnProperty.call(forcedStates, index)
      ? forcedStates[index]
      : typeof initial === 'function' ? (initial as () => unknown)() : initial;
    hookValues[index] = current;
    /** Replace the hook value and remember the update for assertions. */
    const setValue = (next: unknown): void => {
      const previous = hookValues[index];
      const value = typeof next === 'function' ? (next as (previous: unknown) => unknown)(previous) : next;
      hookValues[index] = value;
      forcedStates[index] = value;
      stateUpdates.push({ index, value });
    };
    return [current, setValue];
  }

  const React: ReactStub = {
    createElement,
    useState,
    useEffect: () => {},
    useRef: (initial: unknown) => ({ current: initial ?? null }),
    useCallback: (callback: unknown) => callback,
    useMemo: (factory: () => unknown) => factory(),
    useId: () => 'id',
  };
  const windowStub = {
    __ModuleLoader__: { load: (definition: ClientRegistration): void => { registrations.push(definition); } },
  };
  new Function('window', source)(windowStub);
  const registration = registrations[0];
  assert.ok(registration, 'the bundle must register itself with the loader');
  const loaded: unknown = registration.factory((name: string): unknown => {
    if (name === 'react') return React;
    if (name === PRIMITIVES_MODULE) return primitives;
    throw new Error(`unexpected require: ${name}`);
  });
  assert.ok(
    loaded !== null && typeof loaded === 'object' && 'helpers' in loaded && 'apply' in loaded,
    'the bundle must export apply and helpers',
  );
  const module = loaded as ClientModule;

  /** Restart hook indexing and clear recorded updates before a fresh render. */
  function resetHooks(): void {
    stateIndex = 0;
    stateUpdates.length = 0;
  }

  return { registration, module, React, primitives, resetHooks, stateUpdates };
}

/** Apply the client registration to a stub context and capture what it registers. */
export function applyClient(module: ClientModule, options: ApplyClientOptions = {}): AppliedClient {
  const registered: SlotRegistration[] = [];
  const registeredDictionaries: RegisteredDictionaries[] = [];
  const t: Translate = options.t ?? ((key: string) => key);
  const ctx: ClientContextStub = {
    effect: (callback) => callback(),
    locale: {
      bind: () => t,
      register: (ns, dicts) => { registeredDictionaries.push({ ns, dicts }); return () => {}; },
    },
    slots: {
      inject: (_name, callback) => callback(),
      register: (slotOptions, component) => { registered.push({ options: slotOptions, component }); return () => {}; },
    },
  };
  module.apply(ctx);
  return { registered, registeredDictionaries, ctx };
}

/** Build a translator from a dictionary, falling back to the raw key. */
export function makeT(dict: Record<string, string>): Translate {
  /** Translate one key and fill its {name} placeholders. */
  function translate(key: string, params?: Record<string, unknown>): string {
    let text = dict[key];
    if (text === undefined) text = key;
    if (params !== undefined) {
      for (const [name, value] of Object.entries(params)) text = text.split(`{${name}}`).join(String(value));
    }
    return text;
  }
  return translate;
}

/** Load the client, bind a dictionary and capture the page component. */
export function setup(options: SetupOptions = {}): SetupResult {
  const client = loadClient(options);
  const locale = options.locale ?? 'en';
  const dict = client.module.helpers.dictionaries[locale];
  assert.ok(dict, `dictionary ${locale} must exist`);
  const t = options.t ?? makeT(dict);
  const applied = applyClient(client.module, { t });
  const registration = applied.registered[0];
  assert.ok(registration, 'the client must register one row config page');
  return { ...client, ...applied, dictionaries: client.module.helpers.dictionaries, t, component: registration.component };
}

/** Visit every rendered node, descending into arrays and child props. */
export function walk(node: unknown, visit: (node: RenderedNode) => void): void {
  if (node === null || node === undefined || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (!isRenderedNode(node)) return;
  visit(node);
  const children: unknown[] = [];
  if (Array.isArray(node.children)) children.push(...node.children);
  else if (node.children !== undefined) children.push(node.children);
  const propChildren = node.props.children;
  if (propChildren !== undefined && !children.includes(propChildren)) children.push(propChildren);
  for (const child of children) walk(child, visit);
}

/** Collect every rendered node matching a predicate. */
export function findAll(root: unknown, predicate: (node: RenderedNode) => boolean): RenderedNode[] {
  const found: RenderedNode[] = [];
  walk(root, (node) => { if (predicate(node)) found.push(node); });
  return found;
}

/** Render the page view with a form snapshot and a recording mutate stub. */
export function renderPage(result: SetupResult, options: RenderPageOptions = {}): RenderedNode {
  const values = options.values ?? {};
  const mutate = options.mutate ?? (() => Promise.resolve(true));
  result.resetHooks();
  return result.component({
    view: 'page',
    t: result.t,
    form: {
      state: { value: values, writable: options.writable !== false, revision: options.revision ?? 1 },
      mutate,
    },
  });
}

/** Render the plugin card summary for the given stored values. */
export function renderSummary(result: SetupResult, values: Record<string, unknown>, t?: Translate): RenderedNode {
  result.resetHooks();
  return result.component({
    view: 'summary',
    t: t ?? result.t,
    form: { state: { value: values, writable: true, revision: 1 } },
  });
}

/** Render the page with a forced active tab and the given draft options. */
export function pageWithTab(tab: string, options: PageOptions = {}): PageWithTabResult {
  const states = copySparse(options.states);
  states[2] = tab;
  const page = setup({ ...options, states });
  return { page, rendered: renderPage(page, options) };
}

/** Serialize a rendered tree for text assertions. */
export function textOf(node: unknown): string {
  return JSON.stringify(node) ?? '';
}

/** Read an object-valued prop, failing when it is missing. */
export function recordProp(node: RenderedNode, key: string): Record<string, unknown> {
  const value = node.props[key];
  assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value), `${key} must be an object`);
  return value as Record<string, unknown>;
}

/** Read an array-valued prop, failing when it is missing. */
export function listProp<T>(node: RenderedNode, key: string): T[] {
  const value = node.props[key];
  assert.ok(Array.isArray(value), `${key} must be an array`);
  return value as T[];
}

/** Read a function-valued prop so a test can invoke it. */
export function callbackProp(node: RenderedNode, key: string): (...args: unknown[]) => unknown {
  const value = node.props[key];
  assert.equal(typeof value, 'function', `${key} must be a function`);
  return value as (...args: unknown[]) => unknown;
}

/** Read one dictionary entry, failing when the key is missing. */
export function dictValue(dict: Record<string, string>, key: string): string {
  const value = dict[key];
  if (typeof value !== 'string') assert.fail(`dictionary key ${key} must exist`);
  return value;
}
