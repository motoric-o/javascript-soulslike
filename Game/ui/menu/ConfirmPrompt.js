/** AIGEN
 * prompt: add a confirmation prompt for both weapon upgrades and leveling up
 */

/**
 * Cover a menu panel with a Yes / Cancel question and hand the navigator to it.
 * Returns a function that removes the prompt (call it if the menu closes while the prompt is up).
 */
export function showConfirm(panel, navigator, message, onYes, onNo) {
    const overlay = document.createElement("div");
    overlay.className = "ds-confirm";
    overlay.innerHTML = `<div class="ds-confirm-text"></div>`;
    overlay.querySelector(".ds-confirm-text").textContent = message;

    const previousBack = navigator.onBack;
    const dismiss = () => {
        navigator.onBack = previousBack;
        overlay.remove();
    };
    const answer = (callback) => () => {
        dismiss();
        callback();
    };

    const items = [["Yes", onYes], ["Cancel", onNo]].map(([label, callback]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "ds-rest-option";
        button.textContent = label;
        overlay.appendChild(button);
        return { el: button, onConfirm: answer(callback) };
    });

    panel.appendChild(overlay);
    navigator.onBack = answer(onNo);
    navigator.setItems(items, 1); // Cancel first, so a double press can't spend anything
    return dismiss;
}
