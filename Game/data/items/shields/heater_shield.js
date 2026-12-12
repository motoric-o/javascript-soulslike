/** AIGEN */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "heater_shield",
    name: "Heater Shield",
    description: "A sturdy iron-rimmed shield offering reliable protection against heavy strikes.",
    slot: "leftHand",
    baseAttack: 12,
    baseDefense: 52,
    stability: 45,
    maxLevel: 5,
    upgradeStep: 0.12,
    parry: {
        activeStart: 0.12,
        activeEnd: 0.24,
        stateDuration: 0.58,
        staminaCost: 15,
    },
});
