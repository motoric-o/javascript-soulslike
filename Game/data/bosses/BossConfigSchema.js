/** AIGEN
 * prompt: give every boss the same starting rules (never leashes, can't be backstabbed, staggered or pushed, long lock-on range) in one createBossConfig(), so a boss file only lists what is special about it
 * - Order: enemy defaults, then boss defaults, then the moveset, then the boss's own data; ai and behavior merge field by field
 */
import { createEnemyConfig } from "../enemies/EnemyConfigSchema.js";

export const DEFAULT_BOSS_CONFIG = Object.freeze({
    isBoss: true,
    respawnDelay: 0,
    tint: null,
    lockRange: 30, // metres; arenas are wider than the normal 16 m lock-on range

    ai: Object.freeze({
        leashRange: Infinity, // the encounter decides when a fight ends, not the AI
        leashHeight: Infinity,
        pressChance: 0.9,
        passiveMin: 0.5,
        passiveMax: 1.2,
    }),

    behavior: Object.freeze({
        canBeBackstabbed: false,
        canBeStaggered: false,
        knockbackResistance: 1,
    }),
});

/**
 * @param {object} data Boss-specific data, the same fields as createEnemyConfig()
 * @param {object|null} [moveset=null] Optional reusable moveset
 * @returns {object} Normalized config for one boss form
 */
export function createBossConfig(data = {}, moveset = null) {
    return createEnemyConfig({
        ...DEFAULT_BOSS_CONFIG,
        ...data,
        ai: { ...DEFAULT_BOSS_CONFIG.ai, ...(moveset?.ai ?? {}), ...(data.ai ?? {}) },
        behavior: { ...DEFAULT_BOSS_CONFIG.behavior, ...(moveset?.behavior ?? {}), ...(data.behavior ?? {}) },
    }, moveset);
}
