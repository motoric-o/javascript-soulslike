/** AIGEN
 * prompt: free the GPU resources of the scene left behind by fast travel, without breaking assets shared with the cache
 * Frees GPU resources owned by a scene after it has been exited.
 * Keeps anything shared with the AssetManager cache, because later scenes reuse it.
 */
import { disposeObject } from "../../../Engine/Util/ThreeHelpers.js";
import { game } from "../Game.js";

async function collectCachedResources() {
    const keep = new Set();
    const results = await Promise.allSettled([...game.Assets.assets.values()]);
    for (const result of results) {
        if (result.status !== "fulfilled") continue;
        result.value?.scene?.traverse((child) => {
            if (child.geometry) keep.add(child.geometry);
            const materials = Array.isArray(child.material) ? child.material : [child.material];
            for (const material of materials) if (material) keep.add(material);
        });
    }
    return keep;
}

export async function disposeExitedScene(scene) {
    if (!scene?.root || scene === game.Scene.currentScene) return;

    const skip = await collectCachedResources();
    disposeObject(scene.root, { skip });
    // Environment.clear() already detached the lights, so the traversal above can't reach them
    for (const light of scene.environment?.lights ?? []) light.dispose?.();

    if (game.Scene.scenes.get(scene.name) === scene) game.Scene.removeScene(scene.name);

    const { geometries, textures } = game.renderer.info.memory;
    console.log(`[SceneCleanup] left "${scene.name}": ${geometries} geometries, ${textures} textures remain`);
}
