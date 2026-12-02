import UIElement from "../GameObjects/UI/UIElement.js";

export default class UIManager {
    constructor(parentContainer = document.body) {
        this.parentContainer = parentContainer;
        this.container = document.createElement("div");
        this.container.classList.add("ui-container");
        this.elements = new Map();

        this.parentContainer.appendChild(this.container);

        /** AIGEN
         * prompt: create default cursor UIElement stored inside UIManager (refactored from virtualCursor to cursor)
         */
        this.cursorVisible = true;
        this.cursor = this.createDefaultCursor();
        this.hoveredNode = null;
        this.pressedNode = null;
    }

    /** AIGEN
     * prompt: add cursor lifecycle helpers (createDefaultCursor, getCursor, setCursor, setCursorVisible, updateCursor)
     */
    createDefaultCursor() {
        const cursor = new UIElement("cursor", {
            tag: "div",
            interactive: false,
            visible: false,
            style: {
                width: "12px",
                height: "12px",
                borderRadius: "50%",
                border: "2px solid #ffffff",
                boxShadow: "0 0 2px rgba(0, 0, 0, 0.85)",
                transform: "translate(-50%, -50%)",
                pointerEvents: "none",
                zIndex: "9999"
            }
        });
        cursor.mount(this.container);
        return cursor;
    }

    getCursor() {
        return this.cursor;
    }

    setCursor(el) {
        if (!(el instanceof UIElement)) {
            console.error("ERROR: Cursor must be a UIElement instance!");
            return this;
        }

        if (this.cursor) {
            this.cursor.destroy();
        }

        el.setInteractive(false);
        el.setStyle("pointerEvents", "none");
        el.mount(this.container);
        this.cursor = el;
        return this;
    }

    setCursorVisible(visible) {
        this.cursorVisible = Boolean(visible);
        if (!this.cursorVisible && this.cursor) {
            this.cursor.hide();
        }
        return this;
    }

    updateCursor(inputManager) {
        if (!this.cursor) {
            return;
        }

        if (this.cursorVisible && inputManager?.useCursor && inputManager.isPointerLocked()) {
            const pos = inputManager.getMousePosition();
            this.cursor.show().setPosition(pos.x, pos.y);
        } else {
            this.cursor.hide();
        }
    }

    /** AIGEN
     * prompt: hit-test and dispatch synthetic hover (mouseenter/mouseleave) and click (mousedown/mouseup/click) events from cursor under pointer lock
     */
    getClientCursorPos(inputManager) {
        const pos = inputManager.getMousePosition();
        const rect = inputManager.element?.getBoundingClientRect?.() ?? { left: 0, top: 0 };
        return {
            clientX: rect.left + pos.x,
            clientY: rect.top + pos.y
        };
    }

    hitTestUI(clientX, clientY) {
        const hit = document.elementFromPoint?.(clientX, clientY);
        const target = hit?.closest?.(".ui");
        if (!target || target === this.cursor?.root || !this.container.contains(target)) {
            return null;
        }
        return target;
    }

    clearHover(clientX = 0, clientY = 0) {
        if (this.hoveredNode) {
            this.hoveredNode.dispatchEvent(new MouseEvent("mouseleave", { bubbles: false, clientX, clientY }));
            this.hoveredNode = null;
        }
    }

    isHoveringUI() {
        return this.hoveredNode !== null;
    }

    updateCursorInteraction(inputManager) {
        if (!inputManager?.useCursor || !inputManager.isPointerLocked() || inputManager.cursorLocked) {
            this.clearHover();
            this.pressedNode = null;
            return;
        }

        const { clientX, clientY } = this.getClientCursorPos(inputManager);
        const target = this.hitTestUI(clientX, clientY);

        if (target !== this.hoveredNode) {
            this.clearHover(clientX, clientY);
            if (target) {
                target.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false, clientX, clientY }));
            }
            this.hoveredNode = target;
        }

        if (inputManager.isMousePressed(0, "any")) {
            if (target) {
                this.pressedNode = target;
                target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, clientX, clientY, button: 0 }));
                inputManager.consumeMousePress(0);
            } else {
                this.pressedNode = null;
            }
        }

        if (inputManager.isMouseReleased(0, "any")) {
            if (target) {
                target.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, clientX, clientY, button: 0 }));
                if (this.pressedNode === target) {
                    target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX, clientY, button: 0 }));
                }
            }
            this.pressedNode = null;
        }
    }

    // USER

    addElement(el) {
        if (!(el instanceof UIElement)) {
            console.error("ERROR: UI element must be a UIElement instance!");
            return this;
        }

        if (this.elements.has(el.name)) {
            this.removeElement(el.name);
        }

        this.elements.set(el.name, el);
        el.mount(this.container);
        return this;
    }

    removeElement(nameOrEl) {
        const el = this.resolve(nameOrEl);
        if (!el) {
            return this;
        }

        if (this.hoveredNode === el.root) {
            this.hoveredNode = null;
        }
        if (this.pressedNode === el.root) {
            this.pressedNode = null;
        }
        el.destroy();
        this.elements.delete(el.name);
        return this;
    }

    getElement(name) {
        return this.elements.get(name) || null;
    }

    show(nameOrEl) {
        const el = this.resolve(nameOrEl);
        if (el) {
            el.show();
        }
        return this;
    }

    hide(nameOrEl) {
        const el = this.resolve(nameOrEl);
        if (el) {
            el.hide();
        }
        return this;
    }

    clear() {
        this.hoveredNode = null;
        this.pressedNode = null;
        for (const el of this.elements.values()) {
            el.destroy();
        }
        this.elements.clear();
        return this;
    }

    mountSceneUI(scene) {
        if (!scene || !scene.uiElements) {
            return this;
        }

        for (const el of scene.uiElements) {
            this.addElement(el);
        }
        return this;
    }

    unmountSceneUI(scene) {
        if (!scene || !scene.uiElements) {
            return this;
        }

        for (const el of scene.uiElements) {
            this.removeElement(el);
        }
        return this;
    }

    resolve(nameOrEl) {
        if (nameOrEl instanceof UIElement) {
            return nameOrEl;
        }
        return this.elements.get(nameOrEl) || null;
    }
}
