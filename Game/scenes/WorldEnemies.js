/** #AI GEN - Prompt: Place Bandits & Guard Knights in Forest (F05) and Guard Knights & Veteran Guards in Castle Town (C02) using markers.json enemy & patrol markers, pack groups, and area scaling */
import { Vector3 } from "../../Engine/Util/Math.js";
import Enemy from "../entities/Enemy.js";
import { AREA_SCALING, ENEMY_CONFIGS, scaleEnemyConfig } from "../data/enemies/index.js";

const SPAWN_Y_OFFSET = 0.35;

/**
 * Declarative world enemy placement for Surface areas:
 * - Forest (F05): 5 Bandits + 1 Guard Knight gatekeeper (1.0x forest scaling)
 * - Castle Town (C02): 10 Guard Knights + 2 Veteran Guards (town scaling)
 * Patrol waypoints are automatically resolved from markers.json (category === "patrol", properties.owner).
 */
export const WORLD_ENEMY_PLACEMENTS = Object.freeze([
    // --- Area A1: Forest (F05) — Bandit-dominant with a Guard Knight at the Castle Town approach ---
    { marker: "ENEMY_STD_F05_1", type: "bandit", area: "forest", pack: "f05_zone_1", yaw: -1.77 },
    { marker: "ENEMY_STD_F05_2", type: "bandit", area: "forest", pack: "f05_zone_1", yaw: -1.74 },
    { marker: "ENEMY_STD_F05_3", type: "bandit", area: "forest", pack: "f05_zone_2", yaw: -0.95 },
    { marker: "ENEMY_STD_F05_4", type: "bandit", area: "forest", pack: "f05_zone_2", yaw: -1.52 },
    { marker: "ENEMY_STD_F05_5", type: "bandit", area: "forest", pack: "f05_zone_3", yaw: -1.77 },
    { marker: "ENEMY_ELITE_F05_1", type: "guard_knight", area: "forest", pack: "f05_zone_3", yaw: -1.71 },

    // --- Area A2: Castle Town (C02) — Guard Knight & Veteran Guard garrison ---
    // HORDE_ZONE_C02_1 (outer gate entrance)
    { marker: "ENEMY_STD_C02_01", type: "guard_knight", area: "town", pack: "c02_zone_1", yaw: -1.57 },
    { marker: "ENEMY_STD_C02_02", type: "guard_knight", area: "town", pack: "c02_zone_1", yaw: -1.57 },
    // Main street solo patroller
    { marker: "ENEMY_STD_C02_03", type: "guard_knight", area: "town", pack: null, yaw: -1.57 },
    // HORDE_ZONE_C02_2 (Market Plaza)
    { marker: "ENEMY_STD_C02_04", type: "guard_knight", area: "town", pack: "c02_zone_2", yaw: -1.45 },
    { marker: "ENEMY_STD_C02_05", type: "guard_knight", area: "town", pack: "c02_zone_2", yaw: -1.72 },
    { marker: "ENEMY_STD_C02_06", type: "guard_knight", area: "town", pack: "c02_zone_2", yaw: -1.57 },
    // Approach to C05 / Geron fog gate
    { marker: "ENEMY_STD_C02_07", type: "guard_knight", area: "town", pack: "c02_gate_pair", yaw: -1.57 },
    { marker: "ENEMY_STD_C02_08", type: "guard_knight", area: "town", pack: "c02_gate_pair", yaw: -1.57 },
    // HORDE_ZONE_C02_3 (NE Plaza)
    { marker: "ENEMY_STD_C02_09", type: "guard_knight", area: "town", pack: "c02_zone_3", yaw: -0.25 },
    { marker: "ENEMY_STD_C02_10", type: "guard_knight", area: "town", pack: "c02_zone_3", yaw: -0.35 },
    { marker: "ENEMY_ELITE_C02_02", type: "guard_veteran", area: "town", pack: "c02_zone_3", yaw: 0 },
    // South Street Elite (solo)
    { marker: "ENEMY_ELITE_C02_01", type: "guard_veteran", area: "town", pack: null, yaw: -1.85 },
]);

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

export async function spawnWorldEnemies(scene, enemyCoordinator) {
    const patrolMap = buildPatrolMap(scene.markers);
    const configCache = new Map();
    const jobs = [];

    for (const entry of WORLD_ENEMY_PLACEMENTS) {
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

        jobs.push(Enemy.spawn(scene, pos, config, options));
    }

    const enemies = await Promise.all(jobs);
    for (const enemy of enemies) {
        enemyCoordinator?.register(enemy);
    }

    if (enemies.length === 0) {
        const fallbackEnemy = await Enemy.spawn(scene, Vector3(39.25, -3.85, -2.125), ENEMY_CONFIGS.bandit);
        enemyCoordinator?.register(fallbackEnemy);
        return 1;
    }

    return enemies.length;
}
