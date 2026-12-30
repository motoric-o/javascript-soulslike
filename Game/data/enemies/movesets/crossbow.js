/** AIGEN
 * prompt 1: guards and bandits carry a crossbow and a blade: they shoot from a distance, draw the blade when the player gets close, and go back to the crossbow when the player gets away
 * Shared by guard_crossbow.js and bandit_crossbow.js. An enemy gets a crossbow with two things:
 * - ranged: createRanged(), the second weapon and when he changes between the two
 * - attacks: createCrossbowMoves() added to his blade's moves
 * prompt 2: they have to charge the crossbow after a shot, with the player's animation
 * His model needs the clips CrossbowIdle, CrossbowShoot, CrossbowReload and CrossbowSwap. EnemyAI and Enemy only read config.ranged, never who he is.
 */

/** The same fit as the player's crossbow (data/items/weapons/crossbow.js). */
const CROSSBOW = Object.freeze({
    modelUrl: "/models/Items/Crossbow/Crossbow.glb",
    attachConfig: { bone: "RightHand", position: [-0.01, 0.313, -0.115], rotation: [-1.735, 0.147, -0.267], scale: 0.5 },
    stowConfig: { bone: "UpperTorso", position: [0, 0.2, 0.3], rotation: [-1.4066, -0.147, 2.8746], scale: 0.5 },
    muzzle: [-0.01, 0.58, -0.13], // where the bolt leaves, in the hand's space
});

/**
 * @param {object} options
 * @param {{bone: string, position: number[], rotation: number[]}} options.bladeStow where the blade hangs while he holds the crossbow
 * @param {number} [options.idealRange] metres he keeps from the player
 * @param {number} [options.maxRange] the farthest he shoots from
 * @param {{distance: number, time: number}} [options.toMelee] he draws the blade after this many seconds with the player closer than this
 * @param {{distance: number, time: number}} [options.toRanged] he takes the crossbow after this many seconds with the player in sight and farther than this
 * @param {number} [options.reloadTime] seconds he needs to charge it after a shot; he can walk meanwhile
 * @param {number} [options.swapCooldown] seconds between two changes
 */
export function createRanged({ bladeStow, idealRange = 10, maxRange = 15, reloadTime = 1.7, toMelee = { distance: 4.5, time: 0.4 }, toRanged = { distance: 8, time: 1.2 }, swapCooldown = 3 }) {
    return { weapon: CROSSBOW, idleClip: "CrossbowIdle", bladeStow, idealRange, maxRange, reloadTime, toMelee, toRanged, swapCooldown };
}

/** @param {{damage: number, poiseDamage: number, nextDelay?: number}} shot nextDelay: the shortest time between the end of one shot and the start of the next, in seconds. The charge (ranged.reloadTime) runs meanwhile, so raise this to make him shoot less often */
export function createCrossbowMoves({ damage, poiseDamage, nextDelay = 0.5 }) {
    const common = { isOpener: false, parryable: false, harmless: true, staminaCost: 0, lungeSpeed: 0, lungeDuration: 0, aimOffset: 0, predict: 0 };
    const swap = { ...common, clip: "CrossbowSwap", stateDuration: 0.9, trackUntil: 0.9, fadeIn: 0.12 }; // the hand is at the other weapon on frame 11
    return [
        {
            ...common,
            id: "crossbow_shot",
            weaponMode: "ranged",
            clip: "CrossbowShoot",
            windup: { clipTime: 0.3, duration: 0.9 }, // the string lets go on frame 9 of the clip, after 0.9 s of aiming
            activeStart: 0.9,
            activeEnd: 0.95,
            stateDuration: 1.9,
            nextDelay,
            trackUntil: 0.75, // he aims until just before the shot
            fadeIn: 0.14,
            projectile: { time: 0.9, speed: 24, range: 18, radius: 0.08, damage, poiseDamage, predict: 0.5 },
        },
        { ...swap, id: "draw_blade", weaponMode: "ranged", nextDelay: 0.3, weaponSwap: { time: 0.37, to: "melee" } },
        { ...swap, id: "draw_crossbow", weaponMode: "melee", nextDelay: 0.5, weaponSwap: { time: 0.37, to: "ranged" } },
    ];
}
