/** AIGEN
 * prompt 1: create 2-step Dark Souls 1 SystemMenu (top strip -> panel) with cursorless controller + KBM navigation
 * prompt 2: the player keeps all his controls while only the strip is open; a panel (equipment, inventory...) still takes them
 * - So the strip stays in the GAMEPLAY context, and only a panel pushes MENU
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../../scripts/Game.js";
import { actionKey, actionPrompt, menuLegend } from "../inputLabels.js"; // AIGEN
import MenuNavigator from "./MenuNavigator.js";
import EquipmentPanel from "./EquipmentPanel.js";
import InventoryPanel from "./InventoryPanel.js";
import SettingsPanel from "./SettingsPanel.js";
import StatusPanel from "./StatusPanel.js";
import ControlsPanel from "./ControlsPanel.js"; // AIGEN: Controls screen
import { playSfx } from "../../audio/SoundFX.js";
import { STATES } from "../../entities/Character.js"; // AIGEN
import "../styles/ui.css";

const TABS = [
    { id: "equipment", label: "Equipment" },
    { id: "inventory", label: "Inventory" },
    { id: "status", label: "Status" },
    { id: "controls", label: "Controls" }, // AIGEN
    { id: "settings", label: "Settings" },
];

export default class SystemMenu {
    constructor(player, cameraController) {
        this.player = player;
        this.cameraController = cameraController;
        this.isOpen = false;
        this.inPanel = false;
        this.activeTabIndex = 0; // Equipment first
        this.activePanel = null;
        this._prevCursorLocked = false;

        this.rootEl = new UIElement("system-menu", {
            tag: "div",
            interactive: false,
            visible: false,
        });
        this.rootEl.addClass("ds-root").addClass("ds-menu-overlay");

        this.rootEl.setHTML(`
            <div class="ds-panel ds-menu-strip" data-ref="strip"></div>
            <div class="ds-panel ds-menu-body" data-ref="body" style="display:none;"></div>
            <div class="ds-panel ds-legend" data-ref="legend"></div>
        `);

        const el = this.rootEl.getElement();
        this.stripEl = el.querySelector('[data-ref="strip"]');
        this.bodyEl = el.querySelector('[data-ref="body"]');
        this.legendEl = el.querySelector('[data-ref="legend"]');

        this.stripNav = new MenuNavigator({
            cols: 1,
            context: INPUT_CONTEXTS.GAMEPLAY, // AIGEN
            onBack: () => {
                this.close();
                return null; // AIGEN: close() plays uiClose
            },
        });

        this.tabButtons = TABS.map((tab, idx) => {
            const btn = document.createElement("button");
            btn.className = "ds-tab-btn ui";
            btn.textContent = tab.label;
            this.stripEl.appendChild(btn);
            return {
                el: btn,
                onFocus: () => { this.activeTabIndex = idx; },
                onConfirm: () => this.openPanel(idx),
            };
        });
        this.stripNav.setItems(this.tabButtons, this.activeTabIndex);

        game.UIManager?.addElement(this.rootEl);

        this._onMenuAction = () => {
            const ctx = game.Input.getActiveContext();
            if (ctx === INPUT_CONTEXTS.CUTSCENE || ctx === INPUT_CONTEXTS.DEAD) return;
            if (!this.isOpen && (ctx !== INPUT_CONTEXTS.GAMEPLAY || this.player.state === STATES.DEAD)) return; // AIMOD: not while he is dying
            this.toggle();
        };
        game.Input?.onActionPressed("menu", this._onMenuAction, "any");
    }

    toggle() {
        if (this.isOpen) this.close();
        else this.open();
    }

    open() {
        if (this.isOpen) return;
        this.isOpen = true;
        playSfx("uiOpen");
        this.inPanel = false;
        this.activeTabIndex = 0;
        this._prevCursorLocked = game.Input.cursorLocked;

        this.syncCursorForMode();

        this.stripEl.style.display = "flex";
        this.bodyEl.style.display = "none";
        this.stripNav.setItems(this.tabButtons, this.activeTabIndex);
        this.updateLegend();
        this.rootEl.show();
    }

    close() {
        if (!this.isOpen) return;
        if (this.inPanel) popInputContext(); // AIMOD: only a panel has a context of its own
        this.closePanel();
        playSfx("uiClose");
        this.isOpen = false;
        this.inPanel = false;
        this.rootEl.hide();
        document.activeElement?.blur?.();

        if (game.Input.getInputMode() === "kbm") {
            game.Input.setCursorLocked(this._prevCursorLocked);
            game.UIManager.setCursorVisible(!this._prevCursorLocked);
        } else {
            game.UIManager.setCursorVisible(false);
        }
    }

    syncCursorForMode() {
        if (game.Input.getInputMode() === "kbm") {
            game.Input.setCursorLocked(false);
            game.UIManager.setCursorVisible(true);
        } else {
            game.UIManager.setCursorVisible(false);
        }
    }

    openPanel(tabIndex) {
        this.closePanel();
        if (!this.inPanel) pushInputContext(INPUT_CONTEXTS.MENU); // AIGEN
        this.activeTabIndex = tabIndex;
        this.inPanel = true;

        this.tabButtons.forEach((b, i) => b.el.classList.toggle("ds-active", i === tabIndex));

        const id = TABS[tabIndex].id;
        if (id === "equipment") {
            this.activePanel = new EquipmentPanel(this.player, () => this.exitPanel());
        } else if (id === "inventory") {
            this.activePanel = new InventoryPanel(this.player, () => this.exitPanel(), () => this.close()); // AIMOD: releasing an echo closes the menu
        } else if (id === "status") {
            this.activePanel = new StatusPanel(this.player, () => this.exitPanel());
        } else if (id === "controls") { // AIGEN
            this.activePanel = new ControlsPanel(() => this.exitPanel());
        } else {
            this.activePanel = new SettingsPanel(
                this.cameraController,
                () => this.exitPanel(),
                () => {
                    this.syncCursorForMode();
                    this.updateLegend();
                }
            );
        }

        this.bodyEl.innerHTML = "";
        this.bodyEl.appendChild(this.activePanel.root);
        this.activePanel.render();
        this.stripEl.style.display = "none";
        this.bodyEl.style.display = "block";
        this.updateLegend();
    }

    exitPanel() {
        if (this.inPanel) popInputContext(); // AIGEN
        this.closePanel();
        this.inPanel = false;
        this.bodyEl.style.display = "none";
        this.stripEl.style.display = "flex";
        this.tabButtons.forEach((b) => b.el.classList.remove("ds-active"));
        this.stripNav.setItems(this.tabButtons, this.activeTabIndex);
        this.updateLegend();
    }

    closePanel() {
        if (this.activePanel) {
            this.activePanel.destroy();
            this.activePanel = null;
        }
    }

    /** AIGEN
     * prompt: take the keys in the legend from the key bindings
     */
    updateLegend() {
        const text = this.inPanel
            ? `${menuLegend("Navigate", "Confirm")}   ${actionPrompt("uiBack")} Back`
            : `${menuLegend("Select", "Open")}   [${actionKey("uiBack")} / ${actionKey("menu")}] Close`;
        if (this.legendEl.textContent !== text) this.legendEl.textContent = text;
    }

    update(dt) {
        if (!this.isOpen) return;
        // AIGEN: something else took over while he walked around with the strip open, e.g. a cutscene or an NPC's menu
        if (!this.inPanel && !game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY)) {
            this.close();
            return;
        }

        if (this.inPanel && this.activePanel) {
            this.activePanel.update(dt);
        } else {
            this.stripNav.update();
        }
        if (this.isOpen) this.updateLegend(); // AIGEN: a key may have just been bound in the settings
    }

    destroy() {
        if (this.isOpen) this.close();
        game.Input?.offActionPressed("menu", this._onMenuAction);
        this.closePanel();
        this.stripNav.destroy();
        game?.UIManager?.removeElement(this.rootEl);
    }
}
