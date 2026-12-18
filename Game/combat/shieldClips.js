/** AIGEN
 * prompt: share the masked shield-arm clips between the player and shield-carrying enemies
 * Creates the clips a one-handed shield guard needs on a model:
 * - Jog_NoLeftArm / Walk_NoLeftArm / Idle_NoLeftArm: locomotion that leaves the left arm free
 * - Block_Upper: the left arm of ShieldBlock, played as an overlay while moving
 * Standing still uses the whole ShieldBlock clip instead; two clips driving the same arm would average into a half-raised shield.
 */
import { R15_MASKS } from "../../Engine/Util/AnimationBuilder.js";

export function registerShieldClips(m) {
    if (!m || !m.root) return;

    // Masked locomotion excluding only LeftArm for 1H shield blocking (keeps torso, head, right arm animated)
    for (const [source, masked] of [["Jog", "Jog_NoLeftArm"], ["Walk", "Walk_NoLeftArm"], ["Idle", "Idle_NoLeftArm"]]) {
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
}
