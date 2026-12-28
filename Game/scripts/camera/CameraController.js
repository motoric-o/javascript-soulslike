// USER
import { game } from "../Game.js";
import cameraConfig from "../../config/camera/config.json";
import { clamp, Vector3 } from "../../../Engine/Util/Math.js";
import { applyCameraShake } from "./CameraShake.js"; // AIGEN

/** AIGEN
 * prompt 1: ripostes and backstabs are seen from a fixed angle at the side, like in Dark Souls
 * prompt 2: from the back right instead of the direct side, so the player's back stays in view, and a slower way back to the normal camera
 */
const SIDE_VIEW = {
    angle: 0.7, // radians away from behind the player
    pitch: 0.2,
    distance: 3.1, // metres from the middle between the two, for an enemy of the player's size
    perMetre: 2.2, // metres farther away for every metre a boss's chest is higher
    keepLeft: 0.35, // radians; a camera that is already this far to the left stays on the left
    moveRate: 7, // how fast it swings there, per second
    returnTime: 1.8, // seconds to ease back to the normal camera
};

export default class CameraController {
    // USER
    constructor(camera, target = null, config = cameraConfig) {
        this.camera = camera;
        this.target = target;
        this.lockTarget = null;
        this.config = config;

        this.yaw = 0;
        this.pitch = 0.35;
        this.zoom = config.gameplay.distance;
        this.baseSensitivity = config.gameplay.sensitivity ?? 0.004;
        this.smoothedPivot = null;
        this.smoothedLookTarget = null;
        this.resetTargetYaw = null;
        this.sideView = null; // AIGEN: { yaw, distance, victim, isActive } during a riposte or backstab
        this.sideReturn = null; // AIGEN: { time, eased, offset, distance } while the normal camera comes back
        this.distance = this.zoom; // AIGEN: eases between the side view's distance and the normal one
        this.prevTargetPos = null;
        // Debug: when true the camera ignores world collision and may go below the floor
        this.floorClip = false;
    }

    setTarget(target) {
        this.target = target;
        
        return this;
    }

    setLockTarget(target) {
        this.lockTarget = target;
        if (target) {
            this.resetTargetYaw = null;
        }
    }

    /** AIGEN
     * prompt: add getYaw, getForward, getRight helpers and lockTarget camera framing
     */
    getYaw() {
        return this.yaw;
    }

    getForward() {
        return Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    }

    getRight() {
        return Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    }

    /** AIGEN
     * prompt: smoothly reset camera behind target's facing direction
     */
    resetBehindTarget() {
        if (!this.target) return;
        const forward = Vector3(0, 0, 1).applyQuaternion(this.target.root.quaternion);
        this.resetTargetYaw = Math.atan2(-forward.x, -forward.z);
    }

    /** AIGEN
     * prompt: show a riposte or backstab from the side and drop the lock-on
     * On the player's right, where the weapon is, unless a wall is in the way there or the camera is already on the left.
     * @param {object} victim the enemy's model
     * @param {number} facingYaw the way the player faces
     * @param {() => boolean} isActive the view lasts as long as this returns true, so an interrupted critical can't leave it behind
     */
    startSideView(victim, facingYaw, isActive) {
        if (!this.target || !victim?.getPosition) return;
        this.setLockTarget(null);
        this.resetTargetYaw = null;
        const chest = victim.lockHeightOffset ?? this.config.gameplay.heightOffset;
        const distance = SIDE_VIEW.distance + Math.max(0, chest - this.config.gameplay.heightOffset) * SIDE_VIEW.perMetre;
        this.sideView = { yaw: 0, distance, victim, isActive };
        this.sideReturn = null;

        const behind = facingYaw + Math.PI;
        const turned = Math.atan2(Math.sin(this.yaw - behind), Math.cos(this.yaw - behind));
        const first = turned < -SIDE_VIEW.keepLeft ? -1 : 1;
        const middle = this._sideViewPivot(this.target.getPosition());
        const room = (side) => {
            const yaw = behind + side * SIDE_VIEW.angle;
            const hit = game.Physics?.raycast(middle, Vector3(Math.sin(yaw), SIDE_VIEW.pitch, Math.cos(yaw)), distance, this.target, ["enemy", "npc", "camera_ignore"]);
            return hit ? hit.distance : distance;
        };
        const side = room(first) < distance && room(-first) > room(first) ? -first : first;
        this.sideView.yaw = behind + side * SIDE_VIEW.angle;
    }

