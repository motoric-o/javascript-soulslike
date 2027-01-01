/** AIGEN
 * prompt 1: finalArena() and geronCourt() in the browser console start right in front of a boss, to watch his cutscene and test his fight before he is placed in the world for good
 * prompt 2: the same table places both bosses in the world (MainLoop.js)
 * prompt 3: read the marker, fog gate, facing and arena radius from the active map
 * For each boss: the marker he stands on, his fog gate, and the way he faces (0 is +z). See bossArenas in Game/maps.
 */
import finalBoss from "../../data/bosses/final_boss.js";
import geronBoss from "../../data/bosses/geron.js";
import { MAP } from "../../maps/index.js";
import { isAreaReady } from "../../maps/placement.js";

export const BOSS_ARENAS = {
    final_boss: { def: finalBoss, ...MAP.bossArenas.final_boss },
    geron: { def: geronBoss, ...MAP.bossArenas.geron },
};

/** False while the files of his part of the map haven't arrived. */
export function isArenaReady({ area }) {
    return isAreaReady(MAP, area);
}

const INSIDE = 1.75; // metres past the fog gate

/** Where the player starts, given the gate's place: just inside it. */
export function besideGate({ yaw }, gate) {
    gate.x -= Math.sin(yaw) * INSIDE;
    gate.y += 0.25;
    gate.z -= Math.cos(yaw) * INSIDE;
    return gate;
}
