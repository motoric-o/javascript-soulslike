/** AIGEN
 * prompt: add level and memory-cost rules for raising Vigor, Vitality, Strength and Dexterity
 */
export const MAX_ATTRIBUTE = 40;

export const ATTRIBUTES = [
    { key: "vigor", label: "Vigor", hint: "Raises maximum HP." },
    { key: "vitality", label: "Vitality", hint: "Raises maximum stamina." },
    { key: "strength", label: "Strength", hint: "Raises damage, most of all with heavy weapons." },
    { key: "dexterity", label: "Dexterity", hint: "Raises damage, most of all with light weapons." },
];

/** Level 1 is all four attributes at 10. */
export function getPlayerLevel(levels = {}) {
    return ATTRIBUTES.reduce((sum, a) => sum + (levels[a.key] ?? 10), 0) - 39;
}

/** Memories needed to go from `level` to `level + 1`. */
export function getLevelCost(level) {
    const n = Math.max(0, level - 1);
    return 100 + 35 * n + 5 * n * n;
}

/** Memories needed to go from one set of attributes to a higher one. */
export function getTotalCost(fromLevels, toLevels) {
    let cost = 0;
    for (let level = getPlayerLevel(fromLevels); level < getPlayerLevel(toLevels); level++) cost += getLevelCost(level);
    return cost;
}
