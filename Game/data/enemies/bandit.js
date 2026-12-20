/** AIGEN
 * prompt: add the Bandit, a weak knife fighter whose combos lock the player once the first hit lands (ANIMATIONS_PLAN.md, Task 2.3)
 * Bandit enemy archetype config:
 * - Bandit.glb at 2.1 m, untinted, with the dagger and BANDIT_MOVESET from movesets/bandit.js
 * - Low health and poise: he dies and staggers quickly, but one mistake costs the whole combo
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import { BANDIT_MOVESET } from "./movesets/bandit.js";

export default createEnemyConfig({
    id: "bandit",
    name: "Bandit",
    modelUrl: "./models/Bandit/Bandit.glb",
    height: 2.1,
    colliderRadius: 0.48,
    groundOffset: 0,
    tint: { multiply: 1, hueShift: 0, saturationShift: 0, lightnessShift: 0 },

    stats: {
        maxHealth: 220,
        maxStamina: 240, // the plan's 120, doubled like every other enemy's
        maxPoise: 18,
        maxPosture: 60,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    isBoss: false,
    soulsReward: 0,
    memoriesReward: 90,
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.3 }],
    respawnDelay: 0,

    ai: {
        attackRange: 2.0,
        chaseSpeed: 5.2,
        chargeSpeed: 6.0,
        attackCooldown: 1.0, // the plan said 0.5; the other enemies' pauses were all lengthened after play-testing
    },
}, BANDIT_MOVESET);
