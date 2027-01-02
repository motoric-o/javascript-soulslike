/** AIGEN
 * prompt 1: sounds for the places of the new map: crackling campfires, the river, the waterfalls and the deep river in the ravine
 * prompt 2: add subtle positional wind for the Kingdom Town Silent Stretch using the existing ashen_wind_01.ogg recording
 * - A place has one or many spots. Each kind plays once, at its spot nearest to the player, so a long river follows him along its bank
 * - The river uses the recording of the fountain, slower. A campfire is the torch with crackles added, and the falls are made noise, so no new files are needed
 * - To add a kind: one entry in KINDS, and its spots in the call in WorldScene.js
 */
import * as THREE from "three";
import AudioObject from "../../Engine/GameObjects/Audio/AudioObject.js";
import { game } from "../scripts/Game.js";
import { isSceneMuted } from "./SoundFX.js";
import { makeSeamlessLoop } from "./seamlessLoop.js";
import { WORLD_AMBIENT_SOUNDS } from "../scenes/WorldAmbientAudio.js";

/** near: metres in which it is at full volume; far: where it ends. */
const KINDS = Object.freeze({
    campfire: Object.freeze({ load: loadCampfire, volume: 0.17, near: 3, far: 26 }),
    forge: Object.freeze({ load: loadCampfire, volume: 0.08, near: 2, far: 14, rate: 0.85 }),
    pot: Object.freeze({ load: loadPot, volume: 0.12, near: 1.5, far: 9 }),
    river: Object.freeze({ load: loadRiver, volume: 0.05, near: 5, far: 30, rate: 0.72 }),
    waterfall: Object.freeze({ load: loadFall, volume: 0.24, near: 9, far: 85 }),
    ravine: Object.freeze({ load: loadFall, volume: 0.13, near: 45, far: 110, rate: 0.62 }),
    wind: Object.freeze({ load: loadWind, volume: 0.14, near: 6, far: 28, rate: 0.92 }),
});
const GLIDE = 3; // how fast a sound follows the player to the next spot

const contextOf = () => game.Audio.listener.context;

async function loadRiver() {
    return makeSeamlessLoop(contextOf(), await game.Audio.loadBuffer(WORLD_AMBIENT_SOUNDS.fountain));
}

async function loadWind() {
    return makeSeamlessLoop(contextOf(), await game.Audio.loadBuffer("/sounds/Ambience/Ashen Ending/ashen_wind_01.ogg"));
}

async function loadCampfire() {
    const loop = makeSeamlessLoop(contextOf(), await game.Audio.loadBuffer(WORLD_AMBIENT_SOUNDS.torch));
    const { sampleRate, length, numberOfChannels } = loop;
    const mixed = contextOf().createBuffer(numberOfChannels, length, sampleRate);
    const channels = Array.from({ length: numberOfChannels }, (_, c) => mixed.getChannelData(c));
    channels.forEach((channel, c) => channel.set(loop.getChannelData(c).map((value) => value * 0.7)));
    // wood that cracks: short bursts of noise, many quiet ones and a few loud ones
    for (let at = 0; at < length; at += Math.floor(sampleRate * (0.03 + Math.random() ** 3 * 0.9))) {
        const loud = 0.05 + 0.4 * Math.random() ** 5;
        const lasts = sampleRate * (0.002 + 0.01 * Math.random());
        let last = 0;
        for (let i = 0; i < lasts * 5; i++) {
            const noise = Math.random() * 2 - 1;
            const bright = noise - last * 0.6;
            last = noise;
            const crack = bright * loud * Math.exp(-i / lasts);
            for (const channel of channels) channel[(at + i) % length] += crack;
        }
    }
    return mixed;
}

/** AIGEN
 * prompt: a pot that quietly bubbles over the fire
 * Every bubble is a short tone that climbs while it dies away.
 */
async function loadPot() {
    const context = contextOf();
    const { sampleRate } = context;
    const buffer = context.createBuffer(1, sampleRate * 9, sampleRate);
    const samples = buffer.getChannelData(0);
    for (let at = 0; at < samples.length; at += Math.floor(sampleRate * (0.02 + 0.13 * Math.random()))) {
        const lasts = sampleRate * (0.012 + 0.03 * Math.random());
        const from = 220 + 380 * Math.random();
        const loud = 0.06 + 0.22 * Math.random() ** 2;
        let turn = 0;
        for (let i = 0; i < lasts * 5; i++) {
            turn += (from * (1 + 0.35 * i / lasts) / sampleRate) * Math.PI * 2;
            samples[(at + i) % samples.length] += Math.sin(turn) * loud * Math.exp(-i / lasts) * Math.min(1, i / (sampleRate * 0.002));
        }
    }
    return buffer;
}

