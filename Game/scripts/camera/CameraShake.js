/** AIGEN
 * prompt 1: camera shakes for heavy weapons that slam the ground or hit an enemy, and for ripostes
 * prompt 2: also shake the camera wherever else it fits (shockwaves, hits taken, guard breaks, the lift and gates)
 * - shakeCamera() can be called from anywhere; CameraController applies the shake after it has placed the camera
 * - Strength 1 is the biggest slam in the game, 0.2 is barely felt
 * - A weaker shake never replaces a stronger one that is still running, so they don't add up in a crowd
 * - Give `at` for anything that isn't the player's own doing: it fades with the distance to the camera
 */
import { Vector3 } from "../../../Engine/Util/Math.js";

const MAX_TILT = 0.032; // radians at strength 1; turning the view is felt more than moving it
const MAX_SHIFT = 0.1; // metres at strength 1
const NEAR = 5; // metres within which a shake keeps its full strength

const running = { strength: 0, time: 0, duration: 1 };
const cameraPos = Vector3();

function strengthLeft() {
    const left = Math.max(0, 1 - running.time / running.duration);
    return running.strength * left * left;
}

/**
 * @param {number} strength 0 to 1
 * @param {object} options
 * @param {object | null} options.at a position, or anything with a model, that the shake comes from
 * @param {number} options.range metres at which it is no longer felt
 * @param {number} options.duration seconds
 */
export function shakeCamera(strength, { at = null, range = 18, duration = 0.5 } = {}) {
    let felt = strength;
    if (at) {
        const from = at.model?.getPosition?.() ?? at;
        felt *= Math.min(1, Math.max(0, 1 - (cameraPos.distanceTo(from) - NEAR) / (range - NEAR)));
    }
    if (felt < 0.02 || felt <= strengthLeft()) return;
    running.strength = felt;
    running.time = 0;
    running.duration = duration;
}

/** Called once per frame, after the camera has been placed and turned. */
export function applyCameraShake(camera, dt) {
    cameraPos.copy(camera.position);
    if (running.time >= running.duration) return;
    running.time += dt;
    const strength = strengthLeft();
    const t = running.time;
    camera.translateX(Math.sin(t * 43) * MAX_SHIFT * 0.6 * strength);
    camera.translateY(-Math.sin(t * 52) * MAX_SHIFT * strength); // down first, like a weight landing
    camera.rotateX(-Math.sin(t * 52) * MAX_TILT * strength);
    camera.rotateZ(Math.sin(t * 37) * MAX_TILT * 0.7 * strength);
}
