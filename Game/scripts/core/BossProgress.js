/** AIGEN
 * prompt 1: remember which bosses have been beaten, so resting or fast travel never brings one back
 * prompt 2: also how many Reminiscence Echoes were released when each boss was beaten, because the ending depends on it (data/endings.js)
 * Module state survives scene travel, as in LostMemories.js. A page reload clears it until saving exists.
 */
let defeated = new Set();
let echoesAtWin = {}; // AIGEN: boss id -> number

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

/** AIGEN: called when a boss is beaten */
export function noteEchoesAtWin(bossId, player) {
    echoesAtWin[bossId] = countReleased(player);
}

/** AIGEN: undefined for a boss who wasn't beaten, or was beaten in a save from before this was counted */
export function getEchoesAtWin(bossId) {
    return echoesAtWin[bossId];
}

/** AIGEN: for the save system: { [bossId]: number } */
export function getAllEchoesAtWins() {
    return { ...echoesAtWin };
}

// AIGEN
export function setAllEchoesAtWins(counts) {
    echoesAtWin = { ...counts };
}
