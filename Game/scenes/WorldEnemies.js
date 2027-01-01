/** AIGEN
 * prompt 1: place Bandits in the Forest (F05) and Guard Knights and Veteran Guards in Castle Town (C02) at the enemy and patrol markers from markers.json, with pack groups and area scaling
 * prompt 2: place Bandits + Elite in the Forest (A1) and Remnants + Elite in the Lower Kingdom (A3), keeping enemies taller than 2.2 m out of the low L07-L08 passage (near x 260, z -39)
 * prompt 3: merge both placement branches into one list for all three areas
 * prompt 4: one guard with a crossbow in each of Castle Town's three packs
 * prompt 5: two of the Forest's bandits have a crossbow. The first two on the trail keep their daggers, because they are the first enemies in the game
 * prompt 6: on the new map, read every enemy from the markers, and keep the ones marked stays_dead dead for good
 */
import { Vector3 } from "../../Engine/Util/Math.js";
import Enemy from "../entities/Enemy.js";
import { AREA_SCALING, ENEMY_CONFIGS, scaleEnemyConfig } from "../data/enemies/index.js";
import { MAP } from "../maps/index.js"; // AIGEN
import { isOpened, markOpened } from "../scripts/core/Mechanisms.js"; // AIGEN

const SPAWN_Y_OFFSET = 0.35;

/**
 * Every enemy in the world, by area:
 * - Forest (F05): 3 Bandits + 2 Bandit Crossbowmen + 1 Shield Knight at the Castle Town approach (forest scaling)
 * - Castle Town (C02): 7 Guard Knights + 3 Guard Crossbowmen + 2 Veteran Guards (town scaling)
 * - Lower Kingdom (L06-L09): 8 Remnants + 1 Greatsword Knight (lower scaling)
 * Patrol waypoints come from markers.json by themselves (category "patrol", properties.owner).
 */
export const WORLD_ENEMY_PLACEMENTS = Object.freeze([
    // --- Area A1: Forest (F05) — Bandits with a Shield Knight at the Castle Town approach ---
    { marker: "ENEMY_STD_F05_1", type: "bandit", area: "forest", pack: "f05_zone_1", yaw: -1.77 },
    { marker: "ENEMY_STD_F05_2", type: "bandit", area: "forest", pack: "f05_zone_1", yaw: -1.74 },
    { marker: "ENEMY_STD_F05_3", type: "bandit", area: "forest", pack: "f05_zone_2", yaw: -0.95 },
    { marker: "ENEMY_STD_F05_4", type: "bandit_crossbow", area: "forest", pack: "f05_zone_2", yaw: -1.52 },
    { marker: "ENEMY_STD_F05_5", type: "bandit_crossbow", area: "forest", pack: "f05_zone_3", yaw: -1.77 },
    { marker: "ENEMY_ELITE_F05_1", type: "elite_shield", area: "forest", pack: "f05_zone_3", yaw: -1.71 },

    // --- Area A2: Castle Town (C02) — Guard Knight & Veteran Guard garrison ---
    // HORDE_ZONE_C02_1 (outer gate entrance)
    { marker: "ENEMY_STD_C02_01", type: "guard_knight", area: "town", pack: "c02_zone_1", yaw: -1.57 },
    { marker: "ENEMY_STD_C02_02", type: "guard_crossbow", area: "town", pack: "c02_zone_1", yaw: -1.57 },
    // Main street solo patroller
    { marker: "ENEMY_STD_C02_03", type: "guard_knight", area: "town", pack: null, yaw: -1.57 },
    // HORDE_ZONE_C02_2 (Market Plaza)
    { marker: "ENEMY_STD_C02_04", type: "guard_knight", area: "town", pack: "c02_zone_2", yaw: -1.45 },
    { marker: "ENEMY_STD_C02_05", type: "guard_knight", area: "town", pack: "c02_zone_2", yaw: -1.72 },
    { marker: "ENEMY_STD_C02_06", type: "guard_crossbow", area: "town", pack: "c02_zone_2", yaw: -1.57 },
    // Approach to C05 / Geron fog gate
    { marker: "ENEMY_STD_C02_07", type: "guard_knight", area: "town", pack: "c02_gate_pair", yaw: -1.57 },
    { marker: "ENEMY_STD_C02_08", type: "guard_knight", area: "town", pack: "c02_gate_pair", yaw: -1.57 },
    // HORDE_ZONE_C02_3 (NE Plaza)
    { marker: "ENEMY_STD_C02_09", type: "guard_knight", area: "town", pack: "c02_zone_3", yaw: -0.25 },
    { marker: "ENEMY_STD_C02_10", type: "guard_crossbow", area: "town", pack: "c02_zone_3", yaw: -0.35 },
    { marker: "ENEMY_ELITE_C02_02", type: "guard_veteran", area: "town", pack: "c02_zone_3", yaw: 0 },
    // South Street Elite (solo)
    { marker: "ENEMY_ELITE_C02_01", type: "guard_veteran", area: "town", pack: null, yaw: -1.85 },

    // --- Area A3: Lower Kingdom (L06-L09) — Remnants, 2.5 m tall with a 2.2 m collider so they fit the L07-L08 passage --- // AIMOD: was all 2.2 m tall
    { marker: "ENEMY_STD_L06_01", type: "remnant_knight", area: "lower", pack: "l06", yaw: 0 },
    { marker: "ENEMY_STD_L06_02", type: "remnant_knight", area: "lower", pack: "l06", yaw: 0 },
    { marker: "ENEMY_STD_L06_L08_01", type: "remnant_knight", area: "lower", pack: "l06_l08", yaw: 0 },
    { marker: "ENEMY_STD_L06_L08_02", type: "remnant_knight", area: "lower", pack: "l06_l08", yaw: 0 },
    { marker: "ENEMY_STD_L08_01", type: "remnant_knight", area: "lower", pack: "l08", yaw: 0 },
    { marker: "ENEMY_STD_L08_02", type: "remnant_knight", area: "lower", pack: "l08", yaw: 0 },
    { marker: "ENEMY_STD_L09_01", type: "remnant_knight", area: "lower", pack: "l09", yaw: 0 },
    { marker: "ENEMY_STD_L09_02", type: "remnant_knight", area: "lower", pack: "l09", yaw: 0 },
    // The 2.5 m Greatsword Knight guards L09 alone and doesn't patrol
    { marker: "ENEMY_ELITE_L09_01", type: "elite_greatsword", area: "lower", pack: null, yaw: 0 },
]);

