/** AIGEN
 * Souls-like Key Bindings panel opened from Settings:
 * - Grouped list of gameplay actions with a Keyboard & Mouse column and a Controller column
 * - Confirm a row, then press a key, mouse button or gamepad button to bind it (the Cancel key stops)
 * - A key already used by another action is swapped onto that action, so no action is left unbound
 * - Changes apply at once and are saved; the reset key (T / Y) restores game_keybinds.json
 * prompt 1: cancel with Q instead of Esc
 * prompt 2: reset with T / Y instead of the Reset and Back buttons, and list Confirm and Cancel too
 * prompt 3: ask before resetting to default
 */
import defaultKeybinds from "../../config/game/game_keybinds.json";
import { bindKeybinds, game, INPUT_CONTEXTS, keybinds, saveGameSettings } from "../../scripts/Game.js";
import MenuNavigator from "./MenuNavigator.js";
import { showConfirm } from "./ConfirmPrompt.js"; // AIGEN

const SECTIONS = [
    {
        title: "Movement",
        rows: [
            { label: "Move Forward", actions: ["moveForward"], stick: "L-Stick" },
            { label: "Move Backward", actions: ["moveBackward"], stick: "L-Stick" },
            { label: "Move Left", actions: ["moveLeft"], stick: "L-Stick" },
            { label: "Move Right", actions: ["moveRight"], stick: "L-Stick" },
            { label: "Walk", actions: ["walk"], stick: "L-Stick (tilt)" },
            { label: "Sprint / Roll", actions: ["sprint", "roll"] },
        ],
    },
    {
        title: "Combat",
        rows: [
            { label: "Light Attack", actions: ["lightAttack"] },
            { label: "Heavy Attack", actions: ["heavyAttack"] },
            { label: "Block", actions: ["block"] },
            { label: "Parry", actions: ["parry"] },
            { label: "Two-Hand Weapon", actions: ["toggleTwoHand"] },
            { label: "Lock On", actions: ["lockOn"] },
        ],
    },
    {
        title: "Actions",
        rows: [
            { label: "Use Item", actions: ["heal"] },
            { label: "Interact", actions: ["interact"] },
            { label: "Open Menu", actions: ["menu"], context: "any" },
        ],
    },
    // AIGEN: only used in menus, so they may share a key with a gameplay action
    {
        title: "Menus",
        rows: [
            { label: "Confirm", actions: ["uiConfirm"], context: "menu" },
            { label: "Cancel", actions: ["uiBack"], context: "menu" },
        ],
    },
];

// AIGEN: everything that listens while a menu is open; two of these on one key would both fire
const MENU_ACTIONS = ["uiUp", "uiDown", "uiLeft", "uiRight", "uiReset", "uiPrevTab", "uiNextTab", "uiConfirm", "uiBack", "menu"];

const ROWS = SECTIONS.flatMap((section) => section.rows);
const PAD_BUTTONS = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "LS", "RS", "DPadUp", "DPadDown", "DPadLeft", "DPadRight", "Home"];
const MOUSE_NAMES = ["Left Click", "Middle Click", "Right Click", "Mouse 4", "Mouse 5"];
const KEY_NAMES = { " ": "Space", arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→", escape: "Esc", control: "Ctrl", alt: "Alt", shift: "Shift", enter: "Enter", tab: "Tab", backspace: "Backspace", capslock: "Caps Lock" };
const PAD_NAMES = { DPadUp: "D-Pad ↑", DPadDown: "D-Pad ↓", DPadLeft: "D-Pad ←", DPadRight: "D-Pad →", LS: "L3", RS: "R3" };

const STYLE_ID = "mk-keybind-style";
const STYLE = `
.mk-kb-head { display: flex; justify-content: flex-end; gap: 0; padding: 0 14px 6px; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #a1a1aa; }
.mk-kb-head span, .mk-kb-cell { width: 150px; text-align: center; }
.mk-kb-section { margin: 12px 0 4px; font-size: 12px; letter-spacing: 0.2em; text-transform: uppercase; color: #a1a1aa; }
.mk-kb-section:first-of-type { margin-top: 2px; }
.mk-kb-cells { display: flex; }
.mk-kb-cell { padding: 3px 0; border: 1px solid transparent; color: #f4f4f5; font-size: 13px; }
.mk-kb-cell.mk-kb-active { border-color: #71717a; background: rgba(255,255,255,0.06); }
.mk-kb-cell.mk-kb-fixed { color: #71717a; }
.mk-kb-cell.mk-kb-wait { color: #fbbf24; animation: mkKbBlink 0.9s ease-in-out infinite; }
.mk-kb-scroll { max-height: 52vh; overflow-y: auto; scrollbar-width: thin; padding-right: 4px; display: flex; flex-direction: column; gap: 6px; }
.mk-kb-footer { margin-top: 12px; text-align: center; font-size: 12px; letter-spacing: 0.06em; color: #d4d4d8; }
@keyframes mkKbBlink { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
`;

function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    document.head.appendChild(style);
}

