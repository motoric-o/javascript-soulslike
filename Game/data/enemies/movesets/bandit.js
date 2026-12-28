/** AIGEN
 * prompt: add the Bandit's own knife moveset from the timing sheet in ANIMATIONS_PLAN.md: a stun-locking flurry, a leaping stab and rip, and a shoulder shove into an overhead stab (Task 2.2)
 * Bandit moveset:
 * - Clips come from Bandit.glb (BanditCombo<N>Seq<N>); times are the sheet's frames divided by 30
 * - Combos 1 and 2 are a stun-lock: chainOnHit makes the next hit certain once one lands. The gap between two hits is
 *   comboWindowStart - activeStart of one move + activeStart of the next, and must stay at 0.40 s or less, because a hit
 *   locks the player for 0.45 s. Never add swing, windupSpeed, windup or hold to those moves without checking it again
 * - The last hit of every combo pushes the player away and leaves him open for about a second (recovery)
 * - stateDuration is cut short on the last move of a combo, so that (stateDuration - activeEnd) + RECOVER equals recovery
 */
import { SWORD_KNIGHT_MOVESET } from "./sword_knight.js";

/** AIGEN
 * prompt 1: fit the dagger the way it was posed in Blender: grip centre in the fist, blade along the hand's -Z, guard across the hand
 * prompt 2: make the dagger a tiny bit bigger (0.65 to 0.75) as a small buff, with the hitbox lengthened to match
 * The model runs along its local Y: guard at about 0.12, tip at 0.60, so at 0.75 the blade spans z -0.09 to -0.45
 */
const DAGGER_WEAPON = {
    bone: "RightHand",
    weight: 1.5, // AIGEN: pitch of the sound when it hits the ground
    modelUrl: "/models/Items/Dagger/Dagger.glb",
    attachConfig: {
        bone: "RightHand",
        position: [0, 0.18, 0],
        rotation: [0, -Math.PI / 2, Math.PI / 2],
        scale: 0.75,
    },
    bladeBase: [0, 0.18, -0.05],
    bladeTip: [0, 0.18, -0.48], // the tip, plus 3 cm
    radius: 0.12, // the knife is short, so the swept hitbox is kinder to him than the blade
};

/** AIGEN
 * prompt: the shove hits with the left shoulder, not the knife
 * From the shoulder joint down the upper arm
 */
const LEFT_SHOULDER = { bone: "LeftUpperArm", bladeBase: [0, 0, 0], bladeTip: [0, 0.25, 0], radius: 0.24 };

/** AIGEN
 * prompt: the knife is short, so his steps close in on a player who backs away or was pushed by the last hit (the same lungeHome the Remnant uses)
 * standoff is knife distance: any closer and the bodies touch and the knife goes right through the player.
 * lungeSpeed is low on purpose, because it is the least he steps even when he is already close enough
 */
const SLASH_STEP = { standoff: 1.2, max: 6.5, from: 0 };
const STAB_STEP = { standoff: 1.4, max: 6.5, from: 0 };

