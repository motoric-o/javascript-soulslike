/** AIGEN */
import ConsumableItem from "../../../items/ConsumableItem.js";

export default () => new ConsumableItem({
    id: "eucalyptus_flask",
    name: "Eucalyptus Flask",
    description: "A soothing draught of distilled eucalyptus that restores vitality. Replenishes at bonfires.",
    qty: 3,
    maxCharges: 5,
    refillAtBonfire: true,
    healAmount: 65,
    staminaRestore: 0,
    useDuration: 0.9,
    // AIMOD: use the new flask model, held in the left hand while drinking
    modelUrl: "/models/Items/Healing/Eucalyptus Flask.glb",
    attachConfig: {
        bone: "LeftHand",
        // Player.updateFlaskPose() places and turns it each frame; a little oversized so the fist doesn't hide it
        scale: 1.2,
    },
});
