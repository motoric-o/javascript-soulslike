/** AIGEN
 * prompt: the three endings and which one follows from what the player does with the First Remnant's echo
 * - Consume: Enduring Kingdom, always. Release: Verdant with all five earlier echoes released, else Ashen
 * - The First Remnant's echo is never one of the five
 */
import { ECHO_RELEASE_COSTS } from "./items/echoes/reminiscence_echoes.js";

export const ENDINGS = Object.freeze({
    enduring: { cutscene: "ending_enduring_kingdom", title: "Enduring Kingdom" },
    ashen: { cutscene: "ending_ashen", title: "Ashen" },
    verdant: { cutscene: "ending_verdant", title: "Verdant", epilogue: true }, // scenes/EpilogueScene.js follows
});

/**
 * @param {"consume" | "release"} choice
 * @param {string[]} releasedEchoes ids; compared one by one, because the greybox can give the same echo twice
 */
export function pickEnding(choice, releasedEchoes) {
    if (choice === "consume") return ENDINGS.enduring;
    const all = Object.keys(ECHO_RELEASE_COSTS).every((id) => releasedEchoes.includes(id));
    return all ? ENDINGS.verdant : ENDINGS.ashen;
}
