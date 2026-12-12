// USER
import Character, { STATES, ACT_STATES, NON_SR_STATES } from "../Character.js";
import PlayerControls from "./PlayerControls.js";
/** AIMOD
 * prompt: fix default_config.json import path, remove unused Velocity child, and add fallback pose clips + camera setter
 */
import * as THREE from "three";
import default_config from "../../config/character/default_config.json";
import playerConfig from "../../config/player/config.json";
import { HurtboxRig, HurtboxRegistry } from "../../combat/HurtboxRig.js";
import ProceduralHurtAnimator from "../../combat/ProceduralHurtAnimator.js";
import Inventory from "../../items/Inventory.js";
import ModelObject from "../../../Engine/GameObjects/3D/ModelObject.js";
import CharacterController from "../../../Engine/GameObjects/Physics/CharacterController.js";
import { R15_MASKS, makePoseClip } from "../../../Engine/Util/AnimationBuilder.js";
import { Vector3 } from "../../../Engine/Util/Math.js";
import { game } from "../../scripts/Game.js";

// USER
export const PLAYER_STATES = Object.freeze({
    ...STATES,
    HEALING: "healing",
    BONFIRE_REST: "bonfire_rest",
});

export default class Player extends Character {
    /** AIMOD
     * prompt: accept optional cameraController, remove Velocity child, and register fallback pose clips when model is attached
     */
    constructor(name, stats = default_config, model = null, cc = null, cameraController = null) {
        super(name, stats, model, cc);

        this.controls = new PlayerControls(this, cameraController);

        /** AIGEN
         * prompt: add releasedSouls counter, starter inventory, and equipment slots for HUD and DS1 menus
         */
        this.releasedSouls = 0;
        this.inventory = new Inventory(this);
        this.inventory.addItem("iron_shortsword", 1);
        this.inventory.addItem("knight_greatsword", 1);
        this.inventory.addItem("wooden_buckler", 1);
        this.inventory.addItem("heater_shield", 1);
        this.inventory.addItem("eucalyptus_flask", 5);
        this.inventory.addItem("ashen_emblem", 1);

        this.inventory.equip("rightHand", "iron_shortsword");
        this.inventory.equip("leftHand", "wooden_buckler");
        this.inventory.equip("consumable", "eucalyptus_flask");
        this.respawnPoint = Vector3(0, 0.2, 0);

        if (this.model) {
            this._initModelSystems();
        }
    }

    /** AIGEN
     * prompt: add soul release and delegate combat stats to Inventory
     */
    releaseSoul(count = 1) {
        this.releasedSouls += count;
        game?.Event?.fire("player:soulsChanged", this.releasedSouls);
        return this.releasedSouls;
    }

    getCombatStats() {
        return this.inventory.getCombatStats(this.stats.levels);
    }

    /** AIGEN
     * prompt: wire cameraController to PlayerControls and register temporary hardcoded pose clips for combat/block/heal
     */
    setCameraController(cameraController) {
        this.controls.setCameraController(cameraController);
        return this;
    }

    attachModel(model, cc = null) {
        super.attachModel(model, cc);
        if (this.model) {
            this._initModelSystems();
        }
        return this;
    }

    _initModelSystems() {
        this.registerFallbackAnimations();
        if (!this.hurtboxRig) {
            this.hurtboxRig = new HurtboxRig(this, this.model);
            HurtboxRegistry.register(this.hurtboxRig);
        }
        if (!this.hurtAnimator) {
            this.hurtAnimator = new ProceduralHurtAnimator(this.model);
        }

        // Attach equipped weapon/shield meshes now that bones exist on the model
        for (const item of Object.values(this.inventory?.equipment ?? {})) {
            if (item && !item._attachedObject && typeof item.onEquip === "function") {
                item.onEquip(this);
            }
        }
    }

