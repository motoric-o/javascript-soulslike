/** AIGEN
 * prompt: create EquipableItem extending Item with upgrades, hitbox/parry timings, and 3D bone-attachment hooks
 */
import * as THREE from "three";
import Item from "./Item.js";
import { BONE_ALIASES } from "../../Engine/Util/AnimationBuilder.js";
import { game } from "../scripts/Game.js";

export default class EquipableItem extends Item {
    constructor(data = {}) {
        super(data);
        this.slot = data.slot ?? "rightHand";
        this.baseAttack = data.baseAttack ?? data.attack ?? 0;
        this.baseDefense = data.baseDefense ?? data.defense ?? 0;
        this.damageReduction = data.damageReduction ?? 0;
        this.basePoiseDamage = data.basePoiseDamage ?? 0;
        this.criticalMultiplier = data.criticalMultiplier ?? 2.4;
        this.stability = data.stability ?? 0;
        this.stabilityUpgradeStep = data.stabilityUpgradeStep ?? 2;
        this.visual = data.visual ?? null;

        this.level = data.level ?? 0;
        this.maxLevel = data.maxLevel ?? 5;
        this.upgradeStep = data.upgradeStep ?? 0;
        // AIMOD: per-weapon attribute scaling so Strength and Dexterity change damage
        this.scaling = data.scaling ?? null; // { strength, dexterity }: damage per attribute point above 10
        this.upgradeCosts = data.upgradeCosts ?? null;

        this.hitbox = data.hitbox ?? null;
        this.parry = data.parry ?? null;
        /** AIMOD: weapon-driven combo & heavy attack data */
        this.combo = data.combo ?? null;
        this.heavyAttack = data.heavyAttack ?? null;

        this.modelUrl = data.modelUrl ?? null;
        this.attachConfig = data.attachConfig ?? null;
        this._attachedObject = null;
    }

    /** AIGEN: return combo step by index (wraps around) */
    getComboStep(index) {
        if (!Array.isArray(this.combo) || this.combo.length === 0) return null;
        return this.combo[index % this.combo.length];
    }

    isEquipable() {
        return true;
    }

    getDisplayName() {
        return this.level > 0 ? `${this.name} +${this.level}` : this.name;
    }

    getAttack(level = this.level) {
        return this.baseAttack > 0 ? Math.round(this.baseAttack * (1 + level * this.upgradeStep)) : 0;
    }

    getDefense(level = this.level) {
        return this.baseDefense > 0 ? Math.round(this.baseDefense * (1 + level * this.upgradeStep)) : 0;
    }

    getDamageReduction() {
        return Math.max(0, Math.min(1, this.damageReduction));
    }

    getStability(level = this.level) {
        return this.stability > 0 ? Math.round(this.stability + level * this.stabilityUpgradeStep) : 0;
    }

    getPoiseDamage(level = this.level) {
        return this.basePoiseDamage > 0 ? Math.round(this.basePoiseDamage * (1 + level * (this.upgradeStep * 0.5))) : 0;
    }

    getCriticalMultiplier() {
        return this.criticalMultiplier ?? 2.4;
    }

    canUpgrade() {
        return this.category === "weapon" && this.level < this.maxLevel;
    }

    getUpgradeCost(targetLevel = this.level + 1) {
        if (targetLevel > this.maxLevel) return null;
        if (Array.isArray(this.upgradeCosts) && this.upgradeCosts[targetLevel - 1]) {
            return this.upgradeCosts[targetLevel - 1];
        }
        const defaultMemories = [100, 200, 350, 500, 800];
        const defaultShards = [1, 2, 3, 4, 6];
        const idx = Math.max(0, Math.min(defaultMemories.length - 1, targetLevel - 1));
        return {
            memories: defaultMemories[idx],
            materialId: "memory_shard",
            materialQty: defaultShards[idx],
        };
    }

    getNextLevelPreview() {
        if (!this.canUpgrade()) return null;
        const nextLevel = this.level + 1;
        return {
            nextLevel,
            attack: this.getAttack(nextLevel),
            defense: this.getDefense(nextLevel),
            poiseDamage: this.getPoiseDamage(nextLevel),
            stability: this.getStability(nextLevel),
            cost: this.getUpgradeCost(nextLevel),
        };
    }

    upgrade() {
        if (!this.canUpgrade()) return false;
        this.level += 1;
        return true;
    }

