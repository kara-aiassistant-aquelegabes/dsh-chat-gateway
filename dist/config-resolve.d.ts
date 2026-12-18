import type { ResolvedConfig } from './types.js';
/**
 * Turn raw config into an immutable runtime snapshot with validated routes and
 * a normalized group policy.
 */
export declare function resolveConfig(raw?: unknown): ResolvedConfig;