function keyLabel(key) {
    if (KEY_NAMES[key]) return KEY_NAMES[key];
    return key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1);
}

// AIGEN: both labels are also used by CategoryTabs.js
export function kbmLabel(binding) {
    const parts = [
        ...(binding?.keys ?? []).map(keyLabel),
        ...(binding?.mouseButtons ?? []).map((b) => MOUSE_NAMES[b] ?? `Mouse ${b + 1}`),
    ];
    return parts.length ? parts.join(" / ") : "—";
}

export function padLabel(binding) {
    const parts = (binding?.buttons ?? []).map((b) => PAD_NAMES[b] ?? b);
    return parts.length ? parts.join(" / ") : "—";
}

// AIGEN: rows clash when they listen at the same time. Confirm and Cancel never take the Open Menu key, see assign()
function clashes(row, other) {
    const mine = row.context ?? "gameplay";
    const theirs = other.context ?? "gameplay";
    return mine === theirs || mine === "any" || (theirs === "any" && mine === "gameplay");
}

function sameInput(a, b) {
    return a.kind === b.kind && a.value === b.value;
}

export default class KeybindPanel {
    constructor(onBack) {
        this.onBack = onBack;
        this.root = document.createElement("div");
        this.navigator = new MenuNavigator({ onBack: () => this.back() });
        this.root.style.position = "relative"; // AIGEN: the reset question covers this panel
        this.confirming = false;
        this.capture = null;
        this.cooldown = 0;
        this.toastTimer = 0;
        this._onKeyDown = (e) => this.handleKey(e);
        this._onMouseDown = (e) => this.handleMouse(e);
        this._onContextMenu = (e) => { if (this.capture) e.preventDefault(); };
        // AIGEN: a locked pointer sends the wheel to the canvas, so the list is scrolled from here
        this._onWheel = (e) => {
            const list = this.root.querySelector(".mk-kb-scroll");
            if (list && game.Input.isPointerLocked()) list.scrollTop += e.deltaY;
        };
        window.addEventListener("wheel", this._onWheel, { passive: true });
        window.addEventListener("keydown", this._onKeyDown, true);
        window.addEventListener("mousedown", this._onMouseDown, true);
        window.addEventListener("contextmenu", this._onContextMenu, true);
        injectStyle();
    }

    mode() {
        return game.Input.getInputMode() === "controller" ? "pad" : "kbm";
    }

    render(focusIndex = 0) {
        this.root.innerHTML = `
            <h2 class="ds-panel-title">Key Bindings</h2>
            <div class="mk-kb-head"><span>Keyboard &amp; Mouse</span><span>Controller</span></div>
            <div class="mk-kb-scroll" data-ref="list"></div>
            <div class="mk-kb-footer" data-ref="footer"></div>
            <div class="ds-toast" data-ref="toast"></div>
        `;
        const list = this.root.querySelector('[data-ref="list"]');
        const footer = this.root.querySelector('[data-ref="footer"]');
        this.toastEl = this.root.querySelector('[data-ref="toast"]');
        const items = [];
        const activeCol = this.mode();
        // AIGEN: a key instead of buttons resets the bindings
        const resetLabel = activeCol === "pad" ? padLabel(keybinds.uiReset) : kbmLabel(keybinds.uiReset);
        footer.textContent = `[${resetLabel}] Reset to Default`;

        for (const section of SECTIONS) {
            const title = document.createElement("div");
            title.className = "mk-kb-section";
            title.textContent = section.title;
            list.appendChild(title);

            for (const row of section.rows) {
                const binding = keybinds[row.actions[0]];
                const padFixed = Boolean(row.stick) && !(binding?.buttons?.length);
                const el = document.createElement("div");
                el.className = "ds-settings-row ui";
                el.innerHTML = `
                    <span>${row.label}</span>
                    <div class="mk-kb-cells">
                        <span class="mk-kb-cell ${activeCol === "kbm" ? "mk-kb-active" : ""}" data-col="kbm">${kbmLabel(binding)}</span>
                        <span class="mk-kb-cell ${activeCol === "pad" ? "mk-kb-active" : ""} ${padFixed ? "mk-kb-fixed" : ""}" data-col="pad">${padFixed ? row.stick : padLabel(binding)}</span>
                    </div>
                `;
                list.appendChild(el);
                items.push({
                    el,
                    disabled: activeCol === "pad" && padFixed,
                    onConfirm: () => this.startCapture(row, el),
                });
            }
        }

        this.items = items;
        this.navigator.setItems(items, Math.min(focusIndex, items.length - 1));
    }

