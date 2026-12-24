/** AIGEN
 * prompt 1: the ashen ending from 04_EndingAshen.blend: the echo loses its colour and turns to dust, and Orin leaves a gray kingdom where only one last flake is still blue
 * prompt 2: the Memories float around him, lose their colour with the echo and fly out with its dust, to the end of the hallway
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/ending_ashen (tools/blender/export_cutscene.py).
 */
import { ARENA, ENDING, FRONT_LIGHT } from "./stage.js";

const OUTSIDE = 700; // the screen is black until 785

export default {
    ...ENDING,
    folder: "./cutscenes/ending_ashen",
    focus: [[1, ARENA], [OUTSIDE, [226, -12, -4]]],
    fades: [{ frame: 785, black: false, seconds: 1.15 }, { frame: 1338, black: true, seconds: 1.6 }],
    lines: [
        { from: 25, to: 76, text: "And what of me?" },
        { from: 80, to: 220, text: "After all that I have carried... will you simply let me disappear?" },
        { from: 255, to: 326, text: "I cannot carry you forever." },
        { from: 362, to: 470, text: "But that does not mean you never mattered." },
    ],
    effects: {
        memories: { withDust: true, gray: [[372, 0], [452, 1]] },
        lights: [{ ...FRONT_LIGHT, strength: [[OUTSIDE - 1, 2], [OUTSIDE, 0]] }],
        ashenFrom: OUTSIDE,
        orbs: [
            {
                place: [[1, 222.06, -51.29, -128.095]],
                size: [[402, 1], [441, 0.815], [481, 0.533], [520, 0]],
                gray: [[372, 0], [452, 1]],
                light: [[372, 2.2], [441, 1.5], [481, 0.8], [521, 0]],
            },
            { // the last flake, falling into his palm
                look: { radius: 0.011, halo: 0.045, color: 0x3f86ff, core: 0x9cc4ff, flake: true, reach: 1.2 },
                place: [
                    [902, 235.641, -10.393, 6.143], [908, 235.639, -10.496, 6.102], [914, 235.672, -10.597, 6.059], [920, 235.727, -10.697, 6.021],
                    [926, 235.786, -10.797, 5.992], [932, 235.831, -10.895, 5.975], [938, 235.851, -10.992, 5.973], [944, 235.843, -11.088, 5.987],
                    [950, 235.811, -11.182, 6.013], [956, 235.771, -11.276, 6.05], [962, 235.742, -11.368, 6.092], [1016, 235.742, -11.369, 6.093],
                    [1028, 235.736, -11.374, 6.108], [1046, 235.729, -11.382, 6.139],
                ],
                size: [[899, 0], [900, 1], [1028, 1], [1046, 0]],
                light: [[899, 0], [900, 0.1], [1022, 0.12], [1046, 0]],
            },
        ],
        dust: {
            // x, y, z, width: down between his fingers, through the door (-110) and around the bend at the end of the hallway
            path: [
                [222.06, -51.286, -128.095, 0], [222.16, -51.446, -128.075, 0.02], [222.68, -51.74, -127.7, 0.08], [222.91, -51.78, -125.9, 0.2], [222.51, -51.45, -120.6, 0.45],
                [222.06, -50.9, -110.8, 0.6], [222.1, -50.6, -100, 0.8], [222.6, -50.5, -91, 0.8], [224, -50.5, -84.5, 0.75], [225, -50.5, -77, 0.75],
            ],
            from: 402, over: 112, life: [225, 285], ease: 2.3, hurry: 0.3, sway: 0.12, grow: 2.6,
            count: 3200, size: [0.002, 0.0075],
            color: 0x9a9a9e, glow: 0.75,
        },
    },
};
