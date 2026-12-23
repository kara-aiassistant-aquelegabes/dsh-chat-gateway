/**
 * Typed loader for config.json.
 *
 * config.json holds immutable constants that users do not manage at runtime.
 * The file is read once, validated and frozen so a bad edit fails at import
 * time instead of surfacing halfway through a request.
 */
import { readFileSync } from 'node:fs';

/** Windows, cache sizes and pacing of the bridge. */
export interface BridgeTunables {
  readonly duplicateWindowMs: number;
  readonly deliveryCacheEntries: number;
  readonly contentWindowMs: number;
  readonly outboundWindowMs: number;
  readonly bridgeTtlMs: number;
  readonly sessionMenuSize: number;
  readonly sessionMenuTtlMs: number;
  readonly sectionDelayMs: number;
  readonly groupHistoryChars: number;
}

/** Retry and ordering limits of the session runtime. */
export interface RuntimeTunables {
  readonly sectionOrder: number;
  readonly sessionListLimit: number;
  readonly attachRetries: number;
  readonly attachRetryDelayMs: number;
  readonly conflictRetryDelayMs: number;
}

/** Reconciliation cadence of the host plugin. */
export interface HostTunables {
  readonly reconcileMs: number;
}

/** Turn accounting window of the persisted state. */
export interface StateTunables {
  readonly turnWindowMs: number;
  readonly sentLinkTtlMs: number;
  readonly sentLinkLimit: number;
}

/** Limits of the chat text formatter. */
export interface TextTunables {
  readonly chunkLimit: number;
  readonly lineLimit: number;
}

/** Limits of the WhatsApp transport. */
export interface WhatsAppTunables {
  readonly maxImageBytes: number;
  readonly reconnectMinMs: number;
  readonly reconnectMaxMs: number;
}

/** Immutable tunables loaded from config.json. */
export interface Tunables {
  readonly bridge: BridgeTunables;
  readonly runtime: RuntimeTunables;
  readonly host: HostTunables;
  readonly state: StateTunables;
  readonly text: TextTunables;
  readonly whatsapp: WhatsAppTunables;
}

type UnknownRecord = Record<string, unknown>;

/** Fail with the full config path so a bad edit names the offending key. */
function fail(path: string, expectation: string): never {
  throw new Error(`config.json: ${path} must be ${expectation}`);
}

/** Read one nested object and fail when the key is missing or not an object. */
function objectAt(record: UnknownRecord, key: string): UnknownRecord {
  const value = record[key];
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    fail(key, 'an object');
  }
  return value as UnknownRecord;
}

/** Read one positive integer and fail with the full path when it is invalid. */
function positiveInteger(record: UnknownRecord, section: string, key: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    fail(`${section}.${key}`, 'a positive integer');
  }
  return value;
}

/** Validate a raw parsed config.json object and return the typed tunables. */
export function parseTunables(raw: unknown): Tunables {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    fail('root', 'an object');
  }
  const root = raw as UnknownRecord;
  const bridge = objectAt(root, 'bridge');
  const runtime = objectAt(root, 'runtime');
  const host = objectAt(root, 'host');
  const state = objectAt(root, 'state');
  const text = objectAt(root, 'text');
  const whatsapp = objectAt(root, 'whatsapp');

  return Object.freeze({
    bridge: Object.freeze({
      duplicateWindowMs: positiveInteger(bridge, 'bridge', 'duplicateWindowMs'),
      deliveryCacheEntries: positiveInteger(bridge, 'bridge', 'deliveryCacheEntries'),
      contentWindowMs: positiveInteger(bridge, 'bridge', 'contentWindowMs'),
      outboundWindowMs: positiveInteger(bridge, 'bridge', 'outboundWindowMs'),
      bridgeTtlMs: positiveInteger(bridge, 'bridge', 'bridgeTtlMs'),
      sessionMenuSize: positiveInteger(bridge, 'bridge', 'sessionMenuSize'),
      sessionMenuTtlMs: positiveInteger(bridge, 'bridge', 'sessionMenuTtlMs'),
      sectionDelayMs: positiveInteger(bridge, 'bridge', 'sectionDelayMs'),
      groupHistoryChars: positiveInteger(bridge, 'bridge', 'groupHistoryChars'),
    }),
    runtime: Object.freeze({
      sectionOrder: positiveInteger(runtime, 'runtime', 'sectionOrder'),
      sessionListLimit: positiveInteger(runtime, 'runtime', 'sessionListLimit'),
      attachRetries: positiveInteger(runtime, 'runtime', 'attachRetries'),
      attachRetryDelayMs: positiveInteger(runtime, 'runtime', 'attachRetryDelayMs'),
      conflictRetryDelayMs: positiveInteger(runtime, 'runtime', 'conflictRetryDelayMs'),
    }),
    host: Object.freeze({
      reconcileMs: positiveInteger(host, 'host', 'reconcileMs'),
    }),
    state: Object.freeze({
      turnWindowMs: positiveInteger(state, 'state', 'turnWindowMs'),
      sentLinkTtlMs: positiveInteger(state, 'state', 'sentLinkTtlMs'),
      sentLinkLimit: positiveInteger(state, 'state', 'sentLinkLimit'),
    }),
    text: Object.freeze({
      chunkLimit: positiveInteger(text, 'text', 'chunkLimit'),
      lineLimit: positiveInteger(text, 'text', 'lineLimit'),
    }),
    whatsapp: Object.freeze({
      maxImageBytes: positiveInteger(whatsapp, 'whatsapp', 'maxImageBytes'),
      reconnectMinMs: positiveInteger(whatsapp, 'whatsapp', 'reconnectMinMs'),
      reconnectMaxMs: positiveInteger(whatsapp, 'whatsapp', 'reconnectMaxMs'),
    }),
  });
}

/** Read and validate config.json once at import time. */
function loadTunables(): Tunables {
  const raw = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8')) as unknown;
  return parseTunables(raw);
}

/** Validated immutable tunables shared by every host module. */
export const tunables: Tunables = loadTunables();
