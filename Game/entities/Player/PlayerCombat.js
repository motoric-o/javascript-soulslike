/** AIGEN
 * Weapon-driven combat controller:
 * - 1 -> 2 -> 3 -> 1 combo sequence with input buffering
 * - Early stateDuration exit to skip long recovery tails in animation clips
 * - Forward lunge step + smooth attackTrail exponential decay
 * - Active-frame overlapBox hitbox + red wireframe debug box
 * - Parry window support from leftHand shield
 */
import * as THREE from "three";
import { game } from "../../scripts/Game.js";

const DEFAULT_HITBOX = {
    halfExtents: [0.55, 0.45, 0.9],
    offset: [0, 1.0, 1.05],
};

export default class PlayerCombat {
    constructor(player, controls) {
        this.player = player;
        this.controls = controls;

        // Attack state
        this.isAttacking = false;
        this.isHeavy = false;
        this.comboIndex = 0;
        this.currentStep = null;
        this.stateTimer = 0;
        this.comboBuffered = false;
        this.bufferedHeavy = false;
        this.hitTargets = new Set();
        this._attackToken = 0;

        // Smooth lunge trail velocity
        this.attackTrail = { x: 0, z: 0 };
        this.trailDecay = 12;

        // Parry state
        this.isParrying = false;
        this.parryTimer = 0;
        this.parryData = null;

        // Debug wireframe hitbox
        this._debugBoxMesh = null;
        this._tmpCenter = new THREE.Vector3();
        this._tmpOffset = new THREE.Vector3();
        this._tmpQuat = new THREE.Quaternion();
        this._tmpHalfExtents = new THREE.Vector3();
        this._upAxis = new THREE.Vector3(0, 1, 0);
    }

    getRightWeapon() {
        return this.player.inventory?.getEquipped?.("rightHand")
            ?? this.player.inventory?.equipment?.rightHand
            ?? null;
    }

    getLeftShield() {
        return this.player.inventory?.getEquipped?.("leftHand")
            ?? this.player.inventory?.equipment?.leftHand
            ?? null;
    }

    requestLightAttack() {
        if (this.isParrying) return false;
        const weapon = this.getRightWeapon();
        if (!weapon || !Array.isArray(weapon.combo) || weapon.combo.length === 0) return false;

        if (this.isAttacking) {
            const comboStart = this.currentStep?.comboWindowStart ?? 1.0;
            const bufferStart = this.currentStep?.bufferWindowStart ?? (comboStart * 0.72);
            if (this.stateTimer >= bufferStart) {
                this.comboBuffered = true;
                this.bufferedHeavy = false;
            }
            return true;
        }

        this.comboIndex = 0;
        const step = weapon.getComboStep(this.comboIndex);
        return this.startStep(step, false);
    }

    requestHeavyAttack() {
        if (this.isParrying) return false;
        const weapon = this.getRightWeapon();
        if (!weapon || !weapon.heavyAttack) return false;

        if (this.isAttacking) {
            const comboStart = this.currentStep?.comboWindowStart ?? 1.0;
            const bufferStart = this.currentStep?.bufferWindowStart ?? (comboStart * 0.72);
            if (this.stateTimer >= bufferStart) {
                this.comboBuffered = true;
                this.bufferedHeavy = true;
            }
            return true;
        }

        return this.startStep(weapon.heavyAttack, true);
    }

    requestParry() {
        if (this.isAttacking || this.isParrying) return false;
        const shield = this.getLeftShield();
        const parry = shield?.parry;
        if (!parry) return false;

        const cost = parry.staminaCost ?? 12;
        if (!this.player.consumeStamina(cost, this.controls.config?.stamina?.parryRegenDelay ?? 0.6)) {
            return false;
        }

        this.isParrying = true;
        this.parryTimer = 0;
        this.parryData = parry;
        return true;
    }

    startStep(stepData, isHeavy = false) {
        if (!stepData) return false;
        const cost = stepData.staminaCost ?? 14;
        const regenDelay = isHeavy
            ? (this.controls.config?.stamina?.strongAttackRegenDelay ?? 1.0)
            : (this.controls.config?.stamina?.attackRegenDelay ?? 0.8);
        if (!this.player.consumeStamina(cost, regenDelay)) return false;

        this.isAttacking = true;
        this.isHeavy = isHeavy;
        this.currentStep = stepData;
        this.stateTimer = 0;
        this.comboBuffered = false;
        this.bufferedHeavy = false;
        this.hitTargets.clear();
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;

        // Play full weapon animation clip; only auto-end when clip finishes if no input cancelled/chained it
        const token = ++this._attackToken;
        const model = this.player.model;
        if (model && stepData.clip && model.hasAnimation?.(stepData.clip)) {
            model.playOnce(stepData.clip, stepData.fadeIn ?? 0.12, () => {
                if (this._attackToken === token && this.isAttacking) {
                    this.endAttack();
                }
            });
        }

        return true;
    }

