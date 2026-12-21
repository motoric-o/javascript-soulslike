/** AIGEN
 * prompt: create InventoryPanel with category tabs, item list, detail pane, and Use/Equip action modal
 */
import { game, INPUT_CONTEXTS } from "../../scripts/Game.js";
import MenuNavigator from "./MenuNavigator.js";
import { showConfirm } from "./ConfirmPrompt.js"; // AIGEN: echo choices ask first

const CATEGORIES = [
    { id: "all", label: "All" },
    { id: "weapon", label: "Weapons" },
    { id: "shield", label: "Shields" },
    { id: "consumable", label: "Consumables" },
    { id: "loot", label: "Materials" },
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
        const entries = this.player.inventory.getAll(activeCat);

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

        const showDetail = (entry) => {
            if (!entry?.item) {
                detailEl.innerHTML = `<span class="ds-stat-label">No items in this category.</span>`;
                return;
            }
            const { item, qty } = entry;
            const stats = item.getStatSummary().map((s) => `${s.label}: ${s.value}`);

            detailEl.innerHTML = `
                <div style="font-size:17px;font-weight:bold;color:#fff;">${item.getDisplayName()}</div>
                <div style="font-size:12px;color:#a1a1aa;text-transform:uppercase;letter-spacing:0.08em;">${item.category} &bull; Qty: ${qty}</div>
                <div style="font-size:13px;color:#d4d4d8;">${stats.join(" &nbsp;|&nbsp; ")}</div>
                <p style="font-size:13px;color:#a1a1aa;margin:6px 0 0;line-height:1.45;">${item.description}</p>
            `;
        };

        const cycleCategory = (delta) => {
            this.categoryIdx = (this.categoryIdx + delta + CATEGORIES.length) % CATEGORIES.length;
            this.render();
        };

        const items = entries.map((entry) => {
            const { item, qty } = entry;
            const isEquipped = this.player.inventory.isEquipped(item.id);
            const row = document.createElement("div");
            row.className = "ds-inv-row ui";
            row.innerHTML = `
                <span>${item.getDisplayName()}${isEquipped ? " [E]" : ""}</span>
                <span class="ds-stat-label">x${qty}</span>
            `;
            listEl.appendChild(row);
            return {
                el: row,
                onFocus: () => showDetail(entry),
                onConfirm: () => this.openActionModal(entry, item),
            };
        });

        this.navigator.setItems(items);
        showDetail(entries[0] ?? null);
    }

    openActionModal(entry, item) {
        if (this.modalEl) return;
        const backdrop = document.createElement("div");
        backdrop.className = "ds-modal-backdrop";

        const actions = [];
        /** AIGEN
         * prompt: a Reminiscence Echo offers Consume and Release from the inventory, each behind a Yes/Cancel confirm
         * Items with getUseActions() list those instead of "Use". Cancel returns to this modal.
         */
        const choices = item.canUse(this.player) ? item.getUseActions?.(this.player) : null;
        if (choices?.length) {
            for (const choice of choices) {
                actions.push({
                    label: choice.label,
                    run: () => this._confirmChoice(choice),
                });
            }
        } else if (item.canUse(this.player)) { // AIMOD: plain "Use" only when there are no choices
            actions.push({
                label: "Use",
                run: () => {
                    this.player.inventory.use(item.id);
                    this.closeModal();
                    this.render();
                },
            });
        }
        if (item.isEquipable()) {
            const equipped = this.player.inventory.getEquipped(item.slot)?.id === item.id;
            actions.push({
                label: equipped ? "Unequip" : "Equip",
                run: () => {
                    if (equipped) this.player.inventory.unequip(item.slot);
                    else this.player.inventory.equip(item.slot, item.id);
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
        this._modalItems = navItems; // AIGEN: restored when a confirm is cancelled
    }

    // AIGEN: ask before running an echo choice; Yes runs it and closes the modal, Cancel goes back to the choices
    _confirmChoice(choice) {
        const panel = this.modalEl?.querySelector(".ds-modal");
        if (!panel || !this.modalNav) return;
        panel.classList.add("ds-modal--confirm");
        showConfirm(panel, this.modalNav, choice.confirm, () => {
            choice.run();
            this.closeModal();
            this.render();
        }, () => {
            panel.classList.remove("ds-modal--confirm");
            this.modalNav?.setItems(this._modalItems, 0);
        });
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
            const input = game?.Input;
            if (input?.isActionPressed("uiLeft", INPUT_CONTEXTS.MENU)) {
                this.categoryIdx = (this.categoryIdx - 1 + CATEGORIES.length) % CATEGORIES.length;
                this.render();
                return;
            }
            if (input?.isActionPressed("uiRight", INPUT_CONTEXTS.MENU)) {
                this.categoryIdx = (this.categoryIdx + 1) % CATEGORIES.length;
                this.render();
                return;
            }
            this.navigator.update();
        }
    }

    destroy() {
        this.closeModal();
        this.navigator.destroy();
    }
}