    /** AIGEN: the middle between the player and the victim, at chest height */
    _sideViewPivot(playerPos) {
        const { victim } = this.sideView;
        const middle = playerPos.clone().lerp(victim.getPosition(), 0.5);
        middle.y = playerPos.y + ((victim.lockHeightOffset ?? this.config.gameplay.heightOffset) + this.config.gameplay.heightOffset) / 2;
        return middle;
    }

    /** AIGEN: turns the camera to the side; when it is over, eases back behind the player unless they look around themselves */
    _updateSideView(dt) {
        if (!this.sideView) return;
        if (!this.sideView.isActive() || this.sideView.victim.destroyed) {
            const playerPos = this.target.getPosition();
            this.sideReturn = { time: 0, eased: 0, offset: this._sideViewPivot(playerPos).sub(playerPos), distance: this.distance };
            this.sideView = null;
            this.resetBehindTarget();
            return;
        }
        const alpha = 1 - Math.exp(-SIDE_VIEW.moveRate * dt);
        const diff = this.sideView.yaw - this.yaw;
        this.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * alpha;
        this.pitch += (SIDE_VIEW.pitch - this.pitch) * alpha;
    }

    /** AIGEN
     * prompt: a slower transition back to the moveable camera
     * Moves the point the camera looks at and its distance back along an S-curve. Looking around only stops the turning.
     * @returns {number} the share of the remaining turn to make this frame
     */
    _updateSideReturn(dt, pivotOffset) {
        const back = this.sideReturn;
        back.time += dt;
        const t = Math.min(1, back.time / SIDE_VIEW.returnTime);
        const eased = t * t * (3 - 2 * t);
        const share = t >= 1 ? 1 : (eased - back.eased) / (1 - back.eased);
        back.eased = eased;
        pivotOffset.copy(back.offset.clone().lerp(pivotOffset, eased));
        this.distance = back.distance + (this.zoom - back.distance) * eased;
        if (t >= 1) this.sideReturn = null;
        return share;
    }

    /** AIGEN
     * prompt: put the camera behind the player at once, for when a cutscene has moved them behind a black screen
     */
    snapBehindTarget() {
        this.sideView = null; // AIGEN
        this.sideReturn = null; // AIGEN
        this.distance = this.zoom; // AIGEN
        this.resetBehindTarget();
        this.yaw = this.resetTargetYaw;
        this.pitch = 0.35;
        this.resetTargetYaw = null;
        this.smoothedPivot = null;
        this.smoothedLookTarget = null;
        this.prevTargetPos = null;
    }

