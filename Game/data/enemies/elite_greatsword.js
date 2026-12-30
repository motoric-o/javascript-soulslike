/** AIGEN
 * prompt 1: add the greatsword elite, a tall slow bruiser, a glowing unparryable overhead and guaranteed shards
 * prompt 2: move the elite to the Guard model at 2.5 m with its own moveset: held attacks, a charge, the executioner combo and a hilt strike
 * Elite Greatsword enemy archetype config:
 * - Guard model at 2.5 m with a darker, slightly red tint
 * - GREATSWORD_ELITE_MOVESET; keep it out of passages lower than 2.5 m (the L07 to L08 passage near x 260, z -39 was checked for 2.4 m)
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import GREATSWORD_ELITE_MOVESET from "./movesets/greatsword_elite.js";

export default createEnemyConfig({
    id: "elite_greatsword",
    name: "Greatsword Knight",
    modelUrl: "./models/Guard/Guard.glb",
    height: 2.5, // AIMOD: was 2.4 on Orin.glb
    colliderRadius: 0.48,
    groundOffset: 0,
    tint: { multiply: 0.42, hueShift: -0.02, saturationShift: 0.05, lightnessShift: -0.08 },

    stats: {
        maxHealth: 350, // AIMOD: was 850; 8 light hits with the +0 straight sword
        maxStamina: 340, // AIMOD: doubled so combos aren't cut short by stamina,
        maxPoise: 75,
        maxPosture: 135, // AIMOD: was 170; three quick heavy attacks break it with a +5 sword, light hits only near the end
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    ai: {
        attackRange: 3.3, // the sweeps reach 3.3 m, so don't back into strafing before they can swing
        walkSpeed: 1.8,
        chaseSpeed: 3.9,
        chargeSpeed: 4.8,
        attackCooldown: 1.8, // AIMOD: prompt: a longer delay before he picks the next combo (was 0.9)
    },

    behavior: {
        knockbackResistance: 0.5,
    },

    hitSound: "hitMetal", // AIGEN: full armor
    isBoss: false,
    soulsReward: 0,
    memoriesReward: 450,
    // AIMOD: + bolts, which are limited and only come from loot
    drops: [{ itemId: "memory_shard", qty: 2, chance: 1.0 }, { itemId: "bolt", qty: 6, chance: 1.0 }],
    respawnDelay: 0,
}, GREATSWORD_ELITE_MOVESET);