    async onEquip(owner) {
        if (!owner?.model) return;

        let mesh = null;
        if (this.modelUrl && game?.Assets) {
            mesh = await game.Assets.instantiate(this.modelUrl);
        } else if (this.slot === "rightHand" && this.hitbox?.bladeBase && this.hitbox?.bladeTip) {
            mesh = this._createPlaceholderBladeMesh(this.hitbox);
        } else if (this.slot === "leftHand") {
            mesh = this._createPlaceholderShieldMesh(this.visual);
        }
        if (!mesh) return;

        const cfg = this.attachConfig ?? {};
        const bone = cfg.bone ?? cfg.boneName ?? (this.slot === "leftHand" ? BONE_ALIASES.leftHand : BONE_ALIASES.rightHand);
        this._attachedObject = owner.model.attachToBone(bone, mesh, {
            position: cfg.position ?? cfg.offset ?? [0, 0, 0],
            rotation: cfg.rotation ?? [0, 0, 0],
            scale: cfg.scale ?? 1,
        });
        if (this.slot === "leftHand" && owner.isTwoHanding) {
            this._attachedObject.visible = false;
        }
    }

    _createPlaceholderShieldMesh(visual = null) {
        const shapeType = visual?.shape ?? "kite";
        const group = new THREE.Group();

        if (shapeType === "buckler") {
            const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4c32, metalness: 0.15, roughness: 0.78 });
            const ironMat = new THREE.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.72, roughness: 0.35 });

            const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.035, 16), woodMat);
            disc.rotation.z = Math.PI / 2;
            const boss = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), ironMat);
            boss.scale.set(0.55, 1, 1);
            boss.position.x = 0.02;

            group.add(disc, boss);
            group.position.set(0.08, 0.04, 0.0);
        } else {
            // Classic Heater / Kite Shield silhouette
            const faceMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.65, roughness: 0.4 });
            const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ad, metalness: 0.8, roughness: 0.3 });

            const s = new THREE.Shape();
            s.moveTo(-0.24, 0.30);
            s.lineTo(0.24, 0.30);
            s.lineTo(0.23, 0.02);
            s.quadraticCurveTo(0.18, -0.24, 0, -0.36);
            s.quadraticCurveTo(-0.18, -0.24, -0.23, 0.02);
            s.closePath();

            const extrude = new THREE.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
            extrude.center();
            const shieldMesh = new THREE.Mesh(extrude, faceMat);
            shieldMesh.rotation.y = Math.PI / 2;

            const boss = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.04), rimMat);
            boss.position.set(0.015, 0.02, 0);
            const cross = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.28), rimMat);
            cross.position.set(0.015, 0.08, 0);

            group.add(shieldMesh, boss, cross);
            group.position.set(0.10, 0.02, 0.0);
        }

        return group;
    }

    _createPlaceholderBladeMesh(hitbox) {
        const base = new THREE.Vector3(...hitbox.bladeBase);
        const tip = new THREE.Vector3(...hitbox.bladeTip);
        const dir = tip.clone().sub(base);
        const len = Math.max(0.2, dir.length());
        const mid = base.clone().addScaledVector(dir, 0.5);

        const group = new THREE.Group();
        const bladeMat = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 0.75, roughness: 0.28 });
        const hiltMat = new THREE.MeshStandardMaterial({ color: 0x3b332b, metalness: 0.3, roughness: 0.6 });

        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.08, len), bladeMat);
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
        blade.position.copy(mid);
        blade.quaternion.copy(quat);

        const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), hiltMat);
        guard.position.copy(base);
        guard.quaternion.copy(quat);

        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.2, 8), hiltMat);
        grip.position.copy(base).addScaledVector(dir.clone().normalize(), -0.1);
        grip.quaternion.copy(quat).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));

        group.add(blade, guard, grip);
        return group;
    }

    onUnequip(owner) {
        if (this._attachedObject && owner?.model) {
            owner.model.detachFromBone(this._attachedObject);
            this._attachedObject = null;
        }
    }

    getStatSummary() {
        const rows = [];
        const atk = this.getAttack();
        const def = this.getDefense();
        const red = Math.round(this.getDamageReduction() * 100);
        const stab = this.getStability();
        if (atk > 0) rows.push({ label: "Attack", value: atk });
        if (def > 0) rows.push({ label: "Defense", value: def });
        if (red > 0) rows.push({ label: "Guard Negation", value: `${red}%` });
        if (stab > 0) rows.push({ label: "Stability", value: stab });
        if (this.weight > 0) rows.push({ label: "Weight", value: this.weight });
        return rows;
    }
}
