/** AIGEN
 * prompt 1: add Geron, the Gatekeeper, as a fightable enemy with his own model, halberd and moves
 * prompt 2: make him a real boss: intro, HP bar, two health phases (the drill, then every move with the slam's shockwave and the grab) and his echo as the reward
 * prompt 3: his intro plays as a cutscene at the fountain the first time; the clip here is the short version for retries and the greybox
 * prompt 5: restore his last words, which a merge dropped, with their recordings; the second sentence was left out
 * - The default export is his fight, for BossEncounter.spawn(); GERON_FORM is his enemy config
 * - Not in ENEMY_CONFIGS on purpose: he is a boss, placed once by his encounter, not a type to spawn around the map
 * prompt 6: his own death: one knee, held up by his halberd, then he falls forwards (GeronDeath, 4 s); the fade, the victory text and his last words wait for it
 * prompt 7: his fight starts as soon as the player is through the fog
 * prompt 4: he died in 60 s and hit too softly: more health, and 10% more damage. More would let one combo kill a level 7 player from full health
 * - Health and damage are tuned with testLoadout("geron"); the other numbers are first guesses
 */
import { createBossConfig } from "./BossConfigSchema.js";
import GERON_MOVESET, { GERON_PHASE1_ATTACKS, GERON_PHASE2_ATTACKS } from "../enemies/movesets/geron.js";

export const GERON_FORM = createBossConfig({
    id: "geron",
    name: "Geron, the Gatekeeper",
    modelUrl: "./models/Geron/Geron.glb",
    ankleHeight: 0.054, // AIGEN: lower than the others, for his footsteps
    wearsArmor: true, // AIGEN: rustles with every step
    deathFade: 3.5, // AIGEN: he fades more slowly than the others
    height: 3.0,
    colliderRadius: 0.6,
    groundOffset: 0,

    stats: {
        maxHealth: 2450, // AIMOD: 1400, then 3500; the user chose the middle, because longer combos will make the fight harder instead
        maxStamina: 340,
        maxPoise: 100,
        maxPosture: 200,
        postureRegenRate: 4,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    ai: {
        attackRange: 3.8, // AIGEN: was 4.4; he holds the halberd higher, so it reaches less far
        walkSpeed: 1.5,
        backOffSpeed: 1.6,
        chaseSpeed: 2.6,
        chargeSpeed: 3.0, // slow on foot: his reach and the lunge close the distance
        attackCooldown: 1.0,
        pressChance: 0.85,
        turnRate: 90, // he turns slowly, so circling behind him is rewarded
        staminaRegen: 48,
    },

    // the full list; a combo link to a move that a phase leaves out is skipped, so phase 1 never ends in the slam
    attacks: GERON_PHASE2_ATTACKS,
    phases: [
        { at: 1, damage: 1.1, moves: GERON_PHASE1_ATTACKS.map((move) => move.id) },
        {
            at: 0.5,
            damage: 1.1, // AIGEN
            ai: { chaseSpeed: 3.2, chargeSpeed: 3.6, attackCooldown: 0.7 },
            transition: { clip: "GeronPhase" },
        },
    ],

    deathLinger: 3.05, // AIGEN: he fades 1.55 s later than this, at 4.6 s, when he has lain still for a moment; his last words are heard after he is gone
    /** AIGEN
     * prompt: his death needs a sound for every part of it that hits the ground, at the moment it does in GeronDeath (frame / 30)
     */
    deathSounds: [
        { at: 0.3, sound: "geronDeathCry", voice: true }, // AIGEN: prompt 1: his new death recording; prompt 2: it wasn't heard: after the killing blow's impact, not under it
        { at: 0.47, sound: "haftSlam", volume: 0.4 }, // the butt of his halberd catches him
        { at: 0.87, sound: "heavyThud", volume: 0.4 }, // left knee
        { at: 0.9, sound: "armorRattle", volume: 1 },
        { at: 1.45, sound: "armorRattle", volume: 0.8 }, // slips and catches himself
        { at: 3.0, sound: "heavyThud", volume: 1 }, // knees, hips and chest
        { at: 3.07, sound: "armorRattle", volume: 1.3 },
        { at: 3.13, sound: "halberdDrop", volume: 1 },
        { at: 3.3, sound: "halberdDrop", volume: 0.35 }, // it bounces once
    ],
    memoriesReward: 1500,
    drops: [{ itemId: "reminiscence_geron", qty: 1, chance: 1.0 }],
}, GERON_MOVESET);

export default {
    id: "geron",
    name: "Geron, the Gatekeeper",
    forms: [GERON_FORM],
    intro: { clip: "GeronIntro", cutscene: "geron_intro", triggerRadius: 16, startAtGate: true }, // AIMOD: prompt: his fight starts right after the fog gate, like the King's; the radius is for scenes without one
    autoStart: true,
    // AIGEN
    victoryAt: 4.55, // seconds after the killing blow, as he starts to fade; the words follow the text
    lastWords: [
        { text: "So... this is what you've become.", voice: "geronLastLine1", seconds: 4.4 },
        { text: "Perhaps I was wrong to believe you would understand.", voice: "geronLastLine2", seconds: 4.3 },
    ],
    rewardDelay: 19, // AIGEN: seconds, so the item popup doesn't cover his words
    victoryText: "RUMINATION VANQUISHED",
};
