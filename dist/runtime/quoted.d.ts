import type { AgentEntry, QuotedAgentOptions } from '../types.js';
import type { RuntimeDeps } from '../runtime.js';
/** Return the live entry for a quoted target session, opening it when needed. */
export declare function ensureQuotedAgent(deps: RuntimeDeps, sessionId: string, options: QuotedAgentOptions): Promise<AgentEntry>;
