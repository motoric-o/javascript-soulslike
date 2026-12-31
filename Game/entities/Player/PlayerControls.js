// USER
import playerConfig from "../../config/player/config.json";
import * as THREE from "three";
import { STATES, ACT_STATES } from "../Character.js";
import { PLAYER_STATES } from "./Player.js";
import PlayerCombat from "./PlayerCombat.js";
import InputBuffer from "./InputBuffer.js"; // AIGEN
import { castDown, getGapToFloor, getLedgePush, MAX_SLOPE_CLIMB_ANGLE, MIN_SLOPE_SLIDE_ANGLE, moveAcrossGround } from "../groundChecks.js"; // AIMOD: slide off ledge corners, and the real height of a fall
import { applyLocomotionRate, getCurrentRate, getStride, keepStride } from "../locomotionRate.js"; // AIGEN: feet match the ground
import { Vector3 } from "../../../Engine/Util/Math.js";
import { fadeOutSfx, isOnGrass, playCutsceneStep, playHardLanding, playHardLandingKnee, playRoll, playSfx } from "../../audio/SoundFX.js"; // AIMOD: + hard landing beat cues, + fadeOutSfx for ladder slide loop
import { RELOAD_TIMES } from "../../combat/crossbowClips.js"; // AIGEN
import { LadderClimber } from "../ladderClimb.js"; // AIGEN
import { fallDamageShare, landingKind } from "../../data/fallDamage.js"; // AIGEN
import SlopeSlip from "../slopeSlip.js"; // AIGEN
import { MAP } from "../../maps/index.js"; // AIGEN: how steep the ground may be on this map
import { REGEN_ON_LADDER } from "../../data/ladderCombat.js"; // AIGEN
import { HARD_LANDING } from "../landHardClip.js"; // AIGEN
import { shakeCamera } from "../../scripts/camera/CameraShake.js"; // AIGEN
import { groundImpact } from "../../vfx/ParticlePresets.js"; // AIGEN: hard landing dust/chips/splash
/** AIMOD
 * prompt: switch Game.js to named imports (game, settings, INPUT_CONTEXTS)
 */
import { game, settings, INPUT_CONTEXTS } from "../../scripts/Game.js";

/** AIGEN
 * prompt: aiming with the crossbow through Orin's own eyes
 */
const _aimForward = new THREE.Vector3();
const _aimSide = new THREE.Vector3();
const _aimPivot = new THREE.Vector3();
const _aimPos = new THREE.Vector3();
const _impactPos = new THREE.Vector3(); // AIGEN: hard landing fist/boot dust position
const _aimTurn = new THREE.Quaternion();
const _aimQuat = new THREE.Quaternion();
const AIM = {
    speed: 0.7, // of the walking speed
    bodyTurn: 0.35, // radians the legs may turn away from the crosshair when he walks sideways
    turnRate: 14, // how fast the body follows the crosshair, per second
    torsoPitch: 0.26, // radians the torso bends up or down; the arms and the head do the rest
    poseRate: 14, // how fast the arms and torso follow, per second
};

/** AIGEN
 * prompt: fall damage
 */
