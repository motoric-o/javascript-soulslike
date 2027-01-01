/** AIGEN
 * prompt 1: create SettingsPanel with live audio/input/sensitivity/debug controls, Save Settings, and Quit Game confirmation modal
 * prompt 2: split the settings into categories (Controls, Audio, Graphics)
 * prompt 3: hide Quit Game on the title screen, where the player already is
 * prompt 4: switch categories with the left and right bumpers
 * prompt 5: Quit Game becomes Return to Title, without reloading the page
 * prompt 6: add Clear Data on the title screen, which empties the local storage
 * prompt 7: choose the audio device the game plays on
 * prompt 9: Yes and No when returning to the title
 * prompt 8: lock the cursor to the game again, after Escape or another window freed it
 */
import { applySettings, clearSavedData, game, returnToTitle, saveGameSettings, settings } from "../../scripts/Game.js";
import { CONTACT_SHADOW_LEVELS, DETAIL_LEVELS, FPS_LIMITS, SHADOW_LEVELS, VOLUMETRIC_LEVELS } from "../../scripts/core/GraphicsQuality.js"; // AIGEN: shadow and detail distance setting values
import { canChooseOutput, listOutputDevices, unlockDevices } from "../../audio/outputDevice.js"; // AIGEN
import CategoryTabs from "./CategoryTabs.js";
import { showConfirm } from "./ConfirmPrompt.js";
import MenuNavigator from "./MenuNavigator.js";
import KeybindPanel from "./KeybindPanel.js";

const CATEGORIES = [
    { id: "controls", label: "Controls" },
    { id: "audio", label: "Audio" },
    { id: "graphics", label: "Graphics" },
];

export default class SettingsPanel {
    constructor(cameraController, onBack, onInputModeChanged = null, { onTitle = false } = {}) {
        this.onTitle = onTitle; // the title screen offers Clear Data, the pause menu Return to Title
        this.confirming = false;
        this.categoryIdx = 0;
        this.keybindRow = 0; // the item to focus when the Key Bindings screen closes
        this.cameraController = cameraController;
        this.onBack = onBack;
        this.onInputModeChanged = onInputModeChanged;
        this.root = document.createElement("div");
        this.root.style.position = "relative"; // the Clear Data question covers this panel
        this.navigator = new MenuNavigator({ onBack });
        this.modalNav = null;
        this.modalEl = null;
        this._toastTimer = 0;
        this._destroyed = false; // AIGEN: the browser may still be asking for permission when the menu closes
    }

