/** AIGEN
 * prompt: switch the categories of the Inventory and Settings with the left and right bumpers
 * - A row of clickable tabs, with the keys of uiPrevTab and uiNextTab (LB / RB, Z / X) at its ends
 * - The panel rebuilds the row when the category changes, and asks step() every tick
 */
import { game, INPUT_CONTEXTS, keybinds } from "../../scripts/Game.js";
import { kbmLabel, padLabel } from "./KeybindPanel.js";

export default class CategoryTabs {
    /** onSelect(index) runs when a tab is clicked. */
    constructor(container, categories, activeIndex, onSelect) {
        this.mode = null;
        container.classList.add("ds-tab-row");

        this.prevEl = document.createElement("span");
        this.nextEl = document.createElement("span");
        this.prevEl.className = this.nextEl.className = "ds-tab-key";

        const tabs = categories.map((category, index) => {
            const button = document.createElement("button");
            button.className = `ds-inv-tab ui${index === activeIndex ? " ds-active" : ""}`;
            button.textContent = category.label;
            button.addEventListener("click", (e) => {
                e.stopPropagation();
                onSelect(index);
            });
            return button;
        });
        container.append(this.prevEl, ...tabs, this.nextEl);
        this.updateKeys();
    }

    // Again when the input mode changes while the panel is open
    updateKeys() {
        const mode = game.Input.getInputMode();
        if (mode === this.mode) return;
        this.mode = mode;
        const label = mode === "controller" ? padLabel : kbmLabel;
        this.prevEl.textContent = `[${label(keybinds.uiPrevTab)}]`;
        this.nextEl.textContent = `[${label(keybinds.uiNextTab)}]`;
    }

    /** -1 or 1 when the player asks for the previous or next category this tick, otherwise 0. */
    step() {
        this.updateKeys();
        if (game.Input.isActionPressed("uiPrevTab", INPUT_CONTEXTS.MENU)) return -1;
        if (game.Input.isActionPressed("uiNextTab", INPUT_CONTEXTS.MENU)) return 1;
        return 0;
    }
}
