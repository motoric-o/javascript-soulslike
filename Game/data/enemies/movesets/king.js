/** AIGEN
 * prompt 1: the King, first form of the final boss: the First Remnant's basic greatsword moves, with longer pauses, plus the grab
 * prompt 2: use Geron's grab for the King instead of the First Remnant's
 * prompt 3: play every clip at its own speed, like the other bosses. He is easier to read because of his longer recoveries and pauses, not slower swings
 * - Same rig and sword as the First Remnant, so its clips, hitboxes and weapon fit are reused. Numbers are changed here, never in first_remnant.js
 * - No burst, no rolls, no player moves: those are what makes the second form feel different
 * - The grab is Geron's: he catches the player by the throat with his free hand and slams them down
 */
import { FIRST_REMNANT_ATTACKS, FIRST_REMNANT_MOVESET } from "./first_remnant.js";
import { GERON_PHASE2_ATTACKS } from "./geron.js";

const DAMAGE = 1.35; // AIMOD: 0.9 to 1.1 to 1.35, because he hit too softly; his grab has its own numbers
const GRAB_DAMAGE = [34, 61]; // AIGEN: per hit, half of a level 10 player's health
const EXTRA_RECOVERY = 0.3; // seconds

function withPauses(id, changes = {}) {
    const move = FIRST_REMNANT_ATTACKS.find((m) => m.id === id);
    return {
        ...move,
        damage: Math.round((move.damage ?? 0) * DAMAGE),
        recovery: move.recovery + EXTRA_RECOVERY,
        ...changes,
    };
}

const geronGrab = GERON_PHASE2_ATTACKS.find((m) => m.id === "grab"); // AIGEN

const REACH = 1.5; // AIGEN: his arm is longer than Geron's, so the throat is this far from him

export const KING_ATTACKS = [
    withPauses("combo2_seq1"),
    withPauses("combo2_seq2"),
    withPauses("combo3_seq1"),
    withPauses("combo3_seq2"),
    withPauses("combo4_seq1", { weight: 1.0 }),
    withPauses("turn_sweep", { rearChance: 0.35 }),
    // at the clip's own speed: the paired clips start from its catch pose
    { ...geronGrab, cooldown: 16, lungeHome: { ...geronGrab.lungeHome, standoff: REACH - 0.2 }, grab: { ...geronGrab.grab, distance: REACH, hits: geronGrab.grab.hits.map((hit, i) => ({ ...hit, damage: GRAB_DAMAGE[i] })) } }, // AIMOD: + its own damage and distance
];

export const KING_MOVESET = { ...FIRST_REMNANT_MOVESET, attacks: KING_ATTACKS };

export default KING_MOVESET;
