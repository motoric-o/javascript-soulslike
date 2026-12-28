/** AIGEN
 * prompt 1: the enduring kingdom ending from 05_EndingEnduringKingdom.blend: Orin takes the First Remnant's Memories into himself; they circle him, turn red and go into his chest, and his eyes light up red
 * prompt 2: the Memories floating around him go into him together with the dust
 * prompt 3: his eyes are two shining particles instead of a glowing texture inside the helmet
 * prompt 4: his recorded voice lines: one more breath in shot 1, longer holds in shots 2 and 3, and a calmer orb between his hands
 * prompt 5: sound effects: the hum and release of the echo, something dark as it goes into him, his fall into the water, and on black only his voice
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/ending_enduring_kingdom (tools/blender/export_cutscene.py).
 */
import { ARENA, ENDING, FRONT_LIGHT } from "./stage.js";

export default {
    ...ENDING,
    folder: "./cutscenes/ending_enduring_kingdom",
    focus: ARENA,
    lingers: 1, // a short silence before the credits
    lines: [
        { from: 28, to: 91, text: "Then you would preserve it?" },
        { from: 119, to: 204, text: "Even knowing what it has become?" },
        { from: 232, to: 343, text: "Even knowing what it has done to us?" },
        { from: 388, to: 460, text: "I will not let it all be lost." },
        { from: 489, to: 684, text: "Their Memories... their suffering... everything that brought us here." },
        { from: 714, to: 838, text: "Then perhaps... you understand me after all." },
        { from: 1012, to: 1134, text: "I will carry it all." },
    ],
    effects: {
        memories: { into: "player", from: 703, to: 833 },
        orbs: [{
            // between his hands, until they open and it breaks apart
            place: {
                carriedBy: "player", offset: [[1, 0, 0.125, -0.157]], float: 0.003, period: 110,
                leaves: [705, 740], stays: [222.06, -51.262, -128.043],
            },
            size: [[705, 1], [738, 0.747], [778, 0.004]],
            light: [[705, 2.2], [738, 1.65], [779, 0]],
        }],
        dust: {
            path: [[222.06, -51.299, -128.043], [222.06, -51.159, -128.073], [222.08, -50.999, -128.093]],
            into: ["player", "UpperTorso"],
            from: 705, over: 74, life: [50, 68], ease: 1.5, sway: 0.14,
            count: 3600, size: [0.0035, 0.0095],
        },
        lights: [FRONT_LIGHT, { // in front of his chest, then under him as he falls
            color: 0xff0d08, distance: 5,
            place: [[733, 222.06, -51.51, -128.074], [781, 222.06, -51.398, -127.993], [829, 222.066, -51.351, -127.966], [835, 222.054, -51.669, -128.155], [841, 222.053, -52.149, -128.433], [847, 222.051, -52.27, -128.285], [871, 222.056, -52.27, -128.318]],
            strength: [[733, 0], [757, 0.7], [775, 1.9], [799, 3.3], [841, 3.5], [847, 2.2], [859, 1], [870, 0.6], [871, 0]],
        }],
        hits: [ // his knees, then his hands
            { frame: 837, by: ["player", "LeftLowerLeg"], splash: 1.1 },
            { frame: 844, by: ["player", "RightHand"], splash: 0.8 },
        ],
        eyes: { of: "player", strength: [[911, 0], [917, 0.7], [921, 0.12], [935, 1], [983, 1.25]] },
        sounds: {
            onlyVoiceFrom: 983, // the cut to black
            cues: [ // the files start with a short silence, so the subtitles come a few frames later
                { frame: 1, sound: "echoOrbHum", loop: true, until: 705, fade: 3.5 }, // goes silent as the echo breaks apart
                { frame: 5, sound: "enduringSwell" }, // AIGEN: a reverse swell that ends as the first word begins
                { frame: 22, sound: "enduringLine1" },
                { frame: 116, sound: "enduringLine2" },
                { frame: 228, sound: "enduringLine3" },
                { frame: 380, sound: "armorRattle", volume: 0.6 }, // lifts his head
                { frame: 382, sound: "enduringLine4" },
                { frame: 474, sound: "armorRattle", volume: 0.6 }, // brings it closer
                { frame: 488, sound: "enduringLine5" },
                { frame: 692, sound: "echoRelease", volume: 0.5 },
                { frame: 710, sound: "enduringLine6" },
                { frame: 732, sound: "armorRattle", volume: 0.8 }, // his hands open
                { frame: 735, sound: "enduringDread", loop: true }, // something dark, from here to the black
                { frame: 738, sound: "enduringDust" }, // the Memories circle him and go into his chest
                { frame: 818, sound: "armorRattle" }, // falls
                { frame: 837, sound: "remnantStep", volume: 0.7 }, // his knees
                { frame: 844, sound: "splash", volume: 0.25 }, // his hands
                { frame: 845, sound: "remnantStep", volume: 0.45 },
                { frame: 890, sound: "armorRattle", volume: 0.5 }, // raises his head
                { frame: 911, sound: "kingOmen", volume: 0.6 }, // his eyes light up, like the King's
                { frame: 1006, sound: "enduringLine7" },
            ],
        },
    },
};
