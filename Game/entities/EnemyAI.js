/** AIGEN
 * Stamina-gated Souls-like Enemy AI controller:
 * - States: idle | chase | strafe | attack | recover | stagger | stunned | dead
 * - Timer-based full stamina reset during STRAFE (no per-tick regen)
 * - Swept RightHand blade hitbox querying HurtboxRegistry against the player
 * - 2-pass Rapier CharacterController movement + gravity + knockback
 */
import * as THREE from "three";
import { HurtboxRegistry } from "../combat/HurtboxRig.js";
import { game } from "../scripts/Game.js";
import { STATES } from "./Character.js";
import EnemyNavigator from "./EnemyNavigator.js"; // AIGEN: navmesh path following

export const AI_STATES = Object.freeze({
    IDLE: "idle",
    CHASE: "chase",
    STRAFE: "strafe",
    CIRCLE_WAIT: "circle_wait",
    RETURN_HOME: "return_home", // AIGEN: walking back to spawnPos after the player left leash range
    ATTACK: "attack",
    RECOVER: "recover",
    STAGGER: "stagger",
    STUNNED: "stunned",
    CRITICAL_VICTIM: "critical_victim",
    DEAD: "dead",
});

export default class EnemyAI {
    constructor(enemy, config) {
        this.enemy = enemy;
        this.config = config;
        this.aiCfg = config.ai ?? {};
        this.behavior = config.behavior ?? {};
        this.anims = config.animations ?? { idle: "Idle", walk: "Walk", jog: "Jog" };
        this.attacks = config.attacks ?? [];
        this.attackMap = new Map(this.attacks.map((m) => [m.id, m]));
        this.minMoveCost = this.attacks.reduce((min, m) => Math.min(min, m.staminaCost ?? 20), Infinity);
        this.maxAttackRange = this.attacks.reduce(
            (max, m) => Math.max(max, m.isOpener ? (m.maxRange ?? this.aiCfg.attackRange ?? 2.6) : 0),
            this.aiCfg.attackRange ?? 2.6
        );

        this.aiState = AI_STATES.IDLE;
        this.coordinator = null;
        this.facingYaw = 0;
        this.leanPitch = 0;
        this.leanRoll = 0;
        this.headYawOffset = 0;
        this._headBone = null;
        this._headQuat = new THREE.Quaternion();
        this._lastBaseHeadQuat = new THREE.Quaternion();
        this._lastOutputHeadQuat = new THREE.Quaternion();
        this._hasHeadQuatHistory = false;
        this.verticalVelocity = 0;
        this.knockback = new THREE.Vector3();

        this.stateTimer = 0;
        this.attackCooldownTimer = 0;
        this.staminaResetTimer = 0;
        /** AIMOD
         * prompt: enemies walk home around walls with smoothed velocity and never visibly teleport
         */
        this.navigator = new EnemyNavigator();
        this.moveVel = { x: 0, z: 0 }; // smoothed walking velocity
        this._frustum = new THREE.Frustum();
        this._viewMatrix = new THREE.Matrix4();
        this._viewSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
        this.strafeDir = Math.random() < 0.5 ? 1 : -1;
        this.strafeSwitchTimer = this._nextStrafeInterval();
        this.strafeSpeedScale = 1.0;
        this.strafeIdealDist = 3.1;

        // Attack execution state
        this.currentMoveIndex = 0;
        this.currentMove = null;
        this.attackTimer = 0;
        this.attackTrail = { x: 0, z: 0 };
        this.hitTargets = new Set();
        this._hasPrevBlade = false;
        this._prevBase = new THREE.Vector3();
        this._prevTip = new THREE.Vector3();
        this._currBase = new THREE.Vector3();
        this._currTip = new THREE.Vector3();
        this._swingDir = new THREE.Vector3();

        // Debug blade wireframe
        this._debugBladeMesh = null;
        this._tmpMid = new THREE.Vector3();
        this._tmpDir = new THREE.Vector3();
        this._tmpQuat = new THREE.Quaternion();
        this._yAxis = new THREE.Vector3(0, 1, 0);
    }

    _playAnim(clipName, fadeIn = 0.16) {
        const model = this.enemy.model;
        if (!model || !clipName) return;
        if (model.hasAnimation(clipName)) {
            model.play(clipName, fadeIn);
        }
    }

    _playIdle(fadeIn = 0.18) {
        this._playAnim(this.anims.idle ?? "Idle", fadeIn);
    }

    _playWalk(fadeIn = 0.16) {
        const model = this.enemy.model;
        const walkClip = this.anims.walk ?? "Walk";
        const jogClip = this.anims.jog ?? "Jog";
        if (model?.hasAnimation(walkClip)) model.play(walkClip, fadeIn);
        else if (model?.hasAnimation(jogClip)) model.play(jogClip, fadeIn);
        else this._playIdle(fadeIn);
    }

