/** AIMOD
 * Title screen shown over the loaded scene, in the System Menu's black, gray and white style:
 * - A start screen comes first: any key, click or button locks the cursor and fades the menu in
 * - New Game closes the title and hands control to the player
 * - Settings opens the same SettingsPanel the in-game System Menu uses
 * - Keyboard, mouse and controller navigation through MenuNavigator, with UI sounds
 * prompt 1: add a confirm screen at the start, to lock the cursor and as a transition
 * prompt 2: write the title in capitals, a big ORIN above a smaller DISTANT MEMORIES
 * prompt 3: freeze the game behind the title, and open Settings in the centre
 * prompt 4: come back here from the pause menu, straight to the menu
 * prompt 5: lock the cursor when a controller button leaves the start screen too
 * prompt 6: take the keys in the legend from the key bindings
 * prompt 7: play the main menu music, until New Game
 * prompt 8: ask for a click on the page first, with the usual confirm sound; "press any key" gets a low boom
 * prompt 9: every New Game shows the loading screen before the game appears
 * prompt 10: Continue goes on from the saved game, and New Game asks before it replaces one
 * prompt 11: the game is called Orin: Fading Memories, not Distant Memories
 * - The browser allows sound, the cursor lock and controller input only after the page was clicked. Once per page load
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../Game.js";
import { actionPrompt, menuLegend } from "../../ui/inputLabels.js";
import MenuNavigator from "../../ui/menu/MenuNavigator.js";
import SettingsPanel from "../../ui/menu/SettingsPanel.js";
import CreditsScreen from "../../ui/menu/CreditsScreen.js";
import { cameraController, continueGame, playerHUD } from "./MainLoop.js";
import { readProgress } from "./SaveGame.js"; // AIGEN
import { showConfirm } from "../../ui/menu/ConfirmPrompt.js"; // AIGEN
import { playSfx, preloadSounds, setSceneMuted } from "../../audio/SoundFX.js";
import { fadeOutScreenMusic, playScreenMusic } from "../../audio/ScreenMusic.js"; // AIGEN
import { revealFromLoading, showLoadingScreen, whenLoadingEnds } from "./Loading.js"; // AIGEN
import "../../ui/styles/ui.css";

const STYLE_ID = "mnelum-title-style";
const STYLE = `
.mk-title-root { position: fixed; inset: 0; z-index: 60; pointer-events: auto; background: #000; }
.mk-title-root.mk-fade-out > * { animation: mkFadeOut 0.45s ease-in forwards; }
.mk-title-root.mk-fade-out > .mk-title-prompt { display: none; } /* it is already hidden, and the animation would show it again */
.mk-title-logo { position: absolute; top: 14%; left: 0; right: 0; text-align: center; animation: mkFadeIn 1.2s ease-out;
    transition: top 0.7s ease-in-out; font-family: "Times New Roman", Georgia, serif; color: #f4f4f5; text-transform: uppercase; }
.mk-title-root.mk-title-start .mk-title-logo { top: 27%; }
.mk-title-logo h1 { margin: 0; font-weight: normal; font-size: clamp(80px, 20vh, 190px); line-height: 1; letter-spacing: 0.22em;
    padding-left: 0.22em; text-shadow: 0 0 24px rgba(255,255,255,0.18), 0 4px 18px rgba(0,0,0,0.9); }
.mk-title-logo p { margin: 1.2vh 0 0; font-size: clamp(15px, 3.1vh, 30px); letter-spacing: 0.34em; padding-left: 0.34em; color: #d4d4d8; }
.mk-title-prompt { position: absolute; top: 70%; left: 0; right: 0; text-align: center; font-size: 15px; letter-spacing: 0.24em;
    text-transform: uppercase; color: #a1a1aa; opacity: 0; transition: opacity 0.35s ease-out; }
.mk-title-start .mk-title-prompt { opacity: 1; animation: mkPulse 2.6s ease-in-out infinite; }
.mk-title-root.mk-title-click .mk-title-logo { display: none; }
.mk-title-root.mk-title-click .mk-title-prompt { top: 50%; transform: translateY(-50%); }
.mk-title-list { position: absolute; top: 52%; left: 50%; transform: translateX(-50%); width: 280px;
    display: flex; flex-direction: column; gap: 10px; animation: mkFadeIn 0.8s ease-out; }
.mk-title-btn { padding: 11px 16px; background: rgba(12,12,14,0.72); border: 1.5px solid #3f3f46; color: #d4d4d8;
    font-family: Georgia, "Times New Roman", serif; font-size: 15px; letter-spacing: 0.24em; text-transform: uppercase;
    text-align: center; cursor: pointer; transition: border-color 0.12s ease, background 0.12s ease, color 0.12s ease; }
.mk-title-btn.ds-focus { color: #ffffff; }
.mk-title-body { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%);
    width: min(620px, 86vw); max-height: 76vh; overflow-y: auto; scrollbar-width: thin; padding: 22px 26px;
    animation: mkFadeIn 0.14s ease-out; } /* only opacity: dsFadeIn replaces the transform that centres this */
.mk-title-legend { position: absolute; bottom: 22px; right: 28px; padding: 6px 16px; font-size: 12px; letter-spacing: 0.06em; color: #d4d4d8; }
@keyframes mkFadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes mkPulse { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
@keyframes mkFadeOut { from { opacity: 1; } to { opacity: 0; } }
`;

const OPEN_DELAY = 500; // ms from the start screen to the menu
const START_FADE = 1400; // AIGEN: ms until the loading screen; the menu fades to black meanwhile
const CLICK_GAP = 400; // AIGEN: ms in which a double click doesn't skip the start screen
let pageClicked = false; // AIGEN

// AIGEN: the browser needs these for itself, so they don't leave the start screen
const IGNORED_KEYS = /^(escape|tab|alt|control|shift|meta|f\d+)$/i;

let title = null;

// AIGEN: true until the fade after New Game ends; MainLoop freezes the game meanwhile
export function isTitleOpen() {
    return title !== null;
}

function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    document.head.appendChild(style);
}

class TitleScreen {
    constructor(onNewGame, { skipStart = false } = {}) {
        this.onNewGame = onNewGame;
        this.panel = null;
        this.closing = false;
        this.stage = pageClicked || skipStart ? "start" : "click"; // AIMOD: "click" -> "start" -> "opening" -> "menu"
        injectStyle();

        this.rootEl = new UIElement("title-screen", { tag: "div", interactive: true, visible: true });
        this.rootEl.addClass("ds-root").addClass("mk-title-root").addClass("mk-title-start");
        if (this.stage === "click") this.rootEl.addClass("mk-title-click"); // AIGEN
        this.rootEl.setHTML(`
            <div class="mk-title-logo">
                <h1>Orin</h1>
                <p>Fading Memories</p>
            </div>
            <div class="mk-title-prompt" data-ref="prompt"></div>
            <div class="mk-title-list" data-ref="list" style="display:none;"></div>
            <div class="ds-panel mk-title-body" data-ref="body" style="display:none;"></div>
            <div class="ds-panel mk-title-legend" data-ref="legend" style="display:none;"></div>
        `);
        this.rootEl.getElement().style.inset = "0";

        const el = this.rootEl.getElement();
        this.logoEl = el.querySelector(".mk-title-logo");
        this.listEl = el.querySelector('[data-ref="list"]');
        this.bodyEl = el.querySelector('[data-ref="body"]');
        this.legendEl = el.querySelector('[data-ref="legend"]');
        this.promptEl = el.querySelector('[data-ref="prompt"]');

        this.nav = new MenuNavigator({ cols: 1 });
        this.buildList();

        game.UIManager.addElement(this.rootEl);
        pushInputContext(INPUT_CONTEXTS.MENU);
        game.Input.setCursorLocked(false);
        game.UIManager.setCursorVisible(true);
        playerHUD?.hide?.();
        setSceneMuted(true); // AIGEN: the scene is already running behind the title
        if (this.stage !== "click") playScreenMusic("mainMenu"); // AIMOD: the first time, it starts with the click on the page

        // AIGEN: real key and mouse events, because the browser only locks the cursor inside one
        this._onStart = (e) => {
            if (this.stage === "click") { // AIGEN
                if (e.type === "mousedown") this.enterStart();
                return;
            }
            if (e.type === "keydown" && (e.repeat || IGNORED_KEYS.test(e.key))) return;
            this.begin();
        };
        if (skipStart) {
            this.rootEl.removeClass("mk-title-start");
            this.openMenu();
        } else {
            window.addEventListener("keydown", this._onStart);
            window.addEventListener("mousedown", this._onStart);
        }

        this._update = (dt) => this.update(dt);
        game.bindToUpdate(this._update);
    }

    /** AIMOD
     * prompt: Continue comes first, and only when there is a saved game; built again after Clear Data
     */
    buildList() {
        this.progress = readProgress();
        this.listEl.innerHTML = "";
        this.items = [
            ...(this.progress ? [{ label: "Continue", action: () => this.continueGame() }] : []),
            { label: "New Game", action: () => (this.progress ? this.askNewGame() : this.newGame()) },
            { label: "Settings", action: () => this.openSettings() },
            { label: "Credits", action: () => this.openCredits() },
        ].map(({ label, action }) => {
            const btn = document.createElement("button");
            btn.className = "mk-title-btn ui";
            btn.textContent = label;
            this.listEl.appendChild(btn);
            return {
                el: btn,
                onConfirm: action, // AIGEN: the navigator plays the sounds
            };
        });
    }

    /** AIGEN
     * prompt: a click on the page comes before "press any key"; the logo fades in and the music starts with it
     */
    enterStart() {
        pageClicked = true;
        this.stage = "start";
        this.clickedAt = performance.now();
        this.lockCursor();
        this.rootEl.removeClass("mk-title-click");
        playScreenMusic("mainMenu");
        game.Audio.listener.context.resume().then(() => playSfx("uiConfirm")).catch(() => {});
    }

    /** AIGEN
     * prompt: add a confirm screen at the start, to lock the cursor and as a transition
     */
    begin() {
        if (this.stage !== "start" || performance.now() - (this.clickedAt ?? -Infinity) < CLICK_GAP) return; // AIMOD
        this.stage = "opening";
        this.stopListening();
        this.lockCursor();
        this.rootEl.removeClass("mk-title-start");
        // the browser only allows audio after this first input, so the sound waits for it
        game.Audio.listener.context.resume().then(() => {
            if (this.stage === "opening") playSfx("uiTitleConfirm"); // AIMOD
        }).catch(() => {});
        setTimeout(() => {
            if (title === this) this.openMenu();
        }, OPEN_DELAY);
    }

    openMenu() {
        this.stage = "menu";
        this.listEl.style.display = "flex";
        this.legendEl.style.display = "block";
        this.nav.setItems(this.items, 0);
        this.updateLegend();
    }

    stopListening() {
        window.removeEventListener("keydown", this._onStart);
        window.removeEventListener("mousedown", this._onStart);
    }

    // The menu's own cursor replaces the browser's one while it is locked. With a controller neither is shown;
    // Chromium allows the lock there too, because a pressed controller button counts as a user action.
    lockCursor() {
        if (!game.Input.isPointerLocked()) game.Input.lockPointer();
    }

    updateLegend() {
        const text = this.panel?.legend // AIGEN: the credits bring their own controls
            ? this.panel.legend[game.Input.getInputMode() === "controller" ? "controller" : "kbm"]
            : this.panel || this.bodyEl.style.display !== "none"
                ? `${menuLegend("Navigate", "Confirm")}   ${actionPrompt("uiBack")} Back`
                : menuLegend("Select", "Confirm");
        if (this.legendEl.textContent !== text) this.legendEl.textContent = text;
    }

    showBody() {
        this.openedFrom = this.items[this.nav.focusIndex]?.el.textContent; // AIGEN
        this.logoEl.style.display = "none";
        this.listEl.style.display = "none";
        this.bodyEl.innerHTML = "";
        this.bodyEl.style.display = "block";
    }

    backToList() {
        this.panel?.destroy?.();
        this.panel = null;
        this.bodyEl.style.display = "none";
        this.bodyEl.innerHTML = "";
        this.logoEl.style.display = "block";
        this.listEl.style.display = "flex";
        const focus = this.items.findIndex(({ el }) => el.textContent === this.openedFrom); // AIGEN
        this.buildList(); // AIGEN
        this.nav.setItems(this.items, Math.min(Math.max(focus, 0), this.items.length - 1));
        this.updateLegend();
    }

    openSettings() {
        this.showBody();
        this.panel = new SettingsPanel(cameraController, () => this.backToList(), () => this.updateLegend(), { onTitle: true }); // AIGEN
        this.bodyEl.appendChild(this.panel.root);
        this.panel.render();
        this.updateLegend();
    }

    /** AIGEN: full-screen credits roll; Back returns to the title */
    openCredits() {
        this.openedFrom = this.items[this.nav.focusIndex]?.el.textContent; // AIGEN
        this.logoEl.style.display = "none";
        this.listEl.style.display = "none";
        const el = this.rootEl.getElement();
        this.panel = new CreditsScreen(el, () => this.backToList());
        el.appendChild(this.legendEl);
        this.updateLegend();
    }

    /** AIGEN
     * prompt: starting over replaces the only saved game, so ask first
     */
    askNewGame() {
        this.showBody();
        this.bodyEl.style.minHeight = "210px";
        showConfirm(this.bodyEl, this.nav, "Start a new game? Your saved game will be replaced.", () => this.newGame(), () => {
            this.bodyEl.style.minHeight = "";
            this.backToList();
        });
        this.updateLegend();
    }

    /** AIGEN
     * prompt 1: Continue goes on from the saved game
     * prompt 2: its start sound isn't cut off, like New Game's
     */
    continueGame() {
        if (this.closing) return null;
        this.closing = true;
        this.lockCursor();
        this.rootEl.addClass("mk-fade-out"); // AIMOD: fades to black like New Game, then straight to the loading screen
        fadeOutScreenMusic(START_FADE / 1000);
        setTimeout(() => {
            if (title !== this) return;
            showLoadingScreen(undefined, { mute: false }); // AIMOD: the scene stays muted instead, so the start sound can finish
            this.close({ keepMuted: true });
            whenLoadingEnds(() => setSceneMuted(false));
            continueGame(this.progress).catch((err) => {
                console.error("[MainMenu] can't load the saved game:", err);
                window.location.reload(); // back to the title
            });
        }, START_FADE);
        return "uiStartGame";
    }

    newGame() {
        if (this.closing) return null; // AIGEN: silent, the game is already starting
        this.closing = true;
        this.lockCursor(); // AIGEN: again, in case Escape freed it
        this.rootEl.addClass("mk-fade-out");
        fadeOutScreenMusic(START_FADE / 1000); // AIGEN
        // AIMOD: the title stays open, which freezes the game, until the loading screen fades
        setTimeout(() => {
            if (title !== this) return;
            showLoadingScreen(undefined, { mute: false }); // the scene is still muted and the music is over, so the start sound can finish
            this.rootEl.hide();
            revealFromLoading(null, () => {
                if (title === this) this.close();
            });
        }, START_FADE);
        return "uiStartGame"; // AIGEN: played by the navigator
    }

    /** @param {{ keepMuted?: boolean }} options AIGEN: keepMuted: the caller unmutes the scene later */
    close({ keepMuted = false } = {}) {
        const idx = game.stepped.indexOf(this._update);
        if (idx !== -1) game.stepped.splice(idx, 1);
        this.stopListening(); // AIGEN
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
        if (!keepMuted) setSceneMuted(false); // AIMOD
        title = null;
        this.onNewGame?.();
    }

    update(dt) {
        if (this.closing) return;
        // AIGEN: the start screen waits for any input; key and mouse come from _onStart
        if (this.stage !== "menu") {
            const isCtrl = game.Input.getInputMode() === "controller";
            this.promptEl.textContent = this.stage === "click" ? "Click to continue" : isCtrl ? "Press any button" : "Press any key";
            if (this.stage === "start" && isCtrl && game.Input.buttonsPressed.size > 0) this.begin();
            return;
        }
        if (this.panel) this.panel.update(dt);
        else this.nav.update();
        this.updateLegend(); // a key may have just been bound in the settings
    }
}

export async function startMainMenu(onPlay, onNewGame = null, options = {}) { // AIMOD: options for TitleScreen
    preloadSounds();
    if (onPlay) await onPlay();
    title = new TitleScreen(onNewGame, options);
    return title;
}

export function stopMainMenu() {
    title?.close();
}