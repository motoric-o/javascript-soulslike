/** AIGEN
 * prompt: play a looping background ambience for each world area and crossfade between them as the player walks
 * - Forest Trail (area A1), Castle Town (area A2), Geron's arena (around BOSS_GERON) and the Lower Kingdom (below y -16)
 * - One non-positional THREE.Audio per area, all looping; every frame each one fades toward its weight
 * - Respects the master and SFX volume settings; silent until the browser has unlocked audio
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { isSceneMuted } from "./SoundFX.js"; // AIGEN

const ROOT = "/sounds/";
const FADE_SPEED = 0.6; // volume units per second
const MASTER = 0.55;

export const AREA_AMBIENCE = {
    forest: { file: "Ambience/Forest Trail/amb_forest_trail_loop_01.ogg", volume: 0.8 },
    town: { file: "Ambience/Castle Town/amb_castle_town_loop_01.ogg", volume: 0.8 },
    geron: { file: "Ambience/Boss Arena - Geron/amb_geron_arena_loop_01.ogg", volume: 0.3 }, // AIMOD: was 0.9; the water in his arena was too loud, and this loop is louder than the fountain itself
    lower: { file: "Ambience/Lower Kingdom/amb_deep_crypt_drone_01.ogg", volume: 0.25 }, // AIGEN: this file is about 10 dB louder than the others
};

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
 * @param {{ geronPos?: THREE.Vector3 | null }} options
 * @returns {{ update: (playerPos: THREE.Vector3, dt?: number) => void, stop: () => void }}
 */
export function createAreaAmbience({ geronPos = null } = {}) {
    const audio = game?.Audio;
    if (!audio?.listener) return { update() { }, stop() { } };

    const slots = {};
    for (const [key, cfg] of Object.entries(AREA_AMBIENCE)) {
        const sound = new THREE.Audio(audio.listener);
        sound.setLoop(true);
        sound.setVolume(0);
        slots[key] = { cfg, sound, level: 0, ready: false };
        audio.loadBuffer(ROOT + cfg.file)
            .then((buffer) => {
                if (slots[key].stopped) return;
                sound.setBuffer(buffer);
                slots[key].ready = true;
            })
            .catch((err) => console.warn(`[AreaAmbience] Could not load ${ROOT + cfg.file}`, err));
    }

    let last = performance.now();

    function targets(pos) {
        const t = { forest: 0, town: 0, geron: 0, lower: 0 };
        if (pos.y < UNDERGROUND_Y) {
            t.lower = 1;
            return t;
        }
        const g = arenaWeight(pos, geronPos, 16, 30);
        t.geron = g;
        const surface = 1 - g;
        if (pos.x < FOREST_TOWN_X) t.forest = surface;
        else t.town = surface;
        return t;
    }

    return {
        update(playerPos, dt) {
            const now = performance.now();
            const step = (dt ?? (now - last) / 1000) * FADE_SPEED;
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