    toast(text) {
        if (!this.toastEl) return;
        this.toastEl.textContent = text;
        this.toastTimer = 2.2;
    }

    startCapture(row, el) {
        if (this.capture || this.cooldown > 0) return null; // AIGEN: silent, a captured mouse button also clicks the row
        const col = this.mode();
        const cell = el.querySelector(`[data-col="${col}"]`);
        cell.textContent = col === "pad" ? "Press a button…" : "Press a key…";
        cell.classList.add("mk-kb-wait");
        this.capture = { row, col, focus: this.navigator.focusIndex, padSnapshot: this.readPadButtons() };
        // AIGEN: the Cancel key stops the capture; menu actions take no mouse button, because clicking already confirms
        const what = col === "pad" ? "a controller button" : row.context === "menu" ? "a key" : "a key or mouse button";
        this.toast(`Press ${what} · ${keyLabel(this.cancelKeys()[0])} to cancel`);
    }

    // AIGEN: keyboard keys that stop a capture, in both input modes
    cancelKeys() {
        const keys = keybinds.uiBack?.keys ?? [];
        return keys.length ? keys : defaultKeybinds.uiBack.keys;
    }

    endCapture() {
        const focus = this.capture?.focus ?? this.navigator.focusIndex;
        this.capture = null;
        this.cooldown = 0.25;
        this.render(focus);
    }

    handleKey(e) {
        if (!this.capture) return;
        const key = e.key.toLowerCase();
        if (this.capture.col !== "kbm" && !this.cancelKeys().includes(key)) return; // AIGEN: a controller capture can be cancelled too
        e.preventDefault();
        e.stopImmediatePropagation();
        if (key === "escape") return; // AIGEN: the browser uses it to free the mouse, so it can't be bound
        if (this.cancelKeys().includes(key)) {
            this.endCapture();
            this.navigator.playFeedback(undefined, "uiBack"); // AIGEN: capturing runs outside the navigator
            this.toast("Cancelled");
            return;
        }
        this.assign({ kind: "key", value: key });
    }

    handleMouse(e) {
        if (!this.capture || this.capture.col !== "kbm") return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.assign({ kind: "mouse", value: e.button });
    }

    readPadButtons() {
        const pad = navigator.getGamepads?.().find(Boolean);
        if (!pad) return [];
        return PAD_BUTTONS.map((_, i) => Boolean(pad.buttons[i]?.pressed));
    }

    pollPad() {
        if (!this.capture || this.capture.col !== "pad") return;
        const now = this.readPadButtons();
        const before = this.capture.padSnapshot;
        for (let i = 0; i < now.length; i++) {
            if (now[i] && !before[i]) {
                this.assign({ kind: "pad", value: PAD_BUTTONS[i] });
                return;
            }
        }
        this.capture.padSnapshot = now;
    }

    inputsOf(binding, col) {
        if (col === "pad") return (binding?.buttons ?? []).map((value) => ({ kind: "pad", value }));
        return [
            ...(binding?.keys ?? []).map((value) => ({ kind: "key", value })),
            ...(binding?.mouseButtons ?? []).map((value) => ({ kind: "mouse", value })),
        ];
    }

