/** AIGEN
 * prompt: save the player's progress in one slot, so Continue on the title screen brings it back after closing the page
 * - collectProgress() reads everything that outlives a scene, applyProgress() puts it back. MainLoop.js decides when.
 * - Continue starts at the last Memory Echo, like a respawn. Enemies and dropped enemy loot aren't saved.
 * - Something new to save: add it to both functions. If old saves can't be read any more, raise FORMAT.
 */
import { game } from "../Game.js";
import { getDefeatedBosses, setDefeatedBosses } from "./BossProgress.js";
import { getLostMemories, setLostMemories } from "./LostMemories.js";
import { getOpened, setOpened } from "./Mechanisms.js";
import { getSeenCutscenes, setSeenCutscenes } from "./SeenCutscenes.js";
import { getCollectedPickups, setCollectedPickups } from "./WorldPickups.js";

const SLOT = "progress";
const FORMAT = 1;
const SCENES = ["greybox", "world"];

/** What travels with the player, also used for fast travel. */
export function playerSnapshot(player) {
    return {
        inventory: player.inventory?.toJSON?.() ?? null,
        levels: { ...player.stats.levels },
        releasedEchoes: [...(player.releasedEchoes ?? [])],
        consumedEchoes: [...(player.consumedEchoes ?? [])],
        memories: player.memories ?? 250,
        isTwoHanding: Boolean(player.isTwoHanding),
    };
}

export function collectProgress(player, scene, activatedEchoes) {
    const snapshot = playerSnapshot(player);
    // a beaten boss pays a few seconds later; closing the page before that must not lose Geron's echo
    for (const encounter of scene.bossEncounters ?? []) {
        for (const { itemId, qty } of encounter.unpaidDrops) snapshot.inventory?.items.push({ id: itemId, qty, level: 0 });
    }
    const respawnEcho = (scene.memoryEchoes ?? []).find((echo) => echo.restPoint.distanceTo(player.respawnPoint) < 0.1);
    return {
        format: FORMAT,
        scene: scene.name,
        echoId: respawnEcho?.id ?? null,
        player: snapshot,
        lostMemories: getLostMemories(),
        activatedEchoes,
        defeatedBosses: getDefeatedBosses(),
        openedMechanisms: getOpened(),
        collectedPickups: getCollectedPickups(),
        seenCutscenes: getSeenCutscenes(),
    };
}

/** Everything except the player and the Memory Echoes, which MainLoop.js restores itself. */
export function applyProgress(progress) {
    setLostMemories(progress.lostMemories);
    setDefeatedBosses(progress.defeatedBosses);
    setOpened(progress.openedMechanisms);
    setCollectedPickups(progress.collectedPickups);
    setSeenCutscenes(progress.seenCutscenes);
}

export function writeProgress(progress) {
    return game.Saves.save(SLOT, progress);
}

/** @returns the saved progress, or null if there is none that this version can read */
export function readProgress() {
    const progress = game.Saves.load(SLOT);
    const usable = progress?.format === FORMAT && SCENES.includes(progress.scene) && progress.player?.inventory;
    return usable ? progress : null;
}
