/** AIGEN
 * prompt: place world items/loot at the 10 ITEM_* markers in markers.json and the 4 scattered
 * Reminiscence Echoes slightly off the main paths (narration.md) using spawnWorldPickup().
 * Every pickup has a unique persistent id so collected items and echoes never respawn.
 */
import { spawnWorldPickup } from "../scripts/core/WorldPickups.js";

const LOOT_COLOR = 0xffffff;
const EQUIPMENT_COLOR = 0xffe49e;
const ECHO_COLOR = 0x9ec5fe;

// 10 map item markers from public/models/map/markers.json
const WORLD_ITEM_SPAWNS = [
    // A1 — Forest (F05)
    { id: "ITEM_F05_01", marker: "ITEM_F05_01", drops: [{ itemId: "memory_shard", qty: 1 }], color: LOOT_COLOR },
    { id: "ITEM_F05_02", marker: "ITEM_F05_02", drops: [{ itemId: "kite_shield_bash", qty: 1 }], color: EQUIPMENT_COLOR },
    { id: "ITEM_F05_03", marker: "ITEM_F05_03", offset: [-2.2, 0, -1.2], drops: [{ itemId: "memory_shard", qty: 2 }], color: LOOT_COLOR },

    // A2 — Castle Town (C02)
    { id: "ITEM_C02_01", marker: "ITEM_C02_01", drops: [{ itemId: "crossbow", qty: 1 }, { itemId: "bolt", qty: 6 }], color: EQUIPMENT_COLOR }, // AIMOD: only the crossbow and a few bolts; it was two shards
    { id: "ITEM_C02_02", marker: "ITEM_C02_02", drops: [{ itemId: "knight_greatsword", qty: 1 }], color: EQUIPMENT_COLOR },
    { id: "ITEM_C02_03", marker: "ITEM_C02_03", drops: [{ itemId: "tower_shield", qty: 1 }], color: EQUIPMENT_COLOR },
    { id: "ITEM_C02_04", marker: "ITEM_C02_04", drops: [{ itemId: "memory_shard", qty: 2 }, { itemId: "bolt", qty: 6 }], color: LOOT_COLOR }, // AIMOD: + bolts, which are limited

    // A3 — Lower Kingdom (L07–L09)
    { id: "ITEM_L07_01", marker: "ITEM_L07_01", drops: [{ itemId: "memory_shard", qty: 3 }, { itemId: "bolt", qty: 8 }], color: LOOT_COLOR }, // AIMOD: + bolts
    { id: "ITEM_L08_01", marker: "ITEM_L08_01", offset: [-1.8, 0, 1.4], drops: [{ itemId: "memory_shard", qty: 3 }], color: LOOT_COLOR },
    { id: "ITEM_L09_01", marker: "ITEM_L09_01", drops: [{ itemId: "memory_shard", qty: 3 }], color: LOOT_COLOR },
];

// 4 scattered Reminiscence Echoes (-5% Max HP each when released; Geron's 5th echo is a boss directDrop)
const REMINISCENCE_ECHO_SPAWNS = [
    {
        // #1 Echo of the Departed — A1 Forest (F05)
        // AIMOD: prompt: at the dead end of the shortcut path, past the postern door, beside the broken cart (the map has no marker there)
        id: "ECHO_DEPARTED_F05",
        fallback: [183.5, -14, 60.4],
        drops: [{ itemId: "reminiscence_departed", qty: 1 }],
    },
    {
        // #2 Echo of the Abandoned — A2 Castle Town (C02), secluded Northeast Plaza behind ENEMY_ELITE_C02_02
        id: "ECHO_ABANDONED_C02",
        marker: "ENEMY_ELITE_C02_02",
        offset: [0.2, 0, -0.4],
        fallback: [186.0, -13.42, -55.0],
        drops: [{ itemId: "reminiscence_abandoned", qty: 1 }],
    },
    {
        // #3 Echo of the Unforgiven — A3 Sealed Wing (L08), fractured deep archive corner (x ~244, z ~-91)
        id: "ECHO_UNFORGIVEN_L08",
        marker: "ITEM_L08_01",
        fallback: [244.19, -52.49, -90.85],
        drops: [{ itemId: "reminiscence_unforgiven", qty: 1 }],
    },
    {
        // #4 Reminiscence Echo — TODO(Lead): confirm final off-path location (provisional spot in A3 Broken Archive L09)
        id: "ECHO_FOURTH_L09",
        marker: "ITEM_L09_01",
        offset: [0, 0, 2.4],
        fallback: [212.93, -51.82, -39.0],
        drops: [{ itemId: "reminiscence_fourth", qty: 1 }],
    },
];

function resolvePosition(scene, entry) {
    const m = entry.marker ? scene.getMarker?.(entry.marker) : null;
    const base = m?.position ?? entry.fallback;
    if (!base) return null;
    const [ox, oy, oz] = entry.offset ?? [0, 0, 0];
    return [base[0] + ox, base[1] + oy, base[2] + oz];
}

export function spawnWorldItems(scene) {
    let count = 0;

    for (const entry of WORLD_ITEM_SPAWNS) {
        const position = resolvePosition(scene, entry);
        if (!position) continue;
        if (spawnWorldPickup(scene, { id: entry.id, position, drops: entry.drops, color: entry.color })) {
            count++;
        }
    }

    for (const entry of REMINISCENCE_ECHO_SPAWNS) {
        const position = resolvePosition(scene, entry);
        if (!position) continue;
        if (spawnWorldPickup(scene, { id: entry.id, position, drops: entry.drops, color: ECHO_COLOR })) {
            count++;
        }
    }

    return count;
}
