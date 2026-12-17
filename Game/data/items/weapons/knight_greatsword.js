/** AIGEN */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "knight_greatsword",
    name: "Knight Greatsword",
    category: "weapon",
    shortLabel: "GTS",
    weight: 8.5,
    description: "A heavy, two-handed blade favored by vanguard knights for sweeping blows.",
    slot: "rightHand",
    baseAttack: 74,
    baseDefense: 18,
    damageReduction: 0.5,
    basePoiseDamage: 38,
    criticalMultiplier: 2.4,
    stability: 32,
    maxLevel: 5,
    upgradeStep: 0.18,
    scaling: { strength: 2.5, dexterity: 0.5 }, // AIGEN: damage per Strength / Dexterity point above 10
    // AIMOD: use the new greatsword model, about 15.6 m long as authored, drawn oversized so it reads as a greatsword
    modelUrl: "/models/Items/Greatsword/Greatsword.glb",
    attachConfig: {
        bone: "RightHand",
        position: [-0.01, 0.18, 0.064], // guard just beyond the fist
        rotation: [-Math.PI / 2, 0, 0],
        scale: 0.135, // about 2.1 m, taller than Orin
    },
    hitbox: {
        bone: "RightHand",
        bladeBase: [0, 0.18, -0.13], // AIMOD: moved with the blade into the fist
        bladeTip: [0, 0.18, -1.82], // AIMOD: reaches as far as the bigger blade
        radius: 0.16,
    },
    combo: [
        {
            clip: "SwordSeq1",
            stateDuration: 1.25,
            lungeStart: 0.32,
            lungeDuration: 0.30,
            lungeSpeed: 8.0,
            activeStart: 0.38, // AIMOD: damage only while the blade visibly swings
            activeEnd: 0.54,
            windup: { clipTime: 0.20, duration: 0.38 }, // AIGEN: slower wind-up
            bufferWindowStart: 0.82,
            comboWindowStart: 1.15,
            comboWindowEnd: 1.95,
            moveCancelStart: 1.15,
            cancelWindowStart: 1.05,
            staminaCost: 22,
            damageMultiplier: 1.0,
            poiseDamageMultiplier: 1.0,
            fadeIn: 0.15,
        },
        {
            clip: "SwordSeq2",
            stateDuration: 1.25,
            lungeStart: 0.24,
            lungeDuration: 0.28,
            lungeSpeed: 7.8,
            activeStart: 0.38, // AIMOD: damage only while the blade visibly swings
            activeEnd: 0.58,
            windup: { clipTime: 0.20, duration: 0.38 }, // AIGEN: slower wind-up
            bufferWindowStart: 0.82,
            comboWindowStart: 1.15,
            comboWindowEnd: 1.95,
            moveCancelStart: 1.15,
            cancelWindowStart: 1.05,
            staminaCost: 22,
            damageMultiplier: 1.1,
            poiseDamageMultiplier: 1.15,
            fadeIn: 0.15,
        },
    ],
    heavyAttack: {
        clip: "SwordHeavy",
        stateDuration: 1.45,
        lungeStart: 0.50,
        lungeDuration: 0.32,
        lungeSpeed: 9.2,
        activeStart: 0.56, // AIMOD: damage only while the blade visibly swings
        activeEnd: 0.79,
        bufferWindowStart: 1.08,
        comboWindowStart: 1.35,
        comboWindowEnd: 2.15,
        moveCancelStart: 1.35,
        cancelWindowStart: 1.22,
        staminaCost: 34,
        damageMultiplier: 1.65,
        poiseDamageMultiplier: 1.9,
        fadeIn: 0.16,
    },
});
