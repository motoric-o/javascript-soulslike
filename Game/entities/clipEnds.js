/** AIGEN
 * prompt: no blend into the idle after a recovery: those clips already end on the idle pose, and blending over their last steps made some of them twitch
 * endsOnPose() tells whether a clip's last frame is the first frame of another clip, so that the cut between them can't be seen.
 */
const MAX_ANGLE = 3 * Math.PI / 180; // per bone
const MAX_SHIFT = 0.03; // metres

const known = new WeakMap(); // clip -> Map(next clip -> boolean)

function compare(clip, next) {
    const starts = new Map(next.tracks.map((track) => [track.name, track]));
    return clip.tracks.every((track) => {
        const start = starts.get(track.name);
        if (!start) return true;
        const size = track.getValueSize();
        const last = track.values.length - size;
        if (track.name.endsWith(".quaternion")) {
            let dot = 0;
            for (let i = 0; i < size; i++) dot += track.values[last + i] * start.values[i];
            return 2 * Math.acos(Math.min(1, Math.abs(dot))) <= MAX_ANGLE;
        }
        if (track.name.endsWith(".position")) {
            let sum = 0;
            for (let i = 0; i < size; i++) sum += (track.values[last + i] - start.values[i]) ** 2;
            return Math.sqrt(sum) <= MAX_SHIFT;
        }
        return true;
    });
}

/** @returns {boolean} whether `next` can follow the end of `clip` without a fade */
export function endsOnPose(clip, next) {
    let results = known.get(clip);
    if (!results) known.set(clip, results = new Map());
    if (!results.has(next)) results.set(next, compare(clip, next));
    return results.get(next);
}
