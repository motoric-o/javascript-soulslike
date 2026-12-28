/** AIGEN
 * prompt 1: fix the heavy lag after traveling from the greybox to the forest
 * prompt 2: fix the lag spike when an enemy dies: also compile the dissolve shader of weapons, shields and the player
 * - three.js compiles a shader when something is first drawn, so everything that came into view after arriving froze the game for up to a second
 * - This compiles the shaders of the whole scene behind the loading screen, also of what is hidden or behind the player. The driver does them side by side
 * - Call it once the scene has been entered, because the shaders depend on the scene's lights
 */
import * as THREE from "three";
import { game } from "../Game.js";
import { prepareCombatMaterial } from "../../vfx/ShaderPresets.js";

const GIVE_UP = 20000; // ms; the game starts anyway, and compiles the rest as it did before

export async function warmUpShaders(scene, player) {
    const enemies = scene.enemies ?? [];
    await Promise.all(enemies.map((enemy) => enemy.gearLoaded)); // their weapons and shields
    const { renderer, Render } = game;
    const before = renderer.getRenderTarget();
    // the shaders also depend on what they draw to: with post-processing the scene goes to a buffer first, not to the screen
    const buffer = Render.hasActiveEffects() ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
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
        renderer.setRenderTarget(before);
        buffer?.dispose();
    }
    await Promise.race([ready, new Promise((resolve) => setTimeout(resolve, GIVE_UP))]);
}
