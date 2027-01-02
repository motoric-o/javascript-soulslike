/** AIGEN
 * Reusable shader VFX presets built on Engine ShaderLibrary (three-custom-shader-material):
 * - hitFlash: white flash on hit, tweened with gsap
 * - setDissolveProgress / resetDissolve: noise dissolve with a glowing white edge, driven by the enemy's death timeline
 * - fogGateWall: animated mist wall plane + fogMist particles for Fog Gates, with dissolve-on-victory
 * - Shader materials copy the original textures so enemies keep their look
 */
import * as THREE from "three";
import { gsap } from "gsap";
import ShaderLibrary from "../../Engine/Rendering/ShaderLibrary.js";
import { game } from "../scripts/Game.js";
import { fogMist, removeEmitter } from "./ParticlePresets.js";
import { SEE_THROUGH_GLSL } from "./SeeThrough.js"; // AIGEN
import { MAP } from "../maps/index.js"; // AIGEN
import { DISTANCE_FADE_GLSL, ENEMY_FADE } from "./DistanceFade.js"; // AIGEN
import { RIM_HEAD, rim } from "./RimLight.js"; // AIGEN

/** AIGEN
 * prompt: shared 3D value noise used by the dissolve and fog wall shaders
 */
const NOISE_GLSL = `
    float vfxHash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
    }
    float vfxNoise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
            mix(mix(vfxHash31(i), vfxHash31(i + vec3(1,0,0)), f.x),
                mix(vfxHash31(i + vec3(0,1,0)), vfxHash31(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(vfxHash31(i + vec3(0,0,1)), vfxHash31(i + vec3(1,0,1)), f.x),
                mix(vfxHash31(i + vec3(0,1,1)), vfxHash31(i + vec3(1,1,1)), f.x), f.y),
            f.z
        );
    }
`;

const COMBAT_VERTEX = `
    varying vec3 vVfxLocalPos;
    void main() {
        vVfxLocalPos = position;
    }
`;

/** AIGEN
 * prompt: combine ShaderLibrary.dissolve and ShaderLibrary.hitFlash into one fragment so an enemy needs a single material for both
 */
const COMBAT_FRAGMENT = `
    uniform float uFlash;
    uniform vec3 uFlashColor;
    uniform float uProgress;
    uniform vec3 uEdgeColor;
    uniform float uEdgeWidth;
    uniform float uNoiseScale;
    uniform float uSeeThrough;
    uniform vec2 uFade;
    varying vec3 vVfxLocalPos;
    ${NOISE_GLSL}
    ${RIM_HEAD}
    void main() {
        ${SEE_THROUGH_GLSL}
        ${DISTANCE_FADE_GLSL}
        #ifndef FLAT_SHADED
            csm_Emissive += rimLight(normalize(vNormal), normalize(vViewPosition)); // AIGEN: prompt: a thin moonlit edge on the enemies
        #endif
        if (uProgress > 0.0) {
            // AIMOD: two octaves, gently stretched, so pieces vanish at all different times. Clamping hard put
            // the last chunk of the body on one value, so it lit up together and vanished at once.
            float raw = vfxNoise3(vVfxLocalPos * uNoiseScale) * 0.65 + vfxNoise3(vVfxLocalPos * uNoiseScale * 2.3 + 7.1) * 0.35;
            float n = clamp((raw - 0.1) / 0.8, 0.0, 1.0);
            if (n < uProgress) discard;
            float edge = 1.0 - smoothstep(uProgress, uProgress + uEdgeWidth, n);
            // AIMOD: the white edge dims over the last quarter instead of flaring before the end
            float glow = edge * (1.0 - smoothstep(0.7, 1.0, uProgress));
            csm_DiffuseColor.rgb = mix(csm_DiffuseColor.rgb, uEdgeColor, glow);
            csm_Emissive += uEdgeColor * glow * 1.2;
        }
        float f = clamp(uFlash, 0.0, 1.0);
        csm_DiffuseColor.rgb = mix(csm_DiffuseColor.rgb, uFlashColor, f * 0.6);
        csm_Emissive += uFlashColor * f * 1.2;
    }
`;

const COPY_KEYS = [
    "map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "aoMapIntensity",
    "emissiveMap", "emissiveIntensity", "alphaMap", "roughness", "metalness",
    "alphaTest", "transparent", "opacity", "side", "flatShading", "vertexColors",
];

