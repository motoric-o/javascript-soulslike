/** AIGEN
 * prompt 1: add level and memory-cost rules for raising Vigor, Vitality, Strength and Dexterity
 * prompt 2: a fifth attribute, Vitality, raises equip load (equipLoad.js) and damage absorption; stamina, which had that name, is Endurance now
 */
export const MAX_ATTRIBUTE = 40;

export const ATTRIBUTES = [
    { key: "vigor", label: "Vigor", hint: "Raises maximum HP." },
    { key: "endurance", label: "Endurance", hint: "Raises maximum stamina." },
    { key: "vitality", label: "Vitality", hint: "Raises equip load and damage absorption." },
    { key: "strength", label: "Strength", hint: "Raises damage, most of all with heavy weapons." },
    { key: "dexterity", label: "Dexterity", hint: "Raises damage, most of all with light weapons." },
];

const ABSORPTION_PER_LEVEL = 0.015; // the share of damage each level of Vitality above 10 takes off, so 45% at the maximum

/** @returns {number} the share of a hit's damage that is absorbed, 0 at level 10 */
export function getDamageAbsorption({ vitality = 10 } = {}) {
    return Math.max(0, vitality - 10) * ABSORPTION_PER_LEVEL;
}

/** For the menus, such as "4.5%" */
export function formatAbsorption(absorption) {
    return `${Number((absorption * 100).toFixed(1))}%`;
}

/** Level 1 is every attribute at 10. */
export function getPlayerLevel(levels = {}) {
    return ATTRIBUTES.reduce((sum, a) => sum + (levels[a.key] ?? 10), 0) - (ATTRIBUTES.length * 10 - 1);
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
