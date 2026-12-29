/** AIGEN
 * Reusable Sword Knight moveset:
 * - Can be imported by any humanoid sword-wielding enemy config via createEnemyConfig(data, SWORD_KNIGHT_MOVESET)
 * - Supports range-gated, weighted opener selection and branching combo chains
 */
/** AIGEN
 * prompt: share the straight sword model, fit and hitbox (same as iron_straightsword.js) between the Hollow Knight and the shield elite
 */
export const STRAIGHT_SWORD_WEAPON = {
    bone: "RightHand",
    weight: 3.5, // AIGEN: pitch of the sound when it hits the ground
    modelUrl: "/models/Items/Straightsword/Straightsword.glb",
    attachConfig: {
        bone: "RightHand",
        position: [-0.01, 0.18, 0.05],
        rotation: [-Math.PI / 2, 0, 0],
        scale: [0.95, 0.29, 0.46],
    },
    bladeBase: [0, 0.18, -0.06],
    bladeTip: [0, 0.18, -1.13],
    radius: 0.11,
};

export const SWORD_KNIGHT_MOVESET = {
    animations: {
        idle: "Idle",
        walk: "Walk",
        jog: "Jog",
        stagger: "Stagger", // AIGEN: wire baked Action animations for sword knights
        stunned: "GuardBreak",
        death: "Death",
        criticalVictim: "CriticalVictim",
        backstabVictim: "BackstabVictim",
    },

    weapon: {
        bone: "RightHand",
        bladeBase: [0, 0.08, -0.05],
        bladeTip: [0, 0.08, -0.95],
        radius: 0.12,
        bladeColor: 0x7b8089,
        hiltColor: 0x26211c,
    },

    attacks: [
        {
            id: "slash_1",
            clip: "SwordSeq1",
            isOpener: true,
            minRange: 0,
            maxRange: 2.7,
            weight: 1.0,
            nextMoves: ["slash_2"],
            comboChance: 0.78,
            parryable: true,
            damage: 24,
            poiseDamage: 20,
            staminaCost: 28,
            stateDuration: 1.05,
            lungeStart: 0.30,
            lungeDuration: 0.28,
            lungeSpeed: 6.5,
            activeStart: 0.36, // AIMOD: damage only while the blade visibly swings
            activeEnd: 0.52,
            windup: { clipTime: 0.20, duration: 0.36 }, // AIGEN: slower wind-up
            comboWindowStart: 0.80,
            fadeIn: 0.14,
            severity: 1.0,
        },
        {
            id: "slash_2",
            clip: "SwordSeq2",
            isOpener: false,
            minRange: 0,
            maxRange: 2.9,
            weight: 0.85,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 28,
            poiseDamage: 24,
            staminaCost: 26,
            stateDuration: 0.92,
            lungeStart: 0.20,
            lungeDuration: 0.26,
            lungeSpeed: 6.5,
            activeStart: 0.30, // AIMOD: damage only while the blade visibly swings
            activeEnd: 0.50,
            windup: { clipTime: 0.20, duration: 0.30 }, // AIGEN: slower wind-up
            comboWindowStart: 0.68,
            fadeIn: 0.12,
            severity: 1.15,
        },
        {
            id: "heavy_cleave",
            clip: "SwordHeavy",
            isOpener: true,
            minRange: 1.6,
            maxRange: 3.1,
            weight: 0.45,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 38,
            poiseDamage: 32,
            staminaCost: 36,
            stateDuration: 1.35,
            lungeStart: 0.48,
            lungeDuration: 0.30,
            lungeSpeed: 7.2,
            activeStart: 0.55, // AIMOD: damage only while the blade visibly swings
            activeEnd: 0.77,
            // AIMOD: Orin's SwordHeavy winds up faster now, so slow its start here and the thrust still lands at 0.55 s as before
            windup: { clipTime: 0.26, duration: 0.50 },
            comboWindowStart: 1.15,
            fadeIn: 0.16,
            severity: 1.35,
        },
    ],
};

export default SWORD_KNIGHT_MOVESET;