    canRollCancel() {
        if (!this.isAttacking || !this.currentStep) return true;
        return this.stateTimer >= (this.currentStep.cancelWindowStart ?? this.currentStep.stateDuration);
    }

    cancelAttack() {
        this.isAttacking = false;
        this.isHeavy = false;
        this.currentStep = null;
        this.stateTimer = 0;
        this.comboBuffered = false;
        this.bufferedHeavy = false;
        this.hitTargets.clear();
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;
        this._setDebugBoxVisible(false);
    }

    endAttack() {
        this.isAttacking = false;
        this.isHeavy = false;
        this.currentStep = null;
        this.stateTimer = 0;
        this.comboBuffered = false;
        this.bufferedHeavy = false;
        this.hitTargets.clear();
        this._setDebugBoxVisible(false);
    }

    isParryActive() {
        if (!this.isParrying || !this.parryData) return false;
        return (
            this.parryTimer >= (this.parryData.activeStart ?? 0.08) &&
            this.parryTimer <= (this.parryData.activeEnd ?? 0.26)
        );
    }

    update(dt, moveDir) {
        const vel = { x: 0, z: 0 };

        // Decay any leftover trail velocity smoothly
        if (!this.isAttacking) {
            const decay = Math.exp(-this.trailDecay * dt);
            this.attackTrail.x *= decay;
            this.attackTrail.z *= decay;
            if (Math.abs(this.attackTrail.x) < 0.01) this.attackTrail.x = 0;
            if (Math.abs(this.attackTrail.z) < 0.01) this.attackTrail.z = 0;
            vel.x = this.attackTrail.x;
            vel.z = this.attackTrail.z;
        }

        // Update parry state
        if (this.isParrying) {
            this.parryTimer += dt;
            if (this.parryTimer >= (this.parryData?.stateDuration ?? 0.52)) {
                this.isParrying = false;
                this.parryTimer = 0;
                this.parryData = null;
            }
            return vel;
        }

        if (!this.isAttacking || !this.currentStep) {
            this._setDebugBoxVisible(false);
            return vel;
        }

        this.stateTimer += dt;
        const step = this.currentStep;

        // Aim tracking during wind-up (face lock-on target if locked, else movement input)
        const lungeStart = step.lungeStart ?? 0.06;
        if (this.stateTimer < Math.max(lungeStart, 0.12)) {
            const lockTarget = this.controls.cameraController?.lockTarget;
            if (lockTarget && !lockTarget.destroyed && !lockTarget.isDead && this.player.model) {
                const p = this.player.model.getPosition();
                const t = lockTarget.getPosition();
                const targetYaw = Math.atan2(t.x - p.x, t.z - p.z);
                this.controls.rotateToward(targetYaw, dt, 18);
            } else if (moveDir && (moveDir.x !== 0 || moveDir.z !== 0)) {
                const targetYaw = Math.atan2(moveDir.x, moveDir.z);
                this.controls.rotateToward(targetYaw, dt, 14);
            }
        }

        // Forward lunge step + smooth trail
        const lungeEnd = lungeStart + (step.lungeDuration ?? 0.24);
        const yaw = this.controls.facingYaw ?? this.player.model?.root?.rotation?.y ?? 0;
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);

        if (this.stateTimer >= lungeStart && this.stateTimer <= lungeEnd) {
            const progress = (this.stateTimer - lungeStart) / Math.max(0.001, step.lungeDuration ?? 0.24);
            const speed = (step.lungeSpeed ?? 5.5) * (1 - progress * 0.35);
            this.attackTrail.x = fwdX * speed;
            this.attackTrail.z = fwdZ * speed;
        } else {
            const decay = Math.exp(-this.trailDecay * dt);
            this.attackTrail.x *= decay;
            this.attackTrail.z *= decay;
        }

        vel.x = this.attackTrail.x;
        vel.z = this.attackTrail.z;

        // Active hitbox window
        const isActive =
            this.stateTimer >= (step.activeStart ?? 0.16) &&
            this.stateTimer <= (step.activeEnd ?? 0.36);

