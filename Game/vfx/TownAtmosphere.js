/** AIGEN
 * prompt: add Kingdom Town atmospheric effects (chimney smoke, Market Square drifting dust, and Silent Stretch wind spots) for MAP_SCRIPTING_PLAN Phase 2
 * - Blender-to-game coordinates: [x - 19.31, z - 39.4, 56.12 - y]
 * - Registered into scene.vfxEmitters and vfxEntries so emitters cull with distance and clean up automatically on scene exit.
 */
import * as THREE from "three";
import { createEmitter } from "./ParticlePresets.js";

const toGame = (x, y, z) => new THREE.Vector3(x - 19.31, z - 39.4, 56.12 - y);

/** Chimney smoke plumes: Tavern chimney stack + four tall town roofs along the main route. */
const CHIMNEY_SMOKE_SPOTS = Object.freeze([
    { pos: toGame(117.7, 46.9, 20.55), size: 1.7, rate: 4.0 }, // Tavern roof chimney
    { pos: toGame(45.0, 15.0, 19.2), size: 1.5, rate: 3.0 },   // Roof Island Mid (lower town)
    { pos: toGame(78.0, 12.0, 20.7), size: 1.5, rate: 3.0 },   // Roof Balcony House (main street)
    { pos: toGame(52.5, 42.0, 27.6), size: 1.6, rate: 2.8 },   // Roof North of Echo Square 1
    { pos: toGame(114.0, -18.0, 28.7), size: 1.6, rate: 2.8 }, // Roof Market South West
]);

/** Subtle drifting dust motes across the Market Square (Blender x=108..156, y=-6..36, z=9). */
const MARKET_DUST_SPOTS = Object.freeze([
    toGame(122.0, 16.0, 11.5),
    toGame(144.0, 14.0, 11.5),
]);

/** Positional wind spots along the Silent Stretch approaching Geron's arena (Blender x=204..228, y=60, z=27). */
export const TOWN_WIND_SPOTS = Object.freeze([
    toGame(206.0, 60.0, 29.0),
    toGame(216.0, 60.0, 29.0),
    toGame(224.0, 60.0, 29.0),
]);

/**
 * Spawns Kingdom Town chimney smoke and Market Square ambient dust emitters.
 * @param {object} scene
 * @param {Array<{ emitter: object, pos: THREE.Vector3 }>} vfxEntries
 */
export function populateTownAtmosphere(scene, vfxEntries) {
    for (const { pos, size, rate } of CHIMNEY_SMOKE_SPOTS) {
        const emitter = createEmitter(scene, "chimneySmoke", pos, { size, rate });
        scene.vfxEmitters.push(emitter);
        vfxEntries.push({ emitter, pos });
    }
    for (const pos of MARKET_DUST_SPOTS) {
        const emitter = createEmitter(scene, "marketDust", pos);
        scene.vfxEmitters.push(emitter);
        vfxEntries.push({ emitter, pos });
    }
}