const TELEPORTED = 1; // metres; further than he can move in one tick, so something else moved him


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
        this.airborneTime = 0;
        this.fallPeakY = null; // AIGEN: the highest point since he last stood on the ground
        this.slip = MAP.slipAngle ? new SlopeSlip(MAP.slipAngle, MAP.slipZones) : null; // AIGEN: slippery ledges, and the hole in the bridge
        this.slipCarry = new THREE.Vector3(); // AIGEN: sideways speed he keeps when he slips off an edge
        this.waterline = null; // AIGEN: a drowned player stays at this height
        this._physicsPos = new THREE.Vector3(NaN, NaN, NaN); // AIGEN: where applyPhysics() last left him
        this.landTimer = 0;
        this._hardLanding = null; // AIGEN: timed contact cues synced to LandHard
        this.rollTimer = 0;
        this.rollStateTimer = 0;
        this.rollElapsed = 0;
        this.rollCfg = config.roll; // AIGEN: the roll block chosen when the current roll started (normal or heavy)
        this._recoveryBlendTimer = 0;
        this.rollDir = Vector3(0, 0, 1);
        this.rollTrail = Vector3(0, 0, 0);
        this.facingYaw = 0;
        this.leanPitch = 0;
        this.leanRoll = 0;
        this.headYawOffset = 0;
        this._idleBodyAligning = false;
        this._headBone = null;
        this._headQuat = new THREE.Quaternion();
        this._lastBaseHeadQuat = new THREE.Quaternion();
        this._lastOutputHeadQuat = new THREE.Quaternion();
        this._hasHeadQuatHistory = false;
        this._upAxis = new THREE.Vector3(0, 1, 0);
        this.sprintPivotTimer = 0;
        this._sprintPivotPlaying = false;
        this._sinceSprint = Infinity; // AIGEN: seconds since he last sprinted, tells move() when a new sprint starts
        this._turnsWhileSprinting = false; // AIGEN: a locked-on sprint started before his body faced that way
        this._moveSpeed = 0; // AIGEN: the speed move() chose this tick, for the leg speed
        this._walkingBackwards = false; // AIGEN: locked on and walking away from the target
        this.staggerTimer = 0;
        this.blockStunTimer = 0;
        this.pickUp = null; // AIGEN: { time, duration, onGrab } while an item is being picked up
        this.drink = null; // AIGEN: { item, time, healed } while a flask is being drunk
        this.reload = null; // AIGEN: { item, hand, clip, twoHanded, time, ends, rate } while a crossbow is being charged
        this.aiming = false; // AIGEN: LT is held and the camera is in his head. Not an act state, because he shoots and charges meanwhile
        this.aimBlocked = false; // AIGEN: a menu or dialogue is open (set by MainLoop.js)
        this._aimLock = null; // AIGEN: the enemy that was locked on before aiming
        this._aimPose = { yaw: 0, pitch: 0, bones: new Map() }; // AIGEN: see updateAimPose()
        this.consume = null; // AIGEN: { time, at, ends, onSpend } while an echo is being consumed
        this.inputBuffer = new InputBuffer(this.config.combat?.inputBufferTime ?? 0.4); // AIGEN: early presses wait here
        this.climb = null; // AIGEN: the LadderClimber while he is on a ladder
        this._ladderSlideSound = null; // AIGEN: looping rail-slide sound while sliding down
        this.cycleTimer = 0; // AIGEN: time until a hand can switch slots again
        this.knockback = Vector3(0, 0, 0);

        this.sprintButtonDownTime = 0;
        this.wasSprinting = false;
        this.rollPressedInGameplay = false;
        this._prevInputContext = null;
        this.attackComboIndex = 0;
        this.attackComboResetTimer = 0;
        this._lockSwitchCooldown = 0;
        this._lockSwitchStickNeutral = true;
        this._lockSwitchMouseX = 0;
        this._lockSwitchMouseY = 0;

        /** AIMOD: weapon-driven combat controller */
        this.combat = new PlayerCombat(this.player, this);
    }

    /** AIGEN
     * prompt: add setCameraController and applyKnockback helpers
     */
    setCameraController(cameraController) {
        this.cameraController = cameraController;
        return this;
    }

    /** AIGEN: brief movement/action lock on shield/guard impact (knockback still slides cleanly) */
    triggerBlockStun(duration = 0.5) {
        this.inputBuffer?.clear(); // AIGEN: presses made before the hit are dropped
        this.blockStunTimer = Math.max(this.blockStunTimer, duration);
        if (this.player.canMove()) {
            this.player.setState(STATES.IDLE);
        }
    }

    /** AIGEN: toggle lock-on to best in-sight target in range (falls back to camera reset) */
    toggleLockOn() {
        if (!this.cameraController || this.combat?.isCritical || this.aiming || this.climb) return; // AIMOD: no locking on during a riposte or backstab, while aiming or on a ladder
        if (this.cameraController.lockTarget) {
            this.cameraController.setLockTarget(null);
            return;
        }
        const activeScene = game.Scene?.currentScene;
        const targets = activeScene?.lockableTargets ?? (activeScene?.targetDummy ? [activeScene.targetDummy] : []);
        const model = this.player.model;
        if (!model || targets.length === 0) {
            this.cameraController.resetBehindTarget();
            return;
        }

        const playerPos = model.getPosition();
        const threeCam = this.cameraController?.camera?.root;
        let bestTarget = null;
        let bestScore = Infinity;

        for (const t of targets) {
            if (!t || t.destroyed || t.isDead) continue;
            const pos = t.getPosition();
            const dx = pos.x - playerPos.x;
            const dz = pos.z - playerPos.z;
            const distSq = dx * dx + dz * dz;
            if (distSq > (t.lockRange ?? 16) ** 2) continue; // AIMOD: bosses can be locked from further away
            if (!this._isTargetInSight(t, pos, playerPos)) continue;

            let score = distSq;
            if (threeCam?.isCamera) {
                const aim = pos.clone().add(new THREE.Vector3(0, t.lockHeightOffset ?? 1.15, 0)).project(threeCam);
                score = (aim.x * aim.x + aim.y * aim.y) * 10 + Math.sqrt(distSq) * 0.15;
            }
            if (score < bestScore) {
                bestScore = score;
                bestTarget = t;
            }
        }

        if (bestTarget) {
            this.cameraController.setLockTarget(bestTarget);
            this._lockSwitchCooldown = 0.25;
            this._lockSwitchMouseX = 0;
            this._lockSwitchMouseY = 0;
            return;
        }
        this.cameraController.resetBehindTarget();
    }

    _isTargetInSight(target, targetPos, playerPos) {
        const aimPos = targetPos.clone().add(new THREE.Vector3(0, target.lockHeightOffset ?? 1.15, 0));
        const threeCam = this.cameraController?.camera?.root;
        if (threeCam?.isCamera) {
            const ndc = aimPos.clone().project(threeCam);
            if (ndc.z < -1 || ndc.z > 1 || Math.abs(ndc.x) > 0.98 || Math.abs(ndc.y) > 0.98) {
                return false;
            }
        }

        if (game.Physics) {
            const origin = playerPos.clone().add(new THREE.Vector3(0, 1.3, 0));
            const toTarget = aimPos.clone().sub(origin);
            const dist = toTarget.length();
            if (dist > 0.1) {
                const dir = toTarget.divideScalar(dist);
                const hit = game.Physics.raycast(origin, dir, dist, this.player.model);
                if (hit && hit.object !== target && hit.distance < dist - 0.5) {
                    return false;
                }
            }
        }

        return true;
    }

    /** AIGEN
     * prompt: holding LT aims the crossbow with a crosshair. Without a shield in the way, or with both hands on it, the block button does too
     * The button is read every tick, so he aims again by himself after a roll or a hit while it is still held.
     */
    _wantsAim() {
        const { player, combat } = this;
        const input = game.Input;
        const crossbow = combat.getActiveCrossbow();
        if (!crossbow || this.aimBlocked || !this.cameraController || !input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY)) return false;
        const shooting = player.state === STATES.ATTACK && Boolean(combat.currentStep?.ranged);
        const free = player.canMove() && [ACT_STATES.IDLE, ACT_STATES.RELOADING].includes(player.actState) && this.blockStunTimer <= 0;
        if (!shooting && !free) return false;
        const blockAims = crossbow.hand === "rightHand" && (player.isTwoHanding || !combat.getLeftShield());
        return input.isActionDown("parry", INPUT_CONTEXTS.GAMEPLAY) || (blockAims && input.isActionDown("block", INPUT_CONTEXTS.GAMEPLAY));
    }

    // AIGEN
    _updateAim() {
        const wants = this._wantsAim();
        if (wants && !this.aiming) this.startAim();
        else if (!wants && this.aiming) this.endAim();
    }

    /** AIGEN
     * prompt: aiming starts on the chest of the locked-on enemy, and he is locked on again afterwards
     */
    startAim() {
        const camera = this.cameraController;
        const target = camera.lockTarget;
        this.aiming = true;
        this._aimLock = target && !target.destroyed && !target.isDead ? target : null;
        let point = null;
        if (this._aimLock) {
            // the point the lock-on reticle marks
            point = target.getBone?.("UpperTorso")?.getWorldPosition(new THREE.Vector3()) ?? null;
            if (point) point.y += 0.25;
            else point = target.getPosition().clone().setY(target.getPosition().y + (target.lockHeightOffset ?? 1.15));
        }
        camera.setLockTarget(null);
        camera.setAim(true, point);
    }

    // AIGEN: updateLockOn() lets go of the enemy again if he is out of range by now
    endAim() {
        if (!this.aiming) return;
        this.aiming = false;
        this.cameraController.setAim(false);
        if (this._aimLock && !this._aimLock.destroyed && !this._aimLock.isDead) this.cameraController.setLockTarget(this._aimLock);
        this._aimLock = null;
    }

    // AIGEN: ends it without the way back, for a cutscene
    dropAim() {
        this.endAim();
        this.cameraController?.dropAim();
        this.undoAimPose();
        this._aimPose.yaw = this._aimPose.pitch = 0;
    }

    // AIGEN: the way he faces to shoot at the crosshair
    _getAimYaw() {
        return this.cameraController.getYaw() + Math.PI;
    }

    updateLockOn(dt) {
        const lockTarget = this.cameraController?.lockTarget;
        if (!lockTarget || !this.player.model) return;
        if (lockTarget.destroyed || lockTarget.isDead) {
            this.cameraController.setLockTarget(null);
            return;
        }
        const dummyPos = lockTarget.getPosition();
        const playerPos = this.player.model.getPosition();
        const dx = dummyPos.x - playerPos.x;
        const dz = dummyPos.z - playerPos.z;
        if (dx * dx + dz * dz > ((lockTarget.lockRange ?? 16) + 2) ** 2) { // AIMOD: 18 m, or a boss's own range + 2
            this.cameraController.setLockTarget(null);
            return;
        }

        if (this._lockSwitchCooldown > 0) {
            this._lockSwitchCooldown = Math.max(0, this._lockSwitchCooldown - dt);
        }

        const input = game.Input;
        if (!input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY)) return;

        if (input.getInputMode() === "controller") {
            const stick = input.getRightStick();
            const mag = Math.hypot(stick.x, stick.y);
            if (mag < 0.35) {
                this._lockSwitchStickNeutral = true;
            } else if (this._lockSwitchStickNeutral && this._lockSwitchCooldown <= 0 && mag >= 0.65) {
                // NDC +X is right, +Y is up (stick.y is +down)
                this._switchLockTarget(stick.x / mag, -stick.y / mag);
                this._lockSwitchStickNeutral = false;
                this._lockSwitchCooldown = 0.28;
            }
        } else if (input.cursorLocked) {
            const delta = input.getMouseDelta();
            const decay = Math.exp(-12 * dt);
            this._lockSwitchMouseX = this._lockSwitchMouseX * decay + delta.x;
            this._lockSwitchMouseY = this._lockSwitchMouseY * decay + delta.y;

            const mag = Math.hypot(this._lockSwitchMouseX, this._lockSwitchMouseY);
            if (this._lockSwitchCooldown <= 0 && mag >= 55) {
                this._switchLockTarget(this._lockSwitchMouseX / mag, -this._lockSwitchMouseY / mag);
                this._lockSwitchMouseX = 0;
                this._lockSwitchMouseY = 0;
                this._lockSwitchCooldown = 0.28;
            }
        }
    }

    _switchLockTarget(ndcDirX, ndcDirY) {
        const activeScene = game.Scene?.currentScene;
        const targets = activeScene?.lockableTargets ?? [];
        const current = this.cameraController?.lockTarget;
        const threeCam = this.cameraController?.camera?.root;
        const model = this.player.model;
        if (!current || !threeCam?.isCamera || !model || targets.length < 2) return;

        const playerPos = model.getPosition();
        const curAim = current.getPosition().clone().add(new THREE.Vector3(0, current.lockHeightOffset ?? 1.15, 0)).project(threeCam);

        let best = null;
        let bestScore = Infinity;

        for (const t of targets) {
            if (!t || t === current || t.destroyed || t.isDead) continue;
            const pos = t.getPosition();
            const dx = pos.x - playerPos.x;
            const dz = pos.z - playerPos.z;
            if (dx * dx + dz * dz > ((t.lockRange ?? 16) + 2) ** 2) continue; // AIMOD: 18 m, or a boss's own range + 2
            if (!this._isTargetInSight(t, pos, playerPos)) continue;

            const candAim = pos.clone().add(new THREE.Vector3(0, t.lockHeightOffset ?? 1.15, 0)).project(threeCam);
            const ox = candAim.x - curAim.x;
            const oy = candAim.y - curAim.y;

            const along = ox * ndcDirX + oy * ndcDirY;
            if (along <= 0.03) continue;

            const perp = Math.abs(ox * (-ndcDirY) + oy * ndcDirX);
            const score = along + perp * 2.2;
            if (score < bestScore) {
                bestScore = score;
                best = t;
            }
        }

        if (best) {
            this.cameraController.setLockTarget(best);
        }
    }

    rotateToward(targetYaw, dt, turnSpeed = 12.0, targetPitch = 0, targetRoll = 0) {
        const model = this.player.model;
        if (!model) return;
        if (model.root && model.root.rotation.order !== "YXZ") {
            model.root.rotation.order = "YXZ";
        }
        const diff = Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw));
        const step = Math.min(1, dt * turnSpeed);
        this.facingYaw += diff * step;
        const leanAlpha = 1 - Math.exp(-10 * dt);
        this.leanPitch += (targetPitch - this.leanPitch) * leanAlpha;
        this.leanRoll += (targetRoll - this.leanRoll) * leanAlpha;
        model.setRotation(this.leanPitch, this.facingYaw, this.leanRoll);
    }

    applyKnockback(impulse) {
        this.knockback.add(impulse);
        return this;
    }

    /** AIGEN
     * prompt 1: short flinch stagger (poise break) & long stunned (posture break)
     * prompt 2: play baked Stagger and GuardBreak clips when available
     */
    triggerStagger(duration = 0.45) {
        this.inputBuffer?.clear(); // AIGEN: presses made before the hit are dropped
        if (this.player.state === STATES.DEAD || this.player.state === STATES.STUNNED) return;
        this.combat.cancelAttack();
        this.player.invulnerable = false;
        this.player.setActState(ACT_STATES.IDLE);
        this.player.setState(STATES.STAGGER);
        this.staggerTimer = Math.max(this.staggerTimer, duration);
        this.player.model?.stopAllOverlays(0.06);
        if (this.player.model?.hasAnimation("Stagger")) {
            this.player.model.playOnce("Stagger", 0.08);
        } else {
            this.player.model?.play("Idle", 0.1);
        }
    }

    triggerStunned(duration = 2.0) {
        this.inputBuffer?.clear(); // AIGEN: presses made before the hit are dropped
        if (this.player.state === STATES.DEAD) return;
        this.combat.cancelAttack();
        this.player.invulnerable = false;
        this.player.setActState(ACT_STATES.IDLE);
        this.player.setState(STATES.STUNNED);
        this.staggerTimer = Math.max(this.staggerTimer, duration);
        this.player.model?.stopAllOverlays(0.06);
        if (this.player.model?.hasAnimation("GuardBreak")) {
            this.player.model.playOnce("GuardBreak", 0.1);
        } else {
            this.player.model?.play("Idle", 0.15);
        }
    }

    /** AIGEN
     * prompt: a grab ends whatever the player was doing: attack, parry, drink, pick-up, roll, sprint and every push
     */
    beginGrabbed(yaw = null) {
        this.combat.cancelAttack();
        this.combat.isParrying = false;
        this.inputBuffer.clear();
        this.drink = null;
        this.pickUp = null;
        this._hardLanding = null; // AIGEN
        this.endConsume(); // AIGEN
        this.knockback.set(0, 0, 0);
        this.rollTrail.set(0, 0, 0);
        this.rollTimer = 0;
        this.rollStateTimer = 0;
        this.blockStunTimer = 0;
        this.staggerTimer = 0;
        this.sprintPivotTimer = 0;
        this._sprintPivotPlaying = false;
        this.sprintButtonDownTime = 0;
        this.rollPressedInGameplay = false;
        this.wasSprinting = false;
        this.leanPitch = 0;
        this.leanRoll = 0;
        if (yaw != null) this.facingYaw = yaw;
        this._idleBodyAligning = false;
        this.player.model.setRotation(0, this.facingYaw, 0);
    }

    endGetUp() {
        this.inputBuffer.clear();
        this._recoveryBlendTimer = 0.25;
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

        if (this.attackComboResetTimer > 0) {
            this.attackComboResetTimer -= dt;
            if (this.attackComboResetTimer <= 0) {
                this.attackComboIndex = 0;
            }
        }

        const activeCtx = game.Input.getActiveContext();
        const justEnteredGameplay = activeCtx === INPUT_CONTEXTS.GAMEPLAY && this._prevInputContext !== INPUT_CONTEXTS.GAMEPLAY;
        this._prevInputContext = activeCtx;
        if (justEnteredGameplay) {
            this.rollPressedInGameplay = false;
            this.sprintButtonDownTime = 0;
            this.wasSprinting = false;
            this.inputBuffer.clear(); // AIGEN: nothing pressed in a menu fires on return
        }
        this.inputBuffer.update(dt); // AIGEN: queued presses expire

        const ctx = INPUT_CONTEXTS.GAMEPLAY;
        // AIGEN: prompt: closing the system menu with B must not also roll; the press belongs to the menu (set by MainLoop.js)
        const skipPresses = justEnteredGameplay || Boolean(this.menuTookPress);
        if (!skipPresses && game.Input.isActionPressed("lockOn", ctx)) { // AIMOD
            this.toggleLockOn();
        }
        this._updateAim(); // AIGEN
        this.updateLockOn(dt);

        if (this.blockStunTimer > 0) {
            this.blockStunTimer = Math.max(0, this.blockStunTimer - dt);
        }
        if (this.cycleTimer > 0) this.cycleTimer = Math.max(0, this.cycleTimer - dt); // AIGEN
        if (this._recoveryBlendTimer > 0) {
            this._recoveryBlendTimer = Math.max(0, this._recoveryBlendTimer - dt);
        }

        if (this.player.state === STATES.STAGGER || this.player.state === STATES.STUNNED) {
            this.staggerTimer -= dt;
            if (this.staggerTimer <= 0) {
                this.staggerTimer = 0;
                this._recoveryBlendTimer = 0.25; // AIGEN: prompt: the arms snapped back to a two-handed or greatsword stance after a stagger, so it blends out like a roll
                this.player.setState(STATES.IDLE);
            }
        }

        // AIGEN: pushing through a fog gate moves Orin by script; nothing else runs until it ends
        if (this.player.state === PLAYER_STATES.FOG_TRAVERSE) {
            this._updateFogTraverse(dt);
            this.player.updateStamina(dt, this.config.stamina.regenRate);
            this.player.syncHandProps();
            return;
        }

        // AIGEN: pulling a lever is scripted too; only gravity runs beside it
        if (this.player.state === PLAYER_STATES.MECHANISM) {
            this._updateMechanism(dt);
            this.player.updateStamina(dt, this.config.stamina.regenRate);
            this.player.syncHandProps();
            return;
        }

        // AIGEN: on a ladder he moves by script, without gravity or collisions
        if (this.climb && this.player.state !== STATES.CLIMB) this.endClimb(); // a hit took him over
        if (this.climb) {
            this._updateClimb(dt, skipPresses);
            this.player.syncHandProps();
            return;
        }

        // AIGEN: held by a grab or getting up from it: no input counts, only gravity and the timer run
        if (this.player.state === PLAYER_STATES.GRABBED || this.player.state === STATES.GET_UP) {
            this.player.updateGrab(dt);
            this.applyPhysics(dt, Vector3(0, 0, 0));
            this.player.updateStamina(dt, this.config.stamina.regenRate);
            this.player.updatePostureAndPoise(dt);
            this.player.syncHandProps();
            return;
        }

        this._updatePickUp(dt); // AIGEN
        this._updateDrink(dt); // AIGEN
        this._updateConsume(dt); // AIGEN
        this._updateReload(dt); // AIGEN
        this._updateHardLanding(dt); // AIGEN
        const moveDir = this.getMoveDirection();
        this.updateStates(dt, moveDir, skipPresses); // AIMOD

        const combatVel = this.combat.update(dt, moveDir);
        if (this.player.state === STATES.ATTACK && !this.combat.isAttacking) {
            this.player.setState(moveDir.lengthSq() > 0 ? STATES.JOG : STATES.IDLE);
        }
        if (this.combat.takeReloadWish()) this.startReload(); // AIGEN: prompt: he charges the crossbow by himself after a shot
        if (this.player.state === STATES.PARRY && !this.combat.isParrying) {
            this.player.setState(STATES.IDLE);
        }

        const velocity = this.move(dt, moveDir);
        if (this.combat.isAttacking) {
            velocity.x = combatVel.x;
            velocity.z = combatVel.z;
        } else if (combatVel.x !== 0 || combatVel.z !== 0) {
            velocity.x += combatVel.x;
            velocity.z += combatVel.z;
        }
        this.applyPhysics(dt, velocity);

        this.player.updateStamina(dt, this.config.stamina.regenRate);
        this.player.updatePostureAndPoise(dt);
        this.player.syncHandProps(); // AIGEN
        this.syncAnimation(dt); // AIMOD: + dt, to ease the leg speed
    }

    /** AIMOD
     * prompt: resolve locomotion, 0.5s hold-to-sprint / tap-to-roll, block, heal, and combat states
     */
    updateStates(dt, moveDir, skipPressTriggers = false) {
        const input = game.Input;
        const ctx = INPUT_CONTEXTS.GAMEPLAY;
        const holdThreshold = this.config.movement.sprintHoldThreshold ?? 0.5;
        if (!skipPressTriggers) this._capturePresses(holdThreshold); // AIGEN: before any lock, so early presses queue
        if (this.player.state === PLAYER_STATES.CRITICAL || this.player.state === STATES.FALL || this.player.state === PLAYER_STATES.FOG_TRAVERSE
            || this.player.state === PLAYER_STATES.MECHANISM // AIMOD: + MECHANISM
            || this.player.state === PLAYER_STATES.GRABBED || this.player.state === STATES.GET_UP) { // AIMOD: + FOG_TRAVERSE, GRABBED, GET_UP
            return;
        }
        const mag = moveDir.length();
        const isMoving = mag > 0;

        // AIGEN: prompt: a hard landing locks him for a moment; after that any input breaks off the rest of the clip
        if (this.player.state === PLAYER_STATES.LAND_HARD) {
            this.landTimer -= dt;
            const wantsOut = isMoving || this.inputBuffer.peek() || input.isActionDown("block", ctx);
            if (this.landTimer > 0 || !wantsOut) return;
            this._endHardLanding();
        }

        if (this.player.state === STATES.LAND) {
            this.landTimer -= dt;
            if (this.landTimer <= 0 || isMoving) {
                this.landTimer = 0;
                this.player.setState(STATES.IDLE);
            } else {
                return;
            }
        }

        // AIGEN: prompt: the shield may cut the end of a shot short
        const shot = this.player.state === STATES.ATTACK ? this.combat.currentStep : null;
        if (shot?.ranged && this.combat.canRollCancel() && this.combat.getLeftShield() && !this.player.isTwoHanding && input.isActionDown("block", ctx)) {
            this.combat.cancelAttack();
            this.player.setState(STATES.IDLE);
        }

        // 1. Concurrent upper-body actions (Block)
        if (input.isActionDown("block", ctx) && this.player.canBlock()) {
            if (this.player.actState !== ACT_STATES.BLOCK) playSfx("guardRaise"); // AIGEN
            this.player.setActState(ACT_STATES.BLOCK);
        } else if (this.player.actState === ACT_STATES.BLOCK) {
            playSfx("guardLower"); // AIGEN
            this.player.setActState(ACT_STATES.IDLE);
        }

        // Brief block-stun lock after absorbing a shield hit: hold ground & disallow movement/actions
        if (this.blockStunTimer > 0) {
            if (this.player.canMove()) {
                this.player.setState(STATES.IDLE);
            }
            return;
        }

        // 2. Combat, Stance & Heal triggers
        if (!skipPressTriggers) {
            if (this.player.canAct() && input.isActionPressed("toggleTwoHand", ctx)) {
                this.player.toggleTwoHand();
            }
            if (this._runBufferedAction(moveDir)) return; // AIMOD: attacks, shield skill, roll and heal go through the input buffer
        }

        // 3. Souls-like shared Sprint (hold >= 0.5s) / Roll (tap/release < 0.5s, queued in _capturePresses)
        let isSprinting = false;
        const pickingUp = this.player.actState === ACT_STATES.PICKING_UP; // AIGEN
        const reloading = this.player.actState === ACT_STATES.RELOADING; // AIGEN

        if (this.rollPressedInGameplay && input.isActionDown("sprint", ctx)) {
            this.sprintButtonDownTime = Math.min(this.sprintButtonDownTime + dt, holdThreshold + 0.05);
            // AIMOD: no sprinting while picking up an item or charging a crossbow
            if (!pickingUp && !reloading && !this.aiming && this.sprintButtonDownTime >= holdThreshold && isMoving && this.player.canMove() && this.player.stamina > 0 && !this.player.staminaExhausted) {
                this.player.setState(STATES.SPRINT);
                this.player.consumeStamina(this.config.stamina.sprintDrainPerSec * dt, this.config.stamina.sprintRegenDelay ?? 0.3); // AIMOD: 0.3 s like the other actions (was 0.5), set in config.json
                this.wasSprinting = true;
                isSprinting = true;
            }
        }

        // 4. Locomotion states (only when free to move and not sprinting)
        if (this.player.canMove() && !isSprinting) {
            if (!isMoving) {
                this.player.setState(STATES.IDLE);
            } else {
                // AIMOD: picking up an item forces a walk
                const wantsWalk = pickingUp || this.aiming || ((game.Input.getInputMode() === "kbm")
                    ? input.isActionDown("walk", "any")
                    : mag < (this.config.movement.walkStickThreshold ?? 0.5));
                this.player.setState(wantsWalk ? STATES.WALK : STATES.JOG);
            }
        }
    }

    /** AIGEN
     * prompt: input buffering, so an action pressed a little early runs as soon as the player can do it
     * Queues this tick's presses. A roll is queued on release, like before, when the button was tapped
     * (not held into a sprint).
     */
    _capturePresses(holdThreshold) {
        const input = game.Input;
        const ctx = INPUT_CONTEXTS.GAMEPLAY;
        const buffer = this.inputBuffer;
        if (input.isActionPressed("lightAttack", ctx)) buffer.push("light");
        if (input.isActionPressed("heavyAttack", ctx)) buffer.push("heavy");
        const left = this.player.inventory?.getEquipped?.("leftHand");
        if (input.isActionPressed("block", ctx) && !this.player.isTwoHanding && (!left || left.ranged)) { // AIMOD: + a crossbow, which shoots instead
            buffer.push("left");
        }
        if (input.isActionPressed("parry", ctx)) buffer.push("skill");
        if (input.isActionPressed("heal", ctx)) buffer.push("heal");
        if (input.isActionPressed("cycleRightHand", ctx)) buffer.push("cycleRight"); // AIGEN
        if (input.isActionPressed("cycleLeftHand", ctx)) buffer.push("cycleLeft"); // AIGEN

        if (input.isActionPressed("roll", ctx) || input.isActionPressed("sprint", ctx)) {
            this.rollPressedInGameplay = true;
        }
        if (input.isActionReleased("roll", ctx)) {
            if (this.rollPressedInGameplay && !this.wasSprinting && this.sprintButtonDownTime < holdThreshold) {
                buffer.push("roll");
            }
            this.sprintButtonDownTime = 0;
            this.wasSprinting = false;
            this.rollPressedInGameplay = false;
        }
    }

    /** AIGEN
     * prompt: input buffering, so an action pressed a little early runs as soon as the player can do it
     * Tries the queued action. It stays queued while the current state doesn't allow it yet, and is used up
     * once it runs, or once it was allowed but failed (no stamina, no flask). Returns true when a move started.
     */
    _runBufferedAction(moveDir) {
        const buffer = this.inputBuffer;
        const action = buffer.peek();
        if (!action) return false;
        const state = this.player.state;
        const free = this.player.canAct();
        const reload = this.player.actState === ACT_STATES.RELOADING && this.player.canMove() ? this.reload : null; // AIGEN
        let allowed = false;
        let result = false;

        if (action === "light" || action === "heavy" || action === "left") {
            allowed = free || state === STATES.ATTACK || state === STATES.PARRY
                || (reload?.hand === "leftHand" && action !== "left" && !this.aiming); // AIMOD: the right hand's attack breaks off a charge in the left, unless it is aimed
            if (allowed) {
                result = action === "light" ? this.tryLightAttack()
                    : action === "heavy" ? this.tryHeavyAttack()
                        : this.tryPunch("left");
            }
            // During an attack or parry a false result means its buffer window isn't open yet: keep waiting
            if (!result && !free) allowed = false;
        } else if (action === "skill") {
            allowed = free || state === STATES.PARRY;
            if (allowed) result = this.tryShieldSkill();
            if (!result && !free) allowed = false;
        } else if (action === "roll") {
            allowed = this.player.canRoll()
                || (state === STATES.ATTACK && this.combat.canRollCancel())
                || (state === STATES.PARRY && this.combat.canParryRollCancel());
            if (allowed) result = this._tryRoll(moveDir);
        } else if (action === "heal") {
            allowed = this.player.canHeal() && this.blockStunTimer <= 0;
            if (allowed) result = this.tryHeal();
        } else if (action === "cycleRight" || action === "cycleLeft") {
            // AIGEN: prompt: switch a hand to its other slot with the D-pad, as soon as he is free
            allowed = (free || Boolean(reload)) && this.cycleTimer <= 0; // AIMOD: + charging, so he can go to his sword in an emergency
            if (allowed) result = this.player.cycleHand(action === "cycleRight" ? "rightHand" : "leftHand");
        }

        if (result || allowed) buffer.consume();
        return Boolean(result) && !["heal", "cycleRight", "cycleLeft"].includes(action); // drinking keeps the rest of updateStates running, as before. AIMOD: so does switching a hand
    }

    /** AIMOD
     * prompt: input buffering; the roll / backstep start moved out of updateStates so a queued roll can run later
     */
    _tryRoll(moveDir) {
        const isBackstep = moveDir.lengthSq() === 0;
        // AIMOD: a roll picks its normal or heavy block once, from the equip load, and keeps it until it ends
        if (!isBackstep) this.rollCfg = this.player.getCombatStats().heavyLoad ? (this.config.rollHeavy ?? this.config.roll) : this.config.roll;
        const staminaCost = isBackstep
            ? (this.config.stamina.backstepCost ?? this.config.roll.staminaCost)
            : this.rollCfg.staminaCost;
        const regenDelay = isBackstep
            ? (this.config.stamina.backstepRegenDelay ?? this.config.roll.regenDelay)
            : this.rollCfg.regenDelay;
        if (!this.player.consumeStamina(staminaCost, regenDelay)) return false;
        if (this.player.state === STATES.ATTACK) this.combat.cancelAttack();
        if (this.player.state === STATES.PARRY) this.combat.endParry();
        if (isBackstep) {
            this.startBackstep();
        } else {
            this.startRoll(moveDir);
        }
        return true;
    }

    /** AIGEN
     * prompt: make the twin cleave's dodge timing more forgiving, only for its second hit
     * @param {number} [grace] seconds
     * @returns {boolean} true while still rolling or stepping back, up to `grace` seconds after the i-frames ended
     */
    dodgedWithin(grace = 0) {
        const cfg = this.player.state === STATES.ROLL ? this.rollCfg : this.player.state === STATES.BACKSTEP ? (this.config.backstep ?? this.config.roll) : null;
        const end = cfg?.iFrameEnd ?? 0.34;
        return Boolean(cfg) && grace > 0 && this.rollElapsed >= end && this.rollElapsed <= end + grace;
    }

    /** AIGEN
     * prompt: startRoll, tryLightAttack, tryHeavyAttack, tryParry, and tryHeal state transitions with animations
     */
    startRoll(moveDir) {
        const cfg = this.rollCfg;
        this.player.setState(STATES.ROLL);
        this.player.setActState(ACT_STATES.IDLE);
        this.rollTimer = cfg.moveDuration;
        this.rollStateTimer = cfg.stateDuration;
        this.rollElapsed = 0;

        if (moveDir.lengthSq() > 0) {
            this.rollDir.copy(moveDir).normalize();
        } else {
            this.rollDir.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
        }

        this.facingYaw = Math.atan2(this.rollDir.x, this.rollDir.z);
        this.leanPitch = 0;
        this.leanRoll = 0;
        this.player.model.setRotation(0, this.facingYaw, 0);
        this.player.model.stopAllOverlays(0.08);
        // AIMOD: play the roll's own clip; until a Roll_Heavy clip exists, the normal Roll plays slower instead
        const hasOwnClip = this.player.model.hasAnimation(cfg.clip);
        this.player.model.playOnce(hasOwnClip ? cfg.clip : "Roll", 0.08, () => {
            this.player.invulnerable = false;
            if (this.player.state === STATES.ROLL) {
                this.player.setState(STATES.IDLE);
            }
        });
        // playOnce() keeps the action's timeScale and the Roll clip is shared, so set it on every roll
        const action = this.player.model.currentAction;
        if (action) action.timeScale = hasOwnClip ? 1 : (cfg.fallbackSpeed ?? 1);
        playRoll(cfg === this.config.rollHeavy, this.player.model.getPosition()); // AIGEN: heard as the body lands; the position is for a splash in the pool
    }

    /** AIGEN: neutral-input Souls-like backstep dodge (hops backward while keeping forward facing) */
    startBackstep() {
        const cfg = this.config.backstep ?? this.config.roll;
        this.player.setState(STATES.BACKSTEP);
        this.player.setActState(ACT_STATES.IDLE);
        this.rollTimer = cfg.moveDuration ?? 0.34;
        this.rollStateTimer = cfg.stateDuration ?? 0.62;
        this.rollElapsed = 0;

        // Hop directly opposite current facing direction without turning the character around
        this.rollDir.set(-Math.sin(this.facingYaw), 0, -Math.cos(this.facingYaw)).normalize();
        this.leanPitch = 0;
        this.leanRoll = 0;
        this.player.model.setRotation(0, this.facingYaw, 0);
        this.player.model.stopAllOverlays(0.06);

        const clip = this.player.model.hasAnimation("Backstep") ? "Backstep" : "Roll";
        this.player.model.playOnce(clip, 0.05, () => {
            this.player.invulnerable = false;
            if (this.player.state === STATES.BACKSTEP) {
                this.player.setState(STATES.IDLE);
            }
        });
        if (clip === "Backstep" && this.player.model.currentAction) {
            this.player.model.currentAction.timeScale = cfg.animSpeed ?? 1.45;
        }
    }

    // AIMOD (all try* below): a request returns "started", "stored" or false; only a started move changes state
    tryLightAttack() {
        const result = this.combat.requestLightAttack();
        if (result !== "started") return result;
        if (this.combat.isCritical) return result;
        this.player.setState(STATES.ATTACK);
        this.player.setActState(ACT_STATES.IDLE);
        this.player.model?.stopAllOverlays(0.08);
        return result;
    }

    /** AIGEN
     * prompt: give every punch the ATTACK state, a reset act state and no overlays
     */
    tryPunch(hand) {
        // AIGEN: prompt: the left button shoots a crossbow in the left hand; with one in the right hand it aims
        const crossbow = this.combat.getActiveCrossbow();
        if (crossbow?.hand === "rightHand") return false;
        const result = crossbow ? this.combat.requestShot(crossbow) : this.combat.requestPunch(hand); // AIMOD
        if (result !== "started") return result;
        this.player.setState(STATES.ATTACK);
        this.player.setActState(ACT_STATES.IDLE);
        this.player.model?.stopAllOverlays(0.08);
        return result;
    }

    tryHeavyAttack() {
        const result = this.combat.requestHeavyAttack();
        if (result !== "started") return result;
        this.player.setState(STATES.ATTACK);
        this.player.setActState(ACT_STATES.IDLE);
        this.player.model?.stopAllOverlays(0.08);
        return result;
    }

    /** AIMOD
     * prompt: the parry button does whatever the held shield does, parry or bash
     */
    tryShieldSkill() {
        if (this.combat.getActiveCrossbow()) return false; // AIGEN: the button aims the crossbow instead
        return this.player.inventory?.getEquipped?.("leftHand")?.bash ? this.tryBash() : this.tryParry();
    }

    tryBash() {
        const result = this.combat.requestBash();
        if (result !== "started") return result;
        this.player.setState(STATES.ATTACK);
        this.player.setActState(ACT_STATES.IDLE);
        this.player.model?.stopAllOverlays(0.08);
        return result;
    }

    // AIGEN
    tryParry() {
        const result = this.combat.requestParry();
        if (result !== "started") return result;
        this.player.setState(STATES.PARRY);
        this.player.setActState(ACT_STATES.IDLE);
        this.player.model?.stopAllOverlays(0.06);
        this.player.model?.playOnce("Parry", 0.06, () => {
            if (this.player.state === STATES.PARRY) this.player.setState(STATES.IDLE);
        });
        return result;
    }

    /** AIMOD
     * prompt: a flask charge is spent on the press and heals over the drink; a hit stops the rest
     * R and the inventory's Use both go through Inventory.use() -> ConsumableItem.use() -> startDrink().
     */
    tryHeal() {
        // AIGEN: prompt: a sound for reaching for an empty flask
        const { inventory } = this.player;
        const flask = inventory.getEquipped("consumable");
        if (flask && !inventory.getEntry(flask.id)?.qty) playSfx("flaskEmpty");
        return inventory.useEquippedConsumable();
    }

    /** AIGEN
     * prompt: a flask charge is spent on the press and heals over the drink; a hit stops the rest
     * Starts the drink and returns true, so the caller spends the charge. HP comes in _updateDrink().
     */
    /** AIGEN
     * prompt: push through fog gates with the PushThrough clip and i-frames
     * Orin faces through the gate from whichever side he stands on, plays PushThrough, and is moved straight
     * across (eased) while the clip pushes; the gate's collider stays on, so nothing can follow.
     * @returns false if he can't act right now
     */
    startFogTraverse(gate) {
        const model = this.player.model;
        if (!gate || gate.locked || !model || !this.player.canAct() || this.blockStunTimer > 0) return false;
        if (gate.canEnterFrom && !gate.canEnterFrom(model.getPosition())) return false; // AIGEN: one way
        const cfg = this.config.fogGate ?? {};
        const pos = model.getPosition();
        const point = gate.closestPoint(pos);
        const side = Math.sign((pos.x - point.x) * gate.normal.x + (pos.z - point.z) * gate.normal.z) || 1;
        const dir = gate.normal.clone().multiplyScalar(-side);
        const exit = cfg.exitDistance ?? 1.6;

        this.combat.cancelAttack();
        this.player.setActState(ACT_STATES.IDLE);
        this.player.setState(PLAYER_STATES.FOG_TRAVERSE);
        this.player.model.stopAllOverlays(0.1);
        this.player.invulnerable = true; // after cancelAttack(), which clears it
        this.inputBuffer.clear();
        this.drink = null;
        this.knockback.set(0, 0, 0);
        this.verticalVelocity = 0;
        this.facingYaw = Math.atan2(dir.x, dir.z);
        model.setRotation(0, this.facingYaw, 0);

        // AIGEN: he steps up so his hand meets the wall (about 0.75 m from it) while reaching out
        const contact = point.clone().addScaledVector(dir, -0.75).setY(pos.y);
        const distToWall = (point.x - pos.x) * dir.x + (point.z - pos.z) * dir.z;
        this.fogTraverse = {
            gate,
            time: 0,
            from: pos.clone(),
            contact: distToWall > 0.75 ? contact : pos.clone(),
            to: point.clone().addScaledVector(dir, exit).setY(pos.y),
        };
        const clip = model.hasAnimation("PushThrough") ? "PushThrough" : "Walk";
        this.fogTraverse.action = model.actions?.get(clip) ?? null;
        model.playOnce(clip, 0.15, () => this.endFogTraverse());
        playSfx("fogVeil"); // AIMOD: the veil swells for 1.6 s while he reaches out and holds the wall
        return true;
    }

    /** AIGEN
     * prompt 1: moves Orin across between pushStart and pushEnd; ends on the clip's end or after maxDuration
     * prompt 2: he holds the wall for a moment, then walks through
     * The clip is frozen at holdAt (hand on the wall) for holdFor seconds; push times are in clip time.
     */
    _updateFogTraverse(dt) {
        const t = this.fogTraverse;
        if (!t) {
            this.player.setState(STATES.IDLE);
            return;
        }
        const cfg = this.config.fogGate ?? {};
        t.time += dt;
        const holdAt = cfg.holdAt ?? 0.6;
        const holdFor = cfg.holdFor ?? 0.7;
        const holding = t.time >= holdAt && t.time < holdAt + holdFor;
        if (t.action) t.action.timeScale = holding ? 0 : 1;
        const clipTime = t.time < holdAt ? t.time : Math.max(holdAt, t.time - holdFor);
        const start = cfg.pushStart ?? 0.65;
        const end = cfg.pushEnd ?? 2.3;
        const k = THREE.MathUtils.clamp((clipTime - start) / (end - start), 0, 1);
        const e = k * k * (3 - 2 * k) * 0.5 + k * 0.5; // a walk: gentle start and stop, mostly steady
        const r = THREE.MathUtils.smoothstep(clipTime, 0.05, holdAt); // the step up while reaching
        const ax = t.from.x + (t.contact.x - t.from.x) * r;
        const az = t.from.z + (t.contact.z - t.from.z) * r;
        this.player.model.setPosition(ax + (t.to.x - ax) * e, t.from.y, az + (t.to.z - az) * e);
        /** AIGEN
         * prompt 1: the pass sound as he walks through the fog
         * prompt 2: a little earlier: as he starts to walk, because the sound itself takes 0.3 s to swell
         */
        if (!t.passed && t.time >= holdAt + holdFor) {
            t.passed = true;
            playSfx("fogPass");
        }
        if (t.time >= (cfg.maxDuration ?? 3.0)) this.endFogTraverse();
    }

    // AIGEN: ends a traverse (clip end, timeout, death, respawn); safe to call when not traversing
    endFogTraverse() {
        if (!this.fogTraverse) return;
        if (this.fogTraverse.action) this.fogTraverse.action.timeScale = 1; // playOnce() keeps timeScale
        this.fogTraverse = null;
        this.player.invulnerable = false;
        if (this.player.state === PLAYER_STATES.FOG_TRAVERSE) {
            this.player.setState(STATES.IDLE);
            this._recoveryBlendTimer = 0.25;
        }
    }

    /** AIGEN
     * prompt: one scripted action for levers and doors: step to a spot, face it, play a clip and run events at set times, safe from hits
     * @param {object} action
     * @param {string} action.clip
     * @param {{x: number, z: number}} action.stand where Orin stands for the clip
     * @param {number} action.yaw
     * @param {number} action.duration in seconds
     * @param {{time: number, run: Function}[]} action.events each runs once; the ones not reached yet never run if it is cut short
     * @returns false if he can't act right now
     */
    startMechanism({ clip, stand, yaw, duration, events = [] }) {
        const model = this.player.model;
        if (!model || !this.player.canAct() || this.blockStunTimer > 0) return false;
        const pos = model.getPosition();

        this.combat.cancelAttack();
        this.player.setActState(ACT_STATES.IDLE);
        this.player.setState(PLAYER_STATES.MECHANISM);
        model.stopAllOverlays(0.1);
        this.player.invulnerable = true; // after cancelAttack(), which clears it
        this.inputBuffer.clear();
        this.drink = null;
        this.knockback.set(0, 0, 0);
        this.leanPitch = 0;
        this.leanRoll = 0;

        const turn = Math.atan2(Math.sin(yaw - this.facingYaw), Math.cos(yaw - this.facingYaw)); // the short way round
        this.mechanism = {
            time: 0,
            duration,
            from: { x: pos.x, z: pos.z },
            to: { x: stand.x, z: stand.z },
            fromYaw: this.facingYaw,
            turn,
            events: [...events].sort((a, b) => a.time - b.time),
        };
        model.playOnce(clip, 0.15);
        return true;
    }

    // AIGEN: steps to the spot in the first 0.3 s, then stays there while the clip and its events run
    _updateMechanism(dt) {
        const t = this.mechanism;
        if (!t) {
            this.player.setState(STATES.IDLE);
            return;
        }
        t.time += dt;
        this.applyPhysics(dt, Vector3(0, 0, 0)); // keeps his feet on the floor
        const k = THREE.MathUtils.smoothstep(t.time, 0, 0.3);
        const { model } = this.player;
        model.setPosition(t.from.x + (t.to.x - t.from.x) * k, model.getPosition().y, t.from.z + (t.to.z - t.from.z) * k);
        this.facingYaw = t.fromYaw + t.turn * k;
        model.setRotation(0, this.facingYaw, 0);
        while (t.events.length && t.time >= t.events[0].time) t.events.shift().run();
        if (t.time >= t.duration) this.endMechanism();
    }

    // AIGEN: ends a scripted action (finished, death, respawn, cutscene); safe to call at any time
    endMechanism() {
        if (!this.mechanism) return;
        this.mechanism = null;
        // AIGEN: the echo he was releasing goes with it
        this.player.echoRelease?.destroy();
        this.player.echoRelease = null;
        this.player.invulnerable = false;
        if (this.player.state === PLAYER_STATES.MECHANISM) {
            this.player.setState(STATES.IDLE);
            this._recoveryBlendTimer = 0.25;
        }
    }

    /** AIGEN
     * prompt: get on a ladder with the interact button, at the bottom or the top; the weapons go away and nothing else he was doing goes on
     * @param {import("../Ladder.js").default} ladder
     * @param {"bottom" | "top"} end
     * @returns false if he can't right now
     */
    startClimb(ladder, end) {
        const { player } = this;
        const { model } = player;
        if (!model || !player.canAct() || this.blockStunTimer > 0 || !ladder.canEnter(end)) return false;

        this.endReload();
        this._aimLock = null; // endAim() would lock on again
        this.endAim();
        this.cameraController?.setLockTarget(null);
        const yaw = this.facingYaw;
        this.beginGrabbed(); // ends whatever he was doing, and every push
        player.invulnerable = true; // AIMOD: until he is on the ladder
        player.setActState(ACT_STATES.IDLE);
        player.setState(STATES.CLIMB);
        model.stopAllOverlays(0.1);
        this.verticalVelocity = 0;
        this.climb = new LadderClimber(ladder, model, player);
        this.climb.start(end, yaw);
        // At the top he turns round, and the camera swings with him
        if (end === "top" && this.cameraController) this.cameraController.resetTargetYaw = ladder.yaw + Math.PI;
        return true;
    }

    /** AIGEN
     * prompt 1: climb with the movement keys, faster or sliding with sprint
     * prompt 2: RB punches up, LB kicks down; without stamina or health he falls off; stamina also comes back while he climbs
     * prompt 3: i-frames while he gets on, and drinking from the flask on a rung
     */
    _updateClimb(dt, skipPresses = false) {
        const { climb, player } = this;
        const input = game.Input;
        const ctx = input.getActiveContext() === INPUT_CONTEXTS.MENU ? INPUT_CONTEXTS.MENU : INPUT_CONTEXTS.GAMEPLAY; // like walking, it goes on behind a menu
        let want = 0;
        if (input.getInputMode() === "kbm") want = Number(input.isActionDown("moveForward", ctx)) - Number(input.isActionDown("moveBackward", ctx));
        else {
            const { y } = input.getLeftStick(ctx);
            if (Math.abs(y) > 0.5) want = -Math.sign(y);
        }
        const sprint = input.isActionDown("sprint", INPUT_CONTEXTS.GAMEPLAY);

        // Read here, because _capturePresses() isn't reached on a ladder and ignores the kick button while he carries a shield
        if (!skipPresses && climb.phase !== "fall") {
            if (input.isActionPressed("lightAttack", INPUT_CONTEXTS.GAMEPLAY)) this.inputBuffer.push("ladderPunch");
            if (input.isActionPressed("block", INPUT_CONTEXTS.GAMEPLAY)) this.inputBuffer.push("ladderKick");
            if (input.isActionPressed("heal", INPUT_CONTEXTS.GAMEPLAY)) this.inputBuffer.push("heal"); // AIGEN
        }
        this._updateDrink(dt); // AIGEN
        if (climb.drinking && player.actState !== ACT_STATES.HEALING) this._endLadderDrink(); // AIGEN: empty, or a hit stopped it
        if (climb.canSlip || climb.phase === "attack") {
            const dead = player.health <= 0;
            if (dead || (climb.canSlip && climb.slipPending)) { // AIMOD: only fall from stamina when hit to/at 0, not from own attacks
                climb.fall({ gravity: this.config.movement.gravity, dead });
                this.inputBuffer.clear();
                player.invulnerable = true; // until he has got up, so nothing interrupts it
            }
        }
        // AIGEN: he drinks only while he rests on a rung, so he stops at the next one first, and the press waits for that
        if (this.inputBuffer.peek() === "heal") {
            if (climb.phase === "idle" && !climb.drinking) {
                this.inputBuffer.consume();
                this.tryHeal();
            } else if (climb.phase === "step" || climb.phase === "slide") {
                this.inputBuffer.push("heal");
                want = 0;
            }
        }
        if (climb.drinking) want = 0;
        const buffered = { ladderPunch: "punch", ladderKick: "kick" }[this.inputBuffer.peek()] ?? null;
        if (buffered && player.stamina <= 0 && climb.phase === "idle") this.inputBuffer.consume(); // AIMOD: cannot attack at 0 stamina
        const attack = buffered && player.stamina > 0 && !climb.drinking ? buffered : null; // AIMOD: + drinking

        const events = climb.update(dt, { want, fast: sprint && want > 0, slide: sprint, attack }); // AIMOD: climbing fast costs no stamina
        player.invulnerable = climb.untouchable; // AIGEN
        this.facingYaw = climb.yaw;
        this.verticalVelocity = 0;
        this.airborneTime = 0;
        this.knockback.set(0, 0, 0);
        if (events.includes("rung")) { // AIGEN: hand and foot on a rung
            playSfx("ladderRung");
            playSfx("armorRattle", { volume: 0.25 });
        }
        if (events.includes("slipped")) playSfx("ladderSlip"); // AIGEN: losing grip on the ladder
        // AIGEN: rail-sliding loop while sliding down
        if (climb.phase === "slide" && !this._ladderSlideSound) {
            this._ladderSlideSound = playSfx("ladderSlide", { loop: true });
        } else if (climb.phase !== "slide" && this._ladderSlideSound) {
            fadeOutSfx(this._ladderSlideSound, 0.12);
            this._ladderSlideSound = null;
        }
        if (events.includes("attack")) {
            this.inputBuffer.consume();
            player.consumeStamina(climb.attack.cost, this.config.stamina.attackRegenDelay);
            playSfx("swingPunch", { delay: climb.attack.from - 0.1, file: 2 }); // AIMOD: always play the second punch sound for both punch up and kick down
        }
        if (climb.phase === "attack") this._strikeOnLadder(climb);
        else if (climb.phase !== "fall") player.updateStamina(dt, this.config.stamina.regenRate * REGEN_ON_LADDER); // AIMOD: also while he climbs
        if (events.includes("leftBottom") || events.includes("leftTop")) {
            this.endClimb();
            if (player.health <= 0) player._enterDeath(); // hit while he got off
        } else if (events.includes("landed")) player.landFromLadder(climb.fallHeight);
        else if (events.includes("landedLow")) {
            this.endClimb();
            if (player.health <= 0) player._enterDeath();
            else {
                player.setState(STATES.FALL);
                this._land(0); // onto his feet, like a small drop
            }
        }
    }

    /** AIGEN
     * prompt: a punch or kick on a ladder hits another climber, or somebody at its ends, and costs him his grip
     */
    _strikeOnLadder(climb) {
        const { player } = this;
        const { attack } = climb;
        for (const hit of climb.findHits()) {
            if (typeof hit.owner?.takeDamage !== "function") continue;
            hit.rig?.flashPart(hit.part, 0.25);
            hit.owner.takeDamage(Math.round(attack.damage * (hit.damageMultiplier ?? 1)), player, {
                part: hit.part,
                region: hit.region,
                boneName: hit.boneName,
                damageMultiplier: hit.damageMultiplier,
                poiseDamage: attack.poiseDamage,
                hitPoint: hit.hitPoint,
                hitDirection: Vector3(0, attack.way, 0),
                severity: 1,
                ladderStamina: attack.takes,
            });
            shakeCamera(0.2, { duration: 0.25 });
        }
    }

    /** AIGEN
     * prompt: allow healing on ladders
     */
    _endLadderDrink() {
        this.drink = null;
        if (this.player.actState === ACT_STATES.HEALING) this.player.setActState(ACT_STATES.IDLE);
        this.player.model.stopOverlay("upper", 0.2);
        this.climb.drink(false);
    }

    /** AIGEN: every way off a ladder ends here: got off, hit, death, respawn, cutscene. Safe to call at any time. */
    endClimb() {
        if (!this.climb) return;
        if (this._ladderSlideSound) { // AIGEN: stop rail-slide loop on any exit
            fadeOutSfx(this._ladderSlideSound, 0.12);
            this._ladderSlideSound = null;
        }
        if (this.climb.untouchable) this.player.invulnerable = false; // AIMOD
        if (this.climb.drinking) this._endLadderDrink(); // AIGEN
        this.climb.release();
        this.climb = null;
        this.inputBuffer.clear();
        this.verticalVelocity = 0;
        this.airborneTime = 0;
        this.resetFall();
        if (this.player.state === STATES.CLIMB) {
            this.player.setState(STATES.IDLE);
            this._recoveryBlendTimer = 0.25;
        }
    }

    // USER
    startDrink(item) {
        const { climb } = this; // AIGEN: on a ladder only while he rests on a rung
        const ready = climb ? climb.phase === "idle" && !climb.drinking && this.player.health > 0 : this.player.canHeal();
        if (!ready || this.blockStunTimer > 0) return false; // AIMOD
        this.drink = { item, amount: item.getHealAmount(this.player), time: 0, healed: 0 }; // AIMOD: the flask heals a percentage of max health
        this.player.setActState(ACT_STATES.HEALING);
        // AIMOD: a weapon that holds its arm while healing (greatsword) drinks with the clip that leaves the right arm out
        const m = this.player.model;
        const weapon = this.combat?.getRightWeapon?.() ?? this.player.inventory?.getEquipped?.("rightHand");
        const holdsArm = weapon?.getCarryOverlay?.(this.player.isTwoHanding, "heal")?.mask === "rightArm";
        climb?.drink(true); // AIGEN
        const healClip = climb && m.hasAnimation("LadderHeal") ? "LadderHeal" : holdsArm && m.hasAnimation("Heal_Upper_NoRightArm") ? "Heal_Upper_NoRightArm" : "Heal_Upper";
        m.playOverlay("upper", healClip, {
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

    /** AIGEN
     * prompt 1: consuming an echo plays its clip on the upper body and slows him down like healing
     * prompt 2: only on the arms; the body and head follow the walk
     * @param {{ clip: string, at: number, ends: number }} timing in seconds
     * @param {Function} onSpend runs at `at`; never if a hit or a fall interrupts first
     * @returns false if the player is busy
     */
    startConsume({ clip, at, ends }, onSpend) {
        if (!this.player.canHeal() || this.blockStunTimer > 0) return false;
        this.player.setActState(ACT_STATES.CONSUMING);
        this.consume = { time: 0, at, ends, onSpend, clip: `${clip}_Arms` };
        this.player.model.playOverlay("upper", this.consume.clip, { fadeTime: 0.15, loop: false });
        return true;
    }

    // AIGEN
    _updateConsume(dt) {
        const { consume } = this;
        if (!consume) return;
        if (this.player.actState !== ACT_STATES.CONSUMING || !this.player.canMove()) {
            this.endConsume();
            return;
        }
        consume.time += dt;
        if (consume.onSpend && consume.time >= consume.at) {
            const { onSpend } = consume;
            consume.onSpend = null;
            onSpend();
        }
        if (consume.time >= consume.ends) this.endConsume();
    }

    // AIGEN: finished or interrupted; safe to call at any time
    endConsume() {
        const { consume, player } = this;
        if (!consume) return;
        this.consume = null;
        player.echoRelease?.destroy();
        player.echoRelease = null;
        if (player.actState === ACT_STATES.CONSUMING) player.setActState(ACT_STATES.IDLE);
        if (player.model.overlays.get("upper")?.name === consume.clip) player.model.stopOverlay("upper", 0.25);
    }

    /** AIGEN
     * prompt: charge the crossbow after a shot: slow walking, broken off by a roll, a hit or switching it away, and quicker with both hands
     * The arms play the charge over the legs' own clip. Broken off before the bolt is in, it stays unloaded and starts over at the next press.
     * @returns {boolean} false when there is nothing to charge or he is busy
     */
    startReload() {
        const { player } = this;
        const crossbow = this.combat.getActiveCrossbow();
        if (!crossbow || crossbow.item.loaded || !player.canAct() || this.blockStunTimer > 0) return false;
        const { ammoId, reloadTime, twoHandReloadTime } = crossbow.item.ranged;
        if (player.inventory.getQuantity(ammoId) <= 0) return false;
        const clip = crossbow.hand === "leftHand" ? "CrossbowReload_L_Arms" : "CrossbowReload_Arms";
        const twoHanded = Boolean(player.isTwoHanding);
        this.reload = { ...crossbow, clip, twoHanded, time: 0, ends: reloadTime, rate: twoHanded ? reloadTime / twoHandReloadTime : 1 };
        player.setActState(ACT_STATES.RELOADING);
        player.model.playOverlay("upper", clip, { fadeTime: 0.15, loop: false });
        player.model.overlays.get("upper").action.timeScale = this.reload.rate; // the action keeps it from the last time
        return true;
    }

    // AIGEN: reload.time is the clip's time
    _updateReload(dt) {
        const { reload, player } = this;
        if (!reload) return;
        const now = this.combat.getActiveCrossbow();
        const same = now?.item === reload.item && now.hand === reload.hand && Boolean(player.isTwoHanding) === reload.twoHanded;
        if (!same || player.actState !== ACT_STATES.RELOADING || !player.canMove()) {
            this.endReload();
            return;
        }
        const before = reload.time;
        reload.time += dt * reload.rate;
        const passed = (at) => before < at && reload.time >= at;
        if (passed(RELOAD_TIMES.catch)) playSfx("gripSwitch");
        if (passed(RELOAD_TIMES.lock)) playSfx("crossbowReload");
        if (passed(RELOAD_TIMES.loaded)) {
            reload.item.loaded = true;
            game.Event.fire("inventory:changed", { itemId: reload.item.id }); // the HUD shows it
        }
        if (reload.time >= reload.ends) this.endReload();
    }

    // AIGEN: finished or broken off; safe to call at any time
    endReload() {
        const { reload, player } = this;
        if (!reload) return;
        this.reload = null;
        if (player.actState === ACT_STATES.RELOADING) player.setActState(ACT_STATES.IDLE);
        if (player.model.overlays.get("upper")?.name === reload.clip) player.model.stopOverlay("upper", 0.25);
    }

    /** AIGEN
     * prompt: picking up an item plays PickUp and forces a walk until it ends
     * Standing still uses the full crouch; syncAnimation() switches to the upper-body version once the player moves.
     * @param onGrab called when the hand closes on the item; never called if a hit or fall interrupts first
     * @returns false if the player is busy
     */
    tryPickUp(onGrab) {
        if (!this.player.canAct() || this.blockStunTimer > 0) return false;
        const m = this.player.model;
        if (!m?.hasAnimation("PickUp")) {
            onGrab?.();
            return true;
        }
        this.player.setActState(ACT_STATES.PICKING_UP);
        this.pickUp = { time: 0, duration: m.actions.get("PickUp").getClip().duration, onGrab };
        if (this.player.state === STATES.IDLE) {
            m.stopAllOverlays(0.1);
            m.playOnce("PickUp", 0.1);
        }
        return true;
    }

    // Runs on a timer, not the clip's end, because the clip can change halfway when the player starts walking
    /** AIGEN
     * prompt: a flask charge is spent on the press and heals over the drink; a hit stops the rest
     * drink.amount HP rises linearly from item.healStart to item.healEnd. Anything that ends HEALING early
     * (stagger, guard break, fall, death) loses whatever hadn't come in yet.
     */
    _updateDrink(dt) {
        const drink = this.drink;
        if (!drink) return;
        if (this.player.actState !== ACT_STATES.HEALING || this.player.state === STATES.DEAD) {
            this.drink = null;
            return;
        }
        drink.time += dt;
        const { healStart, healEnd } = drink.item;
        // AIGEN: heard once the flask is at the mouth, so a drink stopped before that stays silent
        if (!drink.heard && drink.time >= healStart - 0.05) {
            drink.heard = true;
            playSfx("flaskDrink");
        }
        const k = THREE.MathUtils.clamp((drink.time - healStart) / Math.max(healEnd - healStart, 0.001), 0, 1);
        const target = Math.round(drink.amount * k);
        if (target > drink.healed) {
            this.player.health = Math.min(this.player.stats.maxHealth, this.player.health + (target - drink.healed));
            drink.healed = target;
        }
        if (k >= 1) this.drink = null; // HEALING itself ends with the clip
    }

    _updatePickUp(dt) {
        const pickUp = this.pickUp;
        if (!pickUp) return;
        const active = this.player.actState === ACT_STATES.PICKING_UP;
        if (!active || !this.player.canMove()) {
            this.pickUp = null;
            if (active) this.player.setActState(ACT_STATES.IDLE);
            if (this.player.model?.overlays.get("upper")?.name === "PickUp_Upper") this.player.model.stopOverlay("upper", 0.1);
            return;
        }
        pickUp.time += dt;
        if (pickUp.onGrab && pickUp.time >= (this.config.movement.pickUpGrabTime ?? 0.37)) {
            const onGrab = pickUp.onGrab;
            pickUp.onGrab = null;
            onGrab();
        }
        if (pickUp.time >= pickUp.duration) {
            this.pickUp = null;
            this.player.setActState(ACT_STATES.IDLE);
        }
    }

    /** AIMOD
     * prompt: compute state-driven horizontal velocity and i-frames in move(dt, moveDir)
     */
    move(dt, moveDir) {
        const velocity = Vector3(0, 0, 0);
        this._moveSpeed = 0; // AIGEN
        this._walkingBackwards = false; // AIGEN: updateFacing() sets it again while it is true
        // AIGEN: prompt: turning back while locked on must pivot, so the moment without a direction while the stick flips doesn't end the sprint
        const sprintStarts = this.player.state === STATES.SPRINT && this._sinceSprint > (this.config.movement.sprintPivotGrace ?? 0.3);
        this._sinceSprint = this.player.state === STATES.SPRINT ? 0 : this._sinceSprint + dt; // AIGEN
        if (this.sprintPivotTimer > 0) {
            if (!this.player.canMove()) {
                this.sprintPivotTimer = 0;
                this._sprintPivotPlaying = false;
            } else {
                this.sprintPivotTimer = Math.max(0, this.sprintPivotTimer - dt);
            }
        } else if (this._sprintPivotPlaying && !this.player.canMove()) {
            this._sprintPivotPlaying = false;
        }

        if (this.player.state === STATES.BACKSTEP) {
            const cfg = this.config.backstep ?? this.config.roll;
            const startup = cfg.startupDelay ?? 0.05;
            const moveDur = cfg.moveDuration ?? 0.34;
            const stateDur = cfg.stateDuration ?? 0.62;
            const speed = cfg.speed ?? 7.6;

            this.rollElapsed += dt;
            this.player.invulnerable = (
                this.rollElapsed >= (cfg.iFrameStart ?? 0.06) &&
                this.rollElapsed <= (cfg.iFrameEnd ?? 0.34)
            );

            if (this.rollElapsed < startup) {
                // Brief grounded coil before push-off (f1-f2)
                velocity.copy(this.rollDir).multiplyScalar(speed * 0.25);
            } else if (this.rollTimer > 0) {
                this.rollTimer -= dt;
                velocity.copy(this.rollDir).multiplyScalar(speed);
            } else if (this.rollStateTimer > 0) {
                // Crisp quadratic braking deceleration during heavy landing catch (f12-f19)
                const fadeWindow = Math.max(0.05, stateDur - startup - moveDur);
                const t = Math.max(0, Math.min(1, this.rollStateTimer / fadeWindow));
                velocity.copy(this.rollDir).multiplyScalar(speed * 0.35 * t * t);
            }

            if (this.rollStateTimer > 0) {
                this.rollStateTimer -= dt;
                if (this.rollStateTimer <= 0) {
                    this.rollTrail.copy(this.rollDir).multiplyScalar(speed * (cfg.trailMultiplier ?? 0.12));
                    this.player.invulnerable = false;
                    this._recoveryBlendTimer = cfg.recoveryFade ?? 0.2;
                    this._finishDodgeToLocomotion(moveDir);
                }
            }
            return velocity;
        }

        if (this.player.state === STATES.ROLL) {
            const cfg = this.rollCfg; // AIMOD: the block this roll started with, so changing equipment mid-roll changes nothing
            this.rollElapsed += dt;
            this.player.invulnerable = (
                this.rollElapsed >= cfg.iFrameStart &&
                this.rollElapsed <= cfg.iFrameEnd
            );

            if (this.rollTimer > 0) {
                this.rollTimer -= dt;
                /** AIGEN
                 * prompt: a roll leaps fast at the start and slows once he lands and rolls (leapDuration is the landing, leapSpeed, rollSpeed, leapBlend), keeping the distance
                 */
                let moveSpeed = cfg.speed;
                if (cfg.leapDuration) {
                    const into = cfg.moveDuration - this.rollTimer;
                    const blend = Math.max(0.01, cfg.leapBlend ?? 0.2);
                    const k = Math.max(0, Math.min(1, (into - cfg.leapDuration + blend / 2) / blend)); // AIMOD: smoothstep over leapBlend seconds, centred on the landing
                    moveSpeed = cfg.leapSpeed + (cfg.rollSpeed - cfg.leapSpeed) * (k * k * (3 - 2 * k));
                }
                velocity.copy(this.rollDir).multiplyScalar(moveSpeed);
            } else if (this.rollStateTimer > 0) {
                const fadeWindow = Math.max(0.05, (cfg.stateDuration ?? 0.55) - cfg.moveDuration);
                const t = Math.max(0, Math.min(1, this.rollStateTimer / fadeWindow));
                const tailEnd = cfg.tailEnd ?? 0.2;
                velocity.copy(this.rollDir).multiplyScalar(cfg.speed * (tailEnd + ((cfg.tailStart ?? 0.55) - tailEnd) * t));
            }
            if (this.rollStateTimer > 0) {
                this.rollStateTimer -= dt;
                if (this.rollStateTimer <= 0) {
                    // a roll that ends at a standstill (tailEnd 0) leaves no slide behind
                    if ((cfg.tailEnd ?? 0.2) === 0) this.rollTrail.set(0, 0, 0);
                    else this.rollTrail.copy(this.rollDir).multiplyScalar(cfg.speed * 0.25);
                    this.player.invulnerable = false;
                    this._recoveryBlendTimer = cfg.recoveryFade ?? 0.3;
                    this._finishDodgeToLocomotion(moveDir);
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

        if (this.player.canMove() && this.blockStunTimer <= 0 && moveDir.lengthSq() > 0) {
            let speed = this._getMoveSpeed(); // AIMOD: moved into its own method

            const dir = moveDir.clone().normalize();
            const dot = Math.sin(this.facingYaw) * dir.x + Math.cos(this.facingYaw) * dir.z;
            /** AIGEN
             * prompt 1: walking backwards while locked on and then sprinting runs right away, without the pivot
             * prompt 2: turning back while locked on didn't pivot, so it needs a smaller angle there (sprintPivotAngleLocked)
             * His body still faces the enemy then, so the pivot waits until he has turned to where he runs. Turning back in the middle of a sprint still pivots.
             */
            if (sprintStarts) this._turnsWhileSprinting = Boolean(this.cameraController?.lockTarget);
            else if (this.player.state !== STATES.SPRINT || dot > 0.5) this._turnsWhileSprinting = false;
            const pivotAngle = this.cameraController?.lockTarget ? (this.config.movement.sprintPivotAngleLocked ?? 95) : (this.config.movement.sprintPivotAngle ?? 120); // AIGEN
            if (this.player.state === STATES.SPRINT && dot < Math.cos(THREE.MathUtils.degToRad(pivotAngle)) && !this._turnsWhileSprinting && this.sprintPivotTimer <= 0) { // AIMOD: + pivotAngle, _turnsWhileSprinting
                const pivotDur = this.config.movement.sprintPivotDuration ?? 0.4;
                this.sprintPivotTimer = pivotDur;
                if (this.player.model.hasAnimation("SprintPivot")) {
                    this._sprintPivotPlaying = true;
                    this.player.model.playOnce("SprintPivot", 0.06, () => {
                        this._sprintPivotPlaying = false;
                        this.sprintPivotTimer = 0;
                    });
                    if (this.player.model.currentAction) {
                        this.player.model.currentAction.timeScale = 1.0;
                        this.player.model.currentAction.time = 1 / 30; // AIGEN: the clip's first frame, so the 0.4s lock ends on frame 13
                    }
                }
            }
            if (this.sprintPivotTimer > 0) {
                speed = 0;
            }
            this._moveSpeed = speed; // AIGEN: after the block and heal multipliers
            velocity.copy(dir).multiplyScalar(speed);
            this.updateFacing(dt, dir);
        } else if (this.aiming) {
            this.rotateToward(this._getAimYaw(), dt, AIM.turnRate); // AIGEN: standing, also in the middle of a shot
        } else if (this.player.canMove()) {
            const lockTarget = this.cameraController?.lockTarget;
            if (lockTarget && !lockTarget.destroyed && !lockTarget.isDead && this.player.model) {
                const p = this.player.model.getPosition();
                const t = lockTarget.getPosition();
                const lockYaw = Math.atan2(t.x - p.x, t.z - p.z);
                const rel = Math.atan2(Math.sin(lockYaw - this.facingYaw), Math.cos(lockYaw - this.facingYaw));
                const maxHeadTurn = Math.PI * 0.40; // ~72 deg
                if (Math.abs(rel) > maxHeadTurn && this._sinceSprint > (this.config.movement.sprintPivotGrace ?? 0.3)) { // AIMOD: not while the stick flips in a sprint
                    this._idleBodyAligning = true;
                }
                if (this._idleBodyAligning) {
                    this.rotateToward(lockYaw, dt, 8.0, 0, 0);
                    if (Math.abs(rel) < 0.05) {
                        this._idleBodyAligning = false;
                    }
                } else if (Math.abs(this.leanPitch) > 0.001 || Math.abs(this.leanRoll) > 0.001) {
                    this.rotateToward(this.facingYaw, dt, 10.0, 0, 0);
                }
            } else {
                this._idleBodyAligning = false;
                if (Math.abs(this.leanPitch) > 0.001 || Math.abs(this.leanRoll) > 0.001) {
                    this.rotateToward(this.facingYaw, dt, 10.0, 0, 0);
                }
            }
        }

        return velocity;
    }

    /** AIMOD
     * prompt 2: while aiming, he keeps facing the crosshair
     * prompt: face movement direction completely when sprinting; when locked on & walking/jogging, angle and lean body toward walk direction
     */
    updateFacing(dt, moveDir) {
        const model = this.player.model;
        const moveYaw = Math.atan2(moveDir.x, moveDir.z);
        let targetYaw = moveYaw;
        let targetPitch = 0;
        let targetRoll = 0;

        const lockTarget = this.cameraController?.lockTarget;
        if (this.aiming) {
            // AIGEN: like a locked-on enemy, but the body stays upright and turns away less; updateAimPose() turns the chest back
            const aimYaw = this._getAimYaw();
            const relAngle = Math.atan2(Math.sin(moveYaw - aimYaw), Math.cos(moveYaw - aimYaw));
            this._walkingBackwards = Math.abs(relAngle) > Math.PI * 0.6;
            // walking backwards, the legs turn so that they step straight away from where he goes
            const side = this._walkingBackwards ? relAngle - Math.sign(relAngle) * Math.PI : relAngle;
            targetYaw = aimYaw + THREE.MathUtils.clamp(side, -AIM.bodyTurn, AIM.bodyTurn);
        } else if (lockTarget && !lockTarget.destroyed && this.player.state !== STATES.SPRINT) {
            const p = model.getPosition();
            const t = lockTarget.getPosition();
            const lockYaw = Math.atan2(t.x - p.x, t.z - p.z);
            const relAngle = Math.atan2(Math.sin(moveYaw - lockYaw), Math.cos(moveYaw - lockYaw));
            const backThreshold = Math.PI - (Math.PI / 6); // 150° (±30° around straight backwards)

            if (Math.abs(relAngle) >= backThreshold) {
                // Walking backwards: always angle & lean to the character's right
                this._walkingBackwards = true; // AIGEN: the legs step backwards too
                targetYaw = lockYaw - Math.PI * 0.38 * 0.5;
                targetRoll = 0.14;
                targetPitch = Math.cos(relAngle) * 0.10;
            } else {
                const clampedRel = Math.max(-Math.PI * 0.38, Math.min(Math.PI * 0.38, relAngle));
                targetYaw = lockYaw + clampedRel * 0.5;
                targetRoll = -Math.sin(relAngle) * 0.14;
                targetPitch = Math.cos(relAngle) * 0.10;
            }
        }

        this.rotateToward(targetYaw, dt, this.config.movement.turnSpeed ?? 12.0, targetPitch, targetRoll);
    }

    /** AIGEN
     * prompt 1: apply Rapier CharacterController movement with 2-pass horizontal/vertical split (prevents Rapier GJK/EPA flat-floor freeze), gravity, knockback decay, and EXCLUDE_SENSORS (8)
     * prompt 2: push the player off a ledge instead of letting them stand in the air beside it
     * prompt 3: measure the height of a fall in every state; being moved by something else (respawn, fast travel, goTo) is no fall
     * prompt 4: he slips on ground steeper than the map's slipAngle, and the fall goes on while he does; a drowned player stays in the water
     */
    applyPhysics(dt, velocity) {
        const model = this.player.model;
        const cc = this.player.cc;
        if (!(this._physicsPos.distanceTo(model.getPosition()) <= TELEPORTED)) this.resetFall(); // AIGEN: also true on the first call

        const anchored = this.player.state === PLAYER_STATES.CRITICAL || this.player.state === PLAYER_STATES.BONFIRE_REST
            || this.player.state === PLAYER_STATES.FOG_TRAVERSE // AIMOD: no ledge push while traversing
            || this.player.state === PLAYER_STATES.MECHANISM // AIMOD: nor while pulling a lever
            || this.player.state === PLAYER_STATES.GRABBED || this.player.state === STATES.GET_UP; // AIMOD: nor while grabbed or getting up
        if (this.slip) this._setClimbAngle(cc); // AIGEN
        if (this.slip?.active && !anchored && this._slipDown(dt, velocity)) return; // AIGEN
        const push = anchored ? null : getLedgePush(model, cc);

        const totalX = velocity.x + this.knockback.x + (push?.x ?? 0) * 3 + this.slipCarry.x; // AIMOD: + slipCarry
        const totalZ = velocity.z + this.knockback.z + (push?.z ?? 0) * 3 + this.slipCarry.z;
        const decay = Math.exp(-(this.config.movement.knockbackDecay ?? 10.0) * dt);
        this.knockback.multiplyScalar(decay);

        // 1. Horizontal pass with y = 0 avoids Rapier's capsule-on-cuboid GJK/EPA zero-TOI freeze
        const hMove = moveAcrossGround(model, cc, totalX * dt, totalZ * dt); // AIMOD: frees him when a flat floor holds the capsule
        let dy = hMove.y;

        // 2. Vertical pass only when airborne or moving upward (snapToGround handles flat/slope grounding)
        let landed = false; // AIGEN
        const wasFalling = this.airborneTime > 0; // AIGEN
        let fallSpeed = this.verticalVelocity; // AIGEN
        if (hMove.grounded && this.verticalVelocity <= 0) {
            this.verticalVelocity = 0;
            this.airborneTime = 0;
            landed = true; // AIMOD: the landing itself moved to _land()
        } else {
            this.verticalVelocity += this.config.movement.gravity * dt;
            cc.controller.computeColliderMovement(model.collider, {
                x: 0,
                y: this.verticalVelocity * dt,
                z: 0,
            }, 8);
            dy += cc.controller.computedMovement().y;
            if (cc.grounded && this.verticalVelocity < 0) {
                fallSpeed = this.verticalVelocity; // AIGEN
                this.verticalVelocity = 0;
                this.airborneTime = 0;
                landed = true; // AIMOD: the landing itself moved to _land()
            } else if (!cc.grounded) {
                this.airborneTime += dt;
                if (this.airborneTime >= 0.16 && this.player.canMove()) {
                    this.player.setState(STATES.FALL);
                    this.player.setActState(ACT_STATES.IDLE);
                    model.stopAllOverlays(0.08);
                }
            }
        }

        const pos = model.getPosition();
        const y = Math.max(pos.y + dy, this.waterline ?? -Infinity); // AIGEN
        model.setPosition(pos.x + hMove.x, y, pos.z + hMove.z);

        // AIGEN: prompt: touching a slippery ledge does not end a fall
        if (landed) {
            this.slipCarry.set(0, 0, 0);
            if (this.slip && !anchored && this._startsSlipping(dt, velocity, fallSpeed, wasFalling)) landed = false;
        } else if (this.slip) this.slipCarry.multiplyScalar(Math.exp(-0.6 * dt));

        // AIGEN: prompt: measure how far he fell, in every state
        this._physicsPos.copy(model.getPosition());
        const peak = Math.max(this.fallPeakY ?? y, y);
        this.fallPeakY = landed ? y : peak;
        const fallen = peak - y;
        if (landed) this._land(fallen > 1 ? fallen + getGapToFloor(model) : fallen); // he counts as grounded a little above the floor
    }

    /** AIGEN
     * prompt: moving him by script, like the lift does, is no fall
     */
    resetFall() {
        this.fallPeakY = null; // the next applyPhysics() starts at his height by then
        // AIGEN
        this.slip?.reset();
        this.slipCarry.set(0, 0, 0);
        this.waterline = null;
    }

    /** AIGEN
     * prompt: ground steeper than 50 degrees is slippery on the new map
     * Close to a spot where he got wedged he may climb as steeply as on the old map, or he could never leave it.
     */
    _setClimbAngle(cc) {
        const free = this.slip.isFree(this.player.model.getPosition());
        const climb = free ? MAX_SLOPE_CLIMB_ANGLE : MAP.slipAngle;
        if (cc.maxSlopeClimbAngle === climb) return;
        cc.setMaxSlopeClimbAngle(climb);
        cc.setMinSlopeSlideAngle(free ? MIN_SLOPE_SLIDE_ANGLE : MAP.slipAngle);
    }

    /** AIGEN
     * prompt: ground steeper than 50 degrees is slippery on the new map
     */
    _updateSlip(dt, velocity, fallSpeed, wasFalling) {
        const { model } = this.player;
        return this.slip.update(dt, {
            pos: model.getPosition(),
            cast: (x, y, z, length) => castDown(model, x, y, z, length),
            walk: velocity,
            fallSpeed,
            wasFalling,
            gravity: this.config.movement.gravity,
        });
    }

    /** AIGEN
     * prompt: ground steeper than 50 degrees is slippery on the new map
     * @returns {boolean} the ground he just touched doesn't hold him
     */
    _startsSlipping(dt, velocity, fallSpeed, wasFalling) {
        if (!this._updateSlip(dt, velocity, fallSpeed, wasFalling)) return false;
        this.airborneTime = Math.max(this.airborneTime, dt);
        return true;
    }

    /** AIGEN
     * prompt: slip down steep ground, faster and faster, and count it as one fall with what comes before and after
     * @returns {boolean} false if he stands again or left the slope, so the normal physics go on
     */
    _slipDown(dt, velocity) {
        const { model, cc } = this.player;
        const step = this._updateSlip(dt, velocity, 0, true);
        if (!step) return false; // the ground is flat enough again, or gone
        cc.controller.computeColliderMovement(model.collider, step, 8); // 8 = EXCLUDE_SENSORS
        const move = cc.controller.computedMovement();
        const touches = cc.controller.computedGrounded();
        const pos = model.getPosition();
        const y = Math.max(pos.y + move.y, this.waterline ?? -Infinity);
        model.setPosition(pos.x + move.x, y, pos.z + move.z);

        const { downhill, speed, push } = this.slip; // AIMOD: + push
        const peak = Math.max(this.fallPeakY ?? y, y);
        this.fallPeakY = peak;
        this._physicsPos.copy(model.getPosition());
        this.airborneTime += dt;
        this.verticalVelocity = downhill.y * speed;
        this.slipCarry.set(push?.x ?? downhill.x * speed, 0, push?.z ?? downhill.z * speed);
        if (this.slip.moved(dt, model.getPosition(), touches)) {
            this.verticalVelocity = 0;
            this.airborneTime = 0;
            this.slipCarry.set(0, 0, 0);
            this.fallPeakY = y;
            this._land(peak - y);
            return true;
        }
        if (this.airborneTime >= 0.16 && this.player.canMove() && this.player.state !== STATES.FALL) {
            this.player.setState(STATES.FALL);
            this.player.setActState(ACT_STATES.IDLE);
            model.stopAllOverlays(0.08);
        }
        return true;
    }

    /** AIGEN
     * prompt: one landing for every fall: as before under 6 m, a hard landing that locks him from 6 m, and damage from 9 m
     * Called on every tick on the ground, with the height he fell since he last stood on it.
     */
    _land(height) {
        const { player } = this;
        const { model } = player;
        const kind = landingKind(height);
        if (kind === "soft") {
            if (player.state !== STATES.FALL) return;
            player.setState(STATES.LAND);
            this.landTimer = 0.28;
            model.playOnce("Land", 0.08, () => {
                if (player.state === STATES.LAND) player.setState(STATES.IDLE);
            });
            model.currentAction.timeScale = 1; // a hard landing may have slowed it down
            return;
        }
        // Dead, or held by a script or an enemy: nothing may take him over
        if ([STATES.DEAD, STATES.GET_UP, PLAYER_STATES.GRABBED, PLAYER_STATES.CRITICAL, PLAYER_STATES.BONFIRE_REST,
            PLAYER_STATES.FOG_TRAVERSE, PLAYER_STATES.MECHANISM].includes(player.state)) return;

        const share = fallDamageShare(height);
        const hurts = share > 0;
        const pos = model.getPosition();
        const scene = game.Scene?.currentScene;
        player.takeFallDamage(share);
        if (player.state === STATES.DEAD) {
            playHardLanding(true);
            shakeCamera(0.85, { duration: 0.55 });
            groundImpact(scene, pos, { size: 1.35, chips: isOnGrass(pos) ? 0 : 14 });
            return;
        }

        this.beginGrabbed(); // ends whatever he was doing, and every push
        player.invulnerable = false;
        player.setActState(ACT_STATES.IDLE);
        player.setState(PLAYER_STATES.LAND_HARD);
        this.landTimer = HARD_LANDING.lock;
        model.stopAllOverlays(HARD_LANDING.fade);
        const hasClip = model.hasAnimation(HARD_LANDING.clip);
        model.playOnce(hasClip ? HARD_LANDING.clip : "Land", HARD_LANDING.fade, () => this._endHardLanding());
        model.currentAction.timeScale = hasClip ? 1 : 0.4; // without its clip, the normal landing in slow motion

        // AIMOD: sync boot touchdown, knee f3, fist slam f4, rise f18, and recovery step f33 to LandHard
        if (hasClip) {
            playSfx("armorRattle", { volume: hurts ? 0.75 : 0.55 });
            shakeCamera(hurts ? 0.36 : 0.24, { duration: 0.18 });
            groundImpact(scene, pos, { size: hurts ? 0.75 : 0.55 });
            this._hardLanding = { time: 0, hurts, knee: false, fist: false, rise: false, step: false };
        } else {
            playHardLanding(hurts);
            shakeCamera(hurts ? 0.8 : 0.45, { duration: hurts ? 0.55 : 0.4 });
            groundImpact(scene, pos, { size: hurts ? 1.25 : 0.95, chips: isOnGrass(pos) ? 0 : (hurts ? 14 : 8) });
        }
    }

    /** AIGEN
     * prompt: trigger knee crunch, fist slam thud/dust/shake, push-off armor shift, and recovery step on LandHard's exact contact frames
     */
    _updateHardLanding(dt) {
        const hl = this._hardLanding;
        if (!hl) return;
        if (this.player.state !== PLAYER_STATES.LAND_HARD) {
            this._hardLanding = null;
            return;
        }
        hl.time += dt;
        const model = this.player.model;
        const pos = model.getPosition();

        if (!hl.knee && hl.time >= HARD_LANDING.knee) {
            hl.knee = true;
            playHardLandingKnee(pos, hl.hurts);
        }
        if (!hl.fist && hl.time >= HARD_LANDING.fist) {
            hl.fist = true;
            playHardLanding(hl.hurts);
            shakeCamera(hl.hurts ? 0.8 : 0.48, { duration: hl.hurts ? 0.55 : 0.4 });
            const hand = model.getBone?.("RightHand") ?? model.root?.getObjectByName("RightHand");
            if (hand) {
                hand.updateWorldMatrix(true, false);
                _impactPos.setFromMatrixPosition(hand.matrixWorld);
                _impactPos.y = pos.y;
            } else {
                _impactPos.copy(pos);
            }
            groundImpact(game.Scene?.currentScene, _impactPos, {
                size: hl.hurts ? 1.25 : 0.95,
                chips: isOnGrass(_impactPos) ? 0 : (hl.hurts ? 14 : 8),
            });
        }
        if (!hl.rise && hl.time >= HARD_LANDING.rise) {
            hl.rise = true;
            playSfx("armorRattle", { volume: 0.55, pitch: [0.85, 0.95] });
        }
        if (!hl.step && hl.time >= HARD_LANDING.step) {
            hl.step = true;
            playCutsceneStep(pos, { volume: 0.9 });
        }
    }

    // AIGEN
    _endHardLanding() {
        this._hardLanding = null;
        if (this.player.state !== PLAYER_STATES.LAND_HARD) return;
        this.landTimer = 0;
        this.player.setState(STATES.IDLE);
        this._recoveryBlendTimer = 0.25;
    }

    /** AIGEN
     * prompt 1: sync base locomotion clips and upper-body Block_Upper overlay
     * prompt 2: block with the whole body while standing still, and only overlay the guard while moving
     * prompt 3: pick up items with the whole body while standing still, and only the upper body while walking
     */
    syncAnimation(dt) {
        const m = this.player.model;
        if (!m || !m.mixer) return;

        if (this.sprintPivotTimer > 0 || [STATES.FALL, STATES.LAND, PLAYER_STATES.LAND_HARD, STATES.ROLL, STATES.BACKSTEP, STATES.ATTACK, STATES.PARRY, STATES.STAGGER, STATES.STUNNED, STATES.DEAD, "bonfire_rest", PLAYER_STATES.CRITICAL, PLAYER_STATES.FOG_TRAVERSE, PLAYER_STATES.MECHANISM, PLAYER_STATES.GRABBED, STATES.GET_UP, STATES.CLIMB].includes(this.player.state)) { // AIMOD: + FOG_TRAVERSE, MECHANISM, GRABBED, GET_UP, LAND_HARD, CLIMB
            if (this.player.state === STATES.FALL) {
                m.play("Fall", 0.12);
            }
            return;
        }

        // Let SprintPivot play out in full when the player stops moving after the 0.4s movement lock
        if (this._sprintPivotPlaying) {
            if (this.player.state === STATES.IDLE && this.player.actState === ACT_STATES.IDLE && m.currentAnimation === "SprintPivot") {
                return;
            }
            this._sprintPivotPlaying = false;
        }

        const previousRate = getCurrentRate(m); // AIGEN: before a new clip starts
        const stride = getStride(m); // AIGEN
        const pickingUp = this.player.actState === ACT_STATES.PICKING_UP;
        if (pickingUp && this.player.state === STATES.IDLE && m.currentAnimation === "PickUp") return;

        const weapon = this.combat?.getRightWeapon?.() ?? this.player.inventory?.getEquipped?.("rightHand");
        const weaponIdleClip = weapon?.getIdleClip?.(this.player.isTwoHanding) ?? null;
        const blocking = this.player.actState === ACT_STATES.BLOCK;
        const shieldBlocking = blocking && !this.player.isTwoHanding;
        const healing = this.player.actState === ACT_STATES.HEALING;
        const consuming = this.player.actState === ACT_STATES.CONSUMING; // AIGEN
        const reloading = this.player.actState === ACT_STATES.RELOADING; // AIGEN
        // AIGEN: prompt: he holds the crossbow up while aiming; with both hands on it the chest is turned too
        // only with free hands: aiming ends a tick after he starts to drink, and the pose would cut off the drink's own clip
        const aimClip = !this.aiming || this.player.actState !== ACT_STATES.IDLE ? null
            : this.player.isTwoHanding ? "CrossbowAim_2H_Upper"
                : this.combat.getActiveCrossbow()?.hand === "leftHand" ? "CrossbowAim_L_Arms" : "CrossbowAim_Arms";
        const armsOnly = consuming || reloading || (Boolean(aimClip) && !this.player.isTwoHanding); // AIGEN: these leave the body and head to the legs' clip // AIMOD: + aiming
        const handsBusy = healing || pickingUp || consuming || reloading || Boolean(aimClip); // the action has its own upper-body overlay // AIMOD: + consuming, reloading, aiming
        /** AIMOD
         * prompt 1: the weapon decides which arms hold its pose on walk, jog and sprint (straight sword swings when jogging, greatsword holds)
         * prompt 2: a right-arm carry must replace the run's right arm, not average with it; also hold it while guarding with a shield
         * prompt 3: free arms on walk, jog and sprint except with the greatsword or two hands on the weapon; the head and torso follow the movement clip
         * prompt 4: picking up and healing hold everything from the torso up
         * "bothArms" plays on the "upper" overlay over clips without arms (_NoArms). "rightArm" plays on its own "rightArm" overlay over
         * clips without the right arm (_NoRightArm, or _NoArms when a moving shield guard also holds the left arm).
         */
        const moveKey = { [STATES.WALK]: "walk", [STATES.JOG]: "jog", [STATES.SPRINT]: "sprint" }[this.player.state];
        const carryKey = healing ? "heal" : (shieldBlocking ? "block" : (blocking ? null : moveKey));
        const carry = !pickingUp && !armsOnly && carryKey ? weapon?.getCarryOverlay?.(this.player.isTwoHanding, carryKey) : null; // AIMOD: healing may keep a right-arm carry
        const carryClip = carry && m.hasAnimation(carry.clip) ? carry.clip : null;
        const weaponCarryOverlay = carryClip && carry.mask === "bothArms" && !blocking ? carryClip : null;
        const rightArmCarry = carryClip && carry.mask === "rightArm" ? carryClip : null;
        const useCut = (blocking && this.player.isTwoHanding) || handsBusy || Boolean(weaponCarryOverlay);
        const cut = handsBusy && !armsOnly ? "_Lower" : "_NoArms"; // AIMOD: what the base clip leaves to the overlay; consuming only takes the arms
        // AIGEN: prompt: a crossbow in the left hand holds the left arm, standing and moving, on a layer of its own
        const crossbow = this.combat?.getActiveCrossbow?.();
        const leftCarry = crossbow?.hand === "leftHand" && !handsBusy ? crossbow.item.getLeftCarryOverlay(moveKey ?? "idle") : null;
        const leftArmCarry = leftCarry && m.hasAnimation(leftCarry.clip) ? leftCarry.clip : null;
        // USER
        const useNoLeftArm = Boolean(leftArmCarry) || (shieldBlocking && !handsBusy && m.hasAnimation("Idle_NoLeftArm")); // AIMOD: + leftArmCarry
        // AIGEN: swap a base clip for its armless version while the right-arm carry is on
        const withoutRightArm = (clip) => {
            if (!rightArmCarry) return clip;
            const base = clip.replace(/_NoLeftArm$/, "");
            const armless = clip.endsWith("_NoLeftArm") ? `${base}_NoArms` : `${base}_NoRightArm`;
            return m.hasAnimation(armless) ? armless : clip;
        };
        // AIMOD: the greatsword clips share the straight sword's recovery fade
        const fromAttack = /^(Sword|Greatsword)(Seq[12]|Heavy)(_2H)?$/.test(m.currentAnimation ?? "")
            || /^CrossbowShoot/.test(m.currentAnimation ?? "") // AIGEN
            || m.currentAnimation === "HeavyAttack"
            || m.currentAnimation === "ShieldBash";
        const fromRecovery = this._recoveryBlendTimer > 0 || m.currentAnimation === "Roll" || m.currentAnimation === "Roll_Heavy" || m.currentAnimation === "Backstep" || m.currentAnimation === "SprintPivot" || fromAttack;
        const recoveryFade = m.currentAnimation === "Backstep"
            ? (this.config.backstep?.recoveryFade ?? 0.18)
            : (this.rollCfg?.recoveryFade ?? this.config.roll?.recoveryFade ?? 0.3); // AIMOD: the heavy roll's own fade
        // AIMOD: Sprint takes over as the left foot lands in both clips, and a long fade pushes that foot through the floor
        const moveFade = m.currentAnimation === "SprintPivot"
            ? (this.config.movement.sprintPivotFade ?? 0.08)
            : (fromAttack ? 0.28 : (fromRecovery ? recoveryFade : 0.12));
        const idleFade = fromAttack ? 0.28 : (fromRecovery ? recoveryFade : 0.15);

        // AIGEN: a blocker standing still takes the guard stance with the whole body
        // AIMOD: a weapon can bring its own two-handed guard clip; the shared WeaponBlock covers weapons without one
        const weaponGuard = weapon?.getBlockClip?.() ?? "WeaponBlock";
        const guardClip = this.player.isTwoHanding ? (m.hasAnimation(weaponGuard) ? weaponGuard : "WeaponBlock") : "ShieldBlock";
        const fullBlockClip = blocking && this.player.state === STATES.IDLE && m.hasAnimation(guardClip) ? guardClip : null;
        const baseIdleClip = weaponIdleClip && m.hasAnimation(weaponIdleClip) ? weaponIdleClip : "Idle";
        const oneArmIdle = leftArmCarry && m.hasAnimation(`${baseIdleClip}_NoLeftArm`) ? `${baseIdleClip}_NoLeftArm` : "Idle_NoLeftArm"; // AIGEN: keeps the sword's stance

        if (this.player.state === STATES.SPRINT) {
            const clip = useNoLeftArm && m.hasAnimation("Sprint_NoLeftArm") ? "Sprint_NoLeftArm" : "Sprint"; // AIGEN: prompt: raise the shield fully while sprinting
            m.play(useCut && m.hasAnimation(`Sprint${cut}`) ? `Sprint${cut}` : withoutRightArm(clip), moveFade); // AIMOD: no arms under a 2H carry, no right arm under a 1H one
        } else if (this.player.state === STATES.JOG) {
            const clip = useCut && m.hasAnimation(`Jog${cut}`)
                ? `Jog${cut}`
                : (useNoLeftArm && m.hasAnimation("Jog_NoLeftArm")
                    ? "Jog_NoLeftArm"
                    : (m.hasAnimation("Jog") ? "Jog" : "Walk"));
            m.play(useCut ? clip : withoutRightArm(clip), moveFade); // AIMOD: right-arm carry
        } else if (this.player.state === STATES.WALK) {
            const clip = useCut
                ? `Walk${cut}`
                : (useNoLeftArm && m.hasAnimation("Walk_NoLeftArm")
                    ? "Walk_NoLeftArm"
                    : (m.hasAnimation("Walk") ? "Walk" : "Jog"));
            m.play(useCut ? clip : withoutRightArm(clip), moveFade); // AIMOD: right-arm carry
        } else {
            const clip = fullBlockClip ?? (useCut ? `Idle${cut}` : (useNoLeftArm ? oneArmIdle : baseIdleClip));
            m.play(useCut ? clip : withoutRightArm(clip), idleFade); // AIMOD: a standing shield guard keeps the sword pose
        }

        keepStride(m, stride); // AIGEN: prompt: guarding and switching grip must not restart the walk

        // AIMOD: crossfade upper-body overlays cleanly between moving block and 1H/2H walk/jog carry
        const blockClip = this.player.isTwoHanding
            ? (m.hasAnimation(`${guardClip}_Arms`) ? `${guardClip}_Arms` : "WeaponBlock_Arms")
            : (this.player.state === STATES.SPRINT && m.hasAnimation("Block_Sprint") ? "Block_Sprint" : "Block_Upper"); // AIMOD: held higher in a sprint
        const desiredOverlay = (blocking && !fullBlockClip && m.hasAnimation(blockClip))
            ? blockClip
            : weaponCarryOverlay;
        const fade = this.player.state === STATES.IDLE ? idleFade : moveFade;
        if (pickingUp && this.pickUp) {
            if (m.overlays.get("upper")?.name !== "PickUp_Upper") {
                m.playOverlay("upper", "PickUp_Upper", { fadeTime: 0.12, loop: false });
                m.overlays.get("upper").action.time = this.pickUp.time; // carry on from where the crouch was
            }
        } else if (aimClip) { // AIGEN
            if (m.overlays.get("upper")?.name !== aimClip) m.playOverlay("upper", aimClip, { fadeTime: fromAttack ? 0.2 : 0.15, loop: true });
        } else if (!handsBusy) {
            if (desiredOverlay) {
                if (m.overlays.get("upper")?.name !== desiredOverlay) {
                    m.playOverlay("upper", desiredOverlay, { fadeTime: fade, loop: true });
                }
            } else if (m.hasOverlay("upper")) {
                m.stopOverlay("upper", fade);
            }
        }

        // AIGEN: the right-arm carry has its own layer, so it can run beside a shield guard on "upper"
        if (rightArmCarry) {
            if (m.overlays.get("rightArm")?.name !== rightArmCarry) {
                m.playOverlay("rightArm", rightArmCarry, { fadeTime: fade, loop: true });
            }
        } else if (m.hasOverlay("rightArm")) {
            m.stopOverlay("rightArm", fade);
        }
        // AIGEN: the same for a crossbow in the left hand
        if (leftArmCarry) {
            if (m.overlays.get("leftArm")?.name !== leftArmCarry) m.playOverlay("leftArm", leftArmCarry, { fadeTime: fade, loop: true });
        } else if (m.hasOverlay("leftArm")) {
            m.stopOverlay("leftArm", fade);
        }

        /** AIGEN
         * prompt: play Orin's walk, jog and sprint at the speed he really moves, and backwards when he backs away from a locked-on enemy
         */
        applyLocomotionRate(m, previousRate, {
            height: this.config.model?.height ?? 1.8,
            speed: this._moveSpeed,
            backwards: this._walkingBackwards,
            dt,
        });
    }

    /** AIGEN
     * prompt: the crossbow follows the crosshair up, down and to the side, and both hands stay on it
     * Turns the bones after the animation has run. The waist takes back the turn of the legs; the torso bends a little up or
     * down, and the arms that hold the crossbow and the head do the rest. Both arms turn around the middle between the
     * shoulders, so their hands keep their distance. While he charges, the arms go on with the charge undisturbed.
     */
    updateAimPose(dt) {
        const { model } = this.player;
        const pose = this._aimPose;
        if (!model?.root || !this.cameraController) return;
        this.undoAimPose();

        let yaw = 0;
        if (this.aiming) {
            _aimForward.set(0, 0, 1).applyQuaternion(model.root.quaternion);
            const turn = this._getAimYaw() - Math.atan2(_aimForward.x, _aimForward.z);
            yaw = THREE.MathUtils.clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.8, 0.8);
        }
        const pitch = this.aiming && !this.reload ? this.cameraController.pitch : 0;
        const k = 1 - Math.exp(-AIM.poseRate * dt);
        pose.yaw += (yaw - pose.yaw) * k;
        pose.pitch += (pitch - pose.pitch) * k;
        if (Math.abs(pose.yaw) < 0.001 && Math.abs(pose.pitch) < 0.001) return;

        const torso = model.getBone("UpperTorso");
        const left = model.getBone("LeftUpperArm");
        const right = model.getBone("RightUpperArm");
        const head = model.getBone("Head");
        if (!torso || !left || !right || !head) return;
        model.root.updateMatrixWorld(true);

        const aimYaw = this._getAimYaw();
        _aimSide.set(Math.cos(aimYaw), 0, -Math.sin(aimYaw)); // a positive turn around it looks down, as a positive pitch does
        const bend = THREE.MathUtils.clamp(pose.pitch, -AIM.torsoPitch, AIM.torsoPitch);
        _aimTurn.setFromAxisAngle(_aimSide, bend).multiply(_aimQuat.setFromAxisAngle(this._upAxis, pose.yaw));
        this._turnBone(torso, _aimTurn);
        torso.updateMatrixWorld(true);

        const both = Boolean(this.player.isTwoHanding);
        const arms = both ? [left, right] : [this.combat.getActiveCrossbow()?.hand === "leftHand" ? left : right];
        _aimPivot.copy(left.getWorldPosition(_aimForward)).add(right.getWorldPosition(_aimPos)).multiplyScalar(0.5);
        _aimTurn.setFromAxisAngle(_aimSide, pose.pitch - bend);
        for (const arm of arms) this._turnBone(arm, _aimTurn, both ? _aimPivot : null);
        this._turnBone(head, _aimTurn);
    }

    // AIGEN: turns a bone in world space, around itself or around a point, and remembers how it was
    _turnBone(bone, turn, pivot = null) {
        const base = { quaternion: bone.quaternion.clone(), position: bone.position.clone() };
        bone.parent.getWorldQuaternion(_aimQuat);
        const inverse = _aimQuat.clone().invert();
        if (pivot) {
            const at = bone.getWorldPosition(_aimPos).sub(pivot).applyQuaternion(turn).add(pivot);
            bone.position.copy(bone.parent.worldToLocal(at));
        }
        bone.quaternion.premultiply(_aimQuat).premultiply(turn).premultiply(inverse);
        base.turned = bone.quaternion.clone();
        base.moved = bone.position.clone();
        this._aimPose.bones.set(bone, base);
    }

    // AIGEN: several pictures can be drawn per animation tick, so a bone that the animation hasn't set again since gets its own turn back first
    undoAimPose() {
        const { bones } = this._aimPose;
        for (const [bone, { quaternion, position, turned, moved }] of bones) {
            if (bone.quaternion.equals(turned)) bone.quaternion.copy(quaternion);
            if (bone.position.equals(moved)) bone.position.copy(position);
        }
        bones.clear();
    }

    /** AIGEN: smoothly turn Orin's Head bone toward the locked-on enemy (called post-mixer in renderCallbacks) */
    updateHeadLookAt(dt) {
        const model = this.player.model;
        if (!model?.root) return;

        if (!this._headBone) {
            this._headBone = model.root.getObjectByName("Head") ?? null;
            if (!this._headBone) {
                model.root.traverse((obj) => {
                    if (!this._headBone && obj.isBone && obj.name.toLowerCase().includes("head")) {
                        this._headBone = obj;
                    }
                });
            }
        }
        if (!this._headBone) return;

        // Prevent compounding rotation across multiple render frames per 60Hz animation tick
        if (this._hasHeadQuatHistory && this._headBone.quaternion.equals(this._lastOutputHeadQuat)) {
            this._headBone.quaternion.copy(this._lastBaseHeadQuat);
        } else {
            this._lastBaseHeadQuat.copy(this._headBone.quaternion);
        }

        let desiredYaw = 0;
        const lockTarget = this.cameraController?.lockTarget;
        const canLookAt = this.player.state === STATES.IDLE || this.player.state === STATES.WALK || this.player.state === STATES.JOG;
        if (lockTarget && !lockTarget.destroyed && !lockTarget.isDead && canLookAt) {
            const p = model.getPosition();
            const t = lockTarget.getPosition();
            const lockYaw = Math.atan2(t.x - p.x, t.z - p.z);
            const rel = Math.atan2(Math.sin(lockYaw - this.facingYaw), Math.cos(lockYaw - this.facingYaw));
            const maxHeadTurn = Math.PI * 0.42; // ~75 degrees
            desiredYaw = Math.max(-maxHeadTurn, Math.min(maxHeadTurn, rel));
        }

        const alpha = 1 - Math.exp(-12 * dt);
        this.headYawOffset += (desiredYaw - this.headYawOffset) * alpha;

        if (Math.abs(this.headYawOffset) > 0.001) {
            this._headQuat.setFromAxisAngle(this._upAxis, this.headYawOffset);
            this._headBone.quaternion.premultiply(this._headQuat);
        }

        this._lastOutputHeadQuat.copy(this._headBone.quaternion);
        this._hasHeadQuatHistory = true;
    }

    /** AIMOD
     * prompt: the speed of the current walk, jog or sprint, shared by move() and the tick a roll ends, so the legs start at the right speed
     */
    _getMoveSpeed() {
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
        } else if ([ACT_STATES.HEALING, ACT_STATES.CONSUMING, ACT_STATES.RELOADING].includes(this.player.actState)) { // AIMOD: + CONSUMING, RELOADING
            speed *= this.config.movement.healSpeedMultiplier ?? 0.45;
        } else if (this.aiming) {
            speed *= AIM.speed; // AIGEN
        }
        return speed;
    }

    /** AIGEN: exit ROLL/BACKSTEP straight into the active locomotion state so Roll -> Jog crossfades directly without a 1-frame Idle snap */
    _finishDodgeToLocomotion(moveDir) {
        const mag = moveDir.length();
        if (mag <= 0) {
            this.player.setState(STATES.IDLE);
            return;
        }
        const input = game.Input;
        const wantsWalk = (input.getInputMode() === "kbm")
            ? input.isActionDown("walk", "any")
            : mag < (this.config.movement.walkStickThreshold ?? 0.5);
        this.player.setState(wantsWalk ? STATES.WALK : STATES.JOG);
        this._moveSpeed = this._getMoveSpeed(); // AIGEN
    }

    /** AIMOD
     * prompt: support both KBM action bindings and Controller leftStick analog magnitude (allow reading during ATTACK, PARRY, ROLL, and BACKSTEP for seamless exit transitions)
     */
    getMoveDirection() {
        const input = game.Input;
        const moveDir = Vector3(0, 0, 0);

        const canReadInput = this.player.canMove()
            || this.player.state === STATES.ATTACK
            || this.player.state === STATES.PARRY
            || this.player.state === STATES.ROLL
            || this.player.state === STATES.BACKSTEP
            || (this.player.state === PLAYER_STATES.LAND_HARD && this.landTimer <= 0); // AIMOD: walking breaks off the end of a hard landing
        if (!canReadInput || !this.cameraController) {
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
