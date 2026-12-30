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
        maxHealth: 140, // AIMOD: was 220; 4 light hits with the +0 straight sword, 3 with both hands
        maxStamina: 240, // the plan's 120, doubled like every other enemy's
        maxPoise: 12, // AIMOD: was 18; every hit staggers him, even a weak one
        maxPosture: 150, // AIMOD: was 60; normal hits kill him first, only a parry breaks it
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    behavior: {
        staggerDuration: 0.7, // AIGEN: default 0.45; longer than the gap between two light swings, so he can't swing back in the middle of a combo
    },

    isBoss: false,
    climbsLadders: true, // AIGEN: climbs ladders after the player
    soulsReward: 0,
    memoriesReward: 90,
    // AIMOD: + bolts, which are limited and only come from loot
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.3 }, { itemId: "bolt", qty: 2, chance: 0.3 }],
    respawnDelay: 0,

    ai: {
        attackRange: 2.0,
        chaseSpeed: 5.2,
        chargeSpeed: 6.0,
        attackCooldown: 1.0, // the plan said 0.5; the other enemies' pauses were all lengthened after play-testing
    },
}, BANDIT_MOVESET);
