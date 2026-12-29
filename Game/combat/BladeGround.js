/** AIGEN
 * prompt 1: a sound when a blade hits the ground, with its pitch set by the blade's weight
 * prompt 2: Geron's halberd made no impact sound, because its axe lands and not its tip
 * prompt 3: greatsword slams on grass often had no shake or sound, because the ground drops a little in front of the attacker
 * Watches the tip of a weapon (or its groundPoint) during an attack and plays the sound once when it comes down onto the floor.
 * - It follows the real tip, so a new clip needs no timing: a swing that stays in the air is silent
 * - The floor is found under the tip, so stairs and slopes count too
 * - Only a fast landing counts. A blade that is dragged or laid down slowly is silent
 */
import * as THREE from "three";
import { HEAVY_BLADE, isOnGrass, playBladeGround } from "../audio/SoundFX.js";
import { shakeCamera } from "../scripts/camera/CameraShake.js"; // AIGEN
import { game } from "../scripts/Game.js";
import { groundImpact } from "../vfx/ParticlePresets.js"; // AIGEN

const TOUCHING = 0.06; // metres above the floor
const MIN_SPEED = 5; // metres per second downward; swings land at 7 or more, dragged blades below 3
const REACH = 8; // metres down; a leaping boss is a few metres up
const FALL_MEMORY = 0.12; // seconds; blades slow down just before they land, so the fastest moment of the fall counts
const BEFORE_HIT = 0.25; // seconds of clip time around the damage window, but at most this share of the wind-up:
const WINDUP_SHARE = 0.4; // a quick attack still blends out of the last pose at its start, which can dip the blade
const AFTER_HIT = 0.35;
const DIP = 0.8; // metres the ground may drop in front of the attacker and still count as his own floor: his clip stops the blade level with his feet
const DOWN = new THREE.Vector3(0, -1, 0);
const _tip = new THREE.Vector3();
const _origin = new THREE.Vector3();

function floorUnder(model, tip, standingY) {
    if (tip.y > standingY + 1.2) return standingY; // too high to matter
    _origin.set(tip.x, standingY + 1.2, tip.z);
    const hit = game.Physics?.raycast(_origin, DOWN, REACH, model, ["enemy", "fog_gate"]);
    if (!hit) return standingY - REACH; // over a drop
    // a wall or the player's body: use the floor the attacker stands on
    if (hit.normal.y < 0.5 || hit.object?.actions) return standingY;
    // AIMOD: over lower ground the blade stops at the height of his feet and never gets closer
    return standingY - hit.point.y < DIP ? Math.max(hit.point.y, standingY) : hit.point.y;
}

export default class BladeGround {
    constructor() {
        this.reset();
    }

    /** At the start of every attack. */
    reset() {
        this.done = false;
        this.above = null;
        this.sinceMoved = 0;
        this.fall = { speed: 0, age: 0 };
    }

    /**
     * @param {object} model the attacker's model
     * @param {object} weapon its bone, weight, and groundPoint or else bladeTip
     * @param {{ activeStart: number, activeEnd: number, wave?: boolean }} move wave: AIGEN: the slam sends out a wave, which brings its own dust
     * @param {number} time the attack's clip time
     * @param {number} dt
     * @param {object | null} at the enemy the sound comes from; null for the player
     * @param {number} force AIGEN: prompt: a grab's slam is louder than a normal landing (1)
     */
    update(model, weapon, move, time, dt, at = null, force = 1) {
        const point = weapon?.groundPoint ?? weapon?.bladeTip;
        if (this.done || !point || !model?.root || dt <= 0) return;
        if (time < move.activeStart - Math.min(BEFORE_HIT, move.activeStart * WINDUP_SHARE)) return;
        if (time > move.activeEnd + AFTER_HIT) {
            this.done = true;
            return;
        }
        const name = weapon.bone ?? "RightHand";
        const bone = model.getBone?.(name) ?? model.root.getObjectByName(name);
        if (!bone) return;
        bone.updateWorldMatrix(true, false);
        _tip.set(...point).applyMatrix4(bone.matrixWorld);
        const above = _tip.y - floorUnder(model, _tip, model.root.matrixWorld.elements[13]);
        // At a low frame rate the game steps several times per drawn frame, and the pose only changes with the frame
        this.sinceMoved += dt;
        this.fall.age += dt;
        if (above === this.above) return;
        const landed = this.above !== null && this.above > TOUCHING && above <= TOUCHING;
        const speed = this.above === null ? 0 : (this.above - above) / this.sinceMoved;
        if (speed >= this.fall.speed || this.fall.age > FALL_MEMORY) this.fall = { speed, age: 0 };
        this.above = above;
        this.sinceMoved = 0;
        if (!landed || this.fall.speed < MIN_SPEED) return;
        this.done = true;
        playBladeGround(_tip.clone(), weapon.weight, at, force); // AIMOD: + force
        if (weapon.weight >= HEAVY_BLADE && !move.wave) groundImpact(game.Scene?.currentScene, _tip, { size: at ? 1.2 : 1, chips: isOnGrass(_tip) ? 0 : 16 }); // AIGEN: prompt: dust and stone chips where a heavy blade lands
        if (weapon.weight >= HEAVY_BLADE) shakeCamera(at ? 0.6 : 0.5, { at: at ? _tip : null }); // AIGEN: prompt: heavy weapons shake the camera when they slam the ground
    }
}