    registerFallbackAnimations() {
        const m = this.model;
        if (!m || !m.root) return;

        // Masked lower-body locomotion for upper-body overlays (Block / Heal)
        if (m.hasAnimation("Jog") && !m.hasAnimation("Jog_Lower")) {
            m.createMaskedAnimation("Jog", "Jog_Lower", R15_MASKS.UPPER_BODY, {
                exclude: true,
                includeDescendants: true,
            });
        }
        if (m.hasAnimation("Walk") && !m.hasAnimation("Walk_Lower")) {
            m.createMaskedAnimation("Walk", "Walk_Lower", R15_MASKS.UPPER_BODY, {
                exclude: true,
                includeDescendants: true,
            });
        }
        if (m.hasAnimation("Idle") && !m.hasAnimation("Idle_Lower")) {
            m.createMaskedAnimation("Idle", "Idle_Lower", R15_MASKS.UPPER_BODY, {
                exclude: true,
                includeDescendants: true,
            });
        }

        const fallbacks = [];
        if (!m.hasAnimation("Block_Upper")) {
            fallbacks.push(makePoseClip("Block_Upper", {
                UpperTorso: [{ time: 0, rot: [0, -15, 0] }],
                LeftUpperArm: [{ time: 0, rot: [-65, 35, 0] }],
                LeftLowerArm: [{ time: 0, rot: [-45, 0, 0] }],
                RightUpperArm: [{ time: 0, rot: [-20, -10, 15] }],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Heal_Upper")) {
            fallbacks.push(makePoseClip("Heal_Upper", {
                RightUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.25, rot: [-95, 20, -15] },
                    { time: 0.65, rot: [-105, 25, -15] },
                    { time: 0.9, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.25, rot: [-60, 0, 0] },
                    { time: 0.65, rot: [-65, 0, 0] },
                    { time: 0.9, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("SwordSeq1")) {
            fallbacks.push(makePoseClip("SwordSeq1", {
                UpperTorso: [
                    { time: 0, rot: [0, 20, 0] },
                    { time: 0.18, rot: [10, -35, 0] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [-40, -25, 20] },
                    { time: 0.18, rot: [-85, 35, -15] },
                    { time: 0.42, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("HeavyAttack")) {
            fallbacks.push(makePoseClip("HeavyAttack", {
                UpperTorso: [
                    { time: 0, rot: [-10, 30, 0] },
                    { time: 0.35, rot: [22, -40, 0] },
                    { time: 0.7, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [-120, -15, 10] },
                    { time: 0.35, rot: [-35, 35, -20] },
                    { time: 0.7, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Parry")) {
            fallbacks.push(makePoseClip("Parry", {
                UpperTorso: [
                    { time: 0, rot: [0, -10, 0] },
                    { time: 0.15, rot: [0, 30, 0] },
                    { time: 0.38, rot: [0, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [-55, 25, 0] },
                    { time: 0.15, rot: [-75, -35, -20] },
                    { time: 0.38, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("SprintPivot")) {
            fallbacks.push(makePoseClip("SprintPivot", {
                LowerTorso: [
                    { time: 0, pos: [0, 0, 0], rot: [-10, 0, 0] },
                    { time: 0.08, pos: [0, -0.09, 0], rot: [-20, 0, 0] },
                    { time: 0.14, pos: [0, -0.14, 0], rot: [-24, 0, 0] },
                    { time: 0.3, pos: [0, -0.14, 0], rot: [-24, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [-12, 0, 0] },
                    { time: 0.08, rot: [-25, 0, 0] },
                    { time: 0.14, rot: [-32, 0, 0] },
                    { time: 0.3, rot: [-32, 0, 0] },
                ],
                RightUpperLeg: [
                    { time: 0, rot: [-25, 0, 0] },
                    { time: 0.1, rot: [-55, 0, 0] },
                    { time: 0.22, rot: [-75, 0, 0] },
                    { time: 0.3, rot: [-75, 0, 0] },
                ],
                RightLowerLeg: [
                    { time: 0, rot: [25, 0, 0] },
                    { time: 0.1, rot: [55, 0, 0] },
                    { time: 0.22, rot: [75, 0, 0] },
                    { time: 0.3, rot: [75, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [15, 0, 0] },
                    { time: 0.1, rot: [30, 0, 0] },
                    { time: 0.22, rot: [42, 0, 0] },
                    { time: 0.3, rot: [42, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.1, rot: [5, 0, 0] },
                    { time: 0.22, rot: [5, 0, 0] },
                    { time: 0.3, rot: [5, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Pray")) {
            fallbacks.push(makePoseClip("Pray", {
                LowerTorso: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, 0] },
                    { time: 2.85, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-6, 0, 0] },
                    { time: 2.85, rot: [-6, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                Head: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-28, 0, 0] },
                    { time: 2.85, rot: [-28, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, -2] },
                    { time: 2.85, rot: [0, 0, -2] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, 2] },
                    { time: 2.85, rot: [0, 0, 2] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-68, 42, 10] },
                    { time: 2.85, rot: [-68, 42, 10] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-62, 0, 0] },
                    { time: 2.85, rot: [-62, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                LeftHand: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, 0] },
                    { time: 2.85, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-68, -42, -10] },
                    { time: 2.85, rot: [-68, -42, -10] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [-62, 0, 0] },
                    { time: 2.85, rot: [-62, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
                RightHand: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.65, rot: [0, 0, 0] },
                    { time: 2.85, rot: [0, 0, 0] },
                    { time: 3.5, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Rest_Down")) {
            fallbacks.push(makePoseClip("Rest_Down", {
                LowerTorso: [
                    { time: 0, pos: [0, 0, 0], rot: [0, 0, 0] },
                    { time: 0.45, pos: [0, -0.33, 0], rot: [-6, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-10, 0, 0] },
                ],
                Head: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-18, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-82, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [88, 0, 0] },
                ],
                RightUpperLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [12, 0, 0] },
                ],
                RightLowerLeg: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [95, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-38, 12, 6] },
                ],
                LeftLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-40, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-32, -12, -6] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [0, 0, 0] },
                    { time: 0.45, rot: [-45, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Rest_Loop")) {
            fallbacks.push(makePoseClip("Rest_Loop", {
                LowerTorso: [{ time: 0, pos: [0, -0.33, 0], rot: [-6, 0, 0] }],
                UpperTorso: [{ time: 0, rot: [-10, 0, 0] }],
                Head: [{ time: 0, rot: [-18, 0, 0] }],
                LeftUpperLeg: [{ time: 0, rot: [-82, 0, 0] }],
                LeftLowerLeg: [{ time: 0, rot: [88, 0, 0] }],
                RightUpperLeg: [{ time: 0, rot: [12, 0, 0] }],
                RightLowerLeg: [{ time: 0, rot: [95, 0, 0] }],
                LeftUpperArm: [{ time: 0, rot: [-38, 12, 6] }],
                LeftLowerArm: [{ time: 0, rot: [-40, 0, 0] }],
                RightUpperArm: [{ time: 0, rot: [-32, -12, -6] }],
                RightLowerArm: [{ time: 0, rot: [-45, 0, 0] }],
            }, { referenceRoot: m.root, degrees: true }));
        }
        if (!m.hasAnimation("Rest_Up")) {
            fallbacks.push(makePoseClip("Rest_Up", {
                LowerTorso: [
                    { time: 0, pos: [0, -0.33, 0], rot: [-6, 0, 0] },
                    { time: 0.45, pos: [0, 0, 0], rot: [0, 0, 0] },
                ],
                UpperTorso: [
                    { time: 0, rot: [-10, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                Head: [
                    { time: 0, rot: [-18, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                LeftUpperLeg: [
                    { time: 0, rot: [-82, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                LeftLowerLeg: [
                    { time: 0, rot: [88, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                RightUpperLeg: [
                    { time: 0, rot: [12, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                RightLowerLeg: [
                    { time: 0, rot: [95, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                LeftUpperArm: [
                    { time: 0, rot: [-38, 12, 6] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                LeftLowerArm: [
                    { time: 0, rot: [-40, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                RightUpperArm: [
                    { time: 0, rot: [-32, -12, -6] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
                RightLowerArm: [
                    { time: 0, rot: [-45, 0, 0] },
                    { time: 0.45, rot: [0, 0, 0] },
                ],
            }, { referenceRoot: m.root, degrees: true }));
        }

        if (fallbacks.length > 0) {
            m.addAnimations(fallbacks);
        }
    }

    // USER
    canRoll() {
        return [STATES.IDLE, STATES.WALK, STATES.JOG, STATES.SPRINT].includes(this.state) && [ACT_STATES.IDLE, ACT_STATES.BLOCK].includes(this.actState);
    }

    /** AIGEN: player takeDamage with i-frames, frontal parry, shield block + guard break, procedural hurt recoil & poise/posture */
    takeDamage(amount, attacker = null, hitInfo = {}) {
        if (this.invulnerable || this.state === STATES.DEAD) {
            return 0;
        }

        // Frontal arc check (~150 deg front hemisphere) for parry & shield block
        let isFrontal = true;
        if (attacker?.model && this.model) {
            const yaw = this.controls?.facingYaw ?? this.model.root?.rotation?.y ?? 0;
            const fwdX = Math.sin(yaw);
            const fwdZ = Math.cos(yaw);
            const pPos = this.model.getPosition();
            const aPos = attacker.model.getPosition();
            const dx = aPos.x - pPos.x;
            const dz = aPos.z - pPos.z;
            const len = Math.hypot(dx, dz);
            if (len > 0.001) {
                isFrontal = (fwdX * (dx / len) + fwdZ * (dz / len)) >= 0.25;
            }
        }

        // 1. Active Shield Parry
        if (isFrontal && this.controls?.combat?.isParryActive?.()) {
            attacker?.onParried?.(this);
            this.hurtAnimator?.triggerHit({
                region: "leftArm",
                hitDirection: hitInfo.hitDirection ?? null,
                severity: 0.75,
            });
            game.hitstopTimer = 0.08;
            return 0;
        }

        // 2. Shield Block & Guard Break
        if (isFrontal && this.actState === ACT_STATES.BLOCK) {
            const shield = this.inventory?.getEquipped?.("leftHand");
            const defense = shield?.getDefense?.() ?? 20;
            const stability = shield?.stability ?? 20;
            const blockRatio = Math.max(0.35, Math.min(0.92, defense / 60));
            const chipDamage = Math.round(amount * (1 - blockRatio));
            const stamCost = Math.max(6, amount * (1 - stability / 100));

            this.consumeStamina(stamCost, 0.9);
            this.health = Math.max(0, this.health - chipDamage);

            this.hurtAnimator?.triggerHit({
                region: "leftArm",
                hitDirection: hitInfo.hitDirection ?? null,
                severity: 0.65,
            });
            if (hitInfo.hitDirection && this.controls) {
                this.controls.applyKnockback(hitInfo.hitDirection.clone().multiplyScalar(2.4 * (hitInfo.severity ?? 1.0)));
            }

            if (this.health <= 0) {
                this.setState(STATES.DEAD);
                this.setActState(ACT_STATES.IDLE);
                this.controls?.combat?.cancelAttack();
                if (this.hurtboxRig) this.hurtboxRig.enabled = false;
                return chipDamage;
            }

            // Guard break if stamina hit 0
            if (this.stamina <= 0 || this.staminaExhausted) {
                this.controls?.triggerStunned(1.2);
            }
            return chipDamage;
        }

        // 3. Direct Unblocked Hit
        this.health = Math.max(0, this.health - amount);

        this.hurtAnimator?.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: hitInfo.severity ?? 1.0,
        });

        if (hitInfo.hitDirection && this.controls) {
            this.controls.applyKnockback(hitInfo.hitDirection.clone().multiplyScalar(3.4 * (hitInfo.severity ?? 1.0)));
        }

        if (this.health <= 0) {
            this.setState(STATES.DEAD);
            this.setActState(ACT_STATES.IDLE);
            this.controls?.combat?.cancelAttack();
            if (this.hurtboxRig) this.hurtboxRig.enabled = false;
            return amount;
        }

        // Hyper-armor poise only resists stagger while attacking; otherwise any direct hit staggers
        const hasHyperArmor = this.state === STATES.ATTACK;
        const outcome = this.applyPoiseAndPostureDamage(hitInfo.poiseDamage ?? 0);
        if (outcome === "stunned") {
            this.controls?.triggerStunned(1.5);
        } else if (outcome === "stagger" || !hasHyperArmor) {
            this.controls?.triggerStagger(0.45);
        }

        return amount;
    }

    /** AIGEN: respawn player at Memory Echo / checkpoint with full vitals & refilled flasks */
    respawn(spawnPos = this.respawnPoint ?? Vector3(0, 0.2, 2.5)) {
        this.health = this.stats.maxHealth;
        this.stamina = this.stats.maxStamina;
        this.staminaExhausted = false;
        this.staminaRegenDelay = 0;
        this.poise = this.stats.maxPoise ?? 30;
        this.posture = this.stats.maxPosture ?? 100;
        this.invulnerable = false;
        this.state = STATES.IDLE;
        this.actState = ACT_STATES.IDLE;
        if (this.controls) {
            this.controls.combat?.cancelAttack();
            this.controls.knockback.set(0, 0, 0);
            this.controls.rollTrail.set(0, 0, 0);
            this.controls.verticalVelocity = 0;
            this.controls.staggerTimer = 0;
            this.controls.leanPitch = 0;
            this.controls.leanRoll = 0;
            this.controls.cameraController?.setLockTarget?.(null);
        }
        this.inventory?.refillBonfireItems?.();
        if (this.hurtboxRig) this.hurtboxRig.enabled = true;
        this.model?.setPosition(spawnPos.x, spawnPos.y, spawnPos.z);
        this.model?.play("Idle", 0.1);
    }

    updateStamina(dt, regenRate = 25) {
        if (NON_SR_STATES.includes(this.state) || NON_SR_STATES.includes(this.actState)) {
            return;
        }

        if (this.staminaRegenDelay > 0) {
            this.staminaRegenDelay -= dt;
            return;
        }

        const rate = (this.actState == ACT_STATES.BLOCK) ? regenRate / 2 : regenRate;
        this.stamina = Math.min(this.stats.maxStamina, this.stamina + rate * dt);

        if (this.stamina/this.stats.maxStamina >= 0.8) {
            this.staminaExhausted = false;
        }
    }

    /** AIGEN
     * prompt: add static Player.spawn helper to instantiate Orin, scale to height, attach capsule + CharacterController, and add to scene
     */
    static async spawn(scene, spawnPos = Vector3(0, 0.2, 0), config = playerConfig) {
        const { url, height = 1.8, colliderRadius = 0.4 } = config.model;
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

        const model = new ModelObject(root);
        model.setColliderShape("capsule", {
            halfHeight: Math.max(height / 2 - colliderRadius, 0.05),
            radius: colliderRadius,
            offset: { x: 0, y: height / 2, z: 0 },
        });
        model.setAnimations(await game.Assets.getAnimations(url));

        const cc = new CharacterController("PlayerCC")
            .setOffset(0.02)
            .setMaxSlopeClimbAngle((45 * Math.PI) / 180)
            .setMinSlopeSlideAngle((30 * Math.PI) / 180)
            .setAutoStep(0.4, 0.25, true)
            .setSnapToGround(0.35)
            .setApplyImpulsesToDynamicBodies(true);

        model.addChild(cc);
        model.setPosition(spawnPos.x, spawnPos.y, spawnPos.z);
        scene.addObject(model);
        model.play("Idle");

        return new Player("Orin", default_config, model, cc);
    }
}
