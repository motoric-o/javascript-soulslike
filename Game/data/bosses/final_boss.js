/** AIGEN
 * prompt: the final boss: Orin, The First Remnant, a 3 m copy of the player with a greatsword (FINAL_BOSS_PLAN.md)
 * - The default export is the fight, for BossEncounter.spawn(). The King joins as its first form in Phase 3 of the plan
 * - No memories and no echo: this fight decides the ending instead
 * - All numbers are first guesses
 */
import { createBossConfig } from "./BossConfigSchema.js";
import FIRST_REMNANT_MOVESET, { FIRST_REMNANT_PHASES } from "../enemies/movesets/first_remnant.js";

const RISE = { clip: "FirstRemnantRise" };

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
    name: "Orin, The First Remnant",
    forms: [FIRST_REMNANT_FORM],
    intro: RISE,
    autoStart: true,
    victoryText: "RUMINATION VANQUISHED",
};
