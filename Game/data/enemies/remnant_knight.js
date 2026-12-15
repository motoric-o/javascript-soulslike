/** AIGEN
 * prompt: add a second enemy archetype using the Remnant model (from the development branch) alongside the Orin-based Hollow Knight
 * Remnant Knight enemy archetype config:
 * - Same stats, AI and SWORD_KNIGHT_MOVESET as the Hollow Knight
 * - Uses Remnant.glb scaled to 2.2m, untinted
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import SWORD_KNIGHT_MOVESET from "./movesets/sword_knight.js";

export default createEnemyConfig({
    id: "remnant_knight",
    name: "Remnant Knight",
    modelUrl: "./models/Remnant/Remnant.glb",
    height: 2.2,
    colliderRadius: 0.48,
    groundOffset: 0, // metres; + raises the mesh, - lowers it (collider unaffected)
    tint: { multiply: 1, hueShift: 0, saturationShift: 0, lightnessShift: 0 },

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
