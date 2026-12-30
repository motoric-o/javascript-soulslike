/** AIGEN
 * prompt 1: bandits will soon use crossbows as well
 * prompt 2: he shoots less often: every 4.5 s
 * The Bandit with a little less health, his whole dagger moveset, and the crossbow from movesets/crossbow.js. He shoots weaker bolts more often, from closer.
 */
import { createEnemyConfig } from "./EnemyConfigSchema.js";
import bandit from "./bandit.js";
import { createCrossbowMoves, createRanged } from "./movesets/crossbow.js";

export default createEnemyConfig({
    ...bandit,
    __normalized: false,
    id: "bandit_crossbow",
    name: "Bandit Crossbowman",
    stats: { ...bandit.stats, maxHealth: 110 }, // the Bandit has 140
    attacks: [...bandit.attacks, ...createCrossbowMoves({ damage: 16, poiseDamage: 10, nextDelay: 2.4 })],
    ranged: createRanged({
        bladeStow: { bone: "LowerTorso", position: [-0.34, 0.24, -0.1], rotation: [2.5, 0, 0] },
        idealRange: 8,
        reloadTime: 1.35, // as quick as the player with both hands
        toMelee: { distance: 3.5, time: 0.4 },
        toRanged: { distance: 7, time: 1.2 },
    }),
    drops: [{ itemId: "memory_shard", qty: 1, chance: 0.3 }, { itemId: "bolt", qty: 4, chance: 0.6 }],
});
