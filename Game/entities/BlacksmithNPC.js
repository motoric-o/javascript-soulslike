/** AIGEN
 * Blacksmith NPC using the real Blacksmith.glb model:
 * - Collision-blacklisted for camera, player, and enemies
 * - 240Hz-safe Head bone look-at when player is within interaction range
 * - Shows "[E] / [A] Reinforce Weapon" prompt and opens WeaponReinforceUI
 * prompt: he speaks first, and the menu opens after his last line (options.dialogue from data/npcDialogues.js, options.dialogueUI)
 * prompt 2: he says goodbye when the player leaves the menu
 */
import { MAP } from "../maps/index.js"; // AIGEN
import { fadeWithDistance } from "../vfx/DistanceFade.js"; // AIGEN
import * as THREE from "three";
import ModelObject from "../../Engine/GameObjects/3D/ModelObject.js";
import { game, INPUT_CONTEXTS } from "../scripts/Game.js";
import { actionPrompt } from "../ui/inputLabels.js"; // AIGEN
import { BLACKSMITH_DIALOGUE } from "../data/npcDialogues.js"; // AIGEN
import { hasSeen, markSeen } from "../scripts/core/SeenCutscenes.js"; // AIGEN
import { STATES } from "./Character.js";

const TALK_LEEWAY = 1.5; // AIGEN: metres he may step out of reach during the dialogue and still get the menu
const FAREWELL_LEEWAY = 0.3; // AIGEN: prompt: walking back during the farewell must not bring the prompt back; more than he moves in one tick
const DEFAULT_BLACKSMITH_URL = "./models/Blacksmith/Blacksmith.glb";

export default class BlacksmithNPC {
    constructor(scene, position, screenBanner, menuUI, options = {}) {
        this.scene = scene;
        this.position = position.clone();
        this.screenBanner = screenBanner;
        this.menuUI = menuUI;
        // AIGEN: lets subclasses change the prompt and model
        this.promptText = options.promptText ?? "Reinforce Weapon";
        this.interactRadius = options.interactRadius ?? 2.6;
        this.baseYaw = options.yaw ?? 0;
        this.modelUrl = options.modelUrl ?? DEFAULT_BLACKSMITH_URL;
        this.modelHeight = options.height ?? 1.85;

        // AIGEN
        this.dialogue = options.dialogue ?? BLACKSMITH_DIALOGUE;
        this.dialogueUI = options.dialogueUI ?? null;
        this._greeting = 0; // the next one of dialogue.greetings
        this._inMenu = false; // AIGEN: this NPC's menu is open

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
        const url = this.modelUrl;
        const height = this.modelHeight;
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

        if (MAP.isV2) fadeWithDistance(root); // AIGEN: prompt: characters get see-through far away
        this.scene.addObject(model);
        model.play("Idle");
        this.model = model;
    }

    /** AIGEN
     * prompt: move the material setup into its own method so the Spirit can override it
     */
    _applyMaterials(root) {
        root.traverse((child) => {
            if (child.isMesh && child.material) {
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

        // AIGEN: the menu was closed; nothing is said over a death
        if (this._inMenu && !this.menuUI?.isOpen) {
            this._inMenu = false;
            if (player && player.state !== STATES.DEAD && this.dialogueUI) {
                this.dialogueUI.farewell(this.dialogue.farewell, () => this._distanceTo(player) <= this.interactRadius + FAREWELL_LEEWAY); // AIGEN: + isNear
                return; // AIGEN: no prompt yet, the press that closed the menu could reach it
            }
        }

        if (!pPos || player.state === STATES.DEAD || this.menuUI?.isOpen || !game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY)) {
            if (this._showingPrompt) {
                this._showingPrompt = false;
                this.screenBanner?.hideInteractionPrompt();
            }
            return;
        }

        if (inRange && isTarget) { // AIMOD: only the chosen interactable prompts and reacts
            const key = actionPrompt("interact"); // AIGEN: follows the key binding
            this._showingPrompt = true;
            this.screenBanner?.showInteractionPrompt(`${key} ${this.promptText}`);
            if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY)) {
                this._showingPrompt = false;
                this.screenBanner?.hideInteractionPrompt();
                this._talk(player); // AIMOD
            }
        } else if (this._showingPrompt) {
            this._showingPrompt = false;
            this.screenBanner?.hideInteractionPrompt();
        }
    }

    /** AIGEN
     * prompt: dialogue before the level-up and upgrade menus: the whole introduction the first time, afterwards one short line
     * An introduction cut short by dying is told again.
     * prompt 2: he can walk and fight meanwhile; the menu only opens if he is still close by
     */
    _talk(player) {
        const openMenu = () => {
            this.menuUI?.open(player);
            this._inMenu = Boolean(this.menuUI?.isOpen); // AIGEN
        };
        if (!this.dialogueUI) {
            openMenu();
            return;
        }
        const { id, introduction, greetings } = this.dialogue;
        const met = hasSeen(id);
        const lines = met ? [greetings[this._greeting++ % greetings.length]] : introduction;
        this.dialogueUI.open({
            lines,
            isNear: () => this._distanceTo(player) <= this.interactRadius + TALK_LEEWAY, // AIGEN
            onHeard: () => markSeen(id), // AIGEN
            onEnd: openMenu, // AIMOD
        });
    }

    // AIGEN
    _distanceTo(player) {
        const pos = player.model.getPosition();
        return Math.hypot(pos.x - this.position.x, pos.z - this.position.z);
    }

    updateHeadLookAt(dt, player) {
        if (!this.model?.root) return;

        if (!this._headBone) {
            this._headBone = this.model.getBone?.("Head") ?? this.model.root.getObjectByName("Head") ?? null;
            if (!this._headBone) {
                this.model.root.traverse((obj) => {
                    if (!this._headBone && obj.isBone && obj.name.toLowerCase().includes("head")) {
                        this._headBone = obj;
                    }
                });
            }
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
