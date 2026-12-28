/** AIGEN
 * prompt 1: read the timed values in data/cutscenes, for every effect of a cutscene; times are Blender frames
 * prompt 2: the orb jerked in his hands; carry it on the hands themselves, with only a slight float
 */
import * as THREE from "three";

const _hand = new THREE.Vector3();

/** A [[frame, value], ...] track, straight lines between its points. */
export function valueAt(track, frame) {
    const { from, to, share } = between(track, frame);
    return from[1] + (to[1] - from[1]) * share;
}

/**
 * A place in the world: [[frame, x, y, z], ...], or [actor, bone] to stay on a character,
 * or { carriedBy: actor, offset: [[frame, x, y, z], ...], float: metres, period: frames, leaves: [from, to], stays: [x, y, z] }:
 * between both hands, until it leaves them and stays where it is.
 */
export function placeAt(place, frame, actors, out) {
    if (place.carriedBy) return carried(place, frame, actors[place.carriedBy], out);
    if (typeof place[0] === "string") return actors[place[0]].boneAt(place[1], out);
    const { from, to, share } = between(place, frame);
    return out.set(from[1] + (to[1] - from[1]) * share, from[2] + (to[2] - from[2]) * share, from[3] + (to[3] - from[3]) * share);
}

function carried({ offset, float, period, leaves, stays }, frame, actor, out) {
    actor.boneAt("RightHand", out).add(actor.boneAt("LeftHand", _hand)).multiplyScalar(0.5);
    const { from, to, share } = between(offset, frame);
    const smooth = share * share * (3 - 2 * share);
    for (let i = 0; i < 3; i++) out.setComponent(i, out.getComponent(i) + from[i + 1] + (to[i + 1] - from[i + 1]) * smooth);
    out.lerp(_hand.fromArray(stays), THREE.MathUtils.smoothstep(frame, ...leaves));
    out.y += Math.sin((frame / period) * Math.PI * 2) * float;
    return out;
}

function between(track, frame) {
    const next = track.findIndex(([at]) => at >= frame);
    if (next === 0) return { from: track[0], to: track[0], share: 0 };
    if (next === -1) return { from: track.at(-1), to: track.at(-1), share: 0 };
    const from = track[next - 1];
    const to = track[next];
    return { from, to, share: (frame - from[0]) / (to[0] - from[0]) };
}
