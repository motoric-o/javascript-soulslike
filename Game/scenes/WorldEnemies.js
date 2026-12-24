/** AIGEN
 * prompt: place Bandits + Elite in the Forest (A1) and Remnants + Elite in the Lower Kingdom (A3)
 * using the existing enemy and patrol markers from markers.json, with per-area stat scaling.
 * Keeps enemies taller than 2.2 m out of the low L07-L08 passage (near x 260, z -39).
 */
import { Vector3 } from "../../Engine/Util/Math.js";
import Enemy from "../entities/Enemy.js";
import { AREA_SCALING, ENEMY_CONFIGS, scaleEnemyConfig } from "../data/enemies/index.js";

const FOREST_SPAWNS = [
    { marker: "ENEMY_STD_F05_1", type: "bandit", patrol: "PATROL_ENEMY_STD_F05_1_1", pack: "forest_trail_1", yaw: -1.77 },
    { marker: "ENEMY_STD_F05_2", type: "bandit", patrol: "PATROL_ENEMY_STD_F05_2_1", pack: "forest_trail_1", yaw: -1.74 },
    { marker: "ENEMY_STD_F05_3", type: "bandit", patrol: "PATROL_ENEMY_STD_F05_3_1", pack: "forest_trail_2", yaw: -0.95 },
    { marker: "ENEMY_STD_F05_4", type: "bandit", patrol: "PATROL_ENEMY_STD_F05_4_1", pack: "forest_trail_2", yaw: -1.52 },
    { marker: "ENEMY_STD_F05_5", type: "bandit", patrol: "PATROL_ENEMY_STD_F05_5_1", pack: "forest_gate", yaw: -1.77 },
    { marker: "ENEMY_ELITE_F05_1", type: "elite_shield", pack: "forest_gate", yaw: -1.71 },
];

// All Remnants are 2.2 m tall (safe for the L07-L08 passage near x 260, z -39).
// The 2.5 m Greatsword Elite stands guard in L09 (x ~226, z ~-72) with no patrol into L07-L08.
const LOWER_KINGDOM_SPAWNS = [
    { marker: "ENEMY_STD_L06_01", type: "remnant_knight", patrol: "PATROL_ENEMY_STD_L06_01_1", pack: "lower_l06", yaw: 0 },
    { marker: "ENEMY_STD_L06_02", type: "remnant_knight", patrol: "PATROL_ENEMY_STD_L06_02_1", pack: "lower_l06", yaw: 0 },
    { marker: "ENEMY_STD_L06_L08_01", type: "remnant_knight", patrol: "PATROL_ENEMY_STD_L06_L08_01_1", pack: "lower_l06_l08", yaw: 0 },
    { marker: "ENEMY_STD_L06_L08_02", type: "remnant_knight", patrol: "PATROL_ENEMY_STD_L06_L08_02_1", pack: "lower_l06_l08", yaw: 0 },
    { marker: "ENEMY_STD_L08_01", type: "remnant_knight", patrol: "PATROL_ENEMY_STD_L08_01_1", pack: "lower_l08", yaw: 0 },
    { marker: "ENEMY_STD_L08_02", type: "remnant_knight", patrol: "PATROL_ENEMY_STD_L08_02_1", pack: "lower_l08", yaw: 0 },
    { marker: "ENEMY_STD_L09_01", type: "remnant_knight", patrol: "PATROL_ENEMY_STD_L09_01_1", pack: "lower_l09", yaw: 0 },
    { marker: "ENEMY_STD_L09_02", type: "remnant_knight", patrol: "PATROL_ENEMY_STD_L09_02_1", pack: "lower_l09", yaw: 0 },
    { marker: "ENEMY_ELITE_L09_01", type: "elite_greatsword", yaw: 0 },
];

const AREA_GROUPS = [
    { scaling: AREA_SCALING.forest, spawns: FOREST_SPAWNS },
    { scaling: AREA_SCALING.lower, spawns: LOWER_KINGDOM_SPAWNS },
];

function buildPatrolPoints(scene, patrolMarkerName) {
    if (!patrolMarkerName) return [];
    const pm = scene.getMarker?.(patrolMarkerName);
    if (!pm?.position) return [];
    return [[pm.position[0], pm.position[2]]];
}

export async function spawnWorldEnemies(scene, enemyCoordinator) {
    let spawnedCount = 0;

    for (const { scaling, spawns } of AREA_GROUPS) {
        for (const entry of spawns) {
            const m = scene.getMarker?.(entry.marker);
            if (!m?.position) continue;

            const baseConfig = ENEMY_CONFIGS[entry.type];
            if (!baseConfig) {
                console.warn(`[WorldEnemies] Unknown enemy type "${entry.type}" for marker ${entry.marker}`);
                continue;
            }

            const config = scaleEnemyConfig(baseConfig, scaling);
            const pos = Vector3(m.position[0], m.position[1] + 0.35, m.position[2]);
            const patrol = buildPatrolPoints(scene, entry.patrol);

            const enemy = await Enemy.spawn(scene, pos, config, {
                yaw: entry.yaw ?? 0,
                pack: entry.pack ?? null,
                patrol,
            });
            enemyCoordinator?.register(enemy);
            spawnedCount++;
        }
    }

    if (spawnedCount === 0) {
        const fallbackEnemy = await Enemy.spawn(
            scene,
            Vector3(39.25, -3.85, -2.125),
            scaleEnemyConfig(ENEMY_CONFIGS.bandit, AREA_SCALING.forest)
        );
        enemyCoordinator?.register(fallbackEnemy);
    }

    return spawnedCount;
}
