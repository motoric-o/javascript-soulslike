/** AIGEN
 * prompt: a thin moonlit edge on the player and the enemies, so they stand out from dark backgrounds
 * - Strongest on the side of the moon, faint everywhere else. One set of values for everybody
 * - It has no material of its own: the materials that characters already wear include it (SeeThrough.js, ShaderPresets.js)
 * - Only on maps with a moon; 0 where the sky is not visible
 */
import * as THREE from "three";

export const rim = {
    uRimColor: { value: new THREE.Color(0x9fc0ff) },
    uRimToward: { value: new THREE.Vector3(0, 1, 0) },
    uRimAmount: { value: 0 },
};

export const RIM_HEAD = /* glsl */`
    uniform vec3 uRimColor;
    uniform vec3 uRimToward;
    uniform float uRimAmount;
    vec3 rimLight(vec3 facing, vec3 toEye) {
        float edge = pow(1.0 - clamp(dot(facing, toEye), 0.0, 1.0), 3.5);
        float lit = 0.12 + 0.88 * smoothstep(-0.6, 0.6, dot(facing, normalize((viewMatrix * vec4(uRimToward, 0.0)).xyz)));
        return uRimColor * (edge * lit * uRimAmount);
    }
`;

/** Adds it to a standard shader inside onBeforeCompile. */
export function applyRim(shader) {
    Object.assign(shader.uniforms, rim);
    shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${RIM_HEAD}`)
        .replace("#include <opaque_fragment>", "outgoingLight += rimLight(normalize(normal), normalize(vViewPosition));\n    #include <opaque_fragment>");
}
