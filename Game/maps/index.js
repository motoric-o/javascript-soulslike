/** AIGEN
 * prompt 1: select the active map once at page load via ?map=v2 or ?map=mvp, defaulting to DEFAULT_MAP, and expose preload URL helper and ?colliders=1 flag
 * prompt 2: add a ?navmesh=1 flag that draws where the enemies can walk
 */
import mvp from "./mvp.js";
import v2 from "./v2.js";
import { getMapPreloadUrls as getMvpPreloadUrls } from "../data/maps/mvp.js";

export const DEFAULT_MAP = "mvp";

const MAPS = Object.freeze({ mvp, v2 });

function readQueryParam(name) {
    if (typeof window === "undefined") return null;
    try {
        return new URLSearchParams(window.location.search).get(name);
    } catch {
        return null;
    }
}

function selectMap() {
    const requested = readQueryParam("map");
    if (!requested) return MAPS[DEFAULT_MAP];
    if (MAPS[requested]) return MAPS[requested];
    console.warn(`[Maps] Unknown map "${requested}", falling back to "${DEFAULT_MAP}"`);
    return MAPS[DEFAULT_MAP];
}

export const MAP = selectMap();
export const SHOW_COLLIDERS = readQueryParam("colliders") === "1";
export const SHOW_NAVMESH = readQueryParam("navmesh") === "1";

export function getMapPreloadUrls(mapDef = MAP) {
    if (mapDef.bundles) {
        const readySet = new Set(mapDef.ready ?? []);
        const urls = [];
        for (const bundle of mapDef.bundles) {
            if (!readySet.has(bundle.id)) continue;
            if (bundle.visual) urls.push(bundle.visual);
            if (bundle.collider) urls.push(bundle.collider);
            if (bundle.far) urls.push(bundle.far);
        }
        return urls;
    }
    return getMvpPreloadUrls({ ...mapDef, areas: mapDef.visibilityAreas ?? mapDef.areas });
}
