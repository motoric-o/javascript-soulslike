/** AIGEN
 * prompt: end credits that roll after an ending cutscene, on the left side over the true ending's scenery and centred on black for the others
 * - Opaque black from the moment it is created, so nothing shows between the cutscene and the credits
 * - begin() starts the roll. It takes ROLL_TIME on every screen size, to end together with the music
 * - Hold Confirm to speed up, hold Back to skip. The keys show for a moment after any input
 * - Over the scenery, birds and wind are heard alone before the music: onOpen and onMusic tell when (scripts/core/Endings.js)
 * prompt 2: the ending's name shows in large letters before the text: over the scenery while the birds sing, or on black
 * - The text comes from Game/data/credits.js, shared with the main menu's credits
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { CREDITS, CREDITS_CLOSING, CREDITS_SUBTITLE, CREDITS_TITLE, TEAM } from "../../data/credits.js";
import { game } from "../../scripts/Game.js";
import { actionPrompt } from "../inputLabels.js";
import "../styles/ui.css";

const WARM_UP = 0.6; // seconds of black in which the scenery draws its first, slow frames
const BIRDS_TIME = 6.5; // AIGEN: the scenery with only birds and wind, before the music
const SCENERY_TIME = 9; // AIMOD: was 4; the scenery alone, before the text
// AIGEN: the ending's name, in seconds after the scenery opens or the black begins
const NAME_FROM = 1;
const NAME_TO = 6;
const NAME_ALONE = 7.5; // on black the text waits until the name is gone; over the scenery SCENERY_TIME already leaves room
const ROLL_TIME = 90;
const CLOSING_TIME = 6; // the closing line stands still
const FADE_TIME = 2.5;
const FAST = 6;
const SKIP_HOLD = 1;
const HINT_TIME = 4;

const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function entryHTML(entry) {
    if (typeof entry === "string") return `<div class="mk-endcredits-name">${esc(entry)}</div>`;
    return `<div class="mk-endcredits-name">${esc(entry.by)}</div>
        ${entry.title ? `<div class="mk-endcredits-work">${esc(entry.title)}</div>` : ""}
        ${entry.note ? `<div class="mk-endcredits-note">${esc(entry.note)}</div>` : ""}`;
}

function sectionHTML({ heading, entries }) {
    return `<section><h2>${esc(heading)}</h2>${entries.map((entry) => `<div class="mk-endcredits-entry">${entryHTML(entry)}</div>`).join("")}</section>`;
}

export default class EndCredits {
    /** @param {{ onDone: () => void }} options onDone runs once, when the screen is black again */
    constructor({ onDone }) {
        this.onDone = onDone;
        this.stage = "waiting"; // waiting | rolling | fading | done
        this.time = 0;
        this.progress = 0; // 0 to 1
        this.closing = 0;
        this.skipHeld = 0;
        this.hintTime = 0;

        this.rootEl = new UIElement("end-credits", { tag: "div", interactive: true, visible: true });
        this.rootEl.addClass("ds-root").addClass("mk-endcredits");
        this.rootEl.setHTML(`
            <div class="mk-endcredits-shade"></div>
            <div class="mk-endcredits-black"></div>
            <div class="mk-endcredits-ending"></div>
            <div class="mk-endcredits-window"><div class="mk-endcredits-track">
                <h1>${esc(CREDITS_TITLE)}</h1>
                <p class="mk-endcredits-subtitle">${esc(CREDITS_SUBTITLE)}</p>
                ${[...TEAM, ...CREDITS].map(sectionHTML).join("")}
                <div class="mk-endcredits-closing">${esc(CREDITS_CLOSING)}</div>
            </div></div>
            <div class="mk-endcredits-hint"></div>
        `);
        const el = this.rootEl.getElement();
        el.style.inset = "0";
        this.windowEl = el.querySelector(".mk-endcredits-window");
        this.trackEl = el.querySelector(".mk-endcredits-track");
        this.closingEl = el.querySelector(".mk-endcredits-closing");
        this.hintEl = el.querySelector(".mk-endcredits-hint");
        game.UIManager.addElement(this.rootEl);

        this._showHint = () => { this.hintTime = HINT_TIME; };
        window.addEventListener("keydown", this._showHint);
        window.addEventListener("mousedown", this._showHint);
        this._update = (dt) => this.update(dt);
        game.renderCallbacks.push(this._update); // every frame, so the text moves smoothly
        this._place();
    }

    /** @param {{ scenery: boolean, name: string }} options scenery: show the scene behind, with the text on the left; name: the ending's name, shown first */
    begin({ scenery = false, name = "" } = {}) {
        this.scenery = scenery;
        this.named = Boolean(name); // AIGEN
        this.rootEl.getElement().querySelector(".mk-endcredits-ending").textContent = name; // AIGEN
        if (scenery) this.rootEl.addClass("mk-endcredits-left");
        this.stage = "rolling";
        this.time = 0;
    }

    update(dt) {
        if (this.stage === "waiting" || this.stage === "done") return;
        this.time += dt;
        if (this.stage === "fading") {
            if (this.time < FADE_TIME + 0.1) return;
            this.stage = "done";
            this.onDone();
            return;
        }

        const { Input } = game;
        const fast = Input.isActionDown("uiConfirm", "any");
        const skipping = Input.isActionDown("uiBack", "any");
        this.skipHeld = skipping ? this.skipHeld + dt : 0;
        if (Input.buttonsPressed.size > 0) this._showHint();
        this.hintTime -= dt;
        this.hintEl.style.opacity = this.hintTime > 0 || fast || skipping ? "1" : "0";
        this.hintEl.textContent = `Hold ${actionPrompt("uiConfirm")} Speed up   Hold ${actionPrompt("uiBack")} Skip`;

        // AIMOD: + the two moments for the sound
        if (this.scenery && !this.opened && this.time >= WARM_UP) {
            this.opened = true;
            this.rootEl.addClass("mk-endcredits-open");
            this.onOpen?.();
        }
        if (!this.musicStarted && this.time >= (this.scenery ? WARM_UP + BIRDS_TIME : 0)) {
            this.musicStarted = true;
            this.onMusic?.();
        }
        // AIGEN
        const nameTime = this.time - (this.scenery ? WARM_UP : 0);
        if (this.named && nameTime >= NAME_FROM && nameTime < NAME_TO) this.rootEl.addClass("mk-endcredits-named");
        else this.rootEl.removeClass("mk-endcredits-named");
        if (this.time >= (this.scenery ? WARM_UP + SCENERY_TIME : this.named ? NAME_ALONE : 0)) { // AIMOD: + the name
            this.rootEl.addClass("mk-endcredits-text");
            this.progress = Math.min(1, this.progress + (dt * (fast ? FAST : 1)) / ROLL_TIME);
        }
        if (this.progress >= 1) this.closing += dt;
        this._place();
        if (this.closing >= CLOSING_TIME || this.skipHeld >= SKIP_HOLD) this._fade();
    }

    /** From just below the screen until the closing line is in the middle. Measured every time, so a resize keeps the place. */
    _place() {
        const height = this.windowEl.clientHeight;
        const end = height / 2 - this.closingEl.offsetTop - this.closingEl.offsetHeight / 2;
        this.trackEl.style.transform = `translate3d(0, ${height + (end - height) * this.progress}px, 0)`;
    }

    _fade() {
        this.stage = "fading";
        this.time = 0;
        this.rootEl.removeClass("mk-endcredits-open").removeClass("mk-endcredits-named").addClass("mk-endcredits-closed"); // AIMOD: + the name
        this.onFade?.(FADE_TIME);
    }

    destroy() {
        this.stage = "done";
        window.removeEventListener("keydown", this._showHint);
        window.removeEventListener("mousedown", this._showHint);
        const i = game.renderCallbacks.indexOf(this._update);
        if (i !== -1) game.renderCallbacks.splice(i, 1);
        game.UIManager.removeElement(this.rootEl);
    }
}
