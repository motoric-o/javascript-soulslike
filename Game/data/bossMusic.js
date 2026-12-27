/** AIGEN
 * prompt: which music each boss fight plays (paths under public/sounds/)
 * - Keyed by encounter id, then by form id; phases[n] replaces the track from phase n + 1 on (boss:phase)
 * - transformation plays during the remnant_intro cutscene (the King becoming the First Remnant)
 * - intro plays once and blends into track; both have to end with the same music (see MusicPlayer.js)
 * prompt 2: the final boss's own music: "Phase 1" in the folder is the King (an intro and a loop), "Phase 2" is the First Remnant
 */
const GERON = "Music/Boss - Geron/pablo_dark_amulet_boss_01.ogg";
const GERON_2 = "Music/Boss - Geron/pablo_dark_amulet_phase2_01.ogg";
const FINAL_BOSS = "Music/Boss - First Remnant/";

export const BOSS_MUSIC = {
    geron: {
        geron: { track: GERON, phases: { 2: GERON_2 } },
    },
    final_boss: {
        king: {
            intro: `${FINAL_BOSS}Phase 1/5. The Unseen Monarch/2 Phase Intro.ogg`,
            track: `${FINAL_BOSS}Phase 1/5. The Unseen Monarch/2 Phase Loop.ogg`,
        },
        first_remnant: { track: `${FINAL_BOSS}Phase 2/atlasaudio-melancholic-512260.mp3` },
    },
    training_boss: {},
};

export const TRANSFORMATION_MUSIC = {
    cutscene: "remnant_intro",
    track: "Music/Boss - First Remnant/Phase Transition/zhelanov_dont_close_your_eyes_01.ogg",
};
