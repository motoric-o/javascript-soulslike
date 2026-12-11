import { Vector2 } from "../Util/index.js";

const GAMEPAD_BUTTON_MAP = [
    "A", "B", "X", "Y",
    "LB", "RB", "LT", "RT",
    "Back", "Start", "LS", "RS",
    "DPadUp", "DPadDown", "DPadLeft", "DPadRight",
    "Home"
];

export default class InputManager {
    /** AIMOD
     * prompt: add single-schema inputMode ('kbm' | 'controller'), Native Gamepad API support, and action bindings + events
     */
    constructor(targetElement, inputMode = "kbm") {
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
        this.useCursor = inputMode === "kbm";
        this.wrapCursor = true;
        this.cursorLocked = false;
        this.cursor = Vector2(
            (this.element?.clientWidth || window.innerWidth) / 2,
            (this.element?.clientHeight || window.innerHeight) / 2
        );

        /** AIGEN
         * prompt: add single-schema inputMode, Native Gamepad API state, and action bindings/events
         */
        this.inputMode = inputMode;
        this.gamepadIndex = null;
        this.gamepadDeadzone = 0.15;
        this.triggerThreshold = 0.5;
        this.buttonsDown = new Set();
        this.buttonsPressed = new Set();
        this.buttonsReleased = new Set();
        this.leftStick = Vector2(0, 0);
        this.rightStick = Vector2(0, 0);
        this.triggers = { LT: 0, RT: 0 };
        this.onGamepadConnected = [];
        this.onGamepadDisconnected = [];

        this.actions = new Map();
        this.actionPressedListeners = new Map();
        this.actionReleasedListeners = new Map();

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
            this.buttonsDown.clear();
            this.leftStick.set(0, 0);
            this.rightStick.set(0, 0);
            this.triggers.LT = 0;
            this.triggers.RT = 0;
        })

        /** AIGEN
         * prompt: listen for gamepadconnected / gamepaddisconnected
         */
        window.addEventListener("gamepadconnected", (event) => {
            if (this.gamepadIndex === null) {
                this.gamepadIndex = event.gamepad.index;
            }
            for (const fn of this.onGamepadConnected) {
                fn(event.gamepad);
            }
        });

        window.addEventListener("gamepaddisconnected", (event) => {
            if (this.gamepadIndex === event.gamepad.index) {
                this.gamepadIndex = null;
                this.buttonsDown.clear();
                this.buttonsPressed.clear();
                this.buttonsReleased.clear();
                this.leftStick.set(0, 0);
                this.rightStick.set(0, 0);
                this.triggers.LT = 0;
                this.triggers.RT = 0;
            }
            for (const fn of this.onGamepadDisconnected) {
                fn(event.gamepad);
            }
        });
    }

    /** AIMOD
     * prompt: clear transient gamepad pressed/released buffers on tick end; move mouseDelta/wheelDelta clearing to endFrame() for render-rate camera look
     */
    update() {
        this.keysPressed.length = 0;
        this.keysReleased.length = 0;
        this.mouseButtonsPressed.length = 0;
        this.mouseButtonReleased.length = 0;
        this.buttonsPressed.clear();
        this.buttonsReleased.clear();
    }

    /** AIGEN
     * prompt: clear render-rate mouseDelta and wheelDelta once per requestAnimationFrame
     */
    endFrame() {
        this.mouseDelta.set(0, 0);
        this.wheelDelta = 0;
    }

    isKeyDown(key, context = "gameplay") {
        if (this.inputMode !== "kbm" || !this.isActiveContext(context)) {
            return false;
        }
        return this.keysDowns.includes(key.toLowerCase());
    }

    isKeyPressed(key, context = "gameplay") {
        if (this.inputMode !== "kbm" || !this.isActiveContext(context)) {
            return false;
        }
        return this.keysPressed.includes(key.toLowerCase());
    }

    isKeyReleased(key, context = "gameplay") {
        if (this.inputMode !== "kbm" || !this.isActiveContext(context)) {
            return false;
        }
        return this.keysReleased.includes(key.toLowerCase());
    }

    isMouseDown(button, context = "gameplay") {
        if (this.inputMode !== "kbm" || !this.isActiveContext(context)) {
            return false;
        }
        return this.mouseButtonsDown.includes(button);
    }

    isMousePressed(button, context = "gameplay") {
        if (this.inputMode !== "kbm" || !this.isActiveContext(context)) {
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
        if (this.inputMode !== "kbm" || !this.isActiveContext(context)) {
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
        if (this.inputMode !== "kbm" || !this.isActiveContext(context)) {
            return Vector2(0, 0);
        }
        return this.mouseDelta;
    }

    getWheelDelta(context = "gameplay") {
        if (this.inputMode !== "kbm" || !this.isActiveContext(context)) {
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

    /** AIGEN
     * prompt: add single-schema inputMode switching, Native Gamepad API polling/deadzone/rumble, and action bindings + events
     */
    setInputMode(mode) {
        if (mode !== "kbm" && mode !== "controller") {
            console.warn(`InputManager.setInputMode: Invalid mode "${mode}". Use "kbm" or "controller".`);
            return this;
        }
        this.inputMode = mode;
        this.setUseCursor(mode === "kbm");
        this.keysPressed.length = 0;
        this.keysReleased.length = 0;
        this.mouseButtonsPressed.length = 0;
        this.mouseButtonReleased.length = 0;
        this.buttonsPressed.clear();
        this.buttonsReleased.clear();
        return this;
    }

    getInputMode() {
        return this.inputMode;
    }

    isGamepadConnected() {
        return this.gamepadIndex !== null;
    }

    setGamepadDeadzone(deadzone) {
        this.gamepadDeadzone = Math.max(0, Math.min(0.95, deadzone));
        return this;
    }

    bindGamepadConnected(fn) {
        this.onGamepadConnected.push(fn);
        return this;
    }

    bindGamepadDisconnected(fn) {
        this.onGamepadDisconnected.push(fn);
        return this;
    }

    _applyRadialDeadzone(x, y, outVec) {
        const mag = Math.hypot(x, y);
        const d = this.gamepadDeadzone;
        if (mag < d) {
            outVec.set(0, 0);
            return;
        }
        const scaled = (Math.min(mag, 1) - d) / (1 - d);
        outVec.set((x / mag) * scaled, (y / mag) * scaled);
    }

    pollGamepads() {
        if (this.inputMode !== "controller") {
            return;
        }

        const pads = navigator.getGamepads?.();
        if (this.gamepadIndex === null && pads) {
            const active = Array.from(pads).find(Boolean);
            if (active) {
                this.gamepadIndex = active.index;
            }
        }

        if (this.gamepadIndex === null) {
            return;
        }

        const pad = pads?.[this.gamepadIndex];
        if (!pad) {
            return;
        }

        for (let i = 0; i < GAMEPAD_BUTTON_MAP.length && i < pad.buttons.length; i++) {
            const name = GAMEPAD_BUTTON_MAP[i];
            const btn = pad.buttons[i];
            const isDown = Boolean(btn.pressed || btn.value > this.triggerThreshold);
            const wasDown = this.buttonsDown.has(name);

            if (isDown && !wasDown) {
                this.buttonsPressed.add(name);
                this.buttonsDown.add(name);
            } else if (!isDown && wasDown) {
                this.buttonsReleased.add(name);
                this.buttonsDown.delete(name);
            }
        }

        this._applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, this.leftStick);
        this._applyRadialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, this.rightStick);
        this.triggers.LT = pad.buttons[6]?.value ?? 0;
        this.triggers.RT = pad.buttons[7]?.value ?? 0;
    }

    isButtonDown(button, context = "gameplay") {
        if (this.inputMode !== "controller" || !this.isActiveContext(context)) {
            return false;
        }
        return this.buttonsDown.has(button);
    }

    isButtonPressed(button, context = "gameplay") {
        if (this.inputMode !== "controller" || !this.isActiveContext(context)) {
            return false;
        }
        return this.buttonsPressed.has(button);
    }

    isButtonReleased(button, context = "gameplay") {
        if (this.inputMode !== "controller" || !this.isActiveContext(context)) {
            return false;
        }
        return this.buttonsReleased.has(button);
    }

    getLeftStick(context = "gameplay") {
        if (this.inputMode !== "controller" || !this.isActiveContext(context)) {
            return Vector2(0, 0);
        }
        return this.leftStick;
    }

    getRightStick(context = "gameplay") {
        if (this.inputMode !== "controller" || !this.isActiveContext(context)) {
            return Vector2(0, 0);
        }
        return this.rightStick;
    }

    getTrigger(trigger, context = "gameplay") {
        if (this.inputMode !== "controller" || !this.isActiveContext(context)) {
            return 0;
        }
        return this.triggers[trigger] ?? 0;
    }

    vibrate(durationMs = 150, strongMagnitude = 0.6, weakMagnitude = 0.3) {
        if (this.inputMode !== "controller" || this.gamepadIndex === null) {
            return;
        }
        const pad = navigator.getGamepads?.()?.[this.gamepadIndex];
        pad?.vibrationActuator?.playEffect?.("dual-rumble", {
            startDelay: 0,
            duration: durationMs,
            weakMagnitude,
            strongMagnitude
        })?.catch?.(() => {});
    }

    bindAction(name, { keys = [], mouseButtons = [], buttons = [] } = {}) {
        this.actions.set(name, { keys, mouseButtons, buttons });
        return this;
    }

    unbindAction(name) {
        this.actions.delete(name);
        return this;
    }

    _checkAction(name, context, keyFn, mouseFn, btnFn) {
        const binding = this.actions.get(name);
        if (!binding || !this.isActiveContext(context)) {
            return false;
        }
        if (this.inputMode === "kbm") {
            return binding.keys.some(k => keyFn.call(this, k, context)) ||
                   binding.mouseButtons.some(b => mouseFn.call(this, b, context));
        }
        return binding.buttons.some(b => btnFn.call(this, b, context));
    }

    isActionDown(name, context = "gameplay") {
        return this._checkAction(name, context, this.isKeyDown, this.isMouseDown, this.isButtonDown);
    }

    isActionPressed(name, context = "gameplay") {
        return this._checkAction(name, context, this.isKeyPressed, this.isMousePressed, this.isButtonPressed);
    }

    isActionReleased(name, context = "gameplay") {
        return this._checkAction(name, context, this.isKeyReleased, this.isMouseReleased, this.isButtonReleased);
    }

    onActionPressed(name, fn, context = "gameplay") {
        if (!this.actionPressedListeners.has(name)) {
            this.actionPressedListeners.set(name, []);
        }
        this.actionPressedListeners.get(name).push({ fn, context });
        return this;
    }

    offActionPressed(name, fn) {
        const list = this.actionPressedListeners.get(name);
        if (list) {
            this.actionPressedListeners.set(name, list.filter(l => l.fn !== fn));
        }
        return this;
    }

    onActionReleased(name, fn, context = "gameplay") {
        if (!this.actionReleasedListeners.has(name)) {
            this.actionReleasedListeners.set(name, []);
        }
        this.actionReleasedListeners.get(name).push({ fn, context });
        return this;
    }

    offActionReleased(name, fn) {
        const list = this.actionReleasedListeners.get(name);
        if (list) {
            this.actionReleasedListeners.set(name, list.filter(l => l.fn !== fn));
        }
        return this;
    }

    dispatchActionEvents() {
        for (const [name, listeners] of this.actionPressedListeners) {
            for (const { fn, context } of listeners) {
                if (this.isActionPressed(name, context)) {
                    fn(name);
                }
            }
        }
        for (const [name, listeners] of this.actionReleasedListeners) {
            for (const { fn, context } of listeners) {
                if (this.isActionReleased(name, context)) {
                    fn(name);
                }
            }
        }
    }
}