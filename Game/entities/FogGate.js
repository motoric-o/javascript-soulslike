/** AIGEN
 * prompt: fog gates you push through: an opaque fog wall with a collider, an interact prompt, and the PushThrough traverse
 * - Wraps fogGateWall() and keeps its API (mesh, mist, setOpacity, dissolve, destroy), so the boss
 *   framework and SceneCleanup work unchanged.
 * - An invisible box collider stops the player and enemies. The camera collides with it too, so it stays on
 *   Orin's side of the opaque wall after he pushes through.
 * - position follows the closest point on the gate's base line (refreshNearest), so findNearestInteractable()
 *   works along the whole width.
 * - setLocked(true) hides the prompt (a boss fight in progress).
 * prompt 2: fog gates are one way: you can only push through from the entry side
 * - entrySide 1 enters from the side the normal points to, -1 from the other side.
 * prompt 3: a fog wall that blocks the way until a boss is defeated
 * - opensAfter is the boss's id. Such a gate stays locked, and BossEncounter dissolves it on the defeat.
 * prompt 4: a fog wall that blocks the way until one enemy is dead
 * - opensAfterEnemy is the marker of an enemy that stays dead. WorldEnemies dissolves the gate when he dies.
 */
import * as THREE from "three";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { game, INPUT_CONTEXTS } from "../scripts/Game.js";
import { actionPrompt } from "../ui/inputLabels.js"; // AIGEN
import { fogGateWall } from "../vfx/ShaderPresets.js";
import { STATES } from "./Character.js";
import { playSfx } from "../audio/SoundFX.js"; // AIGEN

const FAR_AWAY = 1e6;

export default class FogGate {
    constructor(scene, { id = "FOG_GATE", position, yaw = 0, width = 5, height = 4, entrySide = 1, opensAfter = null, opensAfterEnemy = null, ...visual } = {}) {
        this.id = id;
        this.entrySide = entrySide >= 0 ? 1 : -1; // AIGEN: one way
        this.scene = scene;
        this.width = width;
        this.height = height;
        this.base = Array.isArray(position) ? new THREE.Vector3(...position) : position.clone();
        this.yaw = yaw;
        this.opensAfter = opensAfter; // AIGEN
        this.opensAfterEnemy = opensAfterEnemy; // AIGEN
        this.locked = Boolean(opensAfter || opensAfterEnemy); // AIMOD
        this.removed = false;
        this.interactRadius = 1.6;
        this.position = new THREE.Vector3(FAR_AWAY, 0, FAR_AWAY);
        this._showingPrompt = false;

        // The plane faces +Z before its yaw, so its normal is +Z turned by yaw; along the wall is +X turned by yaw
        this.normal = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        this.along = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));

        this.wall = fogGateWall(scene, this.base, { width, height, yaw, ...visual });
        this.mesh = this.wall.mesh;
        this.mist = this.wall.mist;

        const blocker = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.3), new THREE.MeshBasicMaterial());
        blocker.visible = false;
        blocker.position.set(this.base.x, this.base.y + height / 2, this.base.z);
        blocker.rotation.y = yaw;
        this.collider = new PhysicalObject(blocker);
        // The camera collides with it: the wall is opaque, so a camera left on the far side would see only fog
        this.collider.tags.push("fog_gate");
        this.collider.collisionBlacklistTags.push("camera");
        scene.addStaticObject(this.collider);
    }

    /** Closest point on the gate's base line, for the traverse and for picking the interact target. */
    closestPoint(playerPos, out = new THREE.Vector3()) {
        const half = Math.max(0, this.width / 2 - 0.4);
        const dx = playerPos.x - this.base.x;
        const dz = playerPos.z - this.base.z;
        const t = THREE.MathUtils.clamp(dx * this.along.x + dz * this.along.z, -half, half);
        return out.set(this.base.x + this.along.x * t, this.base.y, this.base.z + this.along.z * t);
    }

    refreshNearest(playerPos) {
        if (this.removed || Math.abs(playerPos.y - this.base.y) > 2.5) {
            this.position.set(FAR_AWAY, 0, FAR_AWAY);
            return;
        }
        this.closestPoint(playerPos, this.position);
    }

    // AIGEN: true when the player stands on the entry side
    canEnterFrom(playerPos) {
        const side = (playerPos.x - this.base.x) * this.normal.x + (playerPos.z - this.base.z) * this.normal.z;
        return side * this.entrySide > 0;
    }

    setLocked(locked) {
        this.locked = Boolean(locked);
    }

    update(dt, player, screenBanner, isTarget) {
        if (this.removed) return;
        const canInteract =
            isTarget &&
            !this.locked &&
            player?.model &&
            player.state !== STATES.DEAD &&
            player.canAct() &&
            this.canEnterFrom(player.model.getPosition()) && // AIGEN: one way
            !screenBanner?.isLootPopupOpen &&
            game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY);

        if (!canInteract) {
            this._hidePrompt(screenBanner);
            return;
        }
        const key = actionPrompt("interact"); // AIGEN: follows the key binding
        this._showingPrompt = true;
        screenBanner?.showInteractionPrompt(`${key} Traverse the fog`);
        if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY)) {
            if (player.controls.startFogTraverse(this)) this._hidePrompt(screenBanner);
        }
    }

    _hidePrompt(screenBanner) {
        if (!this._showingPrompt) return;
        this._showingPrompt = false;
        screenBanner?.hideInteractionPrompt();
    }

    setOpacity(value) {
        this.wall.setOpacity(value);
    }

    /** Fades the wall out and removes it with its collider (boss defeated). */
    dissolve(duration = 1.2) {
        playSfx("fogFade", { at: this.base.clone().setY(this.base.y + this.height / 2) }); // AIGEN
        this._removeCollider();
        this.removed = true;
        this.position.set(FAR_AWAY, 0, FAR_AWAY);
        return this.wall.dissolve(duration);
    }

    destroy() {
        this._removeCollider();
        this.removed = true;
        this.wall.destroy();
    }

    _removeCollider() {
        const obj = this.collider;
        if (!obj) return;
        this.collider = null;
        game.Physics?.unregisterBody(obj);
        for (const list of [this.scene.staticObjects, game.staticObjects]) {
            const i = list?.indexOf(obj) ?? -1;
            if (i !== -1) list.splice(i, 1);
        }
        obj.root?.geometry?.dispose();
        obj.root?.material?.dispose();
    }
}
