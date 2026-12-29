/** AIGEN
 * prompt: add the Guard Knight moveset from the timing sheet in ANIMATIONS_PLAN.md: the royal drill, the advance, the turning slash and the veteran's overhead slam
 * Guard moveset:
 * - Clips come from Guard.glb (GuardCombo<N>Seq<N>); times are the sheet's frames divided by 30
 * - No windup and no chainOnHit: the Guard is disciplined, not a stun-lock. The gap between two hits is
 *   comboWindowStart - activeStart of one move + activeStart of the next, and stays at 0.65 s or more
 * - stateDuration is cut short on the last move of a combo, so that (stateDuration - activeEnd) + RECOVER equals the
 *   wanted opening (recovery); the cut blends into his idle
 * - combo4 is for the veteran only: guard_knight.js filters it out
 */
import { STRAIGHT_SWORD_WEAPON, SWORD_KNIGHT_MOVESET } from "./sword_knight.js";

/** AIGEN
 * prompt: make the Guard's sword bigger than the shared straight sword, with the hitbox a little bigger than the blade itself
 * The model runs along its local Y: guard top at 0.376, tip at 4.074, grip centred on the origin, and the blade only about
 * 0.03 to 0.06 wide. Every size is the shared fit times GUARD_SWORD_SCALE, with the grip kept at the same place in the fist.
 */
const GUARD_SWORD_SCALE = 1.25; // AIMOD: was 1.4, a tiny bit smaller
const GRIP_Z = 0.05; // where the grip sits in the hand, the same as STRAIGHT_SWORD_WEAPON
const GUARD_SWORD_LENGTH = 0.29 * GUARD_SWORD_SCALE; // metres per model unit along the blade
export const GUARD_SWORD_WEAPON = {
    ...STRAIGHT_SWORD_WEAPON,
    weight: 4.5, // AIGEN: pitch of the sound when it hits the ground
    attachConfig: {
        ...STRAIGHT_SWORD_WEAPON.attachConfig,
        scale: [0.95 * GUARD_SWORD_SCALE, GUARD_SWORD_LENGTH, 0.46 * GUARD_SWORD_SCALE],
    },
    bladeBase: [0, 0.18, +(GRIP_Z - 0.376 * GUARD_SWORD_LENGTH).toFixed(3)], // the top of the guard
    bladeTip: [0, 0.18, +(GRIP_Z - 4.074 * GUARD_SWORD_LENGTH - 0.03).toFixed(3)], // the tip, plus 3 cm (was 6)
    radius: 0.07, // AIMOD: was 0.09; the blade's half width is about 0.04 m in the game, so this is only a little bigger than the sword
};

/** AIGEN
 * prompt: make the Guards less aggressive and less breathless: a longer pause between combos, cheaper swings, and a short winded spell
 */
export const GUARD_AI = {
    attackCooldown: 1.4, // seconds before another combo can start (default 0.6)
    pressChance: 0.55, // how often it presses instead of holding back (default 0.75)
    passiveMin: 1.2, // seconds it holds back when it doesn't press (default 0.8 to 1.9)
    passiveMax: 2.6,
    staminaRegen: 48, // per second (default 32)
    staminaRegenDelay: 0.4, // seconds after a swing before it regens (default 0.6)
    windedRecoverFraction: 0.4, // how full the pool must be again before a winded Guard attacks (default 0.7)
};

