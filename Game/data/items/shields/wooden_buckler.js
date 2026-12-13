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
        activeEnd: 0.467,
        bufferWindowStart: 0.50,
        moveCancelStart: 0.64,
        stateDuration: 0.95,
        staminaCost: 12,
    },
});
