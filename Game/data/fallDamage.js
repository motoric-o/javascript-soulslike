/** AIGEN
 * prompt: fall damage by height, as a share of max health: nothing under 6 m, a hard landing without damage from 6 m, about 17% at 9 m, about 67% at 18 m, death from 24 m
 */
const HARD_FROM = 6; // metres from which he lands hard; the damage line starts here too
const HURTS_FROM = 9;
const DEADLY_FROM = 24;
const TOLERANCE = 0.1; // the map's floors are exactly 9 m apart, and a landing is never measured that exactly

/** @returns {number} the share of max health a fall of this height costs, 0 to 1 */
export function fallDamageShare(height) {
    if (height + TOLERANCE < HURTS_FROM) return 0;
    if (height + TOLERANCE >= DEADLY_FROM) return 1;
    return Math.min(1, (height - HARD_FROM) / (DEADLY_FROM - HARD_FROM));
}

/** @returns {"soft" | "hard" | "deadly"} */
export function landingKind(height) {
    if (height + TOLERANCE >= DEADLY_FROM) return "deadly";
    return height + TOLERANCE >= HARD_FROM ? "hard" : "soft";
}
