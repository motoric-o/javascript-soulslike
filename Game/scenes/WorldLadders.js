/** AIGEN
 * prompt 1: table of world ladders (id, marker, rungs, folded) placed from map markers once the new map provides them (MAP_LOADER_PLAN.md Task 2.7)
 * prompt 2: load standalone <area>_ladders.glb files in parallel, attach models by userData.marker/part via useModel(), and auto-create ladders for unconfigured markers
 * - Each marker gives `base` (marker.position, on the lower floor directly under the rungs) and `yaw` (direction a climber faces toward the wall).
 * - Map requirements per ladder: 2 x 2 m flat free floor at both ends, flat wall 0.30 m behind the rungs, 1.5 m clear behind the climber, and navmesh to both stand spots.
 * - Missing markers are skipped silently until the updated map is exported.
 */
import * as THREE from "three";
import Ladder from "../entities/Ladder.js";
import { game } from "../scripts/Game.js";

export const LADDERS = Object.freeze([
    // Forest cliff (27 m to 18 m = 9 m = 24 rungs)
    { id: "LADDER_FOREST", marker: "LADDER_FOREST_CLIFF", rungs: 24, folded: false },
    // Town ladder T1 (9 m to 0 m = 9 m = 24 rungs, folded shortcut kicked down from the market)
    { id: "LADDER_T1", marker: "LADDER_TOWN_T1", rungs: 24, folded: true },
]);

function markerYaw(marker) {
    return typeof marker.yaw === "number"
        ? marker.yaw
        : (typeof marker.rotationY === "number"
            ? marker.rotationY
            : (Array.isArray(marker.rotation) ? (marker.rotation[1] ?? 0) : 0));
}

/** Build all world ladders whose markers exist in the loaded map, attaching any matching models. Call before enterScene() so colliders register. */
export async function createWorldLadders(scene, modelUrls = []) {
    const modelsByMarker = new Map();
    if (Array.isArray(modelUrls) && modelUrls.length > 0) {
        const roots = await Promise.all(
            modelUrls.map((url) =>
                game.Assets.instantiate(url).catch((err) => {
                    console.warn(`[WorldLadders] Could not load ${url}:`, err);
                    return null;
                })
            )
        );
        for (const root of roots) {
            if (!root) continue;
            root.traverse((child) => {
                const markerName = child.userData?.marker;
                if (!markerName || typeof markerName !== "string") return;
                let slot = modelsByMarker.get(markerName);
                if (!slot) {
                    slot = { main: null, folded: null };
                    modelsByMarker.set(markerName, slot);
                }
                if (child.userData.part === "folded") slot.folded = child;
                else if (!child.userData.part) slot.main = child;
            });
        }
    }

    const ladders = [];
    const handledMarkers = new Set();

    for (const entry of LADDERS) {
        handledMarkers.add(entry.marker);
        const marker = scene.getMarker?.(entry.marker);
        if (!marker?.position) continue;
        const ladder = new Ladder(scene, {
            id: entry.id,
            base: new THREE.Vector3(...marker.position),
            yaw: markerYaw(marker),
            rungs: entry.rungs,
            folded: entry.folded,
        });
        const slot = modelsByMarker.get(entry.marker);
        if (slot?.main) ladder.useModel(slot.main, slot.folded);
        ladders.push(ladder);
    }

    for (const [markerName, slot] of modelsByMarker.entries()) {
        if (handledMarkers.has(markerName)) continue;
        const marker = scene.getMarker?.(markerName);
        const rungs = marker?.properties?.rungs;
        if (!marker?.position || typeof rungs !== "number" || rungs <= 0) {
            console.warn(`[WorldLadders] Skipping modelled ladder for "${markerName}": missing marker or valid rungs property`);
            continue;
        }
        const ladder = new Ladder(scene, {
            id: markerName,
            base: new THREE.Vector3(...marker.position),
            yaw: markerYaw(marker),
            rungs,
            folded: Boolean(marker.properties?.folded),
        });
        if (slot.main) ladder.useModel(slot.main, slot.folded);
        ladders.push(ladder);
    }

    return ladders;
}
