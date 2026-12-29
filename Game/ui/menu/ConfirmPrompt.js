/** AIGEN
 * prompt 1: add a confirmation prompt for both weapon upgrades and leveling up
 * prompt 2: Yes sounds like what its callback returns, No and back make the back sound
 * prompt 3: the buttons are Yes and No
 * prompt 4: up and down move between them, also when the menu behind has its buttons side by side
 */

/**
 * Cover a menu panel with a Yes / No question and hand the navigator to it.
 * onYes may return a sound, as MenuNavigator describes.
 * Returns a function that removes the prompt (call it if the menu closes while the prompt is up).
 */
export function showConfirm(panel, navigator, message, onYes, onNo) {
    const overlay = document.createElement("div");
    overlay.className = "ds-confirm";
    overlay.innerHTML = `<div class="ds-confirm-text"></div>`;
    overlay.querySelector(".ds-confirm-text").textContent = message;

    const { onBack: previousBack, cols: previousCols } = navigator;
    const dismiss = () => {
        navigator.onBack = previousBack;
        navigator.cols = previousCols;
        overlay.remove();
    };
    const answer = (callback) => () => {
        dismiss();
        return callback();
    };
    const refuse = () => {
        onNo();
        return "uiBack";
    };

    const items = [["Yes", onYes], ["No", refuse]].map(([label, callback]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "ds-rest-option";
        button.textContent = label;
        overlay.appendChild(button);
        return { el: button, onConfirm: answer(callback) };
    });

    panel.appendChild(overlay);
    navigator.onBack = answer(refuse);
    navigator.cols = 1; // the buttons are stacked
    navigator.setItems(items, 1); // No first, so a double press can't spend anything
    return dismiss;
}
