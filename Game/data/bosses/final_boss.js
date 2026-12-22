/** AIGEN
 * prompt 1: the final boss: Orin, The First Remnant, a 3 m copy of the player with a greatsword (FINAL_BOSS_PLAN.md)
 * prompt 2: it starts as the King, who changes at 65% health; the First Remnant rises in his place, healed to full
 * - The default export is the fight, for BossEncounter.spawn()
 * - No memories and no echo: this fight decides the ending instead
 * - All numbers are first guesses
 */
import { createBossConfig } from "./BossConfigSchema.js";
import KING_MOVESET from "../enemies/movesets/king.js";
import FIRST_REMNANT_MOVESET, { FIRST_REMNANT_PHASES } from "../enemies/movesets/first_remnant.js";

const RISE = { clip: "FirstRemnantRise" };
const KING_INTRO = { clip: "FirstRemnantIdle", duration: 2.5 }; // KingIntro, once that clip exists
const KING_CHANGE = { clip: "GuardBreak", duration: 3 }; // KingTransform, once that clip exists

export const KING_FORM = createBossConfig({
    id: "king",
    name: "The King",
    modelUrl: "./models/King/King.glb",
    height: 3.0,
    colliderRadius: 0.6,

    stats: {
        maxHealth: 2000, // the player takes 700 of it before he changes
        maxStamina: 340,
        maxPoise: 100,
        maxPosture: 200,
        postureRegenRate: 4,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },
    changeAt: 0.65,

    // slow and clear, with long pauses
    ai: {
        attackRange: 4.0,
        walkSpeed: 1.3,
        backOffSpeed: 1.5,
        chaseSpeed: 2.4,
        chargeSpeed: 2.8,
        attackCooldown: 1.5,
        pressChance: 0.7,
        turnRate: 90,
        staminaRegen: 48,
    },

    memoriesReward: 0,
}, KING_MOVESET);

export const FIRST_REMNANT_FORM = createBossConfig({
    id: "first_remnant",
    name: "Orin, The First Remnant",
    modelUrl: "./models/Orin/Orin.glb",
    height: 3.0,
    colliderRadius: 0.6,

    stats: {
        maxHealth: 1300,
        maxStamina: 340,
        maxPoise: 100,
        maxPosture: 200,
        postureRegenRate: 4,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    // heavy and patient, with sudden bursts
    ai: {
        attackRange: 4.0,
        walkSpeed: 1.6,
        backOffSpeed: 1.8,
        chaseSpeed: 3.4,
        chargeSpeed: 4.2,
        attackCooldown: 0.9,
        pressChance: 0.85,
        turnRate: 110,
        staminaRegen: 48,
    },

    phases: FIRST_REMNANT_PHASES, // AIGEN: it changes below 30% health
    intro: RISE,
    memoriesReward: 0,
}, FIRST_REMNANT_MOVESET);

export default {
    id: "final_boss",
    name: "The King",
    forms: [KING_FORM, FIRST_REMNANT_FORM],
    intro: KING_INTRO,
    intermission: KING_CHANGE,
    autoStart: true,
    victoryText: "RUMINATION VANQUISHED",
};
