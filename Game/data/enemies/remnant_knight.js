/** AIGEN
 * prompt: add a second enemy archetype using the Remnant model (from the development branch) alongside the Orin-based Hollow Knight
 * Remnant Knight enemy archetype config:
 * - Same stats and SWORD_KNIGHT_MOVESET as the Hollow Knight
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
        maxStamina: 280, // AIMOD: doubled so combos aren't cut short by stamina
        maxPoise: 32,
        maxPosture: 95,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    isBoss: false,
    soulsReward: 0,
    memoriesReward: 150,
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.4 }], // AIMOD: a weapon needs 16 shards for +5, so not every enemy drops one,
    respawnDelay: 0,

    // AIGEN: AI tuning now comes from DEFAULT_ENEMY_CONFIG
}, SWORD_KNIGHT_MOVESET);
