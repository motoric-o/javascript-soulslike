/** AIGEN
 * prompt 1: the final boss: Orin, The First Remnant, a 3 m copy of the player with a greatsword (FINAL_BOSS_PLAN.md)
 * prompt 2: it starts as the King, who changes at 65% health; the First Remnant rises in his place, healed to full
 * prompt 3: his intro and the change play as cutscenes the first time; the clips here are the short versions for retries and the greybox
 * prompt 4: his sword only starts to glow when he becomes the First Remnant, who is darker than the player; thin dark clouds drift around him in both forms
 * prompt 5: in both forms his eyes are two shining red particles, like Orin's at the end of the enduring kingdom ending
 * - The default export is the fight, for BossEncounter.spawn()
 * - No memories and no drops: his echo decides the ending (entities/FinalEcho.js)
 * prompt 6: both forms died too fast and hit too softly: more health (damage is in their movesets)
 * prompt 7: after the victory text he speaks his last words (narration.md), and only then his body fades and his echo appears in the pool
 * prompt 8: his change into the First Remnant plays as the cutscene in every attempt, and can be skipped once it has been seen
 * - Health and damage are tuned with testLoadout("final"); the other numbers are first guesses
 */
import { createBossConfig } from "./BossConfigSchema.js";
import { KING_EYES, ORIN_EYES } from "../../vfx/ShiningEyes.js";
import KING_MOVESET from "../enemies/movesets/king.js";
import FIRST_REMNANT_MOVESET, { FIRST_REMNANT_PHASES } from "../enemies/movesets/first_remnant.js";

const CLOUDS = { clouds: 90, trail: 120, sparks: true }; // vfx/CloudAura.js
const RISE = { clip: "FirstRemnantRise" };
const KING_INTRO = { clip: "FirstRemnantIdle", duration: 2.5, cutscene: "king_intro", triggerRadius: 15, startAtGate: true }; // AIGEN: startAtGate: right after the fog gate; the radius is for scenes without one
const KING_CHANGE = { clip: "GuardBreak", duration: 3, cutscene: "remnant_intro", everyTime: true }; // AIGEN: everyTime: also on a retry; the clip is only for the greybox

export const KING_FORM = createBossConfig({
    id: "king",
    name: "The King",
    modelUrl: "./models/King/King.glb",
    weapon: { glow: 0, trail: null }, // the same sword, not lit yet. AIMOD: + trail, so his is gray like steel and only the First Remnant's is red
    aura: CLOUDS,
    eyes: KING_EYES,
    height: 3.0,
    colliderRadius: 0.6,

    stats: {
        maxHealth: 3300, // AIMOD: 2000, then 4650; the user chose the middle. The player takes about 1155 of it before he changes
        maxStamina: 340,
        maxPoise: 100,
        maxPosture: 200,
        postureRegenRate: 4,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },
    changeAt: 0.5,

    // slow and clear, with long pauses
    ai: {
        attackRange: 4.0,
        walkSpeed: 1.3,
        backOffSpeed: 1.5,
        chaseSpeed: 2.4,
        chargeSpeed: 2.8,
        attackCooldown: 1.15,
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
    wearsArmor: true, // AIGEN: rustles with every step
    tint: { multiply: 0.35, hueShift: 0, saturationShift: 0, lightnessShift: 0 }, // the player in the same armor stays lighter
    aura: CLOUDS,
    eyes: ORIN_EYES, // vfx/ShiningEyes.js
    height: 3.0,
    colliderRadius: 0.6,

    stats: {
        maxHealth: 3300, // AIMOD: 1300, then 3100; the user chose the middle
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
        attackCooldown: 0.75, // AIMOD: longer pauses, so the player gets to attack
        pressChance: 0.85,
        turnRate: 110,
        staminaRegen: 41,
        windedMax: 5, // out of breath for up to 5 s
    },

    phases: FIRST_REMNANT_PHASES, // AIGEN: it changes below 40% health
    intro: RISE,
    deathLinger: 2, // AIMOD: he fades 1.55 s later than this, from 3.55 to 4.95 s, while his arm is still up; the clip lasts 6 s. His last words are heard after he is gone
    /** AIGEN
     * prompt: his own death clip in the game, with a sound for every part of him that hits the ground, at the moment it does in FirstRemnantDeath (frame / 30)
     */
    deathSounds: [
        { at: 0.05, sound: "remnantDeathCry", voice: true }, // AIGEN: prompt: his new death recording
        { at: 0.27, sound: "remnantStep", volume: 0.8, inPool: true }, // one step back
        { at: 0.6, sound: "heavyThud", volume: 0.5 }, // seat
        { at: 0.6, sound: "splash", volume: 1.5, inPool: true },
        { at: 0.7, sound: "heavyThud", volume: 1 }, // back
        { at: 0.72, sound: "splash", volume: 3, inPool: true },
        { at: 0.73, sound: "remnantFallClang", volume: 0.5 }, // sword
        { at: 0.77, sound: "armorRattle", volume: 1.3 },
        { at: 0.87, sound: "heavyThud", volume: 0.3 }, // he bounces once
        { at: 0.9, sound: "armorRattle", volume: 0.8 },
        { at: 1.8, sound: "armorRattle", volume: 0.5 }, // his arm drags itself up
    ],
    memoriesReward: 0,
}, FIRST_REMNANT_MOVESET);

export default {
    id: "final_boss",
    name: "The King",
    forms: [KING_FORM, FIRST_REMNANT_FORM],
    intro: KING_INTRO,
    intermission: KING_CHANGE,
    autoStart: true,
    // AIGEN
    victoryAt: 3.5, // seconds after the killing blow, as he starts to fade; the words follow the text
    // AIMOD: each with its recording and that recording's length in seconds
    lastWords: [
        { text: "So... this is how it ends.", voice: "remnantLastLine1", seconds: 3.7 },
        { text: "After everything I have carried...", voice: "remnantLastLine2", seconds: 2.3 },
        { text: "All the hatred. All the sorrow. All the wounds that were never allowed to heal.", voice: "remnantLastLine3", seconds: 8 },
        { text: "Tell me, Orin...", voice: "remnantLastLine4", seconds: 2.7 },
        { text: "What is it that you truly seek?", voice: "remnantLastLine5", seconds: 2.4 },
        { text: "For this kingdom... and for me?", voice: "remnantLastLine6", seconds: 3.4 },
    ],
    victoryText: "RUMINATION VANQUISHED",
};
