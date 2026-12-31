/** AIGEN
 * prompt: every sound made in the Lower Kingdom has a reverb, except UI sounds
 * One live reverb that all world sounds share, next to their normal way to the listener:
 * - sendToAreaReverb() connects a sound to it once; how much is heard depends only on where the player is
 * - updateAreaReverb() raises it during the lift ride down, and lowers it again on the way up
 * - The echo is worked out behind each sound's volume and distance, so quiet and far sounds echo quietly
 * - It runs through the audio listener, so the volume settings and the loading screens apply to it too
 */
import { game } from "../scripts/Game.js";
import { MAP } from "../maps/index.js"; // AIGEN: map-aware underground depth
import { makeImpulse } from "./reverb.js";

export const AREA_REVERB = {
    seconds: 3, // until the echo is 60 dB quieter
    wet: 1.3, // loudness of the echo next to the sound itself
    preDelay: 0.03, // seconds before the echo starts
    darken: 3000, // Hz; stone halls swallow the high tones
};

// The undercroft's floor is at y -18 and the Lower Kingdom's at -50; between them is only the lift
const STARTS_AT_Y = -20;
const FULL_AT_Y = -45;
const SMOOTHING = 0.1; // seconds

let bus = null;
let muted = false;
let lastAmount = 0;

function getBus() {
    const listener = game?.Audio?.listener;
    if (!listener) return null;
    if (bus) return bus;
    const { context } = listener;
    const send = context.createGain(); // closed outside the area; an echo already in the hall still rings out
    send.gain.value = 0;
    const delay = context.createDelay(1);
    delay.delayTime.value = AREA_REVERB.preDelay;
    const hall = context.createConvolver();
    hall.buffer = makeImpulse(context, AREA_REVERB.seconds);
    const tone = context.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = AREA_REVERB.darken;
    const output = context.createGain();
    output.gain.value = muted ? 0 : AREA_REVERB.wet;
    send.connect(delay).connect(hall).connect(tone).connect(output).connect(listener.getInput());
    bus = { context, send, output };
    return bus;
}

/** @param {import("three").Audio} sound its `gain` comes after the panner, so a placed sound keeps its distance and side */
export function sendToAreaReverb(sound) {
    const target = getBus();
    if (target) sound.gain.connect(target.send);
}

/** @param {{ x?: number, y: number, z?: number } | null} playerPos null when the scene has no such area */
export function updateAreaReverb(playerPos) {
    const y = playerPos ? MAP.depthY(playerPos) : 0; // AIMOD: use MAP.depthY so v2 surface slopes never trigger Lower Kingdom reverb
    const depth = playerPos ? (STARTS_AT_Y - y) / (STARTS_AT_Y - FULL_AT_Y) : 0;
    const amount = Math.min(1, Math.max(0, depth));
    if (amount === lastAmount) return;
    const target = getBus();
    if (!target) return;
    lastAmount = amount;
    target.send.gain.setTargetAtTime(amount, target.context.currentTime, SMOOTHING);
}

/** The title screen and the credits mute the scene, and no echo of it may ring on there. */
export function setAreaReverbMuted(value) {
    muted = value;
    if (!bus) return;
    bus.output.gain.cancelScheduledValues(bus.context.currentTime);
    bus.output.gain.setValueAtTime(muted ? 0 : AREA_REVERB.wet, bus.context.currentTime);
}
