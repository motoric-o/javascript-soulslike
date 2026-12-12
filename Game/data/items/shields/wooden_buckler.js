/** AIGEN */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "wooden_buckler",
    name: "Wooden Buckler",
    description: "A small, light round shield designed for agile deflections and parries.",
    slot: "leftHand",
    baseAttack: 8,
    baseDefense: 28,
    stability: 24,
    maxLevel: 5,
    upgradeStep: 0.1,
    parry: {
        activeStart: 0.08,
        activeEnd: 0.26,
        stateDuration: 0.52,
        staminaCost: 12,
    },
});
