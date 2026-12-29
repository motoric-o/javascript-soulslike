/** AIGEN
 * prompt 1: the King, first form of the final boss: the First Remnant's basic greatsword moves, with longer pauses, plus the grab
 * prompt 2: use Geron's grab for the King instead of the First Remnant's
 * prompt 3: play every clip at its own speed, like the other bosses. He is easier to read because of his longer recoveries and pauses, not slower swings
 * prompt 4: blend his two combos like the First Remnant's, but keep the time between the hits, so only the wind-up of the second hit is slower
 * prompt 5: he is too simple of a boss, so he also gets the First Remnant's far leap, combo D (one-handed chop, double spin) and combo E (left swing, right swing, chop)
 * - Same rig and sword as the First Remnant, so its clips, hitboxes and weapon fit are reused. Numbers are changed here, never in first_remnant.js
 * - No burst, no rolls, no player moves: those are what makes the second form feel different
 * - The grab is Geron's: he catches the player by the throat with his free hand and slams them down
 */
import { FIGHT_ATTACKS, FIRST_REMNANT_ATTACKS, FIRST_REMNANT_MOVESET } from "./first_remnant.js";
import { at, GERON_PHASE2_ATTACKS } from "./geron.js"; // AIMOD: + at

const DAMAGE = 1.35; // AIMOD: 0.9 to 1.1 to 1.35, because he hit too softly; his grab has its own numbers
const GRAB_DAMAGE = [34, 61]; // AIGEN: per hit, half of a level 10 player's health
const EXTRA_RECOVERY = 0.3; // seconds

/** AIMOD
 * prompt: add some of the First Remnant's combos to the King; moves picks the list a move is copied from
 */
function withPauses(id, changes = {}, moves = FIRST_REMNANT_ATTACKS) {
    const move = moves.find((m) => m.id === id);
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
    /** AIGEN
     * prompt: blend his combos like the First Remnant's, but keep the timings the same as before, with delays
     * The first hit hands over sooner, the second fades in longer, and its slower wind-up fills the time that saves (see FLOW in geron.js)
     */
    withPauses("combo2_seq1", { comboWindowStart: at(31) }),
    withPauses("combo2_seq2", { fadeIn: 0.25, windupSpeed: 0.6, swing: { at: at(8), speed: 1 } }),
    withPauses("combo3_seq1", { comboWindowStart: at(32.5) }),
    withPauses("combo3_seq2", { clipStart: at(5), fadeIn: 0.55, windupSpeed: 0.595, swing: { at: at(16), speed: 1 } }),
    /** AIGEN
     * prompt: add the First Remnant's far leap, d_chop and e_sweep, because the King is too simple
     * Combo E starts like his left swing into right swing, so the player can't tell yet whether the chop follows.
     */
    ...["e_sweep", "e_return", "e_chop", "d_chop", "d_spin", "far_leap"].map((id) => withPauses(id, {}, FIGHT_ATTACKS)),
    withPauses("combo4_seq1", { weight: 1.0 }),
    withPauses("turn_sweep", { rearChance: 0.35 }),
    // at the clip's own speed: the paired clips start from its catch pose
    { ...geronGrab, cooldown: 16, lungeHome: { ...geronGrab.lungeHome, standoff: REACH - 0.2 }, grab: { ...geronGrab.grab, distance: REACH, hits: geronGrab.grab.hits.map((hit, i) => ({ ...hit, damage: GRAB_DAMAGE[i] })) } }, // AIMOD: + its own damage and distance
];

export const KING_MOVESET = { ...FIRST_REMNANT_MOVESET, attacks: KING_ATTACKS };

export default KING_MOVESET;
