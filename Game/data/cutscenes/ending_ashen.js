/** AIGEN
 * prompt 1: the ashen ending from 04_EndingAshen.blend: the echo loses its colour and turns to dust, and Orin leaves a gray kingdom where only one last flake is still blue
 * prompt 2: the Memories float around him, lose their colour with the echo and fly out with its dust, to the end of the hallway
 * prompt 3: the last flake falls slowly like something soft, the hands hold it longer, and Orin walks on over the bridge until the screen is black
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/ending_ashen (tools/blender/export_cutscene.py).
 */
import { ARENA, ENDING, FRONT_LIGHT } from "./stage.js";

const OUTSIDE = 700; // the screen is black until 785

export default {
    ...ENDING,
    folder: "./cutscenes/ending_ashen",
    focus: [[1, ARENA], [OUTSIDE, [226, -12, -4]]],
    fades: [{ frame: 785, black: false, seconds: 1.15 }, { frame: 1423, black: true, seconds: 1.6 }],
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
            { // the last flake: sways down like a feather and lands in his palm at 1007
                look: { radius: 0.011, halo: 0.045, color: 0x3f86ff, core: 0x9cc4ff, flake: true, reach: 1.2 },
                place: [
                    [900, 235.725, -10.888, 6.088], [904, 235.71, -10.901, 6.108], [908, 235.699, -10.921, 6.124], [912, 235.697, -10.947, 6.133], [915, 235.7, -10.969, 6.135],
                    [918, 235.708, -10.988, 6.133], [921, 235.72, -11.004, 6.127], [924, 235.734, -11.015, 6.118], [930, 235.763, -11.032, 6.098], [933, 235.775, -11.045, 6.089],
                    [937, 235.786, -11.068, 6.081], [940, 235.789, -11.089, 6.079], [943, 235.786, -11.11, 6.08], [947, 235.776, -11.133, 6.088], [950, 235.765, -11.145, 6.096],
                    [956, 235.738, -11.163, 6.113], [959, 235.726, -11.174, 6.12], [962, 235.717, -11.188, 6.123], [965, 235.712, -11.207, 6.123], [969, 235.713, -11.235, 6.116],
                    [972, 235.718, -11.253, 6.107], [974, 235.723, -11.263, 6.1], [977, 235.732, -11.274, 6.089], [980, 235.741, -11.282, 6.08], [984, 235.749, -11.292, 6.072],
                    [986, 235.752, -11.299, 6.07], [989, 235.752, -11.311, 6.071], [996, 235.747, -11.345, 6.083], [1000, 235.744, -11.359, 6.089], [1003, 235.742, -11.365, 6.091],
                    [1007, 235.742, -11.368, 6.092], [1061, 235.742, -11.369, 6.093], [1071, 235.737, -11.373, 6.105], [1083, 235.731, -11.379, 6.126], [1091, 235.729, -11.382, 6.139],
                ],
                size: [[899, 0], [900, 1], [1073, 1], [1091, 0]],
                light: [[899, 0], [900, 0.1], [1067, 0.12], [1091, 0]],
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
