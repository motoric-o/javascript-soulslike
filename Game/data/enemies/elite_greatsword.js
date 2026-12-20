/** AIGEN
 * prompt: add the greatsword elite, a tall slow bruiser with 850 HP, a glowing unparryable overhead and guaranteed shards
 * Elite Greatsword enemy archetype config:
 * - Orin model at 2.4 m with a darker, slightly red tint
 * - GREATSWORD_KNIGHT_MOVESET; keep it out of passages lower than 2.4 m (the L07 to L08 passage near x 260, z -39)
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import GREATSWORD_KNIGHT_MOVESET from "./movesets/greatsword_knight.js";

export default createEnemyConfig({
    id: "elite_greatsword",
    name: "Greatsword Knight",
    modelUrl: "./models/Orin/Orin.glb",
    height: 2.4,
    colliderRadius: 0.48,
    groundOffset: 0,
    tint: { multiply: 0.42, hueShift: -0.02, saturationShift: 0.05, lightnessShift: -0.08 },

    stats: {
        maxHealth: 850,
        maxStamina: 340, // AIMOD: doubled so combos aren't cut short by stamina,
        maxPoise: 75,
        maxPosture: 170,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    ai: {
        attackRange: 3.3, // the sweeps reach 3.3 m, so don't back into strafing before they can swing
        walkSpeed: 1.8,
        chaseSpeed: 3.9,
        chargeSpeed: 4.8,
        attackCooldown: 0.9,
    },

    behavior: {
        knockbackResistance: 0.5,
    },

    isBoss: false,
    soulsReward: 0,
    memoriesReward: 450,
    drops: [{ itemId: "memory_shard", qty: 2, chance: 1.0 }],
    respawnDelay: 0,
}, GREATSWORD_KNIGHT_MOVESET);
