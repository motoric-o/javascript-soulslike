/** AIGEN
 * Full-width Souls-like status banner ("YOU DIED" / "BONFIRE RESTED"),
 * screen fade overlay, and bottom-center interaction prompt.
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game } from "../../scripts/Game.js";
import "../styles/ui.css";

export default class ScreenBanner {
    constructor() {
        this._bannerTimer = 0;
        this._promptText = "";

        this.rootEl = new UIElement("screen-banner-layer", {
            tag: "div",
            interactive: false,
            visible: true,
        });
        this.rootEl.addClass("ds-root").addClass("ds-screen-layer");

        this.rootEl.setHTML(`
            <div class="ds-fade-curtain" data-ref="curtain"></div>
            <div class="ds-banner" data-ref="banner">
                <span class="ds-banner-text" data-ref="bannerText"></span>
            </div>
            <div class="ds-interact-prompt" data-ref="prompt"></div>
        `);

        const el = this.rootEl.getElement();
        this.refs = {
            curtain: el.querySelector('[data-ref="curtain"]'),
            banner: el.querySelector('[data-ref="banner"]'),
            bannerText: el.querySelector('[data-ref="bannerText"]'),
            prompt: el.querySelector('[data-ref="prompt"]'),
        };

        game.UIManager?.addElement(this.rootEl);
    }

    showInteractionPrompt(text) {
        if (this._promptText === text) return;
        this._promptText = text;
        this.refs.prompt.textContent = text;
        this.refs.prompt.classList.add("ds-visible");
    }

    hideInteractionPrompt() {
        if (!this._promptText) return;
        this._promptText = "";
        this.refs.prompt.classList.remove("ds-visible");
    }

    showBanner(text, variant = "bonfire", duration = 2.6) {
        this._bannerTimer = duration;
        this.refs.bannerText.textContent = text;
        this.refs.banner.classList.remove("ds-banner-death", "ds-banner-bonfire");
        this.refs.banner.classList.add(variant === "death" ? "ds-banner-death" : "ds-banner-bonfire");
        this.refs.banner.classList.add("ds-visible");
    }

    setFadeBlack(active) {
        this.refs.curtain.classList.toggle("ds-visible", Boolean(active));
    }

    update(dt) {
        if (this._bannerTimer > 0) {
            this._bannerTimer -= dt;
            if (this._bannerTimer <= 0) {
                this._bannerTimer = 0;
                this.refs.banner.classList.remove("ds-visible");
            }
        }
    }

    destroy() {
        game?.UIManager?.removeElement(this.rootEl);
    }
}
