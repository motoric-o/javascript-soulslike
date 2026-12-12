// USER
import playerConfig from "../../config/player/config.json";
import { STATES, ACT_STATES } from "../Character.js";
import { Vector3 } from "../../../Engine/Util/Math.js";
/** AIMOD
 * prompt: switch Game.js to named imports (game, settings, INPUT_CONTEXTS)
 */
import { game, settings, INPUT_CONTEXTS } from "../../scripts/Game.js";

// USER
export default class PlayerControls {
    /** AIMOD
     * prompt: add knockback, rollDir, and wasSprinting state for shared Souls-like sprint/roll button
     */
    constructor(player, cameraController = null, config = playerConfig) {
        this.player = player;
        this.cameraController = cameraController;
        this.config = config;

        this.verticalVelocity = 0;
        this.rollTimer = 0;
        this.rollStateTimer = 0;
        this.rollElapsed = 0;
        this.rollDir = Vector3(0, 0, 1);
        this.rollTrail = Vector3(0, 0, 0);
        this.facingYaw = 0;
        this.sprintPivotTimer = 0;
        this.knockback = Vector3(0, 0, 0);

        this.sprintButtonDownTime = 0;
        this.wasSprinting = false;
    }

    /** AIGEN
     * prompt: add setCameraController and applyKnockback helpers
     */
    setCameraController(cameraController) {
        this.cameraController = cameraController;
        return this;
    }

    applyKnockback(impulse) {
        this.knockback.add(impulse);
        return this;
    }

    /** AIMOD
     * prompt: orchestrate modular update pipeline (getMoveDirection -> updateStates -> move -> applyPhysics -> updateStamina -> syncAnimation)
     */
    update(dt) {
        const model = this.player.model;
        const cc = this.player.cc;

        if (!game || !model || !cc || !cc.controller || !model.collider) {
            return;
        }

        const moveDir = this.getMoveDirection();
        this.updateStates(dt, moveDir);

        const velocity = this.move(dt, moveDir);
        this.applyPhysics(dt, velocity);

        this.player.updateStamina(dt, this.config.stamina.regenRate);
        this.syncAnimation();
    }

    /** AIMOD
     * prompt: resolve locomotion, 0.5s hold-to-sprint / tap-to-roll, block, heal, and combat states
     */
    updateStates(dt, moveDir) {
        const input = game.Input;
        const ctx = INPUT_CONTEXTS.GAMEPLAY;
        const mag = moveDir.length();
        const isMoving = mag > 0;

        // 1. Concurrent upper-body actions (Block)
        if (input.isActionDown("block", ctx) && this.player.canBlock()) {
            this.player.setActState(ACT_STATES.BLOCK);
        } else if (this.player.actState === ACT_STATES.BLOCK) {
            this.player.setActState(ACT_STATES.IDLE);
        }

        // 2. Combat & Heal triggers
        if (this.player.canAct()) {
            if (input.isActionPressed("lightAttack", ctx) && this.tryLightAttack()) return;
            if (input.isActionPressed("heavyAttack", ctx) && this.tryHeavyAttack()) return;
            if (input.isActionPressed("parry", ctx) && this.tryParry()) return;
        }
        if (this.player.canHeal() && input.isActionPressed("heal", ctx)) {
            this.tryHeal();
        }

        // 3. Souls-like shared Sprint (hold >= 0.5s) / Roll (tap/release < 0.5s)
        const holdThreshold = this.config.movement.sprintHoldThreshold ?? 0.5;
        let isSprinting = false;

        if (input.isActionDown("sprint", ctx)) {
            this.sprintButtonDownTime = Math.min(this.sprintButtonDownTime + dt, holdThreshold + 0.05);
            if (this.sprintButtonDownTime >= holdThreshold && isMoving && this.player.canMove() && this.player.stamina > 0 && !this.player.staminaExhausted) {
                this.player.setState(STATES.SPRINT);
                this.player.consumeStamina(this.config.stamina.sprintDrainPerSec * dt, 0.5);
                this.wasSprinting = true;
                isSprinting = true;
            }
        }

        if (input.isActionReleased("roll", ctx)) {
            if (!this.wasSprinting && this.player.canRoll() && this.sprintButtonDownTime < holdThreshold) {
                if (this.player.consumeStamina(this.config.stamina.rollCost, this.config.stamina.rollRegenDelay)) {
                    this.startRoll(moveDir);
                }
            }
            this.sprintButtonDownTime = 0;
            this.wasSprinting = false;
        }

        // 4. Locomotion states (only when free to move and not sprinting)
        if (this.player.canMove() && !isSprinting) {
            if (!isMoving) {
                this.player.setState(STATES.IDLE);
            } else {
                const wantsWalk = (game.Input.getInputMode() === "kbm")
                    ? input.isActionDown("walk", "any")
                    : mag < (this.config.movement.walkStickThreshold ?? 0.5);
                this.player.setState(wantsWalk ? STATES.WALK : STATES.JOG);
            }
        }
    }

