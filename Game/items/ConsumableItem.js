/** AIGEN
 * prompt: create ConsumableItem extending Item with healAmount, maxCharges, and refillAtBonfire
 */
import Item from "./Item.js";
import { BONE_ALIASES } from "../../Engine/Util/AnimationBuilder.js";

export default class ConsumableItem extends Item {
    constructor(data = {}) {
        super(data);
        this.slot = data.slot ?? "consumable";
        this.healAmount = data.healAmount ?? 0;
        this.maxCharges = data.maxCharges ?? data.maxQty ?? 5;
        this.refillAtBonfire = Boolean(data.refillAtBonfire ?? data.replenishable);
        this.stackable = true;
        this.maxStack = this.maxCharges;
    }

    isEquipable() {
        return true;
    }

    /** AIGEN
     * prompt: show the flask in the left hand while drinking
     * Player.syncHandProps() keeps it hidden the rest of the time.
     */
    async onEquip(owner) {
        if (this.modelUrl) await this._attachModel(owner, BONE_ALIASES.leftHand);
    }

    canUse(owner) {
        return Boolean(owner && this.healAmount > 0);
    }

    use(owner) {
        if (!this.canUse(owner)) return false;
        owner.health = Math.min(owner.stats.maxHealth, owner.health + this.healAmount);
        return true;
    }

    getStatSummary() {
        const rows = [];
        if (this.healAmount > 0) rows.push({ label: "Restores", value: `${this.healAmount} HP` });
        rows.push({ label: "Max Charges", value: this.maxCharges });
        return rows;
    }
}
