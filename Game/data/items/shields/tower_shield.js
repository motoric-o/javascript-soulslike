/** AIMOD
 * prompt 1: add the tower shield, built for blocking with no parry or bash
 * prompt 2: seat the shield's handle in the fist
 */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "tower_shield",
    name: "Tower Shield",
    category: "shield",
    shortLabel: "TWR",
    weight: 9.0,
    description: "A wall of wood and iron. Hard to carry and impossible to deflect with, but very little gets past it.",
    slot: "leftHand",
    baseAttack: 14,
    baseDefense: 80,
    damageReduction: 0.9, // AIMOD: the tower shield blocks 90% of damage, not all of it
    stability: 75,
    maxLevel: 5,
    upgradeStep: 0.12,
    modelUrl: "/models/Items/Shield/Tower Shield.glb",
    attachConfig: {
        bone: "LeftHand",
        position: [0.15, 0.085, 0.015], // the handle bar sits in the fist, the planks just outside it
        rotation: [-Math.PI / 2, Math.PI / 2, 0],
        scale: 0.27,
    },
    // AIGEN: flat on the back, face outward
    stowConfig: { bone: "UpperTorso", position: [0, 0.1, 0.45], rotation: [0, 0, 0] }, // AIMOD: over a stowed greatsword
});
