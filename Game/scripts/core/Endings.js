/** AIGEN
 * prompt: after an ending cutscene, play the end credits with their music, for the true ending over its scenery, then return to the title screen
 * playCutscene() calls rollCredits() by itself after each ending.
 */
import { fadeOutScreenMusic, playScreenMusic } from "../../audio/ScreenMusic.js";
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
    credits.onFade = fadeOutScreenMusic;
    setSceneMuted(true); // until New Game
    setInputContext(INPUT_CONTEXTS.CUTSCENE);
    playScreenMusic(music);

    let scenery = false;
    if (scene) {
        try {
            await startMainLoop(scene, { loadingScreen: false });
            scenery = true;
        } catch (err) {
            console.error(`[Endings] "${scene}" didn't load, so the credits stay on black:`, err);
        }
    }
    game.UIManager.setCursorVisible(false);
    credits.begin({ scenery });
}

async function leaveCredits() {
    try {
        await returnToTitle();
    } finally {
        credits.destroy();
        credits = null;
    }
}