    // AIGEN: focusIndex sets the first focus without a tick
    render(focusIndex = 0) {
        const camSens = this.cameraController?.config?.gameplay?.sensitivity ?? 0.004;
        const debugOn = Boolean(game?.Debug?.enabled);

        this.root.innerHTML = `
            <h2 class="ds-panel-title">Settings</h2>
            <div class="ds-settings-tabs" data-ref="tabs"></div>
            <div class="ds-settings-list" data-ref="list"></div>
            <div class="ds-toast" data-ref="toast"></div>
        `;

        const list = this.root.querySelector('[data-ref="list"]');
        const toast = this.root.querySelector('[data-ref="toast"]');
        const category = CATEGORIES[this.categoryIdx].id;

        const tabsEl = this.root.querySelector('[data-ref="tabs"]');
        this.tabs = new CategoryTabs(tabsEl, CATEGORIES, this.categoryIdx, (idx) => this.showCategory(idx));
        const items = [];

        const addRow = (label, getValueText, { onLeft, onRight, onConfirm }) => {
            const row = document.createElement("div");
            row.className = "ds-settings-row ui";
            const hasArrows = Boolean(onLeft || onRight);
            row.innerHTML = `
                <span>${label}</span>
                <div class="ds-settings-ctrl">
                    ${hasArrows ? `<button class="ds-arrow-btn ui" data-dir="left">&lt;</button>` : ""}
                    <span class="ds-settings-val" data-ref="val"></span>
                    ${hasArrows ? `<button class="ds-arrow-btn ui" data-dir="right">&gt;</button>` : ""}
                </div>
            `;
            const valEl = row.querySelector('[data-ref="val"]');
            const refresh = () => { valEl.textContent = getValueText(); };
            refresh(); // AIMOD: as text, because a device can have any name

            if (hasArrows) {
                row.querySelector('[data-dir="left"]')?.addEventListener("click", (e) => {
                    e.stopPropagation();
                    if (onLeft) { onLeft(); refresh(); this.navigator.playFeedback(undefined, "uiTick"); } // AIGEN: the arrows skip the navigator
                });
                row.querySelector('[data-dir="right"]')?.addEventListener("click", (e) => {
                    e.stopPropagation();
                    if (onRight) { onRight(); refresh(); this.navigator.playFeedback(undefined, "uiTick"); } // AIGEN
                });
            }

            list.appendChild(row);
            items.push({
                el: row,
                onLeft: onLeft ? () => { onLeft(); refresh(); } : null,
                onRight: onRight ? () => { onRight(); refresh(); } : null,
                onConfirm: onConfirm ? () => { onConfirm(toast); refresh(); } : (onRight ? () => { onRight(); refresh(); } : null),
            });
            return refresh; // AIGEN
        };

        if (category === "controls") {
            const toggleMode = () => {
                const next = game.Input.getInputMode() === "kbm" ? "controller" : "kbm";
                applySettings({ ...settings, input: { ...settings.input, mode: next } });
                if (this.onInputModeChanged) this.onInputModeChanged(next);
            };
            addRow("Input Mode", () => game.Input.getInputMode().toUpperCase(), {
                onLeft: toggleMode,
                onRight: toggleMode,
                onConfirm: toggleMode,
            });
            this.keybindRow = items.length;
            addRow("Key Bindings", () => ">", { // AIGEN: opens the key bindings screen
                onConfirm: () => this.openKeybinds(),
            });

            this.addCursorRow(addRow); // AIGEN

            const stepSens = (delta) => {
                if (!this.cameraController?.config?.gameplay) return;
                const cur = this.cameraController.config.gameplay.sensitivity;
                this.cameraController.config.gameplay.sensitivity = Math.max(0.001, Math.min(0.012, Number((cur + delta).toFixed(3))));
            };
            addRow("Camera Sensitivity", () => `${Math.round((this.cameraController?.config?.gameplay?.sensitivity ?? camSens) * 1000)}`, {
                onLeft: () => stepSens(-0.001),
                onRight: () => stepSens(0.001),
            });
        } else if (category === "audio") {
            const stepVol = (key, delta) => {
                const next = Math.max(0, Math.min(1, Math.round((settings.audio[key] + delta) * 10) / 10));
                applySettings({ ...settings, audio: { ...settings.audio, [key]: next } });
            };
            addRow("Master Volume", () => `${Math.round(settings.audio.master * 100)}%`, {
                onLeft: () => stepVol("master", -0.1),
                onRight: () => stepVol("master", 0.1),
            });
            addRow("BGM Volume", () => `${Math.round(settings.audio.bgm * 100)}%`, {
                onLeft: () => stepVol("bgm", -0.1),
                onRight: () => stepVol("bgm", 0.1),
            });
            addRow("SFX Volume", () => `${Math.round(settings.audio.sfx * 100)}%`, {
                onLeft: () => stepVol("sfx", -0.1),
                onRight: () => stepVol("sfx", 0.1),
            });
            this.addDeviceRow(addRow, items.length); // AIGEN
        } else {
            // AIGEN: prompt: add Resolution (50%-100% in steps of 10) and Shadows (High/Medium/Low/Off) to Graphics settings; Detail Distance stays hidden until Phase 3
            const stepResolution = (delta) => {
                const cur = settings.graphics.resolution ?? 1.0;
                const next = Math.max(0.5, Math.min(1.0, Math.round((cur + delta) * 10) / 10));
                applySettings({ ...settings, graphics: { ...settings.graphics, resolution: next } });
            };
            addRow("Resolution", () => `${Math.round((settings.graphics.resolution ?? 1.0) * 100)}%`, {
                onLeft: () => stepResolution(-0.1),
                onRight: () => stepResolution(0.1),
            });

            let afterShadows = null; // AIGEN: the Volumetric Light row shows when it needs shadows
            const stepShadows = (delta) => {
                const cur = settings.graphics.shadows ?? "high";
                const idx = Math.max(0, SHADOW_LEVELS.indexOf(cur));
                const next = SHADOW_LEVELS[(idx + delta + SHADOW_LEVELS.length) % SHADOW_LEVELS.length];
                applySettings({ ...settings, graphics: { ...settings.graphics, shadows: next } });
                afterShadows?.(); // AIGEN
            };
            const shadowLabel = () => {
                const val = settings.graphics.shadows ?? "high";
                return val.charAt(0).toUpperCase() + val.slice(1);
            };
            addRow("Shadows", shadowLabel, {
                onLeft: () => stepShadows(-1),
                onRight: () => stepShadows(1),
                onConfirm: () => stepShadows(1),
            });

            // AIGEN: prompt: expose Detail Distance (High/Medium/Low) in Graphics settings now that Phase 3 LOD is wired
            const stepDetail = (delta) => {
                const cur = settings.graphics.detail ?? "high";
                const idx = Math.max(0, DETAIL_LEVELS.indexOf(cur));
                const next = DETAIL_LEVELS[(idx + delta + DETAIL_LEVELS.length) % DETAIL_LEVELS.length];
                applySettings({ ...settings, graphics: { ...settings.graphics, detail: next } });
            };
            const detailLabel = () => {
                const val = settings.graphics.detail ?? "high";
                return val.charAt(0).toUpperCase() + val.slice(1);
            };
            addRow("Detail Distance", detailLabel, {
                onLeft: () => stepDetail(-1),
                onRight: () => stepDetail(1),
                onConfirm: () => stepDetail(1),
            });

            // AIGEN: prompt: volumetric light in the graphics settings
            const stepVolumetric = (delta) => {
                const idx = Math.max(0, VOLUMETRIC_LEVELS.indexOf(settings.graphics.volumetric ?? "high"));
                const next = VOLUMETRIC_LEVELS[(idx + delta + VOLUMETRIC_LEVELS.length) % VOLUMETRIC_LEVELS.length];
                applySettings({ ...settings, graphics: { ...settings.graphics, volumetric: next } });
            };
            const volumetricLabel = () => {
                if (settings.graphics.shadows === "off") return "Needs Shadows";
                const val = settings.graphics.volumetric ?? "high";
                return val.charAt(0).toUpperCase() + val.slice(1);
            };
            const refreshVolumetric = addRow("Volumetric Light", volumetricLabel, {
                onLeft: () => stepVolumetric(-1),
                onRight: () => stepVolumetric(1),
                onConfirm: () => stepVolumetric(1),
            });
            afterShadows = refreshVolumetric;

            // AIGEN: prompt: contact shadows with their own setting
            const stepContact = (delta) => {
                const idx = Math.max(0, CONTACT_SHADOW_LEVELS.indexOf(settings.graphics.contactShadows ?? "high"));
                const next = CONTACT_SHADOW_LEVELS[(idx + delta + CONTACT_SHADOW_LEVELS.length) % CONTACT_SHADOW_LEVELS.length];
                applySettings({ ...settings, graphics: { ...settings.graphics, contactShadows: next } });
            };
            const contactLabel = () => {
                const val = settings.graphics.contactShadows ?? "high";
                return val.charAt(0).toUpperCase() + val.slice(1);
            };
            addRow("Contact Shadows", contactLabel, {
                onLeft: () => stepContact(-1),
                onRight: () => stepContact(1),
                onConfirm: () => stepContact(1),
            });

            // AIGEN: prompt: an FPS limiter so the frame rate stays steady at a value like 60
            const stepFps = (delta) => {
                const idx = Math.max(0, FPS_LIMITS.indexOf(settings.graphics.fpsLimit ?? 60));
                const next = FPS_LIMITS[(idx + delta + FPS_LIMITS.length) % FPS_LIMITS.length];
                applySettings({ ...settings, graphics: { ...settings.graphics, fpsLimit: next } });
            };
            addRow("FPS Limit", () => (settings.graphics.fpsLimit ? `${settings.graphics.fpsLimit}` : "Unlimited"), {
                onLeft: () => stepFps(-1),
                onRight: () => stepFps(1),
                onConfirm: () => stepFps(1),
            });

            const toggleBloom = () => {
                applySettings({ ...settings, graphics: { ...settings.graphics, bloom: !settings.graphics.bloom } });
            };
            addRow("Bloom", () => (settings.graphics.bloom ? "ON" : "OFF"), {
                onLeft: toggleBloom,
                onRight: toggleBloom,
                onConfirm: toggleBloom,
            });

            const toggleVignette = () => {
                applySettings({ ...settings, graphics: { ...settings.graphics, vignette: !settings.graphics.vignette } });
            };
            addRow("Vignette", () => (settings.graphics.vignette ? "ON" : "OFF"), {
                onLeft: toggleVignette,
                onRight: toggleVignette,
                onConfirm: toggleVignette,
            });

            const toggleDebug = () => {
                game.Debug.toggle();
                applySettings({ ...settings, graphics: { ...settings.graphics, debug: game.Debug.enabled } });
            };
            addRow("Debug Overlay", () => (game?.Debug?.enabled ?? debugOn ? "ON" : "OFF"), {
                onLeft: toggleDebug,
                onRight: toggleDebug,
                onConfirm: toggleDebug,
            });

            const toggleWireframe = () => {
                game.Debug?.toggleWireframe?.();
                applySettings({
                    ...settings,
                    graphics: { ...settings.graphics, debugWireframe: Boolean(game?.Debug?.showWireframe) },
                });
            };
            addRow("Debug Wireframe", () => (game?.Debug?.showWireframe ?? settings.graphics.debugWireframe ? "ON" : "OFF"), {
                onLeft: toggleWireframe,
                onRight: toggleWireframe,
                onConfirm: toggleWireframe,
            });
        }

        // AIGEN: these are the same in every category
        const divider = document.createElement("div");
        divider.className = "ds-settings-divider";
        list.appendChild(divider);
        addRow("Save Settings", () => "", {
            onConfirm: () => {
                saveGameSettings();
                toast.textContent = "Settings Saved";
                this._toastTimer = 1.8;
            },
        });

        if (this.onTitle) {
            const row = items.length;
            addRow("Clear Data", () => "", {
                onConfirm: () => this.askClearData(row),
            });
        } else {
            addRow("Return to Title", () => "", {
                onConfirm: () => this.openQuitModal(),
            });
        }

        this.navigator.setItems(items, focusIndex);
    }

