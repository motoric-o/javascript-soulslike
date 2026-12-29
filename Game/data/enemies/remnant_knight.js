/** AIGEN
 * prompt 1: add a second enemy archetype using the Remnant model (from the development branch) alongside the Orin-based Hollow Knight
 * prompt 2: give the Remnant his own feral claw moveset (Task 2.9): fragile (300 health, 12 poise), fast and always pressing
 * Remnant enemy archetype config:
 * - REMNANT_MOVESET from movesets/remnant.js: no weapon, claws on both hands
 * - Uses Remnant.glb scaled to 2.5m, untinted; keeps its id remnant_knight so placed spawns keep working
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import { REMNANT_MOVESET } from "./movesets/remnant.js";

export default createEnemyConfig({
    id: "remnant_knight",
    name: "Remnant",
    modelUrl: "./models/Remnant/Remnant.glb",
    height: 2.5, // AIMOD: was 2.2; bigger, so his claws reach without homing
    colliderHeight: 2.2, // AIGEN: the doorways of L07 are only 2.33 m high; he runs hunched, so his head hardly touches them
    colliderRadius: 0.48,
    groundOffset: 0, // metres; + raises the mesh, - lowers it (collider unaffected)
    tint: { multiply: 1, hueShift: 0, saturationShift: 0, lightnessShift: 0 },

    stats: {
        maxHealth: 300, // AIMOD: was 450
        maxStamina: 200, // AIMOD: was 280; he tires after a few combos, which gives the player time to heal
        maxPoise: 12, // AIMOD: was 32; almost any hit staggers him
        maxPosture: 70, // AIMOD: was 95
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    isBoss: false,
    soulsReward: 0,
    memoriesReward: 110, // AIMOD: was 150
    // AIMOD: + bolts, which are limited and only come from loot
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.4 }, { itemId: "bolt", qty: 2, chance: 0.3 }], // AIMOD: a weapon needs 16 shards for +5, so not every enemy drops one,
    respawnDelay: 0,

    // AIGEN: prompt 1: he runs faster than the other knights, swings again quickly and only reaches about 2 m
    // AIGEN: prompt 2: he repositions much faster (run, charge, turn and pivot) and rarely holds back, so he gets in as often as the others
    // AIMOD: prompt 3: add a delay before he picks another combo so there is a window to dodge or attack, and let him tire sooner but recover quickly, just long enough for the player to heal
    // AIMOD: prompt 4: he was overly homing and couldn't be outrun: slower than the player's sprint (6.7 m/s) but faster than the jog (4.3), he turns less during attacks and gives up sooner
    ai: {
        attackRange: 2.8, // AIMOD: was 2.4, for his longer arms
        chaseSpeed: 4.8, // AIMOD: was 7.0
        chargeSpeed: 6.0, // AIMOD: was 8.5
        chargeDuration: 2, // AIMOD: was 4
        leashRange: 16, // AIGEN: default 22; he gives up at this distance
        attackTurnRate: 360, // AIGEN: default 600
        chainTurnRate: 450, // AIGEN: default 900
        chainTurnLimit: 90, // AIGEN: default 150
        walkSpeed: 3.4,
        backOffSpeed: 3.4,
        turnRate: 220,
        pivotDuration: 0.3,
        pivotTurnTime: 0.18,
        attackCooldown: 1.3, // AIMOD: was 0.35; about 1.9 s from his last hit to the start of the next combo
        staminaRegenDelay: 1.5, // AIMOD: default 0.6; longer than the cooldown, or the pause would refill him and he would never tire
        staminaRegen: 50, // AIMOD: default 32; once he is winded he recovers quickly
        windedRecoverFraction: 0.45, // AIMOD: default 0.7; winded for about 3.2 s (was 6.6)
        pressChance: 0.95,
        passiveMin: 0.3,
        passiveMax: 0.9,
    },
}, REMNANT_MOVESET);
