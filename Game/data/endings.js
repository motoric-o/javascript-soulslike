/** AIGEN
 * prompt 1: the three endings and which one follows from what the player does with the First Remnant's echo
 * - Consume: Enduring Kingdom, always. Release: Verdant with all five earlier echoes released, else Ashen
 * - The First Remnant's echo is never one of the five
 * prompt 2: one list for the choice, the ending's name and the end credits
 * - music is a name in audio/ScreenMusic.js, scene is what shows behind the credits (scripts/core/Endings.js)
 */
import { ECHO_RELEASE_COSTS } from "./items/echoes/reminiscence_echoes.js";

export const ENDINGS = Object.freeze({
    enduring: { cutscene: "ending_enduring_kingdom", title: "Enduring Kingdom", music: "otherEndings" },
    ashen: { cutscene: "ending_ashen", title: "Ashen", music: "otherEndings" },
    verdant: { cutscene: "ending_verdant", title: "Verdant", music: "trueEnding", scene: "epilogue" },
});

export function endingOfCutscene(cutsceneId) {
    return Object.values(ENDINGS).find(({ cutscene }) => cutscene === cutsceneId) ?? null;
}

/**
 * @param {"consume" | "release"} choice
 * @param {string[]} releasedEchoes ids; compared one by one, because the greybox can give the same echo twice
 */
export function pickEnding(choice, releasedEchoes) {
    if (choice === "consume") return ENDINGS.enduring;
    const all = Object.keys(ECHO_RELEASE_COSTS).every((id) => releasedEchoes.includes(id));
    return all ? ENDINGS.verdant : ENDINGS.ashen;
}
