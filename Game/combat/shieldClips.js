/** AIGEN
 * prompt: share the masked shield-arm clips between the player and shield-carrying enemies
 * Creates the clips a one-handed shield guard needs on a model:
 * prompt 2: the shield was only half raised while sprinting, because Sprint had no such clip
 * - Sprint_NoLeftArm / Jog_NoLeftArm / Walk_NoLeftArm / Idle_NoLeftArm: locomotion that leaves the left arm free
 * - Block_Upper: the left arm of ShieldBlock, played as an overlay while moving
 * - Block_Sprint: the same arm, lifted, because the body leans forward in a sprint and takes the shield down to the waist
 * Standing still uses the whole ShieldBlock clip instead; two clips driving the same arm would average into a half-raised shield.
 */
import * as THREE from "three";
import { R15_MASKS } from "../../Engine/Util/AnimationBuilder.js";

const SPRINT_LIFT = THREE.MathUtils.degToRad(28); // shoulder turn, up is positive; brings the shield back to its height in a jog

/** AIGEN
 * prompt: the shield is held too low while sprinting
 */
function registerSprintGuard(m) {
    const guard = m.actions.get("Block_Upper")?.getClip();
    if (!guard || m.hasAnimation("Block_Sprint")) return;
    const clip = guard.clone(); // also copies the tracks, which Block_Upper keeps using
    clip.name = "Block_Sprint";
    const shoulder = clip.tracks.find((t) => /LeftUpperArm\.quaternion$/.test(t.name));
    if (!shoulder) return;
    const lift = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), SPRINT_LIFT); // around the torso's own side axis
    const q = new THREE.Quaternion();
    for (let i = 0; i < shoulder.values.length; i += 4) {
        q.fromArray(shoulder.values, i).premultiply(lift).toArray(shoulder.values, i);
    }
    m.addAnimation(clip);
}

export function registerShieldClips(m) {
    if (!m || !m.root) return;

    // Masked locomotion excluding only LeftArm for 1H shield blocking (keeps torso, head, right arm animated)
    for (const [source, masked] of [["Sprint", "Sprint_NoLeftArm"], ["Jog", "Jog_NoLeftArm"], ["Walk", "Walk_NoLeftArm"], ["Idle", "Idle_NoLeftArm"]]) {
        if (m.hasAnimation(source) && !m.hasAnimation(masked)) {
            m.createMaskedAnimation(source, masked, R15_MASKS.LEFT_ARM, {
                exclude: true,
                includeDescendants: true,
            });
        }
    }

    // If a baked ShieldBlock clip exists, mask it to LEFT_ARM so torso/right-arm/legs stay animated
    if (m.hasAnimation("ShieldBlock") && !m.hasAnimation("Block_Upper")) {
        m.createMaskedAnimation("ShieldBlock", "Block_Upper", R15_MASKS.LEFT_ARM, {
            exclude: false,
            includeDescendants: true,
        });
    }
    registerSprintGuard(m); // AIGEN
}
