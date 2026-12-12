/** AIGEN
 * prompt: create Loading.js asset preloader and UIElement loading overlay
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game } from "../Game.js";

let loadingEl = null;

export function showLoadingScreen(text = "Loading...") {
    if (!game?.UIManager) return;
    if (!loadingEl) {
        loadingEl = new UIElement("loading-screen", {
            tag: "div",
            interactive: false,
            style: {
                position: "fixed",
                inset: "0",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "rgba(10, 10, 18, 0.92)",
                color: "#e2e8f0",
                fontFamily: "Georgia, serif",
                fontSize: "20px",
                letterSpacing: "0.08em",
                zIndex: "999",
            },
        });
        game.UIManager.addElement(loadingEl);
    }
    loadingEl.setText(text);
    loadingEl.show();
}

export function hideLoadingScreen() {
    if (loadingEl) {
        loadingEl.hide();
    }
}

export async function loadAssets(urls = [], onProgress = null) {
    if (!game?.Assets || urls.length === 0) return;

    let loaded = 0;
    await Promise.all(
        urls.map(async (url) => {
            await game.Assets.load(url);
            loaded++;
            if (onProgress) onProgress(loaded, urls.length, url);
        })
    );
}
