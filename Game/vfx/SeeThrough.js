/** AIGEN
 * prompt: the player gets see-through when he is close to a wall
 * - A wall behind him pushes the camera into his back, so the fade follows the distance between the camera and his body
 * - Drops pixels in a fine pattern instead of blending, so his armour never shows its insides, his shadow stays, and nothing has to be sorted
 * - His materials are copied once, because enemies with the same weapon share them. The dissolve material reads the same uniform (ShaderPresets.js)
 */
import * as THREE from "three";
import { MAP } from "../maps/index.js"; // AIGEN
import { applyRim } from "./RimLight.js"; // AIGEN

const NEAR = 0.7; // metres from the camera to his middle line: as see-through as it gets
const FAR = 1.7; // metres: solid from here on
const AIM_RATE = 30; // AIGEN: prompt: he is invisible while the player aims through his eyes; only his shadow stays
const LEAST = 0.3; // opacity at NEAR
const RATE = 10; // how fast it follows, per second
const FEET = 0.2; // his middle line, metres above his feet
const HEAD = 1.7;

/** Interleaved gradient noise: an even pattern without visible rows */
export const SEE_THROUGH_GLSL = `
    if (uSeeThrough < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uSeeThrough) discard;
`;

const patched = new WeakSet();

/** Gives his meshes the pattern, also a weapon he took out since. Call it before shaders are compiled */
export function prepareSeeThrough(player) {
    player.seeThrough ??= { value: 1 };
    const copy = (original) => {
        if (patched.has(original) || original.userData.combatVfx || !original.isMeshStandardMaterial) return original;
        const material = original.clone();
        material.onBeforeCompile = (shader) => {
            shader.uniforms.uSeeThrough = player.seeThrough;
            shader.fragmentShader = `uniform float uSeeThrough;\n${shader.fragmentShader}`
                .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${SEE_THROUGH_GLSL}`);
            if (MAP.moon) applyRim(shader); // AIGEN: prompt: a thin moonlit edge on the player
        };
        material.customProgramCacheKey = () => "seeThrough";
        patched.add(material);
        return material;
    };
    player.model.root.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        child.material = Array.isArray(child.material) ? child.material.map(copy) : copy(child.material);
    });
}

/** Every frame, after the camera has moved */
export function updateSeeThrough(player, camera, dt) {
    const feet = player.model.getPosition();
    const eye = camera.root.position;
    const y = THREE.MathUtils.clamp(eye.y, feet.y + FEET, feet.y + HEAD);
    const distance = Math.hypot(eye.x - feet.x, eye.y - y, eye.z - feet.z);
    const { aiming } = player.controls; // AIGEN
    const target = aiming ? 0 : THREE.MathUtils.lerp(LEAST, 1, THREE.MathUtils.smoothstep(distance, NEAR, FAR));
    if (target < 1) prepareSeeThrough(player);
    player.seeThrough.value = THREE.MathUtils.damp(player.seeThrough.value, target, aiming ? AIM_RATE : RATE, dt);
    if (aiming && player.seeThrough.value < 0.02) player.seeThrough.value = 0; // no stray pixels
}
