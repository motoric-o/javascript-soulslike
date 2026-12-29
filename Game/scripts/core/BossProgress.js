/** AIGEN
 * prompt 1: remember which bosses have been beaten, so resting or fast travel never brings one back
 * prompt 2: also how many Reminiscence Echoes were released at each boss, because the ending depends on it (data/endings.js)
 * Module state survives scene travel, as in LostMemories.js. A page reload clears it until saving exists.
 */
let defeated = new Set();
let echoesAtFight = {}; // AIGEN: boss id -> number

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

/** AIGEN: the greybox can give the same echo twice, which counts once */
export function countReleased(player) {
    return new Set(player?.releasedEchoes ?? []).size;
}

/** AIGEN: called when a fight begins or is won (VERDANT_ECHOES in data/endings.js). A new attempt replaces the last one, so the attempt that beats him is the one that counts */
export function noteEchoesAtFight(bossId, player) {
    echoesAtFight[bossId] = countReleased(player);
}

/** AIGEN: undefined for a boss who was never fought, or was beaten in a save from before this was counted */
export function getEchoesAtFight(bossId) {
    return echoesAtFight[bossId];
}

/** AIGEN: for the save system: { [bossId]: number } */
export function getAllEchoesAtFights() {
    return { ...echoesAtFight };
}

// AIGEN
export function setAllEchoesAtFights(counts) {
    echoesAtFight = { ...counts };
}
