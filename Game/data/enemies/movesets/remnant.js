/** AIGEN
 * prompt: add the Remnant's own moveset from the timing sheet in ANIMATIONS_PLAN.md: a feral frenzy of claws, a pounce, a scramble to his right and a lash-out for players beside or behind him (Task 2.9)
 * Remnant moveset:
 * - Clips come from Remnant.glb (RemnantCombo<N>Seq<N>); times are the sheet's frames divided by 30
 * - No weapon: every move has its own hitbox on the hands (0.35 m long before his size is applied, radius 0.3), no sword and no glow
 * - combo1_seq1 has chainOnHit: a landed claw makes the second claw certain. maxPerCombo 2 keeps a frenzy at 3 or 5 hits
 * - No windup: the clips have their own tells (the crouch before the pounce, both arms rising before the slam)
 * - stateDuration is cut short on the last move of a combo, so that (stateDuration - activeEnd) + RECOVER equals the
 *   wanted opening (recovery)
 */
import { SWORD_KNIGHT_MOVESET } from "./sword_knight.js";

/** AIGEN
 * prompt: a claw hitbox along the hand, from the palm to just past the fingertips
 * The hand bone runs along its local Y (the sword grip sits at y 0.18), so the capsule is 0.35 m long with a 0.3 m radius (was 0.25 and 0.14: it barely hit the player; then 0.26, before he grew to 2.5 m)
 */
const LEFT_CLAW = { bone: "LeftHand", bladeBase: [0, 0.05, 0], bladeTip: [0, 0.4, 0], radius: 0.3 };
const RIGHT_CLAW = { bone: "RightHand", bladeBase: [0, 0.05, 0], bladeTip: [0, 0.4, 0], radius: 0.3 };

/** AIGEN
 * prompt 1: the claws missed a player who walks backwards: he closes in from the first frame of the move and is 1.1 m away when the claw goes live
 * prompt 2: he homed so much that nobody could run away from him: his steps are slower than a sprint now (max was 7.5)
 * prompt 3: the homing made his feet slide: he only closes in during the step of the clip itself (no `from`), and slower. He is bigger instead, so the claws reach
 * max is in m/s: the player jogs at 4.3 and sprints at 6.7
 */
const HOMING = { standoff: 1.25, max: 3.5 };

