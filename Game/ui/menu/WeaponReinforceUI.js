/** AIGEN
 * Reusable Weapon Reinforcement UI (powered by MenuNavigator) for the Blacksmith / Home Echo NPC.
 * Restricts reinforcement to weapons, displaying Attack/Poise deltas, Smith Shard & Memories costs.
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../../scripts/Game.js";
import { fadeIn } from "./fadeIn.js"; // AIGEN
import MenuNavigator from "./MenuNavigator.js";
import { showConfirm } from "./ConfirmPrompt.js"; // AIGEN
import { playSfx } from "../../audio/SoundFX.js"; // AIGEN
import "../styles/ui.css";

const MENU_FADE = 0.45; // AIGEN: seconds

export default class WeaponReinforceUI {
    constructor() {
        this.isOpen = false;
        this.player = null;
        this._onClose = null;
        this._prevCursorLocked = false;
        this._selectedIndex = 0;
        this._dismissConfirm = null; // AIGEN

        this.rootEl = new UIElement("weapon-reinforce-ui", {
            tag: "div",
            interactive: true,
            visible: false,
        });
        this.rootEl.addClass("ds-root").addClass("ds-reinforce-overlay");
        this.rootEl.setHTML(`
            <div class="ds-panel ds-reinforce-panel">
                <div class="ds-rest-menu-title">Reinforce Weapon</div>
                <div class="ds-reinforce-grid">
                    <div class="ds-reinforce-list" data-ref="list"></div>
                    <div class="ds-reinforce-detail" data-ref="detail"></div>
                </div>
                <div class="ds-rest-menu-status" data-ref="status"></div>
            </div>
        `);

        const el = this.rootEl.getElement();
        this.refs = {
            panel: el.querySelector(".ds-panel"),
            list: el.querySelector('[data-ref="list"]'),
            detail: el.querySelector('[data-ref="detail"]'),
            status: el.querySelector('[data-ref="status"]'),
        };

        this.navigator = new MenuNavigator({
            cols: 1,
            wrap: true,
            onBack: () => {
                this.close();
                return null; // AIGEN: close() plays uiClose
            },
        });

        game.UIManager?.addElement(this.rootEl);
    }

    open(player, { onClose = null } = {}) {
        if (this.isOpen || !player) return;
        this.isOpen = true;
        playSfx("uiOpen"); // AIGEN
        this.player = player;
        this._onClose = onClose;
        this._selectedIndex = 0;
        this._prevCursorLocked = game.Input.cursorLocked;

        this.rootEl.show();
        fadeIn(this.rootEl.getElement(), MENU_FADE); // AIGEN
        pushInputContext(INPUT_CONTEXTS.MENU);
        if (game.Input.getInputMode() === "kbm") {
            game.Input.setCursorLocked(false);
            game.UIManager.setCursorVisible(true);
        } else {
            game.UIManager.setCursorVisible(false);
        }

        this.render("Select a weapon to reinforce.");
    }

    close() {
        if (!this.isOpen) return;
        const onClose = this._onClose;
        this.isOpen = false;
        playSfx("uiClose"); // AIGEN
        this.player = null;
        this._onClose = null;
        this._dismissConfirm?.(); // AIGEN
        this._dismissConfirm = null;
        this.navigator.clearListeners();
        this.rootEl.hide();
        popInputContext();

        if (game.Input.getInputMode() === "kbm") {
            game.Input.setCursorLocked(this._prevCursorLocked);
            game.UIManager.setCursorVisible(!this._prevCursorLocked);
        } else {
            game.UIManager.setCursorVisible(false);
        }

        onClose?.();
    }

    render(statusMessage = "") {
        if (!this.player) return;
        const inv = this.player.inventory;
        const weapons = inv.getUpgradeableWeapons();

        this.refs.list.innerHTML = "";
        this.refs.status.textContent = statusMessage;

        const updateDetail = (item) => {
            if (!item) {
                this.refs.detail.innerHTML = `<span class="ds-stat-label">No upgradeable weapons owned.</span>`;
                return;
            }
            const curAtk = item.getAttack();
            const curPoise = item.getPoiseDamage();
            const preview = item.getNextLevelPreview();

            if (!preview) {
                this.refs.detail.innerHTML = `
                    <div style="font-size:16px;font-weight:bold;color:#fff;">${item.getDisplayName()}</div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Level</span><span class="ds-stat-val">MAX (+${item.maxLevel})</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Attack</span><span class="ds-stat-val">${curAtk}</span></div>
                    <div class="ds-stat-row"><span class="ds-stat-label">Poise Damage</span><span class="ds-stat-val">${curPoise}</span></div>
                `;
                return;
            }

            const { cost } = preview;
            const ownedShards = cost.materialId ? inv.getQuantity(cost.materialId) : 0;
            const ownedMem = this.player.memories ?? 0;
            const shardOk = !cost.materialId || ownedShards >= (cost.materialQty ?? 0);
            const memOk = ownedMem >= (cost.memories ?? 0);

            this.refs.detail.innerHTML = `
                <div style="font-size:16px;font-weight:bold;color:#fff;">${item.name} +${item.level} &rarr; <span class="ds-stat-up">+${preview.nextLevel}</span></div>
                <div class="ds-stat-row"><span class="ds-stat-label">Attack</span><span class="ds-stat-val">${curAtk} &rarr; <span class="ds-stat-up">${preview.attack}</span></span></div>
                <div class="ds-stat-row"><span class="ds-stat-label">Poise Damage</span><span class="ds-stat-val">${curPoise} &rarr; <span class="ds-stat-up">${preview.poiseDamage}</span></span></div>
                <div class="ds-stat-row"><span class="ds-stat-label">Smith Shards</span><span class="ds-stat-val ${shardOk ? "" : "ds-cost-insufficient"}">${cost.materialQty ?? 0} (Owned: ${ownedShards})</span></div>
                <div class="ds-stat-row"><span class="ds-stat-label">Memories</span><span class="ds-stat-val ${memOk ? "" : "ds-cost-insufficient"}">${cost.memories ?? 0} (Owned: ${ownedMem})</span></div>
            `;
        };

        const navItems = weapons.map((entry, idx) => {
            const { item } = entry;
            const isEquipped = inv.isEquipped(item.id);
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "ds-rest-option";
            btn.textContent = `${item.getDisplayName()}${isEquipped ? " [E]" : ""}`;
            this.refs.list.appendChild(btn);

            return {
                el: btn,
                onFocus: () => {
                    this._selectedIndex = idx;
                    updateDetail(item);
                },
                onConfirm: () => {
                    this._selectedIndex = idx;
                    const check = inv.canUpgradeItem(item.id);
                    if (!check.ok) {
                        this.refs.status.textContent = check.reason;
                        return false; // AIGEN: refused sound
                    }
                    // AIGEN: ask before spending materials
                    const { nextLevel, cost } = item.getNextLevelPreview();
                    const price = [`${cost.memories ?? 0} Memories`];
                    if (cost.materialId) price.push(`${cost.materialQty ?? 0} Smith Shard(s)`);
                    this._dismissConfirm = showConfirm(
                        this.refs.panel,
                        this.navigator,
                        `Reinforce ${item.name} to +${nextLevel} for ${price.join(" and ")}?`,
                        () => {
                            if (inv.upgradeItem(item.id)) {
                                this.render(`Reinforced ${item.getDisplayName()}!`);
                                return "weaponUpgrade"; // AIGEN
                            }
                            this.render("");
                            return false; // AIGEN: refused sound
                        },
                        () => this.render("")
                    );
                },
            };
        });

        const leaveBtn = document.createElement("button");
        leaveBtn.type = "button";
        leaveBtn.className = "ds-rest-option";
        leaveBtn.textContent = "Leave";
        this.refs.list.appendChild(leaveBtn);
        navItems.push({
            el: leaveBtn,
            onFocus: () => {
                this._selectedIndex = navItems.length - 1;
            },
            onConfirm: () => {
                this.close();
                return null; // AIGEN: close() plays uiClose
            },
        });

        const focusIdx = Math.max(0, Math.min(this._selectedIndex, navItems.length - 1));
        this.navigator.setItems(navItems, focusIdx);
        updateDetail(weapons[focusIdx]?.item ?? weapons[0]?.item ?? null);
    }

    update() {
        if (this.isOpen) {
            this.navigator.update();
        }
    }

    destroy() {
        this.close();
        this.navigator.destroy();
        game?.UIManager?.removeElement(this.rootEl);
    }
}
