/** AIGEN
 * prompt: a souls-like credits roll opened from the title screen
 * - Black screen, centered serif text that rolls slowly upward, faded at the top and bottom edges
 * - Section headings in small spaced capitals between thin lines; names in white, works and licenses in gray
 * - Plays the end credits music, faded in and out on the BGM channel
 * - Hold Confirm (E / Enter / A) or scroll the mouse wheel to speed up; Back (Q / Esc / B) returns to the title
 * - Stops on the closing line and waits there
 */
import * as THREE from "three";
import { game, INPUT_CONTEXTS } from "../../scripts/Game.js";
import MenuNavigator from "./MenuNavigator.js";
import { CREDITS, CREDITS_CLOSING, CREDITS_TITLE, TEAM } from "../../data/credits.js";

const STYLE_ID = "mk-credits-style";
const MUSIC_URL = "/sounds/Music/End Credits/True/lasercheese_sorrowful_memory_01.ogg";
const SPEED = 38; // px per second
const FAST = 7; // speed multiplier while Confirm is held
const MUSIC_VOLUME = 0.6;
const START_DELAY = 1.2; // seconds before the roll starts moving

const STYLE = `
.mk-credits { position: absolute; inset: 0; background: #000; overflow: hidden; animation: mkFadeIn 0.9s ease-out;
    -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 14%, #000 86%, transparent 100%);
    mask-image: linear-gradient(to bottom, transparent 0%, #000 14%, #000 86%, transparent 100%); }
.mk-credits-track { position: absolute; left: 0; right: 0; top: 0; display: flex; flex-direction: column; align-items: center;
    text-align: center; font-family: "Times New Roman", Georgia, serif; color: #e7e5e4; will-change: transform; }
.mk-credits-title { margin: 0 0 18px; font-weight: normal; font-size: 46px; letter-spacing: 0.3em; color: #f4f4f5;
    text-shadow: 0 0 24px rgba(255,255,255,0.16); }
.mk-credits-sub { font-size: 13px; letter-spacing: 0.4em; text-transform: uppercase; color: #78716c; margin-bottom: 30vh; }
.mk-credits-section { width: min(640px, 86vw); margin-bottom: 120px; }
.mk-credits-heading { display: flex; align-items: center; gap: 18px; margin-bottom: 34px; font-size: 13px;
    letter-spacing: 0.42em; text-transform: uppercase; color: #a8a29e; }
.mk-credits-heading::before, .mk-credits-heading::after { content: ""; flex: 1; height: 1px;
    background: linear-gradient(to right, transparent, #57534e, transparent); }
.mk-credits-entry { margin-bottom: 26px; }
.mk-credits-name { font-size: 22px; letter-spacing: 0.08em; color: #fafaf9; }
.mk-credits-work { margin-top: 6px; font-size: 15px; font-style: italic; color: #a8a29e; line-height: 1.45; }
.mk-credits-note { margin-top: 4px; font-size: 11px; letter-spacing: 0.14em; color: #78716c; }
.mk-credits-plain { font-size: 19px; letter-spacing: 0.08em; color: #e7e5e4; margin-bottom: 14px; }
.mk-credits-closing { font-size: 30px; letter-spacing: 0.28em; color: #f4f4f5; font-style: italic; }
.mk-credits-end { height: 50vh; }
`;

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

function entryHTML(entry) {
    if (typeof entry === "string") return `<div class="mk-credits-plain">${esc(entry)}</div>`;
    return `<div class="mk-credits-entry">
        <div class="mk-credits-name">${esc(entry.by)}</div>
        ${entry.title ? `<div class="mk-credits-work">${esc(entry.title)}</div>` : ""}
        ${entry.note ? `<div class="mk-credits-note">${esc(entry.note)}</div>` : ""}
    </div>`;
}

function sectionHTML(section) {
    return `<div class="mk-credits-section">
        <div class="mk-credits-heading">${esc(section.heading)}</div>
        ${section.entries.map(entryHTML).join("")}
    </div>`;
}

