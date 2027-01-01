/** AIGEN
 * prompt 1: allow steeper slopes, stop characters standing in the air beside a ledge, and stop enemies walking off edges
 * prompt 2: let the player climb back out of the steep Forest pocket behind the rocks
 * prompt 3: free the player from the spot at (46.2, -15.4, 38.6), where the ground is 61-63 degrees
 * prompt 4: take the limits from the active map, because the new one closes its paths with banks of 50 degrees
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { MAP } from "../maps/index.js";

export const MAX_SLOPE_CLIMB_ANGLE = THREE.MathUtils.degToRad(MAP.slopes.climb);
export const MIN_SLOPE_SLIDE_ANGLE = THREE.MathUtils.degToRad(MAP.slopes.slide);
// AIGEN: prompt: a player who got wedged between steep faces may climb out as steeply as on the old map, whatever the limits of the active map are
export const WEDGED_CLIMB_ANGLE = THREE.MathUtils.degToRad(65);
export const WEDGED_SLIDE_ANGLE = THREE.MathUtils.degToRad(60);

const DOWN = new THREE.Vector3(0, -1, 0);
const IGNORED_TAGS = ["enemy"];
const FOOT_OFFSETS = [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]];
const RING = Array.from({ length: 8 }, (_, i) => [
    Math.cos((i * Math.PI) / 4),
    Math.sin((i * Math.PI) / 4),
]);
const _origin = new THREE.Vector3();

/** AIGEN
 * prompt: find out how steep the ground under him is, for the slippery ledges
 */
export function castDown(model, x, y, z, length) {
    _origin.set(x, y, z);
    return game?.Physics?.raycast(_origin, DOWN, length, model, IGNORED_TAGS) ?? null;
}

function hasGround(model, x, y, z, length) {
    return castDown(model, x, y, z, length) !== null; // AIMOD: moved into castDown()
}

/** AIGEN
 * prompt: measure a fall down to the floor itself, because the controller already counts as grounded up to half a metre above it
 * @returns {number} metres between his feet and the highest floor under them, 0 if there is none within a metre
 */
export function getGapToFloor(model) {
    const pos = model.getPosition();
    let gap = Infinity;
    for (const [x, z] of FOOT_OFFSETS) {
        _origin.set(pos.x + x, pos.y + 0.4, pos.z + z);
        const hit = game?.Physics?.raycast(_origin, DOWN, 1.4, model, IGNORED_TAGS);
        if (hit) gap = Math.min(gap, hit.distance - 0.4);
    }
    return Number.isFinite(gap) ? Math.max(0, gap) : 0;
}

// Horizontal unit direction that slides a character off a corner its feet are no longer over, or null
export function getLedgePush(model, cc) {
    if (!cc?.grounded || !game?.Physics) return null;
    const pos = model.getPosition();
    const y = pos.y + 0.4;

    if (FOOT_OFFSETS.some(([x, z]) => hasGround(model, pos.x + x, y, pos.z + z, 1.0))) return null;

    let sumX = 0;
    let sumZ = 0;
    for (const [x, z] of RING) {
        if (hasGround(model, pos.x + x * 0.55, y, pos.z + z * 0.55, 1.0)) {
            sumX += x;
            sumZ += z;
        }
    }
    const length = Math.hypot(sumX, sumZ);
    if (length < 0.3) return null; // ground on both sides
    return { x: -sumX / length, z: -sumZ / length };
}

/** AIGEN
 * prompt: the player gets slow and choppy while fighting on the lift, and sometimes something invisible stops him from walking off it
 * Rapier can't move a capsule that rests a hair closer to a flat floor than the controller's offset. Leaning while locked on tilts
 * the capsule into that range, and stepping off the platform can leave it there for good. If most of a step gets lost, this tries
 * it again with a tiny lift and keeps the result that gets further, so a real wall still stops the character.
 * @returns {{ x: number, y: number, z: number, grounded: boolean }}
 */
const UNSTICK_LIFT = 0.002; // metres
export function moveAcrossGround(model, cc, x, z) {
    const { controller } = cc;
    // 8 = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
    controller.computeColliderMovement(model.collider, { x, y: 0, z }, 8);
    const first = controller.computedMovement();
    const grounded = controller.computedGrounded();
    const wanted = Math.hypot(x, z);
    const moved = Math.hypot(first.x, first.z);
    if (wanted < 1e-5 || !grounded || moved > wanted * 0.5) return { x: first.x, y: first.y, z: first.z, grounded };

    controller.computeColliderMovement(model.collider, { x, y: UNSTICK_LIFT, z }, 8);
    const second = controller.computedMovement();
    const best = Math.hypot(second.x, second.z) > moved + wanted * 0.3 ? second : first;
    return { x: best.x, y: best.y, z: best.z, grounded };
}

/** AIGEN
 * prompt: put two characters at a fixed distance for a grab without pushing either into a wall or over an edge
 * Slides a character by (x, z) metres at once, ignoring the other character's collider. Returns how many metres of it were possible.
 */
export function slideCharacter({ model, cc }, x, z, ignored = null) {
    const length = Math.hypot(x, z);
    if (length < 0.01 || !cc?.controller || !model?.collider) return 0;
    const safe = limitToGround(model, { x, z }, 1);
    if (safe.x !== x || safe.z !== z) return 0;
    const ignoredHandle = ignored?.collider?.handle;
    // 8 = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
    cc.controller.computeColliderMovement(model.collider, { x, y: 0, z }, 8, undefined, (other) => other.handle !== ignoredHandle);
    const move = cc.controller.computedMovement();
    const pos = model.getPosition();
    model.setPosition(pos.x + move.x, pos.y + move.y, pos.z + move.z);
    return (move.x * x + move.z * z) / length;
}

// Trims a horizontal velocity so it never leads over a drop deeper than 1.5 m
// AIMOD: prompt: a leaping boss keeps moving in the air: lift is how many metres it is above the ground it jumped from
export function limitToGround(model, vel, dt, lift = 0) {
    if (!game?.Physics) return vel;
    const pos = model.getPosition();
    const safe = (x, z) => {
        const speed = Math.hypot(x, z);
        if (speed < 0.01) return true;
        const reach = (0.3 + speed * dt) / speed;
        return hasGround(model, pos.x + x * reach, pos.y + 0.5, pos.z + z * reach, 2.0 + lift);
    };

    if (safe(vel.x, vel.z)) return vel;
    if (Math.abs(vel.x) >= 0.01 && safe(vel.x, 0)) return { x: vel.x, z: 0 };
    if (Math.abs(vel.z) >= 0.01 && safe(0, vel.z)) return { x: 0, z: vel.z };
    return { x: 0, z: 0 };
}
