/** AIGEN
 * prompt: create Inventory manager class storing Item instances, managing equipment slots, bonfire refills, and UI sync events
 */
import { game } from "../scripts/Game.js";
import Item from "./Item.js";
import { createItem } from "./ItemFactory.js";
import { getEquipLoad } from "../data/equipLoad.js"; // AIGEN: equip load limit for the roll

const HANDS = ["rightHand", "leftHand"]; // AIGEN
const RENAMED = { iron_shortsword: "iron_straightsword" }; // AIGEN: prompt: the Shortsword is a Straightsword now; old saves still have the old id
const currentId = (id) => RENAMED[id] ?? id; // AIGEN

export default class Inventory {
    constructor(owner = null) {
        this.owner = owner;
        this.entries = new Map(); // itemId -> { item: Item, qty: number }
        this.equipment = {
            rightHand: null,
            leftHand: null,
            consumable: null,
        };
        /** AIGEN
         * prompt: two equipment slots per hand, cycled with the D-pad
         * The item in the hand stays in `equipment`, where the rest of the game reads it. It is always the active
         * slot's item: only _setHand() changes the two, and it changes them together.
         */
        this.hands = {
            rightHand: { slots: [null, null], active: 0 },
            leftHand: { slots: [null, null], active: 0 },
        };
    }

    /** AIGEN
     * prompt: two equipment slots per hand, cycled with the D-pad
     * Fills both slots of a hand and picks the active one. Only the item in the hand is really equipped; the other
     * one just gets its model loaded, so that cycling to it shows it at once.
     */
    _setHand(hand, slots, active) {
        const prev = this.equipment[hand];
        const next = slots[active];
        this.hands[hand] = { slots, active };
        if (prev !== next) {
            prev?.onUnequip?.(this.owner);
            this.equipment[hand] = next;
            next?.onEquip?.(this.owner, hand); // AIMOD: + hand
            if (hand === "rightHand" && !next && this.owner?.isTwoHanding) this.owner.setTwoHanding(false);
        }
        slots[1 - active]?.preload();
    }

    _fireHandChanged(hand, itemId = null) {
        game?.Event?.fire("inventory:equipmentChanged", { slot: hand, item: this.equipment[hand] });
        game?.Event?.fire("inventory:changed", { itemId });
    }

    // AIGEN: for a scene that is being left: models that aren't in a hand go into it, so they are freed with it
    leaveModelsIn(root) {
        for (const { item } of this.entries.values()) {
            if (item._model && !item._model.parent) root.add(item._model);
        }
    }

    /** Both slots of a hand and which one is in use, for the menus and the HUD. */
    getHandSlots(hand) {
        const { slots, active } = this.hands[hand];
        return { slots: [...slots], active };
    }

    /** @returns {{ slot: string, index: number } | null} the hand slot that holds an item, in use or not */
    findHandSlot(itemId) {
        for (const hand of HANDS) {
            const index = this.hands[hand].slots.findIndex((item) => item?.id === itemId);
            if (index >= 0) return { slot: hand, index };
        }
        return null;
    }

