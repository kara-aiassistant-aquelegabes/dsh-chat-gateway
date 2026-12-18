/**
 * Same-origin JSON route the configuration page reads the model catalog from.
 *
 * The payload is read-only: no writes, only the catalog plus the policy the
 * resolved configuration carries.
 */
import { formatModel } from './models.js';
/** Route path registered on the host web server. */
export const MODELS_ROUTE = '/kara-chat-gateway/models';
/** Refuse a cross-origin request and return true when it was refused. */
function refuseCrossOrigin(req, res) {
    const origin = req.headers?.origin;
    const host = req.headers?.host;
    if (!origin || !host)
        return false;
    let sameOrigin = false;
    try {
        sameOrigin = new URL(origin).host === host;
    }
    catch {
        sameOrigin = false;
    }
    if (sameOrigin)
        return false;
    res.statusCode = 403;
    res.end(JSON.stringify({ error: 'cross-origin request refused' }));
    return true;
}
/** Build the request handler that answers the model catalog payload. */
function buildHandler(deps) {
    return async (req, res) => {
        if (refuseCrossOrigin(req, res))
            return;
        if (req.method !== 'GET') {
            res.statusCode = 405;
            res.end(JSON.stringify({ error: 'read-only route' }));
            return;
        }
        const snapshot = deps.getSnapshot();
        let providers = [];
        try {
            providers = (await deps.getRuntime()?.listModels?.()) ?? [];
        }
        catch (error) {
            deps.log(`model catalog failed: ${error instanceof Error ? error.message : String(error)}`);
        }
        const body = JSON.stringify({
            providers,
            defaultModel: snapshot.defaultModel ? formatModel(snapshot.defaultModel) : '',
            allowedModels: snapshot.allowedModels,
            hostDefault: formatModel(deps.getRuntime()?.hostDefault?.() ?? null),
        });
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        res.statusCode = 200;
        res.end(body);
    };
}
/** Register the models route on the host web server when it is available. */
export function registerModelsRoute(deps) {
    const webServer = deps.webServer;
    if (!webServer?.register) {
        deps.log('webServer is unavailable; the model catalog will fall back to a text field');
        return undefined;
    }
    return webServer.register({ kind: 'prefix', path: MODELS_ROUTE, handler: buildHandler(deps) });
}
