/** AIGEN
 * Scaled-up Orin rig TargetDummy (2.7m) for hurtbox, blade hitbox & procedural hurt animation testing:
 * - Single Rapier capsule collider strictly for movement/world collision & lock-on LOS
 * - 11 bone-attached body-part cylinder hurtboxes via HurtboxRig
 * - ProceduralHurtAnimator for directional per-limb recoil
 */
import * as THREE from "three";
import ModelObject from "../../Engine/GameObjects/3D/ModelObject.js";
import playerConfig from "../config/player/config.json";
import { HurtboxRig, HurtboxRegistry } from "../combat/HurtboxRig.js";
import ProceduralHurtAnimator from "../combat/ProceduralHurtAnimator.js";
import { game } from "../scripts/Game.js";
import { applyGroundOffset } from "../../Engine/Util/ThreeHelpers.js";

export async function createTargetDummy(scene, position = new THREE.Vector3(0, 0.2, -4.5), options = {}) {
    const url = options.url ?? playerConfig.model.url;
    const height = options.height ?? 2.7;
    const colliderRadius = options.colliderRadius ?? 0.58;
    const label = options.name ?? "TargetDummy";
    // tint: { multiply, hueShift, saturationShift, lightnessShift } or null for untinted
    const tint = options.tint === undefined
        ? { multiply: 0.75, hueShift: 0.06, saturationShift: 0.15, lightnessShift: -0.04 }
        : options.tint;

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
    applyGroundOffset(root, options.groundOffset ?? 0);

    // Clone materials for subtle weathered tint distinct from Player Orin
    root.traverse((child) => {
        if (child.isMesh && options.ghost) {
            // AIGEN: ghost look, translucent flat white with no textures (like the Spirit NPC)
            child.material = new THREE.MeshStandardMaterial({
                color: 0xffffff,
                emissive: 0xffffff,
                emissiveIntensity: 0.6,
                roughness: 0.4,
                metalness: 0,
                transparent: true,
                opacity: 0.55,
                depthWrite: false,
            });
            child.castShadow = false;
            child.receiveShadow = false;
        } else if (child.isMesh && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            const cloned = mats.map((m) => {
                const c = m.clone();
                if (c.color && tint) c.color.multiplyScalar(tint.multiply).offsetHSL(tint.hueShift, tint.saturationShift, tint.lightnessShift);
                return c;
            });
            child.material = Array.isArray(child.material) ? cloned : cloned[0];
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });

    const dummy = new ModelObject(root);
    dummy.bodyType = "kinematicPosition";
    dummy.tags.push("enemy");
    dummy.collisionBlacklistTags.push("camera");
    dummy.setColliderShape("capsule", {
        halfHeight: Math.max(height / 2 - colliderRadius, 0.1),
        radius: colliderRadius,
        offset: { x: 0, y: height / 2, z: 0 },
    });
    dummy.setAnimations(await game.Assets.getAnimations(url));
    dummy.setPosition(position.x, 0, position.z);
    scene.addObject(dummy);
    dummy.play("Idle");

    dummy.maxHp = 220;
    dummy.hp = 220;
    dummy.isDead = false;
    dummy.lastDamagedTime = -Infinity;
    dummy.recentDamage = 0;
    dummy.recentDamageTimer = 0;
    dummy.lockHeightOffset = height * 0.62;
    dummy._respawnTimer = 0;
    dummy._spawnPos = new THREE.Vector3(position.x, 0, position.z);

    dummy.hurtboxRig = new HurtboxRig(dummy, dummy);
    HurtboxRegistry.register(dummy.hurtboxRig);
    dummy.hurtAnimator = new ProceduralHurtAnimator(dummy);

    dummy.takeDamage = (amount, attacker, hitInfo = {}) => {
        if (dummy.isDead) return;
        dummy.hp = Math.max(0, dummy.hp - amount);
        dummy.lastDamagedTime = performance.now() * 0.001;
        dummy.recentDamage += amount;
        dummy.recentDamageTimer = 1.6;

        dummy.hurtAnimator.triggerHit({
            region: hitInfo.region ?? "upperTorso",
            hitDirection: hitInfo.hitDirection ?? null,
            severity: hitInfo.severity ?? 1.0,
        });

        console.log(
            `[${label}] Hit ${hitInfo.part ?? "body"} (x${hitInfo.damageMultiplier ?? 1}) for ${amount} dmg (HP: ${dummy.hp}/${dummy.maxHp})`
        );

        if (dummy.hp <= 0) {
            dummy.isDead = true;
            dummy._respawnTimer = 2.5;
            dummy.hurtboxRig.enabled = false;
            dummy.collider?.setEnabled?.(false); // AIMOD: dead dummy must not block movement
            root.visible = false;
            if (attacker && typeof attacker.releaseSoul === "function") {
                attacker.releaseSoul(1);
            }
        }
    };

    dummy.beginCriticalVictim = () => {};
    dummy.takeCriticalHit = (amount, attacker, hitInfo = {}) => {
        if (dummy.isDead) return 0;
        let finalDmg = Math.max(1, Math.round(amount));
        if (hitInfo.keepAlive && dummy.hp - finalDmg < 1) {
            finalDmg = Math.max(0, dummy.hp - 1);
        }
        dummy.takeDamage(finalDmg, attacker, hitInfo);
        return finalDmg;
    };

    scene.bindToUpdate((dt) => {
        if (dummy.recentDamageTimer > 0) {
            dummy.recentDamageTimer -= dt;
            if (dummy.recentDamageTimer <= 0) {
                dummy.recentDamage = 0;
            }
        }
        if (dummy.isDead) {
            dummy._respawnTimer -= dt;
            if (dummy._respawnTimer <= 0) {
                dummy.isDead = false;
                dummy.hp = dummy.maxHp;
                dummy.recentDamage = 0;
                dummy.recentDamageTimer = 0;
                dummy.hurtboxRig.enabled = true;
                dummy.collider?.setEnabled?.(true); // AIMOD: solid again on respawn
                root.visible = true;
                dummy.setPosition(dummy._spawnPos.x, dummy._spawnPos.y, dummy._spawnPos.z);
            }
        }
    });

    if (!Array.isArray(scene.lockableTargets)) {
        scene.lockableTargets = [];
    }
    scene.lockableTargets.push(dummy);
    if (!scene.targetDummy) {
        scene.targetDummy = dummy;
    }
    return dummy;
}
