/** AIGEN
 * prompt: what the three endings share: only Orin on the stage, his sword and shield standing in the pool, and the echo in his hands
 * All three open with the same shots, from the same poses.
 */
export const ARENA = [222.06, -51.5, -129]; // the middle of the arena, for its lamps

export const ENDING = {
    scene: "world",
    actors: { player: "player" },
    endsBlack: true,
    alone: true, // everyone else is hidden
    gear: { // the hand that would hold each of them like that; works with whatever is equipped
        rightHand: { position: [221.2482, -51.4977, -127.2614], quaternion: [-0.74485, 0.06926, 0.07829, 0.65899] },
        leftHand: { position: [221.1116, -51.9748, -127.4837], quaternion: [0.51292, 0.60291, -0.48674, 0.36947] },
    },
};

export const FRONT_LIGHT = { color: 0xb8d1ff, distance: 8, place: [[1, 223.56, -50.3, -130.2]], strength: [[1, 2]] }; // so his armor doesn't turn black
