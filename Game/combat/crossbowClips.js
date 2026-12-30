/** AIGEN
 * prompt: masked clips for holding, aiming and charging the crossbow, shared by the player and the guards, and the string and bolt on its model
 * - registerCrossbowClips() makes no poses of its own, it only cuts up the baked clips
 * - setStringDraw() and setBoltVisible() take a crossbow model (Crossbow.glb)
 */
import * as THREE from "three";
import { R15_MASKS } from "../../Engine/Util/AnimationBuilder.js";
import { createBoltMesh } from "./Bolt.js";

const FPS = 30;
const AIM_FRAME = 8; // the arms are up and the bolt leaves on the next frame
const BOTH_ARMS = [...R15_MASKS.LEFT_ARM, ...R15_MASKS.RIGHT_ARM];

// The charge, in frames of the CrossbowReload clips
const CATCH = 13; // the hand takes the string
const LOCK = 29; // the string is held
const BOLT = 30; // the bolt lies on the stock
export const RELOAD_TIMES = Object.freeze({ catch: CATCH / FPS, lock: LOCK / FPS, bolt: BOLT / FPS, loaded: 32 / FPS });

function mask(m, source, name, bones, exclude = false) {
    if (m.hasAnimation(source) && !m.hasAnimation(name)) m.createMaskedAnimation(source, name, bones, { exclude, includeDescendants: true });
}

/** One moment of a clip as a clip of its own. */
function freeze(m, source, name, time) {
    const clip = m.actions.get(source)?.getClip();
    if (!clip || m.hasAnimation(name)) return;
    const tracks = clip.tracks.map((track) => new track.constructor(track.name, [0], Array.from(track.createInterpolant().evaluate(time))));
    m.addAnimation(new THREE.AnimationClip(name, 1 / FPS, tracks));
}

export function registerCrossbowClips(m) {
    if (!m?.root) return;
    mask(m, "CrossbowIdle", "CrossbowIdle_RightArm", R15_MASKS.RIGHT_ARM);
    mask(m, "CrossbowIdle_L", "CrossbowIdle_L_LeftArm", R15_MASKS.LEFT_ARM);
    mask(m, "CrossbowIdle_2H", "CrossbowIdle_2H_Arms", BOTH_ARMS);
    mask(m, "CrossbowIdle_2H", "CrossbowIdle_2H_RightArm", R15_MASKS.RIGHT_ARM);
    mask(m, "CrossbowReload", "CrossbowReload_Arms", BOTH_ARMS);
    mask(m, "CrossbowReload_L", "CrossbowReload_L_Arms", BOTH_ARMS);

    // aiming: the raised pose, held. With both hands on it the chest turns too, or the left hand can't reach
    freeze(m, "CrossbowShoot", "CrossbowAim", AIM_FRAME / FPS);
    freeze(m, "CrossbowShoot_L", "CrossbowAim_L", AIM_FRAME / FPS);
    freeze(m, "CrossbowShoot_2H", "CrossbowAim_2H", AIM_FRAME / FPS);
    mask(m, "CrossbowAim", "CrossbowAim_Arms", BOTH_ARMS);
    mask(m, "CrossbowAim_L", "CrossbowAim_L_Arms", BOTH_ARMS);
    mask(m, "CrossbowAim_2H", "CrossbowAim_2H_Upper", R15_MASKS.UPPER_BODY);

    // what is under them: the same clips without the arms that the crossbow holds
    for (const source of ["Walk", "Jog", "Sprint", "Idle", "CrossbowIdle"]) { // CrossbowIdle: an enemy charging while he stands
        mask(m, source, `${source}_NoRightArm`, R15_MASKS.RIGHT_ARM, true);
        mask(m, source, `${source}_NoLeftArm`, R15_MASKS.LEFT_ARM, true);
        mask(m, source, `${source}_NoArms`, BOTH_ARMS, true);
    }
    for (const source of ["SwordIdle", "GreatswordIdle"]) mask(m, source, `${source}_NoLeftArm`, R15_MASKS.LEFT_ARM, true);
}

/** @returns {number} 0 to 1, how far the string is back at this time of the charge: one pull that gathers speed and stops at the lock */
export function getReloadDraw(time) {
    const t = THREE.MathUtils.clamp((time - RELOAD_TIMES.catch) / (RELOAD_TIMES.lock - RELOAD_TIMES.catch), 0, 1);
    return 1 - (1 - t ** 1.9) ** 1.9;
}

const STRING_HALF = 0.93; // half the string's length, in the mesh's own units
const STRING_TRAVEL = 0.25; // how far its middle goes back
const rigged = new WeakMap(); // model -> its string and bolt. Not in userData, which three.js copies as JSON

function getRig(model) {
    let rig = rigged.get(model);
    if (rig) return rig;
    rig = { strings: [], draw: 0, bolt: null };
    model.traverse((mesh) => {
        if (!mesh.isMesh || !["Rope", "Leather"].includes(mesh.material?.name)) return;
        mesh.geometry = mesh.geometry.clone(); // models of one file share it
        rig.strings.push({ mesh, rest: mesh.geometry.attributes.position.clone() });
    });
    const rope = rig.strings[0]?.mesh;
    if (rope) {
        rig.bolt = createBoltMesh();
        rig.bolt.material = rig.bolt.material.clone(); // the dissolve and see-through effects change the materials of whoever holds it
        rig.bolt.scale.setScalar(2); // the crossbow is drawn at half its size
        rig.bolt.position.set(0, 0.125, 0.65);
        rig.bolt.visible = false;
        rope.add(rig.bolt);
    }
    rigged.set(model, rig);
    return rig;
}

/** @param {number} amount 0 at rest, 1 fully drawn */
export function setStringDraw(model, amount) {
    const rig = getRig(model);
    if (Math.abs(rig.draw - amount) < 1e-4) return;
    rig.draw = amount;
    for (const { mesh, rest } of rig.strings) {
        const { position } = mesh.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
            const back = amount * STRING_TRAVEL * Math.max(0, 1 - Math.abs(rest.getX(i)) / STRING_HALF);
            position.setZ(i, rest.getZ(i) - back);
        }
        position.needsUpdate = true;
    }
}

export function setBoltVisible(model, on) {
    const { bolt } = getRig(model);
    if (bolt) bolt.visible = on;
}
