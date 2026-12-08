/** AIGEN
 * prompt: create MainMenu.js stub hook for future title screen UI
 */
import { INPUT_CONTEXTS, popInputContext, pushInputContext } from "../Game.js";

export async function startMainMenu(onPlay) {
    pushInputContext(INPUT_CONTEXTS.MENU);
    // TODO: mount MainMenu UI; call onPlay() when Play is clicked
    if (onPlay) {
        popInputContext();
        await onPlay();
    }
}

export function stopMainMenu() {
    popInputContext();
}
