/** AIGEN
 * prompt 1: create Loading.js asset preloader and UIElement loading overlay
 * prompt 2: make the loading screen look like a souls-like: black screen, the name and description of a random item,
 *           and a small turning sigil with "Loading" in the bottom right corner; it fades out when the scene is ready
 * prompt 3: fast travel and death go to black, then the loading screen, then fade in from black while the player gets up from resting
 * prompt 4: New Game gets a loading screen too: onReveal runs as the black starts to fade
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game } from "../Game.js";
import { getItemTemplate, listItemIds } from "../../items/ItemFactory.js";

const STYLE_ID = "mk-loading-style";
const FADE_OUT_MS = 450;
const MIN_SHOWN_MS = 2200; // before a reveal, so the text can be read even when there is nothing to load
const TEXT_OUT_MS = 500;
const REVEAL_MS = 1400;
const REVEAL_ACTION_OPACITY = 0.45; // onVisible runs once the black is this thin

const STYLE = `
.mk-loading { position: fixed; inset: 0; z-index: 999; background: #000; opacity: 1; transition: opacity ${FADE_OUT_MS}ms ease; }
.mk-loading.mk-loading-out { opacity: 0; }
.mk-loading.mk-loading-reveal { opacity: 0; transition: opacity ${REVEAL_MS}ms ease-in-out; }
.mk-loading-lore, .mk-loading-status { transition: opacity ${TEXT_OUT_MS}ms ease; }
.mk-loading-dark .mk-loading-lore, .mk-loading-dark .mk-loading-status { opacity: 0; animation: none; }
.mk-loading-lore { position: absolute; left: 12%; top: 50%; transform: translateY(-50%); width: min(560px, 70vw);
    font-family: "Times New Roman", Georgia, serif; animation: mkLoadIn 0.8s ease-out; }
.mk-loading-name { font-size: 30px; letter-spacing: 0.08em; color: #f4f4f5; }
.mk-loading-line { margin: 14px 0 18px; width: 100%; height: 1px; background: linear-gradient(to right, #78716c, transparent); }
.mk-loading-desc { font-size: 17px; line-height: 1.6; font-style: italic; color: #a8a29e; }
.mk-loading-status { position: absolute; right: 48px; bottom: 40px; display: flex; align-items: center; gap: 14px;
    font-family: "Times New Roman", Georgia, serif; font-size: 14px; letter-spacing: 0.32em; text-transform: uppercase; color: #a8a29e; animation: mkLoadIn 0.8s ease-out; }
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
let shownAt = 0;
let showCount = 0; // a reveal stops when the loading screen was shown again or hidden meanwhile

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

/** AIGEN
 * prompt: every loading sequence mutes any audio that is playing
 * A gain of its own behind the listener, so the player's volume and mute settings stay as they are, also when they change meanwhile.
 * Sounds keep running unheard; what still plays when the scene appears fades in with it.
 */
const MUTE_FADE = 0.03; // seconds; a hard cut would click, and returning to the title loads in under 0.1 s
let loadingGain = null;
let muteRamp = { from: 1, to: 1, start: 0, seconds: 1 }; // the last fade; gain.value can be outdated after a slow frame
function setLoadingMuted(muted, seconds) {
    const listener = game?.Audio?.listener;
    if (!listener) return;
    const { context } = listener;
    if (!loadingGain) {
        loadingGain = context.createGain();
        listener.setFilter(loadingGain);
    }
    const { gain } = loadingGain;
    const now = context.currentTime;
    const done = Math.min(1, (now - muteRamp.start) / muteRamp.seconds);
    muteRamp = { from: muteRamp.from + (muteRamp.to - muteRamp.from) * done, to: muted ? 0 : 1, start: now, seconds };
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(muteRamp.from, now);
    gain.linearRampToValueAtTime(muteRamp.to, now + seconds);
}

/** AIGEN
 * prompt: Continue keeps the scene muted until its loading screen fades, so only the start sound is heard
 * Runs once, as the current or next loading screen starts to go.
 */
let onLeave = null;
export function whenLoadingEnds(callback) {
    onLeave = callback;
}

function leave() {
    const callback = onLeave;
    onLeave = null;
    callback?.();
}

export function showLoadingScreen(text = "Loading", { mute = true } = {}) { // AIMOD: + mute
    if (!game?.UIManager) return;
    injectStyle();
    if (!loadingEl) {
        loadingEl = new UIElement("loading-screen", { tag: "div", interactive: false });
        loadingEl.addClass("mk-loading");
        game.UIManager.addElement(loadingEl);
    }
    clearTimeout(hideTimer);
    if (mute) setLoadingMuted(true, MUTE_FADE); // AIMOD
    showCount++;
    shownAt = performance.now();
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
    for (const name of ["mk-loading-out", "mk-loading-dark", "mk-loading-reveal"]) loadingEl.removeClass(name);
    loadingEl.show();
}

export function hideLoadingScreen() {
    leave(); // AIGEN
    if (!loadingEl) return;
    showCount++;
    loadingEl.addClass("mk-loading-out");
    setLoadingMuted(false, FADE_OUT_MS / 1000); // AIGEN
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => loadingEl?.hide(), FADE_OUT_MS);
}

/** AIGEN
 * prompt: after the loading screen, fade in from black while the player gets up from resting
 * The text goes first, then the black. onVisible runs once enough of the scene can be seen.
 */
export async function revealFromLoading(onVisible = null, onReveal = null) { // AIMOD: + onReveal
    if (!loadingEl) {
        leave(); // AIGEN
        onReveal?.();
        onVisible?.();
        return;
    }
    const mine = showCount;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    await wait(Math.max(0, MIN_SHOWN_MS - (performance.now() - shownAt)));
    if (mine !== showCount) return;
    loadingEl.addClass("mk-loading-dark");
    await wait(TEXT_OUT_MS);
    if (mine !== showCount) return;
    leave(); // AIGEN
    onReveal?.();
    loadingEl.addClass("mk-loading-reveal");
    setLoadingMuted(false, REVEAL_MS / 1000); // AIGEN
    clearTimeout(hideTimer);
    // follows the real fade instead of a timer, because the first frames of a scene can stutter
    const fadedTo = async (opacity) => {
        const giveUp = performance.now() + REVEAL_MS * 3; // never leave the player waiting
        while (mine === showCount && performance.now() < giveUp && Number(getComputedStyle(loadingEl.root).opacity) > opacity) await wait(30);
        return mine === showCount;
    };
    if (!(await fadedTo(REVEAL_ACTION_OPACITY))) return;
    onVisible?.();
    if (await fadedTo(0.01)) loadingEl.hide();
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
