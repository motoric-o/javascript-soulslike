/** AIGEN
 * Reusable Enemy extending Character:
 * - Reuses Character health, stamina, poise, posture, and states (STAGGER vs STUNNED)
 * - Uses CharacterController movement + HurtboxRig + ProceduralHurtAnimator + EnemyAI
 * - Attaches placeholder sword mesh to RightHand matching weapon config
 */
import * as THREE from "three";
import ModelObject from "../../Engine/GameObjects/3D/ModelObject.js";
import CharacterController from "../../Engine/GameObjects/Physics/CharacterController.js";
import { HurtboxRig, HurtboxRegistry } from "../combat/HurtboxRig.js";
import ProceduralHurtAnimator from "../combat/ProceduralHurtAnimator.js";
import { game } from "../scripts/Game.js";
import { setSkinnedBounds } from "./skinnedBounds.js"; // AIGEN
import { createEnemyConfig } from "../data/enemies/EnemyConfigSchema.js";
import Character, { STATES } from "./Character.js";
import EnemyAI, { AI_STATES } from "./EnemyAI.js"; // AIGEN: AI_STATES, only idle enemies sleep
import { applyGroundOffset } from "../../Engine/Util/ThreeHelpers.js";
import { stretchAlongY } from "../items/Item.js"; // AIMOD: blade stretch shared with the player's items
import { registerCrossbowClips, setBoltVisible, setStringDraw } from "../combat/crossbowClips.js"; // AIGEN
import { registerLadderClips } from "./ladderClips.js"; // AIGEN: mirrored ladder clips for bandits and guards
import { registerShieldClips } from "../combat/shieldClips.js"; // AIGEN: masked shield-arm clips for guarding enemies
import { registerGetUpClips } from "../combat/getUpClips.js"; // AIGEN: temporary get-up clips after a critical hit
import { removeClipYaw } from "../combat/stunClips.js"; // AIGEN: a parried enemy no longer turns away
import LootOrb from "./LootOrb.js"; // AIGEN: world pick-up orb for enemy drops
import { getItemTemplate } from "../items/ItemFactory.js"; // AIGEN: to find directDrop items
import { MAX_SLOPE_CLIMB_ANGLE, MIN_SLOPE_SLIDE_ANGLE } from "./groundChecks.js"; // AIGEN: shared slope limits
import { ensureCombatMaterial, resetDissolve } from "../vfx/ShaderPresets.js"; // AIMOD: combat material for the dissolve
import { blockSparks, bloodSpurt, bloodDirection, parryRing } from "../vfx/ParticlePresets.js"; // AIMOD: blood instead of sparks
import Shockwave from "../combat/Shockwave.js"; // AIGEN
import CloudAura from "../vfx/CloudAura.js"; // AIGEN
import ShiningEyes from "../vfx/ShiningEyes.js"; // AIGEN
import DeathDissolve from "../vfx/DeathDissolve.js"; // AIGEN: dissolve and dust shared with the player
import { hitsWithHeavyBlade, playDeathSounds, playEnemyDeath, playCriticalCry, playEnemyHurt, playSfx, playWeaponHit } from "../audio/SoundFX.js"; // AIGEN: combat sounds
import { KNOCKDOWNS } from "../combat/knockdowns.js"; // AIGEN: ladder fall back landing
import { fallDamageShare } from "../data/fallDamage.js"; // AIGEN: fall damage after falling off a ladder
import { ENEMY_HITS_TO_FALL } from "../data/ladderCombat.js"; // AIGEN

const LADDER_LANDING = 0.6; // AIGEN: Knockdown_Launch clip time just before the back hits the floor

// AIGEN: enemy death timeline (seconds), fall angle (rad) and lift to keep the body above ground
// AIMOD: the dissolve starts at fadeStart / clipFadeStart and takes `dissolve` s; dust keeps drifting `dustLinger` s after the body is gone
const DEATH = Object.freeze({ fall: 0.65, fadeStart: 1.0, end: 1.6, clipFadeStart: 1.55, clipEnd: 2.25, angle: 1.4, lift: 0.18, dissolve: 1.4, dustLinger: 1.6 });

const EYES_OUT = 1.2; // AIGEN: seconds until shining eyes have gone out after a death
const PARRIED_STAGGER = 0.9; // AIGEN: seconds a boss is staggered by a parry that leaves it some posture
// AIMOD: the sleep distances of both enemy placement branches combined: the farther ones, so nothing visibly pops in, plus a height limit because the Lower Kingdom lies right under the town
const SLEEP = Object.freeze({ far: 65, near: 55, farHeight: 25, nearHeight: 20 }); // metres; far puts an enemy to sleep, near wakes it up

export default class Enemy extends Character {
    /** AIMOD
     * prompt: store the spawn options (facing, pack, patrol route) before the AI is created
     */
    constructor(config, model, cc, spawnPos, options = {}) {
        const normalized = createEnemyConfig(config);
        super(normalized.name, normalized.stats, model, cc);
        this.config = normalized;
        this.baseConfig = normalized; // AIGEN: never changes; config is replaced when a health phase starts
        this.phaseIndex = 0;
        this.behavior = normalized.behavior;
        this.spawnPos = spawnPos.clone();
        this.spawnYaw = options.yaw ?? 0; // AIGEN: facing at the post (0 faces +z)
        this.pack = options.pack ?? null; // AIGEN: enemies sharing a pack name alert each other
        this.patrol = Array.isArray(options.patrol) ? options.patrol : []; // AIGEN: [x, z] points walked back and forth from the post
        this.posture = this.stats.maxPosture ?? 100; // AIMOD: posture is an enemy-only mechanic, so Character no longer has it
        this.postureRegenDelay = 0;
        this.isDead = false;
        this.respawnTimer = 0;
        this.lastDamagedTime = -Infinity;
        this.recentDamage = 0;
        this.recentDamageTimer = 0;
        this._death = null; // AIGEN: active death animation state
        this._fadeMaterials = null; // AIGEN: cloned materials used for the death fade
        this._lootOrb = null; // AIGEN: unclaimed drop orb, removed when this enemy respawns
        /** AIGEN
         * prompt: a boss waits at its post until its encounter starts, can be hidden until it is needed, and never comes back once beaten
         */
        this.present = true; // false: hidden, untouchable and not updated
        this.sleeping = false; // AIGEN: paused and hidden while idle and far from the player
        this.posed = false; // AIGEN: true while a cutscene pose holds it (CutsceneDirector.hold)
        this.dormant = false; // true: stands at its post and ignores the player
        this.defeated = false; // true: resetToSpawn() no longer revives it
        this.staysDead = false; // AIGEN: a placed enemy that never comes back once killed (WorldEnemies.js)
        this.onDeath = null; // AIGEN: called once, when it dies
        this.ignoresPlayer = false; // AIGEN: true while the player is in a boss arena; MainLoop sets it
        this.encounter = null; // the BossEncounter it belongs to

        this.hurtboxRig = new HurtboxRig(this, this.model, normalized.hurtboxes ?? undefined);
        HurtboxRegistry.register(this.hurtboxRig);
        this.hurtAnimator = new ProceduralHurtAnimator(this.model);
        this.ai = new EnemyAI(this, normalized);
        if (normalized.phases?.length) this.setPhase(0); // AIGEN

        this._weaponMode = this.ai.weaponMode; // AIGEN: which weapon is in his hand, for an enemy with two
        this._stowed = false; // AIGEN: hides weapons and shield while climbing a ladder
        this._baseScale = model?.root?.scale?.x ?? 1; // AIGEN: full body scale before ladder resizing
        this._climbScaleT = 0; // AIGEN: 0 = full height, 1 = 1.8 m ladder height
        this._ladderLastAttacker = null; // AIGEN: credits fall-kill rewards to who knocked it off
        this._pendingLadderDeath = null; // AIGEN: { attacker } while falling dead off a ladder
        this._finishingLadderDeath = false; // AIGEN
        this.gearLoaded = Promise.all([this._attachWeapon(), this._attachShield(), this._attachRangedWeapon()]); // AIMOD: warmUpShaders() waits for the weapon and shield
    }

