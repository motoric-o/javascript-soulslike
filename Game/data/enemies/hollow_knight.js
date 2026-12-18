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
        maxStamina: 140, // AIGEN: match the new default stamina pool
        maxPoise: 32,
        maxPosture: 95,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    /** AIMOD
     * prompt: give the Hollow Knight the straight sword model in its fist, with the item's attach fit and hitbox
     */
    weapon: {
        bone: "RightHand",
        modelUrl: "/models/Items/Straightsword/Sword543.glb",
        attachConfig: {
            bone: "RightHand",
            position: [-0.01, 0.18, -0.15],
            rotation: [-Math.PI / 2, Math.PI / 2, 0],
            scale: 0.8,
            stretch: { from: 0.11, by: 1.4 },
        },
        bladeBase: [0, 0.18, -0.15], // same hitbox as iron_shortsword.js
        bladeTip: [0, 0.18, -1.23],
        radius: 0.11,
    },

    isBoss: false,
    soulsReward: 0,
    memoriesReward: 150,
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.4 }], // AIMOD: a weapon needs 16 shards for +5, so not every enemy drops one,
    respawnDelay: 0,

    // AIGEN: AI tuning now comes from DEFAULT_ENEMY_CONFIG
}, SWORD_KNIGHT_MOVESET);
