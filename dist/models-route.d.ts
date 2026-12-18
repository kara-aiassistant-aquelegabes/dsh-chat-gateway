/**
 * Same-origin JSON route the configuration page reads the model catalog from.
 *
 * The payload is read-only: no writes, only the catalog plus the policy the
 * resolved configuration carries.
 */
import type { ChatRuntime, ResolvedConfig } from './types.js';
/** Route path registered on the host web server. */
export declare const MODELS_ROUTE = "/kara-chat-gateway/models";
/** Minimal request shape the route reads. */
export interface HttpRequestLike {
    readonly headers?: {
        readonly origin?: string | undefined;
        readonly host?: string | undefined;
    } | undefined;
    readonly method?: string | undefined;
}
/** Minimal response shape the route writes. */
export interface HttpResponseLike {
    statusCode: number;
    setHeader(name: string, value: string): void;
    end(body?: string): void;
}
/** Web server surface that registers one prefix route. */
export interface WebServerLike {
    register?(options: {
        readonly kind: 'prefix';
        readonly path: string;
        readonly handler: (req: HttpRequestLike, res: HttpResponseLike) => Promise<void> | void;
    }): unknown;
}
/** Dependencies of the models route. */
export interface ModelsRouteDeps {
    readonly webServer?: WebServerLike | null;
    readonly getSnapshot: () => ResolvedConfig;
    readonly getRuntime: () => ChatRuntime | null;
    readonly log: (text: string) => void;
}
/** Register the models route on the host web server when it is available. */
export declare function registerModelsRoute(deps: ModelsRouteDeps): unknown;
