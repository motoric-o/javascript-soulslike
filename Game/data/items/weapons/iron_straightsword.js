/** AIGEN */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "iron_straightsword",
    name: "Iron Straightsword",
    category: "weapon",
    shortLabel: "STS", // AIMOD: was SHS; the Shortsword was renamed to Straightsword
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
    // AIMOD: use the new upright Straightsword.glb model (grip centered at origin, thickened & widened in local X/Z)
    modelUrl: "/models/Items/Straightsword/Straightsword.glb",
    attachConfig: {
        bone: "RightHand",
        position: [-0.01, 0.18, 0.05], // shifted down toward pommel so grip sits inside the fist
        rotation: [-Math.PI / 2, 0, 0],
        scale: [0.95, 0.29, 0.46], // [thickness, length, width]
    },
    // AIGEN: sheathed at the left hip (UpperTorso/LowerTorso: +X right, +Y up, +Z back), blade angled back and down
    stowConfig: {
        bone: "LowerTorso",
        position: [-0.34, 0.24, -0.1],
        rotation: [2.5, 0, 0],
    },
    hitbox: {
        bone: "RightHand",
        bladeBase: [0, 0.18, -0.06], // AIMOD: aligned with Straightsword.glb guard (0.05 - 0.376 * 0.29)
        bladeTip: [0, 0.18, -1.13], // AIMOD: aligned with Straightsword.glb tip (0.05 - 4.074 * 0.29)
        radius: 0.11,
    },
    // AIMOD: dedicated 1H and 2H straight sword idle clips
    idleClip: "SwordIdle",
    twoHandIdleClip: "SwordIdle_2H",
    /** AIMOD
     * prompt: two-handed, both hands stay on the sword on walk, jog and sprint; one-handed the arms move freely
     */
    twoHandCarry: { walk: "bothArms", jog: "bothArms", sprint: "bothArms" },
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
    /** AIMOD
     * prompt: make the wind-up and thrust of the heavy attack faster, and move the hit and lunge timing to the new clip
     * The thrust lands about 0.3 s earlier. lungeSpeed went up as lungeDuration went down, so the step covers the same distance.
     */
    heavyAttack: {
        clip: "SwordHeavy",
        stateDuration: 1.50,
        lungeStart: 0.28,
        lungeDuration: 0.20,
        lungeSpeed: 12.5,
        activeStart: 0.31, // AIMOD: damage only while the blade visibly swings
        activeEnd: 0.52,
        bufferWindowStart: 0.62,
        comboWindowStart: 0.97,
        comboWindowEnd: 1.72,
        moveCancelStart: 1.05,
        cancelWindowStart: 0.91,
        staminaCost: 26,
        damageMultiplier: 1.55,
        poiseDamageMultiplier: 1.8,
        fadeIn: 0.12,
    },
    /** AIMOD
     * prompt: wire two-handed straight sword light combo (overhead right cleave -> upward return swing) and 2H heavy thrust
     */
    twoHandCombo: [
        {
            clip: "SwordSeq1_2H",
            stateDuration: 1.97,
            lungeStart: 0.16,
            lungeDuration: 0.28,
            lungeSpeed: 8.6,
            activeStart: 0.20,
            activeEnd: 0.38,
            bufferWindowStart: 0.36,
            comboWindowStart: 0.62,
            comboWindowEnd: 1.55,
            moveCancelStart: 0.98,
            cancelWindowStart: 0.68,
            staminaCost: 16,
            damageMultiplier: 1.15,
            poiseDamageMultiplier: 1.25,
            fadeIn: 0.08,
        },
        {
            clip: "SwordSeq2_2H",
            stateDuration: 1.97,
            lungeStart: 0.16,
            lungeDuration: 0.28,
            lungeSpeed: 8.4,
            activeStart: 0.20,
            activeEnd: 0.42,
            bufferWindowStart: 0.36,
            comboWindowStart: 0.62,
            comboWindowEnd: 1.55,
            moveCancelStart: 0.98,
            cancelWindowStart: 0.68,
            staminaCost: 16,
            damageMultiplier: 1.25,
            poiseDamageMultiplier: 1.35,
            fadeIn: 0.08,
        },
    ],
    /** AIMOD
     * prompt: make the wind-up and thrust of the heavy attack faster, and move the hit and lunge timing to the new clip
     * The thrust lands about 0.3 s earlier. lungeSpeed went up as lungeDuration went down, so the step covers the same distance.
     */
    twoHandHeavyAttack: {
        clip: "SwordHeavy_2H",
        stateDuration: 1.50,
        lungeStart: 0.28,
        lungeDuration: 0.20,
        lungeSpeed: 12.75,
        activeStart: 0.31,
        activeEnd: 0.52,
        bufferWindowStart: 0.62,
        comboWindowStart: 0.97,
        comboWindowEnd: 1.72,
        moveCancelStart: 1.05,
        cancelWindowStart: 0.91,
        staminaCost: 28,
        damageMultiplier: 1.75,
        poiseDamageMultiplier: 2.1,
        fadeIn: 0.12,
    },
});
