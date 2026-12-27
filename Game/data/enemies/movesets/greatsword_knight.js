/** AIGEN
 * prompt: add a greatsword moveset for the slow, hard-hitting elite: two sweeps, an unparryable glowing overhead and a leap
 * Reusable Greatsword Knight moveset:
 * - Same locomotion animations as the sword moveset, with the greatsword model, fit and hitbox of knight_greatsword.js
 * - prompt: the sweeps and the overhead use the dedicated Greatsword.fbx clips (GreatswordSeq1/2, GreatswordHeavy); the timings below were written for the straight sword clips and kept, so check that the hits still line up with the swing
 * - Times are seconds from the start of the attack; windup slows the clip's start (clipTime over duration)
 */
import { SWORD_KNIGHT_MOVESET } from "./sword_knight.js";

export const GREATSWORD_KNIGHT_MOVESET = {
    animations: { ...SWORD_KNIGHT_MOVESET.animations },

    weapon: {
        bone: "RightHand",
        weight: 8.5, // AIGEN: pitch of the sound when it hits the ground
        modelUrl: "/models/Items/Greatsword/Greatsword.glb",
        attachConfig: {
            bone: "RightHand",
            position: [-0.01, 0.18, 0.064],
            rotation: [-Math.PI / 2, 0, 0],
            scale: 0.135, // about 2.1 m on the player
        },
        bladeBase: [0, 0.18, -0.13], // same hitbox as knight_greatsword.js
        bladeTip: [0, 0.18, -1.82],
        radius: 0.16,
    },

    attacks: [
        {
            id: "sweep_1",
            clip: "GreatswordSeq1",
            isOpener: true,
            minRange: 0,
            maxRange: 3.3,
            weight: 1.0,
            nextMoves: ["sweep_2"],
            comboChance: 0.6,
            parryable: true,
            damage: 42,
            poiseDamage: 40,
            staminaCost: 38,
            stateDuration: 1.50,
            lungeStart: 0.46,
            lungeDuration: 0.30,
            lungeSpeed: 6.5,
            activeStart: 0.50,
            activeEnd: 0.66,
            windup: { clipTime: 0.20, duration: 0.50 },
            comboWindowStart: 1.0,
            fadeIn: 0.14,
            severity: 1.3,
        },
        {
            id: "sweep_2",
            clip: "GreatswordSeq2",
            isOpener: false,
            minRange: 0,
            maxRange: 3.5,
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 46,
            poiseDamage: 42,
            staminaCost: 38,
            stateDuration: 1.45,
            lungeStart: 0.38,
            lungeDuration: 0.26,
            lungeSpeed: 6.5,
            activeStart: 0.42,
            activeEnd: 0.62,
            windup: { clipTime: 0.20, duration: 0.42 },
            fadeIn: 0.12,
            severity: 1.3,
        },
        {
            id: "overhead",
            clip: "GreatswordHeavy",
            isOpener: true,
            minRange: 1.4,
            maxRange: 3.6,
            weight: 0.5,
            nextMoves: [],
            comboChance: 0,
            parryable: false, // the glowing attack: roll or block it
            telegraph: true,
            damage: 64,
            poiseDamage: 60,
            staminaCost: 48,
            stateDuration: 2.45, // AIMOD: 0.45 s longer, all of it in the wind-up, so the glow gives more time to react
            lungeStart: 1.37,
            lungeDuration: 0.30,
            lungeSpeed: 8,
            activeStart: 1.43,
            activeEnd: 1.67,
            windup: { clipTime: 0.53, duration: 1.4 },
            fadeIn: 0.16,
            severity: 1.6,
        },
        {
            id: "leap",
            clip: "GreatswordHeavy",
            isOpener: true,
            minRange: 3.4,
            maxRange: 6.0,
            weight: 0.35,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 52,
            poiseDamage: 48,
            staminaCost: 44,
            stateDuration: 1.90,
            lungeStart: 0.76,
            lungeDuration: 0.38,
            lungeSpeed: 12,
            activeStart: 0.83,
            activeEnd: 1.08,
            windup: { clipTime: 0.53, duration: 0.80 },
            fadeIn: 0.16,
            severity: 1.4,
        },
    ],
};

export default GREATSWORD_KNIGHT_MOVESET;
