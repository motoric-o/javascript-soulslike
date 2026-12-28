/** AIGEN
 * Full-width Souls-like status banner ("YOU DIED" / "BONFIRE RESTED"),
 * screen fade overlay, and bottom-center interaction prompt.
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../../scripts/Game.js";
import { actionPrompt } from "../inputLabels.js"; // AIGEN
import MenuNavigator from "../menu/MenuNavigator.js";
import { playSfx } from "../../audio/SoundFX.js"; // AIGEN
import { RELEASED_TEXT } from "../../data/items/echoes/reminiscence_echoes.js"; // AIGEN
import "../styles/ui.css";

const RELEASED_SHOWN = 4; // AIGEN: seconds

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
            <div class="ds-loot-popup" data-ref="lootPopup">
                <div class="ds-loot-label">Item acquired</div>
                <div class="ds-loot-name" data-ref="lootName"></div>
                <div class="ds-loot-hint" data-ref="lootHint"></div>
            </div>
        `);

        const el = this.rootEl.getElement();
        this.refs = {
            curtain: el.querySelector('[data-ref="curtain"]'),
            banner: el.querySelector('[data-ref="banner"]'),
            bannerText: el.querySelector('[data-ref="bannerText"]'),
            prompt: el.querySelector('[data-ref="prompt"]'),
            lootPopup: el.querySelector('[data-ref="lootPopup"]'),
            lootName: el.querySelector('[data-ref="lootName"]'),
            lootHint: el.querySelector('[data-ref="lootHint"]'),
        };

        // AIGEN: queue of picked-up items; the popup stays open (input paused) until interact closes the last one
        this._lootQueue = [];
        this._lootOpen = false;
        this._lootSkipFrames = 0;
        this._offLoot = game.Event?.on("loot:acquired", (loot) => this.showLootPopup(loot));
        this._offReleased = game.Event?.on("player:echoReleased", () => this.showBanner(RELEASED_TEXT, "bonfire", RELEASED_SHOWN)); // AIGEN

        game.UIManager?.addElement(this.rootEl);

        this.restMenuEl = new UIElement("memory-echo-rest-menu", {
            tag: "div",
            interactive: true,
            visible: false,
        });
        this.restMenuEl.addClass("ds-root").addClass("ds-rest-menu-overlay");
        this.restMenuEl.setHTML(`
            <div class="ds-panel ds-rest-menu-panel">
                <div class="ds-rest-menu-title" data-ref="restTitle">Memory Echo</div>
                <div class="ds-rest-menu-options" data-ref="restOptions">
                    <button type="button" class="ds-rest-option" data-ref="fastTravelBtn">Fast Travel</button>
                    <button type="button" class="ds-rest-option" data-ref="leaveBtn">Leave</button>
                </div>
                <div class="ds-rest-menu-status" data-ref="restStatus"></div>
            </div>
        `);
        const menuEl = this.restMenuEl.getElement();
        this.restRefs = {
            restTitle: menuEl.querySelector('[data-ref="restTitle"]'),
            restOptions: menuEl.querySelector('[data-ref="restOptions"]'),
            restStatus: menuEl.querySelector('[data-ref="restStatus"]'),
        };
        this._restMenuConfig = null;
        this._inTravelSubmenu = false;
        this._restNavigator = new MenuNavigator({
            cols: 1,
            wrap: true,
            onBack: () => {
                if (this._inTravelSubmenu) {
                    this._renderMainRestOptions();
                } else {
                    this._leaveRestMenu();
                }
            },
        });
        game.UIManager?.addElement(this.restMenuEl);
    }

    showInteractionPrompt(text) {
        if (this._promptText === text) return;
        this._promptText = text;
        this.refs.prompt.textContent = text;
        this.refs.prompt.classList.add("ds-visible");
    }

    // AIGEN: what the prompt line shows now, or an empty string; lets a notice give way to a real prompt
    get promptText() {
        return this._promptText ?? "";
    }

    // USER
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

    /** AIGEN
     * prompt: show a centred "Item acquired" popup after a loot pick-up that stays until the player presses interact (like Dark Souls 3)
     * Queues further items and pauses player input (MENU context) while any popup is open.
     */
    showLootPopup({ name, qty = 1 }) {
        this._lootQueue.push(qty > 1 ? `${name} \u00d7${qty}` : name);
        if (!this._lootOpen) this._openNextLoot(true);
    }

    _openNextLoot(first) {
        const text = this._lootQueue.shift();
        if (text === undefined) return;
        this.refs.lootName.textContent = text;
        this._updateLootHint();
        this.refs.lootPopup.classList.add("ds-visible");
        if (first) {
            playSfx("itemAcquired"); // AIGEN: also for boss rewards. Only for the first item, because closing one already has its own boom
            this._lootOpen = true;
            game.allowCameraInMenu = true; // AIGEN: keep camera look working while the popup pauses other input
            pushInputContext(INPUT_CONTEXTS.MENU);
        }
        this._lootSkipFrames = 1; // ignore the interact press that opened the popup
    }

    _updateLootHint() {
        const key = actionPrompt("interact"); // AIGEN: follows the key binding
        this.refs.lootHint.textContent = `${key} Close`;
    }

    /** AIGEN
     * prompt: close the loot popup (and drop queued items) so input is restored, e.g. on player death or scene exit
     */
    closeLootPopup() {
        this._lootQueue.length = 0;
        if (!this._lootOpen) return;
        this._lootOpen = false;
        game.allowCameraInMenu = false;
        this.refs.lootPopup.classList.remove("ds-visible");
        popInputContext();
    }

    get isLootPopupOpen() {
        return this._lootOpen;
    }

    setFadeBlack(active) {
        this.refs.curtain.classList.toggle("ds-visible", Boolean(active));
    }

    showRestMenu({ title = "Memory Echo", destinations = [], onLeave = null, onTravel = null, onFastTravel = null } = {}) {
        if (this._restMenuOpen) return;
        this._restMenuOpen = true;
        this._onRestLeave = onLeave;
        this._restMenuConfig = { title, destinations, onLeave, onTravel, onFastTravel };
        this._prevCursorLocked = game.Input.cursorLocked;
        this.restMenuEl.show();
        pushInputContext(INPUT_CONTEXTS.MENU);
        if (game.Input.getInputMode() === "kbm") {
            game.Input.setCursorLocked(false);
            game.UIManager.setCursorVisible(true);
        } else {
            game.UIManager.setCursorVisible(false);
        }
        this._renderMainRestOptions();
    }

    _renderMainRestOptions() {
        const cfg = this._restMenuConfig ?? {};
        this._inTravelSubmenu = false;
        this.restRefs.restTitle.textContent = cfg.title ?? "Memory Echo";
        this.restRefs.restStatus.textContent = "";
        this.restRefs.restOptions.innerHTML = "";

        const travelBtn = document.createElement("button");
        travelBtn.type = "button";
        travelBtn.className = "ds-rest-option";
        travelBtn.textContent = "Fast Travel";

        const leaveBtn = document.createElement("button");
        leaveBtn.type = "button";
        leaveBtn.className = "ds-rest-option";
        leaveBtn.textContent = "Leave";

        this.restRefs.restOptions.append(travelBtn, leaveBtn);
        this._restNavigator.setItems([
            {
                el: travelBtn,
                onConfirm: () => {
                    if (cfg.onFastTravel) {
                        cfg.onFastTravel();
                        return;
                    }
                    const dests = cfg.destinations ?? [];
                    if (dests.length === 0) {
                        this.restRefs.restStatus.textContent = "No other Memory Echoes discovered yet.";
                        return false; // AIGEN: refused sound
                    }
                    this._renderTravelDestinations(dests);
                },
            },
            {
                el: leaveBtn,
                onConfirm: () => {
                    this._leaveRestMenu();
                    return "uiBack"; // AIGEN
                },
            },
        ], 0);
    }

    _renderTravelDestinations(destinations) {
        const cfg = this._restMenuConfig ?? {};
        this._inTravelSubmenu = true;
        this.restRefs.restTitle.textContent = "Fast Travel";
        this.restRefs.restStatus.textContent = "Select a discovered Memory Echo";
        this.restRefs.restOptions.innerHTML = "";

        const navItems = destinations.map((dest) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "ds-rest-option";
            btn.textContent = dest.name ?? dest.id ?? "Memory Echo";
            this.restRefs.restOptions.appendChild(btn);
            return {
                el: btn,
                onConfirm: () => {
                    const onTravel = cfg.onTravel;
                    this.hideRestMenu();
                    onTravel?.(dest);
                },
            };
        });

        const backBtn = document.createElement("button");
        backBtn.type = "button";
        backBtn.className = "ds-rest-option";
        backBtn.textContent = "Back";
        this.restRefs.restOptions.appendChild(backBtn);
        navItems.push({
            el: backBtn,
            onConfirm: () => {
                this._renderMainRestOptions();
                return "uiBack"; // AIGEN
            },
        });

        this._restNavigator.setItems(navItems, 0);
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
        // AIGEN: loot popup closes with interact; the next queued item shows, input resumes after the last
        if (this._lootOpen) {
            this._updateLootHint();
            if (this._lootSkipFrames > 0) {
                this._lootSkipFrames--;
            } else if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.MENU)) {
                playSfx("uiPopupClose"); // AIGEN
                if (this._lootQueue.length > 0) {
                    this._openNextLoot(false);
                } else {
                    this.closeLootPopup();
                }
            }
        }
    }

    destroy() {
        this._offLoot?.(); // AIGEN: avoid stacking listeners across fast travel
        this._offLoot = null;
        this._offReleased?.(); // AIGEN
        this.closeLootPopup();
        this.hideRestMenu();
        this._restNavigator?.destroy();
        game?.UIManager?.removeElement(this.rootEl);
        game?.UIManager?.removeElement(this.restMenuEl);
    }
}
