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
import { createEnemyConfig } from "../data/enemies/EnemyConfigSchema.js";
import Character, { STATES } from "./Character.js";
import EnemyAI from "./EnemyAI.js";

export default class Enemy extends Character {
    constructor(config, model, cc, spawnPos) {
        const normalized = createEnemyConfig(config);
        super(normalized.name, normalized.stats, model, cc);
        this.config = normalized;
        this.behavior = normalized.behavior;
        this.spawnPos = spawnPos.clone();
        this.isDead = false;
        this.respawnTimer = 0;
        this.lastDamagedTime = -Infinity;
        this.recentDamage = 0;
        this.recentDamageTimer = 0;

        this.hurtboxRig = new HurtboxRig(this, this.model, normalized.hurtboxes ?? undefined);
        HurtboxRegistry.register(this.hurtboxRig);
        this.hurtAnimator = new ProceduralHurtAnimator(this.model);
        this.ai = new EnemyAI(this, normalized);

        this._attachWeapon();
    }

    _attachWeapon() {
        const wb = this.config.weapon;
        if (!wb || !this.model) return;
        const boneName = wb.bone ?? "RightHand";

        if (wb.modelUrl) {
            game.Assets.instantiate(wb.modelUrl).then((meshRoot) => {
                if (!meshRoot || !this.model) return;
                if (wb.scale) meshRoot.scale.setScalar(wb.scale);
                if (Array.isArray(wb.offset)) meshRoot.position.set(...wb.offset);
                if (Array.isArray(wb.rotation)) meshRoot.rotation.set(...wb.rotation);
                this.model.attachToBone(boneName, meshRoot);
            }).catch((err) => {
                console.warn(`[Enemy] Failed to load weapon model ${wb.modelUrl}:`, err);
            });
            return;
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
        this.model.attachToBone(boneName, group);
    }

    takeDamage(amount, attacker, hitInfo = {}) {
        if (this.state === STATES.DEAD || this.isDead) return 0;

        const counterMult = this.state === STATES.STUNNED
            ? (this.behavior.counterDamageMultiplier ?? 1.35)
            : 1.0;
        const finalDmg = Math.round(amount * counterMult);
        this.health = Math.max(0, this.health - finalDmg);
        this.lastDamagedTime = performance.now() * 0.001;
        this.recentDamage += finalDmg;
        this.recentDamageTimer = 1.6;

        this.hurtAnimator.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: hitInfo.severity ?? 1.0,
        });

