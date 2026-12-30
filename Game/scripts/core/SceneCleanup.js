/** AIGEN
 * prompt: free the GPU resources of the scene left behind by fast travel, without breaking assets shared with the cache
 * Frees GPU resources owned by a scene after it has been exited.
 * Keeps anything shared with the AssetManager cache, because later scenes reuse it.
 */
import { disposeObject } from "../../../Engine/Util/ThreeHelpers.js";
import { removeEmitter } from "../../vfx/ParticlePresets.js"; // #AI GEN - Prompt: clean up world VFX emitters on scene exit
import { updateAreaReverb } from "../../audio/AreaReverb.js"; // AIGEN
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

    // #AI GEN - Prompt: dispose world fog gates and ambient particle emitters before tearing down the scene
    scene.areaAmbience?.stop(); // AIGEN: stop the area ambience loops
    scene.areaAmbience = null;
    updateAreaReverb(null); // AIGEN: no reverb in a scene without the Lower Kingdom
    scene.areaBanner?.destroy(); // AIGEN: remove the area name banner
    scene.areaBanner = null;
    scene.tutorialMessages?.destroy(); // AIGEN: remove the tutorial messages
    scene.tutorialMessages = null;
    scene.mechanisms?.destroy(); // AIGEN: remove the levers and shortcut gates
    scene.mechanisms = null;
    for (const ladder of scene.ladders ?? []) ladder.destroy(); // AIGEN
    scene.ladders = [];
    if (scene.fogGates) {
        for (const gate of Object.values(scene.fogGates)) gate?.destroy?.();
        scene.fogGates = {};
    }
    if (Array.isArray(scene.waterSurfaces)) {
        for (const water of scene.waterSurfaces) water?.destroy?.();
        scene.waterSurfaces = [];
    }
    if (Array.isArray(scene.vfxEmitters)) {
        for (const emitter of scene.vfxEmitters) removeEmitter(emitter);
        scene.vfxEmitters = [];
    }

    const skip = await collectCachedResources();
    // AIGEN: dissolve materials that were prepared for deaths that never came (prepareCombatMaterial)
    scene.root.traverse((child) => child.userData.combatReady?.forEach((material) => material.dispose()));
    disposeObject(scene.root, { skip });
    // Environment.clear() already detached the lights, so the traversal above can't reach them
    for (const light of scene.environment?.lights ?? []) light.dispose?.();

    if (game.Scene.scenes.get(scene.name) === scene) game.Scene.removeScene(scene.name);

    const { geometries, textures } = game.renderer.info.memory;
    console.log(`[SceneCleanup] left "${scene.name}": ${geometries} geometries, ${textures} textures remain`);
}
