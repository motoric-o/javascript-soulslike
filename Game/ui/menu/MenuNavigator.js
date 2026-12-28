/** AIGEN
 * prompt 1: create MenuNavigator for cursorless controller (D-Pad/A/B) and mouse/keyboard UI navigation
 * prompt 2: play the move, confirm, back and refused sounds here, so every menu sounds the same
 * prompt 3: a pointer that rests where a list or question opens must not take the focus, e.g. from Cancel to Yes
 * prompt 4: a menu can also listen while the player keeps his controls (options.context), like the tabs of the system menu
 *
 * A handler (onConfirm, onLeft, onRight, onBack) may return what to play after it ran:
 * nothing = the action's normal sound, false = refused (uiError), a SOUND_BANK name = that sound,
 * null = silent, because the handler already played its own.
 */
import { game, INPUT_CONTEXTS } from "../../scripts/Game.js";
import { playSfx } from "../../audio/SoundFX.js";

// AIGEN: where the pointer last was. A mouseenter at the same place comes from the list changing under it, not from
// the player. Shared by all navigators, because a new panel has a new one. Whole pixels, because mouse events round down
// while the game's cursor doesn't.
const pointer = { x: null, y: null };

window.addEventListener("mousemove", (e) => {
    if (game?.Input?.isPointerLocked()) return;
    pointer.x = Math.floor(e.clientX);
    pointer.y = Math.floor(e.clientY);
});

// The menu's own cursor, used while the browser's one is locked. Read in controller mode too, where it is hidden, so
// that switching to keyboard and mouse doesn't look like a move.
function readLockedPointer() {
    if (!game?.Input?.isPointerLocked()) return;
    const { left, top } = game.Input.element.getBoundingClientRect();
    pointer.x = Math.floor(left + game.Input.cursor.x);
    pointer.y = Math.floor(top + game.Input.cursor.y);
}

export default class MenuNavigator {
    constructor({ cols = 1, wrap = true, onBack = null, context = INPUT_CONTEXTS.MENU } = {}) { // AIMOD: + context
        this.context = context;
        this.cols = cols;
        this.wrap = wrap;
        this.onBack = onBack;
        this.items = [];
        this.focusIndex = 0;
        this._listeners = [];
        this._resting = null; // AIGEN: the item under a pointer that hasn't moved yet
    }

    setItems(items = [], initialIndex = 0) {
        this.clearListeners();
        this._resting = null;
        readLockedPointer();
        this.items = items;
        this.focusIndex = Math.max(0, Math.min(initialIndex, Math.max(0, items.length - 1)));

        items.forEach((item, idx) => {
            if (!item?.el) return;
            item.el.classList.add("ui");
            // AIGEN: a resting pointer waits in _resting; update() gives it the focus once it moves
            const onEnter = (e) => {
                if (Math.floor(e.clientX) === pointer.x && Math.floor(e.clientY) === pointer.y) {
                    this._resting = { idx, x: pointer.x, y: pointer.y };
                    return;
                }
                this._resting = null;
                this.setFocus(idx);
            };
            const onLeave = () => { this._resting = null; };
            const onClick = (e) => {
                e.stopPropagation();
                this.setFocus(idx, { silent: true }); // AIGEN: a click makes the confirm sound only
                this.confirm();
            };
            item.el.addEventListener("mouseenter", onEnter);
            item.el.addEventListener("mouseleave", onLeave);
            item.el.addEventListener("click", onClick);
            this._listeners.push({ el: item.el, onEnter, onLeave, onClick });
        });

        this.applyFocusVisuals();
    }

    clearListeners() {
        for (const { el, onEnter, onLeave, onClick } of this._listeners) {
            el.removeEventListener("mouseenter", onEnter);
            el.removeEventListener("mouseleave", onLeave);
            el.removeEventListener("click", onClick);
            el.classList.remove("ds-focus");
        }
        this._listeners = [];
    }

    /** AIGEN
     * prompt: play the sound a menu handler asks for, or the normal sound of its action
     */
    playFeedback(result, fallback) {
        if (result === null) return;
        playSfx(result === false ? "uiError" : result ?? fallback);
    }

    // AIGEN: ticks only when the focus really moves
    setFocus(index, { silent = false } = {}) {
        if (this.items.length === 0) return;
        const previous = this.focusIndex;
        this.focusIndex = Math.max(0, Math.min(index, this.items.length - 1));
        if (!silent && this.focusIndex !== previous) this.playFeedback(undefined, "uiTick");
        this.applyFocusVisuals();
        const item = this.items[this.focusIndex];
        if (item?.onFocus) item.onFocus(item, this.focusIndex);
    }

    applyFocusVisuals() {
        this.items.forEach((item, idx) => {
            if (!item?.el) return;
            const focused = idx === this.focusIndex;
            item.el.classList.toggle("ds-focus", focused);
            if (focused) {
                item.el.scrollIntoView?.({ block: "nearest" });
            }
        });
    }

    move(delta) {
        const len = this.items.length;
        if (len === 0) return;
        let next = this.focusIndex + delta;
        if (this.wrap) {
            next = ((next % len) + len) % len;
        } else {
            next = Math.max(0, Math.min(len - 1, next));
        }
        this.setFocus(next);
    }

    confirm() {
        const item = this.items[this.focusIndex];
        if (!item?.onConfirm) return;
        // AIGEN: a disabled item sounds refused
        this.playFeedback(item.disabled ? false : item.onConfirm(item, this.focusIndex), "uiConfirm");
    }

    update() {
        if (!game?.Input) return;
        const input = game.Input;
        const ctx = this.context; // AIMOD

        // AIGEN
        readLockedPointer();
        const resting = this._resting;
        if (resting && (resting.x !== pointer.x || resting.y !== pointer.y)) {
            this._resting = null;
            this.setFocus(resting.idx);
        }

        if (input.isActionPressed("uiBack", ctx) && this.onBack) {
            this.playFeedback(this.onBack(), "uiBack"); // AIGEN
            return;
        }
        if (this.items.length === 0) return;

        if (input.isActionPressed("uiUp", ctx)) {
            this.move(-this.cols);
        } else if (input.isActionPressed("uiDown", ctx)) {
            this.move(this.cols);
        } else if (input.isActionPressed("uiLeft", ctx)) {
            const item = this.items[this.focusIndex];
            if (item?.onLeft) this.playFeedback(item.onLeft(item), "uiTick"); // AIGEN
            else if (this.cols > 1) this.move(-1);
        } else if (input.isActionPressed("uiRight", ctx)) {
            const item = this.items[this.focusIndex];
            if (item?.onRight) this.playFeedback(item.onRight(item), "uiTick"); // AIGEN
            else if (this.cols > 1) this.move(1);
        }

        if (input.isActionPressed("uiConfirm", ctx)) {
            this.confirm();
        }
    }

    destroy() {
        this.clearListeners();
        this.items = [];
    }
}
