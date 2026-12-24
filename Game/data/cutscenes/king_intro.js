/** AIGEN
 * prompt 1: the King's intro before his fight, from 00_KingIntro.blend
 * prompt 2: a longer first shot, so everything after it comes 56 frames later; he keeps his head down until he looks back, and his last line ends on a close-up of his face
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/king_intro (tools/blender/export_cutscene.py).
 */
export default {
    folder: "./cutscenes/king_intro",
    scene: "world",
    focus: [222.06, -51.5, -129], // which lamps are lit: the middle of the arena, not where the player waits
    actors: { player: "player", king: { boss: "final_boss", form: 0 } },
    lines: [
        { from: 348, to: 474, text: "They still whisper. Every sorrow this kingdom ever buried." },
        { from: 480, to: 580, text: "The living chose to forget. Only I stayed to listen." },
        { from: 586, to: 660, text: "Tell me, would silence bring you peace?" },
        { from: 668, to: 714, text: "Then let us settle this." },
        { from: 853, to: 936, text: "See where this foolishness takes you." },
    ],
    effects: {
        hits: [{ frame: 747, by: ["king", "LeftFoot"], splash: 1.5, shake: 0.035 }], // he lands after the flip, on the foot in the picture
    },
};
