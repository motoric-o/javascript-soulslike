/** AIGEN
 * prompt: create SettingsPanel with live audio/input/sensitivity/debug controls, Save Settings, and Quit Game confirmation modal
 */
import { applySettings, game, saveGameSettings, settings } from "../../scripts/Game.js";
import MenuNavigator from "./MenuNavigator.js";
import KeybindPanel from "./KeybindPanel.js";

export default class SettingsPanel {
    constructor(cameraController, onBack, onInputModeChanged = null) {
        this.cameraController = cameraController;
        this.onBack = onBack;
        this.onInputModeChanged = onInputModeChanged;
        this.root = document.createElement("div");
        this.navigator = new MenuNavigator({ onBack });
        this.modalNav = null;
        this.modalEl = null;
        this._toastTimer = 0;
    }

    render() {
        const camSens = this.cameraController?.config?.gameplay?.sensitivity ?? 0.004;
        const debugOn = Boolean(game?.Debug?.enabled);

        this.root.innerHTML = `
            <h2 class="ds-panel-title">Settings</h2>
            <div class="ds-settings-list" data-ref="list"></div>
            <div class="ds-toast" data-ref="toast"></div>
        `;

        const list = this.root.querySelector('[data-ref="list"]');
        const toast = this.root.querySelector('[data-ref="toast"]');
        const items = [];

        const addRow = (label, getValueText, { onLeft, onRight, onConfirm }) => {
            const row = document.createElement("div");
            row.className = "ds-settings-row ui";
            const hasArrows = Boolean(onLeft || onRight);
            row.innerHTML = `
                <span>${label}</span>
                <div class="ds-settings-ctrl">
                    ${hasArrows ? `<button class="ds-arrow-btn ui" data-dir="left">&lt;</button>` : ""}
                    <span data-ref="val">${getValueText()}</span>
                    ${hasArrows ? `<button class="ds-arrow-btn ui" data-dir="right">&gt;</button>` : ""}
                </div>
            `;
            const valEl = row.querySelector('[data-ref="val"]');
            const refresh = () => { valEl.textContent = getValueText(); };

            if (hasArrows) {
                row.querySelector('[data-dir="left"]')?.addEventListener("click", (e) => {
                    e.stopPropagation();
                    if (onLeft) { onLeft(); refresh(); }
                });
                row.querySelector('[data-dir="right"]')?.addEventListener("click", (e) => {
                    e.stopPropagation();
                    if (onRight) { onRight(); refresh(); }
                });
            }

            list.appendChild(row);
            items.push({
                el: row,
                onLeft: onLeft ? () => { onLeft(); refresh(); } : null,
                onRight: onRight ? () => { onRight(); refresh(); } : null,
                onConfirm: onConfirm ? () => { onConfirm(toast); refresh(); } : (onRight ? () => { onRight(); refresh(); } : null),
            });
        };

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

        const stepVol = (key, delta) => {
            const next = Math.max(0, Math.min(1, Math.round((settings.audio[key] + delta) * 10) / 10));
            applySettings({ ...settings, audio: { ...settings.audio, [key]: next } });
        };
        addRow("Key Bindings", () => ">", { // AIGEN: opens the key bindings screen
            onConfirm: () => this.openKeybinds(),
        });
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

        const stepSens = (delta) => {
            if (!this.cameraController?.config?.gameplay) return;
            const cur = this.cameraController.config.gameplay.sensitivity;
            this.cameraController.config.gameplay.sensitivity = Math.max(0.001, Math.min(0.012, Number((cur + delta).toFixed(3))));
        };
        addRow("Camera Sensitivity", () => `${Math.round((this.cameraController?.config?.gameplay?.sensitivity ?? camSens) * 1000)}`, {
            onLeft: () => stepSens(-0.001),
            onRight: () => stepSens(0.001),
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

        addRow("Save Settings", () => "", {
            onConfirm: () => {
                saveGameSettings();
                toast.textContent = "Settings Saved";
                this._toastTimer = 1.8;
            },
        });

        addRow("Quit Game", () => "", {
            onConfirm: () => this.openQuitModal(),
        });

        this.navigator.setItems(items);
    }

    openQuitModal() {
        if (this.modalEl) return;
        const backdrop = document.createElement("div");
        backdrop.className = "ds-modal-backdrop";
        backdrop.innerHTML = `
            <div class="ds-panel ds-modal">
                <div style="font-size:16px;letter-spacing:0.08em;text-transform:uppercase;">Return to Title Screen?</div>
                <div class="ds-modal-actions">
                    <button class="ds-btn ui" data-ref="confirm">Confirm</button>
                    <button class="ds-btn ui" data-ref="cancel">Cancel</button>
                </div>
            </div>
        `;
        this.root.appendChild(backdrop);
        this.modalEl = backdrop;

        const confirmBtn = backdrop.querySelector('[data-ref="confirm"]');
        const cancelBtn = backdrop.querySelector('[data-ref="cancel"]');

        this.modalNav = new MenuNavigator({ cols: 2, onBack: () => this.closeQuitModal() });
        this.modalNav.setItems([
            { el: confirmBtn, onConfirm: () => window.location.reload() },
            { el: cancelBtn, onConfirm: () => this.closeQuitModal() },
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
        this.render();
        this.navigator.setFocus(1);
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
            this.navigator.update();
        }
    }

    destroy() {
        this.keybindPanel?.destroy();
        this.closeQuitModal();
        this.navigator.destroy();
    }
}
