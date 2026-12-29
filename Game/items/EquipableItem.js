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

        this.level = data.level ?? 0;
        this.maxLevel = data.maxLevel ?? 5;
        this.upgradeStep = data.upgradeStep ?? 0;
        // AIMOD: per-weapon attribute scaling so Strength and Dexterity change damage
        this.scaling = data.scaling ?? null; // { strength, dexterity }: damage per attribute point above 10
        this.upgradeCosts = data.upgradeCosts ?? null;

        this.hitbox = data.hitbox ?? null;
        this.parry = data.parry ?? null;
        this.bash = data.bash ?? null; // AIMOD: shield bash attack step, used instead of a parry
        /** AIMOD
         * prompt: support 2-handed combo, heavy attack, and 1H/2H weapon idle clips
         */
        this.combo = data.combo ?? null;
        this.heavyAttack = data.heavyAttack ?? null;
        this.twoHandCombo = data.twoHandCombo ?? null;
        this.twoHandHeavyAttack = data.twoHandHeavyAttack ?? null;
        this.idleClip = data.idleClip ?? null;
        this.twoHandIdleClip = data.twoHandIdleClip ?? null;
        this.blockClip = data.blockClip ?? null; // AIGEN: two-handed guard clip; null uses WeaponBlock
        this.riposteClip = data.riposteClip ?? null; // AIGEN: critical hit clip; null uses Riposte
        // AIGEN: which arms hold the weapon's idle pose while moving, per state: "bothArms", "rightArm" or absent
        this.carry = data.carry ?? null;
        this.twoHandCarry = data.twoHandCarry ?? null;
        /** AIGEN
         * prompt: a crossbow that can be held in either hand and shoots
         */
        this.ranged = data.ranged ?? null; // see data/items/weapons/crossbow.js
        this.loaded = true; // only for ranged weapons; not saved
        this.leftAttachConfig = data.leftAttachConfig ?? null; // instead of attachConfig in the left hand
        this.leftIdleClip = data.leftIdleClip ?? null;
        this.leftCarry = data.leftCarry ?? null; // like carry, but for the left hand, also while standing ("idle")
        this.hand = this.slot; // the hand it was last put in
    }

    // AIGEN
    _grip() {
        return (this.hand === "leftHand" ? this.leftAttachConfig : null) ?? super._grip();
    }

    // AIGEN: { clip, mask } for the layer that holds the left arm in `state` ("idle", "walk", "jog", "sprint"), or null
    getLeftCarryOverlay(state) {
        if (!this.leftIdleClip || this.leftCarry?.[state] !== "leftArm") return null;
        return { clip: `${this.leftIdleClip}_LeftArm`, mask: "leftArm" };
    }

    /** AIGEN
     * prompt 1: straight sword jogs with free arms, greatsword holds its arms still while walking, jogging and sprinting
     * prompt 2: walk, jog and sprint move the arms freely, except with the greatsword or a two-handed weapon, and a carry never holds the head or torso
     * Returns { clip, mask } for the overlay while in `state` ("walk", "jog", "sprint", "block", "heal"), or null.
     * Without a carry table the arms move freely.
     */
    getCarryOverlay(isTwoHanding = false, state = "walk") {
        const idle = this.getIdleClip(isTwoHanding);
        if (!idle) return null;
        const table = isTwoHanding ? this.twoHandCarry ?? this.carry : this.carry;
        const mask = table?.[state];
        if (mask === "bothArms") return { clip: `${idle}_Arms`, mask };
        if (mask === "rightArm") return { clip: `${idle}_RightArm`, mask };
        return null;
    }

    /** AIMOD
     * prompt: return active 1H or 2H combo list, combo step, heavy attack, and idle clip
     */
    getCombo(isTwoHanding = false) {
        if (isTwoHanding && Array.isArray(this.twoHandCombo) && this.twoHandCombo.length > 0) {
            return this.twoHandCombo;
        }
        return Array.isArray(this.combo) && this.combo.length > 0 ? this.combo : null;
    }

    getComboStep(index, isTwoHanding = false) {
        const list = this.getCombo(isTwoHanding);
        if (!list) return null;
        return list[index % list.length];
    }

    getHeavyAttack(isTwoHanding = false) {
        if (isTwoHanding && this.twoHandHeavyAttack) return this.twoHandHeavyAttack;
        return this.heavyAttack ?? null;
    }

    getIdleClip(isTwoHanding = false) {
        if (isTwoHanding) return this.twoHandIdleClip ?? this.idleClip ?? null;
        return this.idleClip ?? null;
    }

    /** AIGEN
     * prompt: let a weapon bring its own two-handed block and critical (riposte / backstab) clips, falling back to the shared ones
     */
    getBlockClip() {
        return this.blockClip ?? "WeaponBlock";
    }

    getRiposteClip() {
        return this.riposteClip ?? "Riposte";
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

    /** AIGEN
     * prompt: wire the new item models into the game
     */
    async onEquip(owner, hand = this.slot) { // AIMOD: + hand, for items that fit either
        this.hand = hand;
        const bone = hand === "leftHand" ? BONE_ALIASES.leftHand : BONE_ALIASES.rightHand;
        await this._attachModel(owner, bone);
    }

    // AIMOD: a weapon with no model yet still gets a plain blade built from its hitbox
    _createFallbackMesh() {
        return !this.modelUrl && this.hitbox?.bladeBase && this.hitbox?.bladeTip
            ? this._createPlaceholderBladeMesh(this.hitbox)
            : null;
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
        // AIMOD: show which ability a shield has
        if (this.category === "shield") {
            rows.push({ label: "Skill", value: this.parry ? "Parry" : this.bash ? "Shield Bash" : "None" });
        }
        return rows;
    }
}
