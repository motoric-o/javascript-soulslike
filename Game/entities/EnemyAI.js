/** AIGEN
 * Stamina-gated Souls-like Enemy AI controller:
 * - States: idle | chase | strafe | attack | recover | stagger | stunned | dead
 * - Per-tick stamina regen; a winded enemy backs off until mostly recovered
 * - Swept RightHand blade hitbox querying HurtboxRegistry against the player
 * - 2-pass Rapier CharacterController movement + gravity + knockback
 */
import * as THREE from "three";
import { HurtboxRegistry } from "../combat/HurtboxRig.js";
import { game } from "../scripts/Game.js";
import { ACT_STATES, STATES } from "./Character.js";
import { endsOnPose } from "./clipEnds.js"; // AIGEN
import EnemyNavigator from "./EnemyNavigator.js"; // AIGEN: navmesh path following
import { getLedgePush, limitToGround, moveAcrossGround, slideCharacter } from "./groundChecks.js"; // AIGEN: ledge checks
import { CLIMBER_GAP, LadderClimber, RUNG, STAND_BOTTOM, STAND_TOP } from "./ladderClimb.js"; // AIGEN: shared ladder climbing
import { ENEMY_WAIT, REGEN_ON_LADDER } from "../data/ladderCombat.js"; // AIGEN: enemy ladder combat
import { KNOCKDOWNS } from "../combat/knockdowns.js"; // AIGEN: enemy ladder fall landing
import { applyLocomotionRate, getCurrentRate } from "./locomotionRate.js"; // AIGEN: feet match the ground
import CloseRangeHitbox from "../combat/closeRange.js"; // AIGEN: point-blank hits
import BladeGround from "../combat/BladeGround.js"; // AIGEN: a blade hitting the ground
import Bolt from "../combat/Bolt.js"; // AIGEN
import { getReloadDraw, RELOAD_TIMES } from "../combat/crossbowClips.js"; // AIGEN
import Shockwave from "../combat/Shockwave.js"; // AIGEN: rings sent out by slams
import { darkBlast, groundImpact } from "../vfx/ParticlePresets.js"; // AIGEN
import WeaponTrail from "../vfx/WeaponTrail.js"; // AIGEN
import { shakeCamera } from "../scripts/camera/CameraShake.js"; // AIGEN
import { grabSlam } from "../combat/grabSlam.js"; // AIGEN
import { isDodge, enemySwingLead, playAttackVoice, playEnemyDodge, playEnemyGrab, playEnemySwing, playGetUp, playSfx } from "../audio/SoundFX.js"; // AIGEN: swing, grab and warning sounds

const GRAB_FX = Object.freeze({ darkBlast }); // AIGEN: effects a grab hit can name in its fx field

// AIGEN: enemies with a crossbow
const AIM_READY = THREE.MathUtils.degToRad(10); // he starts to shoot once the player is this close to straight ahead
const AIM_SPREAD = THREE.MathUtils.degToRad(10); // how far the bolt may leave from where he faces, so a roll to the side beats it
const RELOAD_CLIP = "CrossbowReload_Arms";

// AIGEN: see EnemyAI.updateLegTurn()
const MAX_LEG_TURN = THREE.MathUtils.degToRad(75); // how far the hips and legs turn away from where he faces
const LEG_TURN_RATE = THREE.MathUtils.degToRad(300); // per second, or the hips snap around when he changes between backing off and circling
const CHEST_SHARE = 0.3; // how much of that the chest turns too

// AIGEN: enemy ladder navigation (Phase 3)
const LADDER_HEIGHT_DIFF = 2.5; // metres vertical gap that triggers ladder use
const LADDER_LEVEL_TOL = 1.5; // metres between a floor and a ladder end
const LADDER_MAX_DIST = 15; // metres from the enemy to the ladder's near end
const LADDER_DECIDE_INTERVAL = 0.5; // seconds between re-picking a ladder
const LADDER_MOUNT_DIST = 0.9; // metres from stand spot to start mounting
const LADDER_WAIT_DIST = 2.0; // metres back from the stand spot when waiting for room
const LADDER_TOP_CLEAR = 7; // rungs the player must be below the top before an enemy mounts from above
const RETURN_HOME_LADDER_TIMEOUT = 25; // seconds before resetting an enemy that hasn't reached home
const RETURN_HOME_RESET_DIST = 20; // metres player must be away for the 25 s reset
// AIGEN: enemy ladder combat (Phase 4)
const LADDER_REACH_MIN = 1.6; // metres vertical root gap
const LADDER_REACH_MAX = (CLIMBER_GAP + 0.2) * RUNG; // AIMOD: he comes as close as two climbers can; from one rung further away fist and boot miss
const LADDER_REACH_SIDE = 0.6; // AIGEN: metres sideways; somebody standing further from the ladder than that can't be hit from it
const LADDER_LANDING = 0.6; // Knockdown_Launch clip time just before back impact

export const AI_STATES = Object.freeze({
    IDLE: "idle",
    CHASE: "chase",
    STRAFE: "strafe",
    CIRCLE_WAIT: "circle_wait",
    PIVOT: "pivot", // AIGEN: standing still for a moment to turn around before a swing
    RETURN_HOME: "return_home", // AIGEN: walking back to spawnPos after the player left leash range
    ATTACK: "attack",
    RECOVER: "recover",
    STAGGER: "stagger",
    STUNNED: "stunned",
    CRITICAL_VICTIM: "critical_victim",
    GET_UP: "get_up", // AIGEN: rising from the ground after a riposte or backstab that left it alive
    SCRIPTED: "scripted", // AIGEN: playing a boss intro or phase change
    GRABBING: "grabbing", // AIGEN: holding the player and playing the paired clip
    CLIMBING: "climbing", // AIGEN: climbing a ladder with LadderClimber
    DEAD: "dead",
});

export default class EnemyAI {
    constructor(enemy, config) {
        this.enemy = enemy;
        this.weaponMode = config.ranged ? "ranged" : "melee"; // AIGEN: which weapon he holds; everyone without a second one is always "melee"
        this.applyConfig(config); // AIMOD: shared with health phases

        this.aiState = AI_STATES.IDLE;
        this.coordinator = null;
        /** AIGEN
         * prompt: guards face a set direction, patrols walk [post, ...points] back and forth, and the post leash can be set per enemy
         */
        this.idleYaw = enemy.spawnYaw ?? 0;
        this.facingYaw = this.idleYaw;
        enemy.model?.setRotation(0, this.idleYaw, 0);
        const post = enemy.spawnPos;
        this.route = [new THREE.Vector3(post.x, post.y, post.z)];
        for (const point of enemy.patrol ?? []) this.route.push(new THREE.Vector3(point[0], post.y, point[1])); // #AI GEN - Prompt: store patrol waypoints as THREE.Vector3 so Navigation.findPath(from, to) can call to.clone()
        this.leanPitch = 0;
        this.leanRoll = 0;
        this.headYawOffset = 0;
        this._legTurn = { target: 0, yaw: 0, chest: 0, backwards: false, bones: null, applied: false }; // AIGEN: see updateLegTurn()
        this._headBone = null;
        this._headQuat = new THREE.Quaternion();
        this._lastBaseHeadQuat = new THREE.Quaternion();
        this._lastOutputHeadQuat = new THREE.Quaternion();
        this._hasHeadQuatHistory = false;
        this.verticalVelocity = 0;
        this.knockback = new THREE.Vector3();

        this.stateTimer = 0;
        this.attackCooldownTimer = 0;
        /** AIMOD
         * prompt: enemies walk home around walls with smoothed velocity and never visibly teleport
         */
        this.navigator = new EnemyNavigator();
        this.moveVel = { x: 0, z: 0 }; // smoothed walking velocity
        this._tickDt = 0; // AIGEN: length of the current tick, for the leg speed
        this.edgeBlocked = false; // AIGEN: a ledge stopped last tick's movement completely
        this._closeRange = new CloseRangeHitbox(); // AIGEN
        this._windupAction = null; // AIGEN
        this.guard = config.guard ?? null; // AIGEN: shield guard settings; enemies without it behave exactly as before
        this.guardUp = false;
        this._blockTimes = [];
        this.bashPending = false;
        this._frustum = new THREE.Frustum();
        this._viewMatrix = new THREE.Matrix4();
        this._viewSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
        this._resetBehaviour(); // AIGEN: stamina, stance and strafe state

        // Attack execution state
        this.currentMoveIndex = 0;
        this.currentMove = null;
        this.attackTimer = 0;
        this.attackTrail = { x: 0, z: 0 };
        this.hitTargets = new Set();
        this._hasPrevBlade = false;
        this._hitWindow = null; // AIGEN: the open entry of the move's hitWindows, or null
        /** AIMOD
         * prompt: a move can have several hitboxes (both hands), each with its own previous position and debug wireframe
         */
        this._bladeGround = new BladeGround(); // AIGEN
        this._trail = new WeaponTrail(); // AIGEN
        this._wind = new WeaponTrail(); // AIGEN: the streak of a grab's strike
        this._blades = []; // one { prevBase, prevTip, currBase, currTip, mesh } per hitbox slot
        this._swingDir = new THREE.Vector3();
        /** AIGEN
         * prompt: state for combos that react to a landed hit, repeat limits, held attacks and rear attacks
         */
        this._moveLanded = false; // the current move hit the player and left them staggered
        this._moveDowned = false; // AIGEN: the current move knocked the player down
        this._comboUses = new Map(); // move id -> times used in this combo
        this._holdAction = null;
        this._holdLeft = 0;
        this._holdDone = true;
        this._holdLength = 0;
        this._lift = 0; // AIGEN: metres above the ground during a leap
        this._dodging = false; // AIGEN: in the i-frames of its own roll
        this._faceYaw = null; // AIGEN: the direction of a roll with a faceAngle
        this._openFor = 0; // AIGEN: seconds the opening after its own attack has lasted
        this._seenSwing = null; // AIGEN: the player's swing it already chose to dodge or not
        this._lastHoldLength = null;
        this._guaranteedChain = false;
        this._rearRolled = false; // the rear move's chance was already rolled for this turn
        this._playerPos = { x: 0, z: 0 }; // AIGEN: the player's position and smoothed velocity, so a follow-up can aim a little ahead
        this._playerVel = { x: 0, z: 0 };
        this._hasPlayerPos = false;
        this._player = null; // AIGEN: who the bolts are for
        this._grab = null; // AIGEN: { target, hits, next, time, duration, recovery } while holding the player
        this._playerDown = false; // AIGEN: the player is held or getting up, so nobody starts an attack
        this.climb = null; // AIGEN: active LadderClimber while in CLIMBING
        this._climbMode = "chase"; // AIGEN: "chase" | "home"
        this._ladderGoal = null; // AIGEN: { ladder, end, mode } while approaching a ladder
        this._ladderDecideTimer = 0; // AIGEN
        this._returnHomeTimer = 0; // AIGEN: fallback timer in RETURN_HOME
        this._ladderPoint = new THREE.Vector3(); // AIGEN
        this._ladderWait = new THREE.Vector3(); // AIGEN
        this._ladderAttackWait = 0; // AIGEN: cooldown between enemy ladder strikes
        this._inLadderReach = false; // AIGEN
        this._ladderImpacts = null; // AIGEN: bounce thuds after landing from a ladder fall
        this._ladderLandTime = 0; // AIGEN

        // Debug blade wireframes live in this._blades
        this._tmpMid = new THREE.Vector3();
        this._tmpDir = new THREE.Vector3();
        this._tmpQuat = new THREE.Quaternion();
        this._legQuat = new THREE.Quaternion(); // AIGEN
        this._yAxis = new THREE.Vector3(0, 1, 0);
    }

    /** AIMOD
     * prompt: read everything the AI takes from its config in one place, so a health phase can swap the config in the middle of a fight
     */
    applyConfig(config, damageScale = 1) {
        this.config = config;
        this.aiCfg = config.ai ?? {};
        this.behavior = config.behavior ?? {};
        this.anims = config.animations ?? { idle: "Idle", walk: "Walk", jog: "Jog" };
        this.attacks = config.attacks ?? [];
        const known = this.attackMap; // AIGEN: the last phase's moves
        this.attackMap = new Map(this.attacks.map((m) => [m.id, m]));
        this._startOnCooldown(known); // AIGEN
        // AIGEN: winded means it cannot afford its cheapest opening attack
        this.minOpenerCost = this.attacks.reduce((min, m) => (m.isOpener && !m.harmless && m.rearAngle == null ? Math.min(min, m.staminaCost ?? 20) : min), Infinity); // AIMOD: rear moves and rolls are left out
        this.damageScale = damageScale;
        this.nextOpener = null; // the planned move may not exist in the new phase
    }

    /** AIGEN
     * prompt: a move with a startCooldown can't open an attack right away in a new fight, or in the health phase that adds it
     * @param {Map} [known] Moves it already had; their cooldowns stay as they are
     */
    _startOnCooldown(known = null) {
        if (!this._moveCooldowns) return; // still in the constructor: _resetBehaviour() calls this again
        for (const move of this.attacks) {
            if (move.startCooldown > 0 && !known?.has(move.id)) this._moveCooldowns.set(move.id, move.startCooldown);
        }
    }

    /** AIGEN
     * prompt: start the next health phase once HP is at or below its line: new config, full stamina and posture, then the transition clip
     * Checked each tick after the locked states, so a stun, riposte or get-up always finishes first.
     * returns true when a phase started
     */
    _tryPhaseChange() {
        const enemy = this.enemy;
        const next = enemy.baseConfig?.phases?.[enemy.phaseIndex + 1];
        if (!next || enemy.health > next.at * enemy.stats.maxHealth) return false;
        if (this.aiState === AI_STATES.IDLE || this.aiState === AI_STATES.RETURN_HOME) return false;

        const wasAttacking = this.aiState === AI_STATES.ATTACK;
        this._cancelAttack();
        enemy.setPhase(enemy.phaseIndex + 1);
        enemy.stamina = enemy.stats.maxStamina;
        enemy.staminaExhausted = false;
        this.winded = false;
        enemy.posture = enemy.stats.maxPosture ?? 95;

        if (next.transition) {
            this.playScripted(next.transition);
        } else if (wasAttacking) {
            this.aiState = AI_STATES.RECOVER;
            this.stateTimer = 0.25;
            enemy.setState(STATES.IDLE);
            this._playIdle(0.2); // AIGEN: cut off in the middle of an attack, so this one does blend
        }
        enemy.encounter?.notePhase(enemy.phaseIndex);
        return true;
    }

    _playAnim(clipName, fadeIn = 0.16) {
        const model = this.enemy.model;
        if (!model || !clipName) return;
        if (model.hasAnimation(clipName)) {
            model.play(clipName, fadeIn);
        }
    }

    /** AIGEN
     * prompt: raise or lower the shield guard; lowering stops the Block_Upper overlay so it never plays over an attack or stagger clip
     */
    _setGuardUp(up) {
        if (!this.guard || this.guardUp === up) return;
        this.guardUp = up;
        if (!up) this.enemy.model?.stopOverlay?.("upper", 0.1);
    }

    /** AIGEN
     * prompt: guard stance follows the player's rule: the whole ShieldBlock clip when standing still, Block_Upper over _NoLeftArm locomotion when moving
     */
    _updateGuard() {
        if (!this.guard) return;
        const chasing = this.aiState === AI_STATES.CHASE && this.chargeTimer <= 0;
        const stance = chasing || this.aiState === AI_STATES.STRAFE || this.aiState === AI_STATES.CIRCLE_WAIT;
        this._setGuardUp(stance && !this.winded && this.enemy.state !== STATES.DEAD);
    }

    _guardedMove(baseClip) {
        const model = this.enemy.model;
        const masked = `${baseClip}_NoLeftArm`;
        if (!this.guardUp || !model?.hasAnimation(masked) || !model.hasAnimation("Block_Upper")) return baseClip;
        if (model.overlays.get("upper")?.name !== "Block_Upper") model.playOverlay("upper", "Block_Upper", { fadeTime: 0.15, loop: true });
        return masked;
    }

    /** AIGEN
     * prompt 1: guards and bandits hold the crossbow up with the right arm while they stand, walk, patrol and jog
     * prompt 2: they charge it with both arms after a shot, over the same legs
     */
    _carriedMove(baseClip) {
        const model = this.enemy.model;
        if (this._startReload(`${baseClip}_NoArms`)) return `${baseClip}_NoArms`;
        const masked = `${baseClip}_NoRightArm`;
        const arm = `${this.config.ranged?.idleClip}_RightArm`;
        if (this.weaponMode !== "ranged" || !model?.hasAnimation(masked) || !model.hasAnimation(arm)) return this._guardedMove(baseClip);
        if (model.overlays.get("upper")?.name !== arm) model.playOverlay("upper", arm, { fadeTime: 0.15, loop: true });
        return masked;
    }

    /** AIGEN: the arm belongs to the clip that starts now. It breaks off a charge, too */
    _dropCarry(fadeTime = 0.1) {
        if (!this.config.ranged) return;
        this._reload = null;
        this.enemy.model?.stopOverlay?.("upper", fadeTime);
    }

    /** AIGEN
     * prompt: guards and bandits play the player's reload animation after a shot, standing or walking
     * It starts together with the clip under it, or both would move the arms. Broken off before the bolt is in, it starts over.
     * @param {string} under the clip without arms that has to play under it
     * @returns {boolean} true while he charges, so that clip has to play
     */
    _startReload(under) {
        if (this._reload) return true;
        const free = this.aiState !== AI_STATES.ATTACK && this.aiState !== AI_STATES.STAGGER && this.aiState !== AI_STATES.STUNNED && this.aiState !== AI_STATES.CRITICAL_VICTIM && this.aiState !== AI_STATES.DEAD;
        const model = this.enemy.model;
        if (this.weaponMode !== "ranged" || this._loaded || !free || !model?.hasAnimation(RELOAD_CLIP) || !model.hasAnimation(under)) return false;
        model.playOverlay("upper", RELOAD_CLIP, { fadeTime: 0.2, loop: false });
        const { action } = model.overlays.get("upper");
        const length = action.getClip().duration;
        this._reload = { time: 0, length, rate: length / this.config.ranged.reloadTime };
        action.timeScale = this._reload.rate;
        return true;
    }

    /** AIGEN: the idle of the weapon he holds. */
    _idleClip() {
        const { ranged } = this.config;
        return this.weaponMode === "ranged" && this.enemy.model?.hasAnimation(ranged.idleClip) ? ranged.idleClip : this.anims.idle ?? "Idle";
    }

    _playIdle(fadeIn = 0.18) {
        const model = this.enemy.model;
        if (this.guardUp && model?.hasAnimation("ShieldBlock")) {
            model.stopOverlay("upper", fadeIn);
            model.play("ShieldBlock", fadeIn);
            return;
        }
        // AIGEN: charging the crossbow. The arms need the same blend as the clip under them
        const under = `${this._idleClip()}_NoArms`;
        if (this._startReload(under)) {
            this._playAnim(under, Math.max(fadeIn, 0.2));
            return;
        }
        this._dropCarry(fadeIn); // AIGEN
        this._playAnim(this._idleClip(), fadeIn); // AIMOD: + the crossbow's
    }

