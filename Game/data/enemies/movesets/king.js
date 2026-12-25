/** AIGEN
 * prompt 1: the King, first form of the final boss: the First Remnant's basic greatsword moves, slower and clearer, plus the grab
 * prompt 2: use Geron's grab for the King instead of the First Remnant's
 * - Same rig and sword as the First Remnant, so its clips, hitboxes and weapon fit are reused. Numbers are changed here, never in first_remnant.js
 * - No burst, no rolls, no player moves: those are what makes the second form feel different
 * - The grab is Geron's: he catches the player by the throat with his free hand and slams them down
 */
import { FIRST_REMNANT_ATTACKS, FIRST_REMNANT_MOVESET } from "./first_remnant.js";
import { GERON_PHASE2_ATTACKS } from "./geron.js";

const WINDUP = 0.85; // of the First Remnant's speed
const SWING = 0.7;
const DAMAGE = 1.35; // AIMOD: 0.9 to 1.1 to 1.35, because he hit too softly; his grab has its own numbers
const GRAB_DAMAGE = [34, 61]; // AIGEN: per hit, half of a level 10 player's health
const EXTRA_RECOVERY = 0.3; // seconds

function slower(id, changes = {}) {
    const move = FIRST_REMNANT_ATTACKS.find((m) => m.id === id);
    return {
        ...move,
        windupSpeed: (move.windupSpeed ?? 1) * WINDUP,
        swing: move.swing ? { at: move.swing.at, speed: move.swing.speed * SWING } : null,
        damage: Math.round((move.damage ?? 0) * DAMAGE),
        recovery: move.recovery + EXTRA_RECOVERY,
        ...changes,
    };
}

const geronGrab = GERON_PHASE2_ATTACKS.find((m) => m.id === "grab"); // AIGEN

export const KING_ATTACKS = [
    slower("combo2_seq1"),
    slower("combo2_seq2"),
    slower("combo3_seq1"),
    slower("combo3_seq2"),
    slower("combo4_seq1", { weight: 1.0 }),
    slower("turn_sweep", { rearChance: 0.35 }),
    // at the clip's own speed: the paired clips start from its catch pose
    { ...geronGrab, cooldown: 16, grab: { ...geronGrab.grab, hits: geronGrab.grab.hits.map((hit, i) => ({ ...hit, damage: GRAB_DAMAGE[i] })) } }, // AIMOD: + its own damage
];

export const KING_MOVESET = { ...FIRST_REMNANT_MOVESET, attacks: KING_ATTACKS };

export default KING_MOVESET;