/** AIGEN
 * prompt 1: list the model of every placed enemy type once, so they load behind the loading screen
 * prompt 2: the new map writes its types down, because its markers aren't loaded yet at that time
 */
export function getWorldEnemyModels(mapDef = MAP) {
    const types = mapDef.enemyTypes ?? WORLD_ENEMY_PLACEMENTS.map(({ type }) => type);
    return [...new Set(types.map((type) => ENEMY_CONFIGS[type].modelUrl))];
}

/** AIGEN
 * prompt: build the new map's placements from its enemy markers: type and pack are in the properties, the marker file is the area
 */
function placementsFromMarkers(markersData) {
    return Object.entries(markersData?.markers ?? {}).flatMap(([area, list]) => list
        .filter((m) => m.category === "enemy_standard" || m.category === "enemy_elite")
        .map((m) => ({ marker: m.name, type: m.properties?.type, area, pack: m.properties?.pack ?? null, staysDead: Boolean(m.properties?.stays_dead) })));
}

/**
 * Collects patrol waypoints from markers.json grouped by `properties.owner`.
 * Returns Map<ownerMarkerName, Array<[x, z]>> sorted by marker name so multi-point routes stay ordered.
 */
export function buildPatrolMap(markersData) {
    const grouped = new Map();
    const areas = markersData?.markers;
    if (!areas) return grouped;

    for (const areaList of Object.values(areas)) {
        if (!Array.isArray(areaList)) continue;
        for (const m of areaList) {
            if (m?.category !== "patrol" || !Array.isArray(m.position)) continue;
            const owner = m.properties?.owner;
            if (!owner) continue;
            if (!grouped.has(owner)) grouped.set(owner, []);
            grouped.get(owner).push(m);
        }
    }

    const patrolMap = new Map();
    for (const [owner, list] of grouped.entries()) {
        list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
        patrolMap.set(owner, list.map((m) => [m.position[0], m.position[2]]));
    }
    return patrolMap;
}

function resolveScaledConfig(type, area, cache) {
    const key = `${type}:${area}`;
    if (cache.has(key)) return cache.get(key);

    const base = ENEMY_CONFIGS[type];
    if (!base) {
        console.warn(`[WorldEnemies] Unknown enemy config "${type}"`);
        return null;
    }
    const mult = AREA_SCALING[area];
    const config = mult && (mult.health !== 1 || mult.damage !== 1 || mult.memories !== 1)
        ? scaleEnemyConfig(base, mult)
        : base;
    cache.set(key, config);
    return config;
}

/** AIMOD
 * prompt: place the new map's enemies from its markers, and don't bring back those that stay dead
 */
export async function spawnWorldEnemies(scene, enemyCoordinator, mapDef = MAP) {
    const placements = mapDef.enemyTypes ? placementsFromMarkers(scene.markers) : WORLD_ENEMY_PLACEMENTS;
    const patrolMap = buildPatrolMap(scene.markers);
    const configCache = new Map();
    const jobs = [];

    for (const entry of placements) {
        if (entry.staysDead && isOpened(entry.marker)) continue; // killed before
        const marker = scene.getMarker?.(entry.marker);
        if (!marker?.position) continue;

        const config = resolveScaledConfig(entry.type, entry.area, configCache);
        if (!config) continue;

        const pos = Vector3(marker.position[0], marker.position[1] + SPAWN_Y_OFFSET, marker.position[2]);
        const patrol = patrolMap.get(entry.marker) ?? [];
        const options = {
            yaw: entry.yaw ?? marker.rotationY ?? 0,
            ...(entry.pack ? { pack: entry.pack } : {}),
            ...(patrol.length > 0 ? { patrol } : {}),
        };

        jobs.push(Enemy.spawn(scene, pos, config, options).then((enemy) => {
            if (!entry.staysDead) return enemy;
            enemy.staysDead = true;
            enemy.onDeath = () => {
                enemy.defeated = true; // resting and dying don't revive it
                markOpened(entry.marker); // saved, and cleared by a New Game
                // AIGEN: prompt: the fog wall that waits for him disappears
                for (const gate of Object.values(scene.fogGates ?? {})) {
                    if (gate.opensAfterEnemy === entry.marker && !gate.removed) gate.dissolve(2.5);
                }
            };
            return enemy;
        }));
    }

    const enemies = await Promise.all(jobs);
    for (const enemy of enemies) {
        enemyCoordinator?.register(enemy);
    }

    if (enemies.length === 0 && !mapDef.enemyTypes) { // AIMOD: the spot is on the MVP map
        const fallbackEnemy = await Enemy.spawn(scene, Vector3(39.25, -3.85, -2.125), ENEMY_CONFIGS.bandit);
        enemyCoordinator?.register(fallbackEnemy);
        return 1;
    }

    return enemies.length;
}
