/** AIGEN
 * prompt 1: the King's intro before his fight, from 00_KingIntro.blend
 * prompt 2: a longer first shot, so everything after it comes 56 frames later; he keeps his head down until he looks back, and his last line ends on a close-up of his face
 * prompt 3: sound effects: Orin's steps, dread as the King comes into view, his flip and landing in the water, and his sword
 * prompt 4: his recorded voice lines: longer shots with silences between the lines, and every subtitle and sound at its new time; Orin's steps follow his new walk
 * prompt 5: a slow fade to black right after he says "takes you"
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/king_intro (tools/blender/export_cutscene.py).
 */
export default {
    folder: "./cutscenes/king_intro",
    scene: "world",
    focus: [222.06, -51.5, -129], // which lamps are lit: the middle of the arena, not where the player waits
    actors: { player: "player", king: { boss: "final_boss", form: 0 } },
    lines: [
        { from: 306, to: 575, text: "They still whisper. Every sorrow this kingdom ever buried." },
        { from: 621, to: 812, text: "The living chose to forget. Only I stayed to listen." },
        { from: 878, to: 1024, text: "Tell me, would silence bring you peace?" },
        { from: 1064, to: 1166, text: "Then let us settle this." },
        { from: 1264, to: 1414, text: "See where this foolishness takes you." },
    ],
    fades: [{ frame: 1402, black: true, seconds: 2.5 }], // his last word ends at 1401; fully black just before the end
    effects: {
        hits: [{ frame: 1202, by: ["king", "LeftFoot"], splash: 1.5, shake: 0.035 }], // he lands after the flip, on the foot in the picture
        sounds: {
            steps: [{ // quieter as the camera leaves him; the last one is where he stops
                of: "player",
                at: [[5, 1.1], [29, 1.1], [53, 1.1], [77, 1.05], [101, 1], [125, 0.95], [149, 0.85], [173, 0.8], [197, 0.75], [213, 0.65]],
            }],
            cues: [ // under his lines only the low ambient sound, except the last one, which he says while he raises the sword
                { frame: 300, sound: "kingIntroLine1" }, // the files start with a short silence, so his subtitles come a few frames later
                { frame: 615, sound: "kingIntroLine2" },
                { frame: 872, sound: "kingIntroLine3" },
                { frame: 1061, sound: "kingIntroLine4" },
                { frame: 1258, sound: "kingIntroLine5" },
                { frame: 262, sound: "kingDread", loop: true }, // the camera comes down onto him; goes on until the end
                { frame: 347, sound: "kingDread", loop: true }, // half a cycle later: its volume rises and falls every 5.7 s, and the two together stay even
                { frame: 1024, sound: "kingCloth", volume: 0.7 }, // looks back
                { frame: 1034, sound: "kingOmen", volume: 0.6 }, // his red eye shows
                { frame: 1177, sound: "heavyThud", volume: 0.35 }, // pushes off
                { frame: 1177, sound: "splash" },
                { frame: 1179, sound: "kingFlip" },
                { frame: 1186, sound: "kingSwordFree" }, // pulls the sword out at the top
                { frame: 1195, sound: "kingFlipDown" },
                { frame: 1202, sound: "heavyThud", volume: 0.55 }, // lands
                { frame: 1205, sound: "kingWade" }, // skids back
                { frame: 1212, sound: "kingSwordDrag" }, // the tip drags over the floor
                { frame: 1235, sound: "kingSwordDrag", volume: 0.8 },
                { frame: 1258, sound: "kingSwordRaise" }, // swings it up
            ],
        },
    },
};