    /** AIGEN
     * prompt: startRoll, tryLightAttack, tryHeavyAttack, tryParry, and tryHeal state transitions with animations
     */
    startRoll(moveDir) {
        this.player.setState(STATES.ROLL);
        this.player.setActState(ACT_STATES.IDLE);
        this.rollTimer = this.config.roll.moveDuration;
        this.rollStateTimer = this.config.roll.stateDuration;
        this.rollElapsed = 0;

        if (moveDir.lengthSq() > 0) {
            this.rollDir.copy(moveDir).normalize();
        } else {
            this.rollDir.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
        }

        this.facingYaw = Math.atan2(this.rollDir.x, this.rollDir.z);
        this.player.model.setRotation(0, this.facingYaw, 0);
        this.player.model.stopAllOverlays(0.08);
        this.player.model.playOnce("Roll", 0.08, () => {
            this.player.invulnerable = false;
            if (this.player.state === STATES.ROLL) {
                this.player.setState(STATES.IDLE);
            }
        });
    }

    tryLightAttack() {
        if (!this.player.consumeStamina(this.config.stamina.lightAttackCost, this.config.stamina.attackRegenDelay)) {
            return false;
        }
        this.player.setState(STATES.ATTACK);
        this.player.setActState(ACT_STATES.IDLE);
        this.player.model.stopAllOverlays(0.08);
        this.player.model.playOnce("SwordSeq1", 0.08, () => {
            if (this.player.state === STATES.ATTACK) this.player.setState(STATES.IDLE);
        });
        return true;
    }

    tryHeavyAttack() {
        if (!this.player.consumeStamina(this.config.stamina.heavyAttackCost, this.config.stamina.strongAttackRegenDelay)) {
            return false;
        }
        this.player.setState(STATES.ATTACK);
        this.player.setActState(ACT_STATES.IDLE);
        this.player.model.stopAllOverlays(0.08);
        this.player.model.playOnce("HeavyAttack", 0.08, () => {
            if (this.player.state === STATES.ATTACK) this.player.setState(STATES.IDLE);
        });
        return true;
    }

    tryParry() {
        if (!this.player.consumeStamina(this.config.stamina.parryCost, this.config.stamina.parryRegenDelay)) {
            return false;
        }
        this.player.setState(STATES.PARRY);
        this.player.setActState(ACT_STATES.IDLE);
        this.player.model.stopAllOverlays(0.06);
        this.player.model.playOnce("Parry", 0.06, () => {
            if (this.player.state === STATES.PARRY) this.player.setState(STATES.IDLE);
        });
        return true;
    }

    tryHeal() {
        const flaskId = this.player.equipment?.consumable ?? "crimson_flask";
        if (!this.player.useInventoryItem(flaskId)) {
            return false;
        }
        this.player.setActState(ACT_STATES.HEALING);
        this.player.model.playOverlay("upper", "Heal_Upper", {
            fadeTime: 0.12,
            loop: false,
            onFinished: () => {
                if (this.player.actState === ACT_STATES.HEALING) {
                    this.player.setActState(ACT_STATES.IDLE);
                }
            },
        });
        return true;
    }