    _playJog(fadeIn = 0.15) {
        const model = this.enemy.model;
        const jogClip = this.anims.jog ?? "Jog";
        const walkClip = this.anims.walk ?? "Walk";
        if (model?.hasAnimation(jogClip)) model.play(jogClip, fadeIn);
        else if (model?.hasAnimation(walkClip)) model.play(walkClip, fadeIn);
        else this._playIdle(fadeIn);
    }

    isCurrentMoveParryable() {
        if (this.behavior.canBeParried === false) return false;
        if (this.currentMove && this.currentMove.parryable === false) return false;
        return true;
    }

    _hasAttackToken() {
        return !this.coordinator || this.coordinator.hasAttackToken(this.enemy);
    }

    reset() {
        this.coordinator?.releaseToken(this.enemy, 0);
        this.aiState = AI_STATES.IDLE;
        this.facingYaw = 0;
        this.leanPitch = 0;
        this.leanRoll = 0;
        this.headYawOffset = 0;
        this.stateTimer = 0;
        this.attackCooldownTimer = 0;
        this.staminaResetTimer = 0;
        this.navigator.reset(); // AIGEN: clear path and walking velocity
        this.moveVel.x = 0;
        this.moveVel.z = 0;
        this.currentMoveIndex = 0;
        this.currentMove = null;
        this.attackTimer = 0;
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;
        this.knockback.set(0, 0, 0);
        this.verticalVelocity = 0;
        this.hitTargets.clear();
        this._hasPrevBlade = false;
        this._setDebugBladeVisible(false);
        this.enemy.model?.setRotation(0, 0, 0);
        this._playIdle(0.1);
    }

    /** AIGEN
     * prompt: play one-shot Stagger, GuardBreak (clamped on longer stuns), and CriticalVictim/BackstabVictim clips
     */
    triggerStagger(duration = 0.45) {
        if (this.enemy.state === STATES.DEAD || this.aiState === AI_STATES.STUNNED) return;
        this._cancelAttack();
        this.coordinator?.releaseToken(this.enemy, 1.0);
        this.aiState = AI_STATES.STAGGER;
        this.stateTimer = duration;
        this.enemy.setState(STATES.STAGGER);
        const clip = this.anims.stagger;
        if (clip && this.enemy.model?.hasAnimation(clip)) {
            this.enemy.model.playOnce(clip, 0.08);
        } else {
            this._playIdle(0.12);
        }
    }

