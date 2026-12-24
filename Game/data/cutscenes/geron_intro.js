/** AIGEN
 * prompt: Geron meets Orin at the fountain before his fight, from 06_GeronIntro.blend
 * All times are Blender frames. The camera, cuts and poses are in public/cutscenes/geron_intro (tools/blender/export_cutscene.py).
 */
export default {
    folder: "./cutscenes/geron_intro",
    scene: "world",
    focus: [234, -12, -3.5],
    actors: { player: "player", geron: { boss: "geron", form: 0 } },
    alone: true,
    lines: [
        { from: 128, to: 188, text: "Well, look who has returned." },
        { from: 192, to: 272, text: "I thought the kingdom had seen the last of you." },
        { from: 300, to: 342, text: "Stand aside, Geron." },
        { from: 446, to: 498, text: "Still the same, I see." },
        { from: 502, to: 577, text: "Always believing yourself to be in the right." },
        { from: 596, to: 637, text: "Move." },
        { from: 655, to: 717, text: "I have no intention of fighting you." },
        { from: 748, to: 812, text: "Then you should have stayed away." },
    ],
    effects: {
        fill: { color: 0xa9bfe0, offset: [-1.2, 1.4, 0.3], distance: 16, decay: 1.1, strength: 7 }, // the moon is behind Geron
        puffs: { hits: [{ frame: 822, at: [241.62, -12.4, -4.78], size: 0.9 }], look: { color: 0x5b5a5c, alpha: 0.35 } }, // the halberd's lower end
    },
};
