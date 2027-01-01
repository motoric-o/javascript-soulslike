/** AIGEN
 * prompt 1: props and characters get more see-through the farther away they are, in the same way as the player close to a wall
 * prompt 2: the floating memories did not fade; they do now, and so do Memory Echoes, item orbs and levers
 * - Drops pixels in the same fine pattern as SeeThrough.js, so nothing has to be sorted
 * - Props: the larger one is, the farther it stays. Anything above LANDMARK metres, such as trees, ruins and cliffs, never fades, so the view stays whole
 * - Enemies are gone before they fall asleep at 55 to 65 m (SLEEP in Enemy.js), so they no longer pop in and out. Bosses never fade
 * - Only on the new map
 */
import * as THREE from "three";

const LANDMARK = 8; // metres; longest side
const NEAREST = 60; // metres at which the smallest props are gone
const PER_METRE = 12; // and how much farther for every metre of size
const START = 0.6; // share of that distance at which a prop begins to fade
const SOLID = /lamp|fire|forge/i; // their light is seen from afar, so they stay too

export const ENEMY_FADE = Object.freeze([34, 50]); // metres from the camera: begins, gone
export const NPC_FADE = Object.freeze([45, 65]); // also Memory Echoes and levers
export const ORB_FADE = Object.freeze([20, 42]); // floating memories and item orbs. WorldMemories.js stops drawing at 48 m from the player
const SHADOW_END = 44; // an enemy who is nearly gone throws no shadow any more

const PATTERN = "fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))";

/** For a shader with vViewPosition. uFade: begins, gone; 0 for no fade */
export const DISTANCE_FADE_GLSL = `
    if (uFade.y > 0.0 && ${PATTERN} >= 1.0 - smoothstep(uFade.x, uFade.y, length(vViewPosition))) discard;
`;

/** The distance at which a prop of this size is gone, or 0 if it stays. */
export function fadeDistance(size, names) {
    const longest = Math.max(size.x, size.y, size.z);
    return longest > LANDMARK || SOLID.test(names) ? 0 : NEAREST + PER_METRE * longest;
}

function patch(material, key, change) {
    const before = material.onBeforeCompile;
    const beforeKey = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey() : "";
    material.onBeforeCompile = (shader, renderer) => {
        before.call(material, shader, renderer);
        change(shader);
    };
    material.customProgramCacheKey = () => `${beforeKey}|${key}`;
    return material;
}

/** A copy of a material for props whose geometry went through markFade(). */
export function fadingCopy(material) {
    const copy = material.clone();
    copy.onBeforeCompile = material.onBeforeCompile; // clone() leaves these two out
    if (Object.hasOwn(material, "customProgramCacheKey")) copy.customProgramCacheKey = material.customProgramCacheKey;
    return patch(copy, "propFade", (shader) => {
        shader.vertexShader = `attribute float aFade;\nvarying float vFade;\n${shader.vertexShader}`
            .replace("#include <project_vertex>", `#include <project_vertex>
                vFade = 1.0 - smoothstep(aFade * ${START}, aFade, length(mvPosition.xyz));
                if (vFade <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
        shader.fragmentShader = `varying float vFade;\n${shader.fragmentShader}`
            .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n    if (vFade < 0.999 && ${PATTERN} >= vFade) discard;`);
    });
}

export function markFade(geometry, distance) {
    geometry.setAttribute("aFade", new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(distance), 1));
}

/**
 * For a character or an object without the combat material of ShaderPresets.js; also takes particles.
 * @param {boolean} own its materials belong to it alone, so they are changed instead of copied
 */
export function fadeWithDistance(root, range = NPC_FADE, own = false) {
    const uFade = { value: new THREE.Vector2(...range) };
    const copy = (original) => (original.isShaderMaterial ? original : patch(own ? original : original.clone(), "farFade", (shader) => {
        shader.uniforms.uFade = uFade;
        shader.vertexShader = `varying float vFar;\n${shader.vertexShader}`
            .replace("#include <project_vertex>", "#include <project_vertex>\n    vFar = length(mvPosition.xyz);");
        shader.fragmentShader = `uniform vec2 uFade;\nvarying float vFar;\n${shader.fragmentShader}`
            .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n    if (${PATTERN} >= 1.0 - smoothstep(uFade.x, uFade.y, vFar)) discard;`);
    }));
    root.traverse((child) => {
        if (!(child.isMesh || child.isPoints) || !child.material) return;
        child.material = Array.isArray(child.material) ? child.material.map(copy) : copy(child.material);
    });
}

const eye = new THREE.Vector3();
const middle = new THREE.Vector3();

/** How solid something at this place is, from 1 to 0; for lights, which have no pixels to drop. */
export function solidAt(position, range = NPC_FADE) {
    return 1 - THREE.MathUtils.smoothstep(eye.distanceTo(position), range[0], range[1]);
}

/**
 * Every frame: groups of props that are gone aren't drawn at all, and enemies who are gone throw no shadow.
 * @param {THREE.Mesh[]} groups merged props; userData.fade is the largest distance in them
 */
export function updateDistanceFade(groups, enemies, camera) {
    camera.getWorldPosition(eye);
    for (const mesh of groups) {
        const { center, radius } = mesh.geometry.boundingSphere;
        mesh.visible = eye.distanceTo(center) - radius < mesh.userData.fade;
    }
    for (const enemy of enemies ?? []) {
        if (enemy.config?.isBoss || !enemy.model?.root) continue;
        const far = eye.distanceTo(middle.copy(enemy.model.root.position)) > SHADOW_END;
        if (far === Boolean(enemy._shadowless)) continue;
        enemy._shadowless = far;
        enemy.model.root.traverse((child) => {
            if (!child.isMesh) return;
            child.userData.castsShadow ??= child.castShadow;
            child.castShadow = !far && child.userData.castsShadow;
        });
    }
}
