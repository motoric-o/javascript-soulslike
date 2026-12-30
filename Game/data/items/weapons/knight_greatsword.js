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
    basePoiseDamage: 22, // AIMOD: was 38, which broke any posture too easily; close to the straight sword (18), its advantage is damage
    criticalMultiplier: 2.4,
    stability: 32,
    maxLevel: 5,
    upgradeStep: 0.18,
    scaling: { strength: 2.5, dexterity: 0.5 }, // AIGEN: damage per Strength / Dexterity point above 10
    // AIMOD: use the new greatsword model, about 15.6 m long as authored, drawn oversized so it reads as a greatsword
    // AIMOD: combo and heavy timings tightened (quicker wind-ups, shorter buffer and recovery windows) because the greatsword felt too slow
    modelUrl: "/models/Items/Greatsword/Greatsword.glb",
    attachConfig: {
        bone: "RightHand",
        position: [-0.01, 0.18, 0.064], // guard just beyond the fist
        rotation: [-Math.PI / 2, 0, 0],
        scale: 0.135, // about 2.1 m, taller than Orin
    },
    // AIGEN: on the back, hilt over the right shoulder, blade down to the left, flat against the back (under a stowed shield)
    stowConfig: {
        bone: "UpperTorso",
        position: [0.2, 0.8, 0.33], // AIMOD: lifted twice, and under the shield
        scale: 0.115, // AIMOD: a bit smaller on the back than in the hand (0.135)
        rotation: [-Math.PI / 2, -1.134, Math.PI / 2],
    },
    hitbox: {
        bone: "RightHand",
        bladeBase: [0, 0.18, -0.13], // AIMOD: moved with the blade into the fist
        bladeTip: [0, 0.18, -1.82], // AIMOD: reaches as far as the bigger blade
        radius: 0.16,
    },
    /** AIMOD
     * prompt: use the new dedicated greatsword idle clips from Greatsword.fbx instead of the straight sword ones
     */
    idleClip: "GreatswordIdle",
    twoHandIdleClip: "GreatswordIdle_2H",
    // AIGEN: the sword arm (1H) or both arms (2H) stay in the carry pose on walk, jog and sprint
    carry: { walk: "rightArm", jog: "rightArm", sprint: "rightArm", block: "rightArm", heal: "rightArm" }, // AIMOD: also while guarding with a shield or drinking
    twoHandCarry: { walk: "bothArms", jog: "bothArms", sprint: "bothArms", heal: "rightArm" }, // AIMOD: drinking frees the left hand, the sword stays on the shoulder
    blockClip: "GreatswordBlock", // AIGEN: two-handed guard from Greatsword.fbx
    riposteClip: "GreatswordRiposte", // AIGEN: critical hit clip from Greatsword.fbx
    combo: [
        {
            clip: "GreatswordSeq1",
            stateDuration: 1.05,
            lungeStart: 0.20,
            lungeDuration: 0.30,
            lungeSpeed: 8.0,
            activeStart: 0.42, // AIMOD: was 0.26 to 0.42, which closed before the blade came down (it passes the target at 0.45)
            activeEnd: 0.58,
            windup: { clipTime: 0.20, duration: 0.26 }, // AIMOD: quicker wind-up
            bufferWindowStart: 0.50,
            comboWindowStart: 0.85,
            comboWindowEnd: 1.60,
            moveCancelStart: 0.85,
            cancelWindowStart: 0.75,
            staminaCost: 22,
            damageMultiplier: 1.0,
            poiseDamageMultiplier: 1.0,
            fadeIn: 0.15,
        },
        {
            clip: "GreatswordSeq2",
            stateDuration: 1.55,
            lungeStart: 0.42, // AIMOD: was 0.12; the step now goes with the clip's own step forward
            lungeDuration: 0.28,
            lungeSpeed: 7.8,
            activeStart: 0.58, // AIMOD: was 0.26 to 0.46, during the wind-up (the blade passes the target at 0.65)
            activeEnd: 0.78,
            windup: { clipTime: 0.20, duration: 0.26 }, // AIMOD: quicker wind-up
            bufferWindowStart: 0.78, // AIMOD: late buffer so the second swing can't be chained back into the first by mashing
            comboWindowStart: 1.35, // AIMOD: longer pause after the second swing before the combo restarts
            comboWindowEnd: 2.05,
            moveCancelStart: 1.35,
            cancelWindowStart: 1.10,
            staminaCost: 22,
            damageMultiplier: 1.1,
            poiseDamageMultiplier: 1.15,
            fadeIn: 0.15,
        },
    ],
    heavyAttack: {
        clip: "GreatswordHeavy",
        windup: { clipTime: 0.56, duration: 0.44 }, // AIMOD: quicker wind-up
        stateDuration: 1.20,
        lungeStart: 0.38,
        lungeDuration: 0.32,
        lungeSpeed: 9.2,
        activeStart: 0.52, // AIMOD: was 0.44 to 0.67; the lowered blade hit legs before the thrust reached them
        activeEnd: 0.72,
        bufferWindowStart: 0.80,
        comboWindowStart: 1.00,
        comboWindowEnd: 1.70,
        moveCancelStart: 1.00,
        cancelWindowStart: 0.90,
        staminaCost: 34,
        damageMultiplier: 1.65,
        poiseDamageMultiplier: 1.9,
        fadeIn: 0.16,
    },
    /** AIMOD
     * prompt 1: wire two-handed combat clips for greatsword when two-handing until dedicated greatsword animations are authored
     * prompt 2: point the 1H combo, 2H combo and both heavy attacks at the dedicated Greatsword.fbx clips
     */
    twoHandCombo: [
        {
            clip: "GreatswordSeq1_2H",
            stateDuration: 1.05,
            lungeStart: 0.20,
            lungeDuration: 0.30,
            lungeSpeed: 8.0,
            activeStart: 0.26,
            activeEnd: 0.44,
            windup: { clipTime: 0.20, duration: 0.26 },
            bufferWindowStart: 0.50,
            comboWindowStart: 0.85,
            comboWindowEnd: 1.60,
            moveCancelStart: 0.85,
            cancelWindowStart: 0.75,
            staminaCost: 24,
            damageMultiplier: 1.15,
            poiseDamageMultiplier: 1.25,
            fadeIn: 0.15,
        },
        {
            clip: "GreatswordSeq2_2H",
            stateDuration: 1.05,
            lungeStart: 0.12,
            lungeDuration: 0.28,
            lungeSpeed: 7.8,
            activeStart: 0.26,
            activeEnd: 0.48,
            windup: { clipTime: 0.20, duration: 0.26 },
            bufferWindowStart: 0.50,
            comboWindowStart: 0.85,
            comboWindowEnd: 1.60,
            moveCancelStart: 0.85,
            cancelWindowStart: 0.75,
            staminaCost: 24,
            damageMultiplier: 1.25,
            poiseDamageMultiplier: 1.35,
            fadeIn: 0.15,
        },
    ],
    twoHandHeavyAttack: {
        clip: "GreatswordHeavy_2H",
        windup: { clipTime: 0.56, duration: 0.44 }, // AIMOD: quicker wind-up
        stateDuration: 1.20,
        lungeStart: 0.38,
        lungeDuration: 0.32,
        lungeSpeed: 9.4,
        activeStart: 0.52, // AIMOD: was 0.44 to 0.67, like the one-handed thrust
        activeEnd: 0.72,
        bufferWindowStart: 0.80,
        comboWindowStart: 1.00,
        comboWindowEnd: 1.70,
        moveCancelStart: 1.00,
        cancelWindowStart: 0.90,
        staminaCost: 36,
        damageMultiplier: 1.85,
        poiseDamageMultiplier: 2.2,
        fadeIn: 0.16,
    },
});