        if (this.health <= 0) {
            this.die(attacker);
            return finalDmg;
        }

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
            this.ai.triggerStunned(this.behavior.stunnedDuration ?? 2.3);
        } else if (poiseOutcome === "stagger" && allowStagger) {
            this.ai.triggerStagger(this.behavior.staggerDuration ?? 0.45);
        }

        return finalDmg;
    }

    onParried() {
        if (this.state === STATES.DEAD || this.isDead) return;
        if (this.behavior.canBeParried === false) return;
        this.posture = 0;
        this.ai.triggerStunned(this.behavior.parriedStunDuration ?? 2.4);
    }

    /** AIGEN: lock enemy in CRITICAL_VICTIM state for Riposte / Backstab sequence */
    beginCriticalVictim(type, duration = 1.35, alignYaw = null) {
        if (this.state === STATES.DEAD || this.isDead) return;
        this.ai.beginCriticalVictim(duration, alignYaw);
    }

    /** AIGEN: apply critical beat damage (Beat 1 keeps alive >= 1 HP; Beat 2 delivers kill/launch) */
    takeCriticalHit(amount, attacker, hitInfo = {}) {
        if (this.state === STATES.DEAD || this.isDead) return 0;

        let finalDmg = Math.max(1, Math.round(amount));
        if (hitInfo.keepAlive && this.health - finalDmg < 1) {
            finalDmg = Math.max(0, this.health - 1);
        }

        this.health = Math.max(0, this.health - finalDmg);
        this.lastDamagedTime = performance.now() * 0.001;
        this.recentDamage += finalDmg;
        this.recentDamageTimer = 1.8;

        this.hurtAnimator?.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: hitInfo.severity ?? 1.4,
        });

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

    // AIMOD: return early if already dead so rewards can't be granted twice; disable collider on death
    die(attacker) {
        if (this.isDead) return;
        this.isDead = true;
        this.setState(STATES.DEAD);
        this.hurtboxRig.enabled = false;
        this._setColliderEnabled(false);
        this.ai._cancelAttack();
        if (this.model?.root) {
            this.model.root.visible = false;
        }
        this.respawnTimer = this.config.respawnDelay ?? 5.0;

        if (attacker) {
            if (this.config.isBoss && typeof attacker.releaseSoul === "function") {
                attacker.releaseSoul(this.config.soulsReward ?? 1);
            }
            if (typeof attacker.addMemories === "function") {
                attacker.addMemories(this.config.memoriesReward ?? 150);
            }
            if (Array.isArray(this.config.drops) && attacker.inventory) {
                for (const drop of this.config.drops) {
                    if (Math.random() <= (drop.chance ?? 1.0)) {
                        attacker.inventory.addItem(drop.itemId, drop.qty ?? 1);
                    }
                }
            }
        }
    }

    resetToSpawn() {
        this.isDead = false;
        this.state = STATES.IDLE;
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

        this.hurtboxRig.enabled = true;
        this._setColliderEnabled(true); // AIMOD: make revived enemy solid again
        if (this.model?.root) {
            this.model.root.visible = true;
        }
        this.model?.setPosition(this.spawnPos.x, this.spawnPos.y, this.spawnPos.z);
        this.ai.reset();
    }

    update(dt, player) {
        if (this.recentDamageTimer > 0) {
            this.recentDamageTimer -= dt;
            if (this.recentDamageTimer <= 0) {
                this.recentDamage = 0;
            }
        }

        if (this.isDead) {
            if (this.respawnTimer > 0) {
                this.respawnTimer -= dt;
                if (this.respawnTimer <= 0) {
                    this.resetToSpawn();
                }
            }
            return;
        }

        this.updatePostureAndPoise(dt);
        this.ai.update(dt, player);
    }

    static async spawn(scene, spawnPos, rawConfig) {
        const config = createEnemyConfig(rawConfig);
        const url = config.modelUrl;
        const height = config.height ?? 2.2;
        const colliderRadius = config.colliderRadius ?? 0.48;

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

        const tint = config.tint;
        root.traverse((child) => {
            if (child.isMesh && child.material) {
                if (tint) {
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
            halfHeight: Math.max(height / 2 - colliderRadius, 0.1),
            radius: colliderRadius,
            offset: { x: 0, y: height / 2, z: 0 },
        });
        model.setAnimations(await game.Assets.getAnimations(url));

        const cc = new CharacterController(`${config.id}_CC`)
            .setOffset(0.02)
            .setMaxSlopeClimbAngle((45 * Math.PI) / 180)
            .setMinSlopeSlideAngle((30 * Math.PI) / 180)
            .setAutoStep(0.4, 0.25, true)
            .setSnapToGround(0.35)
            .setApplyImpulsesToDynamicBodies(false);

        model.addChild(cc);
        model.setPosition(spawnPos.x, spawnPos.y, spawnPos.z);
        scene.addObject(model);
        const idleClip = config.animations?.idle ?? "Idle";
        if (model.hasAnimation(idleClip)) model.play(idleClip);

        const enemy = new Enemy(config, model, cc, spawnPos);
        model.lockHeightOffset = height * 0.62;
        model.getBone = model.getBone.bind(model);

        if (!Array.isArray(scene.enemies)) scene.enemies = [];
        scene.enemies.push(enemy);
        if (!Array.isArray(scene.lockableTargets)) scene.lockableTargets = [];
        // Register the ModelObject (for CameraController / HUD) with a proxy to Enemy state
        model.takeDamage = (amt, atk, info) => enemy.takeDamage(amt, atk, info);
        model.ownerEnemy = enemy;
        Object.defineProperty(model, "isDead", {
            get: () => enemy.isDead,
            configurable: true,
        });
        scene.lockableTargets.push(model);

        return enemy;
    }
}
