/** AIGEN
 * prompt: add a close-range hitbox in front of the chest so point-blank attacks don't pass through the target
 */
import * as THREE from "three";
import { HurtboxRegistry } from "./HurtboxRig.js";
import { game } from "../scripts/Game.js";

const NEAR = 0.15;
const FAR = 0.75;
const RADIUS = 0.3;
const HEIGHT_RATIO = 0.55;

export default class CloseRangeHitbox {
    constructor() {
        this._start = new THREE.Vector3();
        this._end = new THREE.Vector3();
        this._debugMesh = null;
    }

    // Hurtbox hits inside a short capsule ahead of the attacker (position = feet, yaw = facing)
    query(position, yaw, height, owner) {
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        const y = position.y + height * HEIGHT_RATIO;
        this._start.set(position.x + fwdX * NEAR, y, position.z + fwdZ * NEAR);
        this._end.set(position.x + fwdX * FAR, y, position.z + fwdZ * FAR);
        this._updateDebug();
        return HurtboxRegistry.querySweptBlade(this._start, this._end, this._start, this._end, RADIUS, owner, 0);
    }

    hide() {
        if (this._debugMesh) this._debugMesh.visible = false;
    }

    _updateDebug() {
        const sceneRoot = game?.Scene?.currentScene?.root;
        if (!game?.Debug?.enabled || game?.Debug?.showWireframe === false || !sceneRoot) {
            this.hide();
            return;
        }
        if (!this._debugMesh) {
            this._debugMesh = new THREE.Mesh(
                new THREE.CylinderGeometry(RADIUS, RADIUS, FAR - NEAR, 10, 1, false),
                new THREE.MeshBasicMaterial({ color: 0xffdd00, wireframe: true, depthTest: false, transparent: true, opacity: 0.9 })
            );
            this._debugMesh.renderOrder = 999;
        }
        if (this._debugMesh.parent !== sceneRoot) sceneRoot.add(this._debugMesh);
        this._debugMesh.visible = true;
        this._debugMesh.position.lerpVectors(this._start, this._end, 0.5);
        this._debugMesh.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            new THREE.Vector3().subVectors(this._end, this._start).normalize()
        );
    }
}
