/** AIGEN
 * prompt: create EquipableItem extending Item with upgrades, hitbox/parry timings, and 3D bone-attachment hooks
 */
import Item from "./Item.js";
import { BONE_ALIASES } from "../../Engine/Util/AnimationBuilder.js";
import { game } from "../scripts/Game.js";

export default class EquipableItem extends Item {
    constructor(data = {}) {
        super(data);
        this.slot = data.slot ?? "rightHand";
        this.baseAttack = data.attack ?? 0;
        this.baseDefense = data.defense ?? 0;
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

    canUpgrade() {
        return this.level < this.maxLevel;
    }

    upgrade() {
        if (!this.canUpgrade()) return false;
        this.level += 1;
        return true;
    }

    async onEquip(owner) {
        if (!this.modelUrl || !owner?.model || !game?.Assets) return;
        const mesh = await game.Assets.instantiate(this.modelUrl);
        const cfg = this.attachConfig ?? {};
        const bone = cfg.bone ?? (this.slot === "leftHand" ? BONE_ALIASES.leftHand : BONE_ALIASES.rightHand);
        this._attachedObject = owner.model.attachToBone(bone, mesh, {
            position: cfg.position ?? [0, 0, 0],
            rotation: cfg.rotation ?? [0, 0, 0],
            scale: cfg.scale ?? 1,
        });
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
