/** AIGEN
 * prompt: create ConsumableItem extending Item with healAmount, maxCharges, and refillAtBonfire
 */
import Item from "./Item.js";
import { BONE_ALIASES } from "../../Engine/Util/AnimationBuilder.js";

export default class ConsumableItem extends Item {
    constructor(data = {}) {
        super({ category: "consumable", ...data }); // AIMOD: listed under Consumables in the inventory
        this.slot = data.slot ?? "consumable";
        this.healAmount = data.healAmount ?? 0;
        // AIGEN: the drink heals gradually between these clip times, see PlayerControls._updateDrink()
        this.healStart = data.healStart ?? 0.65;
        this.healEnd = data.healEnd ?? 1.35;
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

    /** AIMOD
     * prompt: a flask charge is spent on the press and heals over the drink; a hit stops the rest
     * The player drinks through its controls (Inventory.use() spends the charge when this returns true).
     * Anything without them still heals at once.
     */
    use(owner) {
        if (!this.canUse(owner)) return false;
        if (typeof owner.controls?.startDrink === "function") return owner.controls.startDrink(this);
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
