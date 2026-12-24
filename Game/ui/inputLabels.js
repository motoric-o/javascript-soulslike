/** AIGEN
 * prompt 1: move the key, mouse and controller names here from KeybindPanel.js, so every prompt can use them
 * prompt 2: on-screen prompts follow the key bindings instead of a fixed [E] or [A]
 */
import { game, keybinds } from "../scripts/Game.js";

export const MOUSE_NAMES = ["Left Click", "Middle Click", "Right Click", "Mouse 4", "Mouse 5"];
const KEY_NAMES = { " ": "Space", arrowup: "↑", arrowdown: "↓", arrowleft: "←", arrowright: "→", escape: "Esc", control: "Ctrl", alt: "Alt", shift: "Shift", enter: "Enter", tab: "Tab", backspace: "Backspace", capslock: "Caps Lock" };
export const PAD_NAMES = { DPadUp: "D-Pad ↑", DPadDown: "D-Pad ↓", DPadLeft: "D-Pad ←", DPadRight: "D-Pad →", LS: "L3", RS: "R3" };

export function keyLabel(key) {
    if (KEY_NAMES[key]) return KEY_NAMES[key];
    return key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1);
}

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

/** The first binding of an action for the current input mode, such as E, Left Click or A. */
export function actionKey(action) {
    const binding = keybinds[action]; // read every time, because it is replaced after each change
    if (game.Input.getInputMode() === "controller") return padLabel({ buttons: binding?.buttons?.slice(0, 1) });
    return binding?.keys?.length
        ? keyLabel(binding.keys[0])
        : kbmLabel({ mouseButtons: binding?.mouseButtons?.slice(0, 1) });
}

/** The same in brackets, for a prompt: [E], [Left Click] or [A]. */
export function actionPrompt(action) {
    return `[${actionKey(action)}]`;
}

/** The start of a menu's legend. The arrows, the D-pad and the mouse are fixed; Confirm follows its binding. */
export function menuLegend(move, confirm) {
    return game.Input.getInputMode() === "controller"
        ? `[D-Pad] ${move}   [${actionKey("uiConfirm")}] ${confirm}`
        : `[Arrows / Mouse] ${move}   [${actionKey("uiConfirm")} / Click] ${confirm}`;
}