    /** AIGEN
     * prompt: a setting to relock the cursor
     * A click on the game locks it too, but the menu lies over the game. Browsers refuse for about a second after Escape.
     */
    addCursorRow(addRow) {
        const refresh = addRow("Relock Cursor", () => (game.Input.isPointerLocked() ? "LOCKED" : "FREE"), {
            onConfirm: () => {
                if (!game.Input.isPointerLocked()) game.Input.lockPointer();
            },
        });
        const refused = () => this.showToast("The browser refused. Wait a second and try again");
        this._stopWatching?.();
        document.addEventListener("pointerlockchange", refresh);
        document.addEventListener("pointerlockerror", refused);
        this._stopWatching = () => {
            document.removeEventListener("pointerlockchange", refresh);
            document.removeEventListener("pointerlockerror", refused);
        };
    }

    /** AIGEN
     * prompt: choose the audio device the game plays on
     * Left and right go through the connected devices. While the browser hides them, any press first explains why it will ask for the microphone.
     */
    addDeviceRow(addRow, row) {
        const DEFAULT = { id: "", name: "System Default" };
        const supported = canChooseOutput();
        let devices = null; // null: hidden by the browser, or not known yet
        const text = () => {
            const { outputDevice: id, outputDeviceName: name } = settings.audio;
            if (!id || !devices) return DEFAULT.name;
            return devices.find((device) => device.id === id)?.name ?? `Not connected: ${name || "device"}`; // first, because a long name is cut off
        };
        const step = (delta) => {
            if (!supported) return this.showToast("This browser can't change the audio device");
            if (!devices) return this.askForDevices(row);
            const choices = [DEFAULT, ...devices];
            const now = choices.findIndex(({ id }) => id === settings.audio.outputDevice); // -1: not connected
            const next = now === -1 ? DEFAULT : choices[(now + delta + choices.length) % choices.length];
            applySettings({ ...settings, audio: { ...settings.audio, outputDevice: next.id, outputDeviceName: next.id && next.name } });
        };
        const refresh = addRow("Output Device", text, { onLeft: () => step(-1), onRight: () => step(1) });
        if (!supported) return;

        const load = () => listOutputDevices().then((found) => { devices = found; refresh(); }).catch(() => {});
        load();
        this._stopWatching?.();
        navigator.mediaDevices.addEventListener("devicechange", load);
        this._stopWatching = () => navigator.mediaDevices.removeEventListener("devicechange", load);
    }

