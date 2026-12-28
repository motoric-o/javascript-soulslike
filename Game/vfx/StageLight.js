/** AIGEN
 * prompt: light from the echo, the red Memories and the last flake in the endings, without adding a light to the scene (that would rebuild every material)
 * Borrows one of the world's pooled torch lights: an unlit one, or else the one furthest behind the camera, whose wall isn't in the picture.
 * prompt 2: releasing an echo outside the world left a lamp dark, so the lamp gets its own look back
 * In the world the pool (createLightAndVfxManager in WorldScene.js) also sets every lamp again on the next tick; other scenes have no pool.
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
        this._before = null; // how the lamp was when it was borrowed
    }

    /** Gives the lamp back. The next set() picks again, for example after a cut to another camera. */
    release() {
        if (!this._light) return;
        const { position, color, distance, decay, intensity } = this._before;
        this._light.position.copy(position);
        this._light.color.copy(color);
        Object.assign(this._light, { distance, decay, intensity });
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
        if (best) {
            taken.add(best);
            this._before = { position: best.position.clone(), color: best.color.clone(), distance: best.distance, decay: best.decay, intensity: best.intensity };
        }
        return best;
    }
}
