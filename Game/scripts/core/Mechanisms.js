/** AIGEN
 * prompt: remember which shortcut gates and doors have been opened, so they stay open after death, resting and fast travel
 * Module state survives scene travel, as in BossProgress.js. A page reload clears it until saving exists.
 */
export const MECHANISM_IDS = Object.freeze(["GATE_S2", "GATE_S3", "GATE_G3", "GATE_S4", "DOOR_L08_L07", "GATE_G1"]); // AIMOD: + GATE_G1, which Geron's defeat opens

let opened = new Set();

export function isOpened(id) {
    return opened.has(id);
}

export function markOpened(id) {
    opened.add(id);
}

/** For the save system: a plain array of ids. */
export function getOpened() {
    return [...opened];
}

export function setOpened(ids) {
    opened = new Set(ids ?? []);
}
