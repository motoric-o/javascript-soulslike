/** AIGEN
 * prompt: build temporary GetUp_Back and GetUp_Front clips by playing the critical-victim fall backwards, until the real clips are baked into the models
 * - A clip with the exact name already in the model is left alone, so the real ones replace these by name
 * - CriticalVictim (on the back) becomes GetUp_Back, BackstabVictim (face down) becomes GetUp_Front
 * - Each is 3 s: lie still for the first 1.2 s, then rise with smoothstep over the remaining 1.8 s
 * - The source clip is sampled, never played with a negative timeScale, so the original stays untouched for the next critical hit
 */
import * as THREE from "three";

const LIE_TIME = 1.2; // seconds lying still at the start
const TOTAL = 3.0; // clip length
const FALL_END = 3.65; // in the victim clip: the body has reached the ground
const FALL_START = 3.05; // in the victim clip: the body starts to drop
const KEYS = 24; // keys across the rising part

const smoothstep = (x) => x * x * (3 - 2 * x);

function buildGetUp(model, sourceName, targetName) {
    if (model.hasAnimation(targetName)) return;
    const source = model.actions.get(sourceName)?.getClip?.();
    if (!source || source.duration < FALL_END) return;

    const times = [0];
    for (let i = 0; i <= KEYS; i++) times.push(LIE_TIME + ((TOTAL - LIE_TIME) * i) / KEYS);
    const sourceTime = (t) => (t <= LIE_TIME
        ? FALL_END
        : FALL_END - (FALL_END - FALL_START) * smoothstep((t - LIE_TIME) / (TOTAL - LIE_TIME)));

    const tracks = source.tracks.map((track) => {
        const interpolant = track.createInterpolant();
        const size = track.getValueSize();
        const values = [];
        for (const t of times) {
            const sample = interpolant.evaluate(sourceTime(t)); // a shared buffer, so copy it at once
            for (let k = 0; k < size; k++) values.push(sample[k]);
        }
        return new track.constructor(track.name, times.slice(), values);
    });
    model.addAnimation(new THREE.AnimationClip(targetName, TOTAL, tracks));
}

export function registerGetUpClips(model) {
    if (!model?.actions) return;
    buildGetUp(model, "CriticalVictim", "GetUp_Back");
    buildGetUp(model, "BackstabVictim", "GetUp_Front");
}
