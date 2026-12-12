/** AIGEN
 * Full-width Souls-like status banner ("YOU DIED" / "BONFIRE RESTED"),
 * screen fade overlay, and bottom-center interaction prompt.
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../../scripts/Game.js";
import MenuNavigator from "../menu/MenuNavigator.js";
import "../styles/ui.css";

export default class ScreenBanner {
    constructor() {
        this._bannerTimer = 0;
        this._promptText = "";
        this._restMenuOpen = false;
        this._onRestLeave = null;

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

        this.restMenuEl = new UIElement("memory-echo-rest-menu", {
            tag: "div",
            interactive: true,
            visible: false,
        });
        this.restMenuEl.addClass("ds-root").addClass("ds-rest-menu-overlay");
        this.restMenuEl.setHTML(`
            <div class="ds-panel ds-rest-menu-panel">
                <div class="ds-rest-menu-title">Memory Echo</div>
                <div class="ds-rest-menu-options">
                    <button type="button" class="ds-rest-option" data-ref="fastTravelBtn">Fast Travel</button>
                    <button type="button" class="ds-rest-option" data-ref="leaveBtn">Leave</button>
                </div>
                <div class="ds-rest-menu-status" data-ref="restStatus"></div>
            </div>
        `);
        const menuEl = this.restMenuEl.getElement();
        this.restRefs = {
            fastTravelBtn: menuEl.querySelector('[data-ref="fastTravelBtn"]'),
            leaveBtn: menuEl.querySelector('[data-ref="leaveBtn"]'),
            restStatus: menuEl.querySelector('[data-ref="restStatus"]'),
        };
        this._restNavigator = new MenuNavigator({
            cols: 1,
            wrap: true,
            onBack: () => this._leaveRestMenu(),
        });
        game.UIManager?.addElement(this.restMenuEl);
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

    showRestMenu({ onLeave = null, onFastTravel = null } = {}) {
        if (this._restMenuOpen) return;
        this._restMenuOpen = true;
        this._onRestLeave = onLeave;
        this._prevCursorLocked = game.Input.cursorLocked;
        this.restRefs.restStatus.textContent = "";
        this.restMenuEl.show();
        pushInputContext(INPUT_CONTEXTS.MENU);
        if (game.Input.getInputMode() === "kbm") {
            game.Input.setCursorLocked(false);
            game.UIManager.setCursorVisible(true);
        } else {
            game.UIManager.setCursorVisible(false);
        }
        this._restNavigator.setItems([
            {
                el: this.restRefs.fastTravelBtn,
                onConfirm: () => {
                    if (onFastTravel) {
                        onFastTravel();
                    } else {
                        this.restRefs.restStatus.textContent = "No other Memory Echoes discovered yet.";
                    }
                },
            },
            {
                el: this.restRefs.leaveBtn,
                onConfirm: () => this._leaveRestMenu(),
            },
        ], 0);
    }

    _leaveRestMenu() {
        if (!this._restMenuOpen) return;
        const onLeave = this._onRestLeave;
        this.hideRestMenu();
        onLeave?.();
    }

    hideRestMenu() {
        if (!this._restMenuOpen) return;
        this._restMenuOpen = false;
        this._onRestLeave = null;
        this._restNavigator.clearListeners();
        this.restMenuEl.hide();
        popInputContext();
        if (game.Input.getInputMode() === "kbm") {
            game.Input.setCursorLocked(this._prevCursorLocked);
            game.UIManager.setCursorVisible(!this._prevCursorLocked);
        } else {
            game.UIManager.setCursorVisible(false);
        }
    }

    update(dt) {
        if (this._restMenuOpen) {
            this._restNavigator.update();
        }
        if (this._bannerTimer > 0) {
            this._bannerTimer -= dt;
            if (this._bannerTimer <= 0) {
                this._bannerTimer = 0;
                this.refs.banner.classList.remove("ds-visible");
            }
        }
    }

    destroy() {
        this.hideRestMenu();
        this._restNavigator?.destroy();
        game?.UIManager?.removeElement(this.rootEl);
        game?.UIManager?.removeElement(this.restMenuEl);
    }
}
