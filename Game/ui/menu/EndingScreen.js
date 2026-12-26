/** AIGEN
 * prompt: the screen after an ending: its name and a way back to the title, over black or over the epilogue
 * Runs by itself, because no main loop runs around the epilogue.
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, pushInputContext, returnToTitle } from "../../scripts/Game.js";
import MenuNavigator from "./MenuNavigator.js";
import "../styles/ui.css";

export default class EndingScreen {
    /** @param {{ title: string, black?: boolean, delay?: number }} options delay: seconds until the title shows; the button follows */
    constructor({ title, black = true, delay = 1 }) {
        this._time = -delay;
        this._stage = "waiting"; // waiting | title | ready | leaving
        this.rootEl = new UIElement("ending-screen", { tag: "div", interactive: true, visible: true });
        this.rootEl.addClass("ds-root").addClass("ds-ending-screen");
        this.rootEl.addClass(black ? "ds-ending-black" : "ds-ending-view");
        this.rootEl.setHTML(`
            <div class="ds-ending-title"></div>
            <button type="button" class="ds-rest-option ds-ending-button">Return to title</button>
        `);
        this.el = this.rootEl.getElement();
        this.el.querySelector(".ds-ending-title").textContent = title;
        this.button = this.el.querySelector("button");
        this.navigator = new MenuNavigator();
        game.UIManager.addElement(this.rootEl);

        pushInputContext(INPUT_CONTEXTS.MENU); // or Orin could still walk behind the black
        game.UIManager.setCursorVisible(false);
        this._update = (dt) => this.update(dt);
        game.bindToUpdate(this._update);
    }

    update(dt) {
        this._time += dt;
        if (this._stage === "waiting" && this._time >= 0) {
            this._stage = "title";
            this.el.classList.add("ds-title-shown");
        } else if (this._stage === "title" && this._time >= 2) {
            this._stage = "ready";
            this.el.classList.add("ds-button-shown");
            const kbm = game.Input.getInputMode() === "kbm";
            if (kbm) game.Input.setCursorLocked(false);
            game.UIManager.setCursorVisible(kbm);
            this.navigator.setItems([{ el: this.button, onConfirm: () => { this._leave(); } }]); // braces, because a promise is not a sound
        } else if (this._stage === "ready") {
            this.navigator.update();
        }
    }

    async _leave() {
        if (this._stage !== "ready") return;
        this._stage = "leaving";
        try {
            await returnToTitle();
            this.destroy();
        } catch (err) {
            console.error("[EndingScreen] can't return to the title:", err);
            window.location.reload(); // starts at the title too
        }
    }

    destroy() {
        const i = game.stepped.indexOf(this._update);
        if (i !== -1) game.stepped.splice(i, 1);
        this.navigator.destroy();
        game.UIManager.removeElement(this.rootEl);
    }
}
