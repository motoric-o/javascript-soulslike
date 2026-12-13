/** AIGEN
 * Weapon-driven combat controller:
 * - 1 -> 2 -> 3 -> 1 combo sequence with input buffering
 * - Sword-attached swept blade hitbox (RightHand bone -> bladeBase/bladeTip)
 * - Queries HurtboxRegistry with multi-substep interpolation to prevent tunneling
 * - Forward lunge step + smooth attackTrail exponential decay
 * - Parry window support from leftHand shield
 */
import * as THREE from "three";
import { HurtboxRegistry } from "../../combat/HurtboxRig.js";
import { game } from "../../scripts/Game.js";

const DEFAULT_BLADE_HITBOX = {
    bone: "RightHand",
    bladeBase: [0, 0.08, 0.05],
    bladeTip: [0, 0.08, 0.95],
    radius: 0.11,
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

        // Swept blade state
        this._hasPrevBlade = false;
        this._prevBase = new THREE.Vector3();
        this._prevTip = new THREE.Vector3();
        this._currBase = new THREE.Vector3();
        this._currTip = new THREE.Vector3();
        this._swingDir = new THREE.Vector3();
        this._tmpMid = new THREE.Vector3();
        this._tmpDir = new THREE.Vector3();
        this._tmpQuat = new THREE.Quaternion();
        this._yAxis = new THREE.Vector3(0, 1, 0);

        // Smooth lunge trail velocity
        this.attackTrail = { x: 0, z: 0 };
        this.trailDecay = 12;

        // Parry state
        this.isParrying = false;
        this.parryTimer = 0;
        this.parryData = null;

        // Debug wireframe blade hitbox
        this._debugBoxMesh = null;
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
        if (!weapon || !Array.isArray(weapon.combo) || weapon.combo.length === 0) {
            return this.requestPunch("right");
        }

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

    requestPunch(hand = "right") {
        if (this.isParrying || this.isAttacking) return false;
        const isLeft = hand === "left";
        const step = {
            clip: isLeft ? "Punch_Left" : "Punch_Right",
            stateDuration: 0.44,
            lungeStart: 0.04,
            lungeDuration: 0.14,
            lungeSpeed: 4.2,
            activeStart: 0.09,
            activeEnd: 0.24,
            bufferWindowStart: 0.30,
            comboWindowStart: 0.38,
            moveCancelStart: 0.34,
            cancelWindowStart: 0.32,
            staminaCost: 10,
            baseDamage: 14,
            basePoiseDamage: 8,
            damageMultiplier: 1.0,
            poiseDamageMultiplier: 1.0,
            fadeIn: 0.08,
            hitbox: {
                bone: isLeft ? "LeftHand" : "RightHand",
                bladeBase: [0, 0, 0],
                bladeTip: [0, 0.04, -0.22],
                radius: 0.14,
            },
        };
        return this.startStep(step, false);
    }

    requestParry() {
        if (this.isAttacking || this.isParrying || this.player.isTwoHanding) return false;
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
        this._hasPrevBlade = false;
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
        this._hasPrevBlade = false;
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;
        if (this.player.state !== "roll") {
            this.player.invulnerable = false;
        }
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
        this._hasPrevBlade = false;
        if (this.player.state !== "roll") {
            this.player.invulnerable = false;
        }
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

        // Active hitbox window & attack i-frames (starts with hitbox, ends ~80ms before comboWindowStart)
        const activeStart = step.activeStart ?? 0.16;
        const activeEnd = step.activeEnd ?? 0.36;
        const comboWindowStart = step.comboWindowStart ?? 0.68;
        const attackIFrameStart = step.iFrameStart ?? activeStart;
        const attackIFrameEnd = step.iFrameEnd ?? Math.max(activeEnd, comboWindowStart - 0.08);
        this.player.invulnerable =
            this.stateTimer >= attackIFrameStart &&
            this.stateTimer <= attackIFrameEnd;

        const isActive =
            this.stateTimer >= activeStart &&
            this.stateTimer <= activeEnd;

        if (isActive) {
            this._checkBladeHitbox(step);
        } else {
            this._hasPrevBlade = false;
            this._setDebugBoxVisible(false);
        }

        // Combo chain window
        const comboWindowEnd = step.comboWindowEnd ?? 1.45;
        if (this.comboBuffered && this.stateTimer >= comboWindowStart) {
            const wantHeavy = this.bufferedHeavy;
            this.comboBuffered = false;
            this.bufferedHeavy = false;

            const weapon = this.getRightWeapon();
            if (wantHeavy && weapon?.heavyAttack) {
                if (this.startStep(weapon.heavyAttack, true)) {
                    return vel;
                }
            } else if (weapon && Array.isArray(weapon.combo) && weapon.combo.length > 0) {
                const nextIndex = this.stateTimer <= comboWindowEnd
                    ? (this.comboIndex + 1) % weapon.combo.length
                    : 0;
                const nextStep = weapon.getComboStep(nextIndex);
                if (this.startStep(nextStep, false)) {
                    this.comboIndex = nextIndex;
                    return vel;
                }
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

    _checkBladeHitbox(step) {
        const model = this.player.model;
        if (!model?.root) return;

        const weapon = this.getRightWeapon();
        const hb = step.hitbox ?? weapon?.hitbox ?? DEFAULT_BLADE_HITBOX;
        const boneName = hb.bone ?? "RightHand";
        const bone = model.getBone?.(boneName) ?? model.root.getObjectByName(boneName);
        if (!bone) return;

        model.root.updateMatrixWorld(true);

        const baseArr = hb.bladeBase ?? DEFAULT_BLADE_HITBOX.bladeBase;
        const tipArr = hb.bladeTip ?? DEFAULT_BLADE_HITBOX.bladeTip;
        const radius = hb.radius ?? DEFAULT_BLADE_HITBOX.radius;

        this._currBase.set(baseArr[0], baseArr[1], baseArr[2]).applyMatrix4(bone.matrixWorld);
        this._currTip.set(tipArr[0], tipArr[1], tipArr[2]).applyMatrix4(bone.matrixWorld);

        if (!this._hasPrevBlade) {
            this._prevBase.copy(this._currBase);
            this._prevTip.copy(this._currTip);
            this._hasPrevBlade = true;
        }

        this._swingDir.subVectors(this._currTip, this._prevTip);
        if (this._swingDir.lengthSq() < 1e-6) {
            const yaw = this.controls.facingYaw ?? model.root.rotation.y ?? 0;
            this._swingDir.set(Math.sin(yaw), 0, Math.cos(yaw));
        } else {
            this._swingDir.normalize();
        }

        this._updateDebugBladeBox(this._currBase, this._currTip, radius);

        const hits = HurtboxRegistry.querySweptBlade(
            this._prevBase,
            this._prevTip,
            this._currBase,
            this._currTip,
            radius,
            this.player,
            4
        );

        const baseDmg = step.baseDamage ?? (weapon ? weapon.getAttack() : 14);
        const basePoiseDmg = step.basePoiseDamage ?? (weapon ? weapon.getPoiseDamage() : 8);
        for (const hit of hits) {
            const owner = hit.owner;
            if (!owner || this.hitTargets.has(owner)) continue;
            if (typeof owner.takeDamage === "function") {
                this.hitTargets.add(owner);
                const damage = Math.round(baseDmg * (step.damageMultiplier ?? 1.0) * (hit.damageMultiplier ?? 1.0));
                const poiseDamage = Math.round(basePoiseDmg * (step.poiseDamageMultiplier ?? 1.0));
                hit.rig?.flashPart(hit.part, 0.25);
                owner.takeDamage(damage, this.player, {
                    part: hit.part,
                    region: hit.region,
                    boneName: hit.boneName,
                    damageMultiplier: hit.damageMultiplier,
                    poiseDamage,
                    hitPoint: hit.hitPoint,
                    hitDirection: this._swingDir.clone(),
                    severity: this.isHeavy ? 1.45 : 1.0,
                });
            }
        }

        this._prevBase.copy(this._currBase);
        this._prevTip.copy(this._currTip);
    }

    _updateDebugBladeBox(base, tip, radius) {
        const debugEnabled = Boolean(game?.Debug?.enabled);
        if (!debugEnabled) {
            this._setDebugBoxVisible(false);
            return;
        }

        if (!this._debugBoxMesh) {
            const geom = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false);
            const mat = new THREE.MeshBasicMaterial({
                color: 0xff2222,
                wireframe: true,
                depthTest: false,
                transparent: true,
                opacity: 0.9,
            });
            this._debugBoxMesh = new THREE.Mesh(geom, mat);
            this._debugBoxMesh.renderOrder = 999;
        }

        const sceneRoot = game?.Scene?.currentScene?.root;
        if (sceneRoot && this._debugBoxMesh.parent !== sceneRoot) {
            sceneRoot.add(this._debugBoxMesh);
        }

        this._tmpDir.subVectors(tip, base);
        const len = Math.max(0.05, this._tmpDir.length());
        this._tmpMid.copy(base).addScaledVector(this._tmpDir, 0.5);
        this._tmpDir.normalize();
        this._tmpQuat.setFromUnitVectors(this._yAxis, this._tmpDir);

        this._debugBoxMesh.visible = true;
        this._debugBoxMesh.position.copy(this._tmpMid);
        this._debugBoxMesh.quaternion.copy(this._tmpQuat);
        this._debugBoxMesh.scale.set(radius, len, radius);
    }

    _setDebugBoxVisible(visible) {
        if (this._debugBoxMesh) {
            this._debugBoxMesh.visible = visible;
        }
    }
}
