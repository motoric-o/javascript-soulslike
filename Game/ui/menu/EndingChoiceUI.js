/** AIGEN
 * prompt: the last choice of the game: consume or release the First Remnant's echo, each with a confirmation, or step away
 * It doesn't tell which ending follows, nor how many echoes are still missing.
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { playSfx } from "../../audio/SoundFX.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../../scripts/Game.js";
import { actionPrompt } from "../inputLabels.js";
import { showConfirm } from "./ConfirmPrompt.js";
import MenuNavigator from "./MenuNavigator.js";
import "../styles/ui.css";

const CHOICES = [
    { id: "consume", label: "Consume", question: "Consume the echo? This ends your journey.", sound: "echoConsume" },
    { id: "release", label: "Release", question: "Release the echo? This ends your journey.", sound: "echoRelease" },
];

export default class EndingChoiceUI {
    constructor() {
        this.isOpen = false;
        this._onChoose = null;
        this._dismissConfirm = null;
        this._prevCursorLocked = false;

        this.rootEl = new UIElement("ending-choice-ui", { tag: "div", interactive: true, visible: false });
        this.rootEl.addClass("ds-root").addClass("ds-reinforce-overlay");
        this.rootEl.setHTML(`
            <div class="ds-panel ds-reinforce-panel ds-ending-choice">
                <div class="ds-rest-menu-title">The First Remnant's Echo</div>
                <div class="ds-ending-question">What is it that you truly seek?</div>
                <div class="ds-rest-menu-options" data-ref="options"></div>
                <div class="ds-level-back" data-ref="back"></div>
            </div>
        `);
        const el = this.rootEl.getElement();
        this.panel = el.querySelector(".ds-panel");
        this.optionsEl = el.querySelector('[data-ref="options"]');
        this.backEl = el.querySelector('[data-ref="back"]');
        this.navigator = new MenuNavigator({
            onBack: () => {
                this.close();
                return null; // close() plays uiClose
            },
        });
        game.UIManager?.addElement(this.rootEl);
    }

    /** @param {(choice: "consume" | "release") => void} onChoose called after the menu has closed */
    open(onChoose) {
        if (this.isOpen) return;
        this.isOpen = true;
        this._onChoose = onChoose;
        playSfx("uiOpen");
        this._prevCursorLocked = game.Input.cursorLocked;
        this.rootEl.show();
        pushInputContext(INPUT_CONTEXTS.MENU);
        const kbm = game.Input.getInputMode() === "kbm";
        if (kbm) game.Input.setCursorLocked(false);
        game.UIManager.setCursorVisible(kbm);
        this.backEl.textContent = `${actionPrompt("uiBack")} Step away`;
        this._render(0);
    }

    _render(focus) {
        this.optionsEl.innerHTML = "";
        this.navigator.setItems(CHOICES.map((choice, i) => {
            const el = document.createElement("button");
            el.type = "button";
            el.className = "ds-rest-option";
            el.textContent = choice.label;
            this.optionsEl.appendChild(el);
            return { el, onConfirm: () => this._ask(choice, i) };
        }), focus);
    }

    _ask(choice, index) {
        this._dismissConfirm = showConfirm(this.panel, this.navigator, choice.question, () => {
            const onChoose = this._onChoose;
            this.close({ silent: true }); // first, because the cutscene adds its own input context
            onChoose(choice.id);
            return choice.sound; // played by the navigator
        }, () => this._render(index));
    }

    close({ silent = false } = {}) {
        if (!this.isOpen) return;
        this.isOpen = false;
        if (!silent) playSfx("uiClose");
        this._onChoose = null;
        this._dismissConfirm?.();
        this._dismissConfirm = null;
        this.navigator.clearListeners();
        this.rootEl.hide();
        popInputContext();
        const kbm = game.Input.getInputMode() === "kbm";
        if (kbm) game.Input.setCursorLocked(this._prevCursorLocked);
        game.UIManager.setCursorVisible(kbm && !this._prevCursorLocked);
    }

    update() {
        if (this.isOpen) this.navigator.update();
    }

    destroy() {
        this.close({ silent: true });
        this.navigator.destroy();
        game.UIManager?.removeElement(this.rootEl);
    }
}