    /** AIMOD
     * prompt: compute state-driven horizontal velocity and i-frames in move(dt, moveDir)
     */
    move(dt, moveDir) {
        const velocity = Vector3(0, 0, 0);
        if (this.sprintPivotTimer > 0) {
            this.sprintPivotTimer = Math.max(0, this.sprintPivotTimer - dt);
        }

        if (this.player.state === STATES.ROLL) {
            this.rollElapsed += dt;
            this.player.invulnerable = (
                this.rollElapsed >= this.config.roll.iFrameStart &&
                this.rollElapsed <= this.config.roll.iFrameEnd
            );

            if (this.rollTimer > 0) {
                this.rollTimer -= dt;
                velocity.copy(this.rollDir).multiplyScalar(this.config.roll.speed);
            } else if (this.rollStateTimer > 0) {
                const fadeWindow = Math.max(0.05, (this.config.roll.stateDuration ?? 0.55) - this.config.roll.moveDuration);
                const t = Math.max(0, Math.min(1, this.rollStateTimer / fadeWindow));
                velocity.copy(this.rollDir).multiplyScalar(this.config.roll.speed * (0.2 + 0.35 * t));
            }
            if (this.rollStateTimer > 0) {
                this.rollStateTimer -= dt;
                if (this.rollStateTimer <= 0) {
                    this.rollTrail.copy(this.rollDir).multiplyScalar(this.config.roll.speed * 0.25);
                    this.player.invulnerable = false;
                    this.player.setState(STATES.IDLE);
                }
            }
            return velocity;
        }

        if (this.rollTrail.lengthSq() > 0.001) {
            this.rollTrail.multiplyScalar(Math.exp(-10.0 * dt));
            if (moveDir.lengthSq() === 0) {
                velocity.copy(this.rollTrail);
            }
        } else {
            this.rollTrail.set(0, 0, 0);
        }

        if (this.player.canMove() && moveDir.lengthSq() > 0) {
            let speed = 0;
            if (this.player.state === STATES.SPRINT) {
                speed = this.config.movement.sprintSpeed;
            } else if (this.player.state === STATES.JOG) {
                speed = this.config.movement.jogSpeed;
            } else if (this.player.state === STATES.WALK) {
                speed = this.config.movement.walkSpeed;
            }

            if (this.player.actState === ACT_STATES.BLOCK) {
                speed *= this.config.movement.blockSpeedMultiplier;
            } else if (this.player.actState === ACT_STATES.HEALING) {
                speed *= this.config.movement.healSpeedMultiplier ?? 0.45;
            }

            const dir = moveDir.clone().normalize();
            const dot = Math.sin(this.facingYaw) * dir.x + Math.cos(this.facingYaw) * dir.z;
            if (this.player.state === STATES.SPRINT && dot < -0.5 && this.sprintPivotTimer <= 0) {
                this.sprintPivotTimer = 0.25;
                if (this.player.model.hasAnimation("SprintPivot")) {
                    this.player.model.playOnce("SprintPivot", 0.06);
                }
            }
            if (this.sprintPivotTimer > 0) {
                speed = 0;
            }
            velocity.copy(dir).multiplyScalar(speed);
            this.updateFacing(dt, dir);
        }

        return velocity;
    }

