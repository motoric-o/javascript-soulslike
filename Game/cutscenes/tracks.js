/** AIGEN
 * prompt: read the timed values in data/cutscenes, for every effect of a cutscene; times are Blender frames
 */

/** A [[frame, value], ...] track, straight lines between its points. */
export function valueAt(track, frame) {
    const { from, to, share } = between(track, frame);
    return from[1] + (to[1] - from[1]) * share;
}

/** A place in the world: [[frame, x, y, z], ...], or [actor, bone] to stay on a character. */
export function placeAt(place, frame, actors, out) {
    if (typeof place[0] === "string") return actors[place[0]].boneAt(place[1], out);
    const { from, to, share } = between(place, frame);
    return out.set(from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share, from[3] + (to[3] - from[3]) * share);
}

function between(track, frame) {
    const next = track.findIndex(([at]) => at >= frame);
    if (next === 0) return { from: track[0], to: track[0], share: 0 };
    if (next === -1) return { from: track.at(-1), to: track.at(-1), share: 0 };
    const from = track[next - 1];
    const to = track[next];
    return { from, to, share: (frame - from[0]) / (to[0] - from[0]) };
}
