// USER
import { game } from "../Game.js";
import cameraConfig from "../../config/camera/config.json";
import { clamp, Vector3 } from "../../../Engine/Util/Math.js";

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
     * prompt: put the camera behind the player at once, for when a cutscene has moved them behind a black screen
     */
    snapBehindTarget() {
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
        const pivot = targetPos.clone().add(Vector3(0, heightOffset, 0));

        if (isLocked) {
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
                const alpha = 1 - Math.exp(-12 * dt);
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

        const offsetX = this.zoom * Math.cos(this.pitch) * Math.sin(this.yaw);
        const offsetY = this.zoom * Math.sin(this.pitch);
        const offsetZ = this.zoom * Math.cos(this.pitch) * Math.cos(this.yaw);

        const pos = this.smoothedPivot.clone().add(Vector3(offsetX, offsetY, offsetZ));
        const rayDir = pos.clone().sub(this.smoothedPivot).normalize();
        if (!this.floorClip) {
            const hit = game.Physics?.raycast(this.smoothedPivot, rayDir, this.zoom, this.target, ["enemy", "npc", "camera_ignore"]);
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
    }
}