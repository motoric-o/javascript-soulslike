/** AIGEN
 * prompt: light from the echo, the red Memories and the last flake in the endings, without adding a light to the scene (that would rebuild every material)
 * Borrows one of the world's pooled torch lights: an unlit one, or else the one furthest behind the camera, whose wall isn't in the picture.
 * Nothing to give back: the pool (createLightAndVfxManager in WorldScene.js) sets every lamp again on the next tick.
 */
import * as THREE from "three";

const taken = new Set();
const _ahead = new THREE.Vector3();
const _toLight = new THREE.Vector3();

export default class StageLight {
    /** @param {{ color: number, distance?: number, decay?: number }} look */
    constructor(scene, { color, distance = 6, decay = 2 }) {
        this.scene = scene;
        this.color = new THREE.Color(color);
        this.distance = distance;
        this.decay = decay;
        this._light = null;
    }

    /** Pick again, after a cut to another camera. */
    release() {
        taken.delete(this._light);
        this._light = null;
    }

    /**
     * Call it every frame, after the pool.
     * @param {{ position: THREE.Vector3, quaternion: THREE.Quaternion }} view The camera of this frame
     */
    set(position, intensity, view) {
        if (intensity <= 0) return this.release();
        if (!this._light) this._light = this._borrow(view);
        if (!this._light) return;
        this._light.position.copy(position);
        this._light.color.copy(this.color);
        this._light.distance = this.distance;
        this._light.decay = this.decay;
        this._light.intensity = intensity;
    }

    _borrow(view) {
        let best = null;
        let furthest = -Infinity;
        _ahead.set(0, 0, -1).applyQuaternion(view.quaternion);
        for (const light of this.scene.root.children) {
            if (!light.isPointLight || taken.has(light)) continue;
            const behind = light.intensity > 0 ? -_toLight.subVectors(light.position, view.position).dot(_ahead) : Infinity;
            if (behind <= furthest) continue;
            best = light;
            furthest = behind;
        }
        if (best) taken.add(best);
        return best;
    }
}
