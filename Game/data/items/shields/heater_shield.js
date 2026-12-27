/** AIGEN */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "heater_shield",
    name: "Heater Shield",
    category: "shield",
    shortLabel: "HTR",
    weight: 4.5,
    description: "A sturdy iron-rimmed shield offering 100% physical protection against strikes, with a tighter parry window.",
    slot: "leftHand",
    baseAttack: 12,
    baseDefense: 52,
    damageReduction: 1.0,
    stability: 55,
    maxLevel: 5,
    upgradeStep: 0.12,
    visual: { shape: "kite" },
    parry: {
        activeStart: 0.133,
        activeEnd: 0.266, // AIMOD: 0.467, then 0.355, 0.3 and now 0.266, so the window lasts 0.13 s; it ends just as the shield starts to swing out
        bufferWindowStart: 0.55,
        moveCancelStart: 0.72,
        stateDuration: 1.15,
        staminaCost: 16,
    },
});
