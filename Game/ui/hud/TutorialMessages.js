/** AIGEN
 * prompt 1: short tutorial messages in the forest, in the style of a souls-like's ground messages
 * prompt 2: a message only opens when the interact key is pressed
 * - Each message is a faint orange sigil glowing on the ground
 * - Near it, the interact prompt appears; pressing it opens the text in a panel at the bottom of the screen
 * - Pressing it again or walking away closes it. Anything else to interact with goes first
 * - Keys in the text follow the key bindings and the input in use; messages come from Game/data/tutorials.js
 */
import * as THREE from "three";
import { game, INPUT_CONTEXTS, keybinds } from "../../scripts/Game.js";
import { actionPrompt, kbmLabel } from "../inputLabels.js";
import { TUTORIAL_MESSAGES } from "../../data/tutorials.js";
import { playSfx } from "../../audio/SoundFX.js"; // AIGEN

const STYLE_ID = "mk-tutorial-style";
const RADIUS = 2.6; // metres from the sigil in which its message can be read
const UP = new THREE.Vector3(0, 1, 0); // AIGEN
const HEIGHT = 3; // and at most this far above or below it
const STYLE = `
.mk-tutorial { position: fixed; left: 50%; bottom: 13%; transform: translateX(-50%); z-index: 35; pointer-events: none;
    min-width: 340px; max-width: min(620px, 80vw); padding: 14px 28px 16px; text-align: center; opacity: 0;
    transition: opacity 0.35s ease; background: rgba(8, 8, 10, 0.82); border: 1px solid #57534e;
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.85); font-family: "Times New Roman", Georgia, serif; }
.mk-tutorial.mk-visible { opacity: 1; }
.mk-tutorial-title { font-size: 11px; letter-spacing: 0.34em; text-transform: uppercase; color: #d97706; margin-bottom: 8px; }
.mk-tutorial-text { font-size: 17px; line-height: 1.55; color: #e7e5e4; white-space: pre-line; }
.mk-tutorial-key { color: #fbbf24; }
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

/** The text with {action} replaced by its key, for the input in use. */
export function formatTutorial(text) {
    const pad = game.Input?.getInputMode?.() === "controller";
    return esc(text).replace(/\{(\w+)\}/g, (_, action) => {
        let label;
        if (action === "move") {
            label = pad ? "[Left Stick]" : `[${["moveForward", "moveLeft", "moveBackward", "moveRight"].map((a) => kbmLabel(keybinds[a])).join(" ")}]`;
        } else {
            label = actionPrompt(action);
        }
        return `<span class="mk-tutorial-key">${esc(label)}</span>`;
    });
}

function makeSigilTexture() {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    const c = size / 2;
    const glow = ctx.createRadialGradient(c, c, 4, c, c, c);
    glow.addColorStop(0, "rgba(255, 170, 60, 0.55)");
    glow.addColorStop(0.55, "rgba(255, 130, 30, 0.18)");
    glow.addColorStop(1, "rgba(255, 120, 20, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = "rgba(255, 200, 120, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c, c, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
        const x = c + Math.cos(a) * 22;
        const y = c + Math.sin(a) * 22;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

export default class TutorialMessages {
    /**
     * @param {object} scene the world scene (its root gets the sigils)
     * @param {THREE.Object3D[]} ground meshes to find the floor height under each message
     */
    constructor(scene, ground = [], messages = TUTORIAL_MESSAGES) {
        injectStyle();
        this.scene = scene;
        this.el = document.createElement("div");
        this.el.className = "mk-tutorial";
        this.el.innerHTML = `<div class="mk-tutorial-title">Message</div><div class="mk-tutorial-text"></div>`;
        this.textEl = this.el.querySelector(".mk-tutorial-text");
        document.body.appendChild(this.el);

        this.texture = makeSigilTexture();
        this.material = new THREE.MeshBasicMaterial({
            map: this.texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
        });
        this.geometry = new THREE.PlaneGeometry(1.4, 1.4);
        this.geometry.rotateX(-Math.PI / 2);

        const ray = new THREE.Raycaster();
        const down = new THREE.Vector3(0, -1, 0);
        this.messages = messages.map((msg) => {
            const pos = new THREE.Vector3(...msg.position);
            const normal = UP.clone(); // AIGEN
            if (ground.length) {
                ray.set(new THREE.Vector3(pos.x, pos.y + 4, pos.z), down);
                ray.far = 12;
                // the floor is the hit nearest the height given in the data, so a branch or roof above doesn't count
                const hits = ray.intersectObjects(ground, true);
                const hit = hits.reduce((best, h) => (!best || Math.abs(h.point.y - pos.y) < Math.abs(best.point.y - pos.y) ? h : best), null);
                if (hit && Math.abs(hit.point.y - pos.y) < 3) {
                    pos.y = hit.point.y;
                    // AIGEN: prompt: the sigils lie along the slope, or their uphill half sinks into the ground
                    if (hit.face) normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
                    if (normal.y < 0.5) normal.copy(UP);
                }
            }
            const mesh = new THREE.Mesh(this.geometry, this.material);
            mesh.position.copy(pos).addScaledVector(normal, 0.04); // AIMOD: off the ground along its slope
            mesh.quaternion.setFromUnitVectors(UP, normal); // AIGEN
            mesh.renderOrder = 2;
            scene.root?.add(mesh);
            return { ...msg, pos, mesh };
        });
        this.active = null; // the message that is open
        this.mode = null;
        this.time = 0;
        this._showingPrompt = false;
    }

    /**
     * @param {THREE.Vector3 | null} playerPos null while the player is dead or in a menu, which closes the message
     * @param {object | null} screenBanner shows the interact prompt
     * @param {boolean} canInteract false while something else would take the key press
     */
    update(playerPos, dt = 0.016, screenBanner = null, canInteract = true) {
        this.time += Math.min(dt, 0.1);
        this.material.opacity = 0.75 + Math.sin(this.time * 2.2) * 0.25; // slow pulse

        let near = null;
        if (playerPos) {
            for (const msg of this.messages) {
                const d = Math.hypot(playerPos.x - msg.pos.x, playerPos.z - msg.pos.z);
                if (d <= RADIUS && Math.abs(playerPos.y - msg.pos.y) <= HEIGHT) {
                    near = msg;
                    break;
                }
            }
        }
        const wasOpen = this.active;
        if (this.active !== near) this.active = null;
        if (near && canInteract && game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY)) {
            this.active = this.active ? null : near;
        }
        const mode = game.Input?.getInputMode?.();
        if (this.active && (this.active !== wasOpen || mode !== this.mode)) {
            this.textEl.innerHTML = formatTutorial(this.active.text);
        }
        if (this.active && this.active !== wasOpen) playSfx("tutorialMessage");
        this.mode = mode;
        this.el.classList.toggle("mk-visible", Boolean(this.active));

        if (near && canInteract && !this.active) {
            this._showingPrompt = true;
            screenBanner?.showInteractionPrompt(`${actionPrompt("interact")} Read message`);
        } else {
            this._hidePrompt(screenBanner);
        }
    }

    _hidePrompt(screenBanner) {
        if (!this._showingPrompt) return;
        this._showingPrompt = false;
        screenBanner?.hideInteractionPrompt();
    }

    /** Hide the panel, for example while a menu or cutscene is up. */
    hide(screenBanner = null) {
        this._hidePrompt(screenBanner);
        this.active = null;
        this.el.classList.remove("mk-visible");
    }

    destroy() {
        this.el.remove();
        for (const msg of this.messages) msg.mesh.removeFromParent();
        this.geometry.dispose();
        this.material.dispose();
        this.texture.dispose();
    }
}
