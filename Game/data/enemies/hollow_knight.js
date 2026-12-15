/** AIGEN
 * Hollow Knight enemy archetype config:
 * - Data-driven: imports reusable SWORD_KNIGHT_MOVESET and overrides stats/rewards/tint
 * - Uses Orin.glb scaled to 2.2m with dark weathered armor tint
 * (The Remnant-model variant lives in remnant_knight.js)
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import SWORD_KNIGHT_MOVESET from "./movesets/sword_knight.js";

export default createEnemyConfig({
    id: "hollow_knight",
    name: "Hollow Knight",
    modelUrl: "./models/Orin/Orin.glb",
    height: 2.2,
    colliderRadius: 0.48,
    groundOffset: 0, // metres; + raises the mesh, - lowers it (collider unaffected)
    tint: { multiply: 0.48, hueShift: 0.02, saturationShift: -0.15, lightnessShift: -0.06 },

    stats: {
        maxHealth: 450,
        maxStamina: 90,
        maxPoise: 32,
        maxPosture: 95,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    isBoss: false,
    soulsReward: 0,
    memoriesReward: 150,
    drops: [{ itemId: "memory_shard", qty: 1, chance: 1.0 }],
    respawnDelay: 0,

    ai: {
        aggroRange: 10.5,
        leashRange: 22.0,
        attackRange: 2.6,
        strafeRange: 4.2,
        walkSpeed: 2.1,
        chaseSpeed: 3.9,
        chaseStaminaDrain: 8,
        staminaResetDelay: 2.5,
        attackCooldown: 1.0,
        turnSpeed: 8.5,
        strafeSwitchInterval: 2.2,
    },
}, SWORD_KNIGHT_MOVESET);
