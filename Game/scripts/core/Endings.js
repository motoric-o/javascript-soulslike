/** AIGEN
 * prompt: after an ending cutscene, play the end credits with their music, for the true ending over its scenery, then return to the title screen
 * prompt 2: the true ending's scenery appears with birds and wind; after a few seconds the music fades in and they go down
 * playCutscene() calls rollCredits() by itself after each ending.
 */
import {
    fadeOutEpilogueAmbience, loadEpilogueAmbience, lowerEpilogueAmbience, startEpilogueAmbience, stopEpilogueAmbience,
} from "../../audio/EpilogueAmbience.js"; // AIGEN
import { MUSIC_FADE, fadeOutScreenMusic, playScreenMusic, preloadScreenMusic } from "../../audio/ScreenMusic.js";
import { setSceneMuted } from "../../audio/SoundFX.js";
import EndCredits from "../../ui/menu/EndCredits.js";
import { game, INPUT_CONTEXTS, returnToTitle, setInputContext } from "../Game.js";
import { startMainLoop } from "./MainLoop.js";

const ENDINGS = {
    ending_verdant: { music: "trueEnding", scene: "epilogue" },
    ending_ashen: { music: "otherEndings" },
    ending_enduring_kingdom: { music: "otherEndings" },
};

let credits = null;

export function hasCredits(cutsceneId) {
    return cutsceneId in ENDINGS;
}

/** True from the end of the cutscene until the title screen is back; MainLoop freezes the game meanwhile. */
export function areCreditsOpen() {
    return credits !== null;
}

export async function rollCredits(cutsceneId) {
    if (credits) return;
    const { music, scene } = ENDINGS[cutsceneId];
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
    credits.begin({ scenery });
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
