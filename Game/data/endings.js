/** AIGEN
 * prompt: the three endings and which one follows from what the player does with the First Remnant's echo
 * - Consume: Enduring Kingdom, always. Release: Verdant with all five earlier echoes released, else Ashen
 * - The First Remnant's echo is never one of the five
 */
import { ECHO_RELEASE_COSTS } from "./items/echoes/reminiscence_echoes.js";

// the credits music, in public/sounds/Music/End Credits/
const OTHER_ENDINGS = "Bad or Neutral/lasercheese_ashen_echo_theme_01.ogg";

export const ENDINGS = Object.freeze({
    enduring: { cutscene: "ending_enduring_kingdom", title: "Enduring Kingdom", music: OTHER_ENDINGS },
    ashen: { cutscene: "ending_ashen", title: "Ashen", music: OTHER_ENDINGS },
    verdant: { cutscene: "ending_verdant", title: "Verdant", music: "True/lasercheese_sorrowful_memory_01.ogg", epilogue: true }, // scenes/EpilogueScene.js follows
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
