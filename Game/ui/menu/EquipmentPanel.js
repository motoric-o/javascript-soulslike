/** AIGEN
 * prompt 1: create EquipmentPanel with slot view, inline item picker, and stat delta preview
 * prompt 2: two slots per hand; the one in use is marked, and picking the item of the other slot swaps the two
 * prompt 3: an item for either hand shows which hand it is in, and moves from there
 */
import MenuNavigator from "./MenuNavigator.js";
import { getEquipLoad, formatEquipLoad } from "../../data/equipLoad.js"; // AIGEN: equip load rows

// AIMOD: index is the slot of the hand; the quick item has only one
const SLOTS = [
    { key: "rightHand", index: 0, label: "Right Hand 1" },
    { key: "rightHand", index: 1, label: "Right Hand 2" },
    { key: "leftHand", index: 0, label: "Left Hand 1" },
    { key: "leftHand", index: 1, label: "Left Hand 2" },
    { key: "consumable", label: "Quick Item" },
];

export default class EquipmentPanel {
    constructor(player, onBack) {
        this.player = player;
        this.onBack = onBack;
        this.root = document.createElement("div");
        this.activeSlot = null; // AIMOD: one of SLOTS while its picker is open
        this.lastRow = 0; // AIGEN: the row to return to
        this.navigator = new MenuNavigator({ onBack: () => this.handleBack() });
    }

    handleBack() {
        if (this.activeSlot) {
            this.activeSlot = null;
            this.render();
        } else {
            this.onBack();
        }
    }

    render() {
        if (this.activeSlot) {
            this.renderPicker();
        } else {
            this.renderSlots();
        }
    }

    // AIGEN: { item, inUse } of one of SLOTS; a hand's other slot is on standby
    _read({ key, index }) {
        if (index === undefined) return { item: this.player.inventory.getEquipped(key), inUse: true };
        const { slots, active } = this.player.inventory.getHandSlots(key);
        return { item: slots[index], inUse: index === active };
    }

    renderSlots() {
        const combat = this.player.getCombatStats();
        this.root.innerHTML = `
            <h2 class="ds-panel-title">Equipment</h2>
            <div class="ds-equip-layout">
                <div class="ds-equip-slots" data-ref="slots"></div>
                <div class="ds-inv-detail">
                    <div class="ds-stat-row"><span class="ds-stat-label">R-Hand Attack</span><span class="ds-stat-val">${combat.attackPower}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">L-Hand Guard</span><span class="ds-stat-val">${combat.guardDefense}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Stability</span><span class="ds-stat-val">${combat.stability}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Equip Load</span><span class="ds-stat-val ${combat.heavyLoad ? "ds-stat-down" : ""}">${formatEquipLoad(combat.equipWeight, this.player.stats.levels)}</span></div>
                </div>
            </div>
        `;

        const container = this.root.querySelector('[data-ref="slots"]');
        const items = SLOTS.map((slot, rowIndex) => {
            const { item: eq, inUse } = this._read(slot); // AIMOD
            const row = document.createElement("div");
            row.className = "ds-equip-slot ui";
            row.innerHTML = `
                <span class="ds-stat-label ${inUse && slot.index !== undefined ? "ds-in-use" : ""}">${slot.label}${inUse && slot.index !== undefined ? " &bull;" : ""}</span>
                <span class="ds-stat-val">${eq ? eq.getDisplayName() : "Empty"}</span>
            `;
            container.appendChild(row);
            return {
                el: row,
                onConfirm: () => {
                    this.activeSlot = slot;
                    this.lastRow = rowIndex;
                    this.render();
                },
            };
        });

        this.navigator.setItems(items, this.lastRow);
    }

