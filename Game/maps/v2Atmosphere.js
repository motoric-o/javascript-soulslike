/** AIGEN
 * prompt: the look and sound of the new map: its fog gates, lamps, moods, ambience, pool and cutscenes (MAP_LOADER_PLAN Phase 3)
 * - An entry is skipped while its marker isn't there, so nothing has to be changed here when an area arrives.
 */
import { WORLD_ACCENT_LIGHTS, WORLD_ATMOSPHERE_ZONES } from "../config/atmosphere/presets.js";

const FOG = Object.freeze({ color: 0x8ea0b8, opacity: 1.0, speed: 0.35, arched: false }); // the openings of this map are square

/** Their markers point toward the arriving player, so he enters from the side they face. */
export const fogGates = Object.freeze([
    { ...FOG, marker: "FOG_GATE_C05", width: 6, height: 6 },
    { ...FOG, marker: "FOG_GATE_G4", width: 6, height: 6, color: 0x859ab5, speed: 0.42 },
    // nobody can push through these two
    { ...FOG, marker: "GATE_UNDERCROFT", width: 6, height: 6, opensAfter: "geron" },
    { ...FOG, marker: "FOG_GATE_F_ELITE", width: 5, height: 5, opensAfterEnemy: "ENEMY_ELITE_F_01" },
]);

/** AIGEN
 * prompt: the lights that have no lamp marker. Every marker of the category "light" is lit by lightMapFromMarkers() in WorldScene.js, with the looks of MAP_LIGHTS in vfx/MapFires.js
 */
const accentAt = (marker) => WORLD_ACCENT_LIGHTS.find((light) => light.marker === marker);

export const lamps = Object.freeze({
    accents: [
        accentAt("WATER_C05_FOUNTAIN"),
        accentAt("BOSS_GERON"),
        accentAt("REST_MEMORY_ECHO_L05"),
        // over the pool: blue like the rest of this kingdom, and alone, because this arena has no chandelier
        { ...accentAt("INTERACT_T03_FINAL_CHOICE"), color: 0x7fa8ff, intensity: 20, distance: 38, decay: 1.35 },
    ],
});

/** AIGEN
 * prompt 1: the moods of the MVP map, with a cold and blue Lower Kingdom and boss moods that fill the larger arenas
 * prompt 2: harmonize bossGeron's lighting, fog, and vignette with the v2 night palette so entering Geron's arena stays moonlit and readable without a sudden 50% brightness drop
 */
export const atmosphereZones = Object.freeze({
    ...WORLD_ATMOSPHERE_ZONES,
    underground: { ...WORLD_ATMOSPHERE_ZONES.underground, fogColor: 0x0b1424, hemiSkyColor: 0x5f86c4, hemiGroundColor: 0x1a2233 },
    bossGeron: {
        ...WORLD_ATMOSPHERE_ZONES.bossGeron,
        innerRadius: 28,
        outerRadius: 42,
        fogColor: 0x283e61,
        fogDensity: 0.0018,
        ambientIntensity: 0.44,
        hemiSkyColor: 0x7a9fe8,
        hemiGroundColor: 0x26334a,
        hemiIntensity: 0.84,
        sunColor: 0xcadbf7,
        sunIntensity: 1.7,
        bloomIntensity: 0.76,
        vignetteOffset: 0.31,
        vignetteDarkness: 0.61,
    },
    bossKing: { ...WORLD_ATMOSPHERE_ZONES.bossKing, marker: "ARENA_CENTRE", innerRadius: 28, outerRadius: 44 },
});

/** The sound of an arena is full up to the first radius and gone after the second. */
export const ambienceRadii = Object.freeze({ geron: [28, 42], final: [28, 44] });

export const arenaPoolRadius = 8.9; // a little under the rim of WATER_FINAL_POOL

/** The middle of the new pool minus the old one. See Game/cutscenes/moveToMap.js. */
export const cutsceneShift = Object.freeze([121.63, -20, -131.39]);
export const cutsceneFloorY = -72.4; // of the final arena, which has no steps