/** AIGEN
 * prompt: copy textures and surface settings from the original material so the shader material looks the same
 */
function copyLook(from, to) {
    for (const key of COPY_KEYS) {
        if (from[key] !== undefined && to[key] !== undefined) to[key] = from[key];
    }
    if (from.color && to.color) to.color.copy(from.color);
    if (from.emissive && to.emissive) to.emissive.copy(from.emissive);
    if (from.normalScale && to.normalScale) to.normalScale.copy(from.normalScale);
    to.name = from.name;
    to.needsUpdate = true;
    return to;
}

/** AIGEN
 * prompt: resolve the Object3D root from an Enemy, a GameObject or a plain Object3D
 */
function rootOf(target) {
    return target?.model?.root ?? target?.root ?? target;
}

/** AIGEN
 * prompt 1: swap an enemy's materials once for a flash + dissolve shader material that keeps the original textures, with shared uniforms driving every mesh
 * prompt 2: white dissolve edge; can run again to convert meshes attached later (weapons), skipping ones already converted
 * prompt 3: the player stays see-through near a wall with this material too
 */
export function ensureCombatMaterial(target, { flashColor = 0xffffff, edgeColor = 0xf2f4f8, edgeWidth = 0.06 } = {}) {
    const holder = target?.model ? target : rootOf(target);
    const shared = holder._vfxUniforms ?? {
        uFlash: { value: 0 },
        uFlashColor: { value: new THREE.Color(flashColor) },
        uProgress: { value: 0 },
        uEdgeColor: { value: new THREE.Color(edgeColor) },
        uEdgeWidth: { value: edgeWidth },
        uSeeThrough: holder.seeThrough ?? { value: 1 }, // only the player has one
        uFade: { value: new THREE.Vector2(...(MAP.isV2 && holder.ai && !holder.config?.isBoss ? ENEMY_FADE : [0, 0])) }, // AIGEN: prompt: enemies get see-through far away
        ...rim, // AIGEN: the same values for everybody
    };

    rootOf(target)?.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const current = Array.isArray(child.material) ? child.material[0] : child.material;
        if (current?.userData?.combatVfx) return;
        if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
        const size = child.geometry.boundingBox.getSize(new THREE.Vector3());
        const noiseScale = 6.0 / Math.max(size.x, size.y, size.z, 0.0001);
        const list = Array.isArray(child.material) ? child.material : [child.material];
        const ready = child.userData.combatReady; // AIGEN: made and compiled by prepareCombatMaterial()
        delete child.userData.combatReady;
        const next = list.map((orig, i) => copyLook(orig, ready?.[i] ?? ShaderLibrary.create(game?.Render, { // AIMOD
            baseMaterial: THREE.MeshStandardMaterial,
            uniforms: { ...shared, uNoiseScale: { value: noiseScale } },
            vertexShader: COMBAT_VERTEX,
            fragmentShader: COMBAT_FRAGMENT,
        })));
        for (const m of next) m.userData.combatVfx = true;
        child.material = Array.isArray(child.material) ? next : next[0];
    });

    holder._vfxUniforms = shared;
    return shared;
}

/** AIGEN
 * prompt: killing an enemy froze the game, because its weapon got the dissolve shader only as it died; have it compiled while loading
 * - Puts the combat material on every mesh that doesn't have it yet, so the caller can compile it. The returned function puts the old look back
 * - The materials stay with their meshes, and ensureCombatMaterial() takes them at the death
 */
export function prepareCombatMaterial(target) {
    const before = [];
    rootOf(target)?.traverse((child) => {
        const first = Array.isArray(child.material) ? child.material[0] : child.material;
        if (child.isMesh && first && !first.userData?.combatVfx) before.push([child, child.material]);
    });
    ensureCombatMaterial(target);
    return () => {
        for (const [child, material] of before) {
            child.userData.combatReady = Array.isArray(child.material) ? child.material : [child.material];
            child.material = material;
        }
    };
}

/** AIGEN
 * prompt: ShaderLibrary.hitFlash-style white flash on hit that tweens back to 0 with gsap
 */
export function hitFlash(target, { duration = 0.14, strength = 1.0, color } = {}) {
    const u = ensureCombatMaterial(target);
    if (color !== undefined) u.uFlashColor.value.set(color);
    gsap.killTweensOf(u.uFlash);
    u.uFlash.value = strength;
    gsap.to(u.uFlash, { value: 0, duration, ease: "power2.out" });
}

