/** AIGEN
 * prompt 1: the verdant ending from 03_EndingVerdant.blend: Orin forgives the First Remnant, whose echo turns to dust that flies out into the kingdom, and stays while the arena falls in on him
 * prompt 2: the Memories float around him again and fly out with the dust, which goes on to the end of the hallway
 * prompt 3: he is still going down on his knee when shot 1 cuts to shot 2, so the orb follows his hands through the cut
 * prompt 4: his recorded voice lines: one more breath before he kneels, a longer prayer, and the orb turns to dust on the "give" of "forgive"
 * prompt 5: sound effects: the hum of the orb, kneeling, the dust flying out, the rumble and the falling stones, and the last one crushing him
 * prompt 6: a calmer orb, a new release sound, sand hissing as the dust leaves the hall, and no landing thud as he kneels or sits
 * prompt 7: glass breaks now and then in the collapse, and the last sounds die away on black before the epilogue
 * prompt 8: distant booms and collapses fill the background between the stones
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/ending_verdant (tools/blender/export_cutscene.py).
 */
import { ARENA, ENDING, FRONT_LIGHT } from "./stage.js";

export default {
    ...ENDING,
    folder: "./cutscenes/ending_verdant",
    focus: ARENA,
    lingers: 3.5, // the last crash and its echo end after about 2 seconds, then a short silence
    lines: [
        { from: 56, to: 212, text: "Was I truly wrong... to wish that someone would remember?" },
        { from: 337, to: 430, text: "No. But it's okay." },
        { from: 461, to: 520, text: "And I forgive you." },
    ],
    effects: {
        memories: { withDust: true },
        lights: [FRONT_LIGHT],
        orbs: [{
            // between his hands, and in the air where they were once he lowers them
            place: {
                carriedBy: "player", offset: [[250, 0, 0.125, -0.157], [325, 0, 0.135, -0.1545]], float: 0.003, period: 110,
                leaves: [520, 550], stays: [222.06, -51.572, -128.087],
            },
            size: [[478, 1], [527, 0.744], [567, 0.435], [586, 0]],
            light: [[487, 2.2], [527, 1.6], [567, 0.8], [607, 0]],
        }],
        dust: {
            // x, y, z, width: up out of his hands, through the door (-110) and around the bend at the end of the hallway
            path: [
                [222.06, -51.584, -128.088, 0], [222.08, -51.084, -128.088, 0.02], [222.26, -50.35, -127.72, 0.1], [222.41, -50, -125.2, 0.35], [222.21, -49.8, -119.1, 0.9],
                [222.06, -49.9, -110.5, 0.75], [222.1, -49.9, -100, 1], [222.6, -50.1, -91, 0.9], [224, -50.2, -84.5, 0.8], [225, -50.2, -77, 0.8],
            ],
            from: 478, over: 103, life: [180, 232], ease: 3.1, hurry: 0.18, sway: 0.16, grow: 4.5,
            count: 2400, size: [0.0018, 0.006],
        },
        // [start frame, landing frame, x, z, height it falls from, height it lies at, width, height, depth, x and z it starts from if it doesn't fall straight]
        stones: [
            // around him
            [789, 838, 217.46, -121.1, -39, -51.89, 0.57, 0.42, 0.54],
            [804, 853, 225.46, -118.1, -39, -51.84, 1.1, 0.79, 0.78],
            [821, 870, 227.66, -124.4, -39, -51.87, 0.93, 0.58, 0.49],
            [836, 884, 215.66, -124.6, -39, -51.79, 1.4, 0.87, 0.8],
            [841, 890, 224.66, -122.4, -39, -52.33, 0.68, 0.36, 0.67],
            [881, 930, 218.46, -117.1, -39, -51.81, 1.15, 1.01, 0.73],
            [898, 947, 226.46, -126.4, -39, -52.3, 0.96, 0.76, 0.73],
            [916, 964, 216.86, -119, -39, -51.76, 1.28, 0.91, 1.19],
            [932, 980, 228.66, -120.2, -39, -51.74, 1.13, 1.14, 1.39],
            [942, 992, 219.36, -124, -39, -52.34, 0.65, 0.37, 0.63],
            [960, 1008, 225.26, -120, -39, -51.69, 1.72, 1.59, 1.63],
            [973, 1022, 218.46, -126.4, -39, -52.27, 0.78, 0.92, 0.91],
            [989, 1038, 223.86, -124.6, -39, -52.31, 0.82, 0.79, 0.7],
            [999, 1048, 227.46, -128.8, -39, -52.24, 1.01, 0.67, 0.91],
            [1012, 1060, 220.46, -121.4, -39, -51.72, 1.68, 1.14, 1.53],
            [1021, 1070, 217.46, -128.6, -39, -52.27, 1.1, 0.91, 0.67],
            [1029, 1078, 224.96, -126, -39, -52.26, 1.48, 0.9, 1.01],
            [785, 834, 218.86, -132.8, -39, -51.86, 0.85, 0.71, 0.65],
            [802, 850, 223.26, -135, -39, -51.79, 1.12, 0.83, 1.02],
            [812, 861, 216.66, -131, -39, -51.83, 1.16, 0.64, 0.97],
            [826, 874, 220.66, -136.4, -39, -51.74, 1.51, 0.88, 1.13],
            [833, 882, 225.46, -132.6, -39, -51.84, 0.82, 0.54, 0.8],
            [844, 892, 219.06, -137.1, -39, -51.72, 1.53, 1.11, 1.62],
            [849, 899, 221.46, -132.2, -39, -52.34, 0.45, 0.55, 0.46],
            // they close the entrance
            [808, 844, 220.36, -111.6, -44.5, -51.55, 1.68, 0.92, 1.73],
            [815, 851, 223.56, -111.82, -44.5, -51.5, 1.59, 1.57, 1.27],
            [822, 858, 221.86, -111.38, -44.5, -51.45, 1.72, 1.62, 1.44],
            [826, 862, 224.46, -111.6, -44.5, -51.6, 1.55, 1.38, 1.38],
            [835, 868, 221.16, -111.81, -44.5, -50.35, 1.98, 1.84, 1.48],
            [841, 873, 222.96, -111.38, -44.5, -50.25, 1.62, 1.66, 1.51],
            [843, 876, 219.96, -111.61, -44.5, -50.5, 1.37, 1.21, 1.61],
            [847, 880, 224.06, -111.81, -44.5, -50.3, 1.62, 1.04, 1.39],
            [856, 885, 222.06, -111.38, -44.5, -49.2, 1.78, 1.24, 1.42],
            [860, 889, 220.76, -111.61, -44.5, -49.1, 1.61, 1.47, 1.33],
            [863, 892, 223.36, -111.81, -44.5, -49, 1.65, 1.41, 1.61],
            [872, 897, 222.16, -111.38, -44.5, -48, 1.78, 1.21, 1.38],
            // onto the camera, and black
            [1064, 1090, 219.92, -129.96, -46.92, -51.5, 1.31, 0.88, 0.98, 220.59, -128.13],
        ],
        sounds: {
            cues: [ // the falling stones have their own sounds, see vfx/Rockfall.js
                { frame: 1, sound: "echoOrbHum", loop: true, until: 478, fade: 3.5 }, // goes silent as the orb turns to dust
                { frame: 34, sound: "verdantSwell" }, // AIGEN: a reverse swell that ends as the first word begins
                { frame: 52, sound: "verdantLine1" },
                { frame: 334, sound: "verdantLine2" },
                { frame: 439, sound: "verdantLine3" },
                { frame: 258, sound: "armorRattle", volume: 1 }, // he steps forward and goes down on his knee
                { frame: 268, sound: "stepWater", volume: 0.12 },
                { frame: 282, sound: "armorRattle", volume: 1.3 },
                { frame: 290, sound: "kingWade", volume: 0.5 }, // his knee slides into the water
                { frame: 452, sound: "echoRelease", volume: 0.6 }, // whispers rise, and end in a sigh as he has said "you"
                { frame: 530, sound: "verdantDust" }, // it flies past, out of the hall
                { frame: 585, sound: "verdantDustHiss" }, // the dust pours out through the door, most of it around 655
                { frame: 570, sound: "armorRattle", volume: 0.8 }, // lowers his hands
                { frame: 800, sound: "verdantTremor" },
                { frame: 806, sound: "verdantRumble", loop: true, until: 1088, fade: 0.5 },
                { frame: 817, sound: "armorRattle", volume: 0.8 }, // looks back
                // the castle comes down far away
                { frame: 828, sound: "verdantBoom" },
                { frame: 862, sound: "verdantFarCollapse" },
                { frame: 918, sound: "verdantFarCollapse" },
                { frame: 955, sound: "verdantBoom", volume: 0.8 },
                { frame: 995, sound: "verdantFarCollapse" },
                { frame: 1040, sound: "verdantBoom" },
                { frame: 822, sound: "verdantGlass" },
                { frame: 912, sound: "verdantGlass", volume: 0.8 },
                { frame: 971, sound: "verdantGlass" },
                { frame: 1031, sound: "verdantGlass", volume: 1.2 },
                { frame: 946, sound: "armorRattle", volume: 1.2 }, // sits down
                { frame: 954, sound: "kingWade", volume: 0.5 },
                { frame: 988, sound: "armorRattle", volume: 1.4 },
                { frame: 1084, sound: "verdantCrush", volume: 0.75 }, // loudest 6 frames later, as the last stone turns the screen black
            ],
        },
    },
};