export default class CreditsScreen {
    /**
     * @param {HTMLElement} container element the credits fill
     * @param {() => void} onBack called when the player leaves the credits
     */
    constructor(container, onBack) {
        injectStyle();
        this.onBack = onBack;
        this.legend = {
            kbm: "[Hold E / Wheel] Speed Up   [Q] Back",
            controller: "[Hold A] Speed Up   [B] Back",
        };

        this.root = document.createElement("div");
        this.root.className = "mk-credits";
        this.root.innerHTML = `<div class="mk-credits-track">
            <div style="height: 70vh"></div>
            <h1 class="mk-credits-title">${esc(CREDITS_TITLE)}</h1>
            <div class="mk-credits-sub">Credits</div>
            ${[...TEAM, ...CREDITS].map(sectionHTML).join("")}
            <div class="mk-credits-closing" data-ref="closing">${esc(CREDITS_CLOSING)}</div>
            <div class="mk-credits-end"></div>
        </div>`;
        container.appendChild(this.root);
        this.track = this.root.querySelector(".mk-credits-track");
        this.closingEl = this.root.querySelector('[data-ref="closing"]');

        this.offset = 0;
        this.wait = START_DELAY;
        this.done = false;
        this.wheel = 0;
        this._onWheel = (e) => {
            e.preventDefault();
            this.wheel += e.deltaY;
        };
        this.root.addEventListener("wheel", this._onWheel, { passive: false });

        this.nav = new MenuNavigator({ onBack: () => this.onBack?.() });
        this.nav.setItems([], 0);
        this._startMusic();
    }

    _startMusic() {
        const audio = game?.Audio;
        if (!audio?.listener) return;
        this.music = new THREE.Audio(audio.listener);
        this.music.setLoop(true);
        this.music.setVolume(0);
        this.musicLevel = 0;
        this.musicTarget = 1;
        audio.loadBuffer(MUSIC_URL)
            .then((buffer) => {
                if (!this.music) return;
                this.music.setBuffer(buffer);
                if (audio.listener.context.state === "running") this.music.play();
            })
            .catch((err) => console.warn("[Credits] Could not load music", err));
    }

    _updateMusic(dt) {
        const audio = game?.Audio;
        if (!this.music || !audio) return;
        if (!this.music.isPlaying && this.music.buffer && this.musicTarget > 0 && audio.listener.context.state === "running") this.music.play();
        this.musicLevel += THREE.MathUtils.clamp(this.musicTarget - this.musicLevel, -dt * 0.8, dt * 0.5);
        const channel = audio.getChannelVolume?.("bgm") ?? 1;
        this.music.setVolume(Math.max(0, this.musicLevel) * MUSIC_VOLUME * channel);
    }

    /** Offset at which the closing line sits in the middle of the screen. */
    _endOffset() {
        const viewH = this.root.clientHeight || window.innerHeight;
        return this.closingEl.offsetTop + this.closingEl.offsetHeight / 2 - viewH / 2;
    }

    update(dt) {
        this.nav.update();
        if (!this.root.isConnected) return;
        const step = Math.min(dt ?? 0.016, 0.1);
        this._updateMusic(step);

        const input = game.Input;
        const fast = input?.isActionDown?.("uiConfirm", INPUT_CONTEXTS.MENU);
        if (this.wait > 0) {
            this.wait -= step;
        } else if (!this.done) {
            this.offset += SPEED * step * (fast ? FAST : 1);
        }
        if (this.wheel) {
            this.offset = Math.max(0, this.offset + this.wheel * 0.6);
            this.wheel = 0;
        }
        const end = this._endOffset();
        if (this.offset >= end) {
            this.offset = end;
            this.done = true;
        } else {
            this.done = false;
        }
        this.track.style.transform = `translate3d(0, ${-this.offset}px, 0)`;
    }

    destroy() {
        this.nav.destroy?.();
        this.root.removeEventListener("wheel", this._onWheel);
        this.root.remove();
        if (this.music) {
            const music = this.music;
            this.music = null;
            try { if (music.isPlaying) music.stop(); } catch { }
            try { music.disconnect(); } catch { }
        }
    }
}
