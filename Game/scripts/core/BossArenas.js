/** AIGEN
 * prompt 1: finalArena() and geronCourt() in the browser console start right in front of a boss, to watch his cutscene and test his fight before he is placed in the world for good
 * prompt 2: the same table places both bosses in the world (MainLoop.js)
 * For each boss: the marker he stands on, his fog gate, and the way he faces (0 is +z).
 */
import finalBoss from "../../data/bosses/final_boss.js";
import geronBoss from "../../data/bosses/geron.js";

export const BOSS_ARENAS = {
    final_boss: { def: finalBoss, marker: "BOSS_KING", gate: "FOG_GATE_G4", yaw: 0 },
    geron: { def: geronBoss, marker: "BOSS_GERON", gate: "FOG_GATE_C05", yaw: -Math.PI / 2 },
};

const INSIDE = 1.75; // metres past the fog gate

/** Where the player starts, given the gate's place: just inside it. */
export function besideGate({ yaw }, gate) {
    gate.x -= Math.sin(yaw) * INSIDE;
    gate.y += 0.25;
    gate.z -= Math.cos(yaw) * INSIDE;
    return gate;
}
