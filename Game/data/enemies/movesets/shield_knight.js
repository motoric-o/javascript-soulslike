/** AIGEN
 * prompt: add a shield knight moveset: the Hollow Knight's sword attacks plus a shield bash that matches the player's kite_shield_bash
 * Reusable Shield Knight moveset:
 * - Sword attacks and the straight sword model of the Hollow Knight
 * - shield_bash: clip ShieldBash with its own hitbox on the LeftHand. It has no i-frames: an enemy bash that ignores hits during the thrust would feel unfair
 */
import { SWORD_KNIGHT_MOVESET, STRAIGHT_SWORD_WEAPON } from "./sword_knight.js";

export const SHIELD_KNIGHT_MOVESET = {
    animations: { ...SWORD_KNIGHT_MOVESET.animations },
    weapon: { ...STRAIGHT_SWORD_WEAPON },

    attacks: [
        ...SWORD_KNIGHT_MOVESET.attacks,
        {
            id: "shield_bash",
            clip: "ShieldBash",
            isOpener: true,
            minRange: 0,
            maxRange: 2.0,
            weight: 0.25,
            nextMoves: [],
            comboChance: 0,
            parryable: true,
            damage: 14,
            poiseDamage: 40,
            staminaCost: 28,
            stateDuration: 1.15,
            lungeStart: 0.28,
            lungeDuration: 0.20,
            lungeSpeed: 6,
            activeStart: 0.32,
            activeEnd: 0.52,
            fadeIn: 0.1,
            severity: 1.2,
            hitbox: {
                bone: "LeftHand",
                bladeBase: [0.15, 0.1, 0.42],
                bladeTip: [0.15, 0.1, -0.2],
                radius: 0.25,
            },
        },
    ],
};

export default SHIELD_KNIGHT_MOVESET;