    /** AIMOD
     * prompt: attach enemy weapon models the way the player's items are (attachConfig with blade stretch), and keep the weapon for the telegraph glow
     */
    _attachWeapon() {
        const wb = this.config.weapon;
        if (!wb || !this.model) return;
        const boneName = wb.bone ?? "RightHand";

        if (wb.modelUrl) {
            return game.Assets.instantiate(wb.modelUrl).then((meshRoot) => { // AIMOD: returns when it hangs on the bone
                if (!meshRoot || !this.model) return;
                const cfg = wb.attachConfig;
                if (cfg) {
                    if (wb.floorEnd) this._floorWeapon = { root: meshRoot, end: new THREE.Vector3(...wb.floorEnd), restZ: cfg.position?.[2] ?? 0, point: new THREE.Vector3() }; // AIGEN: see keepWeaponOffFloor()
                    if (cfg.stretch) stretchAlongY(meshRoot, cfg.stretch);
                    this._prepareWeaponGlow(meshRoot);
                    this.model.attachToBone(cfg.bone ?? boneName, meshRoot, {
                        position: cfg.position ?? [0, 0, 0],
                        rotation: cfg.rotation ?? [0, 0, 0],
                        scale: cfg.scale ?? 1,
                    });
                    this._weaponRoot = meshRoot; // AIGEN
                    this._placeWeapons(); // AIGEN
                    this._applyStowed(); // AIGEN
                } else {
                    if (wb.scale) meshRoot.scale.setScalar(wb.scale);
                    if (Array.isArray(wb.offset)) meshRoot.position.set(...wb.offset);
                    if (Array.isArray(wb.rotation)) meshRoot.rotation.set(...wb.rotation);
                    this._prepareWeaponGlow(meshRoot);
                    this.model.attachToBone(boneName, meshRoot);
                    this._weaponRoot = meshRoot; // AIGEN
                    this._applyStowed(); // AIGEN
                }
            }).catch((err) => {
                console.warn(`[Enemy] Failed to load weapon model ${wb.modelUrl}:`, err);
            });
        }

        if (!wb.bladeBase || !wb.bladeTip) return;

        const base = new THREE.Vector3(...wb.bladeBase);
        const tip = new THREE.Vector3(...wb.bladeTip);
        const dir = tip.clone().sub(base);
        const len = Math.max(0.2, dir.length());
        const mid = base.clone().addScaledVector(dir, 0.5);

        const group = new THREE.Group();
        const bladeMat = new THREE.MeshStandardMaterial({
            color: wb.bladeColor ?? 0x7b8089,
            metalness: 0.7,
            roughness: 0.35,
        });
        const hiltMat = new THREE.MeshStandardMaterial({
            color: wb.hiltColor ?? 0x26211c,
            metalness: 0.3,
            roughness: 0.7,
        });

        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, len), bladeMat);
        blade.position.copy(mid);
        blade.quaternion.copy(quat);

        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), hiltMat);
        guard.position.copy(base);
        guard.quaternion.copy(quat);

        group.add(blade, guard);
        this._prepareWeaponGlow(group);
        this.model.attachToBone(boneName, group);
        this._weaponRoot = group; // AIGEN
        this._applyStowed(); // AIGEN
    }

    /** AIGEN
     * prompt: some guards and bandits carry a crossbow as well as their blade
     */
    _attachRangedWeapon() {
        const weapon = this.config.ranged?.weapon;
        if (!weapon || !this.model) return;
        return game.Assets.instantiate(weapon.modelUrl).then((meshRoot) => {
            if (!meshRoot || !this.model) return;
            this._rangedRoot = meshRoot;
            this.setStringDraw(1);
            this._placeWeapons();
        }).catch((err) => {
            console.warn(`[Enemy] Failed to load weapon model ${weapon.modelUrl}:`, err);
        });
    }

    /** AIGEN
     * prompt: one weapon is in his hand, the other at his hip or on his back
     * Can be called before both have loaded; each goes to its place as it arrives.
     * @param {"melee" | "ranged"} mode
     */
    setWeaponMode(mode) {
        if (this._weaponMode === mode) return;
        this._weaponMode = mode;
        this._placeWeapons();
    }

    _placeWeapons() {
        const { ranged, weapon } = this.config;
        if (!ranged) return;
        const shooting = this._weaponMode === "ranged";
        const place = (root, { bone, position, rotation }, scale) => root && this.model.attachToBone(bone, root, { position, rotation, scale });
        place(this._rangedRoot, shooting ? ranged.weapon.attachConfig : ranged.weapon.stowConfig, ranged.weapon.attachConfig.scale);
        place(this._weaponRoot, shooting ? ranged.bladeStow : { bone: "RightHand", ...weapon.attachConfig }, weapon.attachConfig?.scale ?? 1);
        this._applyStowed(); // AIGEN: keep hidden if currently climbing a ladder
    }

    /** AIGEN
     * prompt: hide the enemy's weapons and shield while climbing without detaching them, working together with _placeWeapons() and death dissolve
     */
    setStowed(on) {
        const next = Boolean(on);
        if (this._stowed === next) return;
        this._stowed = next;
        this._applyStowed();
    }

    _applyStowed() {
        const visible = !this._stowed;
        if (this._weaponRoot) this._weaponRoot.visible = visible;
        if (this._rangedRoot) this._rangedRoot.visible = visible;
        if (this._shieldRoot) this._shieldRoot.visible = visible;
    }

    /** AIGEN
     * prompt: ease enemy body size to 1.8 / config.height while mounting a ladder and back when getting off or rising; lock-on height and hurtboxes follow
     * @param {number} t 0 = normal full size, 1 = 1.8 m ladder size
     */
    setClimbScale(t) {
        const clamped = THREE.MathUtils.clamp(t, 0, 1);
        if (this._climbScaleT === clamped) return;
        this._climbScaleT = clamped;
        const height = this.config?.height ?? 2.2;
        const ratio = THREE.MathUtils.lerp(1, 1.8 / height, clamped);
        this.model?.root?.scale.setScalar(this._baseScale * ratio);
        if (this.model) this.model.lockHeightOffset = height * ratio * 0.62;
    }

    /** AIGEN
     * prompt: his string and bolt follow the shot and the charge
     * @param {number} draw 0 just after the shot, 1 at the lock
     * @param {boolean} [bolt] whether a bolt lies on it
     */
    setStringDraw(draw, bolt = draw >= 1) {
        if (!this._rangedRoot) return;
        setStringDraw(this._rangedRoot, draw);
        setBoltVisible(this._rangedRoot, bolt);
    }

    /** AIGEN
     * prompt: with his higher grip, Geron's halberd sank up to 0.6 m into the floor whenever he planted it (intro, grab, roar); let it slide up through his hand instead
     * - Only for a weapon with `floorEnd` (its lower end, in the space of the weapon's bone); the shaft must run along that bone's Z
     * - Called every render frame after the mixer. It is worked out from the rest position each time, so it never adds up
     * - Only the model moves, not the hitboxes. None of his swings touch the floor with the lower end
     */
    keepWeaponOffFloor() {
        const w = this._floorWeapon;
        const bone = w?.root.parent;
        if (!bone || !this.present) return;

        bone.updateWorldMatrix(true, false);
        const m = bone.matrixWorld.elements;
        const down = -m[9]; // how far the lower end drops per unit along the shaft: 1 is upright, 0 is lying flat
        const below = this.model.root.position.y - w.point.copy(w.end).applyMatrix4(bone.matrixWorld).y;
        // no slide for a shaft that lies nearly flat, as when he falls: that would push it all the way through his hand
        const slide = below > 0 && down > 0 ? Math.min(below / down, 0.8 * Math.min(1, down * 2)) : 0;
        w.root.position.z = w.restZ - slide;
    }

    /** AIGEN
     * prompt: Geron's halberd hangs on its own bone now, but his intro cutscene was animated with it fixed in his right hand; keep it there in clips that don't move that bone
     * - Only for a weapon with `cutsceneGrip`: where the weapon's bone sits in the space of the hand that holds it
     * - Called after the clip has posed the bones
     */
    holdWeaponAsInCutscene() {
        const wb = this.config.weapon;
        const grip = wb?.cutsceneGrip;
        const bone = grip && this.model.getBone(wb.bone);
        const hand = grip && this.model.getBone(grip.bone);
        if (!bone || !hand) return;

        hand.updateWorldMatrix(true, false);
        bone.parent.updateWorldMatrix(true, false);
        const local = bone.parent.matrixWorld.clone().invert().multiply(hand.matrixWorld);
        bone.position.set(...grip.position).applyMatrix4(local);
        bone.quaternion.setFromRotationMatrix(local);
        bone.updateMatrixWorld(true);
    }

    /** AIGEN
     * prompt: hold a shield in the left hand for configs with a shield field, attached like the weapon (not as an EquipableItem, which tracks one owner)
     */
    _attachShield() {
        const sh = this.config.shield;
        if (!sh?.modelUrl || !this.model) return;
        return game.Assets.instantiate(sh.modelUrl).then((meshRoot) => { // AIMOD
            if (!meshRoot || !this.model) return;
            const cfg = sh.attachConfig ?? {};
            this.model.attachToBone(cfg.bone ?? "LeftHand", meshRoot, {
                position: cfg.position ?? [0, 0, 0],
                rotation: cfg.rotation ?? [0, 0, 0],
                scale: cfg.scale ?? 1,
            });
            this._shieldRoot = meshRoot; // AIGEN
            this._applyStowed(); // AIGEN
        }).catch((err) => {
            console.warn(`[Enemy] Failed to load shield model ${sh.modelUrl}:`, err);
        });
    }

    /** AIGEN
     * prompt: is this attacker inside the guard's frontal arc (dot product of facing and the direction to the attacker)
     */
    _isInGuardArc(attacker) {
        if (!attacker?.model || !this.model) return false;
        const pos = this.model.getPosition();
        const aPos = attacker.model.getPosition();
        const dx = aPos.x - pos.x;
        const dz = aPos.z - pos.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.001) return true;
        const yaw = this.ai.facingYaw;
        return (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / len >= (this.config.guard?.arc ?? 0.35);
    }

    /** AIGEN
     * prompt: absorb a frontal hit with the shield: no damage, no poise stagger, only posture drain; at 0 posture the guard breaks into the riposte stun
     */
    _blockHit(attacker, hitInfo) {
        const guard = this.config.guard;
        this.lastDamagedTime = performance.now() * 0.001;
        this.posture = Math.max(0, this.posture - (hitInfo.poiseDamage ?? 0) * (guard.postureMultiplier ?? 0.9));
        this.postureRegenDelay = this.stats.postureRegenDelay ?? 3.5;
        this.hurtAnimator.triggerHit({ region: "leftArm", hitDirection: hitInfo.hitDirection ?? null, severity: 0.5 });
        game.hitstopTimer = 0.035;
        playSfx(this.posture <= 0 ? "guardBreak" : "block", { at: this }); // AIGEN: the hit that breaks the guard sounds like it
        // AIGEN: prompt: sparks where a shield blocks a hit
        const shield = hitInfo.hitPoint ?? this.model.root.getObjectByName("LeftHand")?.getWorldPosition(new THREE.Vector3());
        blockSparks(game.Scene?.currentScene, shield, bloodDirection(null, this.model.getPosition(), attacker?.model?.getPosition?.()), this.posture <= 0 ? 2.5 : hitsWithHeavyBlade(attacker) ? 1.7 : 1);

        if (this.posture <= 0) {
            this.poise = this.stats.maxPoise ?? 30;
            this.ai._setGuardUp(false);
            this.ai.triggerStunned(this.behavior.stunnedDuration ?? 2.3);
        } else {
            this.ai.onBlocked();
        }
        this.ai.onAttacked(false);
        return 0;
    }

    /** AIGEN
     * prompt 1: remember the weapon's meshes and clone their materials (instances of a loaded model share them), so only this enemy's weapon glows
     * prompt 2: the King's sword doesn't glow until he becomes the First Remnant: weapon.glow scales the light the model itself has (0 = none)
     * prompt 3: that light can fade in during his cutscene, so keep the model's own colors
     */
    _prepareWeaponGlow(weaponRoot) {
        const ownGlow = this.config.weapon.glow ?? 1;
        if (ownGlow === 1 && !this.baseConfig.attacks?.some((move) => move.telegraph)) return; // AIMOD: the full move list, because a boss's first phase may have no telegraphed move
        this._weaponMeshes = [];
        weaponRoot.traverse((child) => {
            if (!child.isMesh || !child.material) return;
            child.material = Array.isArray(child.material)
                ? child.material.map((m) => m.clone())
                : child.material.clone();
            const list = Array.isArray(child.material) ? child.material : [child.material];
            // on the mesh, because its materials get replaced
            child.userData.ownLight = list.map(({ emissive, color }) => emissive && { emissive: emissive.clone(), color: color.clone(), lit: emissive.getHex() !== 0 });
            this._weaponMeshes.push(child);
        });
        this.setOwnGlow();
    }

    /** AIGEN
     * prompt 1: drive a red emissive glow on the weapon for telegraphed attacks (0 = off); reads mesh.material each time because the death fade replaces materials
     * prompt 2: keep the light the weapon has by itself; the First Remnant's sword went dark at his first attack
     */
    setWeaponGlow(amount) {
        if (!this._weaponMeshes || amount === this._weaponGlow) return;
        this._weaponGlow = amount;
        this._applyWeaponGlow();
    }

    /** AIGEN
     * prompt: the sword's own light fades in during the cutscene of his change instead of being there at once
     * @param {number} share 0 to 1; leave it out for what the config says
     */
    setOwnGlow(share = this.config.weapon?.glow ?? 1) {
        if (!this._weaponMeshes || share === this._ownGlow) return;
        this._ownGlow = share;
        this._applyWeaponGlow();
    }

    /** AIGEN
     * prompt: the final boss's eyes shine in his fight and in his cutscenes, and go out when he falls
     * Called every frame, also while a cutscene poses him.
     */
    updateAura(dt) {
        this.aura?.update(dt);
        if (!this.eyes) return;
        this._eyeLight = this.isDead ? Math.max(0, (this._eyeLight ?? 1) - dt / EYES_OUT) : 1;
        this.eyes.update(dt, this._eyeLight);
    }

    _applyWeaponGlow() {
        const amount = this._weaponGlow ?? 0;
        const share = this._ownGlow ?? 1;
        for (const mesh of this._weaponMeshes) {
            const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            list.forEach((material, i) => {
                const own = mesh.userData.ownLight[i];
                if (!own) return;
                const { r, g, b } = own.emissive;
                material.emissive.setRGB(Math.max(r * share, 0.95 * amount), Math.max(g * share, 0.08 * amount), Math.max(b * share, 0.03 * amount));
                if (own.lit) material.color.copy(own.color).multiplyScalar(0.15 + 0.85 * share); // unlit, its red paint would still look like a glow near a lamp
            });
        }
    }

    /** AIGEN: apply poise & posture damage; returns "stunned" | "stagger" | "none" */
    applyPoiseAndPostureDamage(poiseDamage = 0) {
        if (poiseDamage <= 0 || this.state === STATES.DEAD) return "none";

        const maxPoise = this.stats.maxPoise ?? 30;
        const maxPosture = this.stats.maxPosture ?? 100;

        this.posture = Math.max(0, this.posture - poiseDamage);
        this.postureRegenDelay = this.stats.postureRegenDelay ?? 3.5;

        if (this.posture <= 0) {
            this.poise = maxPoise;
            return "stunned";
        }

        this.poise = Math.max(0, this.poise - poiseDamage);
        this.poiseRegenDelay = this.stats.poiseRegenDelay ?? 2.5;

        if (this.poise <= 0) {
            this.poise = maxPoise;
            return "stagger";
        }

        return "none";
    }

    /** AIGEN: slowly regenerate posture & reset poise after delay */
    updatePostureAndPoise(dt) {
        if (this.state === STATES.DEAD || this.state === STATES.STUNNED) return;

        const maxPosture = this.stats.maxPosture ?? 100;
        if (this.posture < maxPosture) {
            if (this.postureRegenDelay > 0) {
                this.postureRegenDelay -= dt;
            } else {
                const rate = this.stats.postureRegenRate ?? 8;
                this.posture = Math.min(maxPosture, this.posture + rate * dt);
            }
        }

        const maxPoise = this.stats.maxPoise ?? 30;
        if (this.poise < maxPoise) {
            if (this.poiseRegenDelay > 0) {
                this.poiseRegenDelay -= dt;
            } else {
                this.poise = maxPoise;
            }
        }
    }

    /** AIMOD
     * prompt: a hit alerts the enemy's pack and makes an idle or returning enemy fight, even if the hit kills it
     */
    takeDamage(amount, attacker, hitInfo = {}) {
        if (this.state === STATES.DEAD || this.isDead) return 0;
        if (this.dormant) this.encounter?.start({ skipIntro: true }); // AIGEN: hitting a waiting boss starts its fight at once

        // AIMOD: on a ladder, hits loosen his grip with no shield block, stagger, poise or knockback
        if (this.ai?.climb) return this._takeHitOnLadder(amount, attacker, hitInfo);

        // AIGEN: a raised shield blocks hits from the front; hits from behind, criticals and hits with the guard down go through
        if (this.ai.guardUp && this._isInGuardArc(attacker)) return this._blockHit(attacker, hitInfo);

        const counterMult = this.state === STATES.STUNNED
            ? (this.behavior.counterDamageMultiplier ?? 1.35)
            : 1.0;
        const finalDmg = Math.min(Math.round(amount * counterMult), this.health - this.healthFloor); // AIMOD: never below the line where a boss changes form
        this.health = Math.max(0, this.health - finalDmg);
        this.lastDamagedTime = performance.now() * 0.001;
        this.recentDamage += finalDmg;
        this.recentDamageTimer = 1.6;

        this.hurtAnimator.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: hitInfo.severity ?? 1.0,
        });

        this._spurtBlood(hitInfo, attacker, hitInfo.headshot ? 1.8 : 1); // AIMOD: blood instead of a white flash and sparks, more for a bolt in the head
        playWeaponHit(this.config.hitSound, attacker, { at: this }); // AIMOD: flesh or metal, lower for a greatsword
        playEnemyHurt(this); // AIMOD: hurt voice (remnant growl or grunt); bosses only cry out on critical hits

        if (attacker) this.ai.onAttacked(false); // AIGEN: before the death check so a one-hit kill still alerts the pack

        if (this.health <= 0) {
            this.die(attacker);
            return finalDmg;
        }

        // AIGEN: damage in the last second of a get-up lands, but poise and posture are skipped so a stagger can't snap the enemy upright
        if (this.ai.aiState === "get_up" || this.ai.aiState === "scripted" || this.ai.aiState === "grabbing") return finalDmg; // AIMOD: nor can one interrupt a scripted clip that can be hit

        const poiseOutcome = this.applyPoiseAndPostureDamage(hitInfo.poiseDamage ?? 0);
        const allowStagger = this.behavior.canBeStaggered !== false;
        const kbResist = Math.max(0, Math.min(1, this.behavior.knockbackResistance ?? 0));
        if (poiseOutcome === "stunned" || (poiseOutcome === "stagger" && allowStagger)) {
            // Only apply knockback when enemy is actually staggered or stunned
            let pushDir = null;
            if (attacker?.model && this.model) {
                const ePos = this.model.getPosition();
                const aPos = attacker.model.getPosition();
                const d = new THREE.Vector3(ePos.x - aPos.x, 0, ePos.z - aPos.z);
                if (d.lengthSq() > 1e-6) pushDir = d.normalize();
            }
            if (!pushDir && hitInfo.hitDirection) {
                const d = new THREE.Vector3(hitInfo.hitDirection.x, 0, hitInfo.hitDirection.z);
                if (d.lengthSq() > 1e-6) pushDir = d.normalize();
            }
            if (pushDir && kbResist < 1) {
                this.ai.knockback.addScaledVector(pushDir, 11.5 * (hitInfo.severity ?? 1.0) * (1 - kbResist));
            }
        }

        if (poiseOutcome === "stunned") {
            this._breakPosture(this.behavior.stunnedDuration ?? 2.3); // AIMOD: with its sound
        } else if (poiseOutcome === "stagger" && allowStagger) {
            this.ai.triggerStagger(this.behavior.staggerDuration ?? 0.45);
        }

        return finalDmg;
    }

    /** AIGEN
     * prompt 1: ladder hits cost health without shield block, poise, stagger or knockback; at 0 HP he falls off
     * prompt 2: he falls after 3 hits instead of when his stamina is gone
     */
    _takeHitOnLadder(amount, attacker, hitInfo = {}) {
        const climb = this.ai?.climb;
        if (!climb || this.health <= 0 || climb.phase === "fall") return 0;
        const finalDmg = Math.min(Math.round(amount), this.health - this.healthFloor);
        this.health = Math.max(0, this.health - finalDmg);
        this.lastDamagedTime = performance.now() * 0.001;
        this.recentDamage += finalDmg;
        this.recentDamageTimer = 1.6;
        if (attacker) this._ladderLastAttacker = attacker;

        this.hurtAnimator.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: (hitInfo.severity ?? 1) * 0.7,
        });
        this._spurtBlood(hitInfo, attacker, hitInfo.headshot ? 1.8 : 1);
        playWeaponHit(this.config.hitSound, attacker, { at: this });
        playEnemyHurt(this);
        if (attacker) this.ai.onAttacked(false);

        if (this.health <= 0) {
            this.die(attacker);
            return finalDmg;
        }
        if (climb.shake() && ++climb.hitsTaken >= ENEMY_HITS_TO_FALL) climb.slipPending = true;
        return finalDmg;
    }

    /** AIGEN
     * prompt: enemy landing after falling off a ladder: apply fall damage, finish a ladder death on its back at the landing spot, or get up through GET_UP (Phases 4.1 & 4.3)
     */
    landFromLadder(height, low = false) {
        const dying = this.health <= 0 || Boolean(this._pendingLadderDeath);
        if (!dying) {
            const share = fallDamageShare(height);
            if (share > 0) {
                const dmg = Math.min(Math.ceil(this.stats.maxHealth * share), this.health - this.healthFloor);
                this.health = Math.max(0, this.health - dmg);
                this.lastDamagedTime = performance.now() * 0.001;
                this.recentDamage += dmg;
                this.recentDamageTimer = 1.6;
            }
        }

        if (this.health <= 0 || this._pendingLadderDeath) {
            const attacker = this._pendingLadderDeath?.attacker ?? this._ladderLastAttacker ?? null;
            this._pendingLadderDeath = null;
            this.ai._endClimb({ keepScale: true, keepStowed: false });
            if (!low && this.model?.hasAnimation(KNOCKDOWNS.launch.clip)) {
                this.model.playOnce(KNOCKDOWNS.launch.clip, 0.05);
                this.model.currentAction.timeScale = 1;
                this.model.currentAction.time = LADDER_LANDING;
            }
            if (!low) {
                playSfx("bodyDrop", { at: this, volume: 1.3 });
                if (this.config?.wearsArmor ?? this.config?.hitSound === "hitMetal") playSfx("armorRattle", { at: this, volume: 2 });
            }
            this._finishingLadderDeath = true;
            this.die(attacker, { keepPose: !low });
            this._finishingLadderDeath = false;
            return;
        }

        if (low) {
            this.ai._endClimb();
            this.hurtboxRig.enabled = true;
            this.ai.aiState = AI_STATES.RECOVER;
            this.ai.stateTimer = 0.4;
            this.setState(STATES.IDLE);
            if (this.model?.hasAnimation("Land")) {
                this.model.playOnce("Land", 0.08);
                if (this.model.currentAction) this.model.currentAction.timeScale = 1;
            }
            return;
        }

        this.ai.beginLadderLanding();
    }

    /** AIGEN
     * prompt: replace the hit flash and sparks with a blood spurt, like the souls games
     * At the blade's hit point, or the chest when there isn't one. config.bloodColor tints it per enemy.
     */
    _spurtBlood(hitInfo = {}, attacker = null, scale = 1) {
        const scene = game.Scene?.currentScene;
        if (!scene || !this.model) return;
        let point = hitInfo.hitPoint?.clone?.() ?? null;
        if (!point) {
            const chest = this.model.root?.getObjectByName?.("UpperTorso");
            point = chest ? chest.getWorldPosition(new THREE.Vector3()) : this.model.getPosition().clone().add(new THREE.Vector3(0, 1.2, 0));
        }
        const dir = bloodDirection(hitInfo.hitDirection, this.model.getPosition(), attacker?.model?.getPosition?.());
        bloodSpurt(scene, point, dir, { color: this.config.bloodColor ?? 0x7a0707, scale });
    }

    /** AIMOD
     * prompt: a parry only takes a chunk of a boss's posture and staggers it briefly; the riposte opens when posture runs out. Enemies without parryPostureDamage are stunned at once, as before
     */
    onParried() {
        if (this.state === STATES.DEAD || this.isDead) return;
        if (this.behavior.canBeParried === false) return;
        const postureDamage = this.behavior.parryPostureDamage;
        this.posture = postureDamage == null ? 0 : Math.max(0, this.posture - postureDamage);
        if (this.posture > 0) {
            this.postureRegenDelay = this.stats.postureRegenDelay ?? 3.5;
            this.ai.triggerStagger(PARRIED_STAGGER);
            return;
        }
        this._breakPosture(this.behavior.parriedStunDuration ?? 2.4, 0.12); // AIMOD: with its sound, a moment after the parry's own
    }

    /** AIGEN
     * prompt: an empty posture has its own sound, once, and only when the enemy really gets stunned
     * A guard broken by a hit doesn't come here: _blockHit() plays guardBreak.
     */
    _breakPosture(duration, soundDelay = 0) {
        const wasStunned = this.ai.aiState === "stunned";
        this.ai.triggerStunned(duration);
        if (wasStunned || this.ai.aiState !== "stunned") return; // AIMOD
        playSfx("postureBreak", { at: this, delay: soundDelay });
        // AIGEN: prompt: a small burst at the chest shows the chance for a riposte
        const chest = this.model.root.getObjectByName("UpperTorso")?.getWorldPosition(new THREE.Vector3());
        const yaw = this.ai.facingYaw;
        parryRing(game.Scene?.currentScene, chest, new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 0.5);
    }

    /** AIGEN
     * prompt 1: lock enemy in CRITICAL_VICTIM state for Riposte / Backstab sequence
     * prompt 2: pass critical type (riposte vs backstab) to EnemyAI so it plays CriticalVictim or BackstabVictim
     */
    beginCriticalVictim(type, duration = 1.35, alignYaw = null) {
        if (this.state === STATES.DEAD || this.isDead) return;
        this.ai.beginCriticalVictim(type, duration, alignYaw);
    }

    /** AIGEN: apply critical beat damage (Beat 1 keeps alive >= 1 HP; Beat 2 delivers kill/launch) */
    takeCriticalHit(amount, attacker, hitInfo = {}) {
        if (this.state === STATES.DEAD || this.isDead) return 0;

        let finalDmg = Math.max(1, Math.round(amount));
        if (hitInfo.keepAlive && this.health - finalDmg < 1) {
            finalDmg = Math.max(0, this.health - 1);
        }
        finalDmg = Math.min(finalDmg, this.health - this.healthFloor); // AIGEN

        this.health = Math.max(0, this.health - finalDmg);
        this.lastDamagedTime = performance.now() * 0.001;
        this.recentDamage += finalDmg;
        this.recentDamageTimer = 1.8;

        this.hurtAnimator?.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: hitInfo.severity ?? 1.4,
        });
        this._spurtBlood(hitInfo, attacker, 1.8); // AIGEN: a bigger spurt on each critical beat
        // AIGEN: the stab and pulling the blade out have their own sounds
        const criticalSound = { 1: "criticalImpale", 2: "criticalRipOut" }[hitInfo.beat] ?? this.config.hitSound;
        playWeaponHit(criticalSound, attacker, { at: this, volume: 1.25 }); // AIMOD
        playCriticalCry(this, hitInfo.beat); // AIGEN: prompt: bosses only have hurt sounds on critical hits

        if (attacker) this.ai.onAttacked(true); // AIGEN: alert only, the victim is locked in its animation

        if (hitInfo.knockback && hitInfo.hitDirection) {
            const push = new THREE.Vector3(hitInfo.hitDirection.x, 0, hitInfo.hitDirection.z);
            if (push.lengthSq() > 1e-6) {
                this.ai.knockback.addScaledVector(push.normalize(), hitInfo.knockback);
            }
        }

        if (this.health <= 0) {
            this.die(attacker);
        }
        return finalDmg;
    }

    /** AIGEN
     * prompt: toggle the Rapier collider so dead enemies stop blocking movement and revived ones are solid again
     */
    _setColliderEnabled(enabled) {
        this.model?.collider?.setEnabled?.(enabled);
    }

    /** AIGEN
     * prompt: switch a boss to one of its health phases: a new config made from the original plus the phase's overrides and allowed moves (configs are shared, so the original is never edited)
     */
    setPhase(index) {
        const base = this.baseConfig;
        const phase = base.phases?.[index];
        if (!phase) return;
        this.phaseIndex = index;
        this.config = {
            ...base,
            ai: { ...base.ai, ...(phase.ai ?? {}) },
            behavior: { ...base.behavior, ...(phase.behavior ?? {}) },
            animations: { ...base.animations, ...(phase.animations ?? {}) },
            attacks: phase.moves ? base.attacks.filter((move) => phase.moves.includes(move.id)) : base.attacks,
        };
        this.stats.maxStamina = base.stats.maxStamina * (phase.stamina ?? 1); // AIGEN: a phase can give more stamina
        this.behavior = this.config.behavior;
        this.ai.applyConfig(this.config, phase.damage ?? 1);
    }

    /** AIGEN
     * prompt: hide or show an enemy completely (model, hurtboxes and collider), for boss forms that wait for their turn
     */
    setPresent(on) {
        this.present = on;
        if (this.model?.root) this.model.root.visible = on && !this.sleeping;
        this.hurtboxRig.enabled = on && !this.sleeping;
        this._setColliderEnabled(on && !this.sleeping);
    }

    /** AIGEN
     * prompt 1: pause distant idle enemies (visibility, mixer, hurtbox, collider) so off-area enemies do not burn FPS
     * prompt 2: merge the two enemy placement branches into one sleep system, where only idle enemies sleep so a chase or a walk home never freezes
     */
    setSleeping(sleep) {
        if (this.sleeping === sleep) return;
        if (sleep) this.ai?._endClimb(); // AIGEN: release any ladder before sleeping
        this.sleeping = sleep;
        if (this.model?.root) this.model.root.visible = !sleep;
        if (this.model?.mixer) this.model.mixer.timeScale = sleep ? 0 : 1;
        const solid = !sleep && !this.isDead;
        this.hurtboxRig.enabled = solid;
        this._setColliderEnabled(solid);
    }

    /** AIGEN
     * prompt: decide whether an enemy sleeps from its distance to the player, with a gap between falling asleep and waking so it never flickers
     */
    _shouldSleep(player) {
        if (this.config.isBoss || this.isDead || this.posed || !player?.model) return false;
        if (this.ai.aiState !== AI_STATES.IDLE) return false;
        const pos = this.model.getPosition();
        const target = player.model.getPosition();
        const reach = this.sleeping ? SLEEP.near : SLEEP.far;
        const height = this.sleeping ? SLEEP.nearHeight : SLEEP.farHeight;
        return Math.abs(pos.y - target.y) > height || Math.hypot(pos.x - target.x, pos.z - target.z) > reach;
    }

    /** AIGEN
     * prompt: a boss form that changes at a share of its health can't be hurt below that line, by any hit; 0 for everything else
     */
    get healthFloor() {
        const share = this.config.changeAt;
        if (!share || !this.encounter?.hasNextForm(this)) return 0;
        return Math.min(this.health, Math.ceil(share * this.stats.maxHealth));
    }

    // AIMOD: return early if already dead so rewards can't be granted twice; disable collider on death; start ladder fall first if killed on a ladder
    die(attacker, { keepPose = false } = {}) {
        if (this.isDead) return;
        // AIGEN: dying on a ladder falls first; dust, loot and dissolve begin on landing (Phase 4.3)
        if (this.ai?.climb && !this._finishingLadderDeath) {
            this._pendingLadderDeath = { attacker: attacker ?? this._ladderLastAttacker ?? null };
            this.hurtboxRig.enabled = false;
            this._setColliderEnabled(false);
            const climb = this.ai.climb;
            if (climb.phase !== "fall" && (climb.canSlip || climb.phase === "attack")) {
                climb.fall({ gravity: -25, dead: true });
            }
            return;
        }
        this.isDead = true;
        this.onDeath?.(); // AIGEN: prompt: remember the enemies that stay dead
        this.setState(STATES.DEAD);
        this.hurtboxRig.enabled = false;
        this._setColliderEnabled(false);
        this.ai._cancelAttack();
        this.ai._endClimb({ keepScale: keepPose }); // AIMOD: keep scale when lying dead on its back after a ladder fall
        this.ai.dropGrab(); // AIGEN: a dying enemy lets go of the player
        this._beginDeath(attacker, { keepPose }); // AIMOD: animate the death instead of hiding the model at once
        playEnemyDeath(this, this._death); // AIGEN: death voice, body drop and dissolve
        this.respawnTimer = this.config.respawnDelay ?? 5.0;

        if (attacker) {
            if (typeof attacker.addMemories === "function") {
                attacker.addMemories(this.config.memoriesReward ?? 150);
            }
            // AIMOD: drops are left as a pick-up orb (LootOrb) instead of going straight into the inventory
            // AIMOD: a boss's drops are granted by its BossEncounter
            if (!this.config.isBoss && Array.isArray(this.config.drops) && attacker.inventory && this.model) {
                const rolled = this.config.drops
                    .filter((drop) => Math.random() <= (drop.chance ?? 1.0))
                    .map((drop) => ({ itemId: drop.itemId, qty: drop.qty ?? 1 }));
                // AIGEN: directDrop items (Geron's echo) go straight into the inventory; bosses list them in drops
                const direct = rolled.filter((drop) => getItemTemplate(drop.itemId)?.directDrop);
                const onGround = rolled.filter((drop) => !direct.includes(drop));
                if (direct.length) LootOrb.grant(attacker, direct);
                this._lootOrb = LootOrb.spawn(game.Scene?.currentScene, this.model.getPosition(), onGround, this) ?? null;
            }
        }
    }

    /** AIGEN
     * prompt 1: start the code-driven (or clip-driven) enemy death animation, falling away from the attacker
     * prompt 2: preserve active CriticalVictim / BackstabVictim collapse clip when killed by a critical hit
     */
    _beginDeath(attacker, { keepPose = false } = {}) {
        const model = this.model;
        if (!model?.root) return;

        const critClip = this.config.animations?.criticalVictim ?? "CriticalVictim";
        const bsClip = this.config.animations?.backstabVictim ?? "BackstabVictim";
        const keepCriticalFall = this.ai.aiState === "critical_victim" &&
            (model.currentAnimation === critClip || model.currentAnimation === bsClip);

        const clip = this.config.animations?.death;
        const useClip = keepPose || keepCriticalFall || Boolean(clip && model.hasAnimation(clip));
        if (!keepPose && !keepCriticalFall) {
            if (useClip) model.playOnce(clip, 0.1);
            else this.ai._playIdle(0.15);
        }

        // Fall away from the attacker: backward if they're in front, forward if they're behind
        const pos = model.getPosition();
        const yaw = this.ai.facingYaw;
        let direction = -1; // negative pitch = backward
        if (attacker?.model) {
            const a = attacker.model.getPosition();
            const facing = Math.sin(yaw) * (a.x - pos.x) + Math.cos(yaw) * (a.z - pos.z);
            if (facing < 0) direction = 1;
        }
        model.root.rotation.order = "YXZ";
        const linger = this.config.deathLinger ?? 0; // AIGEN
        const fadeStart = (useClip ? DEATH.clipFadeStart : DEATH.fadeStart) + linger; // AIMOD
        const end = (useClip ? DEATH.clipEnd : DEATH.end) + linger; // AIMOD
        // AIGEN: prompt: Geron's death cry wasn't heard: they belong to its own death clip, but the cry (voice) is also for a kill by a critical hit
        const ownSounds = this.config.deathSounds;
        const sounds = keepCriticalFall ? ownSounds?.filter((sound) => sound.voice) : useClip ? ownSounds : null;
        this._death = { time: 0, yaw, direction, useClip, keepPose, fadeStart, end, x: pos.x, y: pos.y, z: pos.z, fading: false, sounds }; // AIMOD: + sounds, + keepPose

        // AIMOD: white dissolve with dust blowing away from the killer (the enemy's back without one)
        const wind = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        if (attacker?.model) {
            const a = attacker.model.getPosition();
            const away = new THREE.Vector3(pos.x - a.x, 0, pos.z - a.z);
            if (away.lengthSq() > 1e-6) wind.copy(away.normalize());
        }
        this._death.dissolve = new DeathDissolve(this, {
            scene: game.Scene?.currentScene, wind, start: fadeStart, duration: this.config.deathFade ?? DEATH.dissolve, linger: DEATH.dustLinger,
        });
    }

    /** AIGEN
     * prompt 1: advance the enemy death animation (fall, lie still, fade out, hide)
     * prompt 2: respect per-death fadeStart/end so full baked Death and critical collapses finish before fading
     */
    _updateDeath(dt) {
        const d = this._death;
        if (!d) return;
        d.time += dt;
        playDeathSounds(this, d, d.time - dt); // AIGEN

        if (!d.useClip) {
            const t = Math.min(1, d.time / DEATH.fall);
            const eased = t * t; // accelerates like a fall
            this.model.setRotation(d.direction * DEATH.angle * eased, d.yaw, 0);
            this.model.setPosition(d.x, d.y + DEATH.lift * eased, d.z); // keeps the body above the ground
        }

        // AIMOD: the dissolve, dust and hiding are DeathDissolve's job; it says when it's finished
        if (d.dissolve?.update(dt) ?? d.time >= (d.end ?? DEATH.end)) {
            if (!d.dissolve) this.model.root.visible = false;
            this._death = null;
        }
    }

    /** AIGEN
     * prompt: make enemy materials transparent for the death fade, cloning them first so the player and asset cache are unaffected
     */
    _setFading(active) {
        if (!this._fadeMaterials) {
            if (!active) return;
            // Clone on first use: materials may be shared with the player or the asset cache
            this._fadeMaterials = [];
            this.model.root.traverse((child) => {
                if (!child.isMesh || !child.material) return;
                const list = Array.isArray(child.material) ? child.material : [child.material];
                const clones = list.map((m) => m.clone());
                child.material = Array.isArray(child.material) ? clones : clones[0];
                for (const material of clones) {
                    this._fadeMaterials.push({ material, opacity: material.opacity, transparent: material.transparent });
                }
            });
        }
        for (const f of this._fadeMaterials) {
            f.material.transparent = active ? true : f.transparent;
            f.material.opacity = f.opacity;
            f.material.needsUpdate = true; // three.js needs this when `transparent` changes
        }
    }

    resetToSpawn() {
        if (!this.present || this.defeated) return; // AIGEN: hidden boss forms and beaten bosses stay as they are
        this.isDead = false;
        this.state = STATES.IDLE;
        if (this.baseConfig.phases?.length) this.setPhase(0); // AIGEN: every attempt starts in the first phase
        this.health = this.stats.maxHealth;
        this.stamina = this.stats.maxStamina;
        this.staminaExhausted = false;
        this.poise = this.stats.maxPoise ?? 32;
        this.posture = this.stats.maxPosture ?? 95;
        this.poiseRegenDelay = 0;
        this.postureRegenDelay = 0;
        this.recentDamage = 0;
        this.recentDamageTimer = 0;
        this.respawnTimer = 0;

        this.setSleeping(false);
        this._ladderLastAttacker = null; // AIGEN
        this._pendingLadderDeath = null; // AIGEN
        this._finishingLadderDeath = false; // AIGEN
        this.setClimbScale(0); // AIGEN: always restore full body size
        this.setStowed(false); // AIGEN: restore weapons and shield
        this.hurtboxRig.enabled = true;
        this._setColliderEnabled(true); // AIMOD: make revived enemy solid again
        this._death?.dissolve?.destroy(); // AIGEN: no stray dust after a respawn
        this._death = null; // AIMOD: cancel any death animation still playing
        this._setFading(false);
        resetDissolve(this); // AIMOD: respawned enemies become visible again after a dissolve death
        this._lootOrb?.remove(); // AIMOD: unclaimed loot disappears on respawn
        this._lootOrb = null;
        if (this.model?.root) {
            this.model.root.visible = true;
        }
        this.model?.setPosition(this.spawnPos.x, this.spawnPos.y, this.spawnPos.z);
        this.ai.reset();
    }

    update(dt, player) {
        // AIGEN: repeated each tick because the collider doesn't exist yet when a hidden form is spawned
        if (!this.present) {
            this._setColliderEnabled(false);
            return;
        }

        this.setSleeping(this._shouldSleep(player)); // AIGEN
        if (this.sleeping) return;

        if (this.recentDamageTimer > 0) {
            this.recentDamageTimer -= dt;
            if (this.recentDamageTimer <= 0) {
                this.recentDamage = 0;
            }
        }

        if (this.isDead) {
            this._updateDeath(dt); // AIMOD: play the death animation while the body is still visible
            if (this.respawnTimer > 0) {
                this.respawnTimer -= dt;
                if (this.respawnTimer <= 0) {
                    this.resetToSpawn();
                }
            }
            return;
        }

        this.updatePostureAndPoise(dt);
        if (this.posed) return; // AIGEN: its idle would fight with the held pose
        this.ai.update(dt, player);
    }

    /** AIMOD
     * prompt: spawn takes optional yaw, pack and patrol so teammates can place guards, patrols and groups
     */
    static async spawn(scene, spawnPos, rawConfig, options = {}) {
        const config = createEnemyConfig(rawConfig);
        const url = config.modelUrl;
        const height = config.height ?? 2.2;
        const colliderRadius = config.colliderRadius ?? 0.48;
        const colliderHeight = config.colliderHeight ?? height; // AIGEN: prompt: the Remnant is bigger, but still fits through the doorways of the Lower Kingdom

        const root = await game.Assets.instantiate(url);
        root.updateMatrixWorld(true);
        const box = new THREE.Box3();
        root.traverse((child) => {
            if (child.isSkinnedMesh) {
                child.geometry.computeBoundingBox();
                box.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrixWorld));
            }
        });
        if (box.isEmpty()) box.setFromObject(root);
        const rawHeight = box.getSize(new THREE.Vector3()).y || 1;
        root.scale.setScalar(height / rawHeight);
        applyGroundOffset(root, config.groundOffset ?? 0);
        setSkinnedBounds(root, height); // AIGEN: prompt: a hand went missing in the middle of an animation

        const tint = config.tint;
        const needsTint = Boolean(
            tint && (tint.multiply !== 1 || tint.hueShift !== 0 || tint.saturationShift !== 0 || tint.lightnessShift !== 0)
        );
        root.traverse((child) => {
            if (child.isMesh && child.material) {
                if (needsTint) {
                    const mats = Array.isArray(child.material) ? child.material : [child.material];
                    const cloned = mats.map((m) => {
                        const c = m.clone();
                        if (c.color) {
                            c.color.multiplyScalar(tint.multiply).offsetHSL(tint.hueShift, tint.saturationShift, tint.lightnessShift);
                        }
                        return c;
                    });
                    child.material = Array.isArray(child.material) ? cloned : cloned[0];
                }
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        const model = new ModelObject(root);
        model.tags.push("enemy");
        model.collisionBlacklistTags.push("camera");
        model.setColliderShape("capsule", {
            halfHeight: Math.max(colliderHeight / 2 - colliderRadius, 0.1), // AIMOD: + colliderHeight
            radius: colliderRadius,
            offset: { x: 0, y: colliderHeight / 2, z: 0 },
        });
        model.setAnimations(await game.Assets.getAnimations(url));
        if (config.guard) registerShieldClips(model); // AIGEN: Jog/Walk/Idle_NoLeftArm and Block_Upper
        if (config.ranged) registerCrossbowClips(model); // AIGEN: CrossbowIdle_RightArm, CrossbowReload_Arms and what goes under them
        if (config.climbsLadders) registerLadderClips(model); // AIGEN: mirrored ladder clips for bandits and guards
        registerGetUpClips(model); // AIGEN: GetUp_Back and GetUp_Front, unless the model has the real ones
        const stunClip = config.animations?.stunned;
        if (stunClip) removeClipYaw(model, stunClip); // AIGEN: the stun clip bends but no longer turns the body sideways

        const cc = new CharacterController(`${config.id}_CC`)
            .setOffset(0.02)
            .setMaxSlopeClimbAngle(MAX_SLOPE_CLIMB_ANGLE) // AIGEN: steeper Forest ground is climbable
            .setMinSlopeSlideAngle(MIN_SLOPE_SLIDE_ANGLE)
            .setAutoStep(0.4, 0.25, true)
            .setSnapToGround(0.35)
            .setApplyImpulsesToDynamicBodies(false);

        model.addChild(cc);
        model.setPosition(spawnPos.x, spawnPos.y, spawnPos.z);
        scene.addObject(model);
        const idleClip = config.animations?.idle ?? "Idle";
        if (model.hasAnimation(idleClip)) model.play(idleClip);

        const enemy = new Enemy(config, model, cc, spawnPos, options);
        if (config.aura) enemy.aura = new CloudAura(scene, enemy, config.aura); // AIGEN
        if (config.eyes) enemy.eyes = new ShiningEyes(scene.root, model, config.eyes); // AIGEN
        model.lockHeightOffset = height * 0.62;
        model.lockRange = config.lockRange; // AIGEN: bosses can be locked from further away; undefined keeps the normal range
        model.getBone = model.getBone.bind(model);

        if (!Array.isArray(scene.enemies)) scene.enemies = [];
        scene.enemies.push(enemy);
        if (!Array.isArray(scene.lockableTargets)) scene.lockableTargets = [];
        // Register the ModelObject (for CameraController / HUD) with a proxy to Enemy state
        model.takeDamage = (amt, atk, info) => enemy.takeDamage(amt, atk, info);
        model.ownerEnemy = enemy;
        Object.defineProperty(model, "isDead", {
            get: () => enemy.isDead || Boolean(enemy._pendingLadderDeath) || !enemy.present, // AIMOD: lock-on ignores hidden or falling-dead enemies
            configurable: true,
        });
        scene.lockableTargets.push(model);
        ensureCombatMaterial(enemy); // AIGEN: compile the dissolve shader while loading, not on the first death
        const looks = (enemy.config.attacks ?? []).filter((move) => move.shockwave).map((move) => move.shockwave.look); // AIMOD
        if ((enemy.config.attacks ?? []).some((move) => move.grab?.hits.some((hit) => hit.slam))) looks.push("debris"); // AIGEN: a grab's slam breaks the ground too
        if (looks.length > 0) Shockwave.prewarm(scene, looks); // AIGEN: the same for the wave's cloud and stones

        return enemy;
    }
}
