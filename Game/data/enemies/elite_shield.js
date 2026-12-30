/** AIGEN
 * prompt: add the shield guard elite: blocks from the front until its posture breaks, then answers blocked hits with a shield bash
 * Elite Shield enemy archetype config:
 * - Orin model only: Remnant.glb has no shield clips
 * - Kite shield in the left hand, guard settings in `guard`
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import SHIELD_KNIGHT_MOVESET from "./movesets/shield_knight.js";

export default createEnemyConfig({
    id: "elite_shield",
    name: "Shield Knight",
    modelUrl: "./models/Orin/Orin.glb",
    height: 2.3,
    colliderRadius: 0.48,
    groundOffset: 0,
    tint: { multiply: 0.7, hueShift: 0.04, saturationShift: -0.3, lightnessShift: 0.05 }, // cold steel

    stats: {
        maxHealth: 300, // AIMOD: was 650; 7 light hits with the +0 straight sword, not counting the ones he blocks
        maxStamina: 300, // AIMOD: doubled so combos aren't cut short by stamina,
        maxPoise: 45,
        maxPosture: 90, // AIMOD: was 130; three quick heavy attacks break it (four on his shield), light hits only near the end
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    behavior: {
        knockbackResistance: 0.3,
    },

    // same model and fit as kite_shield.js (not the item itself: an EquipableItem tracks one owner)
    shield: {
        modelUrl: "/models/Items/Shield/Kite Shield.glb",
        attachConfig: {
            bone: "LeftHand",
            position: [0.14, 0.084, 0.105],
            rotation: [-Math.PI / 2, Math.PI / 2, 0],
            scale: 0.3,
        },
    },
    guard: { arc: 0.35, postureMultiplier: 0.9, bashAfterBlocks: 2, bashChance: 0.6 },

    hitSound: "hitMetal", // AIGEN: full armor
    isBoss: false,
    soulsReward: 0,
    memoriesReward: 400,
    // AIMOD: + bolts, which are limited and only come from loot
    drops: [{ itemId: "memory_shard", qty: 2, chance: 1.0 }, { itemId: "bolt", qty: 5, chance: 1.0 }],
    respawnDelay: 0,
}, SHIELD_KNIGHT_MOVESET);