/** AIGEN
 * prompt: drive the enemy death dissolve from the game-time death timeline instead of a wall-clock gsap tween, so it never ends early
 * 0 = whole, 1 = gone. Enemy._updateDeath() calls this every tick.
 */
export function setDissolveProgress(target, value) {
    const u = ensureCombatMaterial(target);
    gsap.killTweensOf(u.uProgress);
    u.uProgress.value = THREE.MathUtils.clamp(value, 0, 1.2); // AIMOD: past 1 + edge width, every piece is gone
}

/** AIGEN
 * prompt: clear dissolve and flash so a respawned enemy is fully visible again
 */
export function resetDissolve(target) {
    const holder = target?.model ? target : rootOf(target);
    const u = holder?._vfxUniforms;
    if (!u) return;
    gsap.killTweensOf(u.uProgress);
    gsap.killTweensOf(u.uFlash);
    u.uProgress.value = 0;
    u.uFlash.value = 0;
}

const FOG_VERTEX = `
    varying vec2 vVfxUv;
    void main() {
        vVfxUv = uv;
    }
`;

/** AIGEN
 * prompt: two-layer scrolling fbm mist with soft faded edges for the Fog Gate wall
 */
const FOG_FRAGMENT = `
    uniform float uTime;
    uniform vec3 uColor;
    uniform float uOpacity;
    uniform float uSpeed;
    uniform float uArched;
    varying vec2 vVfxUv;
    ${NOISE_GLSL}
    float vfxFbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
            v += a * vfxNoise3(p);
            p *= 2.03;
            a *= 0.5;
        }
        return v;
    }
    void main() {
        vec2 uv = vVfxUv;
        float t = uTime * uSpeed;
        float n = vfxFbm(vec3(uv.x * 3.0, uv.y * 2.0 - t, t * 0.35));
        float n2 = vfxFbm(vec3(uv.x * 6.0 + 4.0, uv.y * 4.0 - t * 1.6, t * 0.5));
        float mist = smoothstep(0.25, 0.85, n * 0.7 + n2 * 0.5);
        float dx = (uv.x - 0.5) * 2.0;
        float archCeiling = mix(1.0, 0.58 + 0.42 * sqrt(max(0.0, 1.0 - dx * dx)), uArched);
        float topEdge = smoothstep(archCeiling, archCeiling - 0.1, uv.y);
        float edges = smoothstep(0.0, 0.03, uv.x) * smoothstep(1.0, 0.97, uv.x)
                    * smoothstep(0.0, 0.03, uv.y) * topEdge;
        vec3 col = uColor * (0.68 + mist * 0.85);
        // AIMOD: the wall is opaque: the mist changes brightness, not see-through-ness (soft edges and arch kept)
        csm_DiffuseColor = vec4(col, clamp((0.94 + mist * 0.06) * uOpacity * edges, 0.0, 1.0));
    }
`;

/** AIGEN
 * prompt: transparent double-sided fog wall material via ShaderLibrary.create, animated by the shared RenderManager uTime
 */
export function fogGateWallMaterial({ color = 0xb8c4d6, opacity = 1.0, speed = 0.35, arched = false } = {}) { // AIMOD: opaque by default
    const uniforms = {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
        uSpeed: { value: speed },
        uArched: { value: arched ? 1.0 : 0.0 },
    };
    const material = ShaderLibrary.create(game?.Render, {
        baseMaterial: THREE.MeshBasicMaterial,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms,
        vertexShader: FOG_VERTEX,
        fragmentShader: FOG_FRAGMENT,
    });
    material.userData.vfxUniforms = uniforms;
    return material;
}

/** AIGEN
 * prompt: Fog Gate mist wall (shader plane + fogMist emitter) with setOpacity, dissolve-on-victory and destroy controls
 */