    triggerStunned(duration = 2.3) {
        if (this.enemy.state === STATES.DEAD || this.aiState === AI_STATES.CRITICAL_VICTIM) return;
        this._cancelAttack();
        this.coordinator?.releaseToken(this.enemy, 1.8);
        this.aiState = AI_STATES.STUNNED;
        this.stateTimer = duration;
        this.enemy.setState(STATES.STUNNED);
        this.enemy.hurtAnimator?.triggerHit({
            region: "upperTorso",
            hitDirection: new THREE.Vector3(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw)),
            severity: 2.0,
        });
        const clip = this.anims.stunned;
        if (clip && this.enemy.model?.hasAnimation(clip)) {
            this.enemy.model.playOnce(clip, 0.1);
        } else {
            this._playIdle(0.18);
        }
    }

    beginCriticalVictim(type = "riposte", duration = 1.35, alignYaw = null) {
        if (this.enemy.state === STATES.DEAD) return;
        this._cancelAttack();
        this.coordinator?.releaseToken(this.enemy, 2.0);
        this.knockback.set(0, 0, 0);
        this.aiState = AI_STATES.CRITICAL_VICTIM;
        this.stateTimer = duration;
        this.enemy.setState(STATES.STUNNED);
        if (typeof alignYaw === "number") {
            this.facingYaw = alignYaw;
            this.leanPitch = 0;
            this.leanRoll = 0;
            this.enemy.model?.setRotation(0, alignYaw, 0);
        }
        const clip = type === "backstab"
            ? (this.anims.backstabVictim ?? "BackstabVictim")
            : (this.anims.criticalVictim ?? "CriticalVictim");
        if (clip && this.enemy.model?.hasAnimation(clip)) {
            this.enemy.model.playOnce(clip, 0.08);
        } else {
            this._playIdle(0.12);
        }
    }

    _cancelAttack() {
        this.currentMove = null;
        this.attackTimer = 0;
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;
        this.hitTargets.clear();
        this._hasPrevBlade = false;
        this._setDebugBladeVisible(false);
    }

    _needsStaminaRecovery() {
        return this.enemy.staminaExhausted || this.enemy.stamina < this.minMoveCost;
    }

    _nextStrafeInterval() {
        const base = this.aiCfg.strafeSwitchInterval ?? 2.2;
        return base * (0.55 + Math.random() * 1.1);
    }

    _pickStrafeVariation() {
        const roll = Math.random();
        if (roll < 0.65) {
            this.strafeDir = this.strafeDir === 0 ? (Math.random() < 0.5 ? 1 : -1) : -this.strafeDir;
        } else if (roll < 0.82) {
            this.strafeDir = 0; // brief cautious pause / spacing adjust
        }
        this.strafeSpeedScale = 0.78 + Math.random() * 0.37;
        this.strafeIdealDist = 2.6 + Math.random() * 1.2;
        this.strafeSwitchTimer = this._nextStrafeInterval();
    }

    _enterStrafe() {
        this.aiState = AI_STATES.STRAFE;
        this.enemy.setState(STATES.WALK);
        this._pickStrafeVariation();
        if (this._needsStaminaRecovery() && this.staminaResetTimer <= 0) {
            this.staminaResetTimer = this.aiCfg.staminaResetDelay ?? 2.5;
        }
    }

    _weightedPick(candidates) {
        if (!candidates || candidates.length === 0) return null;
        if (candidates.length === 1) return candidates[0];
        let total = 0;
        for (const c of candidates) total += Math.max(0.01, c.weight ?? 1.0);
        let r = Math.random() * total;
        for (const c of candidates) {
            r -= Math.max(0.01, c.weight ?? 1.0);
            if (r <= 0) return c;
        }
        return candidates[candidates.length - 1];
    }

    _pickOpenerMove(dist) {
        if (this.attacks.length === 0) return null;
        const openers = this.attacks.filter((m) =>
            m.isOpener &&
            dist >= (m.minRange ?? 0) &&
            dist <= (m.maxRange ?? this.aiCfg.attackRange ?? 2.6) &&
            this.enemy.stamina >= (m.staminaCost ?? 20)
        );
        if (openers.length > 0) return this._weightedPick(openers);
        return null;
    }

    _pickFollowupMove(currentMove, dist) {
        if (!currentMove || !Array.isArray(currentMove.nextMoves) || currentMove.nextMoves.length === 0) {
            return null;
        }
        const chance = currentMove.comboChance ?? this.behavior.comboChance ?? 0.72;
        if (Math.random() > chance) return null;

        const candidates = [];
        for (const nextId of currentMove.nextMoves) {
            const nextMove = this.attackMap.get(nextId);
            if (!nextMove) continue;
            const maxR = (nextMove.maxRange ?? this.aiCfg.attackRange ?? 2.6) + 0.5;
            if (dist >= (nextMove.minRange ?? 0) && dist <= maxR && this.enemy.stamina >= (nextMove.staminaCost ?? 20)) {
                candidates.push(nextMove);
            }
        }
        return this._weightedPick(candidates);
    }

    _startAttackMove(move) {
        if (!move || this.enemy.stamina < (move.staminaCost ?? 20)) return false;

        this.enemy.consumeStamina(move.staminaCost ?? 20, 0);
        this.aiState = AI_STATES.ATTACK;
        this.enemy.setState(STATES.ATTACK);
        this.currentMoveIndex = this.attacks.indexOf(move);
        this.currentMove = move;
        this.attackTimer = 0;
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;
        this.hitTargets.clear();
        this._hasPrevBlade = false;
        this._comboChecked = false;

        if (this.enemy.model?.hasAnimation(move.clip)) {
            this.enemy.model.playOnce(move.clip, move.fadeIn ?? 0.14);
        }
        return true;
    }

    _startAttack(distOrIndex = 0) {
        if (this.attacks.length === 0) return false;
        const move = typeof distOrIndex === "object"
            ? distOrIndex
            : this._pickOpenerMove(distOrIndex);
        return this._startAttackMove(move);
    }

    _hasLineOfSight(enemyPos, playerPos, playerModel) {
        if (!game?.Physics) return true;
        const origin = enemyPos.clone().add(new THREE.Vector3(0, 1.4, 0));
        const target = playerPos.clone().add(new THREE.Vector3(0, 1.3, 0));
        const dir = target.sub(origin);
        const dist = dir.length();
        if (dist <= 0.2) return true;
        dir.divideScalar(dist);
        const hit = game.Physics.raycast(origin, dir, dist, this.enemy.model, ["enemy"]);
        return !hit || hit.object === playerModel || hit.distance >= dist - 0.5;
    }

    /** AIGEN
     * prompt: share the IDLE aggro check so a returning enemy can re-engage with the same rules
     * Returns true if the enemy aggroed (state set to CIRCLE_WAIT, STRAFE or CHASE).
     */
    _tryAggro(dist, enemyPos, playerPos, playerModel) {
        if (dist > this.aiCfg.aggroRange || !this._hasLineOfSight(enemyPos, playerPos, playerModel)) {
            return false;
        }
        if (!this._hasAttackToken()) {
            this.aiState = AI_STATES.CIRCLE_WAIT;
        } else if (this._needsStaminaRecovery()) {
            this._enterStrafe();
        } else {
            this.aiState = AI_STATES.CHASE;
        }
        return true;
    }

    /** AIGEN
     * prompt 1: after leashing, jog in a straight line back to spawnPos and heal; teleport home only when the player can't see it
     * prompt 2: walk home along the navmesh path; only reset to spawn when truly stuck, far away and out of view
     */
    _updateReturnHome(dt, vel, dist, enemyPos, playerPos, player) {
        if (this._tryAggro(dist, enemyPos, playerPos, player.model)) {
            this._applyPhysics(dt, vel);
            return;
        }

        const home = this.enemy.spawnPos;
        if (Math.hypot(home.x - enemyPos.x, home.z - enemyPos.z) <= 0.6 && Math.abs(home.y - enemyPos.y) < 2.5) {
            this._arriveHome();
            this._applyPhysics(dt, vel);
            return;
        }

        if (this.navigator.stuckTime > 8 && dist > 35 && !this._isInView(enemyPos, player) && !this._isInView(home, player)) {
            this.enemy.resetToSpawn();
            return;
        }

        this._walkTo(dt, vel, enemyPos, home, this.aiCfg.returnSpeed);
        this._applyPhysics(dt, vel);
    }

    /** AIGEN
     * prompt: check whether a position is inside the player camera's view, so a stuck enemy is never reset on screen
     */
    _isInView(position, player) {
        const camera = player.controls?.cameraController?.camera?.root;
        if (!camera?.isCamera) return true;
        this._viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        this._frustum.setFromProjectionMatrix(this._viewMatrix);
        this._viewSphere.center.set(position.x, position.y + 1.1, position.z);
        return this._frustum.intersectsSphere(this._viewSphere);
    }

    /** AIMOD
     * prompt: jog toward a target around walls using the navmesh, with smoothed velocity
     */
    _walkTo(dt, vel, enemyPos, target, speed, faceYaw = null) {
        const nav = game?.Scene?.currentScene?.nav ?? null;
        const dir = this.navigator.steer(dt, enemyPos, target, speed, nav?.navigation ?? null, nav?.zoneFor(enemyPos) ?? null);
        const k = 1 - Math.exp(-10 * dt);
        this.moveVel.x += (dir.x * speed - this.moveVel.x) * k;
        this.moveVel.z += (dir.z * speed - this.moveVel.z) * k;
        vel.x = this.moveVel.x;
        vel.z = this.moveVel.z;
        this._rotateToward(faceYaw ?? Math.atan2(dir.x, dir.z), dt, null, 0, 0);
        this.enemy.setState(STATES.JOG);
        this._playJog(0.18);
    }

    /** AIGEN
     * prompt: refill vitals when a returning enemy reaches its spawn point and go back to IDLE
     */
    _arriveHome() {
        const enemy = this.enemy;
        enemy.health = enemy.stats.maxHealth;
        enemy.stamina = enemy.stats.maxStamina;
        enemy.staminaExhausted = false;
        enemy.poise = enemy.stats.maxPoise ?? 32;
        enemy.posture = enemy.stats.maxPosture ?? 95;
        enemy.recentDamage = 0;
        this.staminaResetTimer = 0;
        this.aiState = AI_STATES.IDLE;
        enemy.setState(STATES.IDLE);
        this._playIdle(0.2);
    }

    update(dt, player) {
        const model = this.enemy.model;
        const cc = this.enemy.cc;
        if (!model || !cc?.controller || !model.collider) return;

        if (this.enemy.state === STATES.DEAD) {
            this.aiState = AI_STATES.DEAD;
            this._setDebugBladeVisible(false);
            return;
        }

        if (this.attackCooldownTimer > 0) {
            this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
        }

        // Timer-based full stamina reset while strafing / recovering
        if (this.staminaResetTimer > 0 && this.aiState !== AI_STATES.ATTACK) {
            this.staminaResetTimer -= dt;
            if (this.staminaResetTimer <= 0) {
                this.staminaResetTimer = 0;
                this.enemy.stamina = this.enemy.stats.maxStamina;
                this.enemy.staminaExhausted = false;
            }
        }

        const vel = { x: 0, z: 0 };

        // Critical victim lock + Stagger / Stunned recovery timers
        if (this.aiState === AI_STATES.CRITICAL_VICTIM || this.aiState === AI_STATES.STAGGER || this.aiState === AI_STATES.STUNNED) {
            this.stateTimer -= dt;
            if (this.stateTimer <= 0) {
                if (this.aiState === AI_STATES.STUNNED || this.aiState === AI_STATES.CRITICAL_VICTIM) {
                    this.enemy.posture = this.enemy.stats.maxPosture ?? 95;
                }
                this.aiState = AI_STATES.RECOVER;
                this.stateTimer = 0.25;
                this.enemy.setState(STATES.IDLE);
            }
            this._rotateToward(this.facingYaw, dt, null, 0, 0); // AIMOD: keep facing the same way, but straighten up
            this._applyPhysics(dt, vel);
            return;
        }

        const playerAlive = player && player.state !== STATES.DEAD && player.model;
        if (!playerAlive) {
            this.aiState = AI_STATES.IDLE;
            this.enemy.setState(STATES.IDLE);
            this._playIdle(0.2);
            this._rotateToward(this.facingYaw, dt, null, 0, 0); // AIMOD: keep facing the same way, but straighten up
            this._applyPhysics(dt, vel);
            return;
        }

        const enemyPos = model.getPosition();
        const playerPos = player.model.getPosition();
        const toPlayerX = playerPos.x - enemyPos.x;
        const toPlayerZ = playerPos.z - enemyPos.z;
        const dist = Math.hypot(toPlayerX, toPlayerZ);
        const targetYaw = Math.atan2(toPlayerX, toPlayerZ);

        // Execute active attack swing
        if (this.aiState === AI_STATES.ATTACK && this.currentMove) {
            this._updateAttack(dt, vel, dist, targetYaw);
            this._applyPhysics(dt, vel);
            return;
        }

        // Recovery pause after a swing or stagger
        if (this.aiState === AI_STATES.RECOVER) {
            this.stateTimer -= dt;
            this._rotateToward(targetYaw, dt);
            if (this.stateTimer <= 0) {
                if (!this._hasAttackToken()) {
                    this.aiState = AI_STATES.CIRCLE_WAIT;
                } else if (this._needsStaminaRecovery() || dist <= this.aiCfg.strafeRange) {
                    this._enterStrafe();
                } else {
                    this.aiState = AI_STATES.CHASE;
                }
            }
            this._playIdle(0.2);
            this._applyPhysics(dt, vel);
            return;
        }

        // AIMOD: leash now sends the enemy walking home (RETURN_HOME) instead of freezing in IDLE
        if (
            this.aiState !== AI_STATES.IDLE &&
            this.aiState !== AI_STATES.RETURN_HOME &&
            dist > this.aiCfg.leashRange
        ) {
            this.coordinator?.releaseToken(this.enemy, 0);
            this.aiState = AI_STATES.RETURN_HOME;
            this.navigator.reset(); // AIGEN: start the walk home with a fresh path
            this.moveVel.x = 0;
            this.moveVel.z = 0;
        }

        if (this.aiState === AI_STATES.RETURN_HOME) {
            this._updateReturnHome(dt, vel, dist, enemyPos, playerPos, player);
            return;
        }

        // IDLE -> aggro check
        if (this.aiState === AI_STATES.IDLE) {
            if (!this._tryAggro(dist, enemyPos, playerPos, player.model)) {
                this.enemy.setState(STATES.IDLE);
                this._playIdle(0.2);
                this._rotateToward(this.facingYaw, dt, null, 0, 0); // AIMOD: keep facing the same way, but straighten up
            }
            this._applyPhysics(dt, vel);
            return;
        }

        // CIRCLE_WAIT: non-token aggro'd enemy orbits assigned outer-ring slot until granted an attack token
        if (this.aiState === AI_STATES.CIRCLE_WAIT) {
            if (this._needsStaminaRecovery() && this.staminaResetTimer <= 0) {
                this.staminaResetTimer = this.aiCfg.staminaResetDelay ?? 2.5;
            }
            if (this._hasAttackToken() && !this._needsStaminaRecovery()) {
                this.aiState = AI_STATES.CHASE;
            } else {
                const slot = this.coordinator?.getOuterRingSlot(this.enemy, playerPos);
                const toSlotX = slot ? slot.x - enemyPos.x : 0;
                const toSlotZ = slot ? slot.z - enemyPos.z : 0;
                const slotDist = Math.hypot(toSlotX, toSlotZ);

                const walkSpeed = (this.aiCfg.walkSpeed ?? 2.1) * 0.92;
                if (slotDist > 0.65) {
                    vel.x = (toSlotX / slotDist) * walkSpeed;
                    vel.z = (toSlotZ / slotDist) * walkSpeed;
                } else {
                    // Gentle tangential orbit at outer ring
                    const invD = dist > 0.001 ? 1 / dist : 0;
                    const fwdX = toPlayerX * invD;
                    const fwdZ = toPlayerZ * invD;
                    vel.x = -fwdZ * this.strafeDir * walkSpeed * 0.55;
                    vel.z = fwdX * this.strafeDir * walkSpeed * 0.55;
                }

                const hasVel = vel.x * vel.x + vel.z * vel.z > 0.02;
                if (hasVel) {
                    if (this.behavior.enableBodyLean !== false) {
                        const moveYaw = Math.atan2(vel.x, vel.z);
                        const relAngle = Math.atan2(Math.sin(moveYaw - targetYaw), Math.cos(moveYaw - targetYaw));
                        const clampedRel = Math.max(-Math.PI * 0.35, Math.min(Math.PI * 0.35, relAngle));
                        this._rotateToward(
                            targetYaw + clampedRel * 0.45,
                            dt,
                            null,
                            Math.cos(relAngle) * 0.08,
                            -Math.sin(relAngle) * 0.12
                        );
                    } else {
                        this._rotateToward(targetYaw, dt, null, 0, 0);
                    }
                    this.enemy.setState(STATES.WALK);
                    this._playWalk(0.18);
                } else {
                    this._rotateToward(targetYaw, dt, null, 0, 0);
                    this.enemy.setState(STATES.IDLE);
                    this._playIdle(0.18);
                }

                this._applyPhysics(dt, vel);
                return;
            }
        }

        // STRAFE: orbit & wait for stamina reset or cooldown (with locked-on body lean)
        if (this.aiState === AI_STATES.STRAFE) {
            this.strafeSwitchTimer -= dt;
            if (this.strafeSwitchTimer <= 0) {
                this._pickStrafeVariation();
            }

            if (this._needsStaminaRecovery() && this.staminaResetTimer <= 0) {
                this.staminaResetTimer = this.aiCfg.staminaResetDelay ?? 2.5;
            }

            const invD = dist > 0.001 ? 1 / dist : 0;
            const fwdX = toPlayerX * invD;
            const fwdZ = toPlayerZ * invD;
            const rightX = -fwdZ * this.strafeDir;
            const rightZ = fwdX * this.strafeDir;

            // Varied ideal spacing while strafing
            const minComfort = Math.max(this.behavior.strafeMinDist ?? 2.1, this.strafeIdealDist - 0.55);
            const maxComfort = Math.min(this.aiCfg.strafeRange, this.strafeIdealDist + 0.65);
            const radialPush = dist < minComfort ? -0.5 : (dist > maxComfort ? 0.55 : 0);
            const speed = (this.aiCfg.walkSpeed ?? 2.1) * this.strafeSpeedScale;
            vel.x = (rightX + fwdX * radialPush) * speed;
            vel.z = (rightZ + fwdZ * radialPush) * speed;

            // Body lean toward strafe/walk direction while facing player (matching PlayerControls)
            const hasVel = vel.x * vel.x + vel.z * vel.z > 0.01;
            if (hasVel) {
                if (this.behavior.enableBodyLean !== false) {
                    const moveYaw = Math.atan2(vel.x, vel.z);
                    const relAngle = Math.atan2(Math.sin(moveYaw - targetYaw), Math.cos(moveYaw - targetYaw));
                    const backThreshold = Math.PI - (Math.PI / 6);
                    let desiredYaw = targetYaw;
                    let targetPitch = 0;
                    let targetRoll = 0;
                    if (Math.abs(relAngle) >= backThreshold) {
                        desiredYaw = targetYaw - Math.PI * 0.38 * 0.5;
                        targetRoll = 0.14;
                        targetPitch = Math.cos(relAngle) * 0.10;
                    } else {
                        const clampedRel = Math.max(-Math.PI * 0.38, Math.min(Math.PI * 0.38, relAngle));
                        desiredYaw = targetYaw + clampedRel * 0.5;
                        targetRoll = -Math.sin(relAngle) * 0.14;
                        targetPitch = Math.cos(relAngle) * 0.10;
                    }
                    this._rotateToward(desiredYaw, dt, null, targetPitch, targetRoll);
                } else {
                    this._rotateToward(targetYaw, dt, null, 0, 0);
                }
                this.enemy.setState(STATES.WALK);
                this._playWalk(0.16);
            } else {
                this._rotateToward(targetYaw, dt, null, 0, 0);
                this.enemy.setState(STATES.IDLE);
                this._playIdle(0.18);
            }

            if (!this._hasAttackToken()) {
                this.aiState = AI_STATES.CIRCLE_WAIT;
            } else if (!this._needsStaminaRecovery()) {
                if (dist <= this.maxAttackRange && this.attackCooldownTimer <= 0) {
                    if (!this._startAttack(dist) && dist > this.aiCfg.attackRange) {
                        this.aiState = AI_STATES.CHASE;
                    }
                } else if (this.attackCooldownTimer <= 0 || dist > this.aiCfg.strafeRange) {
                    this.aiState = AI_STATES.CHASE;
                }
            }

            this._applyPhysics(dt, vel);
            return;
        }

        // CHASE: face player directly & return upright
        this._rotateToward(targetYaw, dt, null, 0, 0);

        // CHASE: advance while stamina allows
        if (this.aiState === AI_STATES.CHASE) {
            if (!this._hasAttackToken()) {
                this.aiState = AI_STATES.CIRCLE_WAIT;
                this._applyPhysics(dt, vel);
                return;
            }
            if (this._needsStaminaRecovery()) {
                this.coordinator?.releaseToken(this.enemy, 1.4);
                this._enterStrafe();
                this._applyPhysics(dt, vel);
                return;
            }

            if (dist <= this.maxAttackRange && this.attackCooldownTimer <= 0) {
                if (this._startAttack(dist)) {
                    this._applyPhysics(dt, vel);
                    return;
                }
                if (dist <= this.aiCfg.attackRange) {
                    this._enterStrafe();
                    this._applyPhysics(dt, vel);
                    return;
                }
            }

            // Drain chase stamina
            this.enemy.consumeStamina((this.aiCfg.chaseStaminaDrain ?? 8) * dt, 0);
            if (this._needsStaminaRecovery()) {
                this._enterStrafe();
                this._applyPhysics(dt, vel);
                return;
            }

            const invD = dist > 0.001 ? 1 / dist : 0;
            const speed = this.aiCfg.chaseSpeed ?? 3.9;
            vel.x = toPlayerX * invD * speed;
            vel.z = toPlayerZ * invD * speed;

            this.enemy.setState(STATES.JOG);
            this._playJog(0.15);
            this._applyPhysics(dt, vel);
        }
    }

    _updateAttack(dt, vel, distToPlayer, targetYaw) {
        const move = this.currentMove;
        this.attackTimer += dt;

        // Track player during wind-up before lunge starts
        const lungeStart = move.lungeStart ?? 0.25;
        if (this.attackTimer < lungeStart) {
            this._rotateToward(targetYaw, dt, 10);
        }

        const lungeEnd = lungeStart + (move.lungeDuration ?? 0.28);
        const fwdX = Math.sin(this.facingYaw);
        const fwdZ = Math.cos(this.facingYaw);

        if (this.attackTimer >= lungeStart && this.attackTimer <= lungeEnd) {
            const progress = (this.attackTimer - lungeStart) / Math.max(0.001, move.lungeDuration ?? 0.28);
            const speed = (move.lungeSpeed ?? 6.5) * (1 - progress * 0.35);
            this.attackTrail.x = fwdX * speed;
            this.attackTrail.z = fwdZ * speed;
        } else {
            const decay = Math.exp(-12 * dt);
            this.attackTrail.x *= decay;
            this.attackTrail.z *= decay;
        }
        vel.x = this.attackTrail.x;
        vel.z = this.attackTrail.z;

        // Active blade sweep
        const isActive =
            this.attackTimer >= (move.activeStart ?? 0.34) &&
            this.attackTimer <= (move.activeEnd ?? 0.60);

        if (isActive) {
            this._checkBladeHitbox(move);
        } else {
            this._hasPrevBlade = false;
            this._setDebugBladeVisible(false);
        }

        // Optional branching combo chain if player is still in range and stamina suffices
        const comboStart = move.comboWindowStart ?? move.stateDuration ?? 0.9;
        if (!this._comboChecked && this.attackTimer >= comboStart) {
            this._comboChecked = true;
            const nextMove = this._pickFollowupMove(move, distToPlayer);
            if (nextMove && this._startAttackMove(nextMove)) {
                return;
            }
        }

        if (this.attackTimer >= (move.stateDuration ?? 1.0)) {
            this._cancelAttack();
            this.coordinator?.releaseToken(this.enemy, 1.35);
            this.attackCooldownTimer = this.aiCfg.attackCooldown ?? 1.0;
            this.aiState = AI_STATES.RECOVER;
            this.stateTimer = this.behavior.recoverDuration ?? 0.35;
            this.enemy.setState(STATES.IDLE);
        }
    }

    _checkBladeHitbox(move) {
        const model = this.enemy.model;
        if (!model?.root) return;

        const wb = move.hitbox ?? this.config.weapon ?? {};
        const boneName = wb.bone ?? "RightHand";
        const bone = model.getBone?.(boneName) ?? model.root.getObjectByName(boneName);
        if (!bone) return;

        model.root.updateMatrixWorld(true);

        const baseArr = wb.bladeBase ?? [0, 0.08, -0.05];
        const tipArr = wb.bladeTip ?? [0, 0.08, -0.95];
        const radius = wb.radius ?? 0.12;

        this._currBase.set(baseArr[0], baseArr[1], baseArr[2]).applyMatrix4(bone.matrixWorld);
        this._currTip.set(tipArr[0], tipArr[1], tipArr[2]).applyMatrix4(bone.matrixWorld);

        if (!this._hasPrevBlade) {
            this._prevBase.copy(this._currBase);
            this._prevTip.copy(this._currTip);
            this._hasPrevBlade = true;
        }

        this._swingDir.subVectors(this._currTip, this._prevTip);
        if (this._swingDir.lengthSq() < 1e-6) {
            this._swingDir.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
        } else {
            this._swingDir.normalize();
        }

        this._updateDebugBlade(this._currBase, this._currTip, radius);

        const hits = HurtboxRegistry.querySweptBlade(
            this._prevBase,
            this._prevTip,
            this._currBase,
            this._currTip,
            radius,
            this.enemy,
            4
        );

        for (const hit of hits) {
            const owner = hit.owner;
            if (!owner || this.hitTargets.has(owner)) continue;
            // Only damage non-enemy targets (Player)
            if (owner.model?.tags?.includes("enemy")) continue;

            if (typeof owner.takeDamage === "function") {
                this.hitTargets.add(owner);
                hit.rig?.flashPart(hit.part, 0.25);
                owner.takeDamage(move.damage ?? 24, this.enemy, {
                    part: hit.part,
                    region: hit.region,
                    boneName: hit.boneName,
                    poiseDamage: move.poiseDamage ?? 20,
                    hitPoint: hit.hitPoint,
                    hitDirection: this._swingDir.clone(),
                    severity: move.severity ?? 1.0,
                });
            }
        }

        this._prevBase.copy(this._currBase);
        this._prevTip.copy(this._currTip);
    }

    _updateDebugBlade(base, tip, radius) {
        const debugEnabled = Boolean(game?.Debug?.enabled);
        if (!debugEnabled) {
            this._setDebugBladeVisible(false);
            return;
        }

        if (!this._debugBladeMesh) {
            const geom = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false);
            const mat = new THREE.MeshBasicMaterial({
                color: 0xff2222,
                wireframe: true,
                depthTest: false,
                transparent: true,
                opacity: 0.9,
            });
            this._debugBladeMesh = new THREE.Mesh(geom, mat);
            this._debugBladeMesh.renderOrder = 999;
        }

        const sceneRoot = game?.Scene?.currentScene?.root;
        if (sceneRoot && this._debugBladeMesh.parent !== sceneRoot) {
            sceneRoot.add(this._debugBladeMesh);
        }

        this._tmpDir.subVectors(tip, base);
        const len = Math.max(0.05, this._tmpDir.length());
        this._tmpMid.copy(base).addScaledVector(this._tmpDir, 0.5);
        this._tmpDir.normalize();
        this._tmpQuat.setFromUnitVectors(this._yAxis, this._tmpDir);

        this._debugBladeMesh.visible = true;
        this._debugBladeMesh.position.copy(this._tmpMid);
        this._debugBladeMesh.quaternion.copy(this._tmpQuat);
        this._debugBladeMesh.scale.set(radius, len, radius);
    }

    _setDebugBladeVisible(visible) {
        if (this._debugBladeMesh) {
            this._debugBladeMesh.visible = visible;
        }
    }

    /** AIGEN: 240Hz-safe Head bone tracking toward the player during STRAFE (called post-mixer in renderCallbacks) */
    updateHeadLookAt(dt, player) {
        if (this.behavior.enableHeadLookAt === false) return;
        const model = this.enemy.model;
        if (!model?.root) return;

        if (!this._headBone) {
            const headBoneName = this.behavior.headBone ?? "Head";
            this._headBone = model.getBone?.(headBoneName) ?? model.root.getObjectByName(headBoneName) ?? null;
        }
        if (!this._headBone) return;

        if (this._hasHeadQuatHistory && this._headBone.quaternion.equals(this._lastOutputHeadQuat)) {
            this._headBone.quaternion.copy(this._lastBaseHeadQuat);
        } else {
            this._lastBaseHeadQuat.copy(this._headBone.quaternion);
        }

        let desiredYaw = 0;
        if (
            (this.aiState === AI_STATES.STRAFE || this.aiState === AI_STATES.CIRCLE_WAIT) &&
            !this.enemy.isDead &&
            player &&
            player.state !== STATES.DEAD &&
            player.model
        ) {
            const p = model.getPosition();
            const t = player.model.getPosition();
            const lockYaw = Math.atan2(t.x - p.x, t.z - p.z);
            const rel = Math.atan2(Math.sin(lockYaw - this.facingYaw), Math.cos(lockYaw - this.facingYaw));
            const maxHeadTurn = Math.PI * 0.42;
            desiredYaw = Math.max(-maxHeadTurn, Math.min(maxHeadTurn, rel));
        }

        const alpha = 1 - Math.exp(-12 * dt);
        this.headYawOffset += (desiredYaw - this.headYawOffset) * alpha;

        if (Math.abs(this.headYawOffset) > 0.001) {
            this._headQuat.setFromAxisAngle(this._yAxis, this.headYawOffset);
            this._headBone.quaternion.premultiply(this._headQuat);
        }

        this._lastOutputHeadQuat.copy(this._headBone.quaternion);
        this._hasHeadQuatHistory = true;
    }

    _rotateToward(targetYaw, dt, turnSpeed = null, targetPitch = 0, targetRoll = 0) {
        const model = this.enemy.model;
        if (!model) return;
        if (model.root && model.root.rotation.order !== "YXZ") {
            model.root.rotation.order = "YXZ";
        }
        const speed = turnSpeed ?? this.aiCfg.turnSpeed ?? 8.5;
        const diff = Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw));
        this.facingYaw += diff * Math.min(1, dt * speed);
        const leanAlpha = 1 - Math.exp(-10 * dt);
        this.leanPitch += (targetPitch - this.leanPitch) * leanAlpha;
        this.leanRoll += (targetRoll - this.leanRoll) * leanAlpha;
        model.setRotation(this.leanPitch, this.facingYaw, this.leanRoll);
    }

    _applyPhysics(dt, velocity) {
        const model = this.enemy.model;
        const cc = this.enemy.cc;

        let sepX = 0;
        let sepZ = 0;
        if (
            this.coordinator &&
            this.aiState !== AI_STATES.CRITICAL_VICTIM &&
            this.aiState !== AI_STATES.ATTACK
        ) {
            const sep = this.coordinator.getSeparationVector(this.enemy);
            sepX = sep.x;
            sepZ = sep.z;
        }

        const totalX = velocity.x + this.knockback.x + sepX;
        const totalZ = velocity.z + this.knockback.z + sepZ;
        const decay = Math.exp(-6.0 * dt);
        this.knockback.multiplyScalar(decay);

        cc.controller.computeColliderMovement(model.collider, {
            x: totalX * dt,
            y: 0,
            z: totalZ * dt,
        }, 8);
        const hMove = cc.controller.computedMovement();
        let dy = hMove.y;

        if (cc.grounded && this.verticalVelocity <= 0) {
            this.verticalVelocity = 0;
        } else {
            this.verticalVelocity += -25 * dt;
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
}
