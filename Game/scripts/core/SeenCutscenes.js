/** AIGEN
 * prompt 1: remember which boss cutscenes have been seen, so a retry after dying goes straight to the short versions
 * prompt 2: also remembers which NPCs have introduced themselves (ids in data/npcDialogues.js)
 * prompt 3: the change of the King plays every time; there, seen means that it can be skipped
 * Same as BossProgress.js: module state survives scene travel, and a page reload clears it until saving exists.
 * Only the boss fights and the NPCs ask; playCutscene() always plays.
 */
let seen = new Set();

export function hasSeen(id) {
    return seen.has(id);
}

export function markSeen(id) {
    seen.add(id);
}

/** For the save system: a plain array of ids. */
export function getSeenCutscenes() {
    return [...seen];
}

export function setSeenCutscenes(ids) {
    seen = new Set(ids ?? []);
}