    /** AIGEN
     * prompt: smooth facing rotation toward movement direction or lockTarget
     */
    updateFacing(dt, moveDir) {
        const model = this.player.model;
        let targetYaw;

        const lockTarget = this.cameraController?.lockTarget;
        if (lockTarget && !lockTarget.destroyed) {
            const p = model.getPosition();
            const t = lockTarget.getPosition();
            targetYaw = Math.atan2(t.x - p.x, t.z - p.z);
        } else {
            targetYaw = Math.atan2(moveDir.x, moveDir.z);
        }

        const diff = Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw));
        const step = Math.min(1, dt * (this.config.movement.turnSpeed ?? 12.0));
        this.facingYaw += diff * step;
        model.setRotation(0, this.facingYaw, 0);
    }

    /** AIGEN
     * prompt: apply Rapier CharacterController movement with 2-pass horizontal/vertical split (prevents Rapier GJK/EPA flat-floor freeze), gravity, knockback decay, and EXCLUDE_SENSORS (8)
     */
    applyPhysics(dt, velocity) {
        const model = this.player.model;
        const cc = this.player.cc;

        const totalX = velocity.x + this.knockback.x;
        const totalZ = velocity.z + this.knockback.z;
        const decay = Math.exp(-(this.config.movement.knockbackDecay ?? 10.0) * dt);
        this.knockback.multiplyScalar(decay);

        // 1. Horizontal pass with y = 0 avoids Rapier's capsule-on-cuboid GJK/EPA zero-TOI freeze
        // 8 = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
        cc.controller.computeColliderMovement(model.collider, {
            x: totalX * dt,
            y: 0,
            z: totalZ * dt,
        }, 8);
        const hMove = cc.controller.computedMovement();
        let dy = hMove.y;

        // 2. Vertical pass only when airborne or moving upward (snapToGround handles flat/slope grounding)
        if (cc.grounded && this.verticalVelocity <= 0) {
            this.verticalVelocity = 0;
        } else {
            this.verticalVelocity += this.config.movement.gravity * dt;
            cc.controller.computeColliderMovement(model.collider, {
                x: 0,
                y: this.verticalVelocity * dt,
                z: 0,
            }, 8);
            dy += cc.controller.computedMovement().y;
            if (cc.grounded && this.verticalVelocity < 0) {
                this.verticalVelocity = 0;
            }
        }

        const pos = model.getPosition();
        model.setPosition(pos.x + hMove.x, pos.y + dy, pos.z + hMove.z);
    }

    /** AIGEN
     * prompt: sync base locomotion clips and upper-body Block_Upper overlay
     */
    syncAnimation() {
        const m = this.player.model;
        if (!m || !m.mixer) return;

        if (this.sprintPivotTimer > 0 || [STATES.ROLL, STATES.ATTACK, STATES.PARRY, STATES.STAGGER, STATES.DEAD].includes(this.player.state)) {
            return;
        }

        const blocking = this.player.actState === ACT_STATES.BLOCK;
        const healing = this.player.actState === ACT_STATES.HEALING;
        const useLower = (blocking || healing) && m.hasAnimation("Walk_Lower") && m.hasAnimation("Idle_Lower");
        const fromRecovery = m.currentAnimation === "Roll" || m.currentAnimation === "SprintPivot";
        const moveFade = fromRecovery ? 0.25 : 0.12;
        const idleFade = fromRecovery ? 0.25 : 0.15;

        if (this.player.state === STATES.SPRINT) {
            m.play("Sprint", moveFade);
        } else if (this.player.state === STATES.JOG) {
            m.play(useLower && m.hasAnimation("Jog_Lower") ? "Jog_Lower" : (m.hasAnimation("Jog") ? "Jog" : "Walk"), moveFade);
        } else if (this.player.state === STATES.WALK) {
            m.play(useLower ? "Walk_Lower" : (m.hasAnimation("Walk") ? "Walk" : "Jog"), moveFade);
        } else {
            m.play(useLower ? "Idle_Lower" : "Idle", idleFade);
        }

        if (blocking && m.hasAnimation("Block_Upper")) {
            if (!m.hasOverlay("upper")) {
                m.playOverlay("upper", "Block_Upper", { fadeTime: 0.12, loop: true });
            }
        } else if (!healing && m.hasOverlay("upper")) {
            m.stopOverlay("upper", 0.12);
        }
    }

    /** AIMOD
     * prompt: support both KBM action bindings and Controller leftStick analog magnitude
     */
    getMoveDirection() {
        const input = game.Input;
        const moveDir = Vector3(0, 0, 0);

        if (!this.player.canMove() || !this.cameraController) {
            return moveDir;
        }

        const forward = this.cameraController.getForward();
        const right = this.cameraController.getRight();
        const activeCtx = input.getActiveContext();
        const ctx = (activeCtx === INPUT_CONTEXTS.MENU) ? INPUT_CONTEXTS.MENU : INPUT_CONTEXTS.GAMEPLAY;

        if (game.Input.getInputMode() === "kbm") {
            if (input.isActionDown("moveForward", ctx))  moveDir.add(forward);
            if (input.isActionDown("moveBackward", ctx)) moveDir.sub(forward);
            if (input.isActionDown("moveRight", ctx))    moveDir.add(right);
            if (input.isActionDown("moveLeft", ctx))     moveDir.sub(right);
            if (moveDir.lengthSq() > 0) {
                moveDir.normalize();
            }
        } else {
            const stick = input.getLeftStick(ctx);
            if (stick.x !== 0 || stick.y !== 0) {
                moveDir.addScaledVector(right, stick.x);
                moveDir.addScaledVector(forward, -stick.y);
            }
        }

        return moveDir;
    }
}
