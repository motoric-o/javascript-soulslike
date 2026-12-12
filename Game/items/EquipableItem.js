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
        this.basePoiseDamage = data.basePoiseDamage ?? 0;
        this.stability = data.stability ?? 0;

        this.level = data.level ?? 0;
        this.maxLevel = data.maxLevel ?? 5;
        this.upgradeStep = data.upgradeStep ?? 0;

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

    getAttack() {
        return this.baseAttack > 0 ? this.baseAttack + this.level * this.upgradeStep : 0;
    }

    getDefense() {
        return this.baseDefense > 0 ? this.baseDefense + this.level * this.upgradeStep : 0;
    }

    getPoiseDamage() {
        return this.basePoiseDamage > 0 ? this.basePoiseDamage + this.level * (this.upgradeStep * 0.5) : 0;
    }

    canUpgrade() {
        return this.level < this.maxLevel;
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
        }
        if (!mesh) return;

        const cfg = this.attachConfig ?? {};
        const bone = cfg.bone ?? cfg.boneName ?? (this.slot === "leftHand" ? BONE_ALIASES.leftHand : BONE_ALIASES.rightHand);
        this._attachedObject = owner.model.attachToBone(bone, mesh, {
            position: cfg.position ?? cfg.offset ?? [0, 0, 0],
            rotation: cfg.rotation ?? [0, 0, 0],
            scale: cfg.scale ?? 1,
        });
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
        if (atk > 0) rows.push({ label: "Attack", value: atk });
        if (def > 0) rows.push({ label: "Defense", value: def });
        if (this.stability > 0) rows.push({ label: "Stability", value: this.stability });
        if (this.weight > 0) rows.push({ label: "Weight", value: this.weight });
        return rows;
    }
}
