/** AIGEN
 * prompt: a souls-like Controls screen in the System Menu: every action with its keyboard & mouse and its controller
 *         binding, grouped, read from the current key bindings; the column of the input in use is highlighted
 */
import MenuNavigator from "./MenuNavigator.js";
import { game, keybinds } from "../../scripts/Game.js";
import { kbmLabel, padLabel } from "../inputLabels.js";

const STYLE_ID = "mk-controls-style";
const STYLE = `
.mk-controls-head, .mk-controls-row { display: grid; grid-template-columns: 1.3fr 1fr 1fr; gap: 12px; align-items: baseline; }
.mk-controls-head { padding: 0 6px 8px; border-bottom: 1px solid #3f3f46; font-size: 11px; letter-spacing: 0.24em;
    text-transform: uppercase; color: #71717a; }
.mk-controls-group { margin: 16px 0 6px; font-size: 12px; letter-spacing: 0.3em; text-transform: uppercase; color: #a8a29e; }
.mk-controls-row { padding: 5px 6px; border-bottom: 1px solid rgba(63,63,70,0.45); font-size: 14px; }
.mk-controls-row span:first-child { color: #d4d4d8; }
.mk-controls-key { color: #a1a1aa; }
.mk-controls-key.mk-active, .mk-controls-head .mk-active { color: #fafafa; }
.mk-controls-note { margin-top: 14px; font-size: 12px; color: #71717a; font-style: italic; }
`;

const GROUPS = [
    {
        title: "Movement",
        rows: [
            { label: "Move", kbm: ["moveForward", "moveLeft", "moveBackward", "moveRight"], pad: "Left Stick" },
            { label: "Camera", kbm: "Mouse", pad: "Right Stick" },
            { label: "Walk (hold)", action: "walk" },
            { label: "Sprint (hold) / Roll (tap)", action: "sprint" },
            { label: "Backstep", text: "Roll while standing still" },
        ],
    },
    {
        title: "Combat",
        rows: [
            { label: "Light Attack", action: "lightAttack" },
            { label: "Heavy Attack", action: "heavyAttack" },
            { label: "Block", action: "block" },
            { label: "Parry / Shield Bash / Aim Crossbow", action: "parry" },
            { label: "Lock On", action: "lockOn" },
            { label: "Two-Hand Weapon", action: "toggleTwoHand" },
            { label: "Switch Right Hand", action: "cycleRightHand" }, // AIGEN
            { label: "Switch Left Hand", action: "cycleLeftHand" }, // AIGEN
        ],
    },
    {
        title: "Actions",
        rows: [
            { label: "Drink Flask", action: "heal" },
            { label: "Interact / Rest / Pick Up", action: "interact" },
            { label: "Menu", action: "menu" },
        ],
    },
];

function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    document.head.appendChild(style);
}

function cells(row) {
    if (row.text) return [row.text, row.text];
    if (row.action) return [kbmLabel(keybinds[row.action]), padLabel(keybinds[row.action])];
    const kbm = Array.isArray(row.kbm) ? row.kbm.map((a) => kbmLabel(keybinds[a])).join(" ") : row.kbm;
    return [kbm, row.pad];
}

export default class ControlsPanel {
    constructor(onBack) {
        injectStyle();
        this.onBack = onBack;
        this.root = document.createElement("div");
        this.navigator = new MenuNavigator({ onBack });
        this.mode = null;
    }

    render() {
        this.mode = game.Input.getInputMode();
        const pad = this.mode === "controller";
        const cls = (on) => `mk-controls-key${on ? " mk-active" : ""}`;
        const groups = GROUPS.map((group) => `
            <div class="mk-controls-group">${group.title}</div>
            ${group.rows.map((row) => {
                const [kbm, gamepad] = cells(row);
                return `<div class="mk-controls-row"><span>${row.label}</span><span class="${cls(!pad)}">${kbm}</span><span class="${cls(pad)}">${gamepad}</span></div>`;
            }).join("")}`).join("");
        this.root.innerHTML = `
            <h2 class="ds-panel-title">Controls</h2>
            <div class="mk-controls-head"><span>Action</span><span class="${pad ? "" : "mk-active"}">Keyboard & Mouse</span><span class="${pad ? "mk-active" : ""}">Controller</span></div>
            ${groups}
            <div class="mk-controls-note">Change these under Settings → Key Bindings.</div>
        `;
        this.navigator.setItems([]);
    }

    update() {
        if (game.Input.getInputMode() !== this.mode) this.render(); // follow the input in use
        this.navigator.update();
    }

    destroy() {
        this.navigator.destroy();
    }
}