export function fogGateWall(scene, position, { width = 5, height = 4, yaw = 0, mist = true, ...materialOptions } = {}) {
    const pos = Array.isArray(position) ? new THREE.Vector3(...position) : position.clone();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 1, 1), fogGateWallMaterial(materialOptions));
    mesh.position.set(pos.x, pos.y + height / 2, pos.z);
    mesh.rotation.y = yaw;
    mesh.renderOrder = 10;
    scene.root.add(mesh);

    // #AI GEN - Prompt: keep fogMist tight to the base of the Fog Gate instead of scattering 4m out onto the bridge
    const mistEmitter = mist
        ? fogMist(scene, new THREE.Vector3(pos.x, pos.y + 0.35, pos.z), {
            spawnRadius: Math.min(width * 0.15, 1.1),
            spread: 0.35,
            lifetimeMin: 1.2,
            lifetimeMax: 2.0,
            size: 0.65,
            opacity: 0.25,
        })
        : null;

    return {
        mesh,
        mist: mistEmitter,
        setOpacity(value) {
            mesh.material.userData.vfxUniforms.uOpacity.value = value;
        },
        dissolve(duration = 1.2) {
            if (mistEmitter) mistEmitter.stop();
            return gsap.to(mesh.material.userData.vfxUniforms.uOpacity, {
                value: 0,
                duration,
                onComplete: () => this.destroy(),
            });
        },
        destroy() {
            mesh.removeFromParent();
            mesh.geometry.dispose();
            mesh.material.dispose();
            removeEmitter(mistEmitter);
        },
    };
}

/** AIMOD
 * prompt 1: Build a subdivided octagonal water surface geometry in the XZ plane matching the C05 stone basin orientation (vertices at 0, 45, 90... deg)
 * prompt 2: generalize sides parameter so the same builder also creates the 16-sided upper fountain bowl surface
 */
function buildOctagonalWaterGeometry(circumradius = 2.28, radialRings = 14, segsPerSide = 4, sides = 8) {
    const ringVerts = sides * segsPerSide;
    const positions = [0, 0, 0];
    const normals = [0, 1, 0];
    const uvs = [0.5, 0.5];

    const corners = [];
    for (let s = 0; s < sides; s++) {
        const a = (s * Math.PI * 2) / sides;
        corners.push([Math.cos(a) * circumradius, Math.sin(a) * circumradius]);
    }

    for (let r = 1; r <= radialRings; r++) {
        const tRing = r / radialRings;
        for (let s = 0; s < sides; s++) {
            const c0 = corners[s];
            const c1 = corners[(s + 1) % sides];
            for (let k = 0; k < segsPerSide; k++) {
                const tEdge = k / segsPerSide;
                const x = (c0[0] + (c1[0] - c0[0]) * tEdge) * tRing;
                const z = (c0[1] + (c1[1] - c0[1]) * tEdge) * tRing;
                positions.push(x, 0, z);
                normals.push(0, 1, 0);
                uvs.push(0.5 + x / (circumradius * 2), 0.5 + z / (circumradius * 2));
            }
        }
    }

    const indices = [];
    // Inner fan
    for (let i = 0; i < ringVerts; i++) {
        const next = (i + 1) % ringVerts;
        indices.push(0, 1 + next, 1 + i);
    }
    // Concentric quads
    for (let r = 1; r < radialRings; r++) {
        const innerStart = 1 + (r - 1) * ringVerts;
        const outerStart = 1 + r * ringVerts;
        for (let i = 0; i < ringVerts; i++) {
            const next = (i + 1) % ringVerts;
            const a = innerStart + i;
            const b = innerStart + next;
            const c = outerStart + i;
            const d = outerStart + next;
            indices.push(a, b, d, a, d, c);
        }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
    return geom;
}

/** AIGEN
 * prompt: Build continuous tapered parabolic water arc tubes for the 4 upper column spouts and 4 lower bowl overflows of the Fountain of the Four Springs
 */
function buildFountainArcsGeometry(specs, lengthSegs = 18, radialSegs = 8) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ];
    let vertOffset = 0;

    for (const spec of specs) {
        const { rStart, yStart, rEnd, yEnd, arcLift, radStart, radEnd } = spec;
        for (const [dx, dz] of dirs) {
            // Side vector perpendicular to the radial direction in XZ
            const sx = -dz;
            const sz = dx;
            const pts = [];
            for (let i = 0; i <= lengthSegs; i++) {
                const t = i / lengthSegs;
                const r = rStart + (rEnd - rStart) * t;
                // Parabolic arch: lifts smoothly then accelerates downward under gravity
                const y = yStart + (yEnd - yStart) * (t * t) + arcLift * 4.0 * t * (1.0 - t) * (1.0 - 0.35 * t);
                pts.push(new THREE.Vector3(dx * r, y, dz * r));
            }
            for (let i = 0; i <= lengthSegs; i++) {
                const t = i / lengthSegs;
                const p = pts[i];
                const prev = pts[Math.max(0, i - 1)];
                const next = pts[Math.min(lengthSegs, i + 1)];
                const tang = next.clone().sub(prev).normalize();
                const side = new THREE.Vector3(sx, 0, sz);
                const up = new THREE.Vector3().crossVectors(side, tang).normalize();
                const rad = radStart + (radEnd - radStart) * t;
                for (let j = 0; j <= radialSegs; j++) {
                    const a = (j / radialSegs) * Math.PI * 2;
                    const ca = Math.cos(a);
                    const sa = Math.sin(a);
                    const nx = side.x * ca + up.x * sa;
                    const ny = side.y * ca + up.y * sa;
                    const nz = side.z * ca + up.z * sa;
                    positions.push(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad);
                    normals.push(nx, ny, nz);
                    uvs.push(j / radialSegs, t);
                }
            }
            const ringStride = radialSegs + 1;
            for (let i = 0; i < lengthSegs; i++) {
                for (let j = 0; j < radialSegs; j++) {
                    const a = vertOffset + i * ringStride + j;
                    const b = a + 1;
                    const c = a + ringStride;
                    const d = c + 1;
                    indices.push(a, c, b, b, c, d);
                }
            }
            vertOffset += (lengthSegs + 1) * ringStride;
        }
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeBoundingBox();
    geom.computeBoundingSphere();
    return geom;
}

