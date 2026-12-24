/** AIGEN
 * prompt 1: create Loading.js asset preloader and UIElement loading overlay
 * prompt 2: make the loading screen look like a souls-like: black screen, the name and description of a random item,
 *           and a small turning sigil with "Loading" in the bottom right corner; it fades out when the scene is ready
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game } from "../Game.js";
import { getItemTemplate, listItemIds } from "../../items/ItemFactory.js";

const STYLE_ID = "mk-loading-style";
const FADE_OUT_MS = 450;

const STYLE = `
.mk-loading { position: fixed; inset: 0; z-index: 999; background: #000; opacity: 1; transition: opacity ${FADE_OUT_MS}ms ease; }
.mk-loading.mk-loading-out { opacity: 0; }
.mk-loading-lore { position: absolute; left: 12%; top: 50%; transform: translateY(-50%); width: min(560px, 70vw);
    font-family: "Times New Roman", Georgia, serif; animation: mkLoadIn 0.8s ease-out; }
.mk-loading-name { font-size: 30px; letter-spacing: 0.08em; color: #f4f4f5; }
.mk-loading-line { margin: 14px 0 18px; width: 100%; height: 1px; background: linear-gradient(to right, #78716c, transparent); }
.mk-loading-desc { font-size: 17px; line-height: 1.6; font-style: italic; color: #a8a29e; }
.mk-loading-status { position: absolute; right: 48px; bottom: 40px; display: flex; align-items: center; gap: 14px;
    font-family: "Times New Roman", Georgia, serif; font-size: 14px; letter-spacing: 0.32em; text-transform: uppercase; color: #a8a29e; }
.mk-loading-sigil { width: 26px; height: 26px; border: 1px solid #78716c; border-radius: 50%; position: relative;
    animation: mkLoadSpin 2.4s linear infinite; }
.mk-loading-sigil::before { content: ""; position: absolute; inset: 5px; border: 1px solid #d6d3d1; transform: rotate(45deg); }
.mk-loading-sigil::after { content: ""; position: absolute; left: 50%; top: -3px; width: 5px; height: 5px; margin-left: -2.5px;
    border-radius: 50%; background: #e7e5e4; box-shadow: 0 0 8px rgba(255,255,255,0.7); }
@keyframes mkLoadSpin { to { transform: rotate(360deg); } }
@keyframes mkLoadIn { from { opacity: 0; } to { opacity: 1; } }
`;

let loadingEl = null;
let hideTimer = null;
let lastItemId = null;

function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    document.head.appendChild(style);
}

function esc(text) {
    return String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

/** A random item that has a description, never the same one twice in a row. */
function pickLore() {
    const items = listItemIds()
        .map((id) => getItemTemplate(id))
        .filter((item) => item?.name && item?.description);
    if (items.length === 0) return null;
    let item = items[Math.floor(Math.random() * items.length)];
    if (item.id === lastItemId && items.length > 1) item = items[(items.indexOf(item) + 1) % items.length];
    lastItemId = item.id;
    return item;
}

export function showLoadingScreen(text = "Loading") {
    if (!game?.UIManager) return;
    injectStyle();
    if (!loadingEl) {
        loadingEl = new UIElement("loading-screen", { tag: "div", interactive: false });
        loadingEl.addClass("mk-loading");
        game.UIManager.addElement(loadingEl);
    }
    clearTimeout(hideTimer);
    const lore = pickLore();
    const status = String(text).replace(/\.+$/, "");
    loadingEl.setHTML(`
        ${lore ? `<div class="mk-loading-lore">
            <div class="mk-loading-name">${esc(lore.name)}</div>
            <div class="mk-loading-line"></div>
            <div class="mk-loading-desc">${esc(lore.description)}</div>
        </div>` : ""}
        <div class="mk-loading-status"><div class="mk-loading-sigil"></div><span>${esc(status)}</span></div>
    `);
    loadingEl.removeClass("mk-loading-out");
    loadingEl.show();
}

export function hideLoadingScreen() {
    if (!loadingEl) return;
    loadingEl.addClass("mk-loading-out");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => loadingEl?.hide(), FADE_OUT_MS);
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