export const GUARD_MOVESET = {
    animations: { ...SWORD_KNIGHT_MOVESET.animations },

    weapon: { ...GUARD_SWORD_WEAPON },

    attacks: [
        {
            id: "combo1_seq1", // slash from right to left
            hitboxDelay: 0.45, // AIMOD: its hitbox starts just before halfway through the active window (the default is a third)
            clip: "GuardCombo1Seq1",
            isOpener: true,
            minRange: 0,
            maxRange: 2.7,
            weight: 1.0,
            nextMoves: ["combo1_seq2"],
            comboChance: 0.85,
            parryable: true,
            damage: 22,
            poiseDamage: 20,
            staminaCost: 16,
            // AIMOD: the first 0.4 s of the clip play over 0.55 s, so the tell is 0.15 s longer; every time below is real time
            windup: { clipTime: 0.4, duration: 0.55 },
            stateDuration: 1.92,
            lungeStart: 0.583,
            lungeDuration: 0.167,
            lungeSpeed: 4.5,
            activeStart: 0.65,
            activeEnd: 0.75,
            comboWindowStart: 0.917,
            fadeIn: 0.14,
            severity: 0.8,
        },
        {
            id: "combo1_seq2", // slash back from left to right; his ending looks the same whether or not the thrust follows
            clip: "GuardCombo1Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 2.7,
            weight: 1.0,
            nextMoves: ["combo1_seq3"],
            comboChance: 0.6,
            parryable: true,
            damage: 22,
            poiseDamage: 20,
            staminaCost: 16,
            stateDuration: 1.733,
            lungeStart: 0.4,
            lungeDuration: 0.167,
            lungeSpeed: 4.5,
            activeStart: 0.467,
            activeEnd: 0.6,
            comboWindowStart: 0.733,
            fadeIn: 0.12,
            severity: 0.8,
        },
        {
            id: "combo1_seq3", // thrust, narrow but long
            clip: "GuardCombo1Seq3",
            isOpener: false,
            minRange: 0,
            maxRange: 3.2,
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 28,
            poiseDamage: 26,
            staminaCost: 20,
            stateDuration: 1.05, // clip is 1.8 s: cut so the opening is about 0.8 s
            lungeStart: 0.433,
            lungeDuration: 0.167,
            lungeSpeed: 6.0,
            activeStart: 0.5,
            activeEnd: 0.6,
            recovery: 0.8,
            fadeIn: 0.12,
            severity: 1.1,
        },
        {
            id: "combo2_seq1", // two walking steps, then a thrust, from 3 to 5 m
            clip: "GuardCombo2Seq1",
            isOpener: true,
            minRange: 3,
            maxRange: 5,
            weight: 0.7,
            nextMoves: ["combo2_seq2"],
            comboChance: 0.7,
            parryable: true,
            damage: 24,
            poiseDamage: 22,
            staminaCost: 20,
            // AIMOD: the first 0.45 s of the clip (the two steps) play over 0.8 s, so the whole approach is 0.35 s longer and slower;
            // every time below is real time, and the steps are slowed to match (the same 2.5 m, covered more slowly)
            windup: { clipTime: 0.45, duration: 0.8 },
            stateDuration: 2.35,
            lungeStart: 0.236,
            lungeDuration: 0.714,
            lungeSpeed: 4.2, // the step covers about 2.5 m, and the thrust reaches about 2.7 m from his centre
            activeStart: 0.983,
            activeEnd: 1.083,
            comboWindowStart: 1.283,
            fadeIn: 0.14,
            severity: 0.6,
        },
        {
            id: "combo2_seq2", // one real step through, with a rising slash
            clip: "GuardCombo2Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 4.8,
            chainRange: 4.8, // the follow-up only comes when the player is within 4.8 m (was 3.8, which cut the combo early)
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 24,
            poiseDamage: 22,
            staminaCost: 18,
            windupSpeed: 0.7, // AIGEN: prompt: the wind-up of the follow-up after the stepping thrust played too fast, so it runs slower
            swing: { at: 0.4, speed: 1 }, // the strike itself keeps the clip speed
            stateDuration: 0.917, // clip is 1.733 s: cut so the opening is about 0.7 s
            lungeStart: 0.267,
            lungeDuration: 0.167,
            lungeSpeed: 5.5,
            activeStart: 0.467,
            activeEnd: 0.567,
            recovery: 0.7,
            fadeIn: 0.12,
            severity: 1.0,
        },
        {
            id: "combo3_seq1", // full spin with the sword held out wide, for a player beside or behind
            clip: "GuardCombo3Seq1",
            isOpener: true,
            rearAngle: 60,
            rearChance: 0.5,
            minRange: 0,
            maxRange: 2.4,
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 24,
            poiseDamage: 24,
            staminaCost: 20,
            stateDuration: 0.883, // clip is 1.8 s: cut so the opening is about 0.6 s
            lungeStart: 0,
            lungeDuration: 0,
            lungeSpeed: 0, // the clip has no step, and its turn stays in place
            activeStart: 0.467,
            activeEnd: 0.683, // AIMOD: was 0.633; the blade reaches a player on his left at 0.65
            hitboxDelay: 0.05, // AIMOD: no late start, or it passes a close player on his right before it can hit
            recovery: 0.6,
            fadeIn: 0.14,
            severity: 1.0,
        },
        {
            id: "combo4_seq1", // veteran only: raises the sword with both hands, holds, slams
            clip: "GuardCombo4Seq1",
            isOpener: true,
            minRange: 1.2,
            maxRange: 2.9,
            weight: 0.4,
            nextMoves: [],
            comboChance: 0,
            parryable: false,
            telegraph: true,
            damage: 42,
            poiseDamage: 60,
            staminaCost: 28,
            // AIMOD: the first 0.9 s of the clip (the raise and hold) play over 1.2 s (was 1.5), so the tell lasts 1.3 s instead of 1.0 s.
            // Every time below is real time: the clip's 1.0 s hit lands at 1.3 s, and the clip's 1.917 s cut at 2.217 s
            windup: { clipTime: 0.9, duration: 1.2 },
            stateDuration: 2.217, // clip is 2.6 s: cut so the opening is about 1.2 s
            lungeStart: 1.2,
            lungeDuration: 0.133,
            lungeSpeed: 5.0,
            activeStart: 1.3,
            activeEnd: 1.367,
            recovery: 1.2,
            fadeIn: 0.16,
            severity: 1.5,
        },
    ],
};

export default GUARD_MOVESET;