export const REMNANT_MOVESET = {
    animations: { ...SWORD_KNIGHT_MOVESET.animations, idle: "RemnantIdle", jog: "RemnantRun" },

    weapon: null, // he lost his sword: every move below carries its own hitbox

    attacks: [
        {
            id: "combo1_seq1", // quick left claw
            clip: "RemnantCombo1Seq1",
            isOpener: true,
            minRange: 0,
            maxRange: 2.3, // AIMOD: was 1.9; he is bigger and reaches further
            weight: 1.0,
            nextMoves: ["combo1_seq2"],
            comboChance: 0.85,
            chainOnHit: true,
            maxPerCombo: 2,
            parryable: true,
            hitboxes: [LEFT_CLAW],
            hitboxDelay: 0.15, // the claw is only 2 frames of active time
            damage: 11,
            poiseDamage: 12,
            staminaCost: 10,
            stateDuration: 1.2,
            swing: { at: 0.3, speed: 1.25 }, // AIGEN: the arms swing 1.25x faster from here
            lungeStart: 0.333,
            lungeDuration: 0.25, // AIMOD: now lasts through the hit, so the step keeps closing on a player walking backwards
            lungeHome: HOMING, // AIGEN: prompt: he keeps closing on a player who walks backwards
            lungeSpeed: 3.5,
            activeStart: 0.467,
            activeEnd: 0.533,
            comboWindowStart: 0.633,
            fadeIn: 0.1,
            severity: 0.15,
        },
        {
            id: "combo1_seq2", // quick right claw, then the slam or another round
            clip: "RemnantCombo1Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 2.3, // AIMOD: was 1.9; he is bigger and reaches further
            weight: 1.0,
            nextMoves: ["combo1_seq3", "combo1_seq1"],
            comboChance: 0.95,
            parryable: true,
            hitboxes: [RIGHT_CLAW],
            hitboxDelay: 0.15,
            damage: 11,
            poiseDamage: 12,
            staminaCost: 10,
            stateDuration: 1.133,
            swing: { at: 0.05, speed: 1.25 }, // AIGEN: the arms swing 1.25x faster from here
            lungeStart: 0.067,
            lungeDuration: 0.2, // AIMOD: now lasts through the hit, so the step keeps closing on a player walking backwards
            lungeHome: HOMING, // AIGEN: prompt: he keeps closing on a player who walks backwards
            lungeSpeed: 3.0,
            activeStart: 0.167,
            activeEnd: 0.233,
            comboWindowStart: 0.5, // later, so the faster clip still leaves 0.65 s before the next hit
            fadeIn: 0.06,
            severity: 0.15,
        },
        {
            id: "combo1_seq3", // both arms go up, then slam down
            clip: "RemnantCombo1Seq3",
            isOpener: false,
            minRange: 0,
            maxRange: 2.5, // AIMOD: was 2.0; he is bigger and reaches further
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            hitboxes: [LEFT_CLAW, RIGHT_CLAW],
            damage: 24,
            poiseDamage: 30,
            staminaCost: 20,
            stateDuration: 1.417, // clip is 1.833 s: cut so the opening is about 1.0 s
            swing: { at: 0.5, speed: 1.3 }, // AIGEN: the arms swing 1.3x faster from here
            lungeStart: 0.533,
            lungeDuration: 0.3, // AIMOD: now lasts through the hit, so the step keeps closing on a player walking backwards
            lungeHome: HOMING, // AIGEN: prompt: he keeps closing on a player who walks backwards
            lungeSpeed: 3.5,
            activeStart: 0.667,
            activeEnd: 0.767,
            recovery: 1.0,
            fadeIn: 0.1,
            severity: 1.2,
        },
        {
            id: "combo2_seq1", // drops to all fours, then leaps from 3.5 to 5.5 m
            clip: "RemnantCombo2Seq1",
            isOpener: true,
            minRange: 3.5,
            maxRange: 5.5,
            weight: 0.8,
            nextMoves: ["combo2_seq2"],
            comboChance: 0.7,
            parryable: true,
            hitboxes: [LEFT_CLAW, RIGHT_CLAW],
            damage: 20,
            poiseDamage: 22,
            staminaCost: 22,
            stateDuration: 1.817, // clip is 2.133 s: cut so the opening is about 1.3 s when the claw doesn't follow
            swing: { at: 0.5, speed: 1.35 }, // AIGEN: the arms swing 1.35x faster from here
            lungeStart: 0.533, // the leap
            lungeDuration: 0.333,
            lungeSpeed: 19.0, // about 5.2 m (was 12, 3.3 m); a first guess: check it against the 3.5 to 5.5 m range
            activeStart: 0.667, // AIMOD: was 0.8, after the claws had already passed a player closer than 4.5 m
            activeEnd: 0.867,
            comboWindowStart: 1.2, // later, so the faster clip still leaves 0.65 s between the pounce and the claw
            recovery: 1.3,
            fadeIn: 0.12,
            severity: 0.5,
        },
        {
            id: "combo2_seq2", // claws upward as he lands
            clip: "RemnantCombo2Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 2.6,
            chainRange: 3.4, // the claw only follows a player who stayed within 3.4 m
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            hitboxes: [RIGHT_CLAW],
            damage: 16,
            poiseDamage: 18,
            staminaCost: 14,
            stateDuration: 1.017, // clip is 2.133 s: cut so the opening is about 0.8 s
            windupSpeed: 0.75, // AIGEN: prompt: a slightly longer wind-up (about 0.13 s more), because the claw after the pounce was barely dodgeable
            swing: { at: 0.4, speed: 1.3 }, // AIGEN: the arms swing 1.3x faster from here
            lungeStart: 0.433,
            lungeDuration: 0.2, // AIMOD: now lasts through the hit, so the step keeps closing on a player walking backwards
            lungeHome: HOMING, // AIGEN: prompt: he keeps closing on a player who walks backwards
            lungeSpeed: 3.5,
            activeStart: 0.467,
            activeEnd: 0.567,
            recovery: 0.8,
            fadeIn: 0.08,
            severity: 0.9,
        },
        {
            id: "combo3_seq1", // low swipe while scurrying to his right
            clip: "RemnantCombo3Seq1",
            isOpener: true,
            minRange: 0,
            maxRange: 2.4,
            weight: 0.5,
            nextMoves: ["combo3_seq2"],
            comboChance: 0.8,
            parryable: true,
            hitboxes: [RIGHT_CLAW],
            damage: 14,
            poiseDamage: 16,
            staminaCost: 14,
            stateDuration: 1.467,
            swing: { at: 0.1, speed: 1.25 }, // AIGEN: the arms swing 1.25x faster from here
            lungeStart: 0.133,
            lungeDuration: 0.333,
            lungeSpeed: 5.5, // about 1.5 m
            lungeAngle: 70, // always starts to his right, so it can be learned
            lungeHome: HOMING, // AIGEN: prompt: the scramble also keeps up with a player who walks backwards
            lungeAngleEnd: 10, // AIGEN: prompt: and curves in toward the player, so the scramble ends beside them and the swipe lands (it ended too far to the side and never hit)
            activeStart: 0.5,
            activeEnd: 0.567,
            comboWindowStart: 0.867, // later, so the faster clip still leaves 0.65 s before the backhand
            fadeIn: 0.1,
            severity: 0.3,
        },
        {
            id: "combo3_seq2", // backhand claw back toward the player
            clip: "RemnantCombo3Seq2",
            isOpener: false,
            minRange: 0,
            maxRange: 2.4,
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            hitboxes: [LEFT_CLAW],
            damage: 16,
            poiseDamage: 18,
            staminaCost: 14,
            stateDuration: 0.917, // clip is 1.4 s: cut so the opening is about 0.7 s
            windupSpeed: 0.7, // AIGEN: prompt: the same slightly longer wind-up as combo2_seq2 (about 0.13 s more), so the backhand can be dodged
            swing: { at: 0.3, speed: 1.25 }, // AIGEN: the arms swing 1.25x faster from here
            lungeStart: 0.333,
            lungeDuration: 0.3, // AIMOD: now lasts through the hit, so the step keeps closing on a player walking backwards
            lungeHome: HOMING, // AIGEN: prompt: he keeps closing on a player who walks backwards
            lungeSpeed: 3.0,
            activeStart: 0.4, // AIMOD: was 0.467 to 0.567; the claw passes the player at 0.39 to 0.47
            activeEnd: 0.5,
            recovery: 0.7,
            fadeIn: 0.08,
            severity: 0.9,
        },
        {
            id: "combo4_seq1", // thrashes both arms all around him, for a player beside or behind
            clip: "RemnantCombo4Seq1",
            isOpener: true,
            rearAngle: 60,
            rearChance: 0.5,
            minRange: 0,
            maxRange: 1.8, // AIMOD: was 2.0, then 1.4, as far as his arms reached; he is bigger now
            weight: 1.0,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            hitboxes: [LEFT_CLAW, RIGHT_CLAW],
            damage: 18,
            poiseDamage: 20,
            staminaCost: 18,
            stateDuration: 1.15, // clip is 1.767 s: cut so the opening is about 0.7 s
            swing: { at: 0.4, speed: 1.3 }, // AIGEN: the arms swing 1.3x faster from here
            lungeStart: 0,
            lungeDuration: 0,
            lungeSpeed: 0, // no step: he ends facing the way he started
            activeStart: 0.467,
            activeEnd: 0.8,
            recovery: 0.7,
            fadeIn: 0.1,
            severity: 1.0,
        },
    ],
};

export default REMNANT_MOVESET;
