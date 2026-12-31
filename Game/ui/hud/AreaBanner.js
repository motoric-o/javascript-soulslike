/** AIGEN
 * prompt 1: show the area's name when the player walks into a new area, like the area banners of Dark Souls
 * prompt 2: no black background, and the name in the vertical center of the screen
 * - Large serif name in the middle of the screen over a thin line; only its text shadow keeps it readable on bright ground
 * - Fades in, holds, fades out; shown once the player has stayed in the new area for a moment
 * - Also shown for the starting area; an area is not shown again within COOLDOWN seconds
 * - Areas and their boxes live in Game/data/areas.js
 */
import { AREAS } from "../../data/areas.js";
import { playSfx } from "../../audio/SoundFX.js"; // AIGEN

const STYLE_ID = "mk-area-banner-style";
const SETTLE = 0.6;
const FADE_IN = 1.4;
const HOLD = 2.8;
const FADE_OUT = 1.8;
const COOLDOWN = 90;
const DISMISS = 0.4; // AIGEN: seconds a fully visible name takes to clear when a cutscene starts

const STYLE = `
.mk-area-banner { position: fixed; left: 0; right: 0; top: 50%; transform: translateY(-50%); z-index: 40; pointer-events: none;
    display: flex; flex-direction: column; align-items: center; opacity: 0; }
.mk-area-banner-name { font-family: "Times New Roman", Georgia, serif; font-size: 44px; letter-spacing: 0.16em;
    padding-left: 0.16em; color: #ece9e4; text-shadow: 0 0 18px rgba(0,0,0,0.95), 0 2px 6px rgba(0,0,0,0.9);
    transform: translateY(4px); }
.mk-area-banner-line { position: absolute; top: calc(100% + 14px); width: min(520px, 60vw); height: 1px;
    background: linear-gradient(to right, transparent, rgba(231,229,228,0.75) 30%, rgba(231,229,228,0.75) 70%, transparent); }
`;

function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = STYLE;
    document.head.appendChild(style);
}

export function findArea(pos, areas = AREAS) {
    if (!pos) return null;
    for (const area of areas) {
        if (pos.x >= area.min[0] && pos.x <= area.max[0]
            && pos.y >= area.min[1] && pos.y <= area.max[1]
            && pos.z >= area.min[2] && pos.z <= area.max[2]) return area;
    }
    return null;
}

export default class AreaBanner {
    constructor(areas = AREAS) {
        injectStyle();
        this.areas = areas;
        this.root = document.createElement("div");
        this.root.className = "mk-area-banner";
        this.root.innerHTML = `<div class="mk-area-banner-name"></div><div class="mk-area-banner-line"></div>`;
        this.nameEl = this.root.querySelector(".mk-area-banner-name");
        document.body.appendChild(this.root);

        this.current = null; // area the player is in (once settled)
        this.pending = null;
        this.settle = 0;
        this.lastShown = new Map(); // area id -> time shown
        this.time = 0;
        this.anim = -1; // seconds into the show, or -1 when hidden
    }

    /** Show a name right away (also usable for scripted moments). */
    show(name) {
        this.nameEl.textContent = name;
        playSfx("areaName"); // AIGEN
        this.anim = 0;
    }

    update(playerPos, dt = 0.016) {
        const step = Math.min(dt, 0.1);
        this.time += step;

        const area = findArea(playerPos, this.areas);
        if (area && area.id !== this.current?.id) { // AIMOD: compare by id so multi-box areas don't re-trigger
            if (area.id !== this.pending?.id) {
                this.pending = area;
                this.settle = 0;
            }
            this.settle += step;
            if (this.settle >= SETTLE) {
                this.current = area;
                this.pending = null;
                const last = this.lastShown.get(area.id);
                if (last === undefined || this.time - last >= COOLDOWN) {
                    this.lastShown.set(area.id, this.time);
                    this.show(area.name);
                }
            }
        } else if (area?.id === this.current?.id) {
            this.pending = null;
        }

        this._animate(step);
    }

    _animate(step) {
        if (this.anim < 0) return;
        this.anim += step;
        const t = this.anim;
        let opacity;
        if (t < FADE_IN) opacity = t / FADE_IN;
        else if (t < FADE_IN + HOLD) opacity = 1;
        else if (t < FADE_IN + HOLD + FADE_OUT) opacity = 1 - (t - FADE_IN - HOLD) / FADE_OUT;
        else {
            opacity = 0;
            this.anim = -1;
        }
        const eased = opacity * opacity * (3 - 2 * opacity);
        this.root.style.opacity = String(eased);
        this.nameEl.style.transform = `translateY(${(1 - eased) * 4}px)`;
    }

    /** AIGEN
     * prompt: area titles get stuck on screen when a cutscene starts while one is visible
     * - Call every tick while the normal update() is paused; fades out from the current opacity and doesn't come back
     */
    dismiss(dt = 0.016) {
        if (this.anim < 0) return;
        const opacity = Math.max(0, Number(this.root.style.opacity) - Math.min(dt, 0.1) / DISMISS);
        this.root.style.opacity = String(opacity);
        if (opacity === 0) this.anim = -1;
    }

    destroy() {
        this.root.remove();
    }
}