/** Falling water is noise with little treble. Two layers that swell on their own keep it from sounding like a radio. */
async function loadFall() {
    const context = contextOf();
    const { sampleRate } = context;
    const buffer = context.createBuffer(1, sampleRate * 14, sampleRate);
    const samples = buffer.getChannelData(0);
    let deep = 0;
    let middle = 0;
    let sum = 0;
    for (let i = 0; i < samples.length; i++) {
        const noise = Math.random() * 2 - 1;
        const time = i / sampleRate;
        deep += (noise - deep) * 0.018;
        middle += (noise - middle) * 0.16;
        samples[i] = deep * 5 * (1 + 0.2 * Math.sin(time * 1.3) + 0.12 * Math.sin(time * 3.1)) + middle * 0.9 * (1 + 0.15 * Math.sin(time * 2.2 + 1));
        sum += samples[i] * samples[i];
    }
    const level = 0.15 / Math.sqrt(sum / samples.length);
    for (let i = 0; i < samples.length; i++) samples[i] *= level;
    return makeSeamlessLoop(context, buffer);
}

/** Points along a water's surface, one for every few metres. */
export function spotsAlong(meshes, every = 6) {
    const cells = new Map();
    const at = new THREE.Vector3();
    for (const mesh of meshes) {
        const { position } = mesh.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
            at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
            const key = `${Math.round(at.x / every)},${Math.round(at.z / every)}`;
            if (!cells.has(key)) cells.set(key, at.clone());
        }
    }
    return [...cells.values()];
}

/**
 * @param {THREE.Object3D} parent
 * @param {{ [kind: string]: THREE.Vector3[] }} places the spots of every kind in KINDS
 */
export function createPlaceSounds(parent, places) {
    const audio = game?.Audio;
    if (!audio?.listener) return { update() { }, dispose() { } };
    const slots = Object.entries(places).filter(([, spots]) => spots.length > 0).map(([kind, spots]) => {
        const cfg = KINDS[kind];
        const sound = new AudioObject(`place_${kind}`, audio.listener, {
            positional: true, channel: "sfx", volume: 0, loop: true, playbackRate: cfg.rate ?? 1, refDistance: cfg.near, maxDistance: cfg.far, rolloffFactor: 1,
        });
        parent.add(sound.root);
        audio.addAudio(sound);
        const slot = { kind, cfg, spots, sound, ready: false };
        cfg.load().then((buffer) => {
            if (sound.destroyed) return;
            sound.setBuffer(buffer);
            slot.ready = true;
        }).catch((error) => console.warn(`[PlaceSounds] ${kind} has no sound`, error));
        return slot;
    });
    let last = performance.now();

    return {
        slots,
        update(playerPos) {
            const now = performance.now();
            const dt = Math.min((now - last) / 1000, 0.1);
            last = now;
            for (const { cfg, spots, sound, ready } of slots) {
                if (!ready || sound.destroyed) continue;
                let nearest = null;
                let away = cfg.far;
                for (const spot of spots) {
                    const distance = spot.distanceTo(playerPos);
                    if (distance < away) [nearest, away] = [spot, distance];
                }
                if (!nearest || isSceneMuted()) {
                    if (sound.volume > 0) sound.setVolume(0);
                    if (sound.isPlaying()) sound.pause();
                    else audio.pendingPlay.delete(sound);
                    continue;
                }
                if (sound.isPlaying()) sound.root.position.lerp(nearest, 1 - Math.exp(-dt * GLIDE));
                else sound.root.position.copy(nearest);
                const volume = cfg.volume * (1 - THREE.MathUtils.smoothstep(away, cfg.far * 0.6, cfg.far));
                if (Math.abs(volume - sound.volume) > 0.003) sound.setVolume(volume);
                if (!sound.isPlaying()) sound.play(false);
            }
        },
        dispose() {
            for (const { sound } of slots) sound.destroy();
        },
    };
}
