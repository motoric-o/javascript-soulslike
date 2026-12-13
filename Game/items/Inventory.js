/** AIGEN
 * prompt: create Inventory manager class storing Item instances, managing equipment slots, bonfire refills, and UI sync events
 */
import { game } from "../scripts/Game.js";
import Item from "./Item.js";
import { createItem } from "./ItemFactory.js";

export default class Inventory {
    constructor(owner = null) {
        this.owner = owner;
        this.entries = new Map(); // itemId -> { item: Item, qty: number }
        this.equipment = {
            rightHand: null,
            leftHand: null,
            consumable: null,
        };
    }

    addItem(itemOrId, qty = 1, overrides = {}) {
        const item = itemOrId instanceof Item ? itemOrId : createItem(itemOrId, overrides);
        if (!item) return false;

        const existing = this.entries.get(item.id);
        if (existing) {
            const cap = existing.item.maxStack ?? 99;
            existing.qty = Math.min(cap, existing.qty + qty);
        } else {
            this.entries.set(item.id, { item, qty });
        }

        game?.Event?.fire("inventory:changed", { itemId: item.id });
        return true;
    }

    removeItem(itemId, qty = 1) {
        const entry = this.entries.get(itemId);
        if (!entry) return false;

        entry.qty = Math.max(0, entry.qty - qty);
        if (entry.qty === 0 && !entry.item.refillAtBonfire) {
            for (const [slot, eq] of Object.entries(this.equipment)) {
                if (eq?.id === itemId) {
                    this.unequip(slot);
                }
            }
            this.entries.delete(itemId);
        }

        game?.Event?.fire("inventory:changed", { itemId });
        return true;
    }

    getEntry(itemId) {
        return this.entries.get(itemId) ?? null;
    }

    getItem(itemId) {
        return this.entries.get(itemId)?.item ?? null;
    }

    getQuantity(itemId) {
        return this.entries.get(itemId)?.qty ?? 0;
    }

    getAll(category = "all") {
        const list = [];
        for (const entry of this.entries.values()) {
            if (category === "all" || entry.item.category === category) {
                list.push(entry);
            }
        }
        return list;
    }

    getForSlot(slot) {
        const list = [];
        for (const entry of this.entries.values()) {
            if (entry.item.isEquipable() && entry.item.slot === slot) {
                list.push(entry);
            }
        }
        return list;
    }

    getEquipped(slot) {
        return this.equipment[slot] ?? null;
    }

    isEquipped(itemId) {
        return Object.values(this.equipment).some((eq) => eq?.id === itemId);
    }

    equip(slot, itemId) {
        const entry = this.entries.get(itemId);
        const item = entry?.item;
        if (!item || !item.isEquipable() || item.slot !== slot) return false;

        const prev = this.equipment[slot];
        if (prev === item) return true;
        if (prev && typeof prev.onUnequip === "function") {
            prev.onUnequip(this.owner);
        }

        this.equipment[slot] = item;
        if (typeof item.onEquip === "function") {
            item.onEquip(this.owner);
        }

        game?.Event?.fire("inventory:equipmentChanged", { slot, item });
        game?.Event?.fire("inventory:changed", { itemId });
        return true;
    }

    unequip(slot) {
        if (!(slot in this.equipment)) return false;
        const prev = this.equipment[slot];
        if (!prev) return false;

        if (typeof prev.onUnequip === "function") {
            prev.onUnequip(this.owner);
        }
        this.equipment[slot] = null;
        if (slot === "rightHand" && this.owner?.isTwoHanding) {
            this.owner.setTwoHanding(false);
        }

        game?.Event?.fire("inventory:equipmentChanged", { slot, item: null });
        game?.Event?.fire("inventory:changed", { itemId: null });
        return true;
    }

    use(itemId) {
        const entry = this.entries.get(itemId);
        if (!entry || entry.qty <= 0) return false;

        if (!entry.item.use(this.owner)) return false;
        this.removeItem(itemId, 1);
        return true;
    }

    useEquippedConsumable() {
        const item = this.equipment.consumable;
        if (!item) return false;
        return this.use(item.id);
    }

    refillBonfireItems() {
        let changed = false;
        for (const entry of this.entries.values()) {
            if (entry.item.refillAtBonfire && entry.qty < entry.item.maxCharges) {
                entry.qty = entry.item.maxCharges;
                changed = true;
            }
        }
        if (changed) {
            game?.Event?.fire("inventory:changed", {});
        }
        return changed;
    }

    getCombatStats(levels = {}) {
        const rh = this.equipment.rightHand;
        const lh = this.equipment.leftHand;
        const { strength = 10, dexterity = 10 } = levels;
        const scaling = Math.max(0, (strength - 10) * 2 + (dexterity - 10));

        return {
            attackPower: (rh?.getAttack?.() ?? 8) + scaling,
            guardDefense: lh?.getDefense?.() ?? 0,
            stability: lh?.getStability?.() ?? lh?.stability ?? 0,
            equipWeight: Number(((rh?.weight ?? 0) + (lh?.weight ?? 0)).toFixed(1)),
        };
    }

    toJSON() {
        const items = [];
        for (const { item, qty } of this.entries.values()) {
            items.push({ id: item.id, qty, level: item.level ?? 0 });
        }
        return {
            items,
            equipment: {
                rightHand: this.equipment.rightHand?.id ?? null,
                leftHand: this.equipment.leftHand?.id ?? null,
                consumable: this.equipment.consumable?.id ?? null,
            },
        };
    }

    fromJSON(snapshot) {
        if (!snapshot) return;
        this.entries.clear();
        for (const slot of Object.keys(this.equipment)) {
            this.unequip(slot);
        }
        for (const row of snapshot.items ?? []) {
            this.addItem(row.id, row.qty, { level: row.level ?? 0 });
        }
        for (const [slot, itemId] of Object.entries(snapshot.equipment ?? {})) {
            if (itemId) this.equip(slot, itemId);
        }
    }
}
