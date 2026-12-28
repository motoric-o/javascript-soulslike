/** AIGEN
 * prompt: quiet loops for things that had no sound: fog walls, Memory Echoes and the Spirit
 * - One placed loop per kind, at the nearest one in reach. It fades out before it moves to another one
 * - The files are short, so they are blended into a loop and played slower
 * - Silent while the scene is muted, and part of the Lower Kingdom's reverb like every other sound of the world
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { isSceneMuted } from "./SoundFX.js";
import { sendToAreaReverb } from "./AreaReverb.js";
import { makeSeamlessLoop } from "./seamlessLoop.js";

const ROOT = "/sounds/";
const FADE = 1.5; // seconds from silent to full

// range: metres at which it is silent; height is where on the thing it sits
export const HUMS = {
    fog: { file: "Ambience/Boss Arena - First Remnant/shadow_intro_void_wind_01.ogg", volume: 0.07, rate: 0.6, blend: 0.6, range: 14, height: 1.5 },
    echo: { file: "Ambience/Boss Arena - First Remnant/echo_hum_shrine_02.ogg", volume: 0.035, rate: 0.8, blend: 1.5, range: 10, height: 1 },
    spirit: { file: "Ambience/Boss Arena - First Remnant/echo_hum_shrine_01.ogg", volume: 0.025, rate: 1.25, blend: 1.5, range: 7, height: 1.4 },
};
const REF_DISTANCE = 2.5;

const loops = new Map(); // kind -> { sound, target, level }
const buffers = new Map(); // kind -> AudioBuffer, or null while it loads

function load(kind) {
    if (buffers.has(kind)) return;
    buffers.set(kind, null);
    game.Audio.loadBuffer(ROOT + HUMS[kind].file)
        .then((buffer) => buffers.set(kind, makeSeamlessLoop(game.Audio.listener.context, buffer, HUMS[kind].blend)))
        .catch((err) => console.warn(`[HumLoops] Could not load ${ROOT + HUMS[kind].file}`, err)); // stays null: no second try
}

function findNearest(things, playerPos, range) {
    let nearest = null;
    let best = range;
    for (const thing of things) {
        const distance = playerPos.distanceTo(thing.position);
        if (distance >= best) continue;
        best = distance;
        nearest = thing;
    }
    return nearest;
}

function stopLoop(kind) {
    const loop = loops.get(kind);
    if (!loop) return;
    loops.delete(kind);
    try { loop.sound.stop(); } catch { }
    loop.sound.removeFromParent();
    try { loop.sound.disconnect(); } catch { }
}

function startLoop(kind, target) {
    const scene = game.Scene?.currentScene?.root;
    const buffer = buffers.get(kind);
    if (!scene || !buffer) return;
    const sound = new THREE.PositionalAudio(game.Audio.listener);
    sound.setBuffer(buffer);
    sound.setLoop(true);
    sound.setPlaybackRate(HUMS[kind].rate);
    sound.setRefDistance(REF_DISTANCE);
    sound.gain.gain.value = 0; // AIGEN: prompt: a short leak when the credits begin; setVolume(0) takes about 30 ms to get there, so the start was heard at full volume
    scene.add(sound);
    sendToAreaReverb(sound);
    sound.play();
    loops.set(kind, { sound, target, level: 0 });
}

/**
 * Call each frame.
 * @param {Record<string, { position: THREE.Vector3 }[]>} things by kind; a fog wall's position is its point nearest to the player
 */
export function updateHums(things, playerPos, dt) {
    const audio = game?.Audio;
    if (!audio?.listener) return;
    const running = audio.listener.context.state === "running" && !audio.muted && !isSceneMuted();
    const channel = audio.getChannelVolume("sfx");
    for (const [kind, cfg] of Object.entries(HUMS)) {
        load(kind);
        const nearest = running ? findNearest(things[kind] ?? [], playerPos, cfg.range) : null;
        const loop = loops.get(kind);
        if (!loop) {
            if (nearest) startLoop(kind, nearest);
            continue;
        }
        const wanted = nearest === loop.target ? 1 : 0;
        loop.level += THREE.MathUtils.clamp(wanted - loop.level, -dt / FADE, dt / FADE);
        if (!running || (wanted === 0 && loop.level <= 0)) {
            stopLoop(kind);
            continue;
        }
        const { position } = loop.target;
        if (nearest === loop.target) loop.sound.position.set(position.x, position.y + cfg.height, position.z); // a fog wall that is gone reports a far away place
        const edge = THREE.MathUtils.clamp((cfg.range - playerPos.distanceTo(position)) / (cfg.range * 0.4), 0, 1);
        const reach = nearest === loop.target ? edge : loop.edge ?? 0;
        loop.edge = reach;
        loop.sound.setVolume(loop.level * reach * cfg.volume * channel);
    }
}

export function stopHums() {
    for (const kind of [...loops.keys()]) stopLoop(kind);
}
