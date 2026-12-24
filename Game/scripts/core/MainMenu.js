/** AIMOD
 * Title screen shown over the loaded scene, in the System Menu's black, gray and white style:
 * - New Game closes the title and hands control to the player
 * - Settings opens the same SettingsPanel the in-game System Menu uses
 * - Keyboard, mouse and controller navigation through MenuNavigator, with UI sounds
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../Game.js";
import MenuNavigator from "../../ui/menu/MenuNavigator.js";
import SettingsPanel from "../../ui/menu/SettingsPanel.js";
import CreditsScreen from "../../ui/menu/CreditsScreen.js";
import { cameraController, playerHUD } from "./MainLoop.js";
import { playSfx, preloadSounds } from "../../audio/SoundFX.js";
import "../../ui/styles/ui.css";

const STYLE_ID = "mnelum-title-style";
const STYLE = `
.mk-title-root { position: fixed; inset: 0; z-index: 60; pointer-events: auto; background: #000; }
.mk-title-root.mk-fade-out { animation: mkFadeOut 0.45s ease-in forwards; }
.mk-title-logo { position: absolute; top: 15%; left: 0; right: 0; text-align: center; animation: mkFadeIn 1.2s ease-out; }
.mk-title-logo h1 { margin: 0; font-family: "Times New Roman", Georgia, serif; font-weight: normal; font-size: 64px;
    letter-spacing: 0.32em; color: #f4f4f5; text-shadow: 0 0 24px rgba(255,255,255,0.18), 0 4px 18px rgba(0,0,0,0.9); }
.mk-title-list { position: absolute; top: 52%; left: 50%; transform: translateX(-50%); width: 280px;
    display: flex; flex-direction: column; gap: 10px; animation: mkFadeIn 1.6s ease-out; }
.mk-title-btn { padding: 11px 16px; background: rgba(12,12,14,0.72); border: 1.5px solid #3f3f46; color: #d4d4d8;
    font-family: Georgia, "Times New Roman", serif; font-size: 15px; letter-spacing: 0.24em; text-transform: uppercase;
    text-align: center; cursor: pointer; transition: border-color 0.12s ease, background 0.12s ease, color 0.12s ease; }
.mk-title-btn.ds-focus { color: #ffffff; }
.mk-title-body { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    width: min(620px, 86vw); max-height: 76vh; overflow-y: auto; padding: 22px 26px; animation: dsFadeIn 0.14s ease-out; }
.mk-title-legend { position: absolute; bottom: 22px; right: 28px; padding: 6px 16px; font-size: 12px; letter-spacing: 0.06em; color: #d4d4d8; }
@keyframes mkFadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes mkFadeOut { from { opacity: 1; } to { opacity: 0; } }
`;

let title = null;

function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    document.head.appendChild(style);
}

class TitleScreen {
    constructor(onNewGame) {
        this.onNewGame = onNewGame;
        this.panel = null;
        this.closing = false;
        injectStyle();

        this.rootEl = new UIElement("title-screen", { tag: "div", interactive: true, visible: true });
        this.rootEl.addClass("ds-root").addClass("mk-title-root");
        this.rootEl.setHTML(`
            <div class="mk-title-logo">
                <h1>Orin: Distant Memories</h1>
            </div>
            <div class="mk-title-list" data-ref="list"></div>
            <div class="ds-panel mk-title-body" data-ref="body" style="display:none;"></div>
            <div class="ds-panel mk-title-legend" data-ref="legend"></div>
        `);
        this.rootEl.getElement().style.inset = "0";

        const el = this.rootEl.getElement();
        this.logoEl = el.querySelector(".mk-title-logo");
        this.listEl = el.querySelector('[data-ref="list"]');
        this.bodyEl = el.querySelector('[data-ref="body"]');
        this.legendEl = el.querySelector('[data-ref="legend"]');

        this.nav = new MenuNavigator({ cols: 1 });
        this.items = [
            { label: "New Game", action: () => this.newGame() },
            { label: "Settings", action: () => this.openSettings() },
            { label: "Credits", action: () => this.openCredits() },
        ].map(({ label, action }) => {
            const btn = document.createElement("button");
            btn.className = "mk-title-btn ui";
            btn.textContent = label;
            this.listEl.appendChild(btn);
            return {
                el: btn,
                onFocus: () => playSfx("uiTick"),
                onConfirm: () => {
                    playSfx("uiConfirm");
                    action();
                },
            };
        });

        game.UIManager.addElement(this.rootEl);
        pushInputContext(INPUT_CONTEXTS.MENU);
        game.Input.setCursorLocked(false);
        game.UIManager.setCursorVisible(true);
        playerHUD?.hide?.();

        this.nav.setItems(this.items, 0);
        this.updateLegend();

        this._update = (dt) => this.update(dt);
        game.bindToUpdate(this._update);
    }

    updateLegend() {
        const isCtrl = game.Input.getInputMode() === "controller";
        if (this.panel?.legend) {
            this.legendEl.textContent = isCtrl ? this.panel.legend.controller : this.panel.legend.kbm;
        } else if (this.panel || this.bodyEl.style.display !== "none") {
            this.legendEl.textContent = isCtrl
                ? "[D-Pad] Navigate   [A] Confirm   [B] Back"
                : "[Arrows / Mouse] Navigate   [E / Click] Confirm   [Q] Back";
        } else {
            this.legendEl.textContent = isCtrl
                ? "[D-Pad] Select   [A] Confirm"
                : "[Arrows / Mouse] Select   [E / Enter / Click] Confirm";
        }
    }

    showBody() {
        this.logoEl.style.display = "none";
        this.listEl.style.display = "none";
        this.bodyEl.innerHTML = "";
        this.bodyEl.style.display = "block";
    }

    backToList() {
        playSfx("uiBack");
        this.panel?.destroy?.();
        this.panel = null;
        this.bodyEl.style.display = "none";
        this.bodyEl.innerHTML = "";
        this.logoEl.style.display = "block";
        this.listEl.style.display = "flex";
        this.nav.setItems(this.items, this.nav.focusIndex);
        this.updateLegend();
    }

    openSettings() {
        this.showBody();
        this.panel = new SettingsPanel(cameraController, () => this.backToList(), () => this.updateLegend());
        this.bodyEl.appendChild(this.panel.root);
        this.panel.render();
        this.updateLegend();
    }

    /** AIGEN: full-screen credits roll; Back returns to the title */
    openCredits() {
        this.logoEl.style.display = "none";
        this.listEl.style.display = "none";
        const el = this.rootEl.getElement();
        this.panel = new CreditsScreen(el, () => this.backToList());
        el.appendChild(this.legendEl);
        this.updateLegend();
    }
    newGame() {
        if (this.closing) return;
        this.closing = true;
        playSfx("uiStartGame");
        this.rootEl.addClass("mk-fade-out");
        setTimeout(() => this.close(), 450);
    }

    close() {
        const idx = game.stepped.indexOf(this._update);
        if (idx !== -1) game.stepped.splice(idx, 1);
        this.panel?.destroy?.();
        this.nav.destroy();
        game.UIManager.removeElement(this.rootEl);
        popInputContext();
        playerHUD?.show?.();
        if (game.Input.getInputMode() === "kbm") {
            game.Input.setCursorLocked(true);
            game.UIManager.setCursorVisible(false);
        } else {
            game.UIManager.setCursorVisible(false);
        }
        title = null;
        this.onNewGame?.();
    }

    update(dt) {
        if (this.closing) return;
        if (this.panel) this.panel.update(dt);
        else this.nav.update();
    }
}

export async function startMainMenu(onPlay, onNewGame = null) {
    preloadSounds();
    if (onPlay) await onPlay();
    title = new TitleScreen(onNewGame);
    return title;
}

export function stopMainMenu() {
    title?.close();
}