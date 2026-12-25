/** AIGEN */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "wooden_buckler",
    name: "Wooden Buckler",
    category: "shield",
    shortLabel: "BCK",
    weight: 2.0,
    description: "A small, light round shield designed for agile deflections and wide parry windows.",
    slot: "leftHand",
    baseAttack: 8,
    baseDefense: 28,
    damageReduction: 1.0,
    stability: 28,
    maxLevel: 5,
    upgradeStep: 0.1,
    visual: { shape: "buckler" },
    parry: {
        activeStart: 0.133,
        activeEnd: 0.266, // AIMOD: 0.467, then 0.355, 0.3 and now 0.266, so the window lasts 0.13 s; it ends just as the shield starts to swing out
        bufferWindowStart: 0.50,
        moveCancelStart: 0.64,
        stateDuration: 0.95,
        staminaCost: 12,
    },
});
