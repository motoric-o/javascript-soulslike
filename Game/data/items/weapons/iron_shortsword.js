/** AIGEN */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "iron_shortsword",
    name: "Iron Shortsword",
    category: "weapon",
    shortLabel: "SHS",
    weight: 3.5,
    description: "A reliable, well-balanced straight sword forged for nimble strikes.",
    slot: "rightHand",
    baseAttack: 42,
    baseDefense: 8,
    damageReduction: 0.5,
    basePoiseDamage: 18,
    criticalMultiplier: 2.6,
    stability: 18,
    maxLevel: 5,
    upgradeStep: 0.15,
    scaling: { strength: 1, dexterity: 2 }, // AIGEN: damage per Strength / Dexterity point above 10
    // AIMOD: use the new straight sword model; its guard sits at the model's origin and the grip runs through the fist
    modelUrl: "/models/Items/Straightsword/Sword543.glb",
    attachConfig: {
        bone: "RightHand",
        position: [-0.01, 0.18, -0.15],
        rotation: [-Math.PI / 2, Math.PI / 2, 0],
        scale: 0.8,
        stretch: { from: 0.11, by: 1.4 }, // lengthens the blade only; 0.11 is the top of the guard
    },
    hitbox: {
        bone: "RightHand",
        bladeBase: [0, 0.18, -0.15], // AIMOD: moved with the blade into the fist
        bladeTip: [0, 0.18, -1.23], // AIMOD: reaches as far as the longer blade
        radius: 0.11,
    },
    combo: [
        {
            clip: "SwordSeq1",
            stateDuration: 1.97,
            lungeStart: 0.16,
            lungeDuration: 0.28,
            lungeSpeed: 8.6,
            activeStart: 0.20, // AIMOD: damage only while the blade visibly swings
            activeEnd: 0.36,
            bufferWindowStart: 0.36,
            comboWindowStart: 0.62,
            comboWindowEnd: 1.55,
            moveCancelStart: 0.98,
            cancelWindowStart: 0.68,
            staminaCost: 14,
            damageMultiplier: 1.0,
            poiseDamageMultiplier: 1.0,
            fadeIn: 0.08,
        },
        {
            clip: "SwordSeq2",
            stateDuration: 1.97,
            lungeStart: 0.16,
            lungeDuration: 0.28,
            lungeSpeed: 8.4,
            activeStart: 0.20, // AIMOD: damage only while the blade visibly swings
            activeEnd: 0.40,
            bufferWindowStart: 0.36,
            comboWindowStart: 0.62,
            comboWindowEnd: 1.55,
            moveCancelStart: 0.98,
            cancelWindowStart: 0.68,
            staminaCost: 14,
            damageMultiplier: 1.1,
            poiseDamageMultiplier: 1.1,
            fadeIn: 0.08,
        },
    ],
    heavyAttack: {
        clip: "SwordHeavy",
        stateDuration: 1.83,
        lungeStart: 0.48,
        lungeDuration: 0.26,
        lungeSpeed: 10.2,
        activeStart: 0.55, // AIMOD: damage only while the blade visibly swings
        activeEnd: 0.76,
        bufferWindowStart: 0.95,
        comboWindowStart: 1.30,
        comboWindowEnd: 2.05,
        moveCancelStart: 1.38,
        cancelWindowStart: 1.24,
        staminaCost: 26,
        damageMultiplier: 1.55,
        poiseDamageMultiplier: 1.8,
        fadeIn: 0.12,
    },
});
