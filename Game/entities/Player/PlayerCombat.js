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
import { ACT_STATES, STATES } from "../Character.js";
import { PLAYER_STATES } from "./Player.js";
import CloseRangeHitbox from "../../combat/closeRange.js"; // AIGEN: point-blank hits
import { UNARMED_ATTACKS } from "../../data/unarmed.js"; // AIGEN: punch steps
import BladeGround from "../../combat/BladeGround.js"; // AIGEN: a blade hitting the ground
import Bolt, { THROUGH } from "../../combat/Bolt.js"; // AIGEN
import { hitsWithHeavyBlade, playPlayerSwing, playSfx, playerSwingLead } from "../../audio/SoundFX.js"; // AIGEN: swing sounds
import WeaponTrail from "../../vfx/WeaponTrail.js"; // AIGEN
import { shakeCamera } from "../../scripts/camera/CameraShake.js"; // AIGEN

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
        this._closeRange = new CloseRangeHitbox(); // AIGEN
        this._windupAction = null; // AIGEN
        this.currentStep = null;
        this.stateTimer = 0;
        this.comboBuffered = false;
        this.bufferedInput = null; // AIMOD: "light" | "heavy" | "left"
        this.hitTargets = new Set();
        this._attackToken = 0;
        this._bladeGround = new BladeGround(); // AIGEN
        this._trail = new WeaponTrail(); // AIGEN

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
        this.parryCooldown = 0;
        this.parryBufferedAction = null; // "light" | "heavy" | "parry" | null

        // Critical (Riposte / Backstab) state
        this.isCritical = false;
        this.criticalType = null;
        this.criticalTarget = null;
        this.criticalTimer = 0;
        this.criticalDuration = 1.35;
        this.criticalBeat1Done = false;
        this.criticalBeat2Done = false;
        this.criticalTotalDamage = 0;
        this._criticalToken = 0;

        // Debug wireframe blade hitbox
        this._debugBoxMesh = null;
    }

    getRightWeapon() {
        return this.player.inventory?.getEquipped?.("rightHand")
            ?? this.player.inventory?.equipment?.rightHand
            ?? null;
    }

    getLeftShield() {
        const item = this.player.inventory?.getEquipped?.("leftHand")
            ?? this.player.inventory?.equipment?.leftHand
            ?? null;
        return item?.ranged ? null : item; // AIMOD: a crossbow is no shield
    }

    // AIGEN: nothing in the left hand, so it can punch
    _isLeftHandFree() {
        return !this.player.isTwoHanding && !this.player.inventory?.getEquipped?.("leftHand");
    }

    /** AIGEN
     * prompt: a crossbow in either hand or both; in the left hand it is on his back while both hands hold the other weapon
     * @returns {{ item: object, hand: "rightHand" | "leftHand" } | null} the crossbow he can shoot now
     */
    getActiveCrossbow() {
        const { inventory, isTwoHanding } = this.player;
        const right = inventory?.getEquipped?.("rightHand");
        if (right?.ranged) return { item: right, hand: "rightHand" };
        const left = inventory?.getEquipped?.("leftHand");
        return left?.ranged && !isTwoHanding ? { item: left, hand: "leftHand" } : null;
    }

    /** AIGEN
     * prompt: shoot the crossbow; an empty one is charged first, and without bolts there is only a dry sound
     * No critical hits, combos or punches. A press during an attack waits in the InputBuffer.
     */
    requestShot(crossbow = this.getActiveCrossbow()) {
        if (!crossbow || this.isCritical || this.isParrying) return false;
        if (this.isAttacking) {
            // he is only lowering the crossbow: the press starts the charge early
            const step = this.currentStep;
            if (!step?.ranged || this.stateTimer < step.moveCancelStart) return false;
            this.endAttack();
            return "stored";
        }
        const { item, hand } = crossbow;
        const { ammoId, clips, shot } = item.ranged;
        if (this.player.inventory.getQuantity(ammoId) <= 0) {
            playSfx("flaskEmpty");
            return false;
        }
        if (!item.loaded) {
            this.controls.startReload();
            return false;
        }
        this.comboIndex = 0;
        const clip = clips[this.player.isTwoHanding ? "bothHands" : hand];
        if (!this.startStep({ ...shot, clip, ranged: item.ranged, item, hand }, false)) return false;
        if (this.controls.aiming) {
            // AIGEN: prompt: while aiming, the bolt leaves at once
            this.stateTimer = shot.aimedStart;
            const action = this.player.model.currentAction;
            if (action) action.time = shot.aimedStart;
        }
        return "started";
    }

    // AIGEN: prompt: the sword or a punch may cut the end of a left-hand shot short
    _cutShot() {
        if (this.isAttacking && this.currentStep?.ranged && this.canRollCancel()) this.cancelAttack();
    }

    // AIGEN: after a shot that he let end or walked out of, he charges again by himself. Asked for once, by PlayerControls
    takeReloadWish() {
        const wish = this._wantsReload;
        this._wantsReload = false;
        return wish;
    }

    /** AIMOD
     * prompt: input buffering; requests say whether a move "started", the press was "stored" in a combat buffer, or false
     * PlayerControls only enters ATTACK / PARRY on "started"; a false press stays in its InputBuffer to be retried.
     */
    requestLightAttack() {
        if (this.isCritical) return false;
        if (this.isParrying) {
            const bufStart = this.parryData?.bufferWindowStart ?? ((this.parryData?.stateDuration ?? 0.52) * 0.65);
            if (this.parryTimer >= bufStart) {
                this.parryBufferedAction = "light";
                return "stored"; // AIGEN: handed to the parry's own buffer
            }
            return false;
        }
        const weapon = this.getRightWeapon();
        if (weapon?.ranged || this.controls.aiming) return this.requestShot(); // AIGEN: also a crossbow in the left hand, while he aims it
        this._cutShot(); // AIGEN
        const combo = weapon?.getCombo?.(this.player.isTwoHanding) ?? weapon?.combo;
        if (!weapon || !Array.isArray(combo) || combo.length === 0) {
            return this._requestUnarmed("light"); // AIMOD: empty right hand punches
        }

        if (!this.isAttacking) {
            const crit = this.findCriticalTarget();
            if (crit) {
                return this.startCritical(crit.type, crit.enemy) ? "started" : false; // AIMOD: request result
            }
        }

        if (this.isAttacking) return this._bufferInput("light");

        this.comboIndex = 0;
        const step = weapon.getComboStep(this.comboIndex, this.player.isTwoHanding);
        return this.startStep(step, false) ? "started" : false; // AIMOD: request result
    }

    requestHeavyAttack() {
        if (this.isCritical) return false;
        if (this.isParrying) {
            const bufStart = this.parryData?.bufferWindowStart ?? ((this.parryData?.stateDuration ?? 0.52) * 0.65);
            if (this.parryTimer >= bufStart) {
                this.parryBufferedAction = "heavy";
                return "stored"; // AIGEN: handed to the parry's own buffer
            }
            return false;
        }
        const weapon = this.getRightWeapon();
        if (this.controls.aiming) return this.requestShot(); // AIGEN
        if (!weapon) return this._requestUnarmed("heavy"); // AIGEN: heavy punch
        if (weapon.ranged) return this.requestShot(); // AIGEN
        this._cutShot(); // AIGEN
        const heavy = weapon.getHeavyAttack?.(this.player.isTwoHanding) ?? weapon.heavyAttack;
        if (!heavy) return false;

        if (this.isAttacking) return this._bufferInput("heavy");

        return this.startStep(heavy, true) ? "started" : false; // AIMOD: request result
    }

    findCriticalTarget() {
        const weapon = this.getRightWeapon();
        const pModel = this.player.model;
        const scene = game.Scene?.currentScene;
        if (!weapon || weapon.ranged || !pModel || !scene) return null; // AIMOD: + ranged, no critical hits with a crossbow

        const candidates = [];
        const seen = new Set();
        for (const list of [scene.enemies, scene.lockableTargets]) {
            if (!Array.isArray(list)) continue;
            for (const entry of list) {
                const target = entry?.ownerEnemy ?? entry;
                if (target && !seen.has(target)) {
                    seen.add(target);
                    candidates.push(target);
                }
            }
        }
        if (candidates.length === 0) return null;

        const pPos = pModel.getPosition();
        const pYaw = this.controls.facingYaw ?? pModel.root?.rotation?.y ?? 0;
        const pFwdX = Math.sin(pYaw);
        const pFwdZ = Math.cos(pYaw);

        let bestRiposte = null;
        let bestRiposteDist = Infinity;
        let bestBackstab = null;
        let bestBackstabDist = Infinity;

        for (const enemy of candidates) {
            const eModel = enemy.model ?? enemy;
            if (!enemy || enemy.isDead || enemy.state === STATES.DEAD || !eModel?.getPosition) continue;
            if (enemy.ai?.aiState === "critical_victim" || enemy.ai?.aiState === "get_up" || enemy.ai?.aiState === "scripted" || enemy.ai?.aiState === "climbing") continue; // AIMOD: no critical until a rising enemy stands, during a boss intro/phase change, or on a ladder
            if (enemy.present === false) continue; // AIGEN: hidden boss forms

            const ePos = eModel.getPosition();
            const dxPtoE = ePos.x - pPos.x;
            const dzPtoE = ePos.z - pPos.z;
            const dist = Math.hypot(dxPtoE, dzPtoE);
            if (dist < 0.05) continue;

            const dirPtoEX = dxPtoE / dist;
            const dirPtoEZ = dzPtoE / dist;
            const playerFacingEnemy = pFwdX * dirPtoEX + pFwdZ * dirPtoEZ;

            const eYaw = enemy.ai?.facingYaw ?? eModel.root?.rotation?.y ?? 0;
            const eFwdX = Math.sin(eYaw);
            const eFwdZ = Math.cos(eYaw);
            // Enemy-to-player unit vector is -dirPtoE
            const enemyFacingPlayer = -(eFwdX * dirPtoEX + eFwdZ * dirPtoEZ);

            // 1. Riposte: front of STUNNED enemy
            if (
                enemy.state === STATES.STUNNED &&
                enemy.config?.behavior?.canBeRiposted !== false &&
                dist <= 2.0 &&
                enemyFacingPlayer >= 0.35 &&
                playerFacingEnemy >= 0.35 &&
                dist < bestRiposteDist
            ) {
                bestRiposte = enemy;
                bestRiposteDist = dist;
                continue;
            }

            // 2. Backstab: rear cone behind enemy
            if (
                enemy.config?.behavior?.canBeBackstabbed !== false &&
                dist <= 1.75 &&
                enemyFacingPlayer <= -0.55 &&
                playerFacingEnemy >= 0.45 &&
                dist < bestBackstabDist
            ) {
                bestBackstab = enemy;
                bestBackstabDist = dist;
            }
        }

        if (bestRiposte) return { type: "riposte", enemy: bestRiposte };
        if (bestBackstab) return { type: "backstab", enemy: bestBackstab };
        return null;
    }

    startCritical(type, enemy) {
        const weapon = this.getRightWeapon();
        const pModel = this.player.model;
        const eModel = enemy?.model ?? enemy;
        if (!weapon || !pModel || !eModel?.getPosition) return false;

        this.cancelAttack();
        this.isParrying = false;
        this.isCritical = true;
        this.criticalType = type;
        this.criticalTarget = enemy;
        this.criticalTimer = 0;
        // AIMOD: the weapon's own critical clip (GreatswordRiposte) when it has one
        const weaponClip = weapon.getRiposteClip?.() ?? "Riposte";
        const clipName = pModel.hasAnimation?.(weaponClip)
            ? weaponClip
            : (pModel.hasAnimation?.("Riposte") ? "Riposte" : (type === "riposte" ? "Riposte" : "Backstab"));
        const clipDuration = pModel.actions?.get?.(clipName)?.getClip?.()?.duration;
        this.criticalDuration = (clipDuration && clipDuration > 0.2)
            ? clipDuration
            : (type === "riposte" ? 1.35 : 1.30);
        this.criticalBeat1Done = false;
        this.criticalBeat2Done = false;

        const critMult = weapon.getCriticalMultiplier?.() ?? 2.4;
        const typeScale = type === "backstab" ? 0.85 : 1.0;
        // AIMOD: criticals include the Strength / Dexterity bonus
        const attackBonus = this.player.inventory.getAttackBonus(this.player.stats.levels);
        this.criticalTotalDamage = Math.max(1, Math.round((weapon.getAttack() + attackBonus) * critMult * typeScale));

        const pPos = pModel.getPosition();
        const ePos = eModel.getPosition();
        const eYaw = enemy.ai?.facingYaw ?? eModel.root?.rotation?.y ?? 0;
        const eFwdX = Math.sin(eYaw);
        const eFwdZ = Math.cos(eYaw);

        const offsetDist = type === "riposte" ? 1.55 : 1.35;
        const sign = type === "riposte" ? 1 : -1;
        const snapX = ePos.x + eFwdX * offsetDist * sign;
        const snapZ = ePos.z + eFwdZ * offsetDist * sign;
        const faceEnemyYaw = Math.atan2(ePos.x - snapX, ePos.z - snapZ);

        pModel.setPosition(snapX, pPos.y, snapZ);
        pModel.setRotation(0, faceEnemyYaw, 0);
        if (this.controls) {
            this.controls.facingYaw = faceEnemyYaw;
            this.controls.leanPitch = 0;
            this.controls.leanRoll = 0;
        }

        this.player.invulnerable = true;
        this.player.setActState(ACT_STATES.IDLE);
        this.player.setState(PLAYER_STATES.CRITICAL);
        pModel.stopAllOverlays(0.08);
        this.player.syncHandProps(); // AIMOD: stows the shield

        const enemyAlignYaw = type === "riposte"
            ? Math.atan2(snapX - ePos.x, snapZ - ePos.z)
            : eYaw;
        enemy.beginCriticalVictim?.(type, this.criticalDuration, enemyAlignYaw);
        this.controls.cameraController?.startSideView(eModel, faceEnemyYaw, () => this.isCritical && this.criticalTarget === enemy); // AIGEN: prompt: criticals are seen from the side, without the lock-on

        const token = ++this._criticalToken;
        if (pModel.hasAnimation?.(clipName)) {
            pModel.playOnce(clipName, 0.08, () => {
                if (this._criticalToken === token && this.isCritical) {
                    this.endCritical();
                }
            });
        }
        return true;
    }

    endCritical() {
        this.isCritical = false;
        this.criticalType = null;
        this.criticalTarget = null;
        this.criticalTimer = 0;
        this.criticalBeat1Done = false;
        this.criticalBeat2Done = false;
        if (this.player.state !== STATES.ROLL && this.player.state !== STATES.BACKSTEP) {
            this.player.invulnerable = false;
        }
        if (this.player.state === PLAYER_STATES.CRITICAL) {
            this.player.setState(STATES.IDLE);
        }
        this.player.syncHandProps(); // AIMOD: brings the shield back
    }

    /** AIMOD
     * prompt: let punches set up, buffer and chain like other attacks, with the left hand on the block button
     */
    requestPunch(hand = "left") {
        return this._requestUnarmed(hand === "left" ? "left" : "light");
    }

    _requestUnarmed(input) {
        if (this.isCritical || this.isParrying) return false;
        this._cutShot(); // AIGEN
        if (this.isAttacking) return this._bufferInput(input);
        return this._startUnarmed(input) ? "started" : false; // AIMOD: request result
    }

    // Light punches alternate right and left while both hands are empty and the presses chain
    _startUnarmed(input) {
        let step = UNARMED_ATTACKS.right;
        if (input === "heavy") step = UNARMED_ATTACKS.heavy;
        else if (input === "left" || (this._isLeftHandFree() && this.currentStep?.punch === "right")) step = UNARMED_ATTACKS.left;
        return this.startStep(step, input === "heavy");
    }

    /** AIGEN
     * prompt 1: remember which attack was buffered (light, heavy or left punch)
     * prompt 2: input buffering; say "stored" only when the combo buffer took the press, else false so it is retried
     */
    _bufferInput(input) {
        if (this.currentStep?.ranged) return false; // AIGEN: a shot has no combo; the press waits until it can be cut short
        const comboStart = this.currentStep?.comboWindowStart ?? 1.0;
        const bufferStart = this.currentStep?.bufferWindowStart ?? (comboStart * 0.72);
        if (this.stateTimer >= bufferStart) {
            this.comboBuffered = true;
            this.bufferedInput = input;
            return "stored";
        }
        return false;
    }

    requestParry() {
        if (this.isAttacking || this.isCritical || this.player.isTwoHanding) return false;
        if (this.isParrying) {
            const bufStart = this.parryData?.bufferWindowStart ?? ((this.parryData?.stateDuration ?? 0.52) * 0.65);
            if (this.parryTimer >= bufStart) {
                this.parryBufferedAction = "parry";
                return "stored"; // AIGEN: handed to the parry's own buffer
            }
            return false;
        }
        if (this.parryCooldown > 0) return false;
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
        this.parryCooldown = parry.stateDuration ?? 0.52;
        this.parryBufferedAction = null;
        return "started"; // AIMOD: request result
    }

    /** AIMOD
     * prompt: give one kite shield a bash on the parry button
     */
    requestBash() {
        if (this.isAttacking || this.isCritical || this.isParrying || this.player.isTwoHanding) return false;
        if (!this.startStep(this.getLeftShield()?.bash, true)) return false;
        this.comboIndex = 0;
        return "started"; // AIMOD: request result
    }

    canParryRollCancel() {
        if (!this.isParrying || !this.parryData) return true;
        const moveCancel = this.parryData.moveCancelStart ?? (this.parryData.stateDuration ?? 0.52);
        return this.parryTimer >= moveCancel;
    }

    endParry() {
        this.isParrying = false;
        this.parryTimer = 0;
        this.parryData = null;
        this.parryBufferedAction = null;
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
        this.bufferedInput = null; // AIMOD: "light" | "heavy" | "left"
        this.hitTargets.clear();
        this._hasPrevBlade = false;
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;

        this._endWindup(); // AIGEN: attacks share clips, so never inherit a slowed one

        // Play full weapon animation clip; only auto-end when clip finishes if no input cancelled/chained it
        const token = ++this._attackToken;
        this._bladeGround.reset(); // AIGEN
        const model = this.player.model;
        if (model && stepData.clip && model.hasAnimation?.(stepData.clip)) {
            model.stopAllOverlays(0.06); // AIMOD: clear any upper-body idle/guard overlay before full-body attack
            model.playOnce(stepData.clip, stepData.fadeIn ?? 0.12, () => {
                if (this._attackToken === token && this.isAttacking) {
                    this.endAttack();
                }
            });
            this._startWindup(model.currentAction, stepData.windup); // AIGEN
        }

        return true;
    }

    /** AIGEN
     * prompt: play the first part of an attack clip slowly, then continue at normal speed
     */
    _startWindup(action, windup) {
        if (!action) return;
        action.timeScale = windup ? windup.clipTime / windup.duration : 1;
        this._windupAction = action;
    }

    _endWindup() {
        if (this._windupAction) this._windupAction.timeScale = 1;
        this._windupAction = null;
    }

    canRollCancel() {
        if (!this.isAttacking || !this.currentStep) return true;
        return this.stateTimer >= (this.currentStep.cancelWindowStart ?? this.currentStep.stateDuration);
    }

    cancelAttack() {
        this._endWindup(); // AIGEN
        this._wantsReload = false; // AIGEN
        this.isAttacking = false;
        this.isHeavy = false;
        this.currentStep = null;
        this.stateTimer = 0;
        this.comboBuffered = false;
        this.bufferedInput = null; // AIMOD: "light" | "heavy" | "left"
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
        this._endWindup(); // AIGEN
        this._wantsReload = Boolean(this.currentStep?.ranged); // AIGEN
        this.isAttacking = false;
        this.isHeavy = false;
        this.currentStep = null;
        this.stateTimer = 0;
        this.comboBuffered = false;
        this.bufferedInput = null; // AIMOD: "light" | "heavy" | "left"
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

        if (this.isCritical) {
            this.player.invulnerable = true;
            this.criticalTimer += dt;
            const beat1Time = this.criticalDuration * 0.14;
            const beat2Time = this.criticalDuration * 0.73;
            const target = this.criticalTarget;
            const yaw = this.controls.facingYaw ?? this.player.model?.root?.rotation?.y ?? 0;
            const hitDir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));

            if (!this.criticalBeat1Done && this.criticalTimer >= beat1Time) {
                this.criticalBeat1Done = true;
                const dmg1 = Math.max(1, Math.round(this.criticalTotalDamage * 0.35));
                target?.takeCriticalHit?.(dmg1, this.player, {
                    beat: 1,
                    keepAlive: true,
                    region: "upperTorso",
                    severity: 1.15,
                    hitDirection: hitDir,
                });
                game.hitstopTimer = 0.07;
                shakeCamera(0.45); // AIGEN: prompt: shakes for ripostes: the stab, then a stronger one as the blade comes out
            }

            if (!this.criticalBeat2Done && this.criticalTimer >= beat2Time) {
                this.criticalBeat2Done = true;
                const dmg1 = Math.max(1, Math.round(this.criticalTotalDamage * 0.35));
                const dmg2 = Math.max(1, this.criticalTotalDamage - dmg1);
                target?.takeCriticalHit?.(dmg2, this.player, {
                    beat: 2,
                    keepAlive: false,
                    region: "upperTorso",
                    severity: 1.85,
                    hitDirection: hitDir,
                    knockback: 14.0,
                });
                game.hitstopTimer = 0.09;
                shakeCamera(0.7, { duration: 0.5 }); // AIGEN
            }

            if (this.criticalTimer >= this.criticalDuration + 0.08) {
                this.endCritical();
            }
            return vel;
        }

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

        // Always tick parry cooldown (full stateDuration even if recovery is cancelled early)
        if (this.parryCooldown > 0) {
            this.parryCooldown = Math.max(0, this.parryCooldown - dt);
        }

        // Update parry state (buffer & move-cancel windows without reducing stateDuration cooldown)
        if (this.isParrying) {
            this.parryTimer += dt;
            const duration = this.parryData?.stateDuration ?? 0.52;
            const moveCancel = this.parryData?.moveCancelStart ?? duration;

            if (this.parryTimer >= moveCancel) {
                if (this.parryBufferedAction === "light") {
                    this.endParry();
                    this.controls.tryLightAttack();
                    return vel;
                }
                if (this.parryBufferedAction === "heavy") {
                    this.endParry();
                    this.controls.tryHeavyAttack();
                    return vel;
                }
                if (moveDir && (moveDir.x !== 0 || moveDir.z !== 0) && this.parryBufferedAction !== "parry") {
                    this.endParry();
                    return vel;
                }
            }

            if (this.parryTimer >= duration) {
                const wantReParry = this.parryBufferedAction === "parry";
                this.endParry();
                if (wantReParry && this.parryCooldown <= 0) {
                    this.controls.tryParry();
                }
            }
            return vel;
        }

        if (!this.isAttacking || !this.currentStep) {
            this._setDebugBoxVisible(false);
            return vel;
        }

        this.stateTimer += dt;
        const step = this.currentStep;
        if (step.windup && this.stateTimer >= step.windup.duration) this._endWindup(); // AIGEN

        /** AIMOD
         * prompt: the player can keep steering an attack on the fly, like Dark Souls 3, until it commits just before the swing
         * Aim tracking during wind-up (face lock-on target if locked, else movement input)
         */
        const lungeStart = step.lungeStart ?? 0.06;
        const commitTime = Math.max(0.12, (step.activeStart ?? 0.16) - (this.controls.config?.combat?.aimCommitLead ?? 0.04));
        if (this.stateTimer < Math.max(lungeStart, commitTime)) {
            const lockTarget = this.controls.cameraController?.lockTarget;
            if (lockTarget && !lockTarget.destroyed && !lockTarget.isDead && this.player.model) {
                const p = this.player.model.getPosition();
                const t = lockTarget.getPosition();
                const targetYaw = Math.atan2(t.x - p.x, t.z - p.z);
                this.controls.rotateToward(targetYaw, dt, 18);
            } else if (step.ranged) { // AIGEN: a shot goes where the camera looks
                const ahead = this._getCameraDirection();
                this.controls.rotateToward(Math.atan2(ahead.x, ahead.z), dt, 18);
            } else if (moveDir && (moveDir.x !== 0 || moveDir.z !== 0)) {
                const targetYaw = Math.atan2(moveDir.x, moveDir.z);
                this.controls.rotateToward(targetYaw, dt, 14);
            }
        }

        // AIGEN: a shot has no blade, no step forward and no i-frames
        if (step.ranged) {
            this._updateShot(step, moveDir);
            return vel;
        }

        /** AIMOD
         * prompt 1: the step forward the player makes on every hit is shorter
         * prompt 2: half was too short, make the distance 0.75 and faster
         * Forward lunge step + smooth trail. In config.json, attackStepScale is the share of the move's own distance and
         * attackStepTime the share of its own time. The trail fades faster too, so the distance stays exact.
         */
        const stepScale = this.controls.config?.combat?.attackStepScale ?? 1;
        const stepTime = this.controls.config?.combat?.attackStepTime ?? 1;
        const lungeDuration = Math.max(0.001, (step.lungeDuration ?? 0.24) * stepTime);
        const lungeEnd = lungeStart + lungeDuration;
        const yaw = this.controls.facingYaw ?? this.player.model?.root?.rotation?.y ?? 0;
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);

        if (this.stateTimer >= lungeStart && this.stateTimer <= lungeEnd) {
            const progress = (this.stateTimer - lungeStart) / lungeDuration;
            const speed = (step.lungeSpeed ?? 5.5) * (stepScale / stepTime) * (1 - progress * 0.35);
            this.attackTrail.x = fwdX * speed;
            this.attackTrail.z = fwdZ * speed;
        } else {
            const decay = Math.exp((-this.trailDecay / stepTime) * dt);
            this.attackTrail.x *= decay;
            this.attackTrail.z *= decay;
        }

        vel.x = this.attackTrail.x;
        vel.z = this.attackTrail.z;

        /** AIMOD
         * prompt: fewer i-frames while attacking: only in the middle of the swing, not from its start to its end
         * swingIFrameShare in config.json is the share of the damage window they cover, centred on its middle. A move's own iFrameStart / iFrameEnd win (shield bash).
         */
        const activeStart = step.activeStart ?? 0.16;
        const activeEnd = step.activeEnd ?? 0.36;
        const comboWindowStart = step.comboWindowStart ?? 0.68;
        const iFrameMargin = (activeEnd - activeStart) * (1 - (this.controls.config?.combat?.swingIFrameShare ?? 0.5)) / 2;
        const attackIFrameStart = step.iFrameStart ?? activeStart + iFrameMargin;
        const attackIFrameEnd = step.iFrameEnd ?? activeEnd - iFrameMargin;
        this.player.invulnerable =
            !step.punch && // AIMOD: punches give no i-frames
            this.stateTimer >= attackIFrameStart &&
            this.stateTimer <= attackIFrameEnd;

        const isActive =
            this.stateTimer >= activeStart &&
            this.stateTimer <= activeEnd;

        
        /** AIMOD
         * prompt 1: one whoosh per attack
         * prompt 2: it started when the blade was already in front of the player, so it came late; it now starts early enough to be loudest as the blade passes
         */
        const untilSwing = activeStart + (activeEnd - activeStart) / 3 - this.stateTimer;
        const swing = [step, this.getRightWeapon(), this.isHeavy, this.player.isTwoHanding];
        if (this._swingSoundToken !== this._attackToken && untilSwing <= playerSwingLead(...swing)) {
            this._swingSoundToken = this._attackToken;
            playPlayerSwing(...swing, Math.max(0, untilSwing));
        }

        if (isActive) {
            this._checkBladeHitbox(step);
            // AIGEN: prompt: the greatsword's heavy attack also shakes the camera when it hits nothing; a hit's own shake is stronger and wins
            if (this.isHeavy && this._swingShakeToken !== this._attackToken && this.stateTimer >= (activeStart + activeEnd) / 2 && hitsWithHeavyBlade(this.player)) {
                this._swingShakeToken = this._attackToken;
                shakeCamera(0.35);
            }
        } else {
            this._hasPrevBlade = false;
            this._setDebugBoxVisible(false);
        }

        // AIGEN: punches and shield bashes don't use the blade
        const bladed = this.getRightWeapon();
        if (bladed && !step.punch && !step.bash && !step.hitbox) {
            if (isActive) this._trail.sample(this.player.model, bladed.hitbox); // AIGEN: prompt: weapon trails
            this._bladeGround.update(this.player.model, { ...bladed.hitbox, weight: bladed.weight }, { activeStart, activeEnd }, this.stateTimer, dt);
        }

        // Combo chain window
        const comboWindowEnd = step.comboWindowEnd ?? 1.45;
        if (this.comboBuffered && this.stateTimer >= comboWindowStart) {
            const input = this.bufferedInput;
            this.comboBuffered = false;
            this.bufferedInput = null; // AIMOD: "light" | "heavy" | "left"

            const weapon = this.getRightWeapon();
            const heavy = weapon?.getHeavyAttack?.(this.player.isTwoHanding) ?? weapon?.heavyAttack;
            const combo = weapon?.getCombo?.(this.player.isTwoHanding) ?? weapon?.combo;
            if (input === "left" || !weapon) {
                // AIGEN: buffered punches
                const leftBusy = input === "left" && !this._isLeftHandFree(); // AIMOD: a crossbow keeps it busy too
                if (!leftBusy && this._startUnarmed(input)) {
                    return vel;
                }
            } else if (input === "heavy" && heavy) {
                if (this.startStep(heavy, true)) {
                    return vel;
                }
            } else if (Array.isArray(combo) && combo.length > 0) {
                // AIMOD: a light attack buffered during a punch or bash starts the sword combo from the beginning (1H or 2H)
                const nextIndex = !step.punch && !step.bash && this.stateTimer <= comboWindowEnd
                    ? (this.comboIndex + 1) % combo.length
                    : 0;
                const nextStep = weapon.getComboStep(nextIndex, this.player.isTwoHanding);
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

        // AIMOD: end a move whose clip runs on long after it's over
        if (step.endsAtDuration && this.stateTimer >= step.stateDuration) {
            this.endAttack();
            return vel;
        }

        // Safety fallback if clip had no onFinished callback
        if (this.stateTimer >= 3.0) {
            this.endAttack();
        }

        return vel;
    }

    // AIGEN: level, along the camera's view
    _getCameraDirection() {
        const yaw = this.controls.facingYaw;
        return this.controls.cameraController?.getForward?.() ?? new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    }

    /** AIGEN
     * prompt: the bolt flies to the point under the crosshair
     * @returns {THREE.Vector3} the nearest wall or body straight ahead of his eyes, or the point at the end of the range
     */
    getAimPoint(range) {
        const { cameraController } = this.controls;
        const direction = cameraController.getAimDirection();
        const start = cameraController.getAimPosition();
        const end = start.clone().addScaledVector(direction, range);
        const wall = game.Physics?.raycast(start, direction, range, this.player.model, THROUGH) ?? null;
        let nearest = wall ? wall.distance : range;
        for (const rig of HurtboxRegistry.rigs) {
            if (!rig.enabled || rig.owner === this.player || rig.owner?.isDead || rig.owner?.state === STATES.DEAD) continue;
            const { position } = rig.model.root;
            const along = THREE.MathUtils.clamp(position.clone().sub(start).dot(direction), 0, range);
            if (position.distanceToSquared(start.clone().addScaledVector(direction, along)) > 36) continue;
            const body = rig.intersectFirst(start, end);
            if (!body || body.along >= nearest) continue;
            nearest = body.along;
        }
        return start.addScaledVector(direction, nearest);
    }

    /** AIGEN
     * prompt: the bolt leaves once, when the string lets go; afterwards moving on or the end of the clip ends the shot
     */
    _updateShot(step, moveDir) {
        this.player.invulnerable = false;
        if (this._shotToken !== this._attackToken && this.stateTimer >= step.activeStart) {
            this._shotToken = this._attackToken;
            this._fireBolt(step);
        }
        const moving = moveDir && (moveDir.x !== 0 || moveDir.z !== 0);
        // while aiming the arms stay up, so he charges again as soon as the kick is over
        if (((moving || this.controls.aiming) && this.stateTimer >= step.moveCancelStart) || this.stateTimer >= step.stateDuration) this.endAttack();
    }

    /** AIGEN
     * prompt 1: the bolt flies from the muzzle to the locked-on enemy's chest, or level where the camera looks
     * prompt 2: while aiming, to the point under the crosshair
     * It also checks the way from Orin's chest to the muzzle, so he can't shoot through a thin wall or past an enemy right in front of him.
     */
    _fireBolt({ item, hand, ranged }) {
        const { inventory, model, stats } = this.player;
        const scene = game.Scene?.currentScene;
        if (!scene || this.getActiveCrossbow()?.item !== item) return; // put away in the menu meanwhile
        if (this.controls.aiming) this.controls.updateAimPose(0); // the arms point at the crosshair only once a frame has been drawn
        model.root.updateMatrixWorld(true);
        const bone = model.getBone(hand === "leftHand" ? "LeftHand" : "RightHand");
        const muzzle = new THREE.Vector3(...(hand === "leftHand" ? ranged.leftMuzzle : ranged.muzzle)).applyMatrix4(bone.matrixWorld);
        const chest = model.getBone("UpperTorso").getWorldPosition(new THREE.Vector3());
        chest.y += 0.25;

        let start = muzzle;
        let from = chest;
        let direction = this._getCameraDirection();
        const target = this.controls.cameraController?.lockTarget;
        if (this.controls.aiming) {
            const { cameraController } = this.controls;
            const eyes = cameraController.getAimPosition();
            const ahead = cameraController.getAimDirection();
            const point = this.getAimPoint(ranged.range);
            if (point.distanceTo(eyes) < muzzle.clone().sub(eyes).dot(ahead) + 0.3) {
                // AIGEN: closer than the tip of the crossbow: the bolt goes straight along the crosshair, or it would hit the chest below it
                start = eyes;
                from = null;
                direction = ahead;
            } else {
                direction = point.sub(muzzle);
            }
        } else if (target && !target.destroyed && !target.isDead) {
            // the point the lock-on reticle marks
            const aim = target.getBone?.("UpperTorso")?.getWorldPosition(new THREE.Vector3());
            const point = aim ? aim.setY(aim.y + 0.25) : target.getPosition().clone().setY(target.getPosition().y + (target.lockHeightOffset ?? 1.15));
            if (point.distanceTo(chest) < muzzle.distanceTo(chest) + 0.3) start = chest; // the muzzle is already in or behind him
            direction = point.sub(start);
        }

        inventory.removeItem(ranged.ammoId, 1);
        item.loaded = false;
        const { damage, poiseDamage } = this._getBaseHit(item.ranged.shot, item);
        new Bolt(scene, start, direction, {
            speed: ranged.speed, range: ranged.range, radius: ranged.radius, damage, poiseDamage, team: "player", owner: this.player, from,
            headshotMultiplier: ranged.headshotMultiplier, bossHeadshotMultiplier: ranged.bossHeadshotMultiplier,
        });
        playSfx("crossbowShoot");
        shakeCamera(0.12, { duration: 0.2 });
        game.Event?.fire("inventory:changed", { itemId: item.id }); // the HUD dims the bolts
    }

    /** AIMOD
     * prompt: one damage formula for blades and bolts: the weapon, the Strength / Dexterity bonus and the move
     */
    _getBaseHit(step, weapon) {
        const base = (step.baseDamage ?? (weapon ? weapon.getAttack() : 14))
            + (step.flatDamage ? 0 : this.player.inventory.getAttackBonus(this.player.stats.levels, weapon)); // AIMOD: flat bash damage
        const poise = step.basePoiseDamage ?? (weapon ? weapon.getPoiseDamage() : 8);
        return {
            damage: base * (step.damageMultiplier ?? 1.0),
            poiseDamage: Math.round(poise * (step.poiseDamageMultiplier ?? 1.0)),
        };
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

        this._applyHits(hits, step, weapon);

        // AIGEN: the blade goes first; from mid-swing, also cover the space it passes over at point-blank range
        const midSwing = ((step.activeStart ?? 0.16) + (step.activeEnd ?? 0.36)) / 2;
        if (this.stateTimer >= midSwing) {
            const height = this.controls.config?.model?.height ?? 1.8;
            const yaw = this.controls.facingYaw ?? model.root.rotation.y ?? 0;
            this._applyHits(this._closeRange.query(model.getPosition(), yaw, height, this.player), step, weapon);
        }

        this._prevBase.copy(this._currBase);
        this._prevTip.copy(this._currTip);
    }

    /** AIGEN
     * prompt: share one damage path between the blade and close-range queries so a target is hit once per swing
     */
    _applyHits(hits, step, weapon) {
        const base = this._getBaseHit(step, weapon); // AIMOD: shared with the crossbow
        for (const hit of hits) {
            const owner = hit.owner;
            if (!owner || this.hitTargets.has(owner)) continue;
            if (typeof owner.takeDamage === "function") {
                this.hitTargets.add(owner);
                const damage = Math.round(base.damage * (hit.damageMultiplier ?? 1.0)); // AIMOD
                const { poiseDamage } = base; // AIMOD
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
                // AIGEN: prompt: heavy weapons shake the camera when they hit; strong attacks and bashes of the others only a little
                if (hitsWithHeavyBlade(this.player)) shakeCamera(this.isHeavy ? 0.6 : 0.42);
                else if (this.isHeavy) shakeCamera(0.2, { duration: 0.25 });
            }
        }
    }

    _updateDebugBladeBox(base, tip, radius) {
        const debugEnabled = Boolean(game?.Debug?.enabled && game?.Debug?.showWireframe !== false);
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
        if (!visible) this._closeRange.hide(); // AIGEN
        if (this._debugBoxMesh) {
            this._debugBoxMesh.visible = visible;
        }
    }
}
