/** AIGEN
 * prompt: a greybox test boss for the boss framework: Orin's model at 3 m with the greatsword knight's moves
 * prompt 2: two health phases: sweeps only, then every move, 15% more damage and faster below half health
 * prompt 3: test moves for phase 2: the overhead sends out a shockwave and has a cooldown, and a flurry hits twice
 * prompt 4: a short second form to test a boss that falls and comes back; the rewards and the longer death are on it
 * - Greybox only; all numbers are first guesses
 */
import { createBossConfig } from "./BossConfigSchema.js";
import { GREATSWORD_KNIGHT_MOVESET } from "../enemies/movesets/greatsword_knight.js";
import { SWORD_KNIGHT_MOVESET } from "../enemies/movesets/sword_knight.js";

const ATTACKS = [
    ...GREATSWORD_KNIGHT_MOVESET.attacks.map((move) => (move.id !== "overhead" ? move : {
        ...move,
        cooldown: 8,
        shockwave: { time: move.activeEnd, radius: 7, speed: 12, forward: 1.4, damage: 30, poiseDamage: 40 },
    })),
    {
        id: "flurry", // for testing hitWindows only
        clip: "SwordSeq1",
        isOpener: true,
        minRange: 0,
        maxRange: 3.3,
        weight: 0.8,
        parryable: true,
        damage: 22,
        poiseDamage: 20,
        staminaCost: 34,
        stateDuration: 1.3,
        lungeStart: 0.50,
        lungeDuration: 0.35,
        lungeSpeed: 7,
        windup: { clipTime: 0.20, duration: 0.50 },
        // the clip has one swing, across the front at 0.56 to 0.65 s; the second window is its follow-through
        hitWindows: [{ start: 0.52, end: 0.65 }, { start: 0.72, end: 0.88 }],
        // stand-in: a volume in front of the hips, because the blade is already past the player in the second window
        hitboxes: [
            { ...GREATSWORD_KNIGHT_MOVESET.weapon },
            { bone: "LowerTorso", bladeBase: [0, 0.2, -0.1], bladeTip: [0, 0.9, -1.0], radius: 0.8 },
        ],
        severity: 0.5, // a light push, so the first hit doesn't knock the player out of reach of the second
    },
];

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

    attacks: ATTACKS,

    phases: [
        { at: 1, moves: ["sweep_1", "sweep_2"] },
        {
            at: 0.5,
            damage: 1.15,
            ai: { chaseSpeed: 5.4, attackCooldown: 0.35 }, // from 4.4 and 0.6
            transition: { clip: "WeaponBlock", duration: 2.0 }, // stand-in
        },
    ],

    memoriesReward: 0, // the last form pays
}, GREATSWORD_KNIGHT_MOVESET);

const SECOND_FORM = createBossConfig({
    id: "training_boss_2",
    name: "Training Boss, Reborn",
    modelUrl: "./models/Orin/Orin.glb",
    height: 3.0,
    colliderRadius: 0.6,

    stats: {
        maxHealth: 500,
        maxStamina: 260,
        maxPoise: 100,
        maxPosture: 200,
        postureRegenRate: 4,
    },

    intro: { clip: "WeaponBlock", duration: 1.5 }, // stand-in
    deathLinger: 3,
    memoriesReward: 500,
    drops: [{ itemId: "memory_shard", qty: 1, chance: 1.0 }],
}, SWORD_KNIGHT_MOVESET);

export default {
    id: "training_boss",
    name: "Training Boss",
    forms: [TRAINING_BOSS_FORM, SECOND_FORM],
    intermission: { duration: 3 },
    intro: { clip: "WeaponBlock", duration: 1.5 }, // stand-in
    autoStart: true,
    triggerRadius: 9,
    arenaRadius: 14,
    victoryText: "RUMINATION VANQUISHED",
};
