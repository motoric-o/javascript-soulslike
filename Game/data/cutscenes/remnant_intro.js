/** AIGEN
 * prompt 1: the King breaks and changes into Orin, The First Remnant, from 01_RemnantIntro.blend; black fog hides the change
 * prompt 2: he slowly raises his sword as the fog opens, until Orin stands there in his idle stance
 * prompt 3: his recorded voice lines: longer shots with silences between the lines, everything at its new time, and the blade hits the ground on the "gret" of "regret"
 * prompt 4: sound effects: his fall, the slam, the fog closing and opening, and the sword as it leaves the water
 * prompt 5: metal impacts as the blade catches his fall and as he slams it down
 * prompt 6: both are a deeper copy of the slam of Geron's halberd instead of a clang
 * prompt 7: louder, now that the slam is made to be heard
 * prompt 8: quieter splashes and louder clangs, the one on "gret" higher; only his voice is heard once the screen is black
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/remnant_intro (tools/blender/export_cutscene.py).
 */
export default {
    folder: "./cutscenes/remnant_intro",
    scene: "world",
    focus: [222.06, -51.5, -129],
    actors: { player: "player", king: { boss: "final_boss", form: 0 }, remnant: { boss: "final_boss", form: 1 } },
    swap: { frame: 549, hide: "king", show: "remnant" }, // inside the thickest fog
    lines: [
        { from: 108, to: 256, text: "The same wounds. The same silence." },
        { from: 328, to: 470, text: "Every shame, every regret." },
        { from: 539, to: 655, text: "I built a kingdom out of them." },
        { from: 713, to: 834, text: "And you would call it foolish to stay." },
        { from: 882, to: 1000, text: "Where else would someone like us belong?" },
    ],
    effects: {
        // [frame, strength]; 1 hides him completely. A jump of one frame is a cut
        fog: {
            around: ["king", "remnant"],
            body: [[40, 0], [175, 0.4], [308, 0.6], [309, 0.1], [425, 0.2], [449, 0.2], [485, 0.6], [505, 1], [688, 1], [758, 1]],
            clear: [[678, 0], [750, 1]], // it drifts away outward while he raises his sword
            ground: [[85, 0], [309, 0.15], [450, 0.5], [485, 0.8], [674, 1], [744, 0.5], [840, 0.3]],
            specks: [[1, 0], [85, 0.25], [309, 0.6], [485, 1], [724, 0.7], [840, 0.25]],
        },
        glow: { weaponOf: "remnant", share: [[662, 0], [704, 1]] }, // his sword lights up as it leaves the water, so it shows through the fog
        memories: { into: "king", from: 104, to: 553 }, // the Memories around the arena stream into him
        hits: [{ frame: 451, at: [221.93, -52.4, -126.48], splash: 1, shake: 0.025 }], // the blade, on "gret"
        sounds: {
            onlyVoiceFrom: 840, // the cut to black
            cues: [ // the files start with a short silence, so his subtitles come a few frames later
                { frame: 104, sound: "remnantIntroLine1" },
                { frame: 324, sound: "remnantIntroLine2" },
                { frame: 536, sound: "remnantIntroLine3" },
                { frame: 712, sound: "remnantIntroLine4" },
                { frame: 712, sound: "remnantIntroLine4King" }, // not a layer, so skipping stops it too
                { frame: 880, sound: "remnantIntroLine5" },
                { frame: 5, sound: "remnantStep", volume: 0.6 }, // staggers
                { frame: 8, sound: "remnantStep", volume: 0.5 },
                { frame: 15, sound: "remnantFallClang", volume: 1.15 }, // the blade catches him
                { frame: 15, sound: "remnantSlam", volume: 0.5 },
                { frame: 17, sound: "remnantSlamDeep", volume: 0.5 },
                { frame: 18, sound: "remnantSlamStone", volume: 0.45 },
                { frame: 19, sound: "splash", volume: 0.3 },
                { frame: 24, sound: "remnantStep", volume: 0.35 }, // his hand
                { frame: 370, sound: "kingCloth", volume: 0.6 }, // gets up
                { frame: 389, sound: "kingWade", volume: 0.7 }, // the blade leaves the water
                { frame: 443, sound: "remnantSwing", volume: 0.5 }, // loudest just before it lands
                { frame: 451, sound: "remnantSlamClang", volume: 1.1 }, // on "gret"
                { frame: 451, sound: "remnantSlam", volume: 0.5 },
                { frame: 453, sound: "remnantSlamDeep", volume: 0.5 },
                { frame: 454, sound: "remnantSlamStone", volume: 0.45 },
                { frame: 454, sound: "splash", volume: 0.2 }, // after the hit, so it does not blur it
                { frame: 485, sound: "remnantFogRise" }, // the fog closes around him
                { frame: 513, sound: "kingWade", volume: 0.6 }, // stands up inside it
                { frame: 673, sound: "kingWade", volume: 0.7 }, // Orin's blade leaves the water
                { frame: 673, sound: "kingSwordFree", volume: 0.4 },
                { frame: 678, sound: "remnantFogClear" },
                { frame: 684, sound: "kingSwordRaise" },
                { frame: 702, sound: "remnantStep", volume: 0.6 }, // his feet settle
                { frame: 732, sound: "remnantStep", volume: 0.4 },
            ],
        },
    },
};
