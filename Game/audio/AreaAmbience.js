/** AIGEN
 * prompt: play a looping background ambience for each world area and crossfade between them as the player walks
 * - Forest Trail (area A1), Castle Town (area A2), Geron's arena (around BOSS_GERON) and the Lower Kingdom (below y -16)
 * - One non-positional THREE.Audio per area, all looping; every frame each one fades toward its weight
 * - Respects the master and SFX volume settings; silent until the browser has unlocked audio
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { isOnlyVoiceLines, isSceneMuted } from "./SoundFX.js"; // AIGEN
import { makeLoopFromParts, makeSeamlessLoop } from "./seamlessLoop.js"; // AIGEN

const ROOT = "/sounds/";
const FADE_SPEED = 0.6; // volume units per second
const HUSH_SPEED = 6; // AIGEN: when a cutscene leaves only his voice
const MASTER = 0.55;

/** AIGEN
 * prompt: loop only the clean parts of the forest recording, in the night forest and in the true ending
 * Left out: crackles at 7.0, 23.0, 41.0 and 55.0 s, a booming gust at 28.4 s, and the wind that stops at 60.0 s.
 */
export const FOREST_LOOP = {
    file: "Ambience/Forest Trail/amb_forest_trail_loop_01.ogg",
    parts: [[7.5, 22.9], [30.9, 40.9], [41.4, 54.8]],
};

export const AREA_AMBIENCE = {
    forest: { ...FOREST_LOOP, volume: 0.8, below: 1150 }, // AIMOD: only its wind; the birds above that don't fit the night sky
    town: { file: "Ambience/Castle Town/amb_castle_town_loop_01.ogg", volume: 0.8 },
    geron: { file: "Ambience/Boss Arena - Geron/amb_geron_arena_loop_01.ogg", volume: 0.3 }, // AIMOD: was 0.9; the water in his arena was too loud, and this loop is louder than the fountain itself
    lower: { file: "Ambience/Lower Kingdom/amb_deep_crypt_drone_01.ogg", volume: 0.25 }, // AIGEN: this file is about 10 dB louder than the others
    /** AIGEN
     * prompt: ambience for the forest camp and for the First Remnant's arena
     * The arena's files last 6 s and pulse, so they play slowly, and two of different lengths run together to hide the repeats.
     */
    camp: { file: "Ambience/Forest Camp/amb_forgotten_shrine_01.ogg", volume: 0.4 },
    arena: { file: "Ambience/Boss Arena - First Remnant/echo_hum_wind_01.ogg", volume: 0.1, rate: 0.5, seamless: true },
    arenaHum: { file: "Ambience/Boss Arena - First Remnant/echo_hum_shrine_01.ogg", volume: 0.07, rate: 0.37, seamless: true },
};

/** AIGEN
 * prompt: no birds in the forest at night
 * Lets only the sound below `hertz` through, falling steeply above it (8th order Butterworth).
 */
function lowFilters(context, hertz) {
    return [0.51, 0.601, 0.9, 2.563].map((q) => {
        const filter = context.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = hertz;
        filter.Q.value = 20 * Math.log10(q); // a lowpass takes it in dB
        return filter;
    });
}

const FOREST_TOWN_X = 108; // A1 ends near x 100, A2 starts near x 116
const UNDERGROUND_Y = -16;

function arenaWeight(pos, center, inner, outer) {
    if (!center) return 0;
    const d = pos.distanceTo(center);
    if (d <= inner) return 1;
    if (d >= outer) return 0;
    return (outer - d) / (outer - inner);
}

/**
 * @param {{ geronPos?: THREE.Vector3 | null, campPos?: THREE.Vector3 | null, finalPos?: THREE.Vector3 | null, depthY?: (pos: THREE.Vector3) => number, forestTownX?: number, radii?: { geron?: number[], final?: number[] } }} options radii: where the sound of an arena is full, and where it ends
 * @returns {{ update: (playerPos: THREE.Vector3, dt?: number) => void, stop: () => void }}
 */
