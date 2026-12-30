/** AIGEN
 * prompt 1: fix the heavy lag after traveling from the greybox to the forest
 * prompt 2: fix the lag spike when an enemy dies: also compile the dissolve shader of weapons, shields and the player
 * - three.js compiles a shader when something is first drawn, so everything that came into view after arriving froze the game for up to a second
 * - This compiles the shaders of the whole scene behind the loading screen, also of what is hidden or behind the player. The driver does them side by side
 * prompt 3: no stutter at the first switch to the item in a hand's other slot
 * - Call it once the scene has been entered, because the shaders depend on the scene's lights
 */
import * as THREE from "three";
import { game } from "../Game.js";
import { prepareCombatMaterial } from "../../vfx/ShaderPresets.js";
import { prepareSeeThrough } from "../../vfx/SeeThrough.js"; // AIGEN
import { prewarmTrails } from "../../vfx/WeaponTrail.js"; // AIGEN
import Bolt from "../../combat/Bolt.js"; // AIGEN

const GIVE_UP = 20000; // ms; the game starts anyway, and compiles the rest as it did before

export async function warmUpShaders(scene, player) {
    const enemies = scene.enemies ?? [];
    await Promise.all(enemies.map((enemy) => enemy.gearLoaded)); // their weapons and shields
    // AIGEN: what is on standby hangs on the player while compiling, so it gets his see-through and dissolve shaders too
    const standby = Object.values(player?.inventory?.hands ?? {}).map(({ slots, active }) => slots[1 - active]).filter(Boolean);
    const spare = (await Promise.all(standby.map((item) => item.preload()))).filter((model) => model && !model.parent);
    if (player?.model) for (const model of spare) player.model.root.add(model);
    const { renderer, Render } = game;
    prewarmTrails(scene.root); // AIGEN: prompt: no stutter at the first weapon trail
    Bolt.prewarm(scene.root); // AIGEN: prompt: nor at the first shot
    if (player?.model) prepareSeeThrough(player); // AIGEN: prompt: no stutter the first time he fades near a wall
    const before = renderer.getRenderTarget();
    // the shaders also depend on what they draw to: with post-processing the scene goes to a buffer first, not to the screen
    const buffer = Render.hasActiveEffects() ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
    const uploadTarget = buffer ?? new THREE.WebGLRenderTarget(1, 1); // AIGEN: 1x1 target for pre-uploading hidden area geometry/textures
    let ready;
    try {
        renderer.setRenderTarget(buffer);
        const alive = renderer.compileAsync(scene.root, scene.camera.root);
        const restore = [...enemies, player].filter((target) => target?.model).map(prepareCombatMaterial);
        try {
            ready = Promise.all([alive, renderer.compileAsync(scene.root, scene.camera.root)]);
        } finally {
            for (const putBack of restore) putBack();
        }
    } catch (err) {
        console.warn("[ShaderWarmup] failed:", err);
        return;
    } finally {
        for (const model of spare) model.removeFromParent(); // AIGEN
        renderer.setRenderTarget(before);
    }
    await Promise.race([ready, new Promise((resolve) => setTimeout(resolve, GIVE_UP))]);

    // AIGEN: prompt: pre-upload hidden area groups and meshes to the GPU behind the loading screen so entering an area never freezes
    const uploadRoots = [scene.surfaceVisualRoot, scene.lowerVisualRoot, ...(scene.areaGroups ?? [])].filter(Boolean);
    if (uploadRoots.length > 0 && scene.camera?.root) {
        const saved = [];
        const seen = new Set();
        for (const root of uploadRoots) {
            if (!seen.has(root)) {
                seen.add(root);
                saved.push({ obj: root, visible: root.visible, frustumCulled: root.frustumCulled });
                root.visible = true;
            }
            root.traverse((child) => {
                if (seen.has(child)) return;
                seen.add(child);
                saved.push({ obj: child, visible: child.visible, frustumCulled: child.frustumCulled });
                if (child.isMesh) child.frustumCulled = false;
            });
        }
        try {
            renderer.setRenderTarget(uploadTarget);
            renderer.render(scene.root, scene.camera.root);
        } catch (err) {
            console.warn("[ShaderWarmup] pre-upload pass failed:", err);
        } finally {
            for (const entry of saved) {
                entry.obj.visible = entry.visible;
                entry.obj.frustumCulled = entry.frustumCulled;
            }
            renderer.setRenderTarget(before);
        }
    }

    if (uploadTarget !== buffer) uploadTarget.dispose();
    buffer?.dispose();
}
