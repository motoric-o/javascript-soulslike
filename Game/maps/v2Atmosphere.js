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
 * prompt 1: every marker of the category "light" is a lamp. Its `color` picks one of these; the lamp's model is part of the map
 * prompt 2: "violet" and "moon" are in the builders' guide too
 * flame: fire that burns and crackles. glow: size and strength of the halo, none for light that falls in through a window.
 */
const lampLooks = Object.freeze({
    fire: { color: 0xff7722, intensity: 11, distance: 18, flicker: true, flame: true, glow: [1.28, 0.62] },
    warm: { color: 0xffab5e, intensity: 10, distance: 16, flicker: true, glow: [0.85, 0.58] },
    blue: { color: 0x7fa8ff, intensity: 14, distance: 26, glow: [0.85, 0.58] },
    violet: { color: 0x9a86ff, intensity: 14, distance: 26, glow: [0.85, 0.58] },
    moon: { color: 0xbfd2ff, intensity: 6, distance: 20 },
});

const accentAt = (marker) => WORLD_ACCENT_LIGHTS.find((light) => light.marker === marker);

export const lamps = Object.freeze({
    looks: lampLooks,
    accents: [
        accentAt("WATER_C05_FOUNTAIN"),
        accentAt("BOSS_GERON"),
        accentAt("REST_MEMORY_ECHO_L05"),
        // over the pool: blue like the rest of this kingdom, and alone, because this arena has no chandelier
        { ...accentAt("INTERACT_T03_FINAL_CHOICE"), color: lampLooks.blue.color, intensity: 20, distance: 38, decay: 1.35 },
    ],
});

/** AIGEN
 * prompt: the moods of the MVP map, with a cold and blue Lower Kingdom and boss moods that fill the larger arenas
 */
export const atmosphereZones = Object.freeze({
    ...WORLD_ATMOSPHERE_ZONES,
    underground: { ...WORLD_ATMOSPHERE_ZONES.underground, fogColor: 0x0b1424, hemiSkyColor: 0x5f86c4, hemiGroundColor: 0x1a2233 },
    bossGeron: { ...WORLD_ATMOSPHERE_ZONES.bossGeron, innerRadius: 28, outerRadius: 42 },
    bossKing: { ...WORLD_ATMOSPHERE_ZONES.bossKing, marker: "ARENA_CENTRE", innerRadius: 28, outerRadius: 44 },
});

/** The sound of an arena is full up to the first radius and gone after the second. */
export const ambienceRadii = Object.freeze({ geron: [28, 42], final: [28, 44] });

export const arenaPoolRadius = 8.9; // a little under the rim of WATER_FINAL_POOL

/** The middle of the new pool minus the old one. See Game/cutscenes/moveToMap.js. */
export const cutsceneShift = Object.freeze([121.63, -20, -131.39]);
export const cutsceneFloorY = -72.4; // of the final arena, which has no steps