const FOUNTAIN_STREAM_VERTEX = /* glsl */`
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;

    void main() {
        vUv = uv;
        vec3 p = position;
        // Subtle organic wobble that grows as the stream falls
        float flutter = sin(uv.y * 14.0 - uTime * 9.5) * 0.008 * uv.y;
        p += normal * flutter;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
    }
`;

const FOUNTAIN_STREAM_FRAGMENT = /* glsl */`
    uniform float uTime;
    uniform vec3 uWaterColor;
    uniform vec3 uFoamColor;
    varying vec2 vUv;
    varying vec3 vNormalW;
    varying vec3 vWorldPos;
    ${NOISE_GLSL}

    void main() {
        float t = uTime;
        // Fast downward-flowing water streaks along V (matching Water.js waterfall style)
        float n1 = vfxNoise3(vec3(vUv.x * 7.0, vUv.y * 4.5 - t * 3.4, t * 0.6));
        float n2 = vfxNoise3(vec3(vUv.x * 13.0 + 3.1, vUv.y * 8.0 - t * 4.8, t * 0.9));
        float streaks = smoothstep(0.32, 0.82, n1 * 0.6 + n2 * 0.4);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormalW), V)), 0.0, 1.0), 2.2);

        // Soft fade at spout entry and landing splash
        float ends = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
        float foam = clamp(streaks * 0.72 + fresnel * 0.35 + smoothstep(0.75, 1.0, vUv.y) * 0.3, 0.0, 1.0);
        vec3 col = mix(uWaterColor, uFoamColor, foam * 0.75);
        float alpha = (0.36 + streaks * 0.38 + fresnel * 0.18) * ends;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.85));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

// AIMOD: prompt: align fountainWater ripples and normals with Forest moonlit water (Water.js) and configurable impact radius
const FOUNTAIN_WATER_VERTEX = `
    uniform float uTime;
    uniform float uRadius;
    uniform float uImpactRadius;
    uniform float uWaveHeight;
    uniform float uWaveSpeed;
    varying vec3 vWaterLocal;
    varying vec3 vWaterWorld;
    varying float vRippleCrest;

    float fountainHeight(vec2 p, float t) {
        float r = length(p);
        float edgeDamp = 1.0 - smoothstep(uRadius * 0.72, uRadius * 0.98, r);
        float radial = sin(r * 10.5 - t * 3.1) * 0.48;
        float crossW = sin(p.x * 4.4 + t * 1.7) * cos(p.y * 4.4 - t * 1.4) * 0.32;
        float d1 = length(p - vec2(uImpactRadius, 0.0));
        float d2 = length(p - vec2(-uImpactRadius, 0.0));
        float d3 = length(p - vec2(0.0, uImpactRadius));
        float d4 = length(p - vec2(0.0, -uImpactRadius));
        float impacts =
            sin(d1 * 20.0 - t * 5.4) * exp(-d1 * 2.5) +
            sin(d2 * 20.0 - t * 5.4) * exp(-d2 * 2.5) +
            sin(d3 * 20.0 - t * 5.4) * exp(-d3 * 2.5) +
            sin(d4 * 20.0 - t * 5.4) * exp(-d4 * 2.5);
        return (radial + crossW + impacts * 0.55) * uWaveHeight * edgeDamp;
    }

    void main() {
        float t = uTime * uWaveSpeed;
        vec2 p = position.xz;
        float h = fountainHeight(p, t);
        float eps = 0.05;
        float hx = fountainHeight(p + vec2(eps, 0.0), t);
        float hz = fountainHeight(p + vec2(0.0, eps), t);

        csm_Position.y += h;
        csm_Normal = normalize(vec3(-(hx - h) / eps, 1.0, -(hz - h) / eps));
        vWaterLocal = position;
        vWaterWorld = (modelMatrix * vec4(csm_Position, 1.0)).xyz;
        vRippleCrest = clamp(h / max(uWaveHeight, 0.001) * 0.5 + 0.5, 0.0, 1.0);
    }