    /** AIMOD
     * prompt: add lockTarget camera framing and fix cutscene guard + pivot mutation in update()
     */
    update(dt) {
        if (game.Cutscene.isPlaying || !this.target) {
            return;
        }

        const cfg = this.config.gameplay;
        const input = game.Input;
        const targetPos = this.target.getPosition();
        const isLocked = Boolean(this.lockTarget && !this.lockTarget.destroyed);
        const heightOffset = isLocked ? (cfg.lockHeightOffset ?? cfg.heightOffset) : cfg.heightOffset;
        this._updateSideView(dt); // AIGEN
        const pivotOffset = Vector3(0, heightOffset, 0);
        const returnShare = this.sideReturn ? this._updateSideReturn(dt, pivotOffset) : null; // AIGEN: null when no side view just ended
        const pivot = this.sideView ? this._sideViewPivot(targetPos) : targetPos.clone().add(pivotOffset); // AIMOD: + side view

        if (this.sideView) {
            // AIGEN: _updateSideView() has turned the camera, and the player can't
        } else if (isLocked) {
            const lockPos = this.lockTarget.getPosition();
            const targetYaw = Math.atan2(targetPos.x - lockPos.x, targetPos.z - lockPos.z);
            const diff = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
            const lockAlpha = 1 - Math.exp(-7 * dt);
            this.yaw += diff * lockAlpha;
            // AIMOD: prompt: the camera drops and looks up while a locked-on boss leaps (0.12 rad per metre it is off the ground)
            const desiredLockPitch = clamp((cfg.lockPitch ?? 0.34) - (this.lockTarget.lockLift ?? 0) * 0.12, cfg.minPitch, cfg.maxPitch);
            this.pitch += (desiredLockPitch - this.pitch) * lockAlpha;
        } else {
            if (this.resetTargetYaw !== null) {
                const diff = Math.atan2(Math.sin(this.resetTargetYaw - this.yaw), Math.cos(this.resetTargetYaw - this.yaw));
                const alpha = returnShare ?? 1 - Math.exp(-12 * dt); // AIMOD: slower after a side view
                this.yaw += diff * alpha;
                this.pitch += (0.35 - this.pitch) * alpha;
                if (Math.abs(diff) < 0.01 && Math.abs(0.35 - this.pitch) < 0.01) {
                    this.yaw = this.resetTargetYaw;
                    this.pitch = 0.35;
                    this.resetTargetYaw = null;
                }
            }

            let manualTurn = false;
            // AIMOD: the loot popup pauses input via the MENU context but must still allow camera look
            const lookCtx = game.allowCameraInMenu && input.isActiveContext("menu") ? "menu" : "gameplay";
            if (input.getInputMode() === "controller") {
                const stick = input.getRightStick(lookCtx);
                if (stick.x !== 0 || stick.y !== 0) {
                    manualTurn = true;
                    const sensScale = (cfg.sensitivity ?? this.baseSensitivity) / this.baseSensitivity;
                    const stickSpeed = (cfg.controllerSensitivity ?? 2.6) * sensScale;
                    this.yaw -= stick.x * stickSpeed * dt;
                    this.pitch = clamp(this.pitch + stick.y * stickSpeed * dt, cfg.minPitch, cfg.maxPitch);
                }
            } else if (input.cursorLocked) {
                const delta = input.getMouseDelta(lookCtx); // AIMOD: use lookCtx so look works under the loot popup
                if (delta.x !== 0 || delta.y !== 0) {
                    manualTurn = true;
                    this.yaw -= delta.x * cfg.sensitivity;
                    this.pitch = clamp(this.pitch + delta.y * cfg.sensitivity, cfg.minPitch, cfg.maxPitch);
                }
            }

            if (manualTurn && returnShare !== null) this.resetTargetYaw = null; // AIGEN: looking around cancels the slow return from a side view

            if (!manualTurn && this.resetTargetYaw === null && this.prevTargetPos) {
                const dx = targetPos.x - this.prevTargetPos.x;
                const dz = targetPos.z - this.prevTargetPos.z;
                const moveLenSq = dx * dx + dz * dz;
                if (moveLenSq > 1e-6) {
                    const invLen = 1 / Math.sqrt(moveLenSq);
                    const mx = dx * invLen;
                    const mz = dz * invLen;
                    const right = this.getRight();
                    const strafeAmount = mx * right.x + mz * right.z;
                    this.yaw -= strafeAmount * (cfg.followBehindSpeed ?? 0.65) * dt;
                }
            }
        }
        this.prevTargetPos = targetPos.clone();

        const followAlpha = 1 - Math.exp(-(cfg.followSmoothing) * dt);
        if (!this.smoothedPivot) {
            this.smoothedPivot = pivot.clone();
        } else {
            this.smoothedPivot.lerp(pivot, followAlpha);
        }

        if (this.sideView) this.distance += (this.sideView.distance - this.distance) * (1 - Math.exp(-SIDE_VIEW.moveRate * dt)); // AIGEN
        const offsetX = this.distance * Math.cos(this.pitch) * Math.sin(this.yaw);
        const offsetY = this.distance * Math.sin(this.pitch);
        const offsetZ = this.distance * Math.cos(this.pitch) * Math.cos(this.yaw);

        const pos = this.smoothedPivot.clone().add(Vector3(offsetX, offsetY, offsetZ));
        const rayDir = pos.clone().sub(this.smoothedPivot).normalize();
        if (!this.floorClip) {
            const hit = game.Physics?.raycast(this.smoothedPivot, rayDir, this.distance, this.target, ["enemy", "npc", "camera_ignore"]);
            if (hit) {
                pos.copy(this.smoothedPivot).addScaledVector(rayDir, Math.max(0.4, hit.distance - 0.2));
            }
            pos.y = Math.max(pos.y, targetPos.y + 0.15);
        }

        const lockAimOffset = this.lockTarget?.lockHeightOffset ?? cfg.heightOffset;
        const desiredLookTarget = (this.lockTarget && !this.lockTarget.destroyed)
            ? this.smoothedPivot.clone().lerp(this.lockTarget.getPosition().clone().add(Vector3(0, lockAimOffset, 0)), 0.35)
            : this.smoothedPivot;

        if (!this.smoothedLookTarget) {
            this.smoothedLookTarget = desiredLookTarget.clone();
        } else {
            const lookAlpha = 1 - Math.exp(-9 * dt);
            this.smoothedLookTarget.lerp(desiredLookTarget, lookAlpha);
        }

        this.camera.root.position.copy(pos);
        this.camera.lookAt(this.smoothedLookTarget);
        applyCameraShake(this.camera.root, dt); // AIGEN
    }
}