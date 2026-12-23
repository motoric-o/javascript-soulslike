/** AIGEN
 * prompt: the King's intro before his fight, from 00_KingIntro.blend
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/king_intro (tools/blender/export_cutscene.py).
 */
export default {
    folder: "./cutscenes/king_intro",
    scene: "world",
    focus: [222.06, -51.5, -129], // which lamps are lit: the middle of the arena, not where the player waits
    actors: { player: "player", king: { boss: "final_boss", form: 0 } },
    lines: [
        { from: 292, to: 418, text: "They still whisper. Every sorrow this kingdom ever buried." },
        { from: 424, to: 524, text: "The living chose to forget. Only I stayed to listen." },
        { from: 530, to: 604, text: "Tell me, would silence bring you peace?" },
        { from: 612, to: 658, text: "Then let us settle this." },
        { from: 797, to: 880, text: "See where this foolishness takes you." },
    ],
    effects: {
        hits: [{ frame: 691, by: ["king", "LeftFoot"], splash: 1.5, shake: 0.035 }], // he lands after the flip, on the foot in the picture
    },
};
