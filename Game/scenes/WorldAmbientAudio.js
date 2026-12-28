/** AIGEN
 * prompt: Place distance-attenuated positional ambient sounds for world torches/braziers/sconces and the C05 courtyard fountain
 * - Uses Engine AudioManager + AudioObject (THREE.PositionalAudio) without modifying Engine/
 * - Pools 2 positional torch sources that follow the nearest flames within range, plus 1 positional fountain source
 * - Relies on WebAudio 3D PositionalAudio rolloff inside range and smoothly fades only near maxDistance to avoid double-attenuation
 */
import * as THREE from "three";
import AudioObject from "../../Engine/GameObjects/Audio/AudioObject.js";
import { game } from "../scripts/Game.js";
import { isSceneMuted } from "../audio/SoundFX.js"; // AIGEN
import { sendToAreaReverb } from "../audio/AreaReverb.js"; // AIGEN
import { makeSeamlessLoop } from "../audio/seamlessLoop.js"; // AIGEN: the files fade out at the end

export const WORLD_AMBIENT_SOUNDS = Object.freeze({
    torch: "/sounds/World/Torch/torch_loop_01.ogg",
    fountain: "/sounds/World/Fountain/fountain_loop_01.ogg",
});

const TORCH_POOL_SIZE = 2;
const TORCH_REF_DIST = 3.5;
const TORCH_FADE_START = 12.0;
const TORCH_MAX_DIST = 20.0;
const TORCH_MAX_HEIGHT = 8.0;
const TORCH_BASE_VOLUME = 0.11; // AIMOD: was 1.0, which buried the combat sounds; now close to the area ambience

const FOUNTAIN_REF_DIST = 4.5;
const FOUNTAIN_FADE_START = 18.0;
const FOUNTAIN_MAX_DIST = 28.0;
const FOUNTAIN_MAX_HEIGHT = 12.0;
const FOUNTAIN_BASE_VOLUME = 0.03; // AIMOD: was 0.9, for the same reason; still too loud at 0.08

function outerFade(dist, fadeStart, maxDist) {
    if (dist <= fadeStart) return 1;
    if (dist >= maxDist) return 0;
    const t = (maxDist - dist) / Math.max(maxDist - fadeStart, 0.001);
    return t * t * (3 - 2 * t);
}

/**
 * @param {GameScene} scene
 * @param {{ torchPositions?: THREE.Vector3[], fountainPosition?: THREE.Vector3 | null }} options
 * @returns {(playerPos: THREE.Vector3) => void} Per-frame updater
 */