    withInputs(binding, col, inputs) {
        const next = { keys: [...(binding?.keys ?? [])], mouseButtons: [...(binding?.mouseButtons ?? [])], buttons: [...(binding?.buttons ?? [])] };
        if (col === "pad") {
            next.buttons = inputs.map((i) => i.value);
        } else {
            next.keys = inputs.filter((i) => i.kind === "key").map((i) => i.value);
            next.mouseButtons = inputs.filter((i) => i.kind === "mouse").map((i) => i.value);
        }
        return next;
    }

    assign(input) {
        const { row, col } = this.capture;
        const name = input.kind === "pad" ? (PAD_NAMES[input.value] ?? input.value) : input.kind === "mouse" ? MOUSE_NAMES[input.value] ?? `Mouse ${input.value + 1}` : keyLabel(input.value);
        // AIGEN
        if (input.kind === "mouse" && row.context === "menu") {
            this.refuse(`${row.label} needs a key`);
            return;
        }
        const next = structuredClone(keybinds);
        const oldInputs = this.inputsOf(next[row.actions[0]], col);

        let swapped = null;
        for (const other of ROWS) {
            if (other === row || !clashes(row, other)) continue; // AIMOD: only rows that listen at the same time
            const otherInputs = this.inputsOf(next[other.actions[0]], col);
            if (!otherInputs.some((i) => sameInput(i, input))) continue;
            const replaced = otherInputs.filter((i) => !sameInput(i, input));
            const give = oldInputs.length ? oldInputs : [];
            for (const action of other.actions) next[action] = this.withInputs(next[action], col, [...give, ...replaced]);
            swapped = other.label;
        }

        for (const action of row.actions) next[action] = this.withInputs(next[action], col, [input]);

        // AIGEN: e.g. Confirm on an arrow key, or Open Menu getting the reset key through a swap
        if (this.menuClash(next, col) && !this.menuClash(keybinds, col)) {
            this.refuse(`${name} is already used in menus`);
            return;
        }

        bindKeybinds(next);
        saveGameSettings();
        this.endCapture();
        this.navigator.playFeedback(undefined, "uiConfirm"); // AIGEN: capturing runs outside the navigator
        this.toast(swapped ? `${row.label} → ${name} (swapped with ${swapped})` : `${row.label} → ${name}`);
    }

    /** AIGEN
     * prompt: list Confirm and Cancel too, without letting two menu actions end up on the same input
     */
    menuClash(binds, col) {
        const used = MENU_ACTIONS.flatMap((action) => this.inputsOf(binds[action], col)).map((i) => `${i.kind}:${i.value}`);
        return new Set(used).size !== used.length;
    }

    refuse(text) {
        this.endCapture();
        this.navigator.playFeedback(false);
        this.toast(text);
    }

    // AIGEN
    askReset() {
        const focus = this.navigator.focusIndex;
        this.confirming = true;
        showConfirm(this.root, this.navigator, "Reset all key bindings to default?", () => {
            this.confirming = false;
            this.resetDefaults(focus);
        }, () => {
            this.confirming = false;
            this.render(focus);
        });
    }

    resetDefaults(focus = 0) {
        bindKeybinds(structuredClone(defaultKeybinds));
        saveGameSettings();
        this.render(focus);
        this.toast("Key bindings reset to default");
    }

    back() {
        if (this.capture) return null; // AIGEN: nothing happens, so no sound
        this.onBack?.();
    }

    update(dt) {
        if (this.toastTimer > 0) {
            this.toastTimer -= dt;
            if (this.toastTimer <= 0 && this.toastEl) this.toastEl.textContent = "";
        }
        if (this.capture) {
            this.pollPad();
            return;
        }
        if (this.cooldown > 0) {
            this.cooldown -= dt;
            return;
        }
        // AIGEN: reset with a key
        if (!this.confirming && game.Input.isActionPressed("uiReset", INPUT_CONTEXTS.MENU)) {
            this.askReset();
            this.navigator.playFeedback(undefined, "uiConfirm");
            return;
        }
        this.navigator.update();
    }

    destroy() {
        window.removeEventListener("wheel", this._onWheel);
        window.removeEventListener("keydown", this._onKeyDown, true);
        window.removeEventListener("mousedown", this._onMouseDown, true);
        window.removeEventListener("contextmenu", this._onContextMenu, true);
        this.navigator.destroy();
    }
}