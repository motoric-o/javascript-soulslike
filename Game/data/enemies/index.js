/** AIGEN
 * prompt: list every enemy type by id and the per-area stat multipliers, so teammates can place enemies without touching AI code
 * Usage: Enemy.spawn(scene, pos, ENEMY_CONFIGS.elite_greatsword, { yaw, pack, patrol })
 *        Enemy.spawn(scene, pos, scaleEnemyConfig(ENEMY_CONFIGS.hollow_knight, AREA_SCALING.town))
 */
import hollowKnight from "./hollow_knight.js";
import remnantKnight from "./remnant_knight.js";
import eliteGreatsword from "./elite_greatsword.js";
import eliteShield from "./elite_shield.js";
import guardKnight from "./guard_knight.js"; // AIGEN
import guardVeteran from "./guard_veteran.js"; // AIGEN
import bandit from "./bandit.js"; // AIGEN
import guardCrossbow from "./guard_crossbow.js"; // AIGEN
import banditCrossbow from "./bandit_crossbow.js"; // AIGEN

export const ENEMY_CONFIGS = Object.freeze({
    hollow_knight: hollowKnight,
    remnant_knight: remnantKnight,
    elite_greatsword: eliteGreatsword,
    elite_shield: eliteShield,
    guard_knight: guardKnight, // AIGEN: Guard model with its own moveset
    guard_veteran: guardVeteran,
    bandit: bandit, // AIGEN: Bandit model with a knife and its own moveset
    guard_crossbow: guardCrossbow, // AIGEN: shoots from a distance and draws his sword up close
    bandit_crossbow: banditCrossbow, // AIGEN: the same with a dagger
});

/** AIMOD
 * prompt: weak enemies die in 3 to 4 light hits of the +0 straight sword, guards in 4 to 5, elites in 7 to 8
 * health / damage / memories multipliers, used by scenes/WorldEnemies.js. The hit counts are for an unscaled enemy. The health multiplier keeps pace with
 * the player's sword (about +2 in town, +5 in the lower kingdom), so someone who upgrades still needs about as many hits.
 */
export const AREA_SCALING = Object.freeze({
    forest: Object.freeze({ health: 1, damage: 1, memories: 1 }),
    town: Object.freeze({ health: 1.2, damage: 1.15, memories: 1.3 }),
    castle: Object.freeze({ health: 1.3, damage: 1.2, memories: 1.5 }), // AIGEN: the new map's castle, between the town and the lower kingdom
    lower: Object.freeze({ health: 1.45, damage: 1.3, memories: 1.7 }),
});

export { scaleEnemyConfig } from "./EnemyConfigSchema.js";
