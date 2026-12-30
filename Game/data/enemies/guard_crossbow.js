/** AIGEN
 * prompt 1: a guard with a crossbow and a sword, who changes between them by distance
 * prompt 2: he shoots less often: every 4.5 s
 * The Guard Knight with a little less health, his whole sword moveset, and the crossbow from movesets/crossbow.js
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import guardKnight from "./guard_knight.js";
import { createCrossbowMoves, createRanged } from "./movesets/crossbow.js";

export default createEnemyConfig({
    ...guardKnight,
    __normalized: false,
    id: "guard_crossbow",
    name: "Guard Crossbowman",
    stats: { ...guardKnight.stats, maxHealth: 170 }, // the Knight has 200
    attacks: [...guardKnight.attacks, ...createCrossbowMoves({ damage: 24, poiseDamage: 18, nextDelay: 2.4 })],
    ranged: createRanged({ reloadTime: 1.7, bladeStow: { bone: "LowerTorso", position: [-0.34, 0.24, -0.1], rotation: [2.5, 0, 0] } }), // the left hip, like the player's
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.3 }, { itemId: "bolt", qty: 5, chance: 1 }],
});
