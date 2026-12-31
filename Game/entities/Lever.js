/** AIGEN
 * prompt 1: levers Orin pulls with the interact button to open a gate; the arm follows his hand and stays down once pulled
 * prompt 2: the lift's call lever springs back up after a moment, so it can be used again
 * - The interaction point is where Orin stands, so the prompt appears there and not on the far side of the lever.
 * - The model has two nodes: Base, and Arm with its origin on the pivot. Leaning toward Orin is a negative Arm.rotation.x.
 */
import { MAP } from "../maps/index.js"; // AIGEN
import { fadeWithDistance } from "../vfx/DistanceFade.js"; // AIGEN
import * as THREE from "three";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { playSfx } from "../audio/SoundFX.js";
import { game, INPUT_CONTEXTS } from "../scripts/Game.js";
import { actionPrompt } from "../ui/inputLabels.js";
import { removeStaticObject } from "../scripts/core/removeStaticObject.js";
import { STATES } from "./Character.js";
import { PLAYER_STATES } from "./Player/Player.js";

const FAR_AWAY = 1e6;
const HAND_SIDE = 0.39; // the right hand's distance from Orin's middle in PullLever
const GRAB_TIME = 1.05; // PullLever: the hand starts to pull
const PULLED_TIME = 1.5; // and reaches the bottom
const CLIP_LENGTH = 2.6;

/** reach: from the pivot back to Orin. restLean and pulledLean: degrees toward Orin that keep the grip in his hand. */
export const LEVER_TYPES = Object.freeze({
    floor: { url: "/models/props/lever_floor.glb", reach: 0.7, restLean: 12, pulledLean: 55, blocker: true },
    pedestal: { url: "/models/props/lever_pedestal.glb", reach: 0.49, restLean: -13, pulledLean: 80, blocker: false },
});

export default class Lever {
    /** Loads the model first. Call it while the scene is being built, because bodies register when it is entered. */
    static async create(scene, options) {
        const model = await game.Assets.instantiate(LEVER_TYPES[options.type].url);
        return new Lever(scene, model, options);
    }

    constructor(scene, model, { id, type, position, yaw = 0, canPull, onPull, springsBackAfter = null }) {
        this.id = id;
        this.scene = scene;
        this.type = LEVER_TYPES[type];
        this.base = position.clone();
        this.yaw = yaw;
        this.canPull = canPull;
        this.onPull = onPull;
        this.springsBackAfter = springsBackAfter; // seconds; null stays down
        this._holdTime = 0;
        this.interactRadius = 1.4;
        this.position = new THREE.Vector3(FAR_AWAY, 0, FAR_AWAY);
        this._pulling = false;
        this._showingPrompt = false;

        this.forward = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); // the way Orin faces
        const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
        this.stand = this.base.clone().addScaledVector(this.forward, -this.type.reach).addScaledVector(right, -HAND_SIDE);

        this.model = model;
        model.position.copy(this.base);
        model.rotation.y = yaw;
        model.traverse((child) => {
            if (child.isMesh) child.castShadow = child.receiveShadow = true;
        });
        this.arm = model.getObjectByName("Arm");
        if (MAP.isV2) fadeWithDistance(model); // AIGEN: prompt: objects get see-through far away
        scene.root.add(model);
        this._down = canPull() || springsBackAfter !== null ? 0 : 1; // 0 at rest, 1 pulled
        this._poseArm();

        if (this.type.blocker) {
            const box = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1, 0.3), new THREE.MeshBasicMaterial());
            box.visible = false;
            box.position.set(this.base.x, this.base.y + 0.5, this.base.z);
            box.rotation.y = yaw;
            this.collider = new PhysicalObject(box);
            this.collider.tags.push("lever", "camera_ignore");
            this.collider.collisionBlacklistTags.push("camera");
            scene.addStaticObject(this.collider);
        }
    }

    /** Out of reach from another floor, from behind the lever, and when there is nothing left to pull. */
    refreshNearest(playerPos) {
        const ahead = (playerPos.x - this.base.x) * this.forward.x + (playerPos.z - this.base.z) * this.forward.z;
        const reachable = this.canPull() && Math.abs(playerPos.y - this.base.y) <= 2.5 && ahead < 0.2;
        if (reachable) this.position.copy(this.stand);
        else this.position.set(FAR_AWAY, 0, FAR_AWAY);
    }

    update(dt, player, screenBanner, isTarget) {
        // The arm stays down once the pull counted (for good, or until it springs back), and goes back up if the pull was cut short
        if (player?.state !== PLAYER_STATES.MECHANISM) this._pulling = false;
        this._holdTime = Math.max(0, this._holdTime - dt);
        const isHeld = this.springsBackAfter === null ? !this.canPull() : this._holdTime > 0;
        const goal = (this._pulling && this.springsBackAfter === null) || isHeld ? 1 : 0;
        if (this._down !== goal) {
            const step = dt / (PULLED_TIME - GRAB_TIME);
            this._down = goal ? Math.min(1, this._down + step) : Math.max(0, this._down - step);
            this._poseArm();
        }

        const canInteract =
            isTarget &&
            player?.model &&
            player.state !== STATES.DEAD &&
            player.canAct() &&
            this.canPull() &&
            !screenBanner?.isLootPopupOpen &&
            game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY);
        if (!canInteract) {
            this._hidePrompt(screenBanner);
            return;
        }
        this._showingPrompt = true;
        screenBanner?.showInteractionPrompt(`${actionPrompt("interact")} Pull the lever`);
        if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY) && this._startPull(player)) {
            this._hidePrompt(screenBanner);
        }
    }

    _startPull(player) {
        return player.controls.startMechanism({
            clip: "PullLever",
            stand: this.stand,
            yaw: this.yaw,
            duration: CLIP_LENGTH,
            events: [
                {
                    time: GRAB_TIME,
                    run: () => {
                        this._pulling = true;
                        this._holdTime = PULLED_TIME - GRAB_TIME + (this.springsBackAfter ?? 0);
                        playSfx("leverPull", { at: this.base });
                    },
                },
                { time: PULLED_TIME, run: () => this.onPull() },
            ],
        });
    }

    _poseArm() {
        const { restLean, pulledLean } = this.type;
        const k = THREE.MathUtils.smoothstep(this._down ** 1.4, 0, 1); // measured from the hand in PullLever, which starts slowly
        this.arm.rotation.x = -THREE.MathUtils.degToRad(restLean + (pulledLean - restLean) * k);
    }

    _hidePrompt(screenBanner) {
        if (!this._showingPrompt) return;
        this._showingPrompt = false;
        screenBanner?.hideInteractionPrompt();
    }

    destroy() {
        removeStaticObject(this.scene, this.collider);
        this.collider = null;
        this.model.removeFromParent();
    }
}
