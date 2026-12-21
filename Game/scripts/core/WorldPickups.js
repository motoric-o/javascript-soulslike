/** AIGEN
 * prompt: items placed in the world (the scattered Reminiscence Echoes) are picked up once and never come back
 * - spawnWorldPickup() places a loot orb unless its id was already collected.
 * - The collected ids live at module level, so they survive fast travel; the save system can read and
 *   restore them with getCollectedPickups() / setCollectedPickups().
 */
import * as THREE from "three";
import LootOrb from "../../entities/LootOrb.js";

const collected = new Set();

/**
 * @param scene    the scene to place it in
 * @param options  { id: unique pickup id, position: [x, y, z] or Vector3, drops: [{ itemId, qty }], color }
 * @returns the LootOrb, or null if it was already collected
 */
export function spawnWorldPickup(scene, { id, position, drops, color = 0x9ec5fe } = {}) {
    if (!id || collected.has(id)) return null;
    const pos = Array.isArray(position) ? new THREE.Vector3(...position) : position.clone();
    return LootOrb.spawn(scene, pos, drops, null, {
        color,
        onPickedUp: () => collected.add(id),
    });
}

export function getCollectedPickups() {
    return [...collected];
}

export function setCollectedPickups(ids = []) {
    collected.clear();
    for (const id of ids) collected.add(id);
}
