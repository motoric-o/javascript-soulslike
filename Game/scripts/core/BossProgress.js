/** AIGEN
 * prompt: remember which bosses have been beaten, so resting or fast travel never brings one back
 * Module state survives scene travel, as in LostMemories.js. A page reload clears it until saving exists.
 */
let defeated = new Set();

export function isBossDefeated(id) {
    return defeated.has(id);
}

export function markBossDefeated(id) {
    defeated.add(id);
}

/** For the save system: a plain array of ids. */
export function getDefeatedBosses() {
    return [...defeated];
}

export function setDefeatedBosses(ids) {
    defeated = new Set(ids ?? []);
}
