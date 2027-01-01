/** AIGEN
 * prompt: remember which shortcut gates and doors have been opened, so they stay open after death, resting and fast travel
 * Module state survives scene travel, as in BossProgress.js. A page reload clears it until saving exists.
 */
// AIGEN: + the gates and one-way doors of the new map
// AIMOD: include folded shortcut ladders (world T1 and greybox LADDER_TEST) in openAll/closeAll
export const MECHANISM_IDS = Object.freeze([
    "GATE_S2", "GATE_S3", "GATE_G3", "GATE_S4", "DOOR_L08_L07", "LADDER_T1", "LADDER_TEST",
    "GATE_T", "GATE_C_LOWER", "GATE_C_UPPER", "GATE_L_WEST", "GATE_L_ARCHIVE", "GATE_L_GREAT",
    "DOOR_SET_TABLE", "DOOR_T3", "DOOR_CELL", "DOOR_L_SHORTCUT",
]);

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
