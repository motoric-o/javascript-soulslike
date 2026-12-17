// USER
/** AIMOD
 * prompt: fix AssetManager review issues (addon imports, clone gltf.scene, cache promises, getAnimations, error handling)
 */
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

// USER
export default class AssetManager {
    constructor() {
        this.assets = new Map();
        // AIMOD: one shared loader instead of one per load()
        this.loader = new GLTFLoader();
        /** AIGEN
         * prompt: let the game load Draco-compressed models such as the new swords
         * The decoder files are served from public/draco/, copied from three/examples/jsm/libs/draco/gltf/.
         */
        this.loader.setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/"));
    }

    /** AIMOD
     * prompt: cache the Promise so concurrent loads of the same URL share one download; drop failed loads so they can retry
     */
    load(url) {
        if (this.assets.has(url)) {
            return this.assets.get(url);
        }

        const promise = this.loader.loadAsync(url).catch((err) => {
            this.assets.delete(url);
            console.error(`ERROR: Failed to load asset "${url}"`, err);
            throw err;
        });

        this.assets.set(url, promise);
        return promise;
    }

    /** AIMOD
     * prompt: instantiate must clone gltf.scene (not the gltf result), and only after load() has resolved
     */
    async instantiate(url) {
        const gltf = await this.load(url);
        return SkeletonUtils.clone(gltf.scene);
    }

    async getAnimations(url) {
        const gltf = await this.load(url);
        return gltf.animations;
    }
}
