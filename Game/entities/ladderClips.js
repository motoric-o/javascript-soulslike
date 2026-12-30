import { R15_MASKS } from "../../Engine/Util/AnimationBuilder.js";

/** AIGEN
 * prompt 1: the ladder clips that start on one foot need a mirrored copy, or half of the rungs have no way to get off or attack
 * prompt 2: drink from the flask on a ladder: the left arm and the head play the drink, the right hand stays on its rung
 * Adds "<clip>_L" for each of them. Call it for any model with Orin's skeleton; clips the model doesn't have are skipped.
 */
const MIRRORED = ["LadderDismountBottom", "LadderDismountTop", "LadderKickBelow", "LadderPunchAbove", "LadderFall"];
// The rest are accessories and the face, which aren't symmetric and stay as they are
const BODY = /^(HumanoidRootPart|LowerTorso|UpperTorso|Head|(Left|Right)(UpperArm|LowerArm|Hand|UpperLeg|LowerLeg|Foot))\.(position|quaternion)$/;
const swapSides = (name) => name.replace(/^(Left|Right)/, (side) => (side === "Left" ? "Right" : "Left"));

function mirrorClip(source, name) {
    const clip = source.clone(); // copies the tracks too
    clip.name = name;
    for (const track of clip.tracks) {
        const [, , , , kind] = track.name.match(BODY) ?? [];
        if (!kind) continue;
        const { values } = track;
        if (kind === "quaternion") {
            for (let i = 0; i < values.length; i += 4) {
                values[i + 1] *= -1;
                values[i + 2] *= -1;
            }
        } else {
            for (let i = 0; i < values.length; i += 3) values[i] *= -1;
        }
        track.name = swapSides(track.name);
    }
    return clip;
}

export function registerLadderClips(model) {
    for (const name of MIRRORED) {
        const mirrored = `${name}_L`;
        if (!model?.hasAnimation(name) || model.hasAnimation(mirrored)) continue;
        model.addAnimation(mirrorClip(model.actions.get(name).getClip(), mirrored));
    }
    if (!model?.hasAnimation("Heal") || model.hasAnimation("LadderHeal")) return;
    const drinking = [...R15_MASKS.LEFT_ARM, ...R15_MASKS.HEAD];
    model.createMaskedAnimation("Heal", "LadderHeal", drinking, { exclude: false, includeDescendants: true });
    for (const name of ["LadderIdle_R", "LadderIdle_L"]) {
        if (model.hasAnimation(name)) model.createMaskedAnimation(name, `${name}_Drink`, drinking, { exclude: true, includeDescendants: true });
    }
}