    renderPicker() {
        // AIMOD: a slot of a hand instead of the whole hand
        const { key, index, label } = this.activeSlot;
        const { item: current } = this._read(this.activeSlot);
        const candidates = this.player.inventory.getForSlot(key);

        this.root.innerHTML = `
            <h2 class="ds-panel-title">Equipment — ${label}</h2>
            <div class="ds-equip-layout">
                <div class="ds-picker-list" data-ref="list"></div>
                <div class="ds-inv-detail" data-ref="preview"></div>
            </div>
        `;

        const listEl = this.root.querySelector('[data-ref="list"]');
        const previewEl = this.root.querySelector('[data-ref="preview"]');

        const updatePreview = (item) => {
            const curAtk = current?.getAttack?.() ?? 0;
            const nextAtk = item?.getAttack?.() ?? 0;
            const curDef = current?.getDefense?.() ?? 0;
            const nextDef = item?.getDefense?.() ?? 0;
            const curWt = current?.weight ?? 0;
            const nextWt = item?.weight ?? 0;

            const fmtDelta = (cur, nxt, lowerBetter = false) => {
                if (cur === nxt) return `${nxt}`;
                const better = lowerBetter ? nxt < cur : nxt > cur;
                const cls = better ? "ds-stat-up" : "ds-stat-down";
                return `${cur} &rarr; <span class="${cls}">${nxt}</span>`;
            };

            // AIGEN: equip load before and after the swap, with the previewed item in this slot; nothing is equipped
            let loadRow = "";
            if (key === "rightHand" || key === "leftHand") {
                const { levels } = this.player.stats; // AIGEN: Vitality raises the maximum
                // AIMOD: every slot counts, so an item from this hand's other slot only swaps places and changes nothing
                const { equipWeight } = this.player.getCombatStats();
                const held = item && this.player.inventory.findHandSlot(item.id);
                const change = held?.slot === key ? 0 : (held ? 0 : nextWt) - curWt; // AIMOD: from the other hand it is already counted
                const curLoad = getEquipLoad(equipWeight, levels);
                const nextLoad = getEquipLoad(Number((equipWeight + change).toFixed(1)), levels);
                const nextText = `<span class="${nextLoad.heavy ? "ds-stat-down" : ""}">${formatEquipLoad(nextLoad.weight, levels)}</span>`;
                loadRow = `<div class="ds-stat-row"><span class="ds-stat-label">Equip Load</span><span class="ds-stat-val">${curLoad.weight === nextLoad.weight ? nextText : `${formatEquipLoad(curLoad.weight, levels)} &rarr; ${nextText}`}</span></div>`;
            }

            previewEl.innerHTML = `
                <div style="font-size:16px;font-weight:bold;color:#fff;">${item ? item.getDisplayName() : "Unequip"}</div>
                <div class="ds-stat-row"><span class="ds-stat-label">Attack</span><span class="ds-stat-val">${fmtDelta(curAtk, nextAtk)}</span></div>
                <div class="ds-stat-row"><span class="ds-stat-label">Defense</span><span class="ds-stat-val">${fmtDelta(curDef, nextDef)}</span></div>
                <div class="ds-stat-row"><span class="ds-stat-label">Weight</span><span class="ds-stat-val">${fmtDelta(curWt, nextWt, true)}</span></div>
                ${loadRow}
                <p style="font-size:13px;color:#a1a1aa;margin:6px 0 0;">${item ? item.description : "Leave this slot empty."}</p>
            `;
        };

        const items = candidates.map((entry) => {
            const { item, qty } = entry;
            const place = this.player.inventory.findHandSlot(item.id); // AIMOD
            const mark = item === current ? " [E]" : place ? ` [${place.slot === key ? "Slot" : place.slot === "leftHand" ? "Left Hand" : "Right Hand"} ${place.index + 1}]` : ""; // AIMOD: + the other hand
            const row = document.createElement("div");
            row.className = "ds-inv-row ui";
            row.innerHTML = `
                <span>${item.getDisplayName()}${mark}</span>
                <span class="ds-stat-label">x${qty}</span>
            `;
            listEl.appendChild(row);
            return {
                el: row,
                onFocus: () => updatePreview(item),
                onConfirm: () => {
                    this.player.inventory.equip(key, item.id, index);
                    this.activeSlot = null;
                    this.render();
                    return "uiEquip"; // AIGEN
                },
            };
        });

        const unequipRow = document.createElement("div");
        unequipRow.className = "ds-inv-row ui";
        unequipRow.innerHTML = `<span class="ds-stat-label">Unequip</span><span></span>`;
        listEl.appendChild(unequipRow);
        items.push({
            el: unequipRow,
            onFocus: () => updatePreview(null),
            onConfirm: () => {
                this.player.inventory.unequip(key, index);
                this.activeSlot = null;
                this.render();
                return "uiEquip"; // AIGEN
            },
        });

        this.navigator.setItems(items);
        updatePreview(candidates[0]?.item ?? null);
    }

    update() {
        this.navigator.update();
    }

    destroy() {
        this.navigator.destroy();
    }
}
