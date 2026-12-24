/** AIGEN
 * prompt 1: the King breaks and changes into Orin, The First Remnant, from 01_RemnantIntro.blend; black fog hides the change
 * prompt 2: he slowly raises his sword as the fog opens, until Orin stands there in his idle stance
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/remnant_intro (tools/blender/export_cutscene.py).
 */
export default {
    folder: "./cutscenes/remnant_intro",
    scene: "world",
    focus: [222.06, -51.5, -129],
    actors: { player: "player", king: { boss: "final_boss", form: 0 }, remnant: { boss: "final_boss", form: 1 } },
    swap: { frame: 346, hide: "king", show: "remnant" }, // inside the thickest fog
    lines: [
        { from: 92, to: 178, text: "The same wounds. The same silence." },
        { from: 189, to: 252, text: "Every shame, every regret." },
        { from: 290, to: 380, text: "I built a kingdom out of them." },
        { from: 400, to: 482, text: "And you would call it foolish to stay." },
        { from: 497, to: 580, text: "Where else would someone like us belong?" },
    ],
    effects: {
        // [frame, strength]; 1 hides him completely. A jump of one frame is a cut
        fog: {
            around: ["king", "remnant"],
            body: [[40, 0], [125, 0.4], [184, 0.6], [185, 0.1], [245, 0.2], [257, 0.2], [282, 0.6], [302, 1], [376, 1], [446, 1]],
            clear: [[366, 0], [438, 1]], // it drifts away outward while he raises his sword
            ground: [[85, 0], [185, 0.15], [258, 0.5], [282, 0.8], [362, 1], [432, 0.5], [486, 0.3]],
            specks: [[1, 0], [85, 0.25], [185, 0.6], [282, 1], [412, 0.7], [486, 0.25]],
        },
        glow: { weaponOf: "remnant", share: [[348, 0], [392, 1]] }, // his sword lights up as it leaves the water, so it shows through the fog
        memories: { into: "king", from: 92, to: 350 }, // the Memories around the arena stream into him
        hits: [{ frame: 260, at: [221.93, -52.4, -126.48], splash: 1, shake: 0.025 }], // the blade
    },
};