export function createAreaAmbience({
    geronPos = null,
    campPos = null,
    finalPos = null,
    depthY = (pos) => pos.y,
    forestTownX = FOREST_TOWN_X,
    radii = {}, // AIGEN: prompt: the arenas of the new map are larger
} = {}) {
    const audio = game?.Audio;
    if (!audio?.listener) return { update() { }, stop() { } };

    const { geron: geronRadii = [16, 30], final: finalRadii = [24, 40] } = radii; // AIGEN
    const slots = {};
    for (const [key, cfg] of Object.entries(AREA_AMBIENCE)) {
        const sound = new THREE.Audio(audio.listener);
        sound.setLoop(true);
        sound.setVolume(0);
        if (cfg.below) sound.setFilters(lowFilters(audio.listener.context, cfg.below)); // AIGEN
        slots[key] = { cfg, sound, level: 0, ready: false };
        audio.loadBuffer(ROOT + cfg.file)
            .then((buffer) => {
                if (slots[key].stopped) return;
                if (cfg.parts) sound.setBuffer(makeLoopFromParts(audio.listener.context, buffer, cfg.parts)); // AIGEN
                else sound.setBuffer(cfg.seamless ? makeSeamlessLoop(audio.listener.context, buffer) : buffer); // AIMOD
                sound.setPlaybackRate(cfg.rate ?? 1); // AIGEN
                slots[key].ready = true;
            })
            .catch((err) => console.warn(`[AreaAmbience] Could not load ${ROOT + cfg.file}`, err));
    }

    let last = performance.now();

    function targets(pos) {
        const t = { forest: 0, town: 0, geron: 0, lower: 0, camp: 0, arena: 0, arenaHum: 0 }; // AIMOD
        if (depthY(pos) < UNDERGROUND_Y) { // AIMOD: use MAP.depthY for underground ambience threshold
            t.arena = t.arenaHum = arenaWeight(pos, finalPos, ...finalRadii); // AIGEN
            t.lower = 1 - t.arena; // AIMOD
            return t;
        }
        const g = arenaWeight(pos, geronPos, ...geronRadii); // AIMOD: + geronRadii
        t.geron = g;
        const surface = 1 - g;
        if (pos.x < forestTownX) { // AIMOD: use MAP.forestTownX split line
            t.camp = arenaWeight(pos, campPos, 10, 24) * surface; // AIGEN
            t.forest = surface - t.camp * 0.5; // AIMOD: the forest stays under the camp's own sound
        }
        else t.town = surface;
        return t;
    }

    return {
        update(playerPos, dt) {
            const now = performance.now();
            const step = (dt ?? (now - last) / 1000) * (isOnlyVoiceLines() ? HUSH_SPEED : FADE_SPEED); // AIMOD: a cutscene silences it at once
            last = now;
            if (!playerPos) return;
            const running = audio.listener.context.state === "running" && !audio.muted && !isSceneMuted(); // AIGEN: silent while the title screen is open
            const want = targets(playerPos);
            const channel = audio.getChannelVolume?.("sfx") ?? 1;
            for (const [key, slot] of Object.entries(slots)) {
                if (!slot.ready) continue;
                const goal = running ? want[key] : 0;
                slot.level += THREE.MathUtils.clamp(goal - slot.level, -step, step);
                if (slot.level > 0.001 && !slot.sound.isPlaying && running) slot.sound.play();
                if (slot.level <= 0.001 && slot.sound.isPlaying) slot.sound.pause();
                slot.sound.setVolume(slot.level * slot.cfg.volume * MASTER * channel);
            }
        },
        stop() {
            for (const slot of Object.values(slots)) {
                slot.stopped = true;
                try { if (slot.sound.isPlaying) slot.sound.stop(); } catch { }
                try { slot.sound.disconnect(); } catch { }
            }
        },
    };
}
