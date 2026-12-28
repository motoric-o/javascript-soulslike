/** AIGEN
 * prompt: create EquipmentPanel with slot view, inline item picker, and stat delta preview
 */
import MenuNavigator from "./MenuNavigator.js";
import { getEquipLoad, formatEquipLoad } from "../../data/equipLoad.js"; // AIGEN: equip load rows

const SLOTS = [
    { key: "rightHand", label: "Right Hand" },
    { key: "leftHand", label: "Left Hand" },
    { key: "consumable", label: "Quick Item" },
];

export default class EquipmentPanel {
    constructor(player, onBack) {
        this.player = player;
        this.onBack = onBack;
        this.root = document.createElement("div");
        this.activeSlot = null;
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
        const items = SLOTS.map((slot) => {
            const eq = this.player.inventory.getEquipped(slot.key);
            const row = document.createElement("div");
            row.className = "ds-equip-slot ui";
            row.innerHTML = `
                <span class="ds-stat-label">${slot.label}</span>
                <span class="ds-stat-val">${eq ? eq.getDisplayName() : "Empty"}</span>
            `;
            container.appendChild(row);
            return {
                el: row,
                onConfirm: () => {
                    this.activeSlot = slot.key;
                    this.render();
                },
            };
        });

        this.navigator.setItems(items);
    }

    renderPicker() {
        const slotMeta = SLOTS.find((s) => s.key === this.activeSlot);
        const current = this.player.inventory.getEquipped(this.activeSlot);
        const candidates = this.player.inventory.getForSlot(this.activeSlot);

        this.root.innerHTML = `
            <h2 class="ds-panel-title">Equipment — ${slotMeta?.label ?? ""}</h2>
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

            // AIGEN: equip load before and after the swap, from the other hand's item plus the previewed one; nothing is equipped
            let loadRow = "";
            if (this.activeSlot === "rightHand" || this.activeSlot === "leftHand") {
                const otherKey = this.activeSlot === "rightHand" ? "leftHand" : "rightHand";
                const otherWt = this.player.inventory.getEquipped(otherKey)?.weight ?? 0;
                const { levels } = this.player.stats; // AIGEN: Vitality raises the maximum
                const curLoad = getEquipLoad(Number((otherWt + curWt).toFixed(1)), levels);
                const nextLoad = getEquipLoad(Number((otherWt + nextWt).toFixed(1)), levels);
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
            const isEquipped = this.player.inventory.getEquipped(this.activeSlot)?.id === item.id;
            const row = document.createElement("div");
            row.className = "ds-inv-row ui";
            row.innerHTML = `
                <span>${item.getDisplayName()}${isEquipped ? " [E]" : ""}</span>
                <span class="ds-stat-label">x${qty}</span>
            `;
            listEl.appendChild(row);
            return {
                el: row,
                onFocus: () => updatePreview(item),
                onConfirm: () => {
                    this.player.inventory.equip(this.activeSlot, item.id);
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
                this.player.inventory.unequip(this.activeSlot);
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
