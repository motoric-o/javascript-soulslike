/** AIGEN
 * prompt 1: Geron meets Orin at the fountain before his fight, from 06_GeronIntro.blend
 * prompt 2: the reworked shots: a slow fade into a far, low shot with only Orin's steps to hear, Geron stops behind the fountain, turns in two steps and slams the halberd left-handed
 * prompt 3: Orin's steps slower, like he is slowly approaching
 * prompt 4: a close-up of the halberd's end hitting the ground, with a heavier sound
 * prompt 5: fit the shots to the recorded voice lines, and slam the halberd on "away"
 * prompt 6: a louder slam, because his voice covered it
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/geron_intro (tools/blender/export_cutscene.py).
 */
const SLAM = [241.79, -12.4, -3.19]; // the lower end of his halberd

export default {
    folder: "./cutscenes/geron_intro",
    scene: "world",
    fadeIn: 2.6,
    focus: [235.7, -12, -3.9], // the fountain
    actors: { player: "player", geron: { boss: "geron", form: 0 } },
    alone: true,
    lines: [
        { from: 128, to: 230, text: "Well, look who has returned." },
        { from: 251, to: 342, text: "I thought the kingdom had seen the last of you." },
        { from: 366, to: 424, text: "Stand aside, Geron." },
        { from: 457, to: 566, text: "Still the same, I see." },
        { from: 599, to: 715, text: "Always believing yourself to be in the right." },
        { from: 728, to: 759, text: "Move." },
        { from: 777, to: 850, text: "I have no intention of fighting you." },
        { from: 885, to: 977, text: "Then you should have stayed away." },
    ],
    effects: {
        fill: { color: 0xa9bfe0, offset: [-1.2, 1.4, 0.3], distance: 16, decay: 1.1, strength: 7 }, // the moon is behind Geron
        puffs: { hits: [{ frame: 961, at: SLAM, size: 0.5 }], look: { color: 0x5b5a5c, alpha: 0.2 } }, // low and thin, so the halberd's end stays visible in its close-up
        sounds: {
            steps: [
                { // AIGEN: in the first shot he is only heard, slowly coming closer (slower than his walk in Blender, which nobody sees); the last two are his guard
                    of: "player",
                    at: [[10, 0.9], [36, 1.05], [62, 1.2], [88, 1.35], [115, 1.4], [1000, 1], [1009, 1.2]],
                },
                {
                    of: "geron",
                    boss: true,
                    at: [504, 521, 541, 562, 583, 603, 624, 645, 665, 689, 701, 876, 894].map((frame) => [frame, 1]),
                },
            ],
            cues: [
                { frame: 122, sound: "geronLine1" },
                { frame: 249, sound: "geronLine2" },
                { frame: 361, sound: "geronLine3" },
                { frame: 454, sound: "geronLine4" },
                { frame: 595, sound: "geronLine5" },
                { frame: 725, sound: "geronLine6" },
                { frame: 769, sound: "geronLine7" },
                { frame: 881, sound: "geronLine8", volume: 0.75 }, // the slam falls in the short dip right before "-way", so his voice does not cover it
                { frame: 961, sound: "haftSlam" },
            ],
        },
    },
};
