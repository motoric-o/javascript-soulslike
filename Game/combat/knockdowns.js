/** AIGEN
 * prompt: a boss move can knock the player down, and the moveset data says how: "thrust" throws them backwards, "launch" throws them up and they come down on their back
 * - Set `knockdown` on a move, or on one of its hitWindows, to a name from this list (EnemyConfigSchema.js)
 * - The clips stay in place, so the push is here. The height of the launch is part of its clip
 * - Times are clip time, frame / 30. If a fall is too fast or too slow, change the clip and then these numbers, not the playback speed
 *
 * clip: played once from the hit
 * distance: metres away from the attacker. Full speed until `slam`, when the back hits the floor, then a skid that stops at `stop`
 * getUp: when the body lies still and the player starts to get up
 * impacts: the slam and the bounces after it, each with a volume and camera shake strength
 */
export const KNOCKDOWNS = Object.freeze({
    thrust: {
        clip: "Knockdown_Thrust",
        distance: 2.6,
        slam: 0.33,
        stop: 0.8,
        getUp: 0.85,
        impacts: [{ time: 0.3, volume: 1.2, shake: 0.45 }, { time: 0.57, volume: 0.6, shake: 0.15 }, { time: 0.73, volume: 0.35, shake: 0 }],
    },
    launch: {
        clip: "Knockdown_Launch",
        distance: 1.6,
        slam: 0.63,
        stop: 1.1,
        getUp: 1.27,
        impacts: [{ time: 0.63, volume: 1.5, shake: 0.6 }, { time: 0.97, volume: 0.7, shake: 0.2 }, { time: 1.17, volume: 0.4, shake: 0 }],
    },
});
