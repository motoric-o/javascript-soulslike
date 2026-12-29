/** AIGEN
 * prompt 1: after an ending cutscene, play the end credits with their music, for the true ending over its scenery, then return to the title screen
 * prompt 2: the true ending's scenery appears with birds and wind; after a few seconds the music fades in and they go down
 * prompt 3: the final choice picks and starts the ending; its name shows before the credits
 * playCutscene() calls rollCredits() by itself after each ending.
 */
import {
    fadeOutEpilogueAmbience, loadEpilogueAmbience, lowerEpilogueAmbience, startEpilogueAmbience, stopEpilogueAmbience,
} from "../../audio/EpilogueAmbience.js"; // AIGEN
import { MUSIC_FADE, fadeOutScreenMusic, playScreenMusic, preloadScreenMusic } from "../../audio/ScreenMusic.js";
import { setSceneMuted } from "../../audio/SoundFX.js";
import { playCutscene } from "../../cutscenes/playCutscene.js"; // AIGEN
import { ENDINGS, endingOfCutscene, pickEnding } from "../../data/endings.js"; // AIGEN
import EndCredits from "../../ui/menu/EndCredits.js";
import { game, INPUT_CONTEXTS, returnToTitle, setInputContext } from "../Game.js";
import { countReleased, getEchoesAtFight } from "./BossProgress.js"; // AIGEN
import { saveGame, startMainLoop } from "./MainLoop.js"; // AIMOD: + saveGame

let credits = null;

export function hasCredits(cutsceneId) {
    return endingOfCutscene(cutsceneId) !== null; // AIMOD: from data/endings.js
}

/** True from the end of the cutscene until the title screen is back; MainLoop freezes the game meanwhile. */
export function areCreditsOpen() {
    return credits !== null;
}

/** AIGEN: load all three while the player decides, so the start isn't delayed */
export function preloadEndings(scene) {
    for (const { cutscene } of Object.values(ENDINGS)) scene.cutscenes?.preload(cutscene);
}

/** AIGEN
 * prompt: play the ending that follows from the final choice; the credits come by themselves
 * @param {"consume" | "release"} choice
 * @param {import("../../entities/FinalEcho.js").default} finalEcho hidden meanwhile, because the cutscene has its own
 */
export function startEnding(choice, player, finalEcho) {
    saveGame(); // Continue returns to before the choice
    finalEcho.setShown(false);
    // AIGEN: a boss without a count (an older save, or a debug jump) counts what is released now
    const ending = pickEnding(choice, (boss) => getEchoesAtFight(boss) ?? countReleased(player));
    if (!playCutscene(ending.cutscene)) finalEcho.setShown(true);
}

export async function rollCredits(cutsceneId) {
    if (credits) return;
    const { title, music, scene } = endingOfCutscene(cutsceneId); // AIMOD: + title
    credits = new EndCredits({ onDone: leaveCredits });
    // AIMOD
    credits.onOpen = startEpilogueAmbience;
    credits.onMusic = () => {
        playScreenMusic(music);
        lowerEpilogueAmbience(MUSIC_FADE);
    };
    credits.onFade = (seconds) => {
        fadeOutScreenMusic(seconds);
        fadeOutEpilogueAmbience(seconds);
    };
    setSceneMuted(true); // until New Game
    setInputContext(INPUT_CONTEXTS.CUTSCENE);
    preloadScreenMusic(music); // AIMOD: the credits start it, see onMusic

    let scenery = false;
    if (scene) {
        try {
            await startMainLoop(scene, { loadingScreen: false });
            scenery = true;
            await loadEpilogueAmbience().catch((err) => console.warn("[Endings] no birds:", err)); // AIGEN
        } catch (err) {
            console.error(`[Endings] "${scene}" didn't load, so the credits stay on black:`, err);
        }
    }
    game.UIManager.setCursorVisible(false);
    credits.begin({ scenery, name: title }); // AIMOD: + name
}

async function leaveCredits() {
    stopEpilogueAmbience(); // AIGEN
    try {
        await returnToTitle();
    } finally {
        credits.destroy();
        credits = null;
    }
}