    /** AIGEN
     * prompt: no blend when the next state is the idle: the recoveries already end on it, and the blend made some of them twitch
     * The last clip plays to its real end (attacks stop counting a little earlier, at stateDuration), then the idle takes over at once.
     * A clip that ends in another pose still blends, like the shared stagger on a boss with his own idle.
     * @returns {boolean} true while the last clip is still playing
     */
    _settleIdle(fadeIn = 0.2) {
        const model = this.enemy.model;
        const last = model?.currentAction;
        const idle = model?.actions.get(this._idleClip()); // AIMOD
        if (this.guardUp || !last || !idle || last === idle || !last.clampWhenFinished || !endsOnPose(last.getClip(), idle.getClip())) {
            this._playIdle(fadeIn);
            return false;
        }
        if (last.time < last.getClip().duration - 0.001) return true;
        this._playIdle(0.001); // a fade of exactly 0 has no weight on its first frame
        return false;
    }
    _playWalk(fadeIn = 0.16) {
        const model = this.enemy.model;
        const walkClip = this.anims.walk ?? "Walk";
        const jogClip = this.anims.jog ?? "Jog";
        const previousRate = getCurrentRate(model); // AIGEN
        if (model?.hasAnimation(walkClip)) model.play(this._carriedMove(walkClip), fadeIn); // AIMOD: was _guardedMove
        else if (model?.hasAnimation(jogClip)) model.play(this._carriedMove(jogClip), fadeIn); // AIMOD
        else this._playIdle(fadeIn);
        this._matchLegSpeed(previousRate); // AIGEN
    }

    _playJog(fadeIn = 0.15) {
        // AIGEN: don't jog on the spot when a ledge stops the chase
        if (this.edgeBlocked && this.aiState === AI_STATES.CHASE) {
            this.enemy.setState(STATES.IDLE);
            this._playIdle(0.2);
            return;
        }
        const model = this.enemy.model;
        const jogClip = this.anims.jog ?? "Jog";
        const walkClip = this.anims.walk ?? "Walk";
        const previousRate = getCurrentRate(model); // AIGEN
        if (model?.hasAnimation(jogClip)) model.play(this._carriedMove(jogClip), fadeIn); // AIMOD: was _guardedMove
        else if (model?.hasAnimation(walkClip)) model.play(this._carriedMove(walkClip), fadeIn); // AIMOD
        else this._playIdle(fadeIn);
        this._matchLegSpeed(previousRate); // AIGEN
    }

    /** AIGEN
     * prompt: play an enemy's walk and jog at the speed it really moves, and backwards when it backs off while facing the player
     * A pivot stands still, so it gets the lowest rate.
     */
    _matchLegSpeed(previousRate) {
        const { x, z } = this.moveVel;
        const speed = Math.hypot(x, z);
        /** AIGEN
         * prompt: enemies strafe left and right without turning their bodies, which looks awkward
         * The legs turn to where he walks. Further back than sideways they turn the other way and walk backwards; the gap between the two limits keeps them from flipping.
         */
        const turn = this._legTurn;
        if (speed > 0.1) {
            const travel = Math.atan2(x, z) - this.facingYaw;
            const angle = Math.atan2(Math.sin(travel), Math.cos(travel));
            turn.backwards = Math.abs(angle) > (turn.backwards ? 85 : 105) * THREE.MathUtils.DEG2RAD;
            const legs = turn.backwards ? angle - Math.sign(angle) * Math.PI : angle;
            turn.target = Math.max(-MAX_LEG_TURN, Math.min(MAX_LEG_TURN, legs));
        } else turn.backwards = false;
        applyLocomotionRate(this.enemy.model, previousRate, {
            height: this.config.height ?? 2.2,
            speed,
            backwards: turn.backwards, // AIMOD: the same choice as the legs' turn
            dt: this._tickDt,
        });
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
        this._endClimb(); // AIGEN: release any ladder and restore size/weapons
        this._ladderImpacts = null; // AIGEN
        this.dropGrab(); // AIGEN
        if (this.config.ranged) this._setWeaponMode("ranged"); // AIGEN: every fight starts with the crossbow
        this.coordinator?.releaseToken(this.enemy, 0);
        this.aiState = AI_STATES.IDLE;
        this.facingYaw = this.idleYaw; // AIMOD: face the set direction instead of +z
        this.leanPitch = 0;
        this.leanRoll = 0;
        this.headYawOffset = 0;
        this.stateTimer = 0;
        this.attackCooldownTimer = 0;
        this._resetBehaviour(); // AIGEN: clear stamina, stance, path and walking velocity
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
        this.enemy.setWeaponGlow?.(0); // AIGEN
        this._setGuardUp(false); // AIGEN
        this._blockTimes.length = 0;
        this.bashPending = false;
        this.enemy.model?.setRotation(0, this.idleYaw, 0); // AIMOD: face the set direction instead of +z
        this._playIdle(0.1);
    }

    /** AIGEN
     * prompt: play one-shot Stagger, GuardBreak (clamped on longer stuns), and CriticalVictim/BackstabVictim clips
     */
    triggerStagger(duration = 0.45) {
        if (this.enemy.state === STATES.DEAD || this.aiState === AI_STATES.STUNNED || this.aiState === AI_STATES.GET_UP || this.aiState === AI_STATES.SCRIPTED || this.aiState === AI_STATES.GRABBING || this.aiState === AI_STATES.CLIMBING) return; // AIMOD: a rising, grabbing, scripted or climbing enemy can't be staggered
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
        if (this.enemy.state === STATES.DEAD || this.aiState === AI_STATES.CRITICAL_VICTIM || this.aiState === AI_STATES.GET_UP || this.aiState === AI_STATES.SCRIPTED || this.aiState === AI_STATES.GRABBING || this.aiState === AI_STATES.CLIMBING) return; // AIMOD: nor stunned on a ladder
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
        if (this.enemy.state === STATES.DEAD || this.aiState === AI_STATES.CLIMBING) return; // AIMOD: no critical hits on a ladder
        this._cancelAttack();
        this.coordinator?.releaseToken(this.enemy, 2.0);
        this.knockback.set(0, 0, 0);
        this.noticeTimer = 0; // AIGEN: a pending "heard something" reaction is forgotten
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
        // AIGEN: remember the type, and whether a victim clip really played, so the get-up only follows a fall
        this._victimType = type;
        this._victimClipPlayed = Boolean(clip && this.enemy.model?.hasAnimation(clip));
        if (this._victimClipPlayed) {
            this.enemy.model.playOnce(clip, 0.08);
        } else {
            this._playIdle(0.12);
        }
    }

    /** AIGEN
     * prompt: start the GET_UP state after a critical victim fall: play the matching get-up clip for its real length with the hurtboxes off
     * returns false when there is no fall or no get-up clip, so the caller takes the old path to RECOVER
     */
    _beginGetUp() {
        const model = this.enemy.model;
        const clipName = this._victimType === "backstab"
            ? (this.anims.getUpFront ?? "GetUp_Front")
            : (this.anims.getUpBack ?? "GetUp_Back");
        if (!this._victimClipPlayed || !model?.hasAnimation(clipName)) return false;

        this.aiState = AI_STATES.GET_UP;
        this._getUpDuration = model.actions.get(clipName)?.getClip?.()?.duration ?? 3.0; // AIGEN: also used to ease ladder scale back to 1
        this.stateTimer = this._getUpDuration;
        this._getUpElapsed = 0;
        this.enemy.setState(STATES.GET_UP);
        this.enemy.hurtboxRig.enabled = false; // untouchable for getUpIFrames seconds
        model.playOnce(clipName, 0.05);
        playGetUp(0, this.enemy); // AIGEN
        return true;
    }

    /** AIGEN
     * prompt: one locked state for boss intros and phase changes: the enemy plays a clip once, turns toward the player, normally can't be hit, and then fights
     * Without a duration it lasts as long as the clip, or 1.5 s when the model doesn't have the clip (it idles instead).
     */
    playScripted({ clip = null, duration = null, invulnerable = true, onEnd = null } = {}) {
        if (this.enemy.state === STATES.DEAD) return false;
        const model = this.enemy.model;
        this._endClimb(); // AIGEN
        this._cancelAttack();
        this.coordinator?.releaseToken(this.enemy, 0);
        this.knockback.set(0, 0, 0);
        this.moveVel.x = 0;
        this.moveVel.z = 0;
        this.aiState = AI_STATES.SCRIPTED;
        this.enemy.setState(STATES.IDLE);

        const hasClip = Boolean(clip && model?.hasAnimation(clip));
        if (hasClip) model.playOnce(clip, 0.2);
        else this._playIdle(0.2);
        this.stateTimer = duration ?? (hasClip ? model.actions.get(clip)?.getClip?.()?.duration : null) ?? 1.5;
        this._script = { onEnd };
        this.enemy.hurtboxRig.enabled = !invulnerable;
        return true;
    }

    /** AIGEN
     * prompt: tick the SCRIPTED state; it also finishes when the player dies, and always makes the enemy hittable again
     */
    /** AIGEN
     * prompt: end a script without a set length, like a boss waiting for its cutscene to finish
     */
    endScripted() {
        if (this.aiState === AI_STATES.SCRIPTED) this.stateTimer = 0;
    }

    _updateScripted(dt, player) {
        this.stateTimer -= dt;
        let yaw = this.facingYaw;
        if (player?.model && player.state !== STATES.DEAD) {
            const pos = this.enemy.model.getPosition();
            const target = player.model.getPosition();
            yaw = Math.atan2(target.x - pos.x, target.z - pos.z);
        }
        this._rotateToward(yaw, dt);
        this._applyPhysics(dt, { x: 0, z: 0 });
        if (this.stateTimer > 0) return;

        const script = this._script;
        this._script = null;
        this.enemy.hurtboxRig.enabled = true;
        script?.onEnd?.();
        if (this.aiState === AI_STATES.SCRIPTED) this._engage(true); // unless onEnd reset it or started another script
    }

    /** AIGEN
     * prompt: return a slowed attack clip to normal speed
     */
    _endWindup() {
        if (this._windupAction) this._windupAction.timeScale = 1;
        this._windupAction = null;
    }

    /** AIGEN
     * prompt: end a held attack and put its clip back to normal speed, so a stagger during the hold leaves nothing slowed
     */
    _endHold() {
        if (this._holdAction) this._holdAction.timeScale = 1;
        this._holdAction = null;
        this._holdLeft = 0;
        this._holdDone = true;
    }

    /** AIGEN
     * prompt: slow a held attack to a tenth of its speed for the chosen length; returns how far the attack timer may advance this tick
     */
    _tickHold(dt) {
        if (this._holdLeft <= 0 || !this._holdAction) {
            this._lastHoldLength = this._holdLength;
            this._endHold();
            return dt;
        }
        this._holdAction.timeScale = 0.1;
        this._holdLeft -= dt;
        if (this._holdLeft <= 0) {
            this._lastHoldLength = this._holdLength;
            this._endHold();
            return dt;
        }
        return dt * 0.1;
    }

    _cancelAttack() {
        if (this._speedAction) this._speedAction.timeScale = 1; // AIGEN: a stagger never leaves a sped-up clip
        this._speedAction = null;
        this._clipSpeed = 1;
        this._endWindup(); // AIGEN
        this._endHold(); // AIGEN
        this._moveLanded = false; // AIGEN
        this._moveDowned = false; // AIGEN
        this.enemy.setWeaponGlow?.(0); // AIGEN: a cancelled telegraphed swing stops glowing
        this._dropCarry(); // AIGEN
        this._setGuardUp(false); // AIGEN: stagger, stun, critical victim and death all cancel the attack first
        this._setDodging(false); // AIGEN
        this.currentMove = null;
        this.attackTimer = 0;
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;
        this.hitTargets.clear();
        this._hasPrevBlade = false;
        this._hitWindow = null; // AIGEN
        this._setDebugBladeVisible(false);
    }

    /** AIMOD
     * prompt: enemies sometimes hold back, always back off when out of stamina, keep moving, and never twitch or stand still
     */
    _resetBehaviour() {
        this.winded = false;
        this.regenDelay = 0;
        this._swapFor = 0; // AIGEN: seconds the player has been at a distance for the other weapon
        this._swapCooldown = 0; // AIGEN
        this._loaded = true; // AIGEN: a bolt is on his crossbow
        this._reload = null; // AIGEN: { time, length, rate } while he charges it
        this.stance = "press";
        this.passiveTimer = 0;
        this.chargeTimer = 0;
        this.nextOpener = null; // AIMOD: the opener this enemy is closing in to use
        this._moveCooldowns = new Map(); // AIGEN: move id -> seconds until it may open an attack again
        this._startOnCooldown(); // AIGEN
        this.sawHeal = false;
        this._sawDrink = false; // AIGEN
        this.strafeDir = Math.random() < 0.5 ? 1 : -1;
        this.strafeSwitchTimer = this._nextStrafeInterval();
        this.strafeIdealDist = 3.1;
        this.slotTimer = 0;
        this.blockedTimer = 0;
        this.hasSight = false;
        this.sightTimer = 0;
        this.moveVel.x = 0;
        this.moveVel.z = 0;
        this.navigator.reset();
        // AIGEN: group alert and patrol route start fresh at the post
        this.alertTimer = 0;
        this._victimType = null; // AIGEN: the last critical hit's type and whether its victim clip played
        this._victimClipPlayed = false;
        this._getUpElapsed = 0;
        this._ladderGoal = null; // AIGEN
        this._ladderDecideTimer = 0; // AIGEN
        this._returnHomeTimer = 0; // AIGEN
        this._script = null; // AIGEN: a reset drops a running script without calling its onEnd
        this._pivotRate = 0; // AIGEN: radians per second the current PIVOT turns at
        this._closeRollTimer = 0; // AIGEN
        this._farRollTimer = 0; // AIGEN
        this._windedFor = 0; // AIGEN: seconds it has been out of breath
        this._openerTurnLeft = Infinity; // AIGEN
        this._chainTurnLeft = Infinity; // AIGEN: radians the follow-ups of this combo may still turn in total
        this._isFollowup = false;
        this.noticeTimer = 0; // AIGEN: seconds until it reacts to a sound behind it; 0 means it heard nothing
        this.patrolIndex = 0;
        this.patrolDir = 1;
        this.patrolWalking = false;
        this.patrolWait = 2 + Math.random() * 2;
    }

    _needsStaminaRecovery() {
        return this.winded;
    }

    _updateStamina(dt) {
        const enemy = this.enemy;
        const max = enemy.stats.maxStamina;
        // AIGEN: shooting costs him nothing, so with the crossbow he only gets his breath back
        if (this.weaponMode === "ranged") {
            enemy.stamina = Math.min(max, enemy.stamina + this.aiCfg.staminaRegen * dt);
            enemy.staminaExhausted = false;
            this.winded = false;
            return;
        }
        /** AIGEN
         * prompt: being out of breath can take up to 5 seconds (windedMax), and a roll in that time doesn't drag it out
         */
        this._windedFor = this.winded ? this._windedFor + dt : 0;
        if (this._windedFor >= this.aiCfg.windedMax) {
            enemy.stamina = Math.max(enemy.stamina, max * this.aiCfg.windedRecoverFraction);
            enemy.staminaExhausted = false;
            this.winded = false;
            this.stance = "press";
        }
        if (this.aiState === AI_STATES.CLIMBING) return; // AIGEN: ladder stamina regen runs inside _updateClimb at half rate
        if (this.aiState === AI_STATES.ATTACK) {
            this.regenDelay = this.aiCfg.staminaRegenDelay;
            return;
        }
        if (this.regenDelay > 0) this.regenDelay -= dt;
        else if (this.aiState !== AI_STATES.CHASE) {
            enemy.stamina = Math.min(max, enemy.stamina + this.aiCfg.staminaRegen * dt);
        }

        if (!this.winded && (enemy.staminaExhausted || enemy.stamina < this.minOpenerCost)) {
            this.winded = true;
            this.coordinator?.releaseToken(enemy, 1.0);
        } else if (this.winded && enemy.stamina >= max * this.aiCfg.windedRecoverFraction) {
            this.winded = false;
            enemy.staminaExhausted = false;
            this.stance = "press";
        }
    }

    _decideStance(player) {
        const cfg = this.aiCfg;
        const enemy = this.enemy;
        const others = Math.min(3, this.coordinator?.getEngagedCount(enemy) ?? 0);

        let chance = cfg.pressChance * (this.behavior.aggressiveness ?? 1);
        chance -= cfg.groupPressPenalty * others;
        chance += 0.2 * (enemy.stamina / enemy.stats.maxStamina - 0.5);
        if (enemy.health < enemy.stats.maxHealth * 0.35) chance -= 0.15;
        if (player.staminaExhausted || player.state === STATES.STUNNED) chance += 0.3;

        if (Math.random() < Math.max(0.08, Math.min(0.95, chance))) {
            this.stance = "press";
            return;
        }
        this.stance = "passive";
        this.passiveTimer = (cfg.passiveMin + Math.random() * (cfg.passiveMax - cfg.passiveMin)) * (1 + 0.25 * others);
        this.strafeIdealDist = 2.9 + Math.random() * 1.0;
        if (this.coordinator?.hasWaiters(enemy)) this.coordinator.releaseToken(enemy, 1.0);
    }

    _nextStrafeInterval() {
        const base = this.aiCfg.strafeSwitchInterval ?? 2.2;
        return base * (0.55 + Math.random() * 1.1);
    }

    _updateStrafeDir(dt) {
        this.strafeSwitchTimer -= dt;
        if (this.strafeSwitchTimer > 0) return;
        this.strafeSwitchTimer = this._nextStrafeInterval();
        if (Math.random() < 0.6) this.strafeDir = -this.strafeDir;
    }

