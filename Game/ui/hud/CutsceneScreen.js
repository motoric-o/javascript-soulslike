/** AIGEN
 * prompt 1: the calls a cutscene uses to talk to the screen, with a plain stand-in behind them until GavMS builds the real screen layer
 * prompt 2: hold Back to skip, with the same key, time and hint as the end credits. The hint shows at the start and after any input
 *
 * FOR GAVMS: replace the inside of this class and keep these calls. Game/cutscenes/CutsceneDirector.js only uses them:
 *   open({ onSkip })             a cutscene starts: hide the HUD, slide the black bars in. Call onSkip() once when
 *                                the skip key was held long enough; without onSkip it can't be skipped (the input context is INPUT_CONTEXTS.CUTSCENE)
 *   close()                      it is over: take away the bars, the subtitle and the hint, bring the HUD back.
 *                                Leave the black layer alone, it may still be fading
 *   setBlack(on, seconds)        fade to black or back; 0 is a hard cut
 *   showSubtitle(text, seconds)  show one line for that long. A new line replaces the old one, "" clears it
 *   update(dt)                   every fixed step while open
 *   destroy()                    the scene is left
 *
 * Two limits:
 *   - Black bars of at most 5.5% of the screen height each. The shots were framed for the whole 16:9 picture, so
 *     taller bars cut off heads.
 *   - Subtitles stay readable on top of the black layer. The First Remnant's last line is spoken over black.
 *
 * The stand-in has no black bars.
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game } from "../../scripts/Game.js";
import { actionPrompt } from "../inputLabels.js"; // AIGEN
import "../styles/ui.css";

const HIDE_HUD_CLASS = "ds-in-cutscene"; // on <body>; ui.css hides the HUD while it is there
// AIGEN: both as in EndCredits.js
const SKIP_HOLD = 1;
const HINT_TIME = 4;

export default class CutsceneScreen {
    constructor() {
        this._subtitleTime = 0;
        this.rootEl = new UIElement("cutscene-screen", { tag: "div", interactive: false, visible: true });
        this.rootEl.addClass("ds-root").addClass("ds-cutscene");
        this.rootEl.setHTML(`
            <div class="ds-cutscene-black" data-ref="black"></div>
            <div class="ds-cutscene-subtitle" data-ref="subtitle"></div>
            <div class="ds-cutscene-hint" data-ref="hint"></div>
        `);
        const el = this.rootEl.getElement();
        this.refs = {};
        for (const node of el.querySelectorAll("[data-ref]")) this.refs[node.dataset.ref] = node;
        game.UIManager?.addElement(this.rootEl);
        // AIGEN
        this._showHint = () => { this._hintTime = HINT_TIME; };
        window.addEventListener("keydown", this._showHint);
        window.addEventListener("mousedown", this._showHint);
    }

    open({ onSkip = null } = {}) {
        this.onSkip = onSkip;
        // AIGEN
        this._skipHeld = 0;
        this._skipReady = false;
        this._showHint();
        document.body.classList.add(HIDE_HUD_CLASS);
    }

    close() {
        this.onSkip = null;
        this.refs.hint.style.opacity = "0"; // AIGEN
        this.showSubtitle("");
        document.body.classList.remove(HIDE_HUD_CLASS);
    }

    /** AIGEN
     * prompt: skipping during the slow fade of the King's intro must still get fully black before the fight shows
     * It starts from how dark the screen is now. Otherwise the browser keeps a running fade to the same value, with its old length.
     */
    setBlack(on, seconds = 0) {
        const { black } = this.refs;
        black.style.opacity = getComputedStyle(black).opacity;
        black.style.transitionDuration = "0s";
        void black.offsetWidth; // applies both before the new fade
        black.style.transitionDuration = `${seconds}s`;
        black.style.opacity = on ? "1" : "0";
    }

    showSubtitle(text, seconds = 0) {
        this.refs.subtitle.textContent = text;
        this._subtitleTime = seconds;
    }

    update(dt) {
        this._updateSkip(dt); // AIGEN
        if (this._subtitleTime <= 0) return;
        this._subtitleTime -= dt;
        if (this._subtitleTime <= 0) this.showSubtitle("");
    }

    /** AIGEN
     * prompt: a cutscene that was seen before can be skipped by holding a key
     * On a controller Back is also sprint, so a button still held from the fight only counts after it was let go.
     */
    _updateSkip(dt) {
        if (!this.onSkip) return;
        const { Input } = game;
        const held = Input.isActionDown("uiBack", "any");
        if (!held) this._skipReady = true;
        const skipping = held && this._skipReady;
        this._skipHeld = skipping ? this._skipHeld + dt : 0;
        if (Input.buttonsPressed.size > 0) this._showHint();
        this._hintTime -= dt;
        const { hint } = this.refs;
        hint.style.opacity = this._hintTime > 0 || skipping ? "1" : "0";
        hint.textContent = `Hold ${actionPrompt("uiBack")} Skip`;
        if (this._skipHeld < SKIP_HOLD) return;
        const { onSkip } = this;
        this.onSkip = null; // once
        hint.style.opacity = "0";
        onSkip();
    }

    destroy() {
        this.close();
        window.removeEventListener("keydown", this._showHint); // AIGEN
        window.removeEventListener("mousedown", this._showHint);
        game.UIManager?.removeElement(this.rootEl.name);
    }
}
