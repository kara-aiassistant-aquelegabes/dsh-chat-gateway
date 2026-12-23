/**
 * Shared types of the WhatsApp channel client half.
 *
 * The client is bundled into one lazy-CJS registration served by the DSH
 * module table. These interfaces model the row config slot props, the form
 * model, the form metadata and the native atom props the page touches.
 */
import type * as React from 'react';
import type { MessageKey } from '../shared/message-defaults';

/** Translation function bound to the plugin locale namespace. */
export type Translate = (key: string, params?: Record<string, unknown>) => string;

/** Exact DSH UI locale ids provided by this client. */
export type LocaleId = 'en' | 'pt' | 'es' | 'zh';

/** Locale dictionaries keyed by the exact DSH locale ids. */
export type LocaleDictionaries = Record<LocaleId, Record<string, string>>;

/** One operation written to the Host settings form. */
export interface FieldOperation {
  op: 'set' | 'unset';
  path: string[];
  value?: unknown;
}

/** Snapshot supplied by the Plugins page form owner. */
export interface FormState {
  value?: Record<string, unknown>;
  writable?: boolean;
  revision?: number;
}

/** Form model supplied to a `plugins.row.config` page. */
export interface ConfigPageForm {
  state?: FormState | undefined;
  mutate: (ops: FieldOperation[], revision: number | undefined) => unknown;
}

/** Props received by the row configuration page. */
export interface RowConfigProps {
  view?: 'summary' | 'page';
  form?: ConfigPageForm | undefined;
  t: Translate;
}

/** Draft values keyed by field key: booleans for switches, strings otherwise. */
export type Draft = Record<string, boolean | string>;

/** Status line state of the page. */
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'refused' | 'failed';

/** Tabs of the settings page. */
export type TabValue = 'channel' | 'private' | 'groups' | 'messages' | 'limits' | 'options';

/** Subsections of a tab that groups related fields. */
export type SectionKey = 'channel' | 'groups' | 'tools';

/** Tab metadata used for the tab list and for field placement. */
export interface TabDescriptor {
  value: TabValue;
  labelKey: string;
  id: string;
  panelId: string;
}

/** Section metadata used for localized subsection headings. */
export interface SectionDescriptor {
  key: SectionKey;
  labelKey: string;
}

/** Selectable option of the searchable select and multi-select. */
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Placeholder documentation row of the Messages tab. */
export interface VariableDescriptor {
  name: string;
  en: string;
  'pt-BR': string;
  es: string;
}

/** Common metadata every form field carries. */
interface FieldBase {
  key: string;
  path: string[];
  labelKey: string;
  hintKey?: string;
  tab: TabValue;
  section?: SectionKey;
  hidden?: boolean;
}

/** Boolean field rendered by the native Switch. */
export interface BooleanFieldDescriptor extends FieldBase {
  kind: 'boolean';
  defaultValue: boolean;
}

/** Single-select field rendered by the searchable select. */
export interface SelectFieldDescriptor extends FieldBase {
  kind: 'select';
  options: readonly string[];
  optionLabels: readonly string[];
  min: number;
  max: number;
  step: number;
}

/** Numeric field rendered by the native Input. */
export interface NumberFieldDescriptor extends FieldBase {
  kind: 'number';
  min: number;
  max: number;
  step: number;
}

/** Short text field rendered by the native Input. */
export interface TextFieldDescriptor extends FieldBase {
  kind: 'text';
  min: number;
  max: number;
  step: number;
}

/** Model field rendered by the model block and the Input fallback. */
export interface ModelFieldDescriptor extends FieldBase {
  kind: 'model';
}

/** Multi-line field rendered by a textarea, optionally seeded by a reply default. */
export interface AreaFieldDescriptor extends FieldBase {
  kind: 'area';
  min: number;
  max: number;
  step: number;
  message?: MessageKey;
  vars?: string;
}

/** One field descriptor of the form metadata. */
export type FieldDefinition =
  | BooleanFieldDescriptor
  | SelectFieldDescriptor
  | NumberFieldDescriptor
  | TextFieldDescriptor
  | ModelFieldDescriptor
  | AreaFieldDescriptor;

/** Slot registration options used by the plugin client. */
export interface SlotRegistrationOptions {
  name: 'plugins.row.config';
  key: string;
  locale: string;
}

/** Slot registry surface the client injects into. */
export interface SlotService {
  inject(name: string, callback: () => unknown): unknown;
  register(options: SlotRegistrationOptions, component: (props: RowConfigProps) => React.ReactElement): () => void;
}

/** Locale service surface the client registers dictionaries with. */
export interface LocaleService {
  register(namespace: string, dictionaries: LocaleDictionaries): () => void;
}

/** Client context: the narrow subset of Cordis the page touches. */
export interface ClientContext {
  effect(callback: () => (() => void) | void, label: string): unknown;
  locale: LocaleService;
  slots: SlotService;
}
