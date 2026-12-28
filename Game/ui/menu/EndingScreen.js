/** AIGEN
 * prompt 1: the screen after an ending: its name and a way back to the title, over black or over the epilogue
 * prompt 2: the credits roll after the ending's name, with music and a way to skip them
 * Runs by itself, because no main loop runs around the epilogue.
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { playCreditsMusic } from "../../audio/CreditsMusic.js";
import { CREDITS } from "../../data/credits.js";
import { game, INPUT_CONTEXTS, pushInputContext, returnToTitle } from "../../scripts/Game.js";
import MenuNavigator from "./MenuNavigator.js";
import "../styles/ui.css";

const TITLE_TIME = 5; // seconds the ending's name stands before the credits
const ROLL_SPEED = 0.08; // screen heights per second

export default class EndingScreen {
    /** @param {{ title: string, music: string, black?: boolean, delay?: number }} options delay: seconds until the title shows */
    constructor({ title, music, black = true, delay = 1 }) {
        this._time = -delay;
        this._stage = "waiting"; // waiting | title | credits | ready | leaving
        this.rootEl = new UIElement("ending-screen", { tag: "div", interactive: true, visible: true });
        this.rootEl.addClass("ds-root").addClass("ds-ending-screen");
        this.rootEl.addClass(black ? "ds-ending-black" : "ds-ending-view");
        this.rootEl.setHTML(`
            <div class="ds-ending-title"></div>
            <div class="ds-credits"><div class="ds-credits-roll"></div></div>
            <button type="button" class="ds-rest-option ds-ending-button"></button>
        `);
        this.el = this.rootEl.getElement();
        this.el.querySelector(".ds-ending-title").textContent = title;
        this.button = this.el.querySelector("button");
        this.rollEl = this.el.querySelector(".ds-credits-roll");
        for (const { heading, lines } of CREDITS) {
            for (const [className, text] of [["ds-credits-heading", heading], ...lines.map((line) => ["ds-credits-line", line])]) {
                const row = document.createElement("div");
                row.className = className;
                row.textContent = text;
                this.rollEl.appendChild(row);
            }
        }
        this.navigator = new MenuNavigator();
        game.UIManager.addElement(this.rootEl);
        this._stopMusic = playCreditsMusic(music);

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
        } else if (this._stage === "title" && this._time >= TITLE_TIME) {
            this._startCredits();
        } else if (this._stage === "credits") {
            const y = window.innerHeight * (1 - (this._time - TITLE_TIME) * ROLL_SPEED);
            this.rollEl.style.transform = `translateY(${y}px)`;
            this.navigator.update();
            if (this._stage === "credits" && y < -this.rollEl.offsetHeight) this._endCredits();
        } else if (this._stage === "ready") {
            this.navigator.update();
        }
    }

    _startCredits() {
        this._stage = "credits";
        this.el.classList.remove("ds-title-shown");
        this.el.classList.add("ds-credits-shown", "ds-button-shown");
        const kbm = game.Input.getInputMode() === "kbm";
        if (kbm) game.Input.setCursorLocked(false);
        game.UIManager.setCursorVisible(kbm);
        this._setButton("Skip", () => this._endCredits());
    }

    _endCredits() {
        this._stage = "ready";
        this.el.classList.remove("ds-credits-shown");
        this.el.classList.add("ds-title-shown");
        this._setButton("Return to title", () => { this._leave(); }); // braces, because a promise is not a sound
    }

    _setButton(label, onConfirm) {
        this.button.textContent = label;
        this.navigator.setItems([{ el: this.button, onConfirm }]);
    }

    async _leave() {
        if (this._stage !== "ready") return;
        this._stage = "leaving";
        this._stopMusic();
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
        this._stopMusic();
        this.navigator.destroy();
        game.UIManager.removeElement(this.rootEl);
    }
}
