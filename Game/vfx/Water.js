/** AIGEN
 * prompt 1: the river, the waterfalls and the ponds of the new map move like real water
 * prompt 2: rings spread from every step in the water (WaterSplashes.js starts them)
 * - Keeps the material from Blender and changes only its shader, so its colours and texture stay
 * - The texture runs against V in Blender, so rivers and falls move along it. Ponds only ripple
 * - Small waves bend the light, so the moon glitters on them, and flat angles reflect the sky
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

// speed: how fast the picture moves, in texture lengths per second; waves: their height; foam: white streaks; banks: foam along both sides
const KINDS = Object.freeze({
    fall: Object.freeze({ speed: 0.62, waves: 0.05, foam: 1, banks: 0 }),
    river: Object.freeze({ speed: 0.2, waves: 0.035, foam: 0.12, banks: 1 }),
    ravine: Object.freeze({ speed: 0.09, waves: 0.12, foam: 0.1, banks: 0 }),
    churn: Object.freeze({ speed: 0.05, waves: 0.1, foam: 0.7, banks: 0 }),
    still: Object.freeze({ speed: 0, waves: 0.008, foam: 0, banks: 0, sky: 0.5, sat: 0.55 }),
    puddle: Object.freeze({ speed: 0, waves: 0.006, foam: 0, banks: 0, sky: 0.14, sat: 0.15 }), // AIMOD: shallow mostly-transparent stone puddles with less blue sky reflection
});

const RINGS = 12;
const RING_LIFE = 2.6; // seconds
const rings = { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) }; // x, z, when it began, strength
let nextRing = 0;

export function startRing(x, z, time, strength) {
    rings.value[nextRing].set(x, z, time, strength);
    nextRing = (nextRing + 1) % RINGS;
}

function kindOf(name) {
    if (/^waterfall/i.test(name)) return "fall";
    if (/foam/i.test(name)) return "churn";
    if (/placeholder|ravine/i.test(name)) return "ravine";
    if (/puddle/i.test(name)) return "puddle"; // AIGEN
    return /^river|stream/i.test(name) ? "river" : "still";
}

const HEAD = /* glsl */`
    uniform float uTime;
    uniform vec4 uFlow; // speed, waves, foam, banks
    uniform vec2 uTint; // x: Fresnel sky reflection mix, y: colour saturation (AIMOD)
    uniform vec3 uSkyColor;
    uniform vec4 uRings[RINGS];
    varying vec3 vWaterAt;
    float wHash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
    }
    float wNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x), mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float wRings() {
        float sum = 0.0;
        for (int i = 0; i < RINGS; i++) {
            float age = uTime - uRings[i].z;
            if (uRings[i].w <= 0.0 || age < 0.0 || age > RING_LIFE) continue;
            float x = distance(vWaterAt.xz, uRings[i].xy) - age * (1.35 - 0.22 * age); // the front of the ring, slowing down
            sum += exp(-x * x * 34.0) * cos(x * 21.0) * uRings[i].w * exp(-age * 1.3) * smoothstep(RING_LIFE, 1.8, age);
        }
        return sum;
    }
    float wWaves(vec2 run) {
        vec2 at = uFlow.x > 0.0 ? run * vec2(5.0, 9.0) : vWaterAt.xz * 1.6;
        return wNoise(at + uTime * vec2(0.31, 0.17)) * 0.6 + wNoise(at * 2.3 - uTime * vec2(0.23, 0.42)) * 0.4;
    }
`;

const COLOR = /* glsl */`
    vec2 run = vMapUv + vec2(0.0, uTime * uFlow.x);
    vec2 bend = (vec2(wNoise(run * 6.0), wNoise(run * 6.0 + 17.0)) - 0.5) * 0.12;
    vec4 water = texture2D(map, run + bend);
    vec4 deeper = texture2D(map, vMapUv * 0.73 + vec2(0.31, uTime * uFlow.x * 0.7) - bend);
    diffuseColor *= mix(water, deeper, 0.45);
    diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, uTint.y); // AIMOD: puddles stay neutral wet-stone instead of blue
    float streaks = smoothstep(uFlow.z > 0.9 ? 0.3 : 0.52, 0.8, wNoise(run * vec2(14.0, 3.0)) * 0.6 + wNoise(run * vec2(31.0, 6.0) + 5.0) * 0.4);
    float bank = uFlow.w * smoothstep(0.42, 0.72, abs(vMapUv.x) + (wNoise(run * vec2(3.0, 11.0)) - 0.5) * 0.35);
    float foam = clamp(streaks * uFlow.z + bank * (0.12 + 0.4 * streaks), 0.0, 1.0);
    float ringed = wRings();
    foam = min(foam + max(ringed, 0.0) * 0.9, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.85, 0.87, 0.86), foam);
`;

const NORMAL = /* glsl */`
    #include <normal_fragment_maps>
    {
        float height = wWaves(run) * uFlow.y * 4.0 + ringed * 0.05;
        vec3 sx = dFdx(-vViewPosition);
        vec3 sy = dFdy(-vViewPosition);
        vec3 r1 = cross(sy, normal);
        vec3 r2 = cross(normal, sx);
        float det = dot(sx, r1);
        vec3 slope = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
        float calm = 1.0 / (1.0 + length(vViewPosition) * 0.02); // far waves are smaller than a pixel and would flicker
        normal = normalize(abs(det) * normal - slope * calm);
    }
`;

const SKY = /* glsl */`
    float flat_ = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 4.0);
    outgoingLight = mix(outgoingLight, uSkyColor, flat_ * uTint.x * (1.0 - foam)); // AIMOD: subtler sky reflection on shallow indoor puddles
    #include <opaque_fragment>
`;

/** Gives a water mesh its movement. `fog` is the scene's fog colour, shared, so the reflection follows it. */
export function makeWaterFlow(mesh, fog) {
    const kind = KINDS[kindOf(mesh.name)];
    const material = mesh.material.clone(); // each kind has its own speed
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = game.Render?.uniforms.uTime ?? { value: 0 };
        shader.uniforms.uFlow = { value: new THREE.Vector4(kind.speed, kind.waves, kind.foam, kind.banks) };
        shader.uniforms.uTint = { value: new THREE.Vector2(kind.sky ?? (kind.foam > 0.9 ? 0.15 : 0.5), kind.sat ?? 0.55) }; // AIMOD
        shader.uniforms.uRings = rings;
        shader.uniforms.uSkyColor = { value: fog };
        shader.vertexShader = shader.vertexShader
            .replace("#include <common>", "#include <common>\nvarying vec3 vWaterAt;")
            .replace("#include <project_vertex>", "#include <project_vertex>\nvWaterAt = (modelMatrix * vec4(transformed, 1.0)).xyz;");
        shader.fragmentShader = shader.fragmentShader
            .replace("#include <common>", `#include <common>\n#define RINGS ${RINGS}\n#define RING_LIFE ${RING_LIFE.toFixed(1)}\n${HEAD}`)
            .replace("#include <map_fragment>", COLOR)
            .replace("#include <normal_fragment_maps>", NORMAL)
            .replace("#include <opaque_fragment>", SKY);
    };
    material.customProgramCacheKey = () => "flowingWater";
    mesh.material = material;
    mesh.userData.water = kindOf(mesh.name);
}

/** Water of the new map: any see-through material with "water" in its name. */
export function isWater(mesh) {
    return Boolean(mesh.material?.transparent && mesh.material.map && /water/i.test(mesh.material.name));
}
