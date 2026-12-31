/** AIGEN
 * prompt 1: shortcut gates that start closed and open for good: a portcullis that rises, or double doors that swing away from the player
 * prompt 2: scale one model to openings of any size (modelSize), and let a taller portcullis rise farther
 * - An invisible box stops the player, enemies and the camera until the way is clear.
 * - Opening is remembered at once, so dying during the animation still counts. A gate opened earlier is built open.
 * - Doors swing toward local +Z.
 */
import * as THREE from "three";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { playSfx } from "../audio/SoundFX.js";
import { shakeCamera } from "../scripts/camera/CameraShake.js"; // AIGEN
import { game } from "../scripts/Game.js";
import { isOpened, markOpened } from "../scripts/core/Mechanisms.js";
import { removeStaticObject } from "../scripts/core/removeStaticObject.js";

const DOOR_ANGLE = THREE.MathUtils.degToRad(88);
const PORTCULLIS_RISE = 3.9; // the spikes still hang about 0.6 m into the opening

/** clearAt: the part of the animation after which the way is free. */
const KINDS = Object.freeze({
    portcullis: { duration: 3, clearAt: 0.6, openSound: "gateOpen", endSound: "gateSlam" },
    doors: { duration: 2, clearAt: 0.35, openSound: "doorOpen", endSound: null },
});

export default class ShortcutGate {
    /** Loads the model first. Call it while the scene is being built, because bodies register when it is entered. */
    static async create(scene, options) {
        const model = await game.Assets.instantiate(options.url);
        return new ShortcutGate(scene, model, options);
    }

    /** position is the bottom centre of the opening */
    constructor(scene, model, { id, kind, position, yaw = 0, width, height, modelSize = null }) {
        this.id = id;
        this.scene = scene;
        this.kind = kind;
        this.settings = KINDS[kind];
        this.base = position.clone();
        this.soundPos = this.base.clone().setY(this.base.y + height / 2);

        this.model = model;
        model.position.copy(this.base);
        model.rotation.y = yaw;
        model.traverse((child) => {
            if (child.isMesh) child.castShadow = child.receiveShadow = true;
        });
        this.parts = kind === "doors"
            ? { left: model.getObjectByName("LeafL"), right: model.getObjectByName("LeafR") }
            : { gate: model.getObjectByName("Gate") };
        // AIGEN: each part is scaled by itself, because a door turning inside a stretched parent would be skewed
        const [scaleX, scaleY] = modelSize ? [width / modelSize[0], height / modelSize[1]] : [1, 1];
        for (const part of Object.values(this.parts)) {
            part.position.x *= scaleX;
            part.scale.set(scaleX, scaleY, 1);
        }
        this.rise = PORTCULLIS_RISE * scaleY;
        scene.root.add(model);

        this.opening = false;
        this._progress = isOpened(id) ? 1 : 0; // 0 closed, 1 open
        this._pose();
        if (this._progress === 1) return;

        const box = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.3), new THREE.MeshBasicMaterial());
        box.visible = false;
        box.position.copy(this.soundPos);
        box.rotation.y = yaw;
        this.collider = new PhysicalObject(box);
        this.collider.tags.push("gate");
        this.collider.collisionBlacklistTags.push("camera");
        scene.addStaticObject(this.collider);
    }

    open() {
        if (isOpened(this.id)) return;
        markOpened(this.id);
        this.opening = true;
        playSfx(this.settings.openSound, { at: this.soundPos });
    }

    update(dt) {
        if (!this.opening) return;
        this._progress = Math.min(1, this._progress + dt / this.settings.duration);
        this._pose();
        if (this._progress >= this.settings.clearAt) this._removeCollider();
        if (this._progress < 1) return;
        this.opening = false;
        if (this.settings.endSound) playSfx(this.settings.endSound, { at: this.soundPos });
        shakeCamera(0.3, { at: this.soundPos, range: 16 }); // AIGEN: prompt: shake the camera where it fits: the gate comes to a stop
    }

    _pose() {
        const k = THREE.MathUtils.smoothstep(this._progress, 0, 1);
        if (this.kind === "doors") {
            this.parts.left.rotation.y = -DOOR_ANGLE * k;
            this.parts.right.rotation.y = DOOR_ANGLE * k;
        } else {
            this.parts.gate.position.y = this.rise * k; // AIMOD: grows with the gate
        }
    }

    _removeCollider() {
        removeStaticObject(this.scene, this.collider);
        this.collider = null;
    }

    destroy() {
        this._removeCollider();
        this.model.removeFromParent();
    }
}