export const BANDIT_MOVESET = {
    animations: { ...SWORD_KNIGHT_MOVESET.animations },

    weapon: DAGGER_WEAPON,

    attacks: [
        {
            id: "combo1_seq1", // quick slash to his left
            clip: "BanditCombo1Seq1",
            isOpener: true,
            minRange: 0,
            maxRange: 1.8,
            weight: 1.0,
            nextMoves: ["combo1_seq2"],
            comboChance: 0.7,
            chainOnHit: true,
            parryable: true,
            damage: 10,
            poiseDamage: 12,
            staminaCost: 12,
            stateDuration: 1.2,
            lungeStart: 0.3,
            lungeDuration: 0.167, // lasts through the hit
            lungeSpeed: 1.0,
            lungeHome: SLASH_STEP,
            activeStart: 0.4,
            activeEnd: 0.467,
            comboWindowStart: 0.6,
            fadeIn: 0.1,
            severity: 0.15,
        },
        {
            id: "combo1_seq2", // backhand straight back across
            clip: "BanditCombo1Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 1.8,
            weight: 1.0,
            nextMoves: ["combo1_seq3"],
            comboChance: 0.7,
            chainOnHit: true,
            parryable: true,
            damage: 10,
            poiseDamage: 12,
            staminaCost: 10,
            stateDuration: 1.067,
            lungeStart: 0.1,
            lungeDuration: 0.133,
            lungeSpeed: 0.5,
            lungeHome: SLASH_STEP,
            activeStart: 0.167,
            activeEnd: 0.233,
            comboWindowStart: 0.367,
            fadeIn: 0.05,
            severity: 0.15,
        },
        {
            id: "combo1_seq3", // full-body stab that shoves the player away, then he slumps
            clip: "BanditCombo1Seq3",
            isOpener: false,
            minRange: 0,
            maxRange: 2.0,
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 14,
            poiseDamage: 18,
            staminaCost: 14,
            stateDuration: 1.117, // clip is 1.467 s: cut so the opening is about 1.2 s
            lungeStart: 0.067,
            lungeDuration: 0.167,
            lungeSpeed: 1.5,
            lungeHome: STAB_STEP,
            activeStart: 0.167,
            activeEnd: 0.267,
            aimOffset: 0.1, // a stab goes almost straight ahead
            recovery: 1.2,
            fadeIn: 0.05,
            severity: 1.0,
        },
        {
            id: "combo2_seq1", // crouches, leaps low and stabs as he lands, from 3 to 5 m
            clip: "BanditCombo2Seq1",
            isOpener: true,
            minRange: 3.0,
            maxRange: 5.0,
            weight: 0.7,
            nextMoves: ["combo2_seq2"],
            comboChance: 0.7,
            chainOnHit: true,
            parryable: true,
            damage: 12,
            poiseDamage: 14,
            staminaCost: 18,
            stateDuration: 1.533,
            lungeStart: 0.233,
            lungeDuration: 0.3,
            lungeSpeed: 6.0,
            lungeHome: { standoff: 1.3, max: 15, from: 0.233 }, // the leap covers as much as it needs; he never slides during the crouch
            activeStart: 0.5,
            activeEnd: 0.6,
            comboWindowStart: 0.7,
            aimOffset: 0.1,
            fadeIn: 0.1,
            severity: 0.15,
        },
        {
            id: "combo2_seq2", // rips the knife out sideways and staggers back
            clip: "BanditCombo2Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 1.8,
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 14,
            poiseDamage: 16,
            staminaCost: 12,
            stateDuration: 0.883, // clip is 1.267 s: cut so the opening is about 1.0 s
            lungeStart: 0,
            lungeDuration: 0.167,
            lungeSpeed: 0, // the step below does all the work
            lungeHome: { standoff: 0.95, max: 6.5, from: 0 }, // the rip only reaches about 1.1 m: any further out and it misses a locked player
            activeStart: 0.167,
            activeEnd: 0.233,
            recovery: 1.0,
            fadeIn: 0.05,
            severity: 0.9,
        },
        {
            id: "combo3_seq1", // left shoulder shove: little damage, but it drains a blocking player's stamina
            clip: "BanditCombo3Seq1",
            isOpener: true,
            minRange: 0,
            maxRange: 1.6,
            weight: 0.4,
            nextMoves: ["combo3_seq2"],
            comboChance: 0.7,
            parryable: true,
            hitbox: LEFT_SHOULDER,
            damage: 6,
            poiseDamage: 60,
            staminaCost: 14,
            stateDuration: 1.4,
            lungeStart: 0.233,
            lungeDuration: 0.267,
            lungeSpeed: 2.0,
            lungeHome: { standoff: 0.95, max: 6.5, from: 0.233 },
            activeStart: 0.4,
            activeEnd: 0.5,
            comboWindowStart: 0.667,
            aimOffset: 0,
            fadeIn: 0.1,
            severity: 0.3,
        },
        {
            id: "combo3_seq2", // rears up, hangs for a moment, then stabs down
            clip: "BanditCombo3Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 2.0,
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 18,
            poiseDamage: 20,
            staminaCost: 16,
            stateDuration: 1.217, // clip is 1.6 s: cut so the opening is about 0.9 s
            lungeStart: 0.5,
            lungeDuration: 0.167,
            lungeSpeed: 1.0,
            lungeHome: { standoff: 1.2, max: 6.5, from: 0.5 },
            activeStart: 0.6,
            activeEnd: 0.667,
            aimOffset: 0.1,
            recovery: 0.9,
            fadeIn: 0.08,
            severity: 1.0,
        },
    ],
};

export default BANDIT_MOVESET;
