/** AIGEN
 * prompt 1: the enduring kingdom ending from 05_EndingEnduringKingdom.blend: Orin takes the First Remnant's Memories into himself; they circle him, turn red and go into his chest, and his eyes light up red
 * prompt 2: the Memories floating around him go into him together with the dust
 * prompt 3: his eyes are two shining particles instead of a glowing texture inside the helmet
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/ending_enduring_kingdom (tools/blender/export_cutscene.py).
 */
import { ARENA, ENDING, FRONT_LIGHT } from "./stage.js";

export default {
    ...ENDING,
    folder: "./cutscenes/ending_enduring_kingdom",
    focus: ARENA,
    lines: [
        { from: 25, to: 88, text: "Then you would preserve it?" },
        { from: 92, to: 164, text: "Even knowing what it has become?" },
        { from: 168, to: 236, text: "Even knowing what it has done to us?" },
        { from: 258, to: 331, text: "I will not let it all be lost." },
        { from: 350, to: 476, text: "Their Memories... their suffering... everything that brought us here." },
        { from: 545, to: 645, text: "Then perhaps... you understand me after all." },
        { from: 790, to: 858, text: "I will carry it all." },
    ],
    effects: {
        memories: { into: "player", from: 486, to: 616 },
        orbs: [{
            place: [[335, 222.06, -51.29, -128.095], [361, 222.06, -51.293, -128.053], [401, 222.06, -51.302, -128.043], [481, 222.06, -51.299, -128.043], [561, 222.06, -51.26, -128.043]],
            size: [[488, 1], [521, 0.747], [561, 0.004]],
            light: [[488, 2.2], [521, 1.65], [562, 0]],
        }],
        dust: {
            path: [[222.06, -51.299, -128.043], [222.06, -51.159, -128.073], [222.08, -50.999, -128.093]],
            into: ["player", "UpperTorso"],
            from: 488, over: 74, life: [50, 68], ease: 1.5, sway: 0.14,
            count: 3600, size: [0.0035, 0.0095],
        },
        lights: [FRONT_LIGHT, { // in front of his chest, then under him as he falls
            color: 0xff0d08, distance: 5,
            place: [[516, 222.06, -51.51, -128.074], [564, 222.06, -51.398, -127.993], [612, 222.066, -51.351, -127.966], [618, 222.054, -51.669, -128.155], [624, 222.053, -52.149, -128.433], [630, 222.051, -52.27, -128.285], [654, 222.056, -52.27, -128.318]],
            strength: [[516, 0], [540, 0.7], [558, 1.9], [582, 3.3], [624, 3.5], [630, 2.2], [642, 1], [653, 0.6], [654, 0]],
        }],
        hits: [ // his knees, then his hands
            { frame: 620, by: ["player", "LeftLowerLeg"], splash: 1.1 },
            { frame: 627, by: ["player", "RightHand"], splash: 0.8 },
        ],
        eyes: { of: "player", strength: [[694, 0], [700, 0.7], [704, 0.12], [718, 1], [766, 1.25]] },
    },
};