`;

// AIMOD: prompt: match Forest moonlit water palette (deep slate-blue, Fresnel night sky reflection, crisp impact foam, restrained emissive)
const FOUNTAIN_WATER_FRAGMENT = `
    uniform float uTime;
    uniform float uRadius;
    uniform float uImpactRadius;
    uniform float uWaveSpeed;
    uniform vec3 uDeepColor;
    uniform vec3 uShallowColor;
    uniform vec3 uFoamColor;
    uniform vec3 uSkyColor;
    uniform float uOpacity;
    varying vec3 vWaterLocal;
    varying vec3 vWaterWorld;
    varying float vRippleCrest;
    ${NOISE_GLSL}

    void main() {
        vec2 p = vWaterLocal.xz;
        float r = length(p);
        float t = uTime * uWaveSpeed;

        // Animated moonlit caustic shimmer & fine surface ripples
        float n1 = vfxNoise3(vec3(p * 2.6, t * 0.72));
        float n2 = vfxNoise3(vec3(p * 5.6 + vec2(t * 0.38, -t * 0.31), t * 0.95));
        float caustic = smoothstep(0.45, 0.88, n1 * 0.58 + n2 * 0.42);

        // Foam around central column, 4 spring impact spots, and stone basin edge
        float centerFoam = (1.0 - smoothstep(uRadius * 0.19, uRadius * 0.34, r)) * (0.4 + 0.6 * n2);
        float edgeFoam = smoothstep(uRadius * 0.82, uRadius * 0.97, r) * (0.35 + 0.65 * n1);
        float impactDist = min(
            min(length(p - vec2(uImpactRadius, 0.0)), length(p - vec2(-uImpactRadius, 0.0))),
            min(length(p - vec2(0.0, uImpactRadius)), length(p - vec2(0.0, -uImpactRadius)))
        );
        float impactRing = (1.0 - smoothstep(0.05, 0.42, impactDist)) * (0.55 + 0.45 * sin(impactDist * 26.0 - t * 6.5));
        float impactCore = 1.0 - smoothstep(0.04, 0.18, impactDist);

        // Fresnel night-sky reflection matching Forest Water.js
        vec3 V = normalize(cameraPosition - vWaterWorld);
        float fresnel = pow(1.0 - clamp(abs(V.y), 0.0, 1.0), 3.2);

        float shallowMix = clamp(vRippleCrest * 0.55 + caustic * 0.45, 0.0, 1.0);
        vec3 col = mix(uDeepColor, uShallowColor, shallowMix);
        col = mix(col, uSkyColor, fresnel * 0.52);

        float foam = clamp(centerFoam * 0.42 + edgeFoam * 0.35 + impactRing * 0.72 + impactCore * 0.65 + smoothstep(0.78, 1.0, vRippleCrest) * 0.18, 0.0, 1.0);
        col = mix(col, uFoamColor, foam * 0.78);

        float alpha = clamp(uOpacity + foam * 0.16 + fresnel * 0.08, 0.0, 0.96);
        csm_DiffuseColor = vec4(col, alpha);
        csm_Emissive += mix(uShallowColor, uFoamColor, foam) * (0.04 + caustic * 0.06 + impactRing * 0.10 + impactCore * 0.08);
    }
