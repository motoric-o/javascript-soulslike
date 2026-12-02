import { Vector2 } from "../Util/index.js";

export default class InputManager {
    constructor(targetElement) {
        this.element = targetElement;

        this.keysDowns = [];
        this.keysPressed = [];
        this.keysReleased = [];

        this.mouseButtonsDown = [];
        this.mouseButtonsPressed = [];
        this.mouseButtonReleased = [];

        this.mousePosition = Vector2(0, 0);
        this.mouseDelta = Vector2(0, 0);
        this.wheelDelta = 0;

        this.contexts = ["gameplay"];

        /** AIGEN
         * prompt: refactor virtual cursor namings to cursor (default cursor with horizontal wrapping and cursorLocked center-lock)
         */
        this.useCursor = true;
        this.wrapCursor = true;
        this.cursorLocked = false;
        this.cursor = Vector2(
            (this.element?.clientWidth || window.innerWidth) / 2,
            (this.element?.clientHeight || window.innerHeight) / 2
        );

        // USER
        this.attachListeners();
    }

    getActiveContext() {
        return this.contexts[this.contexts.length - 1];
    }

    setContext(context) {
        this.contexts = [context];
    }

    pushContext(context) {
        this.contexts.push(context);
    }

    popContext() {
        if (this.contexts.length > 1) {
            this.contexts.pop();
        }
    }

    isActiveContext(context) {
        if (context == "any" || context == this.getActiveContext()) {
            return true;
        }

        return false;
    }

    attachListeners() {
        window.addEventListener("keydown", (event) => {
            let key = event.key.toLowerCase();
            if (!this.keysDowns.includes(key)) {
                this.keysPressed.push(key);
                this.keysDowns.push(key);
            }
        });

        window.addEventListener("keyup", (event) => {
            let key = event.key.toLowerCase();
            let found = this.keysDowns.indexOf(key);
            if (found !== -1) {
                this.keysDowns.splice(found, 1);
                this.keysReleased.push(key);
            }
        });

        /** AIMOD
         * prompt: update cursor on mousemove when pointer locked (with cursorLocked center-lock, horizontal wrap & vertical clamp)
         */
        this.element.addEventListener("mousemove", (event) => {
            if (this.isPointerLocked()) {
                const w = this.element.clientWidth || window.innerWidth;
                const h = this.element.clientHeight || window.innerHeight;

                if (this.cursorLocked) {
                    this.cursor.set(w / 2, h / 2);
                } else {
                    let cx = this.cursor.x + event.movementX;
                    let cy = this.cursor.y + event.movementY;

                    if (this.wrapCursor && w > 0) {
                        cx = ((cx % w) + w) % w;
                    } else {
                        cx = Math.max(0, Math.min(w, cx));
                    }
                    cy = Math.max(0, Math.min(h, cy));

                    this.cursor.set(cx, cy);
                }
            } else {
                this.mousePosition.x = event.offsetX;
                this.mousePosition.y = event.offsetY;
                this.cursor.set(event.offsetX, event.offsetY);
            }

            this.mouseDelta.x += event.movementX;
            this.mouseDelta.y += event.movementY;
        })

        /** AIMOD
         * prompt: auto-engage browser pointer lock on canvas click when useCursor is enabled
         */
        this.element.addEventListener("mousedown", (event) => {
            if (this.useCursor && !this.isPointerLocked()) {
                this.lockPointer();
            }
            if (!this.mouseButtonsDown.includes(event.button)) {
                this.mouseButtonsPressed.push(event.button);
                this.mouseButtonsDown.push(event.button);
            }
        })

        window.addEventListener("mouseup", (event) => {
            let found = this.mouseButtonsDown.indexOf(event.button);
            if (found !== -1) {
                this.mouseButtonsDown.splice(found, 1);
                this.mouseButtonReleased.push(event.button);
            }
        })

        this.element.addEventListener("wheel", (event) => {
            this.wheelDelta += event.deltaY;
        })

        this.element.addEventListener("contextmenu", (e) => e.preventDefault());

        window.addEventListener("blur", () => {
            this.keysDowns = [];
            this.mouseButtonsDown = [];
        })
    }

    update() {
        this.mouseDelta.set(0, 0);
        this.keysPressed.length = 0;
        this.keysReleased.length = 0;
        this.mouseButtonsPressed.length = 0;
        this.mouseButtonReleased.length = 0;
        this.wheelDelta = 0;
    }

    isKeyDown(key, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.keysDowns.includes(key.toLowerCase());
    }

    isKeyPressed(key, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.keysPressed.includes(key.toLowerCase());
    }

    isKeyReleased(key, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.keysReleased.includes(key.toLowerCase());
    }

    isMouseDown(button, context = "gameplay") {if (!this.isActiveContext(context)) {
            return false;
        }
        return this.mouseButtonsDown.includes(button);
    }

    isMousePressed(button, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.mouseButtonsPressed.includes(button);
    }

    /** AIGEN
     * prompt: consume mouse press so UI clicks don't bleed through into gameplay
     */
    consumeMousePress(button) {
        const idx = this.mouseButtonsPressed.indexOf(button);
        if (idx !== -1) {
            this.mouseButtonsPressed.splice(idx, 1);
        }
    }

    // USER
    isMouseReleased(button, context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return false;
        }
        return this.mouseButtonReleased.includes(button);
    }

    /** AIMOD
     * prompt: return cursor when useCursor && isPointerLocked(), and refactor virtual cursor helpers to cursor naming
     */
    setUseCursor(enabled) {
        this.useCursor = Boolean(enabled);
        return this;
    }

    setWrapCursor(enabled) {
        this.wrapCursor = Boolean(enabled);
        return this;
    }

    setCursorLocked(enabled) {
        this.cursorLocked = Boolean(enabled);
        if (this.cursorLocked) {
            const w = this.element?.clientWidth || window.innerWidth;
            const h = this.element?.clientHeight || window.innerHeight;
            this.cursor.set(w / 2, h / 2);
        }
        return this;
    }

    setCursorPosition(x, y) {
        const w = this.element?.clientWidth || window.innerWidth;
        const h = this.element?.clientHeight || window.innerHeight;
        this.cursor.set(
            Math.max(0, Math.min(w, x)),
            Math.max(0, Math.min(h, y))
        );
        return this;
    }

    getMousePosition() {
        if (this.useCursor && this.isPointerLocked()) {
            return this.cursor;
        }
        return this.mousePosition;
    }

    getMouseDelta(context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return Vector2(0, 0);
        }
        return this.mouseDelta;
    }

    getWheelDelta(context = "gameplay") {
        if (!this.isActiveContext(context)) {
            return 0;
        }
        return this.wheelDelta;
    }

    /** AIMOD
     * prompt: suppress uncaught promise rejections on rapid pointer lock/unlock
     */
    lockPointer() {
        Promise.resolve(this.element.requestPointerLock?.()).catch(() => {});
    }

    // USER
    unlockPointer() {
        document.exitPointerLock();
    }

    isPointerLocked() {
        return document.pointerLockElement == this.element;
    }

    /** AIMOD
     * prompt: compute NDC from getMousePosition() so virtual cursor works with raycasts
     */
    getMouseNDC() {
        const pos = this.getMousePosition();
        return Vector2(((2 * pos.x) / this.element.clientWidth) - 1, -((2 * pos.y) / this.element.clientHeight) + 1);
    }
}