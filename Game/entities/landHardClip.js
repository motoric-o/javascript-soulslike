/** AIGEN
 * prompt: after a hard landing he stays down longer, and the poses flow into each other
 * Rewrites LandHard once per model:
 * - Time is stretched inside the clip: the impact keeps its speed, the hold on the knee is longer, the rise and the settling are calmer.
 *   Stretching never moves a planted foot, knee or fist. frameTime() gives the moment of a source frame, so sounds and dust stay on their contacts.
 * - Limbs that touch nothing are smoothed: both arms once the fist has left the floor, the right leg during its step, everything while he settles.
 */
import { MathUtils } from "three";

const FPS = 30;
const LAST = 45; // the last frame of the clip, his idle pose
const HELD = 6; // frames that hold it, so the smoothing runs out softly
// [source frame, how many times longer the frames from here on take], blended in between
const STRETCH = [[1, 1], [5, 1], [7, 2.5], [15, 2.5], [17, 3.2], [19, 3.2], [21, 2.2], [25, 1.4], [33, 1.1], [36, 0.8], [40, 1.4], [51, 1.4]];

const stretchAt = (frame) => {
    const i = Math.max(0, STRETCH.findLastIndex(([f]) => f <= frame));
    const [from, a] = STRETCH[i];
    const [to, b] = STRETCH[Math.min(i + 1, STRETCH.length - 1)];
    return to > from ? MathUtils.lerp(a, b, Math.min(1, (frame - from) / (to - from))) : a;
};
const TIMES = [1 / FPS]; // one-shot clips start at frame 1
for (let f = 2; f <= LAST + HELD; f++) TIMES.push(TIMES.at(-1) + stretchAt(f - 0.5) / FPS);
const frameTime = (frame) => TIMES[frame - 1];

/** Seconds from the landing. */
export const HARD_LANDING = Object.freeze({
    clip: "LandHard",
    fade: 0.067, // 2-frame blend out of Fall
    knee: frameTime(3), // the right knee hits the floor
    fist: frameTime(4), // the fist slams it
    rise: frameTime(18), // both push off
    step: frameTime(33), // the right foot is back in the idle stance
    lock: frameTime(34), // he can move again
});

// How many frames of smoothing a bone gets at a source frame
function getSmoothing(bone, frame) {
    const settle = 2 * MathUtils.smoothstep(frame, 36, 40);
    if (/^(Left|Right)(UpperArm|LowerArm|Hand)$/.test(bone)) return Math.max(settle, 2.4 * MathUtils.smoothstep(frame, 17, 21));
    if (/^Right(UpperLeg|LowerLeg|Foot)$/.test(bone)) return Math.max(settle, 1.6 * MathUtils.smoothstep(frame, 21, 24) * (1 - MathUtils.smoothstep(frame, 30, 33)));
    return settle;
}

function retime(track) {
    const size = track.getValueSize();
    const isTurn = size === 4;
    const bone = track.name.split(".")[0];
    const sample = track.InterpolantFactoryMethodLinear?.(new Float32Array(size)) ?? track.createInterpolant(new Float32Array(size));
    const frames = TIMES.map((_, i) => Array.from(sample.evaluate(Math.min(i + 1, LAST) / FPS)));
    const values = new Float32Array(frames.length * size);
    frames.forEach((own, i) => {
        const sigma = getSmoothing(bone, i + 1);
        let sum = own;
        if (sigma > 0.05) {
            sum = new Array(size).fill(0);
            let total = 0;
            const reach = Math.ceil(sigma * 3);
            for (let k = -reach; k <= reach; k++) {
                const other = frames[MathUtils.clamp(i + k, 0, frames.length - 1)];
                const weight = Math.exp(-(k * k) / (2 * sigma * sigma));
                const sign = isTurn && other.reduce((dot, v, n) => dot + v * own[n], 0) < 0 ? -1 : 1; // q and -q are the same turn
                other.forEach((v, n) => (sum[n] += v * weight * sign));
                total += weight;
            }
            const length = isTurn ? Math.hypot(...sum) : total;
            sum = sum.map((v) => v / length);
        }
        values.set(sum, i * size);
    });
    track.times = Float32Array.from(TIMES);
    track.values = values;
}

export function registerLandHardClip(model) {
    const source = model?.actions.get(HARD_LANDING.clip)?.getClip();
    if (!source) return;
    const clip = source.clone(); // the source is shared with the asset cache
    clip.tracks.forEach(retime);
    clip.resetDuration();
    model.addAnimation(clip);
}
