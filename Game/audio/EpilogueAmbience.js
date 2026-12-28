/** AIGEN
 * prompt: birds and wind when the true ending's scenery appears, not too loud, then much quieter as the music fades in
 * prompt 2: only the clean parts of the recording, like in the forest (FOREST_LOOP)
 * - The forest loop with its birds. The night forest in the world plays it without its birds (AreaAmbience.js)
 * - Follows the SFX volume. The fades run on the audio clock, so slow frames can't shift them
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { FOREST_LOOP } from "./AreaAmbience.js";
import { makeLoopFromParts } from "./seamlessLoop.js";

const ALONE = 0.42;
const UNDER_MUSIC = 0.1;

let sound = null;

/** While the screen is still black, so it starts on time. */
export async function loadEpilogueAmbience() {
    const { listener } = game.Audio;
    const buffer = await game.Audio.loadBuffer(`/sounds/${FOREST_LOOP.file}`);
    stopEpilogueAmbience();
    sound = new THREE.Audio(listener);
    sound.setBuffer(makeLoopFromParts(listener.context, buffer, FOREST_LOOP.parts));
    sound.setLoop(true);
    sound.gain.gain.value = 0;
}

export function startEpilogueAmbience(seconds = 2.5) {
    if (!sound || sound.isPlaying) return;
    sound.play();
    fadeTo(ALONE, seconds);
}

export function lowerEpilogueAmbience(seconds) {
    fadeTo(UNDER_MUSIC, seconds);
}

export function fadeOutEpilogueAmbience(seconds) {
    fadeTo(0, seconds);
}

export function stopEpilogueAmbience() {
    if (sound?.isPlaying) sound.stop();
    sound?.disconnect();
    sound = null;
}

function fadeTo(level, seconds) {
    if (!sound) return;
    const { gain } = sound.gain;
    const now = sound.context.currentTime;
    const from = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(from, now);
    gain.linearRampToValueAtTime(level * game.Audio.getChannelVolume("sfx"), now + seconds);
}
