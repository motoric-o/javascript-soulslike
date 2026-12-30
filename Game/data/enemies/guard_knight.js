/** AIGEN
 * prompt: add the Guard Knight, a disciplined sword enemy on the Guard model with combos 1 to 3 (ANIMATIONS_PLAN.md, Task 2.5)
 * Guard Knight enemy archetype config:
 * - Guard.glb at 2.1 m, untinted, with the straight sword; the veteran with the slam is in guard_veteran.js
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import GUARD_MOVESET, { GUARD_AI } from "./movesets/guard.js";

export default createEnemyConfig({
    id: "guard_knight",
    name: "Guard Knight",
    modelUrl: "./models/Guard/Guard.glb",
    height: 2.1,
    colliderRadius: 0.48,
    groundOffset: 0,
    tint: { multiply: 1, hueShift: 0, saturationShift: 0, lightnessShift: 0 },

    stats: {
        maxHealth: 200, // AIMOD: was 400; 5 light hits with the +0 straight sword, 4 with both hands
        maxStamina: 320, // AIMOD: doubled so combos aren't cut short by stamina,
        maxPoise: 32,
        maxPosture: 220, // AIMOD: was 95; normal hits kill him first, only a parry breaks it
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    ai: {
        attackRange: 2.7,
        ...GUARD_AI,
    },

    attacks: GUARD_MOVESET.attacks.filter((move) => move.id !== "combo4_seq1"), // the slam is the veteran's

    hitSound: "hitMetal", // AIGEN: full armor
    isBoss: false,
    climbsLadders: true, // AIGEN: climbs ladders after the player
    soulsReward: 0,
    memoriesReward: 150,
    // AIMOD: + bolts, which are limited and only come from loot
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.3 }, { itemId: "bolt", qty: 3, chance: 0.4 }], // AIMOD: was 0.5; the player finds about 15 shards before Geron
    respawnDelay: 0,
}, GUARD_MOVESET);
