/** AIGEN
 * prompt: one death effect for enemies and the player: a white-edged dissolve with dust blowing off the body
 * - Runs on game time (the owner calls update(dt)), so hitstop and frame drops never cut it short.
 * - The dissolve eases in and out and is carried a little past 1, so every piece is gone before the body hides.
 * - Dust comes off random hurtbox bones while the body dissolves, carried by `wind`, and keeps drifting for
 *   `linger` seconds after the body is gone.
 * - destroy() stops it at once (respawn); resetDissolve() makes the body whole again.
 */
import * as THREE from "three";
import { ensureCombatMaterial, setDissolveProgress, resetDissolve } from "./ShaderPresets.js";
import { createDeathDust, removeEmitter } from "./ParticlePresets.js";

const OVERSHOOT = 1.15; // past 1 + the edge width

export default class DeathDissolve {
    /**
     * @param target  an Enemy or the Player (anything with .model.root and .hurtboxRig)
     * @param options { scene, wind: Vector3, start: s after death, duration: s, linger: s, dustRate: motes per second }
     */
    constructor(target, { scene, wind, start = 1.0, duration = 1.4, linger = 1.6, dustRate = 260 } = {}) {
        this.target = target;
        this.start = start;
        this.duration = duration;
        this.linger = linger;
        this.dustRate = dustRate;
        this.time = 0;
        this.gone = false;
        this.goneTime = 0;
        this.carry = 0;
        this._p = new THREE.Vector3();

        ensureCombatMaterial(target); // converts weapons and shields attached after spawn too
        setDissolveProgress(target, 0);
        this.dust = scene ? createDeathDust(scene, wind ?? new THREE.Vector3(0, 0, 1)) : null;
    }

    /** Returns true once the body is gone and the dust has settled. */
    update(dt) {
        this.time += dt;
        const t = THREE.MathUtils.clamp((this.time - this.start) / this.duration, 0, 1);
        if (this.time >= this.start && !this.gone) {
            setDissolveProgress(this.target, t * t * (3 - 2 * t) * OVERSHOOT);
            this._emitDust(dt, 1 - t * 0.4);
            if (t >= 1) {
                this.gone = true;
                this.goneTime = this.time;
                const root = this.target.model?.root;
                if (root) root.visible = false;
            }
        }
        if (this.gone && this.time - this.goneTime >= this.linger) {
            this.destroy();
            return true;
        }
        return false;
    }

    _emitDust(dt, strength) {
        const parts = this.target.hurtboxRig?.parts;
        const dust = this.dust;
        if (!dust || dust.destroyed || !parts?.length) return;
        this.carry += this.dustRate * strength * dt;
        const p = this._p;
        while (this.carry >= 1) {
            this.carry -= 1;
            const bone = parts[Math.floor(Math.random() * parts.length)]?.boneObj;
            if (!bone) continue;
            bone.getWorldPosition(p);
            dust.setPosition(p.x + (Math.random() - 0.5) * 0.3, p.y + (Math.random() - 0.5) * 0.3, p.z + (Math.random() - 0.5) * 0.3);
            dust.burst(1);
        }
    }

    destroy() {
        removeEmitter(this.dust);
        this.dust = null;
    }

    /** Whole and visible again (respawn). */
    static reset(target) {
        resetDissolve(target);
        const root = target?.model?.root;
        if (root) root.visible = true;
    }
}
