/** AIGEN
 * prompt: which music each boss fight plays (paths under public/sounds/)
 * - Keyed by encounter id, then by form id; phases[n] replaces the track from phase n + 1 on (boss:phase)
 * - transformation plays during the remnant_intro cutscene (the King becoming the First Remnant)
 * - The King and the First Remnant have no fight music of their own yet: the Lead finds it.
 *   Until then they borrow Geron's tracks (marked PLACEHOLDER); swap the path when the music is in.
 */
const GERON = "Music/Boss - Geron/pablo_dark_amulet_boss_01.ogg";
const GERON_2 = "Music/Boss - Geron/pablo_dark_amulet_phase2_01.ogg";

export const BOSS_MUSIC = {
    geron: {
        geron: { track: GERON, phases: { 2: GERON_2 } },
    },
    final_boss: {
        king: { track: GERON_2, rate: 0.94 }, // PLACEHOLDER until the King's music is found
        first_remnant: { track: GERON, rate: 0.9 }, // PLACEHOLDER until the First Remnant's music is found
    },
    training_boss: {},
};

export const TRANSFORMATION_MUSIC = {
    cutscene: "remnant_intro",
    track: "Music/Boss - First Remnant/Phase Transition/zhelanov_dont_close_your_eyes_01.ogg",
};