`;

/** AIMOD
 * prompt 1: Animated octagonal water surface for C05 Fountain of the four springs driven by shared RenderManager uTime
 * prompt 2: harmonize palette with Forest moonlit water, add upper bowl surface and 8 continuous parabolic stream arcs
 */
export function fountainWater(
    scene,
    position,
    {
        circumradius = 2.28,
        waveHeight = 0.024,
        waveSpeed = 1.0,
        deepColor = 0x071320,
        shallowColor = 0x1c3a54,
        foamColor = 0xd2e2f2,
        skyColor = 0x355078,
        opacity = 0.78,
        upperBowl = true,
        streamArcs = true,
    } = {}
) {
    const pos = Array.isArray(position) ? new THREE.Vector3(...position) : position.clone();
    const disposables = [];
    const meshes = [];

    const makeSurface = (radius, impactRadius, yOffset, sides, hWave) => {
        const geometry = buildOctagonalWaterGeometry(radius, sides > 8 ? 10 : 14, sides > 8 ? 2 : 4, sides);
        const material = ShaderLibrary.create(game?.Render, {
            baseMaterial: THREE.MeshStandardMaterial,
            roughness: 0.12,
            metalness: 0.15,
            transparent: true,
            depthWrite: false,
            uniforms: {
                uRadius: { value: radius },
                uImpactRadius: { value: impactRadius },
                uWaveHeight: { value: hWave },
                uWaveSpeed: { value: waveSpeed },
                uDeepColor: { value: new THREE.Color(deepColor) },
                uShallowColor: { value: new THREE.Color(shallowColor) },
                uFoamColor: { value: new THREE.Color(foamColor) },
                uSkyColor: { value: new THREE.Color(skyColor) },
                uOpacity: { value: opacity },
            },
            vertexShader: FOUNTAIN_WATER_VERTEX,
            fragmentShader: FOUNTAIN_WATER_FRAGMENT,
        });
        const m = new THREE.Mesh(geometry, material);
        m.position.copy(pos);
        m.position.y += yOffset;
        m.receiveShadow = true;
        m.renderOrder = 4;
        m.updateMatrix();
        m.matrixAutoUpdate = false;
        scene.root.add(m);
        meshes.push(m);
        disposables.push(geometry, material);
        return m;
    };

    // Lower octagonal basin (WATER_C05_FOUNTAIN at Z = 0.67m above floor)
    const mesh = makeSurface(circumradius, 1.55, 0, 8, waveHeight);

    // Upper 16-sided stone bowl (Z = 1.66m -> +0.99m above lower water surface)
    if (upperBowl) {
        makeSurface(0.94, 0.78, 0.99, 16, waveHeight * 0.55);
    }

    // Continuous parabolic water arcs: 4 upper spouts -> upper bowl, and 4 upper bowl overflows -> lower basin
    if (streamArcs) {
        const arcGeom = buildFountainArcsGeometry([
            // 4 upper column spouts (r=0.54, dy=1.27) pouring into upper bowl (r=0.78, dy=0.98)
            { rStart: 0.54, yStart: 1.27, rEnd: 0.78, yEnd: 0.98, arcLift: 0.06, radStart: 0.026, radEnd: 0.042 },
            // 4 main cardinal overflows from upper bowl rim (r=1.01, dy=1.02) into lower basin (r=1.55, dy=-0.02)
            { rStart: 1.01, yStart: 1.02, rEnd: 1.55, yEnd: -0.02, arcLift: 0.14, radStart: 0.038, radEnd: 0.064 },
        ]);
        const arcMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: game?.Render?.uniforms?.uTime ?? { value: 0 },
                uWaterColor: { value: new THREE.Color(0x4b7496) },
                uFoamColor: { value: new THREE.Color(foamColor) },
            },
            vertexShader: FOUNTAIN_STREAM_VERTEX,
            fragmentShader: FOUNTAIN_STREAM_FRAGMENT,
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.NormalBlending,
        });
        const arcMesh = new THREE.Mesh(arcGeom, arcMat);
        arcMesh.position.copy(pos);
        arcMesh.renderOrder = 5;
        arcMesh.updateMatrix();
        arcMesh.matrixAutoUpdate = false;
        scene.root.add(arcMesh);
        meshes.push(arcMesh);
        disposables.push(arcGeom, arcMat);
    }

    return {
        mesh,
        destroy() {
            for (const m of meshes) m.removeFromParent();
            for (const d of disposables) d.dispose();
        },
    };
}