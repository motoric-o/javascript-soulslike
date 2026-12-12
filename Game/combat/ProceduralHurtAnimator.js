/** AIGEN
 * Procedural directional hit-reaction animator:
 * - Converts world hitDirection + struck region into per-bone angular velocity impulses
 * - Integrates a critically damped spring back to [0, 0, 0]
 * - Uses _lastBaseQuat / _lastOutputQuat history so 240Hz render ticks never compound on 60Hz mixer ticks
 */
import * as THREE from "three";

const DRIVEN_BONES = [
    "Head",
    "UpperTorso",
    "LowerTorso",
    "LeftUpperArm",
    "LeftLowerArm",
    "RightUpperArm",
    "RightLowerArm",
    "LeftUpperLeg",
    "LeftLowerLeg",
    "RightUpperLeg",
    "RightLowerLeg",
];

export default class ProceduralHurtAnimator {
    constructor(model, options = {}) {
        this.model = model;
        this.stiffness = options.stiffness ?? 190;
        this.damping = options.damping ?? 18;
        this.bones = new Map();

        this._invRootQuat = new THREE.Quaternion();
        this._localDir = new THREE.Vector3();
        this._deltaEuler = new THREE.Euler(0, 0, 0, "YXZ");
        this._deltaQuat = new THREE.Quaternion();

        if (!model?.root) return;
        for (const name of DRIVEN_BONES) {
            const bone = model.getBone?.(name) ?? model.root.getObjectByName(name);
            if (!bone) continue;
            this.bones.set(name, {
                bone,
                angle: new THREE.Vector3(),
                vel: new THREE.Vector3(),
                lastBaseQuat: new THREE.Quaternion(),
                lastOutputQuat: new THREE.Quaternion(),
                hasHistory: false,
            });
        }
    }

    _impulse(boneName, vx, vy, vz) {
        const entry = this.bones.get(boneName);
        if (!entry) return;
        entry.vel.x += vx;
        entry.vel.y += vy;
        entry.vel.z += vz;
    }

    triggerHit({ region = "upperTorso", hitDirection = null, severity = 1.0 } = {}) {
        if (!this.model?.root) return;

        // Convert world hitDirection into victim-local space (victim faces +Z)
        if (hitDirection && hitDirection.lengthSq() > 1e-5) {
            this._invRootQuat.copy(this.model.root.quaternion).invert();
            this._localDir.copy(hitDirection).normalize().applyQuaternion(this._invRootQuat);
        } else {
            this._localDir.set(0, 0, 1);
        }

        const fwd = this._localDir.z;   // +1 = moving into victim's front (push back), -1 = from behind
        const side = this._localDir.x;  // +1 = moving toward +X, -1 = toward -X
        const s = severity;

        if (region === "head") {
            this._impulse("Head", -fwd * 9.5 * s - 2.0 * s, -side * 7.0 * s, -side * 5.0 * s);
            this._impulse("UpperTorso", -fwd * 4.5 * s, -side * 3.5 * s, -side * 2.5 * s);
        } else if (region === "upperTorso" || region === "lowerTorso") {
            const torsoScale = region === "upperTorso" ? 1.0 : 0.75;
            this._impulse("UpperTorso", -fwd * 6.5 * s * torsoScale, -side * 5.0 * s, -side * 3.8 * s);
            this._impulse("LowerTorso", -fwd * 3.2 * s, -side * 2.2 * s, -side * 2.0 * s);
            this._impulse("Head", fwd * 3.8 * s, side * 2.5 * s, side * 2.0 * s);
            this._impulse("LeftUpperArm", -2.5 * s, 0, -2.8 * s);
            this._impulse("RightUpperArm", -2.5 * s, 0, 2.8 * s);
        } else if (region === "leftArm") {
            this._impulse("LeftUpperArm", -5.5 * s, -3.5 * s, -6.5 * s);
            this._impulse("LeftLowerArm", -4.5 * s, 0, -4.0 * s);
            this._impulse("UpperTorso", -fwd * 3.5 * s, 5.2 * s, -3.0 * s);
            this._impulse("Head", 1.5 * s, -2.5 * s, 0);
        } else if (region === "rightArm") {
            this._impulse("RightUpperArm", -5.5 * s, 3.5 * s, 6.5 * s);
            this._impulse("RightLowerArm", -4.5 * s, 0, 4.0 * s);
            this._impulse("UpperTorso", -fwd * 3.5 * s, -5.2 * s, 3.0 * s);
            this._impulse("Head", 1.5 * s, 2.5 * s, 0);
        } else if (region === "leftLeg") {
            this._impulse("LeftUpperLeg", 4.5 * s, 0, -2.5 * s);
            this._impulse("LeftLowerLeg", -5.5 * s, 0, 0);
            this._impulse("LowerTorso", -2.2 * s, 2.0 * s, -2.5 * s);
            this._impulse("UpperTorso", 2.0 * s, 0, 1.8 * s);
        } else if (region === "rightLeg") {
            this._impulse("RightUpperLeg", 4.5 * s, 0, 2.5 * s);
            this._impulse("RightLowerLeg", -5.5 * s, 0, 0);
            this._impulse("LowerTorso", -2.2 * s, -2.0 * s, 2.5 * s);
            this._impulse("UpperTorso", 2.0 * s, 0, -1.8 * s);
        }
    }

    update(dt) {
        if (!dt || dt <= 0) return;
        const clampedDt = Math.min(dt, 0.05);

        for (const entry of this.bones.values()) {
            const { bone, angle, vel } = entry;

            // Restore base mixer quaternion if mixer did not update this render frame
            if (entry.hasHistory && bone.quaternion.equals(entry.lastOutputQuat)) {
                bone.quaternion.copy(entry.lastBaseQuat);
            } else {
                entry.lastBaseQuat.copy(bone.quaternion);
            }

            // Integrate spring-damper toward zero
            const ax = -this.stiffness * angle.x - this.damping * vel.x;
            const ay = -this.stiffness * angle.y - this.damping * vel.y;
            const az = -this.stiffness * angle.z - this.damping * vel.z;

            vel.x += ax * clampedDt;
            vel.y += ay * clampedDt;
            vel.z += az * clampedDt;

            angle.x += vel.x * clampedDt;
            angle.y += vel.y * clampedDt;
            angle.z += vel.z * clampedDt;

            if (angle.lengthSq() < 1e-7 && vel.lengthSq() < 1e-6) {
                angle.set(0, 0, 0);
                vel.set(0, 0, 0);
            } else {
                // Clamp max recoil angle (~40 deg) for stability
                const maxAngle = 0.7;
                angle.x = Math.max(-maxAngle, Math.min(maxAngle, angle.x));
                angle.y = Math.max(-maxAngle, Math.min(maxAngle, angle.y));
                angle.z = Math.max(-maxAngle, Math.min(maxAngle, angle.z));

                this._deltaEuler.set(angle.x, angle.y, angle.z, "YXZ");
                this._deltaQuat.setFromEuler(this._deltaEuler);
                bone.quaternion.multiply(this._deltaQuat);
            }

            entry.lastOutputQuat.copy(bone.quaternion);
            entry.hasHistory = true;
        }
    }
}
