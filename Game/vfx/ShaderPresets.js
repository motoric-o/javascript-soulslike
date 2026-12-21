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
    varying vec3 vVfxLocalPos;
    ${NOISE_GLSL}
    void main() {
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
 */
export function ensureCombatMaterial(target, { flashColor = 0xffffff, edgeColor = 0xf2f4f8, edgeWidth = 0.06 } = {}) {
    const holder = target?.model ? target : rootOf(target);
    const shared = holder._vfxUniforms ?? {
        uFlash: { value: 0 },
        uFlashColor: { value: new THREE.Color(flashColor) },
        uProgress: { value: 0 },
        uEdgeColor: { value: new THREE.Color(edgeColor) },
        uEdgeWidth: { value: edgeWidth },
    };

    rootOf(target)?.traverse((child) => {
        if (!child.isMesh || !child.material) return;
        const current = Array.isArray(child.material) ? child.material[0] : child.material;
        if (current?.userData?.combatVfx) return;
        if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
        const size = child.geometry.boundingBox.getSize(new THREE.Vector3());
        const noiseScale = 6.0 / Math.max(size.x, size.y, size.z, 0.0001);
        const list = Array.isArray(child.material) ? child.material : [child.material];
        const next = list.map((orig) => copyLook(orig, ShaderLibrary.create(game?.Render, {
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