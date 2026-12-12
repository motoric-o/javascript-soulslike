/** AIGEN
 * prompt: create InventoryPanel with category tabs, item list, detail pane, and Use/Equip action modal
 */
import MenuNavigator from "./MenuNavigator.js";

const CATEGORIES = [
    { id: "all", label: "All" },
    { id: "weapon", label: "Weapons" },
    { id: "shield", label: "Shields" },
    { id: "consumable", label: "Consumables" },
    { id: "key", label: "Key Items" },
];

export default class InventoryPanel {
    constructor(player, onBack) {
        this.player = player;
        this.onBack = onBack;
        this.root = document.createElement("div");
        this.categoryIdx = 0;
        this.navigator = new MenuNavigator({ onBack });
        this.modalNav = null;
        this.modalEl = null;
    }

    render() {
        const activeCat = CATEGORIES[this.categoryIdx].id;
        const entries = this.player.inventory
            .map((entry) => ({ entry, item: this.player.getItemData(entry.id) }))
            .filter(({ item }) => item && (activeCat === "all" || item.category === activeCat));

        this.root.innerHTML = `
            <h2 class="ds-panel-title">Inventory</h2>
            <div class="ds-inv-tabs" data-ref="tabs"></div>
            <div class="ds-inv-layout">
                <div class="ds-inv-list" data-ref="list"></div>
                <div class="ds-inv-detail" data-ref="detail"></div>
            </div>
        `;

        const tabsEl = this.root.querySelector('[data-ref="tabs"]');
        CATEGORIES.forEach((cat, idx) => {
            const btn = document.createElement("button");
            btn.className = `ds-inv-tab ui${idx === this.categoryIdx ? " ds-active" : ""}`;
            btn.textContent = cat.label;
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                this.categoryIdx = idx;
                this.render();
            });
            tabsEl.appendChild(btn);
        });

        const listEl = this.root.querySelector('[data-ref="list"]');
        const detailEl = this.root.querySelector('[data-ref="detail"]');

        const showDetail = (entry, item) => {
            if (!item) {
                detailEl.innerHTML = `<span class="ds-stat-label">No items in this category.</span>`;
                return;
            }
            const stats = [];
            if (item.attack != null) stats.push(`Attack: ${item.attack}`);
            if (item.defense != null) stats.push(`Defense: ${item.defense}`);
            if (item.stability != null) stats.push(`Stability: ${item.stability}`);
            if (item.healAmount != null) stats.push(`Restores: ${item.healAmount} HP`);
            if (item.weight != null) stats.push(`Weight: ${item.weight}`);

            detailEl.innerHTML = `
                <div style="font-size:17px;font-weight:bold;color:#fff;">${item.name}</div>
                <div style="font-size:12px;color:#a1a1aa;text-transform:uppercase;letter-spacing:0.08em;">${item.category} &bull; Qty: ${entry.qty}</div>
                <div style="font-size:13px;color:#d4d4d8;">${stats.join(" &nbsp;|&nbsp; ")}</div>
                <p style="font-size:13px;color:#a1a1aa;margin:6px 0 0;line-height:1.45;">${item.description}</p>
            `;
        };

        const cycleCategory = (delta) => {
            this.categoryIdx = (this.categoryIdx + delta + CATEGORIES.length) % CATEGORIES.length;
            this.render();
        };

        const items = entries.map(({ entry, item }) => {
            const isEquipped = Object.values(this.player.equipment).includes(item.id);
            const row = document.createElement("div");
            row.className = "ds-inv-row ui";
            row.innerHTML = `
                <span>${item.name}${isEquipped ? " [E]" : ""}</span>
                <span class="ds-stat-label">x${entry.qty}</span>
            `;
            listEl.appendChild(row);
            return {
                el: row,
                onLeft: () => cycleCategory(-1),
                onRight: () => cycleCategory(1),
                onFocus: () => showDetail(entry, item),
                onConfirm: () => this.openActionModal(entry, item),
            };
        });

        this.navigator.setItems(items);
        showDetail(entries[0]?.entry ?? null, entries[0]?.item ?? null);
    }

    openActionModal(entry, item) {
        if (this.modalEl) return;
        const backdrop = document.createElement("div");
        backdrop.className = "ds-modal-backdrop";

        const actions = [];
        if (item.category === "consumable") {
            actions.push({
                label: "Use",
                run: () => {
                    this.player.useInventoryItem(item.id);
                    this.closeModal();
                    this.render();
                },
            });
        }
        if (item.slot) {
            const equipped = this.player.equipment[item.slot] === item.id;
            actions.push({
                label: equipped ? "Unequip" : "Equip",
                run: () => {
                    if (equipped) this.player.unequipSlot(item.slot);
                    else this.player.equipItem(item.slot, item.id);
                    this.closeModal();
                    this.render();
                },
            });
        }
        actions.push({ label: "Cancel", run: () => this.closeModal() });

        backdrop.innerHTML = `
            <div class="ds-panel ds-modal">
                <div style="font-size:15px;letter-spacing:0.06em;">${item.name}</div>
                <div class="ds-modal-actions" data-ref="actions"></div>
            </div>
        `;
        const actionsEl = backdrop.querySelector('[data-ref="actions"]');
        const navItems = actions.map((act) => {
            const btn = document.createElement("button");
            btn.className = "ds-btn ui";
            btn.textContent = act.label;
            actionsEl.appendChild(btn);
            return { el: btn, onConfirm: act.run };
        });

        this.root.appendChild(backdrop);
        this.modalEl = backdrop;
        this.modalNav = new MenuNavigator({ cols: navItems.length, onBack: () => this.closeModal() });
        this.modalNav.setItems(navItems, 0);
    }

    closeModal() {
        if (this.modalNav) {
            this.modalNav.destroy();
            this.modalNav = null;
        }
        if (this.modalEl) {
            this.modalEl.remove();
            this.modalEl = null;
        }
    }

    update() {
        if (this.modalNav) {
            this.modalNav.update();
        } else {
            this.navigator.update();
        }
    }

    destroy() {
        this.closeModal();
        this.navigator.destroy();
    }
}
