/** AIGEN
 * prompt: table of world ladders (id, marker, rungs, folded) placed from map markers once the new map provides them (MAP_LOADER_PLAN.md Task 2.7)
 * - Each marker gives `base` (marker.position, on the lower floor directly under the rungs) and `yaw` (direction a climber faces toward the wall).
 * - Map requirements per ladder: 2 x 2 m flat free floor at both ends, flat wall 0.30 m behind the rungs, 1.5 m clear behind the climber, and navmesh to both stand spots.
 * - Missing markers are skipped silently until the updated map is exported.
 */
import * as THREE from "three";
import Ladder from "../entities/Ladder.js";

export const LADDERS = Object.freeze([
    // Forest cliff (27 m to 18 m = 9 m = 24 rungs)
    { id: "LADDER_FOREST", marker: "LADDER_FOREST_CLIFF", rungs: 24, folded: false },
    // Town ladder T1 (9 m to 0 m = 9 m = 24 rungs, folded shortcut kicked down from the market)
    { id: "LADDER_T1", marker: "LADDER_TOWN_T1", rungs: 24, folded: true },
]);

/** Build all world ladders whose markers exist in the loaded map. Call before enterScene() so colliders register. */
export function createWorldLadders(scene) {
    const ladders = [];
    for (const entry of LADDERS) {
        const marker = scene.getMarker?.(entry.marker);
        if (!marker?.position) continue;
        const base = new THREE.Vector3(...marker.position);
        const yaw = typeof marker.yaw === "number"
            ? marker.yaw
            : (Array.isArray(marker.rotation) ? (marker.rotation[1] ?? 0) : 0);
        ladders.push(new Ladder(scene, {
            id: entry.id,
            base,
            yaw,
            rungs: entry.rungs,
            folded: entry.folded,
        }));
    }
    return ladders;
}
