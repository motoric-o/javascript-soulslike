/** AIGEN
 * prompt 1: the three endings and which one follows from what the player does with the First Remnant's echo
 * - Consume: Enduring Kingdom, always. Release: Verdant if enough echoes were released at both bosses, else Ashen
 * - The First Remnant's echo is never one of the five
 * prompt 2: one list for the choice, the ending's name and the end credits
 * - music is a name in audio/ScreenMusic.js, scene is what shows behind the credits (scripts/core/Endings.js)
 * prompt 3: Verdant needs 2 echoes released when Geron is fought and 4 when the final boss is fought, instead of all five at the end
 * prompt 4: Geron's are counted when he is beaten, so the player can still release them during his fight
 * prompt 5: all 5 at the final boss, not 4
 * prompt 6: the final boss's are counted when he is beaten too
 */

/** AIGEN: boss id -> echoes that have to be released for Verdant, counted when he is beaten (entities/BossEncounter.js) */
export const VERDANT_ECHOES = Object.freeze({ geron: 2, final_boss: 5 });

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
 * @param {(bossId: string) => number} echoesAtBoss how many echoes were released when he was beaten
 */
export function pickEnding(choice, echoesAtBoss) {
    if (choice === "consume") return ENDINGS.enduring;
    const enough = Object.entries(VERDANT_ECHOES).every(([boss, needed]) => echoesAtBoss(boss) >= needed);
    return enough ? ENDINGS.verdant : ENDINGS.ashen;
}

/** AIGEN
 * prompt: the dust of released echoes turns gray, as in the ashen ending, once a boss was beaten without enough of them released
 * @param {(bossId: string) => boolean} isDefeated
 * @param {(bossId: string) => number | undefined} echoesAtBoss undefined (an older save) isn't a miss, because the choice itself decides then
 * @returns {boolean} true once Verdant can't be reached any more
 */
export function isVerdantLost(isDefeated, echoesAtBoss) {
    return Object.entries(VERDANT_ECHOES).some(([boss, needed]) => isDefeated(boss) && echoesAtBoss(boss) < needed); // undefined < 2 is false
}
