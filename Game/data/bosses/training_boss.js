/** AIGEN
 * prompt: a greybox test boss for the boss framework: Orin's model at 3 m with the greatsword knight's moves
 * prompt 2: two health phases: sweeps only, then every move, 15% more damage and faster below half health
 * - Greybox only; all numbers are first guesses
 */
import { createBossConfig } from "./BossConfigSchema.js";
import { GREATSWORD_KNIGHT_MOVESET } from "../enemies/movesets/greatsword_knight.js";

const TRAINING_BOSS_FORM = createBossConfig({
    id: "training_boss",
    name: "Training Boss",
    modelUrl: "./models/Orin/Orin.glb",
    height: 3.0, // the height of all real bosses
    colliderRadius: 0.6,

    stats: {
        maxHealth: 900,
        maxStamina: 260,
        maxPoise: 100,
        maxPosture: 200,
        postureRegenRate: 4,
    },

    ai: {
        attackRange: 3.3, // the sweeps' reach
    },

    phases: [
        { at: 1, moves: ["sweep_1", "sweep_2"] },
        {
            at: 0.5,
            damage: 1.15,
            ai: { chaseSpeed: 5.4, attackCooldown: 0.35 }, // from 4.4 and 0.6
            transition: { clip: "WeaponBlock", duration: 2.0 }, // stand-in
        },
    ],

    memoriesReward: 500,
    drops: [{ itemId: "memory_shard", qty: 1, chance: 1.0 }],
}, GREATSWORD_KNIGHT_MOVESET);

export default {
    id: "training_boss",
    name: "Training Boss",
    forms: [TRAINING_BOSS_FORM],
    intro: { clip: "WeaponBlock", duration: 1.5 }, // stand-in
    autoStart: true,
    triggerRadius: 9,
    arenaRadius: 14,
    victoryText: "RUMINATION VANQUISHED",
};