        if (isActive) {
            this._checkHitbox(step);
        } else {
            this._setDebugBoxVisible(false);
        }

        // Combo chain window
        const comboWindowStart = step.comboWindowStart ?? 0.68;
        const comboWindowEnd = step.comboWindowEnd ?? 1.45;
        if (this.comboBuffered && this.stateTimer >= comboWindowStart) {
            const weapon = this.getRightWeapon();
            if (this.bufferedHeavy && weapon?.heavyAttack) {
                this.startStep(weapon.heavyAttack, true);
                return vel;
            }
            if (weapon && Array.isArray(weapon.combo) && weapon.combo.length > 0) {
                if (this.stateTimer <= comboWindowEnd) {
                    this.comboIndex = (this.comboIndex + 1) % weapon.combo.length;
                } else {
                    this.comboIndex = 0;
                }
                const nextStep = weapon.getComboStep(this.comboIndex);
                this.startStep(nextStep, false);
                return vel;
            }
        }

        // Movement cancel right after combo wait/buffer window ends -> smoothly transition to walk/jog/sprint
        const moveCancelStart = step.moveCancelStart ?? comboWindowStart;
        const hasMoveInput = moveDir && (moveDir.x !== 0 || moveDir.z !== 0);
        if (hasMoveInput && this.stateTimer >= moveCancelStart) {
            this.endAttack();
            return vel;
        }

        // Safety fallback if clip had no onFinished callback
        if (this.stateTimer >= 3.0) {
            this.endAttack();
        }

        return vel;
    }

    _checkHitbox(step) {
        const model = this.player.model;
        if (!model || !game?.Physics) return;

        const weapon = this.getRightWeapon();
        const hb = weapon?.hitbox ?? DEFAULT_HITBOX;
        const halfExtents = hb.halfExtents ?? DEFAULT_HITBOX.halfExtents;
        const offset = hb.offset ?? DEFAULT_HITBOX.offset;

        const yaw = this.controls.facingYaw ?? model.root?.rotation?.y ?? 0;
        this._tmpQuat.setFromAxisAngle(this._upAxis, yaw);
        this._tmpOffset.set(offset[0], offset[1], offset[2]).applyQuaternion(this._tmpQuat);
        this._tmpCenter.copy(model.getPosition()).add(this._tmpOffset);
        this._tmpHalfExtents.set(halfExtents[0], halfExtents[1], halfExtents[2]);

        this._updateDebugBox(this._tmpCenter, this._tmpHalfExtents, this._tmpQuat);

        const hits = game.Physics.overlapBox(
            this._tmpCenter,
            this._tmpHalfExtents,
            this._tmpQuat,
            model
        );

        if (!Array.isArray(hits)) return;

        const baseDmg = weapon ? weapon.getAttack() : 20;
        const damage = Math.round(baseDmg * (step.damageMultiplier ?? 1.0));

        for (const hitObj of hits) {
            if (!hitObj || this.hitTargets.has(hitObj)) continue;
            if (typeof hitObj.takeDamage === "function") {
                this.hitTargets.add(hitObj);
                hitObj.takeDamage(damage, this.player);
            }
        }
    }

    _updateDebugBox(center, halfExtents, quat) {
        const debugEnabled = Boolean(game?.Debug?.enabled);
        if (!debugEnabled) {
            this._setDebugBoxVisible(false);
            return;
        }

        if (!this._debugBoxMesh) {
            const geom = new THREE.BoxGeometry(1, 1, 1);
            const mat = new THREE.MeshBasicMaterial({
                color: 0xff2222,
                wireframe: true,
                depthTest: false,
                transparent: true,
                opacity: 0.85,
            });
            this._debugBoxMesh = new THREE.Mesh(geom, mat);
            this._debugBoxMesh.renderOrder = 999;
        }

        const sceneRoot = game?.Scene?.currentScene?.root;
        if (sceneRoot && this._debugBoxMesh.parent !== sceneRoot) {
            sceneRoot.add(this._debugBoxMesh);
        }

        this._debugBoxMesh.visible = true;
        this._debugBoxMesh.position.copy(center);
        this._debugBoxMesh.quaternion.copy(quat);
        this._debugBoxMesh.scale.set(halfExtents.x * 2, halfExtents.y * 2, halfExtents.z * 2);
    }

    _setDebugBoxVisible(visible) {
        if (this._debugBoxMesh) {
            this._debugBoxMesh.visible = visible;
        }
    }
}
