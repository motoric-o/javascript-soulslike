/** AIGEN
 * prompt: fix one interact press triggering several overlapping prompts, such as recovering memories and resting at once
 */

/** Closest Echo or NPC whose interact radius holds the player, or null. */
export function findNearestInteractable(candidates, playerPos) {
    let best = null;
    let bestD = Infinity;
    for (const c of candidates) {
        if (!c || c.present === false) continue; // AIMOD: nor an echo that hasn't appeared yet
        const dx = playerPos.x - c.position.x;
        const dz = playerPos.z - c.position.z;
        const d = dx * dx + dz * dz;
        if (d <= c.interactRadius * c.interactRadius && d < bestD) {
            bestD = d;
            best = c;
        }
    }
    return best;
}