export function createWorldAmbientAudio(scene, { torchPositions = [], fountainPosition = null } = {}) {
    const audioManager = game?.Audio;
    if (!audioManager?.listener) {
        return () => {};
    }

    const torches = torchPositions.map((p) => p.clone());
    const fountainPos = fountainPosition ? fountainPosition.clone() : null;

    const torchSlots = [];
    if (torches.length > 0) {
        for (let i = 0; i < TORCH_POOL_SIZE; i++) {
            const obj = new AudioObject(`world_torch_loop_${i}`, audioManager.listener, {
                positional: true,
                channel: "sfx",
                volume: 0,
                loop: true,
                playbackRate: i === 0 ? 1.0 : 0.94,
                refDistance: TORCH_REF_DIST,
                maxDistance: TORCH_MAX_DIST,
                rolloffFactor: 1.0,
            });
            scene.root.add(obj.root);
            sendToAreaReverb(obj.root); // AIGEN: the torches in the Lower Kingdom echo too
            audioManager.addAudio(obj);
            torchSlots.push({ obj, ready: false });
        }

        audioManager.loadBuffer(WORLD_AMBIENT_SOUNDS.torch)
            .then((buffer) => {
                const seamless = makeSeamlessLoop(audioManager.listener.context, buffer); // AIGEN
                for (const slot of torchSlots) {
                    if (slot.obj.destroyed) continue;
                    slot.obj.setBuffer(seamless); // AIMOD
                    slot.ready = true;
                }
            })
            .catch((err) => {
                console.warn("[WorldAmbientAudio] Failed to load torch sound:", err);
            });
    }

    let fountainSlot = null;
    if (fountainPos) {
        const obj = new AudioObject("world_fountain_loop", audioManager.listener, {
            positional: true,
            channel: "sfx",
            volume: 0,
            loop: true,
            refDistance: FOUNTAIN_REF_DIST,
            maxDistance: FOUNTAIN_MAX_DIST,
            rolloffFactor: 0.9,
        });
        obj.root.position.copy(fountainPos);
        scene.root.add(obj.root);
        audioManager.addAudio(obj);
        fountainSlot = { obj, ready: false };

        audioManager.loadBuffer(WORLD_AMBIENT_SOUNDS.fountain)
            .then((buffer) => {
                if (fountainSlot.obj.destroyed) return;
                fountainSlot.obj.setBuffer(makeSeamlessLoop(audioManager.listener.context, buffer)); // AIMOD
                fountainSlot.ready = true;
            })
            .catch((err) => {
                console.warn("[WorldAmbientAudio] Failed to load fountain sound:", err);
            });
    }

    const maxTorchDistSq = TORCH_MAX_DIST * TORCH_MAX_DIST;
    const nearest = [];

    return (playerPos) => {
        if (!playerPos) return;
        /** AIGEN
         * prompt: mute the scene's audio while the main menu is up
         */
        if (isSceneMuted()) {
            for (const slot of [...torchSlots, fountainSlot]) {
                if (!slot || slot.obj.destroyed) continue;
                if (slot.obj.volume > 0) slot.obj.setVolume(0);
                if (slot.obj.isPlaying()) slot.obj.pause();
                else audioManager.pendingPlay.delete(slot.obj);
            }
            return;
        }

        // 1. Update pooled positional torch loops (nearest 2 active flames within range)
        if (torchSlots.length > 0 && torchSlots[0].ready) {
            nearest.length = 0;
            for (let i = 0; i < torches.length; i++) {
                const pos = torches[i];
                if (Math.abs(pos.y - playerPos.y) > TORCH_MAX_HEIGHT) continue;
                const dSq = pos.distanceToSquared(playerPos);
                if (dSq >= maxTorchDistSq) continue;
                nearest.push({ pos, dSq });
            }
            if (nearest.length > 1) {
                nearest.sort((a, b) => a.dSq - b.dSq);
            }

            for (let i = 0; i < torchSlots.length; i++) {
                const { obj } = torchSlots[i];
                if (obj.destroyed) continue;
                const pick = nearest[i];
                if (!pick) {
                    if (obj.volume > 0) obj.setVolume(0);
                    if (obj.isPlaying()) obj.pause();
                    else audioManager.pendingPlay.delete(obj);
                    continue;
                }

                const dist = Math.sqrt(pick.dSq);
                const targetVol = TORCH_BASE_VOLUME * outerFade(dist, TORCH_FADE_START, TORCH_MAX_DIST);
                obj.root.position.copy(pick.pos);
                if (Math.abs(targetVol - obj.volume) > 0.005) {
                    obj.setVolume(targetVol);
                }
                if (!obj.isPlaying()) {
                    obj.play(false);
                }
            }
        }

        // 2. Update positional fountain loop at WATER_C05_FOUNTAIN
        if (fountainSlot && fountainSlot.ready && !fountainSlot.obj.destroyed) {
            const { obj } = fountainSlot;
            const dy = Math.abs(fountainPos.y - playerPos.y);
            const dist = fountainPos.distanceTo(playerPos);
            if (dy > FOUNTAIN_MAX_HEIGHT || dist >= FOUNTAIN_MAX_DIST) {
                if (obj.volume > 0) obj.setVolume(0);
                if (obj.isPlaying()) obj.pause();
                else audioManager.pendingPlay.delete(obj);
            } else {
                const targetVol = FOUNTAIN_BASE_VOLUME * outerFade(dist, FOUNTAIN_FADE_START, FOUNTAIN_MAX_DIST);
                if (Math.abs(targetVol - obj.volume) > 0.005) {
                    obj.setVolume(targetVol);
                }
                if (!obj.isPlaying()) {
                    obj.play(false);
                }
            }
        }
    };
}
