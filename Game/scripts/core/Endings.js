/** AIGEN
 * prompt 1: play the ending that follows from the final choice, then show its name and the way back to the title
 * prompt 2: Verdant goes on to the epilogue in the castle ruins; if that isn't there or can't load, the plain ending screen shows instead
 */
import { playCutscene } from "../../cutscenes/playCutscene.js";
import { ENDINGS, pickEnding } from "../../data/endings.js";
import { setSceneMuted } from "../../audio/SoundFX.js";
import EndingScreen from "../../ui/menu/EndingScreen.js";
import { hideLoadingScreen } from "./Loading.js";
import { saveGame, startMainLoop } from "./MainLoop.js";

const EPILOGUE_VIEW = 8; // seconds of the ruins before the title

// empty until feat/sprint6-epilogue-e01 is merged, which also adds the "epilogue" scene to startMainLoop()
const HAS_EPILOGUE = Object.keys(import.meta.glob("../../scenes/EpilogueScene.js")).length > 0;

/** Load all three while the player decides, so the start isn't delayed. */
export function preloadEndings(scene) {
    for (const { cutscene } of Object.values(ENDINGS)) scene.cutscenes?.preload(cutscene);
}

/**
 * @param {"consume" | "release"} choice
 * @param {import("../../entities/FinalEcho.js").default} finalEcho hidden meanwhile, because the cutscene has its own
 */
export function startEnding(choice, player, finalEcho) {
    saveGame(); // Continue returns to before the choice
    const ending = pickEnding(choice, player.releasedEchoes);
    finalEcho.setShown(false);
    const started = playCutscene(ending.cutscene, { onComplete: () => showEnding(ending) });
    if (!started) finalEcho.setShown(true);
}

/** The screen is black here and stays black. */
function showEnding({ title, music, epilogue }) {
    setSceneMuted(true); // the kingdom's ambience still runs behind the black
    if (!epilogue || !HAS_EPILOGUE) {
        new EndingScreen({ title, music });
        return;
    }
    // Later, because travelling removes the CutsceneDirector, which is still finishing right now
    setTimeout(async () => {
        try {
            await startMainLoop("epilogue");
            new EndingScreen({ title, music, black: false, delay: EPILOGUE_VIEW });
        } catch (err) {
            console.error("[Endings] the epilogue can't load:", err);
            hideLoadingScreen(); // the failed load left it on top
            new EndingScreen({ title, music });
        }
    }, 0);
}
