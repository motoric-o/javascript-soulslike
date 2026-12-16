/** AIGEN
 * Placeholder Blacksmith NPC using the Orin rig (warm weathered bronze armor tint):
 * - Collision-blacklisted for camera, player, and enemies
 * - 240Hz-safe Head bone look-at when player is within interaction range
 * - Shows "[E] / [A] Reinforce Weapon" prompt and opens WeaponReinforceUI
 */
import * as THREE from "three";
import ModelObject from "../../Engine/GameObjects/3D/ModelObject.js";
import playerConfig from "../config/player/config.json";
import { game, INPUT_CONTEXTS } from "../scripts/Game.js";
import { STATES } from "./Character.js";

export default class BlacksmithNPC {
    constructor(scene, position, screenBanner, menuUI, options = {}) {
        this.scene = scene;
        this.position = position.clone();
        this.screenBanner = screenBanner;
        this.menuUI = menuUI;
        // AIGEN: lets subclasses change the prompt
        this.promptText = options.promptText ?? "Reinforce Weapon";
        this.interactRadius = options.interactRadius ?? 2.6;
        this.baseYaw = options.yaw ?? 0;

        this.model = null;
        this._inRange = false;
        this._showingPrompt = false;

        this._headBone = null;
        this._headYaw = 0;
        this._headQuat = new THREE.Quaternion();
        this._lastBaseHeadQuat = new THREE.Quaternion();
        this._lastOutputHeadQuat = new THREE.Quaternion();
        this._hasHeadQuatHistory = false;
        this._upAxis = new THREE.Vector3(0, 1, 0);
    }

    async _spawnModel() {
        const url = playerConfig.model.url;
        const height = 1.85;
        const root = await game.Assets.instantiate(url);

        root.updateMatrixWorld(true);
        const box = new THREE.Box3();
        root.traverse((child) => {
            if (child.isSkinnedMesh) {
                child.geometry.computeBoundingBox();
                box.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrixWorld));
            }
        });
        if (box.isEmpty()) box.setFromObject(root);
        const rawHeight = box.getSize(new THREE.Vector3()).y || 1;
        root.scale.setScalar(height / rawHeight);

        this._applyMaterials(root);

        const model = new ModelObject(root);
        model.canCollide = false;
        model.tags.push("npc", "camera_ignore");
        model.collisionBlacklistTags.push("camera", "player", "enemy");
        model.bodyType = "kinematicPosition";
        model.setAnimations(await game.Assets.getAnimations(url));
        model.setPosition(this.position.x, this.position.y, this.position.z);
        model.setRotation(0, this.baseYaw, 0);

        this.scene.addObject(model);
        model.play("Idle");
        this.model = model;
    }

    /** AIGEN
     * prompt: move the material setup into its own method so the Spirit can override it
     */
    _applyMaterials(root) {
        // Warm weathered bronze/copper tint distinct from Player Orin and spectral Echo NPCs
        root.traverse((child) => {
            if (child.isMesh && child.material) {
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                const cloned = mats.map((m) => {
                    const c = m.clone();
                    if (c.color) {
                        c.color.multiplyScalar(0.85).offsetHSL(0.08, 0.25, -0.02);
                    }
                    return c;
                });
                child.material = Array.isArray(child.material) ? cloned : cloned[0];
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
    }

    static async spawn(scene, position, screenBanner, menuUI, options = {}) {
        const npc = new BlacksmithNPC(scene, position, screenBanner, menuUI, options);
        await npc._spawnModel();
        return npc;
    }

    update(dt, player, isTarget = true) {
        const pPos = player?.model ? player.model.getPosition() : null;
        const dx = pPos ? pPos.x - this.position.x : 0;
        const dz = pPos ? pPos.z - this.position.z : 0;
        const inRange = Boolean(pPos) && (dx * dx + dz * dz <= this.interactRadius * this.interactRadius);
        this._inRange = inRange;

        if (!pPos || player.state === STATES.DEAD || this.menuUI?.isOpen || !game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY)) {
            if (this._showingPrompt) {
                this._showingPrompt = false;
                this.screenBanner?.hideInteractionPrompt();
            }
            return;
        }

        if (inRange && isTarget) { // AIMOD: only the chosen interactable prompts and reacts
            const key = game.Input.getInputMode() === "controller" ? "[A]" : "[E]";
            this._showingPrompt = true;
            this.screenBanner?.showInteractionPrompt(`${key} ${this.promptText}`);
            if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY)) {
                this._showingPrompt = false;
                this.screenBanner?.hideInteractionPrompt();
                this.menuUI?.open(player);
            }
        } else if (this._showingPrompt) {
            this._showingPrompt = false;
            this.screenBanner?.hideInteractionPrompt();
        }
    }

    updateHeadLookAt(dt, player) {
        if (!this.model?.root) return;

        if (!this._headBone) {
            this._headBone = this.model.root.getObjectByName("Head") ?? null;
        }
        if (!this._headBone) return;

        if (this._hasHeadQuatHistory && this._headBone.quaternion.equals(this._lastOutputHeadQuat)) {
            this._headBone.quaternion.copy(this._lastBaseHeadQuat);
        } else {
            this._lastBaseHeadQuat.copy(this._headBone.quaternion);
        }

        let desiredYaw = 0;
        if (this._inRange && player?.model && player.state !== STATES.DEAD) {
            const pPos = player.model.getPosition();
            const lookYaw = Math.atan2(pPos.x - this.position.x, pPos.z - this.position.z);
            const rel = Math.atan2(Math.sin(lookYaw - this.baseYaw), Math.cos(lookYaw - this.baseYaw));
            const maxTurn = Math.PI * 0.45;
            desiredYaw = Math.max(-maxTurn, Math.min(maxTurn, rel));
        }

        this._headYaw += (desiredYaw - this._headYaw) * (1 - Math.exp(-10 * dt));
        if (Math.abs(this._headYaw) > 0.001) {
            this._headQuat.setFromAxisAngle(this._upAxis, this._headYaw);
            this._headBone.quaternion.premultiply(this._headQuat);
        }

        this._lastOutputHeadQuat.copy(this._headBone.quaternion);
        this._hasHeadQuatHistory = true;
    }
}