    // AIGEN
    askForDevices(row) {
        this.confirming = true;
        const back = (message) => {
            if (this._destroyed) return;
            this.confirming = false;
            this.render(row);
            if (message) this.showToast(message);
        };
        showConfirm(this.root, this.navigator, "Your browser only shows audio devices to pages that may use the microphone. It will ask for that now. The game never records or uses your microphone.", () => {
            this.navigator.setItems([]); // nothing to press while the browser asks
            unlockDevices().then((result) => back({
                ok: "",
                denied: "Microphone blocked. Allow it in the browser's site settings",
                failed: "The browser couldn't show the devices. It needs a connected microphone",
            }[result]));
        }, () => back());
    }

    // AIGEN
    showToast(message) {
        const toast = this.root.querySelector('[data-ref="toast"]');
        if (toast) toast.textContent = message;
        this._toastTimer = 4;
    }

    showCategory(idx) {
        this.categoryIdx = (idx + CATEGORIES.length) % CATEGORIES.length;
        this.render();
        this.navigator.playFeedback(undefined, "uiTick"); // the tabs skip the navigator
    }

    /** AIGEN
     * prompt: add Clear Data on the title screen, which empties the local storage
     */
    askClearData(row) {
        this.confirming = true;
        const done = (text) => {
            this.confirming = false;
            this.render(row);
            if (!text) return;
            this.root.querySelector('[data-ref="toast"]').textContent = text;
            this._toastTimer = 1.8;
        };
        showConfirm(this.root, this.navigator, "Clear all saved data? Your saved game is deleted, and settings and key bindings return to default.", () => {
            clearSavedData();
            done("Data Cleared");
        }, () => done());
    }

