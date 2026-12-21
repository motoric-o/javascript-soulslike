/** AIGEN
 * prompt: a parried enemy turned about 45° to the side; keep its stun clip's bend but take out the turn
 * The baked GuardBreak clip swings HumanoidRootPart about 30° and the torso up to about 48° around the
 * vertical axis for roughly 1.5 s, while EnemyAI keeps facingYaw still. That reads as the enemy turning
 * away from the player. For each listed bone, every key keeps its swing (bend, lean) relative to the first
 * key but loses its twist around the bone's own up axis (local Y, which points up on these R15 rigs).
 * - Builds a new clip for this model under the same name; the cached source clip is never edited, so the
 *   player and other models that share the asset keep their own copy.
 * - Runs once per model (marked in clip.userData).
 */
import * as THREE from "three";

const YAW_BONES = ["HumanoidRootPart", "LowerTorso", "UpperTorso"];
const UP = new THREE.Vector3(0, 1, 0);

// Swing part of q around `axis` (q = swing * twist)
function swingOf(q, axis, out) {
    const p = new THREE.Vector3(q.x, q.y, q.z);
    const d = p.dot(axis);
    const twist = new THREE.Quaternion(axis.x * d, axis.y * d, axis.z * d, q.w);
    if (twist.lengthSq() < 1e-10) return out.copy(q);
    twist.normalize();
    return out.copy(q).multiply(twist.invert());
}

export function removeClipYaw(model, clipName, bones = YAW_BONES) {
    const source = model?.actions?.get(clipName)?.getClip?.();
    if (!source || source.userData?.yawRemoved) return;

    const q0 = new THREE.Quaternion();
    const q = new THREE.Quaternion();
    const delta = new THREE.Quaternion();
    const swing = new THREE.Quaternion();
    let changed = false;
    const tracks = source.tracks.map((track) => {
        const bone = track.name.replace(/\.quaternion$/, "");
        if (!track.name.endsWith(".quaternion") || !bones.includes(bone)) return track;
        const values = Float32Array.from(track.values);
        q0.fromArray(values, 0);
        const q0Inverse = q0.clone().invert();
        for (let i = 0; i < values.length; i += 4) {
            q.fromArray(values, i);
            delta.copy(q0Inverse).multiply(q); // the key, relative to the first key, in the bone's own frame
            swingOf(delta, UP, swing);
            q.copy(q0).multiply(swing).normalize();
            q.toArray(values, i);
        }
        changed = true;
        return new THREE.QuaternionKeyframeTrack(track.name, Array.from(track.times), Array.from(values));
    });
    if (!changed) return;

    const clip = new THREE.AnimationClip(source.name, source.duration, tracks);
    clip.userData = { ...(source.userData ?? {}), yawRemoved: true };
    model.mixer?.uncacheClip?.(source);
    model.addAnimation(clip);
}
