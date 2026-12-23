/** AIGEN
 * prompt: give every boss the same starting rules (never leashes, can't be backstabbed, staggered or pushed, long lock-on range) in one createBossConfig(), so a boss file only lists what is special about it
 * prompt 2: a boss can have health phases that change its moves, damage, AI values and clips; warn about mistakes in them
 * prompt 3: one parry no longer stuns a boss, it only takes posture; warn when every opener has a cooldown
 * - Order: enemy defaults, then boss defaults, then the moveset, then the boss's own data; ai and behavior merge field by field
 */
import { createEnemyConfig } from "../enemies/EnemyConfigSchema.js";

export const DEFAULT_BOSS_CONFIG = Object.freeze({
    isBoss: true,
    respawnDelay: 0,
    tint: null,
    changeAt: null, // AIGEN: share of max HP at which this form turns into the next one, alive; null: it changes when it dies. Ignored for the last form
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
        parryPostureDamage: 80,
    }),
});

/**
 * phases (optional), in falling order of `at`. Enemy.setPhase() applies one over the form's own config:
 *   { at: 0.5, moves: ["id"], damage: 1.15, stamina: 1.5, ai: {}, behavior: {}, animations: {}, transition: { clip, duration } }
 * - at: share of max HP where the phase begins; the first phase uses 1
 * - moves: ids from the form's single attacks list; leave it out to allow all of them
 * - damage: multiplier on every hit; stamina: multiplier on max stamina; transition: a clip played with the boss untouchable; leave it out to switch at once
 * - A move's own defaults (comboChance, maxRange) are fixed when the config is made, so a phase's ai or behavior doesn't change them
 *
 * @param {object} data Boss-specific data, the same fields as createEnemyConfig()
 * @param {object|null} [moveset=null] Optional reusable moveset
 * @returns {object} Normalized config for one boss form
 */
export function createBossConfig(data = {}, moveset = null) {
    const config = createEnemyConfig({
        ...DEFAULT_BOSS_CONFIG,
        ...data,
        ai: { ...DEFAULT_BOSS_CONFIG.ai, ...(moveset?.ai ?? {}), ...(data.ai ?? {}) },
        behavior: { ...DEFAULT_BOSS_CONFIG.behavior, ...(moveset?.behavior ?? {}), ...(data.behavior ?? {}) },
    }, moveset);
    warnAboutPhases(config);
    return config;
}

function warnAboutPhases(config) {
    // a boss without phases is checked as one phase with every move
    (config.phases ?? [{}]).forEach((phase, i) => {
        const label = `[BossConfig] ${config.id}, phase ${i + 1}:`;
        for (const id of phase.moves ?? []) {
            if (!config.attacks.some((move) => move.id === id)) console.warn(`${label} unknown move "${id}"`);
        }
        const moves = phase.moves ? config.attacks.filter((move) => phase.moves.includes(move.id)) : config.attacks;
        // rear and close-only moves are never picked from a normal distance
        const openers = moves.filter((move) => move.isOpener && move.rearAngle == null && !move.closeOnly);
        if (openers.length === 0) {
            console.warn(`${label} no opener, so the boss can't start an attack`);
        } else if (openers.every((move) => move.cooldown > 0)) {
            console.warn(`${label} every opener has a cooldown, so the boss can run out of attacks`);
        }
    });
}