    openQuitModal() {
        if (this.modalEl) return;
        const backdrop = document.createElement("div");
        backdrop.className = "ds-modal-backdrop";
        backdrop.innerHTML = `
            <div class="ds-panel ds-modal">
                <div style="font-size:16px;letter-spacing:0.08em;text-transform:uppercase;">Return to Title Screen?</div>
                <div class="ds-stat-label" style="margin-top:10px;">Your progress is saved. You will continue at your last Memory Echo.</div>
                <div class="ds-modal-actions">
                    <button class="ds-btn ui" data-ref="yes">Yes</button>
                    <button class="ds-btn ui" data-ref="no">No</button>
                </div>
            </div>
        `;
        this.root.appendChild(backdrop);
        this.modalEl = backdrop;

        const yesBtn = backdrop.querySelector('[data-ref="yes"]');
        const noBtn = backdrop.querySelector('[data-ref="no"]');

        this.modalNav = new MenuNavigator({ cols: 2, onBack: () => this.closeQuitModal() });
        this.modalNav.setItems([
            { el: yesBtn, onConfirm: () => { returnToTitle(); } }, // AIGEN: braces, because a promise is not a sound
            { el: noBtn, onConfirm: () => { this.closeQuitModal(); return "uiBack"; } }, // AIGEN
        ], 1);
    }

    closeQuitModal() {
        if (this.modalNav) {
            this.modalNav.destroy();
            this.modalNav = null;
        }
        if (this.modalEl) {
            this.modalEl.remove();
            this.modalEl = null;
        }
    }

    /** AIGEN
     * prompt: open the Key Bindings screen inside this panel and come back to the Key Bindings row
     */
    openKeybinds() {
        this.keybindPanel = new KeybindPanel(() => this.closeKeybinds());
        this.root.innerHTML = "";
        this.root.appendChild(this.keybindPanel.root);
        this.keybindPanel.render();
    }

    closeKeybinds() {
        this.keybindPanel?.destroy();
        this.keybindPanel = null;
        this.render(this.keybindRow); // AIGEN: focused without a tick, because going back already makes a sound
    }

    update(dt) {
        if (this.keybindPanel) { // AIGEN: the Key Bindings screen takes the input while it is open
            this.keybindPanel.update(dt);
            return;
        }
        if (this._toastTimer > 0) {
            this._toastTimer -= dt;
            if (this._toastTimer <= 0) {
                const toast = this.root.querySelector('[data-ref="toast"]');
                if (toast) toast.textContent = "";
            }
        }
        if (this.modalNav) {
            this.modalNav.update();
        } else {
            // AIGEN: no category change under the Clear Data question
            const step = this.confirming ? 0 : this.tabs?.step();
            if (step) this.showCategory(this.categoryIdx + step);
            else this.navigator.update();
        }
    }

    destroy() {
        this._destroyed = true; // AIGEN
        this._stopWatching?.(); // AIGEN
        this.keybindPanel?.destroy();
        this.closeQuitModal();
        this.navigator.destroy();
    }
}
