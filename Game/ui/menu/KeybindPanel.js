/** AIGEN
 * Souls-like Key Bindings panel opened from Settings:
 * - Grouped list of gameplay actions with a Keyboard & Mouse column and a Controller column
 * - Confirm a row, then press a key, mouse button or gamepad button to bind it (Esc cancels)
 * - A key already used by another action is swapped onto that action, so no action is left unbound
 * - Changes apply at once and are saved; Reset to Default restores game_keybinds.json
 */
import defaultKeybinds from "../../config/game/game_keybinds.json";
import { bindKeybinds, game, keybinds, saveGameSettings } from "../../scripts/Game.js";
import MenuNavigator from "./MenuNavigator.js";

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
            { label: "Open Menu", actions: ["menu"] },
        ],
    },
];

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
.mk-kb-scroll { max-height: 52vh; overflow-y: auto; padding-right: 4px; display: flex; flex-direction: column; gap: 6px; }
.mk-kb-footer { display: flex; gap: 8px; margin-top: 12px; }
.mk-kb-footer .ds-settings-row { flex: 1; justify-content: center; }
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

function kbmLabel(binding) {
    const parts = [
        ...(binding?.keys ?? []).map(keyLabel),
        ...(binding?.mouseButtons ?? []).map((b) => MOUSE_NAMES[b] ?? `Mouse ${b + 1}`),
    ];
    return parts.length ? parts.join(" / ") : "—";
}

function padLabel(binding) {
    const parts = (binding?.buttons ?? []).map((b) => PAD_NAMES[b] ?? b);
    return parts.length ? parts.join(" / ") : "—";
}

function sameInput(a, b) {
    return a.kind === b.kind && a.value === b.value;
}

export default class KeybindPanel {
    constructor(onBack) {
        this.onBack = onBack;
        this.root = document.createElement("div");
        this.navigator = new MenuNavigator({ onBack: () => this.back() });
        this.capture = null;
        this.cooldown = 0;
        this.toastTimer = 0;
        this._onKeyDown = (e) => this.handleKey(e);
        this._onMouseDown = (e) => this.handleMouse(e);
        this._onContextMenu = (e) => { if (this.capture) e.preventDefault(); };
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

        const addFooter = (label, action) => {
            const el = document.createElement("div");
            el.className = "ds-settings-row ui";
            el.textContent = label;
            footer.appendChild(el);
            items.push({ el, onConfirm: action });
        };
        addFooter("Reset to Default", () => this.resetDefaults());
        addFooter("Back", () => this.back());

        this.items = items;
        this.navigator.setItems(items, Math.min(focusIndex, items.length - 1));
    }

    toast(text) {
        if (!this.toastEl) return;
        this.toastEl.textContent = text;
        this.toastTimer = 2.2;
    }

    startCapture(row, el) {
        if (this.capture || this.cooldown > 0) return;
        const col = this.mode();
        const cell = el.querySelector(`[data-col="${col}"]`);
        cell.textContent = col === "pad" ? "Press a button…" : "Press a key…";
        cell.classList.add("mk-kb-wait");
        this.capture = { row, col, focus: this.navigator.focusIndex, padSnapshot: this.readPadButtons() };
        this.toast(col === "pad" ? "Press a controller button · Esc to cancel" : "Press a key or mouse button · Esc to cancel");
    }

    endCapture() {
        const focus = this.capture?.focus ?? this.navigator.focusIndex;
        this.capture = null;
        this.cooldown = 0.25;
        this.render(focus);
    }

    handleKey(e) {
        if (!this.capture || this.capture.col !== "kbm") return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const key = e.key.toLowerCase();
        if (key === "escape") {
            this.endCapture();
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
        const next = structuredClone(keybinds);
        const oldInputs = this.inputsOf(next[row.actions[0]], col);

        let swapped = null;
        for (const other of ROWS) {
            if (other === row) continue;
            const otherInputs = this.inputsOf(next[other.actions[0]], col);
            if (!otherInputs.some((i) => sameInput(i, input))) continue;
            const replaced = otherInputs.filter((i) => !sameInput(i, input));
            const give = oldInputs.length ? oldInputs : [];
            for (const action of other.actions) next[action] = this.withInputs(next[action], col, [...give, ...replaced]);
            swapped = other.label;
        }

        for (const action of row.actions) next[action] = this.withInputs(next[action], col, [input]);

        bindKeybinds(next);
        saveGameSettings();
        this.endCapture();
        const name = input.kind === "pad" ? (PAD_NAMES[input.value] ?? input.value) : input.kind === "mouse" ? MOUSE_NAMES[input.value] ?? `Mouse ${input.value + 1}` : keyLabel(input.value);
        this.toast(swapped ? `${row.label} → ${name} (swapped with ${swapped})` : `${row.label} → ${name}`);
    }

    resetDefaults() {
        bindKeybinds(structuredClone(defaultKeybinds));
        saveGameSettings();
        this.render(this.navigator.focusIndex);
        this.toast("Key bindings reset to default");
    }

    back() {
        if (this.capture) return;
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
        this.navigator.update();
    }

    destroy() {
        window.removeEventListener("keydown", this._onKeyDown, true);
        window.removeEventListener("mousedown", this._onMouseDown, true);
        window.removeEventListener("contextmenu", this._onContextMenu, true);
        this.navigator.destroy();
    }
}