    /** Switches a hand to its other slot. @returns {boolean} false when that slot is empty */
    cycleHand(hand) {
        const { slots, active } = this.hands[hand] ?? {};
        const next = slots?.[1 - active];
        if (!next) return false;
        this._setHand(hand, slots, 1 - active);
        this._fireHandChanged(hand, next.id);
        return true;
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
            const held = this.findHandSlot(itemId); // AIMOD: also on standby
            if (held) this.unequip(held.slot, held.index);
            if (this.equipment.consumable?.id === itemId) this.unequip("consumable");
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
            if (entry.item.isEquipable() && entry.item.fitsSlot(slot)) { // AIMOD: an item can fit several
                list.push(entry);
            }
        }
        return list;
    }

    getEquipped(slot) {
        return this.equipment[slot] ?? null;
    }

    isEquipped(itemId) {
        return this.equipment.consumable?.id === itemId || this.findHandSlot(itemId) !== null; // AIMOD: also on standby
    }

    /** AIMOD
     * prompt 1: two equipment slots per hand; an item that is already in the hand's other slot swaps places
     * prompt 2: an item for either hand leaves the other hand first, because there is only one of it
     * @param {number} [index] slot of the hand, 0 or 1; without it the one in use
     */
    equip(slot, itemId, index = this.hands[slot]?.active) {
        const entry = this.entries.get(itemId);
        const item = entry?.item;
        if (!item || !item.isEquipable() || !item.fitsSlot(slot)) return false; // AIMOD

        if (this.hands[slot]) {
            const { slots, active } = this.getHandSlots(slot);
            if (slots[index] === item) return true;
            const held = this.findHandSlot(itemId); // AIGEN
            if (held && held.slot !== slot) this.unequip(held.slot, held.index);
            if (slots[1 - index] === item) slots[1 - index] = slots[index];
            slots[index] = item;
            this._setHand(slot, slots, active);
            this._fireHandChanged(slot, itemId);
            return true;
        }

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

    /** AIMOD
     * prompt: two equipment slots per hand; emptying the slot that isn't in use leaves the hand alone
     */
    unequip(slot, index = this.hands[slot]?.active) {
        if (!(slot in this.equipment)) return false;
        if (this.hands[slot]) {
            const { slots, active } = this.getHandSlots(slot);
            if (!slots[index]) return false;
            slots[index] = null;
            this._setHand(slot, slots, active);
            this._fireHandChanged(slot);
            return true;
        }
        const prev = this.equipment[slot];
        if (!prev) return false;

        if (typeof prev.onUnequip === "function") {
            prev.onUnequip(this.owner);
        }
        this.equipment[slot] = null;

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

    getUpgradeableWeapons() {
        const list = [];
        for (const entry of this.entries.values()) {
            if (entry.item?.isEquipable?.() && entry.item.category === "weapon") {
                list.push(entry);
            }
        }
        return list;
    }

    canUpgradeItem(itemId) {
        const item = this.getItem(itemId);
        if (!item || typeof item.canUpgrade !== "function" || !item.canUpgrade()) {
            return { ok: false, reason: "Max level reached" };
        }
        const cost = item.getUpgradeCost?.();
        if (!cost) return { ok: false, reason: "Cannot upgrade" };
        const ownedMat = cost.materialId ? this.getQuantity(cost.materialId) : Infinity;
        const ownedMem = this.owner?.memories ?? 0;
        if (cost.materialId && ownedMat < (cost.materialQty ?? 0)) {
            return { ok: false, reason: "Insufficient materials", cost, ownedMat, ownedMem };
        }
        if (ownedMem < (cost.memories ?? 0)) {
            return { ok: false, reason: "Insufficient memories", cost, ownedMat, ownedMem };
        }
        return { ok: true, cost, ownedMat, ownedMem };
    }

    upgradeItem(itemId) {
        const check = this.canUpgradeItem(itemId);
        if (!check.ok) return false;
        const item = this.getItem(itemId);
        const { cost } = check;
        if (cost.memories > 0 && !this.owner?.spendMemories?.(cost.memories)) {
            return false;
        }
        if (cost.materialId && cost.materialQty > 0) {
            this.removeItem(cost.materialId, cost.materialQty);
        }
        if (!item.upgrade()) return false;
        game?.Event?.fire("inventory:changed", { itemId });
        if (this.isEquipped(itemId)) {
            game?.Event?.fire("inventory:equipmentChanged", { slot: this.findHandSlot(itemId)?.slot ?? item.slot, item }); // AIMOD: the hand it is in
        }
        return true;
    }

    /** AIMOD
     * prompt 1: make Strength and Dexterity really change weapon damage
     * prompt 2: for any weapon, because a crossbow in the left hand has its own scaling
     */
    getAttackBonus({ strength = 10, dexterity = 10 } = {}, weapon = this.equipment.rightHand) {
        const scaling = weapon?.scaling ?? { strength: 1.5, dexterity: 1.5 };
        return Math.max(0, Math.round((strength - 10) * scaling.strength + (dexterity - 10) * scaling.dexterity));
    }

    /** AIMOD
     * prompt 2: the items in both slots of each hand count, also the ones he isn't holding
     * prompt: report the equip load limit and whether the equipped weight makes the roll heavy
     */
    getCombatStats(levels = {}) {
        const rh = this.equipment.rightHand;
        const lh = this.equipment.leftHand;
        const carried = HANDS.flatMap((hand) => this.hands[hand].slots); // AIMOD: both slots of each hand
        const equipWeight = Number(carried.reduce((sum, item) => sum + (item?.weight ?? 0), 0).toFixed(1));
        const load = getEquipLoad(equipWeight, levels); // AIMOD: Vitality raises the maximum
        return {
            attackPower: (rh?.getAttack?.() ?? 8) + this.getAttackBonus(levels), // AIMOD: weapon-based scaling
            guardDefense: lh?.getDefense?.() ?? 0,
            stability: lh?.getStability?.() ?? lh?.stability ?? 0,
            equipWeight,
            maxEquipLoad: load.max,
            heavyLoad: load.heavy,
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
            hands: Object.fromEntries(HANDS.map((hand) => { // AIGEN
                const { slots, active } = this.hands[hand];
                return [hand, { slots: slots.map((item) => item?.id ?? null), active }];
            })),
        };
    }

    fromJSON(snapshot) {
        if (!snapshot) return;
        this.entries.clear();
        for (const hand of HANDS) this._setHand(hand, [null, null], 0); // AIMOD: both slots of each hand
        this.unequip("consumable");
        for (const row of snapshot.items ?? []) {
            this.addItem(currentId(row.id), row.qty, { level: row.level ?? 0 });
        }
        /** AIMOD
         * prompt: save both slots of each hand; a save from before has only the item in the hand, which goes to slot 1
         */
        for (const hand of HANDS) {
            const saved = snapshot.hands?.[hand] ?? { slots: [snapshot.equipment?.[hand]], active: 0 };
            const [first, second] = [0, 1].map((i) => {
                const item = this.getItem(currentId(saved.slots?.[i])); // AIMOD: + currentId()
                return item?.isEquipable() && item.fitsSlot(hand) ? item : null; // skips what doesn't exist any more
            });
            this._setHand(hand, [first, second === first ? null : second], saved.active === 1 ? 1 : 0);
            this._fireHandChanged(hand);
        }
        if (snapshot.equipment?.consumable) this.equip("consumable", snapshot.equipment.consumable);
    }
}
