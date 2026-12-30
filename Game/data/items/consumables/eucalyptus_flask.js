/** AIGEN */
import ConsumableItem from "../../../items/ConsumableItem.js";

export default () => new ConsumableItem({
    id: "eucalyptus_flask",
    name: "Eucalyptus Flask",
    shortLabel: "EF", // AIGEN: prompt: a short name in the HUD like the other items
    description: "A soothing draught of distilled eucalyptus that restores vitality. Replenishes at Memory Echoes.", // AIMOD: was "bonfires"; the resting points are called Memory Echoes
    qty: 3,
    maxCharges: 5,
    refillAtBonfire: true,
    healPercent: 0.45, // AIMOD: a share of max HP instead of a fixed 45, so the flask keeps up with Vigor (the same 45 HP at the starting 100)
    staminaRestore: 0,
    // AIGEN: HP flows in between these clip times (s), while the bottle is at the mouth (Heal is 1.8 s)
    healStart: 0.65,
    healEnd: 1.35,
    // AIMOD: use the new flask model, held in the left hand while drinking
    modelUrl: "/models/Items/Healing/Eucalyptus Flask.glb",
    attachConfig: {
        bone: "LeftHand",
        // Player.updateFlaskPose() places and turns it each frame; a little oversized so the fist doesn't hide it
        scale: 1.2,
    },
});
