/** AIGEN
 * prompt: add the Veteran Guard, a tougher Guard Knight with a darker tint and the unparryable overhead slam (ANIMATIONS_PLAN.md, Task 2.5)
 * Veteran Guard enemy archetype config:
 * - Guard.glb at 2.2 m, all four combos; the slam glows red and can't be parried
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import GUARD_MOVESET, { GUARD_AI } from "./movesets/guard.js";

export default createEnemyConfig({
    id: "guard_veteran",
    name: "Veteran Guard",
    modelUrl: "./models/Guard/Guard.glb",
    height: 2.2,
    colliderRadius: 0.48,
    groundOffset: 0,
    tint: { multiply: 0.6, hueShift: 0.01, saturationShift: -0.08, lightnessShift: -0.05 },

    stats: {
        maxHealth: 560,
        maxStamina: 320, // AIMOD: doubled so combos aren't cut short by stamina,
        maxPoise: 45,
        maxPosture: 120,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    ai: {
        attackRange: 2.7,
        ...GUARD_AI,
    },

    hitSound: "hitMetal", // AIGEN: full armor
    isBoss: false,
    soulsReward: 0,
    memoriesReward: 240,
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.8 }],
    respawnDelay: 0,
}, GUARD_MOVESET);
