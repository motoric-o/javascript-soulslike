/** AIGEN
 * prompt: add the greatsword elite's own moveset from the timing sheet in ANIMATIONS_PLAN.md: long sweeps, a charge, the executioner combo and a hilt strike, with held attacks and unparryable slams (Task 2.7)
 * Greatsword elite moveset:
 * - Clips come from Guard.glb (GreatswordEliteCombo<N>Seq<N>); times are the sheet's frames divided by 30
 * - No random hold: every move's wind-up is the same each time. windupSpeed per sequence: seq 1 slow (1.0, the clip's own speed), seq 2 faster (1.25; combo 1 uses 1.15, combo 2 and 3 use 0.9), seq 3 slow (combo 1 uses 0.7); swing {at, speed} plays the strike faster
 * - No windup: the clips have their own wind-up. stateDuration is cut short on the last move of a combo so that
 *   (stateDuration - activeEnd) + RECOVER equals the wanted opening (recovery)
 * - movesets/greatsword_knight.js stays, for the training boss in BOSS_FRAMEWORK_PLAN.md
 */
import { SWORD_KNIGHT_MOVESET } from "./sword_knight.js";
import { GREATSWORD_KNIGHT_MOVESET } from "./greatsword_knight.js";

export const GREATSWORD_ELITE_MOVESET = {
    animations: { ...SWORD_KNIGHT_MOVESET.animations, idle: "GreatswordIdle_2H" },

    // the same fit and hitbox as knight_greatsword.js; both hands are on the grip in every clip. Check the fit on the Guard's hand
    weapon: { ...GREATSWORD_KNIGHT_MOVESET.weapon },

    attacks: [
        {
            id: "combo1_seq1", // wide sweep
            clip: "GreatswordEliteCombo1Seq1",
            isOpener: true,
            minRange: 0,
            maxRange: 3.3,
            weight: 1.0,
            nextMoves: ["combo1_seq2"],
            comboChance: 0.85,
            parryable: true,
            damage: 38,
            poiseDamage: 40,
            staminaCost: 24,
            stateDuration: 2.533,
            swing: { at: 0.6, speed: 1.7 }, // AIGEN: from the step on, the swing plays 1.7x faster than its wind-up
            lungeStart: 0.6,
            lungeDuration: 0.167,
            lungeSpeed: 6.5,
            activeStart: 0.8,
            activeEnd: 0.967,
            comboWindowStart: 1.133,
            fadeIn: 0.14,
            severity: 1.0,
        },
        {
            id: "combo1_seq2", // return sweep
            clip: "GreatswordEliteCombo1Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 3.5,
            weight: 1.0,
            nextMoves: ["combo1_seq3"],
            comboChance: 0.6,
            parryable: true,
            damage: 40,
            poiseDamage: 42,
            staminaCost: 24,
            stateDuration: 1.217, // clip is 2.333 s: cut so the opening is about 0.8 s
            windupSpeed: 1.15, // AIGEN: the wind-up plays a little faster
            swing: { at: 0.433, speed: 1.7 }, // AIGEN: from the step on, the swing plays 1.7x faster than its wind-up
            lungeStart: 0.433,
            lungeDuration: 0.133,
            lungeSpeed: 6.5,
            activeStart: 0.6,
            activeEnd: 0.767,
            comboWindowStart: 0.933,
            recovery: 0.8,
            fadeIn: 0.12,
            severity: 1.0,
        },
        {
            id: "combo1_seq3", // overhead slam, can't be parried
            clip: "GreatswordEliteCombo1Seq3",
            isOpener: false,
            minRange: 0,
            maxRange: 3.6,
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            freeTurn: true, // AIGEN: the slam steers fully onto the player, with no left offset
            aimOffset: 0,
            parryable: false,
            telegraph: true,
            damage: 55,
            poiseDamage: 60,
            staminaCost: 34,
            stateDuration: 2.05, // clip is 2.467 s: cut so the opening is about 1.5 s
            windupSpeed: 0.7, // AIGEN: a clearly slow wind-up for the overhead slam
            swing: { at: 0.633, speed: 1.5 }, // AIGEN: from the step on, the swing plays 1.5x faster than its wind-up
            lungeStart: 0.633,
            lungeDuration: 0.133,
            lungeSpeed: 7.0,
            activeStart: 0.8,
            activeEnd: 0.9,
            recovery: 1.5,
            fadeIn: 0.14,
            severity: 1.6,
        },
        {
            id: "combo2_seq1", // three running strides, then a thrust, from 4 to 6 m
            clip: "GreatswordEliteCombo2Seq1",
            isOpener: true,
            minRange: 4,
            maxRange: 6,
            weight: 0.8,
            nextMoves: ["combo2_seq2"],
            comboChance: 0.75,
            parryable: true,
            damage: 40,
            poiseDamage: 40,
            staminaCost: 28,
            stateDuration: 2.333,
            windupSpeed: 0.85, // AIGEN: the strides and wind-up play slower
            swing: { at: 0.65, speed: 1.4 }, // AIGEN: only the thrust itself plays faster
            lungeStart: 0.133,
            lungeDuration: 0.6,
            lungeSpeed: 6.5, // the strides cover about 3.2 m, and the thrust reaches about 3.5 m from his centre
            activeStart: 0.733, // AIMOD: was 0.8; the charging blade was already through the player
            activeEnd: 0.9,
            comboWindowStart: 1.133,
            fadeIn: 0.14,
            severity: 0.6,
            knockdown: "thrust", // AIMOD: prompt: his thrust knocks Orin down. The sweep then only follows if the thrust was blocked or missed
        },
        {
            id: "combo2_seq2", // sweep as he drags the blade out
            clip: "GreatswordEliteCombo2Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 4.2,
            chainRange: 5.2, // the follow-up only comes when the player is within 5.2 m
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 40,
            poiseDamage: 42,
            staminaCost: 26,
            stateDuration: 1.417, // clip is 2.2 s: cut so the opening is about 1.0 s
            windupSpeed: 0.9, // AIGEN: the wind-up plays a little faster
            swing: { at: 0.433, speed: 1.7 }, // AIGEN: from the step on, the swing plays 1.7x faster than its wind-up
            lungeStart: 0.433,
            lungeDuration: 0.133,
            lungeSpeed: 6.0,
            activeStart: 0.6,
            activeEnd: 0.767,
            recovery: 1.0,
            fadeIn: 0.12,
            severity: 1.2,
        },
        {
            id: "combo3_seq1", // the executioner: raised slam, can't be parried
            clip: "GreatswordEliteCombo3Seq1",
            isOpener: true,
            minRange: 1.5,
            maxRange: 3.5,
            weight: 0.6,
            nextMoves: ["combo3_seq2"],
            comboChance: 0.7,
            freeTurn: true, // AIGEN: the slam steers fully onto the player, with no left offset
            aimOffset: 0,
            parryable: false,
            telegraph: true,
            damage: 55,
            poiseDamage: 60,
            staminaCost: 34,
            stateDuration: 2.25, // clip is 2.667 s: cut so the opening is about 1.5 s
            swing: { at: 0.833, speed: 1.5 }, // AIGEN: from the step on, the swing plays 1.5x faster than its wind-up
            lungeStart: 0.833,
            lungeDuration: 0.133,
            lungeSpeed: 6.5,
            activeStart: 1.0,
            activeEnd: 1.1,
            comboWindowStart: 1.5,
            recovery: 1.5,
            fadeIn: 0.16,
            severity: 1.4,
        },
        {
            id: "combo3_seq2", // rising slash from the floor; only follows a player who rushed in
            clip: "GreatswordEliteCombo3Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 2.8,
            chainRange: 3.4, // from further away the slam leaves its full opening
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 38,
            poiseDamage: 40,
            staminaCost: 26,
            stateDuration: 1.283, // clip is 2.2 s: cut so the opening is about 1.0 s
            windupSpeed: 0.9, // AIGEN: the wind-up plays a little faster
            swing: { at: 0.367, speed: 1.7 }, // AIGEN: from the step on, the swing plays 1.7x faster than its wind-up
            lungeStart: 0.367,
            lungeDuration: 0.133,
            lungeSpeed: 5.5,
            activeStart: 0.533,
            activeEnd: 0.633,
            recovery: 1.0,
            fadeIn: 0.1,
            severity: 1.2,
        },
        {
            id: "combo4_seq1", // quick jab with the handle, for a player who stays glued to him
            clip: "GreatswordEliteCombo4Seq1",
            isOpener: true,
            minRange: 0,
            maxRange: 1.3, // AIMOD: prompt: the hilt strike only comes when the player stands very close, and then only by chance
            closeOnly: true,
            closeChance: 0.6,
            weight: 0.5,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            // AIGEN: no sword hitbox: the pommel and both hands do the hitting. Check the shape with the debug view (])
            hitboxes: [
                { bone: "RightHand", bladeBase: [0, 0.18, -0.05], bladeTip: [0, 0.18, 0.35], radius: 0.16 },
                { bone: "LeftHand", bladeBase: [0, 0.1, 0], bladeTip: [0, 0.1, 0.1], radius: 0.18 },
            ],
            damage: 14,
            poiseDamage: 24,
            staminaCost: 14,
            stateDuration: 0.75, // clip is 1.567 s: cut so the opening is about 0.5 s (strike on frames 14 to 19, then it holds)
            lungeStart: 0.4,
            lungeDuration: 0.133,
            lungeSpeed: 4.5,
            activeStart: 0.467,
            activeEnd: 0.6,
            recovery: 0.5,
            fadeIn: 0.1,
            severity: 1.0,
        },
    ],
};

export default GREATSWORD_ELITE_MOVESET;
