/** AIGEN
 * prompt 1: the ashen ending from 04_EndingAshen.blend: the echo loses its colour and turns to dust, and Orin leaves a gray kingdom where only one last flake is still blue
 * prompt 2: the Memories float around him, lose their colour with the echo and fly out with its dust, to the end of the hallway
 * prompt 3: the last flake falls slowly like something soft, the hands hold it longer, and Orin walks on over the bridge until the screen is black
 * prompt 4: his recorded voice lines: one more breath in shot 1 and longer holds, and the echo turns to ash on "you never mattered"
 * prompt 5: sound effects: the hum and release of the echo, his steps out of the dark hall, and a gray world with only wind and his steps
 * prompt 6: he walks with the polished walk of the game, so his steps are heard at its slower pace
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/ending_ashen (tools/blender/export_cutscene.py).
 */
import { ARENA, ENDING, FRONT_LIGHT } from "./stage.js";

const OUTSIDE = 837; // the screen is black until 922

export default {
    ...ENDING,
    folder: "./cutscenes/ending_ashen",
    lingers: 3, // his last steps and the wind die away on black
    focus: [[1, ARENA], [OUTSIDE, [226, -12, -4]]],
    fades: [{ frame: 922, black: false, seconds: 1.15 }, { frame: 1560, black: true, seconds: 1.6 }],
    lines: [
        { from: 29, to: 95, text: "And what of me?" },
        { from: 111, to: 284, text: "After all that I have carried... will you simply let me disappear?" },
        { from: 321, to: 421, text: "I cannot carry you forever." },
        { from: 457, to: 578, text: "But that does not mean you never mattered." },
    ],
    effects: {
        memories: { withDust: true, gray: [[509, 0], [589, 1]] },
        lights: [{ ...FRONT_LIGHT, strength: [[OUTSIDE - 1, 2], [OUTSIDE, 0]] }],
        ashenFrom: OUTSIDE,
        orbs: [
            {
                place: [[1, 222.06, -51.29, -128.095]],
                size: [[539, 1], [578, 0.815], [618, 0.533], [657, 0]],
                gray: [[509, 0], [589, 1]],
                light: [[509, 2.2], [578, 1.5], [618, 0.8], [658, 0]],
            },
            { // the last flake: sways down like a feather and lands in his palm at 1144
                look: { radius: 0.011, halo: 0.045, color: 0x3f86ff, core: 0x9cc4ff, flake: true, reach: 1.2 },
                place: [
                    [1037, 235.725, -10.888, 6.088], [1041, 235.71, -10.901, 6.108], [1045, 235.699, -10.921, 6.124], [1049, 235.697, -10.947, 6.133], [1052, 235.7, -10.969, 6.135],
                    [1055, 235.708, -10.988, 6.133], [1058, 235.72, -11.004, 6.127], [1061, 235.734, -11.015, 6.118], [1067, 235.763, -11.032, 6.098], [1070, 235.775, -11.045, 6.089],
                    [1074, 235.786, -11.068, 6.081], [1077, 235.789, -11.089, 6.079], [1080, 235.786, -11.11, 6.08], [1084, 235.776, -11.133, 6.088], [1087, 235.765, -11.145, 6.096],
                    [1093, 235.738, -11.163, 6.113], [1096, 235.726, -11.174, 6.12], [1099, 235.717, -11.188, 6.123], [1102, 235.712, -11.207, 6.123], [1106, 235.713, -11.235, 6.116],
                    [1109, 235.718, -11.253, 6.107], [1111, 235.723, -11.263, 6.1], [1114, 235.732, -11.274, 6.089], [1117, 235.741, -11.282, 6.08], [1121, 235.749, -11.292, 6.072],
                    [1123, 235.752, -11.299, 6.07], [1126, 235.752, -11.311, 6.071], [1133, 235.747, -11.345, 6.083], [1137, 235.744, -11.359, 6.089], [1140, 235.742, -11.365, 6.091],
                    [1144, 235.742, -11.368, 6.092], [1198, 235.742, -11.369, 6.093], [1208, 235.737, -11.373, 6.105], [1220, 235.731, -11.379, 6.126], [1228, 235.729, -11.382, 6.139],
                ],
                size: [[1036, 0], [1037, 1], [1210, 1], [1228, 0]],
                light: [[1036, 0], [1037, 0.1], [1204, 0.12], [1228, 0]],
            },
        ],
        dust: {
            // x, y, z, width: down between his fingers, through the door (-110) and around the bend at the end of the hallway
            path: [
                [222.06, -51.286, -128.095, 0], [222.16, -51.446, -128.075, 0.02], [222.68, -51.74, -127.7, 0.08], [222.91, -51.78, -125.9, 0.2], [222.51, -51.45, -120.6, 0.45],
                [222.06, -50.9, -110.8, 0.6], [222.1, -50.6, -100, 0.8], [222.6, -50.5, -91, 0.8], [224, -50.5, -84.5, 0.75], [225, -50.5, -77, 0.75],
            ],
            from: 539, over: 112, life: [225, 285], ease: 2.3, hurry: 0.3, sway: 0.12, grow: 2.6,
            count: 3200, size: [0.002, 0.0075],
            color: 0x9a9a9e, glow: 0.75,
        },
        sounds: {
            quietWorldFrom: OUTSIDE, // no fires and no birds in the gray world
            steps: [
                { of: "player", on: [226, -12, -4], at: [[844, 0.25], [866, 0.33], [889, 0.41], [912, 0.5]] }, // on black, coming out of the castle
                { of: "player", at: [[934, 0.55], [956, 0.55], [979, 0.55], [1002, 0.55], [1024, 0.55]] },
                { of: "player", at: [[1303, 0.55], [1326, 0.55], [1348, 0.55], [1370, 0.55], [1393, 0.55], [1416, 0.55], [1438, 0.55], [1460, 0.55], [1483, 0.55], [1506, 0.55], [1528, 0.55], [1550, 0.5], [1573, 0.41], [1596, 0.33], [1618, 0.25]] }, // over the bridge, and on into the black
            ],
            cues: [
                { frame: 1, sound: "echoOrbHum", loop: true, until: 539, fade: 3.5 }, // goes silent as the echo turns to ash
                { frame: 10, sound: "ashenSwell" }, // AIGEN: a reverse swell that ends as the first word begins
                { frame: 25, sound: "ashenLine1" },
                { frame: 112, sound: "ashenLine2" },
                { frame: 314, sound: "armorRattle", volume: 0.6 }, // lifts his head
                { frame: 318, sound: "ashenLine3" },
                { frame: 452, sound: "ashenLine4" },
                { frame: 490, sound: "armorRattle", volume: 0.8 }, // opens his hands
                { frame: 530, sound: "echoRelease", volume: 0.6 }, // whispers rise with the ash, and end in a sigh after "mattered"
                { frame: 591, sound: "verdantDust" }, // it flies past, out of the hall
                { frame: 612, sound: "armorRattle", volume: 0.7 }, // lowers his hands
                { frame: 646, sound: "verdantDustHiss" },
                { frame: 850, sound: "ashenWind", loop: true },
                { frame: 1144, sound: "ashenFlake" }, // lands in his palm
                { frame: 1198, sound: "armorRattle", volume: 0.6 }, // closes his hand
            ],
        },
    },
};
