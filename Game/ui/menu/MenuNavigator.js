/** AIGEN
 * prompt: create MenuNavigator for cursorless controller (D-Pad/A/B) and mouse/keyboard UI navigation
 */
import { game, INPUT_CONTEXTS } from "../../scripts/Game.js";

export default class MenuNavigator {
    constructor({ cols = 1, wrap = true, onBack = null } = {}) {
        this.cols = cols;
        this.wrap = wrap;
        this.onBack = onBack;
        this.items = [];
        this.focusIndex = 0;
        this._listeners = [];
    }

    setItems(items = [], initialIndex = 0) {
        this.clearListeners();
        this.items = items;
        this.focusIndex = Math.max(0, Math.min(initialIndex, Math.max(0, items.length - 1)));

        items.forEach((item, idx) => {
            if (!item?.el) return;
            item.el.classList.add("ui");
            const onEnter = () => this.setFocus(idx);
            const onClick = (e) => {
                e.stopPropagation();
                this.setFocus(idx);
                this.confirm();
            };
            item.el.addEventListener("mouseenter", onEnter);
            item.el.addEventListener("click", onClick);
            this._listeners.push({ el: item.el, onEnter, onClick });
        });

        this.applyFocusVisuals();
    }

    clearListeners() {
        for (const { el, onEnter, onClick } of this._listeners) {
            el.removeEventListener("mouseenter", onEnter);
            el.removeEventListener("click", onClick);
            el.classList.remove("ds-focus");
        }
        this._listeners = [];
    }

    setFocus(index) {
        if (this.items.length === 0) return;
        this.focusIndex = Math.max(0, Math.min(index, this.items.length - 1));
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
        if (item && !item.disabled && item.onConfirm) {
            item.onConfirm(item, this.focusIndex);
        }
    }

    update() {
        if (!game?.Input) return;
        const input = game.Input;
        const ctx = INPUT_CONTEXTS.MENU;

        if (input.isActionPressed("uiBack", ctx) && this.onBack) {
            this.onBack();
            return;
        }
        if (this.items.length === 0) return;

        if (input.isActionPressed("uiUp", ctx)) {
            this.move(-this.cols);
        } else if (input.isActionPressed("uiDown", ctx)) {
            this.move(this.cols);
        } else if (input.isActionPressed("uiLeft", ctx)) {
            const item = this.items[this.focusIndex];
            if (item?.onLeft) item.onLeft(item);
            else if (this.cols > 1) this.move(-1);
        } else if (input.isActionPressed("uiRight", ctx)) {
            const item = this.items[this.focusIndex];
            if (item?.onRight) item.onRight(item);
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
