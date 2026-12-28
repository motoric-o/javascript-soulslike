/** AIGEN
 * prompt 1: create InventoryPanel with category tabs, item list, detail pane, and Use/Equip action modal
 * prompt 2: switch categories with the left and right bumpers instead of left and right
 */
import CategoryTabs from "./CategoryTabs.js";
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
    // AIMOD: onLeave closes the whole menu
    constructor(player, onBack, onLeave = onBack) {
        this.player = player;
        this.onLeave = onLeave;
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
        this.tabs = new CategoryTabs(tabsEl, CATEGORIES, this.categoryIdx, (idx) => this.showCategory(idx));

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

    showCategory(idx) {
        this.categoryIdx = (idx + CATEGORIES.length) % CATEGORIES.length;
        this.render();
        this.navigator.playFeedback(undefined, "uiTick"); // AIGEN: categories skip the navigator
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
                    const used = this.player.inventory.use(item.id);
                    this.closeModal();
                    this.render();
                    return used ? undefined : false; // AIGEN: refused sound when it can't be used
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
                    return "uiEquip"; // AIGEN
                },
            });
        }
        actions.push({ label: "Cancel", run: () => { this.closeModal(); return "uiBack"; } }); // AIGEN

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
            // AIMOD: prompt: releasing an echo closes the menu so its animation can be seen; a refused choice makes the refused sound
            const done = choice.run();
            this.closeModal();
            if (done && choice.closesMenu) {
                this.onLeave();
                return null; // closing the menu has its own sound
            }
            this.render();
            return done === false ? false : undefined;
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
            const step = this.tabs?.step();
            if (step) {
                this.showCategory(this.categoryIdx + step);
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