    /** AIGEN
     * prompt: start the PIVOT state, where the enemy stands still and turns to face the player in pivotTurnTime and stays locked for pivotDuration
     */
    _enterPivot(targetYaw) {
        this.aiState = AI_STATES.PIVOT;
        this.stateTimer = this.aiCfg.pivotDuration ?? 1.0;
        // constant turn speed: the angle to the player when it started takes exactly pivotTurnTime, however big it is
        const diff = Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw));
        this._pivotRate = Math.abs(diff) / Math.max(0.1, this.aiCfg.pivotTurnTime ?? 0.75);
        this.moveVel.x = 0;
        this.moveVel.z = 0;
        this.chargeTimer = 0;
        this.enemy.setState(STATES.WALK);
        this._playWalk(0.18);
    }

    _enterStrafe() {
        this.aiState = AI_STATES.STRAFE;
        this.enemy.setState(STATES.WALK);
    }

    _holdDistance(dt, vel, toX, toZ, dist, ideal, speed) {
        const inv = dist > 0.001 ? 1 / dist : 0;
        const fwdX = toX * inv;
        const fwdZ = toZ * inv;
        const radial = Math.max(-1, Math.min(1, (dist - ideal) * 0.9));
        const side = this.strafeDir * (1 - 0.55 * Math.abs(radial));

        const k = 1 - Math.exp(-7 * dt);
        this.moveVel.x += ((fwdX * radial - fwdZ * side) * speed - this.moveVel.x) * k;
        this.moveVel.z += ((fwdZ * radial + fwdX * side) * speed - this.moveVel.z) * k;
        vel.x = this.moveVel.x;
        vel.z = this.moveVel.z;

        const forward = Math.max(-1, Math.min(1, (vel.x * fwdX + vel.z * fwdZ) / speed));
        const lateral = Math.max(-1, Math.min(1, (vel.x * fwdZ - vel.z * fwdX) / speed));
        const lean = this.behavior.enableBodyLean === false ? 0 : 1;
        this._rotateToward(
            Math.atan2(toX, toZ) + lateral * 0.6 * lean,
            dt,
            null,
            forward * 0.1 * lean,
            -lateral * 0.14 * lean
        );
        this.enemy.setState(STATES.WALK);
        this._playWalk(0.18);
    }

    _flipIfBlocked(dt, wanted, moved) {
        this.blockedTimer = wanted > 0.5 && moved < wanted * 0.35 ? this.blockedTimer + dt : 0;
        if (this.blockedTimer < 0.35) return;
        this.blockedTimer = 0;
        this.slotTimer = 2.5; // keep this direction for a while instead of turning straight back to the slot
        this.strafeDir = -this.strafeDir;
        this.strafeSwitchTimer = this._nextStrafeInterval();
    }

    _updateSight(dt, enemyPos, playerPos, playerModel) {
        this.sightTimer -= dt;
        if (this.sightTimer > 0) return;
        this.sightTimer = 0.2;
        this.hasSight = this._hasLineOfSight(enemyPos, playerPos, playerModel);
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

    /** AIGEN
     * prompt: a strong move can't open an attack again until its cooldown has passed; combo follow-ups ignore cooldowns
     */
    _onCooldown(move) {
        return this._moveCooldowns.has(move.id);
    }

    _tickMoveCooldowns(dt) {
        for (const [id, left] of this._moveCooldowns) {
            if (left <= dt) this._moveCooldowns.delete(id);
            else this._moveCooldowns.set(id, left - dt);
        }
    }

    /** AIGEN
     * prompt: a guard aiming his crossbow must never start a sword swing, and the other way around
     */
    _fitsWeapon(move) {
        return move.weaponMode === this.weaponMode;
    }

    /** AIMOD
     * prompt: choose between long and short range openers by weight, not by whichever range the player crosses first
     */
    _pickOpenerMove(dist) {
        if (this.attacks.length === 0) return null;
        const openers = this.attacks.filter((m) =>
            m.isOpener &&
            this._fitsWeapon(m) && // AIGEN
            m.rearAngle == null && // AIGEN: rear moves are only picked by _tryRearMove()
            !this._onCooldown(m) && // AIGEN
            !m.closeOnly && // AIGEN: close-only moves are only picked by the chance roll in _updateChase()
            dist >= (m.minRange ?? 0) &&
            this.enemy.stamina >= (m.staminaCost ?? 20)
        );
        if (openers.length > 0) return this._weightedPick(openers);
        return null;
    }

    _pickFollowupMove(currentMove, dist) {
        if (!currentMove || !Array.isArray(currentMove.nextMoves) || currentMove.nextMoves.length === 0) {
            return null;
        }
        if (this._moveDowned) return null; // AIGEN: prompt: no follow-up over a player lying on the ground, who can't be hurt there
        // AIGEN: a landed hit on a chainOnHit move makes the follow-up certain, whatever the stamina
        const guaranteed = Boolean(currentMove.chainOnHit && this._moveLanded);
        const chance = currentMove.comboChance ?? this.behavior.comboChance ?? 0.72;
        if (!guaranteed && Math.random() > chance) return null;

        const candidates = [];
        for (const nextId of currentMove.nextMoves) {
            const nextMove = this.attackMap.get(nextId);
            if (!nextMove) continue;
            // AIMOD: chainRange replaces maxRange + chainRangeMargin (was a fixed 0.5); it always applies, even after a landed hit
            const maxR = nextMove.chainRange ?? ((nextMove.maxRange ?? this.aiCfg.attackRange ?? 2.6) + (this.aiCfg.chainRangeMargin ?? 1.5));
            if (nextMove.maxPerCombo != null && (this._comboUses.get(nextMove.id) ?? 0) >= nextMove.maxPerCombo) continue; // AIGEN
            if (dist >= (nextMove.minRange ?? 0) && dist <= maxR && (guaranteed || this.enemy.stamina >= (nextMove.staminaCost ?? 20))) {
                candidates.push(nextMove);
            }
        }
        const picked = this._weightedPick(candidates);
        if (picked && guaranteed) this._guaranteedChain = true; // AIGEN: read by _updateAttack to start it free of stamina and call noteSwing
        return picked;
    }

    _startAttackMove(move, followup = false, free = false) {
        if (!move || (!free && this.enemy.stamina < (move.staminaCost ?? 20))) return false; // AIMOD: a guaranteed chain is not stopped by stamina
        /** AIMOD
         * prompt: aim on the fly through the whole combo, like Dark Souls 3: the turn budget is filled once when the opener starts and shared by all of its follow-ups, instead of being refilled for every sequence
         * prompt 2: an opener can bring its own budget (turnLimit), because a signature combo has up to five follow-ups
         */
        this._isFollowup = followup;
        if (!followup) this._chainTurnLeft = this._openerTurnLeft = THREE.MathUtils.degToRad(move.turnLimit ?? this.aiCfg.chainTurnLimit ?? 150);

        this.enemy.consumeStamina(move.staminaCost ?? 20, 0);
        this.aiState = AI_STATES.ATTACK;
        this.enemy.setState(STATES.ATTACK);
        this.currentMoveIndex = this.attacks.indexOf(move);
        this.currentMove = move;
        this._voicePlayed = false; // AIMOD: one shout per move
        this._swingsHeard = 0; // AIGEN: how many of the move's swings have had their sound
        this._strikeShaken = false; // AIGEN
        this._bladeGround.reset(); // AIGEN
        if (move.telegraph && !this.enemy.config?.isBoss) playSfx("attackWarning", { at: this.enemy }); // AIGEN: as the weapon starts to glow; bosses get their own sounds
        if (move.projectile) playSfx("attackWarning", { at: this.enemy, volume: 0.6 }); // AIGEN: prompt: the shot has a warning, quieter than a glowing swing
        if (isDodge(move)) playEnemyDodge(this.enemy, move); // AIGEN
        this.attackTimer = move.clipStart ?? 0; // AIMOD: a chained move can start partway into its clip
        this.attackTrail.x = 0;
        this.attackTrail.z = 0;
        this.hitTargets.clear();
        this._hasPrevBlade = false;
        this._hitWindow = null; // AIGEN
        this._comboChecked = false;
        this._shockwavesSent = 0; // AIMOD: a move can send several rings
        this._boltShot = false; // AIGEN
        this._weaponSwapped = false; // AIGEN
        this._setDodging(false); // AIGEN
        this._openFor = 0; // AIGEN
        this._faceYaw = this._pickFaceYaw(move); // AIGEN
        this._moveHurt = false; // AIGEN: this move's blade already damaged the player
        if (move.cooldown > 0) this._moveCooldowns.set(move.id, move.cooldown); // AIGEN
        /** AIGEN
         * prompt 1: the last move's clip fades out at normal speed
         * prompt 2: a slowed turn has to flow into the leap: a clip that was slowed down keeps that speed while a follow-up fades in, or it jumps ahead for a moment
         */
        if (this._speedAction && !(followup && this._clipSpeed < 1)) this._speedAction.timeScale = 1;
        this._speedAction = null;
        this._endWindup(); // AIGEN: attacks share clips, so never inherit a slowed one
        this._endHold(); // AIGEN
        this._creepTime = 0; // AIGEN
        this._moveLanded = false; // AIGEN
        this._moveDowned = false; // AIGEN
        // AIGEN: count uses per move for maxPerCombo; an opener starts a new combo
        if (!followup) this._comboUses.clear();
        this._comboUses.set(move.id, (this._comboUses.get(move.id) ?? 0) + 1);
        this.enemy.setWeaponGlow?.(0); // AIGEN: a combo follow-up never inherits the last move's glow
        this._setGuardUp(false); // AIGEN
        this._dropCarry(); // AIGEN

        if (this.enemy.model?.hasAnimation(move.clip)) {
            this.enemy.model.playOnce(move.clip, move.fadeIn ?? 0.14);
            // AIGEN: slow start of the clip
            const action = this.enemy.model.currentAction;
            if (action) {
                action.timeScale = move.windup ? move.windup.clipTime / move.windup.duration : 1;
                if (move.clipStart) action.time = move.clipStart; // AIGEN
                this._windupAction = move.windup ? action : null; // AIMOD: only for a move with a windup, because ending it sets the clip back to full speed
                this._speedAction = !move.windup && (move.swing || move.creep || (move.windupSpeed ?? 1) !== 1) ? action : null; // AIGEN: windup moves keep their own slowdown
                // AIGEN: a held attack picks one delay at random, never the one its last held attack used
                if (move.hold) {
                    const lengths = move.hold.lengths;
                    const choices = lengths.length > 1 ? lengths.filter((l) => l !== this._lastHoldLength) : lengths;
                    this._holdLength = choices[Math.floor(Math.random() * choices.length)] ?? 0;
                    this._holdLeft = this._holdLength;
                    this._holdAction = action;
                    this._holdDone = false;
                }
            }
        }
        return true;
    }

    /** AIGEN
     * prompt: a player beside or behind makes the enemy try a rear move (rearAngle) before it pivots; the chance is rolled once per turn
     * returns true when a rear attack started
     */
    _tryRearMove(dist, targetYaw) {
        if (this._playerDown) return false; // AIGEN
        const rearMoves = this.attacks.filter((m) => m.rearAngle != null && this._fitsWeapon(m)); // AIMOD
        if (rearMoves.length === 0) return false;
        const off = Math.abs(Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw)));
        const candidates = rearMoves.filter((m) =>
            off > THREE.MathUtils.degToRad(m.rearAngle) &&
            !this._onCooldown(m) && // AIGEN
            dist >= (m.minRange ?? 0) && dist <= (m.maxRange ?? this.aiCfg.attackRange) &&
            this.enemy.stamina >= (m.staminaCost ?? 20)
        );
        if (candidates.length === 0) return false;
        if (this.winded || !this.hasSight || this.attackCooldownTimer > 0 || !this._hasAttackToken()) return false;
        if (!(this.coordinator?.canSwing(this.enemy) ?? true)) return false;
        if (this._rearRolled) return false; // already rolled for this turn
        this._rearRolled = true;
        const move = this._weightedPick(candidates);
        if (Math.random() > (move.rearChance ?? 0.5)) return false;
        if (!this._startAttackMove(move)) return false;
        this.nextOpener = null;
        this.chargeTimer = 0;
        this.coordinator?.noteSwing(this.enemy);
        return true;
    }

    /** AIGEN
     * prompt 1: the First Remnant sometimes backsteps out of a heavy attack and sometimes rolls out of any attack
     * prompt 2: dodge often enough to matter: also out of the end of its own attacks, but only after a short time, so a quick punish still lands
     * The chance is rolled once per swing. Returns true when a dodge started.
     */
    _tryReaction(player, dist, dt) {
        const own = this.aiState === AI_STATES.ATTACK ? this.currentMove : null;
        const opening = own
            ? !own.harmless && this.attackTimer > own.activeEnd && (this._comboChecked || own.nextMoves.length === 0) && this._shockwavesSent >= (own.shockwave?.count ?? 0)
            : this.aiState === AI_STATES.RECOVER;
        if (opening) this._openFor += dt;
        const combat = player.controls?.combat;
        if (!combat?.isAttacking) {
            this._seenSwing = null;
            return false;
        }
        if (this._seenSwing === combat._attackToken) return false;
        this._seenSwing = combat._attackToken; // whatever comes of it, this swing is decided
        const free = this.aiState === AI_STATES.CHASE || this.aiState === AI_STATES.STRAFE || this.aiState === AI_STATES.CIRCLE_WAIT || this.aiState === AI_STATES.PIVOT;
        if (!free && !opening) return false;
        for (const move of this.attacks) {
            if (!this._fitsWeapon(move)) continue; // AIGEN
            if (!move.reactsTo || (move.reactsTo === "heavy" && !combat.isHeavy)) continue;
            if (!free && (move.reactsAfter === null || this._openFor < move.reactsAfter)) continue;
            if (this._onCooldown(move) || dist < move.minRange || dist > move.maxRange) continue;
            if (Math.random() < move.reactChance && this._startAttackMove(move)) {
                this.nextOpener = null;
                return true;
            }
        }
        return false;
    }

    /** AIGEN
     * prompt: during its own roll nothing can hit the enemy; anything that ends the roll early makes it hittable again
     */
    _setDodging(on) {
        if (this._dodging === on) return;
        this._dodging = on;
        if (on) this.enemy.hurtboxRig.enabled = false;
        else if (this.enemy.state !== STATES.DEAD && this.enemy.present !== false) this.enemy.hurtboxRig.enabled = true;
    }

    /** AIGEN
     * prompt: a dodge roll goes away from the player, to a random side; returns the direction, or null for a move that faces the player
     */
    _pickFaceYaw(move) {
        if (!move.faceAngle) return null;
        const pos = this.enemy.model.getPosition();
        const toPlayer = Math.atan2(this._playerPos.x - pos.x, this._playerPos.z - pos.z);
        const [min, max] = move.faceAngle;
        const angle = THREE.MathUtils.degToRad(min + Math.random() * (max - min));
        return toPlayer + (Math.random() < 0.5 ? angle : -angle);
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
     * prompt 1: share the IDLE aggro check so a returning enemy can re-engage with the same rules
     * prompt 2: rush the player on first sight with a charge that costs no stamina
     * prompt 3: a guard notices a player behind it only up close (closer while walking), ignores other floors, and alerts its pack
     * prompt 4: outside its view an idle enemy only hears a player by how loud they are, and reacts after a delay so a backstab stays possible
     */
    _tryAggro(dist, enemyPos, playerPos, playerModel, player) {
        const cfg = this.aiCfg;
        if (Math.abs(playerPos.y - enemyPos.y) > (cfg.aggroHeight ?? 4)) return false;

        if (this.aiState === AI_STATES.IDLE) {
            const toYaw = Math.atan2(playerPos.x - enemyPos.x, playerPos.z - enemyPos.z);
            const off = Math.abs(Math.atan2(Math.sin(toYaw - this.facingYaw), Math.cos(toYaw - this.facingYaw)));
            if (off > THREE.MathUtils.degToRad(cfg.viewAngle ?? 80)) {
                this._hearPlayer(dist, enemyPos, playerPos, playerModel, player);
                return false;
            }
        }
        if (dist > cfg.aggroRange || !this._hasLineOfSight(enemyPos, playerPos, playerModel)) return false;

        this._engage(true);
        this.coordinator?.alertPack(this.enemy); // alerted members call _engage() directly, so they never alert others
        return true;
    }

    /** AIGEN
     * prompt: pick how far an idle enemy hears the player outside its view from the player's state; 0 means never
     */
    _hearingRange(player) {
        const cfg = this.aiCfg;
        switch (player?.state) {
            case STATES.SPRINT:
            case STATES.ROLL:
            case STATES.BACKSTEP:
            case STATES.ATTACK:
            case STATES.LAND:
                return { range: cfg.rearLoudRange ?? 8, reaction: cfg.rearLoudReaction ?? 0.45 };
            case STATES.JOG:
                return { range: cfg.rearJogRange ?? 2.6, reaction: cfg.rearReaction ?? 1.0 };
            default:
                return { range: cfg.rearQuietRange ?? 0, reaction: cfg.rearQuietReaction ?? 3.0 }; // AIMOD: a still player is noticed too, just slowly
        }
    }

    /** AIGEN
     * prompt: start (or shorten) the delay before an idle enemy reacts to a sound behind it
     */
    _hearPlayer(dist, enemyPos, playerPos, playerModel, player) {
        const { range, reaction } = this._hearingRange(player);
        if (range <= 0 || dist > range) return;
        if (!this._hasLineOfSight(enemyPos, playerPos, playerModel)) return;
        // a louder sound only ever shortens a running delay
        if (this.noticeTimer <= 0 || this.noticeTimer > reaction) this.noticeTimer = reaction;
    }

    /** AIGEN
     * prompt: count down a heard sound in IDLE; at zero the enemy engages and alerts its pack, even if the player went quiet since
     */
    _tickNotice(dt, dist, enemyPos, playerPos) {
        if (this.noticeTimer <= 0) return false;
        this.noticeTimer -= dt;
        if (this.noticeTimer > 0) return false;
        this.noticeTimer = 0;
        if (dist > this.aiCfg.aggroRange || Math.abs(playerPos.y - enemyPos.y) > (this.aiCfg.aggroHeight ?? 4)) return false;
        this._engage(true);
        this.coordinator?.alertPack(this.enemy);
        return true;
    }

    /** AIGEN
     * prompt: start fighting, shared by sight, pack alerts and being hit; an alert has no sight yet, so it is checked next tick
     */
    _engage(seen = true) {
        this.hasSight = seen;
        if (!seen) this.sightTimer = 0;
        this.stance = "press";
        this.chargeTimer = this.aiCfg.chargeDuration;
        this.alertTimer = 0;
        this.noticeTimer = 0; // AIGEN: already fighting, so a heard sound no longer matters
        this._returnHomeTimer = 0; // AIGEN
        this.navigator.reset();
        this.aiState = this._hasAttackToken() && !this.winded ? AI_STATES.CHASE : AI_STATES.CIRCLE_WAIT;
    }

    /** AIGEN
     * prompt: join a fight after a short delay when a pack member notices the player, without needing sight
     */
    receiveAlert(delay) {
        if (this.alertTimer > 0) return;
        if (this.aiState !== AI_STATES.IDLE && this.aiState !== AI_STATES.RETURN_HOME) return;
        this.alertTimer = Math.max(0.01, delay);
    }

    /** AIGEN
     * prompt: tick a pending pack alert in IDLE and RETURN_HOME; returns true when the enemy joined the fight
     */
    _tickAlert(dt, dist, enemyPos, playerPos) {
        if (this.alertTimer <= 0) return false;
        this.alertTimer -= dt;
        if (this.alertTimer > 0) return false;
        this.alertTimer = 0;
        const hasLadder = this.config.climbsLadders && Boolean(this._findLadder(enemyPos, playerPos, this._player?.controls?.climb?.ladder ?? null)); // AIGEN: ignore leashHeight when a ladder connects the floors
        if (dist > this.aiCfg.leashRange - 2 || (!hasLadder && Math.abs(playerPos.y - enemyPos.y) > (this.aiCfg.leashHeight ?? 8))) return false;
        this._engage(false);
        return true;
    }

    /** AIGEN
     * prompt: being hit alerts the pack and makes an idle or returning enemy fight; a critical victim only alerts
     */
    onAttacked(alertOnly = false) {
        const wasPassive = this.aiState === AI_STATES.IDLE || this.aiState === AI_STATES.RETURN_HOME;
        this.coordinator?.alertPack(this.enemy);
        if (wasPassive && !alertOnly && this.enemy.health > 0) this._engage(false);
    }

    /** AIGEN
     * prompt: count blocked hits within 2.5 s; at bashAfterBlocks, roll bashChance and queue a shield bash for the next update() tick
     */
    onBlocked() {
        const now = performance.now() * 0.001;
        this._blockTimes = this._blockTimes.filter((t) => now - t <= 2.5);
        this._blockTimes.push(now);
        if (this._blockTimes.length < (this.guard?.bashAfterBlocks ?? 2)) return;
        this._blockTimes.length = 0;
        if (Math.random() < (this.guard?.bashChance ?? 0.6)) this.bashPending = true;
    }

    /** AIGEN
     * prompt: start the queued shield bash if the enemy has an attack token, enough stamina and the player is close; the flag is spent either way
     */
    _tryPendingBash(dist) {
        this.bashPending = false;
        const bash = this.attackMap.get("shield_bash");
        if (!bash || dist > 2.2 || this.winded || this.enemy.stamina < (bash.staminaCost ?? 28)) return;
        if (this.aiState !== AI_STATES.CHASE && this.aiState !== AI_STATES.STRAFE) return;
        if (!this._hasAttackToken() || !(this.coordinator?.canSwing(this.enemy) ?? true)) return;
        if (this._startAttackMove(bash)) {
            this.chargeTimer = 0;
            this.coordinator?.noteSwing(this.enemy);
        }
    }

    /** AIGEN
     * prompt 1: after leashing, jog in a straight line back to spawnPos and heal; teleport home only when the player can't see it
     * prompt 2: walk home along the navmesh path; only reset to spawn when truly stuck, far away and out of view
     * prompt 3: don't check for aggro while the player is dead
     * prompt 4: a pending pack alert also pulls a returning enemy back into the fight
     */
    _updateReturnHome(dt, vel, dist, enemyPos, playerPos, player) {
        const home = this.enemy.spawnPos;

        // playerPos is null while the player is dead
        if (
            playerPos &&
            (this._tickAlert(dt, dist, enemyPos, playerPos) || this._tryAggro(dist, enemyPos, playerPos, player.model, player))
        ) {
            this._applyPhysics(dt, vel);
            return;
        }

        // AIGEN: prompt: he walks home and stands at his post with the crossbow
        if (this.config.ranged && this.weaponMode === "melee" && this._startWeaponSwap()) {
            this._applyPhysics(dt, vel);
            return;
        }

        if (Math.hypot(home.x - enemyPos.x, home.z - enemyPos.z) <= 0.6 && Math.abs(home.y - enemyPos.y) < 2.5) {
            this._arriveHome();
            this._applyPhysics(dt, vel);
            return;
        }

        // AIGEN: prompt: if a returning climber hasn't arrived after 25 s and the player is over 20 m away, reset it to spawn
        this._returnHomeTimer += dt;
        if (this.config.climbsLadders && this._returnHomeTimer > RETURN_HOME_LADDER_TIMEOUT && (!playerPos || dist > RETURN_HOME_RESET_DIST)) {
            this.enemy.resetToSpawn();
            return;
        }

        if (this.navigator.stuckTime > 8 && dist > 35 && !this._isInView(enemyPos, player) && !this._isInView(home, player)) {
            this.enemy.resetToSpawn();
            return;
        }

        // AIGEN: use a ladder on the way home when spawnPos is on another level
        if (this._refreshLadderGoal(dt, enemyPos, home, "home") && this._updateLadderApproach(dt, vel, enemyPos, this.aiCfg.returnSpeed)) {
            this._applyPhysics(dt, vel);
            return;
        }

        this._walkTo(dt, vel, enemyPos, home, this.aiCfg.returnSpeed);
        this._applyPhysics(dt, vel);
    }

    /** AIGEN
     * prompt: check whether a position is inside the player camera's view, so a stuck enemy is never reset on screen
     */
    _isInView(position, player) {
        const camera = player?.controls?.cameraController?.camera?.root;
        if (!camera?.isCamera) return true;
        this._viewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        this._frustum.setFromProjectionMatrix(this._viewMatrix);
        this._viewSphere.center.set(position.x, position.y + 1.1, position.z);
        return this._frustum.intersectsSphere(this._viewSphere);
    }

    /** AIMOD
     * prompt: jog toward a target around walls using the navmesh, with smoothed velocity
     */
    _walkTo(dt, vel, enemyPos, target, speed, faceYaw = null, walking = false) {
        const nav = game?.Scene?.currentScene?.nav ?? null;
        const dir = this.navigator.steer(dt, enemyPos, target, speed, nav?.navigation ?? null, nav?.zoneFor(enemyPos) ?? null);
        const k = 1 - Math.exp(-10 * dt);
        this.moveVel.x += (dir.x * speed - this.moveVel.x) * k;
        this.moveVel.z += (dir.z * speed - this.moveVel.z) * k;
        vel.x = this.moveVel.x;
        vel.z = this.moveVel.z;
        this._rotateToward(faceYaw ?? Math.atan2(dir.x, dir.z), dt, null, 0, 0);
        // AIMOD: patrols pass walking = true to use the Walk clip and WALK state instead of jogging
        if (walking) {
            this.enemy.setState(STATES.WALK);
            this._playWalk(0.18);
        } else {
            this.enemy.setState(STATES.JOG);
            this._playJog(0.18);
        }
    }

    /** AIGEN
     * prompt: walk the route [post, ...patrol] back and forth, waiting 2 to 4 s at each point, skipping a point when stuck
     */
    _updatePatrol(dt, vel, enemyPos) {
        const route = this.route;
        if (this.patrolWalking) {
            const target = route[this.patrolIndex];
            const reached = Math.hypot(target.x - enemyPos.x, target.z - enemyPos.z) <= 0.6 || this.navigator.stuckTime > 3;
            if (!reached) {
                this._walkTo(dt, vel, enemyPos, target, this.aiCfg.patrolSpeed ?? 1.5, null, true);
                return;
            }
            this.patrolWalking = false;
            this.patrolWait = 2 + Math.random() * 2;
            this.navigator.reset();
        }

        // standing at a point: slow to a stop, face the set direction at the post, then pick the next point
        const k = Math.exp(-10 * dt);
        this.moveVel.x *= k;
        this.moveVel.z *= k;
        vel.x = this.moveVel.x;
        vel.z = this.moveVel.z;
        this.enemy.setState(STATES.IDLE);
        this._playIdle(0.2);
        this._rotateToward(this.patrolIndex === 0 ? this.idleYaw : this.facingYaw, dt, null, 0, 0);

        this.patrolWait -= dt;
        if (this.patrolWait > 0) return;
        let next = this.patrolIndex + this.patrolDir;
        if (next < 0 || next >= route.length) {
            this.patrolDir = -this.patrolDir;
            next = this.patrolIndex + this.patrolDir;
        }
        this.patrolIndex = next;
        this.patrolWalking = true;
        this.navigator.reset();
    }

    /** AIGEN
     * prompt: idle guards face their set direction; guards with a route walk it instead
     */
    _idleOrPatrol(dt, vel, enemyPos) {
        if (this.route.length > 1) {
            this._updatePatrol(dt, vel, enemyPos);
            return;
        }
        this.enemy.setState(STATES.IDLE);
        this._playIdle(0.2);
        this._rotateToward(this.idleYaw, dt, null, 0, 0);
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
        this._resetBehaviour(); // AIGEN: start fresh at the post
        this.aiState = AI_STATES.IDLE;
        enemy.setState(STATES.IDLE);
        this._playIdle(0.2);
    }

    /** AIMOD
     * prompt: enemies charge, chase around corners without swinging through walls, decide when to press, and back off when winded
     */
    update(dt, player) {
        const model = this.enemy.model;
        const cc = this.enemy.cc;
        if (!model || !cc?.controller || !model.collider) return;
        this._tickDt = dt; // AIGEN
        this._legTurn.target = 0; // AIGEN: set again below while he walks

        if (this.enemy.state === STATES.DEAD) {
            this.aiState = AI_STATES.DEAD;
            this._setDebugBladeVisible(false);
            return;
        }

        if (this.attackCooldownTimer > 0) {
            this.attackCooldownTimer = Math.max(0, this.attackCooldownTimer - dt);
        }

        this._tickMoveCooldowns(dt); // AIGEN
        if (this.config.ranged) this._tickCrossbow(dt); // AIGEN
        this._updateStamina(dt);
        this._updateGuard(); // AIGEN

        const vel = { x: 0, z: 0 };

        // Critical victim lock + Stagger / Stunned recovery timers
        if (this.aiState === AI_STATES.CRITICAL_VICTIM || this.aiState === AI_STATES.STAGGER || this.aiState === AI_STATES.STUNNED) {
            // AIGEN: bounce impacts when landing on its back after a ladder fall
            if (this.aiState === AI_STATES.CRITICAL_VICTIM && this._ladderImpacts?.length) {
                this._ladderLandTime += dt;
                while (this._ladderImpacts.length && this._ladderLandTime >= this._ladderImpacts[0].time) {
                    const { volume, shake } = this._ladderImpacts.shift();
                    playSfx("bodyDrop", { at: this.enemy, volume });
                    if (this.config?.wearsArmor ?? this.config?.hitSound === "hitMetal") playSfx("armorRattle", { at: this.enemy, volume: volume * 2 });
                    if (shake > 0) shakeCamera(shake * 0.6, { at: this.enemy, range: 18, duration: 0.3 });
                }
            }
            this.stateTimer -= dt;
            if (this.stateTimer <= 0) {
                const wasCritical = this.aiState === AI_STATES.CRITICAL_VICTIM;
                if (this.aiState === AI_STATES.STUNNED || wasCritical) {
                    this.enemy.posture = this.enemy.stats.maxPosture ?? 95;
                }
                if (!(wasCritical && this._beginGetUp())) { // AIGEN: a critical fall is followed by getting up
                    this.aiState = AI_STATES.RECOVER;
                    this.stateTimer = 0.25;
                    this.enemy.setState(STATES.IDLE);
                }
            }
            this._rotateToward(this.facingYaw, dt, null, 0, 0); // stand upright again
            this._applyPhysics(dt, vel);
            return;
        }

        /** AIGEN
         * prompt: GET_UP is locked like the other incapacitated states, so it also finishes when the player dies; the hurtboxes come back after getUpIFrames
         */
        if (this.aiState === AI_STATES.GET_UP) {
            this._getUpElapsed += dt;
            this.stateTimer -= dt;
            // AIGEN: ease body size back from 1.8 m ladder height to full height while rising
            if (this.enemy._climbScaleT > 0) {
                const dur = Math.max(0.01, this._getUpDuration ?? 3.0);
                this.enemy.setClimbScale(1 - this._getUpElapsed / dur);
            }
            const hurtboxRig = this.enemy.hurtboxRig;
            if (this._getUpElapsed >= (this.behavior.getUpIFrames ?? 2.0) || this.stateTimer <= 0) hurtboxRig.enabled = true;
            if (this.stateTimer <= 0) {
                this.enemy.setClimbScale(0);
                this.enemy.setStowed(false);
                this.aiState = AI_STATES.RECOVER;
                this.stateTimer = 0.25;
                this.enemy.setState(STATES.IDLE);
            }
            this._rotateToward(this.facingYaw, dt, null, 0, 0);
            this._applyPhysics(dt, vel);
            return;
        }

        // AIGEN: climbing a ladder runs LadderClimber with gravity off, before the playerAlive check
        if (this.aiState === AI_STATES.CLIMBING) {
            this._updateClimb(dt, player);
            return;
        }

        // AIGEN: before the dead-player branch, so the clip also finishes when the grab kills; a phase change waits for it too
        if (this.aiState === AI_STATES.GRABBING) {
            this._updateGrab(dt);
            return;
        }

        // AIGEN: a boss intro or phase change
        if (this.aiState === AI_STATES.SCRIPTED) {
            this._updateScripted(dt, player);
            return;
        }

        const playerAlive = player && player.state !== STATES.DEAD && player.model && !this.enemy.ignoresPlayer; // AIMOD: a player in a boss arena is out of reach, so he is forgotten the same way
        // AIMOD: after the player dies, engaged enemies walk home instead of freezing where they stand
        if (!playerAlive) {
            if (this.aiState === AI_STATES.IDLE) {
                this.noticeTimer = 0; // AIGEN: nobody left to hear
                this._idleOrPatrol(dt, vel, model.getPosition()); // AIMOD: guards keep facing their post and patrols keep walking
                this._applyPhysics(dt, vel);
                return;
            }
            if (this._finishAttack(dt, vel, player)) return; // AIGEN
            if (this.aiState !== AI_STATES.RETURN_HOME) {
                this._cancelAttack();
                this.coordinator?.releaseToken(this.enemy, 0);
                this.aiState = AI_STATES.RETURN_HOME;
                this.navigator.reset();
            }
            const pos = model.getPosition();
            const body = player?.model?.getPosition();
            const bodyDist = body ? Math.hypot(body.x - pos.x, body.z - pos.z) : 0;
            this._updateReturnHome(dt, vel, bodyDist, pos, null, player);
            return;
        }

        // AIGEN: after a grab, wait until the player stands again; a small cooldown keeps the enemy circling instead of attacking
        this._playerDown = player.state === "grabbed" || player.state === STATES.GET_UP;
        if (this._playerDown) this.attackCooldownTimer = Math.max(this.attackCooldownTimer, 0.3);

        const enemyPos = model.getPosition();
        const playerPos = player.model.getPosition();
        const toPlayerX = playerPos.x - enemyPos.x;
        const toPlayerZ = playerPos.z - enemyPos.z;
        const dist = Math.hypot(toPlayerX, toPlayerZ);
        const targetYaw = Math.atan2(toPlayerX, toPlayerZ);

        /** AIGEN
         * prompt: remember how fast and which way the player is walking, so a combo follow-up can aim slightly ahead of them
         */
        // a long gap (this runs only while the enemy is active) or a teleport would read as a huge velocity, so start again
        if (this._hasPlayerPos && dt > 0 && Math.hypot(playerPos.x - this._playerPos.x, playerPos.z - this._playerPos.z) < Math.max(0.5, 12 * dt)) {
            const k = 1 - Math.exp(-12 * dt);
            this._playerVel.x += ((playerPos.x - this._playerPos.x) / dt - this._playerVel.x) * k;
            this._playerVel.z += ((playerPos.z - this._playerPos.z) / dt - this._playerVel.z) * k;
        } else {
            this._playerVel.x = 0;
            this._playerVel.z = 0;
        }
        this._playerPos.x = playerPos.x;
        this._playerPos.z = playerPos.z;
        this._hasPlayerPos = true;
        this._player = player; // AIGEN

        // AIGEN: a boss crossing a health line changes phase, even in the middle of a swing
        if (this._tryPhaseChange()) {
            this._applyPhysics(dt, vel);
            return;
        }

        if (this.bashPending) this._tryPendingBash(dist); // AIGEN: queued by onBlocked() on an earlier tick

        // AIGEN: roll or backstep out of the player's swing
        if (this._tryReaction(player, dist, dt)) {
            this._applyPhysics(dt, vel);
            return;
        }

        // Execute active attack swing
        if (this.aiState === AI_STATES.ATTACK && this.currentMove) {
            this._updateAttack(dt, vel, dist, targetYaw);
            this._applyPhysics(dt, vel);
            return;
        }

        // AIGEN: the rear roll belongs to one turn, so a player back in front resets it
        if (Math.abs(Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw))) <= THREE.MathUtils.degToRad(this.aiCfg.attackFacing ?? 60)) this._rearRolled = false;

        /** AIGEN
         * prompt: in a fight, a player who got further than pivotAngle from the enemy's facing makes it pivot, because tracking is now capped
         */
        if (
            !this._ladderGoal && // AIGEN: don't pivot toward the player while walking to a ladder
            (this.aiState === AI_STATES.CHASE || this.aiState === AI_STATES.STRAFE || this.aiState === AI_STATES.CIRCLE_WAIT || this.aiState === AI_STATES.RECOVER) &&
            Math.abs(Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw))) > THREE.MathUtils.degToRad(this.aiCfg.pivotAngle ?? 100)
        ) {
            // AIGEN: a player beside or behind may get a rear attack instead of a pivot
            if (this._tryRearMove(dist, targetYaw)) {
                this._applyPhysics(dt, vel);
                return;
            }
            this._enterPivot(targetYaw);
        }

        // Recovery pause after a swing or stagger
        if (this.aiState === AI_STATES.RECOVER) {
            this.stateTimer -= dt;
            this._rotateToward(targetYaw, dt);
            const settling = this._settleIdle() && this.stateTimer > -1.5; // AIGEN: he finishes his recovery steps before he walks, or the walk would blend over them; the limit is only a safety net
            if (this.stateTimer <= 0 && !settling) { // AIMOD: + settling
                this._decideStance(player);
                this.moveVel.x = 0;
                this.moveVel.z = 0;
                if (this._hasAttackToken() && !this.winded) this._enterStrafe();
                else this.aiState = AI_STATES.CIRCLE_WAIT;
            }
            this._applyPhysics(dt, vel);
            return;
        }

        // AIMOD: leash now sends the enemy walking home (RETURN_HOME) instead of freezing in IDLE
        // AIMOD: also give up when the player is on another floor, unless a ladder links them
        if (this.aiState !== AI_STATES.IDLE && this.aiState !== AI_STATES.RETURN_HOME) {
            this._refreshLadderGoal(dt, enemyPos, playerPos, "chase", player); // AIGEN: choose a ladder before leashHeight can give up
            const onLadderPath = Boolean(this.climb || this._ladderGoal);
            if (dist > this.aiCfg.leashRange || (!onLadderPath && Math.abs(playerPos.y - enemyPos.y) > (this.aiCfg.leashHeight ?? 8))) {
                this.coordinator?.releaseToken(this.enemy, 0);
                this._ladderGoal = null;
                this._returnHomeTimer = 0;
                this.aiState = AI_STATES.RETURN_HOME;
                this.navigator.reset();
            }
        }

        if (this.aiState === AI_STATES.RETURN_HOME) {
            this._updateReturnHome(dt, vel, dist, enemyPos, playerPos, player);
            return;
        }

        // IDLE -> aggro check
        if (this.aiState === AI_STATES.IDLE) {
            if (
                this.enemy.dormant || ( // AIMOD: a boss waiting for its fight never looks or listens for the player
                !this._tickAlert(dt, dist, enemyPos, playerPos) &&
                !this._tickNotice(dt, dist, enemyPos, playerPos) && // AIGEN: a sound heard behind it a moment ago
                !this._tryAggro(dist, enemyPos, playerPos, player.model, player))
            ) {
                this._idleOrPatrol(dt, vel, enemyPos); // AIMOD: face the set direction, or walk the patrol route
            }
            this._applyPhysics(dt, vel);
            return;
        }

        this._updateSight(dt, enemyPos, playerPos, player.model);

        // AIGEN: PIVOT turns at a constant speed that finishes in pivotTurnTime, and can neither walk nor attack until it ends
        if (this.aiState === AI_STATES.PIVOT) {
            this.stateTimer -= dt;
            this.moveVel.x = 0;
            this.moveVel.z = 0;
            this._rotateToward(targetYaw, dt, 1000, 0, 0, this._pivotRate * dt);
            this._playWalk(0.18);
            if (this.stateTimer <= 0) this.aiState = this._hasAttackToken() && !this.winded ? AI_STATES.CHASE : AI_STATES.CIRCLE_WAIT;
            this._applyPhysics(dt, vel);
            return;
        }

        // AIGEN: an enemy with a crossbow
        if (this.config.ranged) {
            if (this.weaponMode === "ranged") {
                this._updateRanged(dt, vel, dist, targetYaw, enemyPos, playerPos);
                this._applyPhysics(dt, vel);
                return;
            }
            if (this._wantsSwap(dt, this.hasSight && dist > this.config.ranged.toRanged.distance, this.config.ranged.toRanged.time)) {
                this._startWeaponSwap();
                this._applyPhysics(dt, vel);
                return;
            }
        }

        if (this._tryHealPunish(player, dist, targetYaw)) { // AIGEN
            this._applyPhysics(dt, vel);
            return;
        }

        // CIRCLE_WAIT: no attack token or out of stamina, so keep away and circle on the outer ring
        if (this.aiState === AI_STATES.CIRCLE_WAIT) {
            if (this._hasAttackToken() && !this.winded) {
                this.aiState = AI_STATES.CHASE;
            } else {
                // AIGEN: an enemy waiting for room at a ladder stays 2 m back from its end instead of walking into the wall
                if (this._ladderGoal && !this.winded && this._updateLadderApproach(dt, vel, enemyPos, this.aiCfg.walkSpeed, player)) {
                    this._applyPhysics(dt, vel);
                    return;
                }
                const ring = this.coordinator?.ringRadius ?? 5.4;
                if (!this.winded && (!this.hasSight || dist > ring + 2.5)) {
                    this._walkTo(dt, vel, enemyPos, playerPos, this.aiCfg.returnSpeed, this.hasSight ? targetYaw : null);
                } else {
                    this._updateStrafeDir(dt);
                    this._steerToSlot(dt, toPlayerX, toPlayerZ);
                    const speed = this.winded ? this.aiCfg.backOffSpeed : this.aiCfg.walkSpeed;
                    this._holdDistance(dt, vel, toPlayerX, toPlayerZ, dist, ring, speed);
                }
                this._applyPhysics(dt, vel);
                return;
            }
        }

        // STRAFE: has a token; circles in close until it decides to attack again
        if (this.aiState === AI_STATES.STRAFE) {
            if (!this._hasAttackToken() || this.winded) {
                this.aiState = AI_STATES.CIRCLE_WAIT;
            } else {
                const healing = player.actState === ACT_STATES.HEALING;
                if (healing && !this.sawHeal && dist < 7 && Math.random() < this.aiCfg.punishHealChance) {
                    this.stance = "press";
                    this.attackCooldownTimer = 0;
                }
                this.sawHeal = healing;

                if (this.stance === "passive") {
                    this.passiveTimer -= dt;
                    if (this.passiveTimer <= 0) this._decideStance(player);
                }
                const tooFar = dist > this.aiCfg.strafeRange + 2;
                if (this._ladderGoal || !this.hasSight || tooFar || (this.stance === "press" && this.attackCooldownTimer <= 0)) { // AIMOD: + _ladderGoal
                    this.aiState = AI_STATES.CHASE;
                }
            }
            if (this.aiState !== AI_STATES.CHASE) {
                this._updateStrafeDir(dt);
                this._holdDistance(dt, vel, toPlayerX, toPlayerZ, dist, this.strafeIdealDist, this.aiCfg.walkSpeed);
                this._applyPhysics(dt, vel);
                return;
            }
        }

        if (this.aiState === AI_STATES.CHASE) {
            this._updateChase(dt, vel, dist, targetYaw, enemyPos, playerPos, player); // AIMOD: + player for ladder climb
            this._applyPhysics(dt, vel);
        }
    }

    /** AIGEN
     * prompt: enemy ladder climbing state, ladder selection, waiting 2 m back, and body scale easing (Phase 3)
     */
    _startClimb(ladder, end, mode = "chase") {
        if (!ladder?.canEnemyEnter(end) || !this.enemy.model) return false;
        this._cancelAttack();
        this._setGuardUp(false);
        this._dropCarry();
        this.coordinator?.releaseToken(this.enemy, 0);
        this.knockback.set(0, 0, 0);
        this.moveVel.x = 0;
        this.moveVel.z = 0;
        this.verticalVelocity = 0;
        this.nextOpener = null;
        this._ladderGoal = null;
        this._climbMode = mode;
        this._ladderAttackWait = 0; // AIGEN
        this._inLadderReach = false; // AIGEN
        this.aiState = AI_STATES.CLIMBING;
        this.enemy.setState(STATES.CLIMB);
        this.enemy.setStowed(true);
        this.climb = new LadderClimber(ladder, this.enemy.model, this.enemy);
        this.climb.start(end, this.facingYaw);
        return true;
    }

    _endClimb({ keepScale = false, keepStowed = false } = {}) {
        if (!this.climb) return;
        this.climb.release();
        this.climb = null;
        this.verticalVelocity = 0;
        this.knockback.set(0, 0, 0);
        this.moveVel.x = 0;
        this.moveVel.z = 0;
        if (!keepScale) this.enemy.setClimbScale(0);
        if (!keepStowed) this.enemy.setStowed(false);
        this._ladderImpacts = null; // AIGEN
        if (this.enemy.state === STATES.CLIMB) this.enemy.setState(STATES.IDLE);
        if (this.aiState === AI_STATES.CLIMBING) {
            this.aiState = AI_STATES.IDLE;
        }
    }

    _updateClimbScale(climb) {
        if (climb.phase === "mount" && climb._action) {
            const dur = climb._action.getClip().duration || 1;
            this.enemy.setClimbScale(climb._action.time / dur);
        } else if (climb.phase === "dismount" && climb._action) {
            const dur = climb._action.getClip().duration || 1;
            this.enemy.setClimbScale(1 - climb._action.time / dur);
        } else if (climb.phase !== "approach") {
            this.enemy.setClimbScale(1);
        }
    }

    /** AIGEN
     * prompt: after surviving a ladder fall, land on the back with Knockdown_Launch from 0.60 s, bounce, then rise via GET_UP while easing body scale back
     */
    beginLadderLanding() {
        const model = this.enemy.model;
        this._endClimb({ keepScale: true, keepStowed: true });
        this.aiState = AI_STATES.CRITICAL_VICTIM;
        this.enemy.setState(STATES.STUNNED);
        this.enemy.hurtboxRig.enabled = false;
        this._victimType = "ladder";
        const { clip, getUp, impacts } = KNOCKDOWNS.launch;
        this._victimClipPlayed = Boolean(model?.hasAnimation(clip));
        if (this._victimClipPlayed) {
            model.playOnce(clip, 0.05);
            model.currentAction.timeScale = 1;
            model.currentAction.time = LADDER_LANDING;
        } else {
            this._playIdle(0.12);
        }
        this.stateTimer = getUp - LADDER_LANDING;
        this._ladderLandTime = LADDER_LANDING;
        this._ladderImpacts = impacts.filter((i) => i.time >= LADDER_LANDING).map((i) => ({ ...i }));
    }

    _updateClimb(dt, player) {
        const { climb, enemy } = this;
        if (!climb) {
            this.aiState = AI_STATES.CHASE;
            return;
        }
        const playerAlive = player && player.state !== STATES.DEAD && player.model && !enemy.ignoresPlayer;
        const ladder = climb.ladder;
        let want = 0;
        let attack = null;

        // AIGEN: check if dead or knocked off by stamina hitting 0 on a hit (Phase 4.1 / 4.3)
        if (climb.phase !== "fall" && (climb.canSlip || climb.phase === "attack")) {
            const dead = enemy.health <= 0 || Boolean(enemy._pendingLadderDeath);
            if (dead || (climb.canSlip && climb.slipPending)) {
                climb.fall({ gravity: -25, dead });
                enemy.hurtboxRig.enabled = false;
                if (dead) enemy._setColliderEnabled(false);
            }
        }

        if (climb.phase !== "fall") {
            if (!playerAlive || this._climbMode === "home") {
                const homeY = enemy.spawnPos.y;
                const toBottom = Math.abs(homeY - ladder.base.y);
                const toTop = Math.abs(homeY - (ladder.base.y + ladder.height));
                want = toTop < toBottom ? 1 : -1;
                this._inLadderReach = false;
            } else {
                const playerClimb = player.controls?.climb;
                const pPos = player.model.getPosition();
                const ePos = enemy.model.getPosition();
                const sameLadder = playerClimb?.ladder === ladder;
                const atEnd = !sameLadder && Math.hypot(pPos.x - ePos.x, pPos.z - ePos.z) <= LADDER_REACH_SIDE && climb._canStrike(player); // AIMOD: or he hangs below the top edge forever, punching at the air
                const dy = pPos.y - ePos.y;
                const inPunch = (sameLadder || atEnd) && dy >= LADDER_REACH_MIN && dy <= LADDER_REACH_MAX;
                const inKick = (sameLadder || atEnd) && dy <= -LADDER_REACH_MIN && dy >= -LADDER_REACH_MAX;
                const desired = inPunch ? "punch" : inKick ? "kick" : null;

                if (desired) {
                    if (!this._inLadderReach) {
                        this._inLadderReach = true;
                        this._ladderAttackWait = Math.max(this._ladderAttackWait, ENEMY_WAIT.first);
                    }
                    if (climb.phase !== "attack") this._ladderAttackWait = Math.max(0, this._ladderAttackWait - dt);
                    if (climb.phase === "idle" && this._ladderAttackWait <= 0) attack = desired; // AIMOD: costs him no stamina
                    // Hold still while waiting to strike
                    want = 0;
                } else {
                    this._inLadderReach = false;
                    if (climb.phase !== "attack") this._ladderAttackWait = Math.max(0, this._ladderAttackWait - dt);
                    if (sameLadder) {
                        if (playerClimb.rungHeight > climb.rungHeight + 0.1) want = 1;
                        else if (playerClimb.rungHeight < climb.rungHeight - 0.1) want = -1;
                    } else {
                        const topDist = ladder.pointAt(STAND_TOP, ladder.height, this._ladderPoint).distanceTo(pPos);
                        const botDist = ladder.pointAt(STAND_BOTTOM, 0, this._ladderWait).distanceTo(pPos);
                        want = topDist < botDist ? 1 : -1;
                    }
                }
            }
        }

        const events = climb.update(dt, { want, fast: false, slide: false, attack });
        this._updateClimbScale(climb);
        this.facingYaw = climb.yaw;
        this.leanPitch = 0;
        this.leanRoll = 0;
        this.verticalVelocity = 0;
        this.knockback.set(0, 0, 0);

        if (events.includes("rung")) { // AIGEN: quieter rung knocks for enemies
            playSfx("ladderRung", { at: enemy, volume: 0.6 });
            if (this.config?.wearsArmor ?? this.config?.hitSound === "hitMetal") playSfx("armorRattle", { at: enemy, volume: 0.6 });
        }
        if (events.includes("slipped")) playSfx("ladderSlip", { at: enemy }); // AIGEN: losing grip on the ladder
        if (events.includes("attack")) {
            this._ladderAttackWait = THREE.MathUtils.randFloat(ENEMY_WAIT.min, ENEMY_WAIT.max); // AIMOD
            // AIMOD: only the whoosh, no warning sound
            playSfx("swingPunch", { at: enemy, delay: climb.attack.from - 0.1, file: 2 });
        }
        if (climb.phase === "attack") {
            this._strikeOnLadder(climb);
        } else if (climb.phase !== "fall") {
            if (this.regenDelay > 0) this.regenDelay -= dt;
            else enemy.stamina = Math.min(enemy.stats.maxStamina, enemy.stamina + (this.aiCfg.staminaRegen ?? 32) * REGEN_ON_LADDER * dt);
        }

        if (events.includes("landed") || events.includes("landedLow")) {
            enemy.landFromLadder(climb.fallHeight, events.includes("landedLow"));
            return;
        }
        if (events.includes("leftBottom") || events.includes("leftTop")) {
            if (enemy.health <= 0 || enemy._pendingLadderDeath) {
                enemy.landFromLadder(0, true);
                return;
            }
            const goHome = !playerAlive || this._climbMode === "home";
            this._endClimb();
            this._ladderGoal = null;
            this._ladderDecideTimer = LADDER_DECIDE_INTERVAL;
            this.navigator.reset();
            if (goHome) {
                this.aiState = AI_STATES.RETURN_HOME;
            } else {
                this.aiState = AI_STATES.CHASE;
                this.stance = "press";
            }
        }
    }

    /** AIGEN
     * prompt: enemy ladder punch/kick damage query, hitting the player on the same ladder or at its ends
     */
    _strikeOnLadder(climb) {
        const { attack } = climb;
        const baseDamage = attack.damage * this.damageScale; // AIMOD: ladder attacks have their own damage
        for (const hit of climb.findHits()) {
            const target = hit.owner;
            if (!target || target.model?.tags?.includes("enemy") || typeof target.takeDamage !== "function") continue;
            hit.rig?.flashPart(hit.part, 0.25);
            target.takeDamage(Math.round(baseDamage * (hit.damageMultiplier ?? 1)), this.enemy, {
                part: hit.part,
                region: hit.region,
                boneName: hit.boneName,
                damageMultiplier: hit.damageMultiplier,
                poiseDamage: attack.poiseDamage, // AIMOD
                hitPoint: hit.hitPoint,
                hitDirection: new THREE.Vector3(0, attack.way, 0),
                severity: 1,
                ladderStamina: attack.takes,
                moveId: `ladder_${attack.way > 0 ? "punch" : "kick"}`,
            });
        }
    }

    _findLadder(enemyPos, targetPos, playerClimbLadder = null) {
        const ladders = game.Scene?.currentScene?.ladders;
        if (!Array.isArray(ladders) || ladders.length === 0) return null;
        let best = null;
        let bestDist = Infinity;
        for (const ladder of ladders) {
            if (!ladder || ladder.folded) continue;
            let end = null;
            if (Math.abs(enemyPos.y - ladder.base.y) <= LADDER_LEVEL_TOL) end = "bottom";
            else if (Math.abs(enemyPos.y - (ladder.base.y + ladder.height)) <= LADDER_LEVEL_TOL) end = "top";
            if (!end) continue;

            const stand = ladder.pointAt(end === "bottom" ? STAND_BOTTOM : STAND_TOP, end === "bottom" ? 0 : ladder.height, this._ladderPoint);
            const dist = Math.hypot(stand.x - enemyPos.x, stand.z - enemyPos.z);
            if (dist > LADDER_MAX_DIST) continue;

            const farY = end === "bottom" ? ladder.base.y + ladder.height : ladder.base.y;
            const reachesTarget = playerClimbLadder === ladder || Math.abs(targetPos.y - farY) <= LADDER_LEVEL_TOL;
            if (!reachesTarget) continue;

            if (dist < bestDist) {
                bestDist = dist;
                best = { ladder, end };
            }
        }
        return best;
    }

    _refreshLadderGoal(dt, enemyPos, targetPos, mode, player = null) {
        if (!this.config.climbsLadders) {
            this._ladderGoal = null;
            return null;
        }
        const playerClimb = mode === "chase" ? player?.controls?.climb ?? null : null;
        const needsLadder = Boolean(playerClimb) || Math.abs(targetPos.y - enemyPos.y) > LADDER_HEIGHT_DIFF;
        if (!needsLadder) {
            this._ladderGoal = null;
            return null;
        }
        if (this._ladderGoal && (this._ladderGoal.ladder.folded || this._ladderGoal.mode !== mode)) {
            this._ladderGoal = null;
        }
        this._ladderDecideTimer -= dt;
        if (this._ladderGoal && this._ladderDecideTimer > 0) return this._ladderGoal;
        this._ladderDecideTimer = LADDER_DECIDE_INTERVAL;
        const found = this._findLadder(enemyPos, targetPos, playerClimb?.ladder ?? null);
        this._ladderGoal = found ? { ...found, mode } : null;
        return this._ladderGoal;
    }

    _updateLadderApproach(dt, vel, enemyPos, speed, player = null) {
        const goal = this._ladderGoal;
        if (!goal) return false;
        const { ladder, end, mode } = goal;
        const top = end === "top";
        const endY = top ? ladder.height : 0;
        const stand = ladder.pointAt(top ? STAND_TOP : STAND_BOTTOM, endY, this._ladderPoint);
        const playerClimb = player?.controls?.climb ?? null;
        const topBlockedByPlayer = top && playerClimb?.ladder === ladder && ladder.rungs - playerClimb.rungHeight < LADDER_TOP_CLEAR;
        const canMount = ladder.canEnemyEnter(end) && !topBlockedByPlayer;

        if (!canMount) {
            const waitSpot = ladder.pointAt(top ? STAND_TOP - LADDER_WAIT_DIST : STAND_BOTTOM + LADDER_WAIT_DIST, endY, this._ladderWait);
            const dWait = Math.hypot(waitSpot.x - enemyPos.x, waitSpot.z - enemyPos.z);
            if (mode === "chase") this.aiState = AI_STATES.CIRCLE_WAIT;
            if (dWait > 0.7) {
                this._walkTo(dt, vel, enemyPos, waitSpot, this.aiCfg.walkSpeed ?? 2.1, null, true);
            } else {
                const k = Math.exp(-10 * dt);
                this.moveVel.x *= k;
                this.moveVel.z *= k;
                vel.x = this.moveVel.x;
                vel.z = this.moveVel.z;
                this._rotateToward(Math.atan2(stand.x - enemyPos.x, stand.z - enemyPos.z), dt, null, 0, 0);
                this.enemy.setState(STATES.IDLE);
                this._playIdle(0.2);
            }
            return true;
        }

        const distToStand = Math.hypot(stand.x - enemyPos.x, stand.z - enemyPos.z);
        if (distToStand <= LADDER_MOUNT_DIST) {
            if (this._startClimb(ladder, end, mode)) return true;
        }
        this._walkTo(dt, vel, enemyPos, stand, speed);
        return true;
    }

    /** AIGEN
     * prompt: a guard with a crossbow stays at a distance, comes after a player he can't see, stops to aim and shoots
     * It only uses CIRCLE_WAIT, so the leash, the group alert and going home work as for everyone else.
     */
    _updateRanged(dt, vel, dist, targetYaw, enemyPos, playerPos) {
        const { toMelee, maxRange, idealRange } = this.config.ranged;
        this.aiState = AI_STATES.CIRCLE_WAIT;
        this.nextOpener = null;
        this.chargeTimer = 0;

        if (this._wantsSwap(dt, dist < toMelee.distance, toMelee.time) && this._startWeaponSwap()) return;
        if (!this.hasSight || dist > maxRange) {
            // AIGEN: a crossbowman without sight or out of range follows up/down a ladder while keeping his crossbow
            if (this._ladderGoal && this._updateLadderApproach(dt, vel, enemyPos, this.aiCfg.returnSpeed, this._player)) return;
            this._walkTo(dt, vel, enemyPos, playerPos, this.aiCfg.returnSpeed, this.hasSight ? targetYaw : null);
            return;
        }
        const drawing = dist < toMelee.distance && this._swapCooldown <= 0; // about to draw the blade, so he doesn't start to aim
        const ready = !drawing && this._loaded && !this._reload && this.attackCooldownTimer <= 0 && !this._playerDown && (this.coordinator?.canShoot() ?? true);
        if (!ready) {
            this._updateStrafeDir(dt);
            this._holdDistance(dt, vel, playerPos.x - enemyPos.x, playerPos.z - enemyPos.z, dist, idealRange, this.aiCfg.walkSpeed);
            return;
        }
        // he walks a little sideways to the player, so he stops and turns to them first
        const off = Math.abs(Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw)));
        const shot = off <= AIM_READY ? this.attacks.find((m) => m.projectile && this._fitsWeapon(m)) : null;
        if (shot && this._startAttackMove(shot)) {
            this.coordinator?.noteShot();
            return;
        }
        const k = Math.exp(-10 * dt);
        this.moveVel.x *= k;
        this.moveVel.z *= k;
        vel.x = this.moveVel.x;
        vel.z = this.moveVel.z;
        this._rotateToward(targetYaw, dt, null, 0, 0);
        this.enemy.setState(STATES.IDLE);
        this._playIdle(0.2);
    }

    /** AIGEN
     * prompt: he doesn't switch back and forth: the player has to stay near or far for a moment, and there is a pause between two changes
     */
    _wantsSwap(dt, wanted, seconds) {
        this._swapFor = wanted ? this._swapFor + dt : 0;
        return this._swapFor >= seconds && this._swapCooldown <= 0;
    }

    _startWeaponSwap() {
        const move = this.attacks.find((m) => m.weaponSwap && this._fitsWeapon(m));
        return Boolean(move) && this._startAttackMove(move);
    }

    _setWeaponMode(mode) {
        this.weaponMode = mode;
        this._swapFor = 0;
        this._swapCooldown = this.config.ranged.swapCooldown;
        this.nextOpener = null;
        this.enemy.setWeaponMode(mode);
        if (mode === "ranged") this.coordinator?.releaseToken(this.enemy, 0);
    }

    _tickCrossbow(dt) {
        this._swapCooldown = Math.max(0, this._swapCooldown - dt);
        const reload = this._reload;
        if (reload) {
            const before = reload.time;
            reload.time += dt * reload.rate;
            const passed = (at) => before < at && reload.time >= at;
            if (passed(RELOAD_TIMES.lock)) playSfx("crossbowReload", { at: this.enemy });
            if (passed(RELOAD_TIMES.loaded)) this._loaded = true;
            if (reload.time >= reload.length) this._reload = null; // the next idle or walk takes the left arm back
        }
        this.enemy.setStringDraw(reload ? getReloadDraw(reload.time) : Number(this._loaded), reload ? reload.time >= RELOAD_TIMES.bolt : this._loaded);
    }

    /** AIGEN
     * prompt: the bolt flies from the muzzle to the player's chest and leads them a little, but hardly leaves the way he faces
     * Without sight he shoots straight ahead, into whatever hides the player.
     */
    _shootBolt(move) {
        const scene = game.Scene?.currentScene;
        const model = this.enemy.model;
        const hand = model.getBone("RightHand");
        const player = this._player;
        if (!scene?.root || !hand || !player?.model) return;
        const { speed, range, radius, damage, poiseDamage, predict = 0 } = move.projectile;
        model.root.updateMatrixWorld(true);
        const muzzle = new THREE.Vector3(...this.config.ranged.weapon.muzzle).applyMatrix4(hand.matrixWorld);
        const from = model.getBone("UpperTorso")?.getWorldPosition(new THREE.Vector3()) ?? null;
        const direction = new THREE.Vector3(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));

        const playerPos = player.model.getPosition();
        if (this._hasLineOfSight(model.getPosition(), playerPos, player.model)) {
            const chest = player.hurtboxRig?.parts?.find((part) => part.region === "upperTorso")?.boneObj?.getWorldPosition(new THREE.Vector3())
                ?? playerPos.clone().setY(playerPos.y + 1.3);
            const lead = (muzzle.distanceTo(chest) / speed) * predict;
            const to = chest.sub(muzzle);
            to.x += this._playerVel.x * lead;
            to.z += this._playerVel.z * lead;
            const wanted = Math.atan2(to.x, to.z) - this.facingYaw;
            const yaw = this.facingYaw + THREE.MathUtils.clamp(Math.atan2(Math.sin(wanted), Math.cos(wanted)), -AIM_SPREAD, AIM_SPREAD);
            const flat = Math.max(0.5, Math.hypot(to.x, to.z));
            direction.set(Math.sin(yaw) * flat, to.y, Math.cos(yaw) * flat);
        }

        new Bolt(scene, muzzle, direction, { speed, range, radius, damage: Math.round(damage * this.damageScale), poiseDamage, team: "enemy", owner: this.enemy, moveId: move.id, from });
        playSfx("crossbowShoot", { at: this.enemy });
        this._loaded = false; // he charges it as soon as he stands or walks again
    }

    /** AIGEN
     * prompt: the far leap slam punishes a player who heals
     * Rolled once per drink, for moves with a healChance. It doesn't wait for the pause between attacks, only for the move's own cooldown.
     */
    _tryHealPunish(player, dist, targetYaw) {
        const drinking = player.actState === ACT_STATES.HEALING;
        const started = drinking && !this._sawDrink;
        this._sawDrink = drinking;
        if (!started || !this.hasSight || this.winded || !this._hasAttackToken() || !(this.coordinator?.canSwing(this.enemy) ?? true)) return false;
        const off = Math.abs(Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw)));
        if (off > THREE.MathUtils.degToRad(this.aiCfg.attackFacing ?? 60)) return false;
        const move = this.attacks.find((m) => m.healChance > 0 && this._fitsWeapon(m) && !this._onCooldown(m) && dist >= m.healRange[0] && dist <= m.healRange[1] && this.enemy.stamina >= m.staminaCost);
        if (!move || Math.random() >= move.healChance || !this._startAttack(move)) return false;
        this.nextOpener = null;
        this.chargeTimer = 0;
        this.coordinator?.noteSwing(this.enemy);
        return true;
    }

    /** AIGEN
     * prompt: circle toward the ring slot assigned by the group coordinator
     */
    _steerToSlot(dt, toPlayerX, toPlayerZ) {
        this.slotTimer -= dt;
        if (this.slotTimer > 0) return;
        this.slotTimer = 0.8;
        const slotAngle = this.coordinator?.getSlotAngle(this.enemy);
        if (slotAngle === undefined) return;
        const diff = slotAngle - Math.atan2(-toPlayerX, -toPlayerZ);
        const error = Math.atan2(Math.sin(diff), Math.cos(diff));
        if (Math.abs(error) > 0.35) this.strafeDir = error > 0 ? 1 : -1;
    }

    /** AIMOD
     * prompt 1: charge and chase the player along the navmesh, swinging only with line of sight and when the group allows
     * prompt 2: don't swing at empty air: an opener starts only when the player is in front of the enemy, otherwise it turns on the spot first
     */
    _updateChase(dt, vel, dist, targetYaw, enemyPos, playerPos, player = null) {
        if (!this._hasAttackToken() || this.winded) {
            this.aiState = AI_STATES.CIRCLE_WAIT;
            return;
        }

        // AIGEN: follow the player up or down a ladder when one links their levels
        if (this._ladderGoal && this._updateLadderApproach(dt, vel, enemyPos, this.aiCfg.chaseSpeed, player)) {
            return;
        }

        const canSwing = this.hasSight && this.attackCooldownTimer <= 0 && (this.coordinator?.canSwing(this.enemy) ?? true);
        // AIMOD: commit to an opener first, then close to its own range; repick if it no longer fits
        const planned = this.nextOpener;
        if (!planned || this._onCooldown(planned) || dist < (planned.minRange ?? 0) || this.enemy.stamina < (planned.staminaCost ?? 20)) {
            this.nextOpener = this._pickOpenerMove(dist);
        }
        /** AIGEN
         * prompt: a close-only move (the hilt strike) is never planned from afar; once the player stands within its reach it gets one chance roll per approach
         */
        const closeMove = this.attacks.find((m) => m.closeOnly && m.isOpener && !this._onCooldown(m) && dist <= (m.maxRange ?? 1.3) && this.enemy.stamina >= (m.staminaCost ?? 20));
        this._closeRollTimer -= dt;
        if (!closeMove && this.nextOpener?.closeOnly) this.nextOpener = null; // the player stepped away: don't chase for it
        // AIMOD: prompt: rolled every time he is ready to swing while the player stands close, not once per approach (a short timer stops a roll on every frame of a pivot)
        if (closeMove && canSwing && this.nextOpener !== closeMove && this._closeRollTimer <= 0) {
            this._closeRollTimer = 0.25;
            if (Math.random() < (closeMove.closeChance ?? 0.35)) this.nextOpener = closeMove;
            else if (this.nextOpener?.closeOnly) this.nextOpener = null;
        }
        /** AIGEN
         * prompt: a player who stays far away can be answered with a far move at any time, instead of being followed with a close one planned
         * Rolled about once a second while he is ready to swing and the player is in the move's range.
         */
        this._farRollTimer -= dt;
        if (canSwing && this._farRollTimer <= 0) {
            this._farRollTimer = 1;
            const farMove = this.attacks.find((m) => m.farChance && !this._onCooldown(m) && dist >= m.minRange && dist <= m.maxRange && this.enemy.stamina >= m.staminaCost);
            if (farMove && Math.random() < farMove.farChance) this.nextOpener = farMove;
        }
        const opener = this.nextOpener;
        const inRange = opener && dist <= (opener.maxRange ?? this.aiCfg.attackRange);
        // AIGEN: only swing when the player is in front of it
        const offFacing = Math.abs(Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw)));
        const facingPlayer = opener?.anyDirection || offFacing <= THREE.MathUtils.degToRad(this.aiCfg.attackFacing ?? 60); // AIMOD: + anyDirection
        if (canSwing && inRange && facingPlayer && this._startAttack(opener)) {
            this.nextOpener = null;
            this.chargeTimer = 0;
            this.coordinator?.noteSwing(this.enemy);
            return;
        }
        if (canSwing && inRange && !facingPlayer) {
            // AIGEN: ready and in reach but looking away: a rear move first, else stand and pivot for a moment; STRAFE would hand straight back to CHASE without turning
            if (this._tryRearMove(dist, targetYaw)) return;
            this._enterPivot(targetYaw);
            return;
        }
        // AIMOD: prompt: an opener with a short reach (the hilt strike) must be closed on before it strafes, or it hovers at the strafe distance forever
        const closeEnough = Math.min(this.aiCfg.attackRange * 0.75, opener?.maxRange ?? Infinity);
        if (this.hasSight && dist <= closeEnough) {
            this._enterStrafe(); // close enough but can't swing yet
            return;
        }

        const charging = this.chargeTimer > 0;
        if (charging) this.chargeTimer -= dt;
        else this.enemy.consumeStamina(this.aiCfg.chaseStaminaDrain * dt, 0);

        const speed = charging ? this.aiCfg.chargeSpeed : this.aiCfg.chaseSpeed;
        if (this.hasSight && dist < 4) {
            this.moveVel.x = (playerPos.x - enemyPos.x) / dist * speed;
            this.moveVel.z = (playerPos.z - enemyPos.z) / dist * speed;
            vel.x = this.moveVel.x;
            vel.z = this.moveVel.z;
            this._rotateToward(targetYaw, dt, null, 0, 0);
            this.enemy.setState(STATES.JOG);
            this._playJog(0.15);
        } else {
            this._walkTo(dt, vel, enemyPos, playerPos, speed, this.hasSight ? targetYaw : null);
        }
    }

    /** AIGEN
     * prompt: the homing step must arrive when the hitbox starts, so turn clip time into real seconds, counting the faster swing (swing.speed)
     */
    _realTimeUntil(move, clipTime) {
        const from = this.attackTimer;
        if (clipTime <= from) return 0;
        // AIGEN: prompt: the slow build-up before a strike (creep) counts as the real seconds that are left of it
        const creep = move.creep;
        if (creep && from < creep.to && clipTime >= creep.to) return Math.max(0, creep.from - from) + Math.max(0, creep.seconds - this._creepTime) + clipTime - creep.to;
        const swingAt = Math.max(from, Math.min(clipTime, move.swing?.at ?? clipTime));
        const hang = move.leap && clipTime > move.hold?.at ? this._holdLeft : 0; // AIGEN: a leap glides in over its whole hang, instead of arriving early and hovering
        return hang + (swingAt - from) / (move.windupSpeed ?? 1) + (clipTime - swingAt) / (move.swing?.speed ?? 1); // AIMOD
    }

    /** AIGEN
     * prompt 1: a massive delay before the leap slam that gradually gets faster, like the grab, for any move ("creep")
     * prompt 2: creep in the air: slow down into it softly, or he freezes in the middle of his flip
     * Its speed goes from full to a crawl over `ease` seconds, then up again as u^k (u: the share of the seconds that passed). k is what makes it
     * arrive at `to` in time, at exactly full speed, so nothing jerks when the creep ends.
     * Returns how much clip time passes in this frame.
     */
    _tickCreep({ from, to, seconds, ease }, dt) {
        const mean = (to - from) / seconds;
        const crawl = 0.3 * mean; // slow, but never still
        const e = ease / seconds;
        const k = Math.max(1, (1 - crawl) / Math.max(0.01, mean - crawl - (1 - crawl) * e / 3) - 1);
        const passed = (time) => { // clip time after this many seconds
            const u = Math.min(1, time / seconds);
            const slowing = e > 0 ? (e / 3) * (1 - Math.max(0, 1 - u / e) ** 3) : 0;
            return seconds * (crawl * u + (1 - crawl) * (slowing + u ** (k + 1) / (k + 1)));
        };
        const before = passed(this._creepTime);
        this._creepTime += dt;
        return passed(this._creepTime) - before;
    }

    _updateAttack(dt, vel, distToPlayer, targetYaw) {
        const move = this.currentMove;
        // AIGEN: a held attack's timer runs at a tenth of the speed, in step with its clip
        /** AIGEN
         * prompt: play a move's swing faster than its wind-up (swing {at, speed}) and speed its wind-up a little (windupSpeed); the timer stays in clip time
         */
        let step = move.hold && !this._holdDone && this.attackTimer >= move.hold.at ? this._tickHold(dt) : dt;
        this._clipSpeed = 1;
        const holding = this._holdAction && this.attackTimer >= move.hold.at; // AIGEN: a held move's wind-up can be sped up too, up to its hold
        if (!holding && this._speedAction) { // AIMOD: was skipped until the hold had ended
            const swung = move.swing && this.attackTimer >= move.swing.at;
            this._clipSpeed = swung ? move.swing.speed : (move.windupSpeed ?? 1);
            if (move.creep && this._creepTime < move.creep.seconds && this.attackTimer >= move.creep.from) this._clipSpeed = this._tickCreep(move.creep, dt) / dt; // AIGEN
            this._speedAction.timeScale = this._clipSpeed;
            step *= this._clipSpeed;
        }
        this.attackTimer += step;
        if (move.windup && this.attackTimer >= move.windup.duration) this._endWindup(); // AIGEN
        // AIGEN: telegraphed moves glow brighter until the active frames, and stop when they end
        if (move.telegraph) {
            const activeStart = move.activeStart ?? 0.34;
            this.enemy.setWeaponGlow?.(this.attackTimer < (move.activeEnd ?? 0.6) ? Math.min(1, this.attackTimer / activeStart) : 0);
        }

        // Track player during wind-up before lunge starts
        const lungeStart = move.lungeStart ?? 0.25;
        /** AIMOD
         * prompt: a combo follow-up keeps turning toward the player faster and longer, until just before its swing, so walking sideways doesn't dodge the second hit
         */
        const isFollowup = this._isFollowup;
        // AIMOD: every sequence, opener or follow-up, keeps steering until just before its swing commits
        const reAim = this._reAimWindow(move); // AIGEN
        const trackUntil = reAim?.until ?? move.trackUntil ?? Math.max(lungeStart, (move.activeStart ?? 0.34) - (this.aiCfg.chainTrackLead ?? 0.04)); // AIMOD: a move can set its own; + reAim
        if (this._faceYaw !== null) {
            // AIGEN: turn into the roll, then back to the player once the step is over
            const rolling = this.attackTimer <= lungeStart + (move.lungeDuration ?? 0.28);
            this._rotateToward(rolling ? this._faceYaw : targetYaw, dt, 60, 0, 0, THREE.MathUtils.degToRad(rolling ? 1400 : 500) * dt);
        } else if (this.attackTimer < trackUntil && move.rearAngle == null) { // AIMOD: a rear move's clip does the turning
            // AIMOD: a chained follow-up only turns as far as its budget, so a player who got well behind is still missed
            const rate = isFollowup ? (this.aiCfg.chainTurnRate ?? 900) : (this.aiCfg.attackTurnRate ?? 600);
            /** AIMOD
             * prompt: the body locks onto the player's real position like normal tracking, and only blends into the predicted swing direction (walking velocity, shifted left, capped in angle) over the last moments before the swing commits
             */
            const pos = this.enemy.model.getPosition();
            const px = this._playerPos.x - pos.x;
            const pz = this._playerPos.z - pos.z;
            const plainYaw = Math.atan2(px, pz); // where a normal lock-on looks
            let aimYaw = plainYaw;
            if (Math.hypot(px, pz) > 0.5) {
                const predict = reAim?.predict ?? move.predict ?? (isFollowup ? (this.aiCfg.chainPredict ?? 1.0) : (this.aiCfg.openerPredict ?? 1.0)); // AIMOD: a move can set its own
                const aS = move.activeStart ?? 0.34;
                const hitStart = reAim?.hit ?? aS + ((move.activeEnd ?? 0.60) - aS) * (move.hitboxDelay ?? this.aiCfg.hitboxDelay ?? 1 / 3); // AIMOD: + reAim
                const speedNow = this._clipSpeed || 1;
                // how far ahead the player is predicted: the real time until the hit lands, capped
                const lead = Math.max(0, Math.min(this.aiCfg.predictLeadMax ?? 0.6, (hitStart - this.attackTimer) / speedNow)) * predict
                    + (move.leadWave ? Math.max(0, Math.hypot(px, pz) - move.shockwave.forward) / move.shockwave.speed : 0); // AIGEN: plus the wave's way to the player
                let ox = this._playerVel.x * lead;
                let oz = this._playerVel.z * lead;
                const len = Math.hypot(ox, oz);
                const cap = move.leadWave ? Infinity : this.aiCfg.chainPredictMax ?? 2.2; // AIMOD: the angle limit below is enough for a wave
                if (len > cap) { ox *= cap / len; oz *= cap / len; }
                let ax = px + ox;
                let az = pz + oz;
                // shift the aim point toward its left (perpendicular to the line to the player) to make up for the swing landing right of centre
                const alen = Math.hypot(ax, az);
                const skew = move.aimSkew ? move.aimSkew.slope * (move.aimSkew.distance - alen) : 0; // AIGEN: a swing that cuts across the body lands off centre by a different amount at each distance
                const offset = (move.aimOffset ?? this.aiCfg.aimOffset ?? 0.25) + skew; // AIMOD
                if (alen > 0.5) {
                    const lx = az / alen; // left of the line (dx, dz) is (dz, -dx)
                    const lz = -ax / alen;
                    ax += lx * offset;
                    az += lz * offset;
                }
                // the predicted direction may differ from the real bearing by at most predictAngleMax
                let delta = Math.atan2(Math.sin(Math.atan2(ax, az) - plainYaw), Math.cos(Math.atan2(ax, az) - plainYaw));
                const maxDelta = THREE.MathUtils.degToRad(this.aiCfg.predictAngleMax ?? 35);
                delta = Math.max(-maxDelta, Math.min(maxDelta, delta));
                // smoothstep from the lock-on to the prediction over the last predictBlendTime seconds before the aim commits
                const blendTime = Math.max(0.01, this.aiCfg.predictBlendTime ?? 0.35);
                const t = Math.max(0, Math.min(1, 1 - ((trackUntil - this.attackTimer) / speedNow) / blendTime));
                aimYaw = plainYaw + delta * (t * t * (3 - 2 * t));
            }
            const maxStep = THREE.MathUtils.degToRad(rate) * dt;
            const applied = this._rotateToward(aimYaw, dt, this.aiCfg.attackTurnSmoothing ?? 30, 0, 0, Math.max(0, move.freeTurn || reAim ? maxStep : Math.min(isFollowup ? this._chainTurnLeft : this._openerTurnLeft, maxStep))); // AIMOD: freeTurn ignores the turn budget; past it the enemy stops tracking and swings where it faces. A reAim turn ignores it too, or a player who circled through the whole combo would leave none for it
            if (reAim) { /* AIMOD: costs nothing */ } else if (isFollowup) this._chainTurnLeft -= Math.abs(applied); // follow-ups spend the combo's turn budget
            else this._openerTurnLeft -= Math.abs(applied); // AIGEN: an opener has its own budget of the same size
        }

        if (move.leap?.aim) this._aimLeap(move.leap, distToPlayer); // AIGEN

        const lungeEnd = lungeStart + (move.lungeDuration ?? 0.28);
        const activeStart = move.activeStart ?? 0.34;
        const activeEnd = move.activeEnd ?? 0.60;
        const hitStart = activeStart + (activeEnd - activeStart) * (move.hitboxDelay ?? this.aiCfg.hitboxDelay ?? 1 / 3);
        const silent = Boolean(move.projectile || move.weaponSwap); // AIGEN: no shout and no whoosh: nothing is swung
        if (!silent && !this._voicePlayed && this.attackTimer >= activeStart) { // AIMOD: the shout as the active window opens
            this._voicePlayed = true;
            playAttackVoice(this.enemy, move);
        }
        /** AIGEN
         * prompt: some sounds aren't in time with their moves
         * The whoosh started when the weapon was already in front of the player and got loud after that. It now starts early enough to be loudest as the weapon passes, in real seconds, so a slowed wind-up counts too.
         * Every hit window has its own, so the three thrusts of the flurry are heard three times.
         */
        const swings = move.hitWindows ?? [{ start: hitStart, end: activeEnd }];
        const nextSwing = swings[this._swingsHeard];
        if (nextSwing && !silent) { // AIMOD: + silent
            const left = this._realTimeUntil(move, move.hitWindows ? nextSwing.start + (nextSwing.end - nextSwing.start) / 3 : hitStart); // when the blade is fastest
            if (left <= enemySwingLead(this.enemy, move)) {
                this._swingsHeard++;
                playEnemySwing(this.enemy, move, left);
            }
        }
        /** AIGEN
         * prompt: shake the camera when the grab strikes, as if the strike were so fast that it makes a huge wind
         */
        if (move.strikeShake && !this._strikeShaken && this.attackTimer >= move.strikeShake.time) {
            this._strikeShaken = true;
            shakeCamera(move.strikeShake.strength, { at: this.enemy, range: 26, duration: move.strikeShake.duration });
        }
        const stepping = this.attackTimer >= lungeStart && this.attackTimer <= lungeEnd;
        const home = reAim?.step ?? move.lungeHome; // AIGEN
        /** AIGEN
         * prompt 1: he stands still in the pause and steps in with the second swing
         * prompt 2: the step can end before the hit (until), so he doesn't slide while he spins on one foot
         */
        const reAimStep = reAim?.step && this.attackTimer >= (reAim.step.from ?? 0) && this.attackTimer <= (reAim.step.until ?? Infinity);
        const homing = reAimStep || !reAim?.step && move.lungeHome && this.attackTimer >= (move.lungeHome.from ?? lungeStart) && this.attackTimer <= lungeEnd;
        if (stepping || homing) {
            let forward = 0;
            let side = 0; // positive to its right
            if (stepping) {
                const progress = (this.attackTimer - lungeStart) / Math.max(0.001, move.lungeDuration ?? 0.28);
                /** AIMOD
                 * prompt: a step to the side can curve in toward the player: the angle moves from lungeAngle to lungeAngleEnd over the step, and the facing keeps tracking, so the step ends in front of the player
                 */
                const angle = THREE.MathUtils.degToRad((move.lungeAngle ?? 0) + ((move.lungeAngleEnd ?? move.lungeAngle ?? 0) - (move.lungeAngle ?? 0)) * progress);
                // AIMOD: a sped-up swing covers the same distance in less time
                const speed = (move.lungeSpeed ?? 6.5) * (1 - progress * 0.35) * (this._clipSpeed || 1);
                forward = Math.cos(angle) * speed;
                side = Math.sin(angle) * speed;
            }
            const fwdX = Math.sin(this.facingYaw);
            const fwdZ = Math.cos(this.facingYaw);
            /** AIGEN
             * prompt 1: a homing step (lungeHome {standoff, max}) speeds up so the enemy closes on a player who walks backwards, down to the standoff distance and at most max m/s
             * prompt 2: the claws still missed a retreating player: keep closing during the wind-up (lungeHome.from), be at the standoff distance when the hitbox starts instead of when the step ends, and match the speed the player backs away at
             */
            if (homing) {
                const timeLeft = Math.max(0.1, this._realTimeUntil(move, reAim?.step ? reAim.step.until ?? reAim.hit : hitStart)); // AIMOD: + reAim
                const retreat = this._playerVel.x * fwdX + this._playerVel.z * fwdZ;
                const needed = (distToPlayer - home.standoff) / timeLeft + retreat;
                forward = Math.max(forward, reAimStep ? home.speed : 0, Math.min(home.max, needed)); // AIMOD: + speed, so the step is there even with the player close
            }
            this.attackTrail.x = fwdX * forward - fwdZ * side;
            this.attackTrail.z = fwdZ * forward + fwdX * side;
        } else if (move.lungeCreep && this.attackTimer >= move.lungeCreep.from && this.attackTimer < lungeStart) {
            /** AIGEN
             * prompt: just before the grab strikes he moves forward slowly, which shows that it is coming, and gets faster until he goes full speed
             */
            const share = (this.attackTimer - move.lungeCreep.from) / (lungeStart - move.lungeCreep.from);
            const speed = distToPlayer > (move.lungeHome?.standoff ?? 0) ? move.lungeCreep.speed * share ** 1.5 : 0; // never past the distance he strikes from
            this.attackTrail.x = Math.sin(this.facingYaw) * speed;
            this.attackTrail.z = Math.cos(this.facingYaw) * speed;
        } else {
            const decay = Math.exp(-12 * dt);
            this.attackTrail.x *= decay;
            this.attackTrail.z *= decay;
        }
        /** AIGEN
         * prompt: a leaping boss never lands on the head of a player who ran under it: it drifts off to its own side of them
         */
        if (this._lift > 0 && distToPlayer < 1.3 && this.attackTimer >= lungeStart) { // AIMOD: only once he moves; a boss that rises on the spot stays there
            const pos = this.enemy.model.getPosition();
            const away = Math.atan2(pos.x - this._playerPos.x, pos.z - this._playerPos.z);
            this.attackTrail.x = Math.sin(away) * 5;
            this.attackTrail.z = Math.cos(away) * 5;
        }
        vel.x = this.attackTrail.x;
        vel.z = this.attackTrail.z;

        // Active blade sweep
        /** AIMOD
         * prompt: the hitbox starts a third of the way into the move's active window instead of at its very start, so a swing that has only just begun can't hit
         */
        // AIMOD: a move with hitWindows is only active inside the current window
        const hitWindow = this._currentHitWindow(move);
        const isActive = move.hitWindows
            ? hitWindow !== null
            : this.attackTimer >= hitStart && this.attackTimer <= activeEnd;

        // AIGEN: the weapon itself is watched, also in a move that hits with something else on top; punches and rolls don't swing it
        // AIGEN: prompt: blend the hits of a combo into each other: the sword can dip into the floor while a follow-up fades in, and that isn't a landing, so it is watched from the swing on
        const swingFrom = move.creep?.to ?? move.swing?.at; // AIGEN: + creep
        const blendingIn = this._isFollowup && move.clipStart && swingFrom && this.attackTimer < swingFrom; // AIMOD
        if (this.config.weapon && !move.harmless && !move.punch && !blendingIn) { // AIMOD: + blendingIn
            this._bladeGround.update(this.enemy.model, this.config.weapon, { activeStart, activeEnd, wave: Boolean(move.shockwave?.damage) }, this.attackTimer, dt, this.enemy); // AIMOD: + wave
        }

        /** AIGEN
         * prompt: weapon trails, only around the damage window: a blend can turn the weapon fast without hitting
         */
        const cutting = move.hitWindows ? move.hitWindows.some((w) => this.attackTimer >= w.start && this.attackTimer <= w.end) : this.attackTimer >= activeStart && this.attackTimer <= activeEnd;
        if (cutting && this.config.weapon && !move.harmless && !move.punch && move.trail !== false && !move.hitboxes && (!move.hitbox || move.grab)) {
            this._trail.sample(this.enemy.model, this.config.weapon);
        }
        // AIGEN: prompt: a streak of wind along the grab's strike, to go with the camera shake
        if (move.strikeShake && this.attackTimer >= move.strikeShake.time && this.attackTimer <= activeEnd) this._sampleWind();

        // AIGEN: a roll's i-frames
        if (move.iFrames) this._setDodging(this.attackTimer >= move.iFrames.from && this.attackTimer <= move.iFrames.to);

        if (isActive && !move.harmless) { // AIMOD: a roll or backstep never hits
            this._checkBladeHitbox(move);
            // AIGEN: the hand caught the player, so this attack is over
            if (this.aiState === AI_STATES.GRABBING) {
                vel.x = 0;
                vel.z = 0;
                return;
            }
        } else {
            this._hasPrevBlade = false;
            this._setDebugBladeVisible(false);
        }

        // AIGEN: the slam's ring leaves once
        // AIMOD: or several rings, one every interval; cancelling the attack cancels the rest
        const wave = move.shockwave;
        if (wave && this._shockwavesSent < wave.count && this.attackTimer >= wave.time + this._shockwavesSent * wave.interval) {
            this._sendShockwave(wave, this._shockwavesSent === 0);
            this._shockwavesSent += 1;
        }

        /** AIGEN
         * prompt: the bolt leaves, or the other weapon is in his hand, once per move at its time; a move that is cancelled before that does neither
         */
        if (move.projectile && !this._boltShot && this.attackTimer >= move.projectile.time) {
            this._boltShot = true;
            this._shootBolt(move);
        }
        if (move.weaponSwap && !this._weaponSwapped && this.attackTimer >= move.weaponSwap.time) {
            this._weaponSwapped = true;
            this._setWeaponMode(move.weaponSwap.to);
        }

        // Optional branching combo chain if player is still in range and stamina suffices
        const comboStart = move.comboWindowStart ?? move.stateDuration ?? 0.9;
        if (!this._comboChecked && this.attackTimer >= comboStart) {
            this._comboChecked = true;
            this._guaranteedChain = false;
            const nextMove = this._pickFollowupMove(move, distToPlayer);
            const guaranteed = this._guaranteedChain;
            if (nextMove && this._startAttackMove(nextMove, true, guaranteed)) {
                if (guaranteed) this.coordinator?.noteSwing(this.enemy); // AIGEN: one stun-lock at a time
                return;
            }
        }

        if (this.attackTimer >= (move.stateDuration ?? 1.0)) {
            this._cancelAttack();
            this.attackCooldownTimer = move.nextDelay ?? this.aiCfg.attackCooldown ?? 1.0; // AIMOD
            this.aiState = AI_STATES.RECOVER;
            // AIGEN: recovery is the total opening counted from activeEnd, and the clip's own tail is part of it
            const baseRecover = this.behavior.recoverDuration ?? 0.35;
            const tail = ((move.stateDuration ?? 1.0) - (move.activeEnd ?? 0.6)) / (this._clipSpeed || 1); // AIMOD: clip time to real time
            this.stateTimer = move.recovery != null ? Math.max(baseRecover, move.recovery - tail) : baseRecover;
            this.enemy.setState(STATES.IDLE);
        }
    }

    /** AIGEN
     * prompt: when the player dies, enemies finish their attack animation first, and only then go on to their next state
     * No follow-up is started, and the short recovery after the attack still plays. The dead player can't be hit again.
     * Moves end before their clip does (stateDuration), which keeps a fight going; here the clip plays to its real end.
     * @returns {boolean} false once there is nothing left to finish
     */
    _finishAttack(dt, vel, player) {
        if (this.aiState === AI_STATES.ATTACK && this.currentMove) {
            const pos = this.enemy.model.getPosition();
            const body = player?.model?.getPosition() ?? pos;
            this._playerVel.x = 0; // nothing left to aim ahead of
            this._playerVel.z = 0;
            this._comboChecked = true;
            this._lastSwing = this.enemy.model.currentAction;
            this._updateAttack(dt, vel, Math.hypot(body.x - pos.x, body.z - pos.z), Math.atan2(body.x - pos.x, body.z - pos.z));
        } else if (this.aiState === AI_STATES.RECOVER && this.stateTimer > 0) {
            const swing = this._lastSwing;
            const playing = swing && swing === this.enemy.model.currentAction && swing.time < swing.getClip().duration - 0.05;
            if (!playing) {
                this.stateTimer -= dt;
                this._settleIdle(); // AIMOD: was a blend
            }
        } else {
            this._lastSwing = null;
            return false;
        }
        this._applyPhysics(dt, vel);
        return true;
    }

    /** AIGEN
     * prompt: a short streak of wind along the First Remnant's grab strike
     * A flat ribbon that the tip of his sword draws through the air.
     */
    _sampleWind() {
        const weapon = this.config.weapon;
        const bone = weapon?.bladeTip && this.enemy.model.root.getObjectByName(weapon.bone ?? "RightHand");
        if (!bone) return;
        bone.updateWorldMatrix(true, false);
        const tip = new THREE.Vector3(...weapon.bladeTip).applyMatrix4(bone.matrixWorld);
        const side = new THREE.Vector3(Math.cos(this.facingYaw), 0, -Math.sin(this.facingYaw)).multiplyScalar(0.35);
        this._wind.samplePoints(tip.clone().sub(side), tip.add(side), { color: 0x9a9fa8, alpha: 0.3, life: 0.35 });
    }

    /** AIGEN
     * prompt: start a slam's ring in front of the enemy; a player the blade already hurt isn't hit again by the ring of the same swing
     */
    _sendShockwave(wave, first = true) {
        const scene = game.Scene?.currentScene;
        if (!scene?.root) return;
        const center = this.enemy.model.getPosition().clone();
        center.x += Math.sin(this.facingYaw) * wave.forward;
        center.z += Math.cos(this.facingYaw) * wave.forward;
        new Shockwave(scene, center, this.enemy, {
            radius: wave.radius,
            speed: wave.speed,
            damage: Math.round(wave.damage * this.damageScale),
            poiseDamage: wave.poiseDamage,
            spent: Boolean(this.currentMove?.harmless) || (first && this._moveHurt), // AIMOD: later rings always have to be dodged; a harmless move only shows its wave
            moveId: this.currentMove?.id, // AIGEN: for the fight report
            // AIGEN: prompt: a slam can break up the ground and send its wave straight ahead
            look: wave.look,
            shape: wave.shape,
            width: wave.width,
            endWidth: wave.endWidth,
            growFrom: wave.growFrom, // AIGEN
            endSphere: wave.endSphere, // AIGEN
            yaw: this.facingYaw,
            color: wave.color, // AIGEN
            glow: wave.glow, // AIGEN
            knockdown: wave.knockdown, // AIGEN
        });
    }

    /** AIGEN
     * prompt: Geron's twin cleave has to aim for its second hit too, instead of only once at the beginning
     * prompt 2: the second hit has to punish a badly timed roll, so he also steps after the player (step)
     * @returns {{until: number, hit: number, step: object|null}|null} when to stop aiming, when that hit lands and how he closes in, between two hits of which the second has reAim
     */
    _reAimWindow(move) {
        const next = move.hitWindows?.findIndex((w) => this.attackTimer < w.start) ?? -1;
        if (next < 1 || !move.hitWindows[next].reAim || this.attackTimer <= move.hitWindows[next - 1].end) return null;
        const { start, end } = move.hitWindows[next];
        return {
            until: start - (this.aiCfg.chainTrackLead ?? 0.04),
            hit: (start + end) / 2, // the blade crosses his front in the middle of the window
            step: move.hitWindows[next].step,
            predict: move.hitWindows[next].predict, // AIGEN: how far this hit leads a moving player, if not like the rest of the move
        };
    }

    /** AIGEN
     * prompt: find the hit window the attack is in; entering a new one lets the move hit again and doesn't sweep the blade across the gap
     * @returns {{start: number, end: number, damage: number}|null} null between windows, or for a move without hitWindows
     */
    _currentHitWindow(move) {
        if (!move.hitWindows) return null;
        const delay = move.hitboxDelay ?? this.aiCfg.hitboxDelay ?? 1 / 3;
        const open = move.hitWindows.find((w) => this.attackTimer >= w.start + (w.end - w.start) * delay && this.attackTimer <= w.end) ?? null;
        if (open && open !== this._hitWindow) {
            this.hitTargets.clear();
            this._hasPrevBlade = false;
        }
        this._hitWindow = open;
        return open;
    }

    /** AIMOD
     * prompt: sweep every hitbox of the move (both hands for a bare-handed attack), each from its own previous position
     */
    _checkBladeHitbox(move) {
        const model = this.enemy.model;
        if (!model?.root) return;

        const boxes = move.hitboxes ?? [move.hitbox ?? this.config.weapon ?? {}];
        model.root.updateMatrixWorld(true);

        for (let i = 0; i < boxes.length; i++) {
            const wb = boxes[i];
            const boneName = wb.bone ?? "RightHand";
            const bone = model.getBone?.(boneName) ?? model.root.getObjectByName(boneName);
            if (!bone) continue;

            const blade = (this._blades[i] ??= {
                prevBase: new THREE.Vector3(),
                prevTip: new THREE.Vector3(),
                currBase: new THREE.Vector3(),
                currTip: new THREE.Vector3(),
                mesh: null,
            });

            const baseArr = wb.bladeBase ?? [0, 0.08, -0.05];
            const tipArr = wb.bladeTip ?? [0, 0.08, -0.95];
            const radius = wb.radius ?? 0.12;

            blade.currBase.set(baseArr[0], baseArr[1], baseArr[2]).applyMatrix4(bone.matrixWorld);
            blade.currTip.set(tipArr[0], tipArr[1], tipArr[2]).applyMatrix4(bone.matrixWorld);

            if (!this._hasPrevBlade) {
                blade.prevBase.copy(blade.currBase);
                blade.prevTip.copy(blade.currTip);
            }

            this._swingDir.subVectors(blade.currTip, blade.prevTip);
            if (this._swingDir.lengthSq() < 1e-6) {
                this._swingDir.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
            } else {
                this._swingDir.normalize();
            }

            this._updateDebugBlade(blade, radius);

            const hits = HurtboxRegistry.querySweptBlade(
                blade.prevBase,
                blade.prevTip,
                blade.currBase,
                blade.currTip,
                radius,
                this.enemy,
                4
            );

            this._applyHits(hits, move);
        }
        this._hasPrevBlade = true;

        // AIGEN: the blade goes first; from mid-swing, also cover the space it passes over at point-blank range
        const window = this._hitWindow; // AIGEN: the middle of the current window, for a move that hits several times
        const midSwing = ((window?.start ?? move.activeStart ?? 0.34) + (window?.end ?? move.activeEnd ?? 0.60)) / 2; // AIMOD
        if (this.attackTimer >= midSwing && !move.grab) { // AIMOD: only the hand can grab
            const height = this.config.height ?? 2.2;
            this._applyHits(this._closeRange.query(model.getPosition(), this.facingYaw, height, this.enemy), move);
        }

        for (const blade of this._blades) {
            blade.prevBase.copy(blade.currBase);
            blade.prevTip.copy(blade.currTip);
        }
    }

    /** AIGEN
     * prompt: share one damage path between the blade and close-range queries so a target is hit once per swing
     */
    _applyHits(hits, move) {
        for (const hit of hits) {
            const owner = hit.owner;
            if (!owner || this.hitTargets.has(owner)) continue;
            // Only damage non-enemy targets (Player)
            if (owner.model?.tags?.includes("enemy")) continue;

            // AIGEN: a grab catches instead of hurting; i-frames at first contact avoid it for good, like any other hit
            if (move.grab) {
                this.hitTargets.add(owner);
                if (this._beginGrab(move, owner)) return;
                continue;
            }

            if (typeof owner.takeDamage === "function") {
                this.hitTargets.add(owner);
                hit.rig?.flashPart(hit.part, 0.25);
                const dealt = owner.takeDamage(Math.round((move.damage ?? 24) * (this._hitWindow?.damage ?? 1) * this.damageScale), this.enemy, { // AIMOD: each hit window and health phase has its own multiplier
                    part: hit.part,
                    region: hit.region,
                    boneName: hit.boneName,
                    poiseDamage: move.poiseDamage ?? 20,
                    hitPoint: hit.hitPoint,
                    hitDirection: this._swingDir.clone(),
                    severity: this._hitWindow?.severity ?? move.severity ?? 1.0, // AIMOD: a hit window can push less than the rest of the move
                    knockdown: this._hitWindow?.knockdown ?? move.knockdown ?? null, // AIGEN: a hit window can knock down on its own, like the flurry's third thrust
                    dodgeGrace: this._hitWindow?.dodgeGrace ?? 0, // AIGEN: this much longer than its i-frames, a roll still avoids the hit
                });
                if (dealt > 0) this._moveHurt = true; // AIGEN: read by _sendShockwave()
                // AIGEN: only a hit that staggered the player counts (not a dodge, parry, block or a powered-through hit)
                if (dealt > 0 && owner.state === STATES.STAGGER) this._moveLanded = true;
                if (dealt > 0 && owner.grab?.fling) this._moveDowned = true; // AIGEN: only a knockdown throws him right at the hit
            }
        }
    }

    /** AIGEN
     * prompt: the riposte in reverse: hold the player at a fixed distance, play the paired clips on both, and hurt the player at the clip's hit times
     * returns false when the player can't be grabbed (i-frames, dead, already held)
     */
    _beginGrab(move, target) {
        if (!target.canBeGrabbed?.()) return false;
        const enemy = this.enemy;
        const model = enemy.model;
        const { hitClip, victimClip, keepShield, distance, hits } = move.grab; // AIMOD: + keepShield

        // Face each other on the line between them. The player is moved to the distance; what a wall or an edge
        // behind them doesn't allow, the enemy steps back instead.
        const pos = model.getPosition();
        const other = target.model.getPosition();
        const dx = other.x - pos.x;
        const dz = other.z - pos.z;
        const dist = Math.hypot(dx, dz);
        const yaw = dist > 0.01 ? Math.atan2(dx, dz) : this.facingYaw;
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        const gap = distance - dist;
        const moved = slideCharacter(target, fwdX * gap, fwdZ * gap, model);
        if (gap - moved > 0.01) slideCharacter(enemy, -fwdX * (gap - moved), -fwdZ * (gap - moved), target.model);

        this._cancelAttack();
        this.knockback.set(0, 0, 0);
        this.moveVel.x = 0;
        this.moveVel.z = 0;
        this.nextOpener = null;
        this.facingYaw = yaw;
        this.leanPitch = 0;
        this.leanRoll = 0;
        model.setRotation(0, yaw, 0);
        target.beginGrabbed({ clip: victimClip, yaw: yaw + Math.PI, attacker: enemy, keepShield }); // AIMOD: + keepShield

        this.aiState = AI_STATES.GRABBING;
        playEnemyGrab(enemy); 
        const hasClip = Boolean(hitClip && model.hasAnimation(hitClip));
        if (hasClip) {
            model.playOnce(hitClip, 0.08);
            model.currentAction.timeScale = 1;
        } else {
            this._playIdle(0.12);
        }
        const lastHit = hits.length ? hits[hits.length - 1].time : 0;
        const duration = (hasClip ? model.actions.get(hitClip)?.getClip?.()?.duration : null) ?? lastHit + 0.8;
        this._grab = { target, hits, next: 0, time: 0, duration, bladeDown: move.grab.bladeDown ?? null }; // AIMOD: + bladeDown
        this._bladeGround.reset(); // AIGEN: the thrust itself may have touched the floor already
        return true;
    }

    _updateGrab(dt) {
        const grab = this._grab;
        if (grab) {
            grab.time += dt;
            /** AIGEN
             * prompt: the First Remnant's sword made no sound when he slams it to the ground at the end of his grab
             * The blade is only watched during attacks, so a grab says when its blade comes down: bladeDown { from, until, force }, in seconds of the hit clip; force is how much louder than a normal landing
             */
            if (grab.bladeDown && this.config.weapon) {
                const { from, until, force = 1 } = grab.bladeDown;
                this._bladeGround.update(this.enemy.model, this.config.weapon, { activeStart: from, activeEnd: until }, grab.time, dt, this.enemy, force);
            }
            while (grab.next < grab.hits.length && grab.time >= grab.hits[grab.next].time) {
                const hit = grab.hits[grab.next++];
                const last = grab.next === grab.hits.length;
                const dealt = grab.target.takeGrabHit(Math.round(hit.damage * this.damageScale), this.enemy, {
                    region: "upperTorso",
                    severity: last ? 1.6 : 1.0,
                    hitDirection: new THREE.Vector3(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw)),
                });
                if (dealt > 0 && !hit.throw) game.hitstopTimer = last ? 0.09 : 0.05; // AIMOD: clips keep playing during hitstop, so the player would hit the floor before being thrown
                if (hit.fx) this._playGrabFx(hit.fx, grab.target); // AIGEN
                if (hit.slam) grabSlam(grab.target, this.enemy); // AIGEN
                if (hit.throw) grab.target.throwFromGrab?.(this.enemy, this.facingYaw, hit.throw); // AIGEN
            }
        }
        this._rotateToward(this.facingYaw, dt, null, 0, 0);
        this._applyPhysics(dt, { x: 0, z: 0 });
        if (grab && grab.time < grab.duration) return;

        this._grab = null;
        this.attackCooldownTimer = this.aiCfg.attackCooldown ?? 1.0;
        this.coordinator?.releaseToken(this.enemy, 1.0);
        this.aiState = AI_STATES.RECOVER;
        this.stateTimer = this.behavior.recoverDuration ?? 0.35;
        this.enemy.setState(STATES.IDLE);
    }

    /** AIGEN
     * prompt 1: a grab hit can show an effect at the held player's chest, like the First Remnant's dark blast
     * prompt 2: the blast has a sound, by the same name as the effect
     */
    _playGrabFx(name, target) {
        const fx = GRAB_FX[name];
        const scene = game.Scene?.currentScene;
        const chest = target.hurtboxRig?.parts?.find((part) => part.region === "upperTorso")?.boneObj;
        if (!fx || !scene || !chest) return;
        const at = chest.getWorldPosition(new THREE.Vector3());
        fx(scene, at);
        playSfx(name, { at });
    }

    /** Lets go of the player at once, for an enemy that died or was reset in the middle of a grab. */
    dropGrab() {
        const grab = this._grab;
        this._grab = null;
        grab?.target.endGrab(this.enemy);
    }

    _updateDebugBlade(blade, radius) {
        const base = blade.currBase;
        const tip = blade.currTip;
        const debugEnabled = Boolean(game?.Debug?.enabled && game?.Debug?.showWireframe !== false);
        if (!debugEnabled) {
            this._setDebugBladeVisible(false);
            return;
        }

        if (!blade.mesh) {
            const geom = new THREE.CylinderGeometry(1, 1, 1, 10, 1, false);
            const mat = new THREE.MeshBasicMaterial({
                color: 0xff2222,
                wireframe: true,
                depthTest: false,
                transparent: true,
                opacity: 0.9,
            });
            blade.mesh = new THREE.Mesh(geom, mat);
            blade.mesh.renderOrder = 999;
        }

        const sceneRoot = game?.Scene?.currentScene?.root;
        if (sceneRoot && blade.mesh.parent !== sceneRoot) {
            sceneRoot.add(blade.mesh);
        }

        this._tmpDir.subVectors(tip, base);
        const len = Math.max(0.05, this._tmpDir.length());
        this._tmpMid.copy(base).addScaledVector(this._tmpDir, 0.5);
        this._tmpDir.normalize();
        this._tmpQuat.setFromUnitVectors(this._yAxis, this._tmpDir);

        blade.mesh.visible = true;
        blade.mesh.position.copy(this._tmpMid);
        blade.mesh.quaternion.copy(this._tmpQuat);
        blade.mesh.scale.set(radius, len, radius);
    }

    _setDebugBladeVisible(visible) {
        if (!visible) this._closeRange.hide(); // AIGEN
        for (const blade of this._blades) {
            if (blade.mesh) blade.mesh.visible = visible;
        }
    }

    /** AIGEN
     * prompt: fix Geron's head spinning when he is hit while walking: take the look-at turn off before the hit flinch runs, so neither reads the other's turn as the clip's own pose
     * (the mixer doesn't rewrite a bone whose track never changes, like the head in GeronWalk, so nothing else resets it)
     */
    undoHeadLookAt() {
        this._undoLegTurn(); // AIGEN: same reason
        if (!this._hasHeadQuatHistory || !this._headBone) return;
        if (this._headBone.quaternion.equals(this._lastOutputHeadQuat)) this._headBone.quaternion.copy(this._lastBaseHeadQuat);
        this._hasHeadQuatHistory = false;
    }

    /** AIGEN
     * prompt: enemies strafe left and right without turning their bodies, which looks awkward
     * There is no clip for walking sideways, so the hips and legs turn to where he walks (target, from _matchLegSpeed), the chest turns only
     * a part of the way with them, and the head keeps looking at the player. facingYaw stays as it is, so his aim, guard and attacks don't change.
     * Runs after the flinch and before the head. undoHeadLookAt() takes it off again before the next frame.
     */
    updateLegTurn(dt) {
        const turn = this._legTurn;
        const root = this.enemy.model?.root;
        if (!root) return;
        const walking = getCurrentRate(this.enemy.model) !== null && !this.enemy.isDead;
        const target = walking ? turn.target : 0;
        const step = (target - turn.yaw) * (1 - Math.exp(-(walking ? 8 : 14) * dt)); // quicker out of it, so it is gone before an attack hits
        const limit = walking ? LEG_TURN_RATE * dt : Infinity;
        turn.yaw += Math.max(-limit, Math.min(limit, step));
        turn.chest = turn.yaw * CHEST_SHARE;
        if (Math.abs(turn.yaw) < 0.002) return;

        turn.bones ??= ["LowerTorso", "UpperTorso"].map((name) => ({ bone: root.getObjectByName(name), base: new THREE.Quaternion(), output: new THREE.Quaternion() }));
        const [hips, chest] = turn.bones;
        if (!hips.bone || !chest.bone) return;
        hips.base.copy(hips.bone.quaternion);
        chest.base.copy(chest.bone.quaternion);
        hips.bone.quaternion.premultiply(this._tmpQuat.setFromAxisAngle(this._yAxis, turn.yaw));
        // the chest hangs on the hips, so turn it back around the same upright axis, seen from the hips
        this._tmpDir.copy(this._yAxis).applyQuaternion(this._legQuat.copy(hips.base).invert());
        chest.bone.quaternion.premultiply(this._tmpQuat.setFromAxisAngle(this._tmpDir, turn.chest - turn.yaw));
        for (const part of turn.bones) part.output.copy(part.bone.quaternion);
        turn.applied = true;
    }

    /** AIGEN: only bones that nothing has written since; the mixer already reset the others. */
    _undoLegTurn() {
        if (!this._legTurn.applied) return;
        this._legTurn.applied = false;
        for (const { bone, base, output } of this._legTurn.bones) {
            if (bone.quaternion.equals(output)) bone.quaternion.copy(base);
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
            desiredYaw = Math.max(-maxHeadTurn, Math.min(maxHeadTurn, rel - this._legTurn.chest)); // AIMOD: the chest already turned a little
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

    /** AIMOD
     * prompt: optionally cap how far one call may turn (radians) and return how far it did, so a chained attack can spend a turn budget
     */
    _rotateToward(targetYaw, dt, turnSpeed = null, targetPitch = 0, targetRoll = 0, maxStep = null) {
        const model = this.enemy.model;
        if (!model) return;
        if (model.root && model.root.rotation.order !== "YXZ") {
            model.root.rotation.order = "YXZ";
        }
        const speed = turnSpeed ?? this.aiCfg.turnSpeed ?? 8.5;
        const diff = Math.atan2(Math.sin(targetYaw - this.facingYaw), Math.cos(targetYaw - this.facingYaw));
        // AIMOD: unless a caller passes its own limit, nothing turns faster than turnRate, so a player circling fast gets behind
        const limit = maxStep ?? THREE.MathUtils.degToRad(this.aiCfg.turnRate ?? 110) * dt;
        const step = Math.max(-limit, Math.min(limit, diff * Math.min(1, dt * speed)));
        this.facingYaw += step;
        const leanAlpha = 1 - Math.exp(-10 * dt);
        this.leanPitch += (targetPitch - this.leanPitch) * leanAlpha;
        this.leanRoll += (targetRoll - this.leanRoll) * leanAlpha;
        model.setRotation(this.leanPitch, this.facingYaw, this.leanRoll);
        return step;
    }

    /** AIGEN
     * prompt 1: during the grab's leap he looks straight down at the player, up and down as well as left and right, so it's clear he is about to thrust at them
     * prompt 2: he holds his stance upright in the air first and only leans down at the player just before the thrust (leap.aimFrom)
     * prompt 3: he faces the player up and down during the whole hold too, so the tilt can be complete earlier (leap.aimUntil) and then follows the player
     * The angle follows his height, so he is upright again when he lands.
     */
    _aimLeap(leap, distToPlayer) {
        const from = leap.aimFrom ?? leap.from;
        const u = Math.max(0, Math.min(1, (this.attackTimer - from) / ((leap.aimUntil ?? leap.fall) - from)));
        const lean = u * u * (3 - 2 * u); // starts and ends softly
        this.leanPitch = Math.atan2(this._leapHeight(), Math.max(2.5, distToPlayer)) * lean; // no steeper for a player right under him, or the long blade goes through the floor
        this.enemy.model.setRotation(this.leanPitch, this.facingYaw, this.leanRoll);
    }

    /** AIGEN
     * prompt: lift the whole body off the ground during a leap, so the locked-on camera looks up; returns the height in metres above the take-off at this moment of the clip
     */
    _leapHeight() {
        const leap = this.aiState === AI_STATES.ATTACK ? this.currentMove?.leap : null;
        const t = this.attackTimer;
        if (!leap || t <= leap.from || t >= leap.land) return 0;
        if (t < leap.peak) return leap.height * Math.sin(((t - leap.from) / (leap.peak - leap.from)) * Math.PI / 2); // slows toward the top
        if (t < leap.fall) return leap.height;
        const u = (t - leap.fall) / (leap.land - leap.fall);
        return leap.height * (1 - u * u); // speeds up toward the ground
    }

    _applyPhysics(dt, velocity) {
        const model = this.enemy.model;
        const cc = this.enemy.cc;

        let sepX = 0;
        let sepZ = 0;
        if (
            this.coordinator &&
            this.aiState !== AI_STATES.CRITICAL_VICTIM &&
            this.aiState !== AI_STATES.GET_UP && // AIGEN: no separation push while rising
            this.aiState !== AI_STATES.GRABBING && // AIGEN: nor while holding the player
            this.aiState !== AI_STATES.SCRIPTED && // AIGEN: nor during a boss intro or phase change
            this.aiState !== AI_STATES.ATTACK
        ) {
            const sep = this.coordinator.getSeparationVector(this.enemy);
            sepX = sep.x;
            sepZ = sep.z;
        }

        // AIGEN: own movement stops at edges; knockback doesn't, so the player can still knock enemies off
        const wanted = { x: velocity.x + sepX, z: velocity.z + sepZ };
        const lift = this._leapHeight(); // AIGEN
        const climb = lift - this._lift; // AIGEN: metres up (or down) this tick
        const leaping = this.aiState === AI_STATES.ATTACK && (lift > 0 || this._lift > 0); // AIGEN: a cancelled leap just falls
        /** AIGEN
         * prompt: dust as a leaping boss takes off and lands. A slam with a wave brings its own as it lands
         */
        if (this.aiState === AI_STATES.CLIMBING) return; // AIGEN: ladder stamina regen runs inside _updateClimb at half rate
        if (this.aiState === AI_STATES.ATTACK) {
            if (lift > 0 && this._lift === 0) groundImpact(game.Scene?.currentScene, model.getPosition(), { size: 0.8 });
            else if (lift === 0 && this._lift > 0 && !this.currentMove?.shockwave) groundImpact(game.Scene?.currentScene, model.getPosition(), { size: 1.6 });
        }
        this._lift = lift;
        model.lockLift = lift; // AIGEN: the locked-on camera looks up at it
        const own = limitToGround(model, wanted, dt, lift); // AIMOD
        this.edgeBlocked = own.x === 0 && own.z === 0 && Math.hypot(wanted.x, wanted.z) > 0.5;
        const push = this.aiState === AI_STATES.CRITICAL_VICTIM || this.aiState === AI_STATES.GET_UP || this.aiState === AI_STATES.GRABBING ? null : getLedgePush(model, cc); // AIMOD: no ledge push while rising

        const totalX = own.x + this.knockback.x + (push?.x ?? 0) * 3;
        const totalZ = own.z + this.knockback.z + (push?.z ?? 0) * 3;
        const decay = Math.exp(-6.0 * dt);
        this.knockback.multiplyScalar(decay);

        // AIMOD: the leap sets the height itself; on the ground, a flat floor can't hold the capsule
        let hMove;
        if (leaping) {
            cc.controller.computeColliderMovement(model.collider, { x: totalX * dt, y: climb, z: totalZ * dt }, 8);
            hMove = cc.controller.computedMovement();
        } else {
            hMove = moveAcrossGround(model, cc, totalX * dt, totalZ * dt);
        }
        let dy = hMove.y;

        if (leaping || (hMove.grounded && this.verticalVelocity <= 0)) { // AIMOD: no gravity during the leap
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

        // AIGEN: turn around when circling is blocked by a wall or another body
        if (this.aiState === AI_STATES.STRAFE || this.aiState === AI_STATES.CIRCLE_WAIT) {
            this._flipIfBlocked(dt, Math.hypot(velocity.x, velocity.z), Math.hypot(hMove.x, hMove.z) / dt);
        }

        const pos = model.getPosition();
        model.setPosition(pos.x + hMove.x, pos.y + dy, pos.z + hMove.z);
    }
}
