/** AIGEN
 * prompt: World VFX for discoverable Memories placed across the world (MEMORY_1, MEMORY_C02_01, MEMORY_ECHO_L06)
 * - Matches ArenaMemories.js visual language: glowing cyan-blue spinning crystalline shards + rising luminous motes
 * - Single instanced draw call across all world Memory locations, moved entirely in the vertex shader
 * - Distance-culled per frame so it has negligible FPS impact
 */
import { MAP } from "../maps/index.js"; // AIGEN
import { ORB_FADE } from "./DistanceFade.js"; // AIGEN
import * as THREE from "three";

const CORE_SHARD = 0;
const ORBIT_SHARD = 1;
const MOTE = 2;

const ORBIT_PER_SITE = 6;
const MOTES_PER_SITE = 14;
const VIEW_DISTANCE = 48;
const VIEW_HEIGHT = 22;

const vertexShader = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    attribute float aKind;
    attribute vec3 aAnchor;
    attribute vec4 aOrbit; // angle, radius, height, phase
    attribute vec4 aSeed;
    uniform float uTime;
    uniform vec2 uFade; // AIGEN: metres from the camera: begins, gone; 0 for no fade
    varying vec2 vUv2;
    varying vec2 vTurned;
    varying float vAlpha;
    varying float vKind;

    void main() {
        float phase = aOrbit.w;
        vec3 offset;
        float size;
        float alpha;

        if (aKind < 0.5) {
            // Central focal Memory shard hovering above the marker
            offset = vec3(
                sin(uTime * 0.45 + phase) * 0.08,
                aOrbit.z + sin(uTime * 1.15 + phase) * 0.16,
                cos(uTime * 0.38 + phase) * 0.08
            );
            size = 1.05 + sin(uTime * 1.6 + phase) * 0.08;
            alpha = 0.88 + 0.12 * sin(uTime * 1.9 + phase);
        } else if (aKind < 1.5) {
            // Smaller Memory fragments drifting gently around the site
            float angle = aOrbit.x + uTime * (0.28 + aSeed.x * 0.22) * (phase > 3.1416 ? 1.0 : -1.0);
            float radius = aOrbit.y + sin(uTime * 0.7 + phase) * 0.18;
            offset = vec3(
                sin(angle) * radius,
                aOrbit.z + sin(uTime * 0.95 + phase * 1.7) * 0.24,
                cos(angle) * radius
            );
            size = 0.48 + aSeed.y * 0.28;
            alpha = 0.68 + 0.27 * sin(uTime * (1.0 + aSeed.z) + phase * 2.3);
        } else {
            // Rising luminous dust motes around the Memory
            float age = fract(uTime * (0.18 + aSeed.x * 0.14) + aSeed.y);
            float swirl = aOrbit.x + age * 2.6;
            float r = aOrbit.y * (1.0 - age * 0.35);
            offset = vec3(
                sin(swirl) * r,
                0.25 + age * 2.55,
                cos(swirl) * r
            );
            size = 0.06 + aSeed.w * 0.07;
            alpha = sin(age * 3.1416) * 0.82;
        }

        vec3 worldPos = aAnchor + offset;
        vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
        alpha *= smoothstep(0.4, 1.5, -mvPosition.z);
        // AIGEN: prompt: the floating memories get see-through far away. Each one fades as a whole
        if (uFade.y > 0.0) alpha *= 1.0 - smoothstep(uFade.x, uFade.y, length((modelViewMatrix * vec4(aAnchor, 1.0)).xyz));
        mvPosition.xy += position.xy * size;
        gl_Position = projectionMatrix * mvPosition;
        if (alpha <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);

        float lean = aKind < 0.5
            ? sin(uTime * 0.55 + phase) * 0.14
            : (aSeed.z - 0.5) * 1.1 + sin(uTime * 0.5 + phase) * 0.22;
        vUv2 = position.xy * 2.0;
        vTurned = vec2(
            vUv2.x * cos(lean) - vUv2.y * sin(lean),
            vUv2.x * sin(lean) + vUv2.y * cos(lean)
        );
        float spinSpeed = aKind < 0.5 ? 0.75 : (0.45 + aSeed.w * 0.55);
        vTurned.x /= 0.32 + 0.68 * abs(cos(uTime * spinSpeed + phase));
        vAlpha = alpha;
        vKind = aKind;
        #include <fog_vertex>
    }
`;

const fragmentShader = /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    uniform vec3 uLight;
    uniform vec3 uCore;
    varying vec2 vUv2;
    varying vec2 vTurned;
    varying float vAlpha;
    varying float vKind;

    void main() {
        float d = length(vUv2);
        if (d > 1.0) discard;

        vec3 color = uLight;
        float shape = 1.0;
        float cover = 0.0;

        if (vKind < 1.5) {
            float halo = (1.0 - d) * (1.0 - d);
            float shard = abs(vTurned.x) * 2.05 + abs(vTurned.y);
            float body = 1.0 - smoothstep(0.24, 0.35, shard);
            float edge = body * smoothstep(0.11, 0.30, shard);
            float haloBoost = vKind < 0.5 ? 0.48 : 0.34;
            color = uLight * (halo * haloBoost + body * 0.55 + edge * 0.85) + uCore * body * 0.38;
            cover = body * 0.32;
        } else {
            shape = (1.0 - d * d) * (1.0 - d * d);
            color = mix(uLight, uCore, 0.35);
        }

        float alpha = vAlpha * shape;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha * cover);
    }
`;

function buildGeometry(sites) {
    const perSite = 1 + ORBIT_PER_SITE + MOTES_PER_SITE;
    const total = sites.length * perSite;

    const kinds = new Float32Array(total);
    const anchors = new Float32Array(total * 3);
    const orbits = new Float32Array(total * 4);
    const seeds = new Float32Array(total * 4);
    for (let s = 0; s < seeds.length; s++) seeds[s] = Math.random();

    let idx = 0;
    // Draw motes first, orbiting shards second, central focal shards on top
    for (let s = 0; s < sites.length; s++) {
        const site = sites[s];
        for (let m = 0; m < MOTES_PER_SITE; m++, idx++) {
            kinds[idx] = MOTE;
            anchors.set([site.x, site.y, site.z], idx * 3);
            orbits.set([
                (m / MOTES_PER_SITE) * Math.PI * 2 + Math.random() * 0.5,
                0.25 + Math.random() * 1.15,
                0.3 + Math.random() * 1.8,
                Math.random() * Math.PI * 2,
            ], idx * 4);
        }
    }
    for (let s = 0; s < sites.length; s++) {
        const site = sites[s];
        for (let o = 0; o < ORBIT_PER_SITE; o++, idx++) {
            kinds[idx] = ORBIT_SHARD;
            anchors.set([site.x, site.y, site.z], idx * 3);
            orbits.set([
                (o / ORBIT_PER_SITE) * Math.PI * 2 + Math.random() * 0.4,
                0.6 + Math.random() * 0.85,
                0.75 + ((o * 0.618) % 1) * 1.65,
                Math.random() * Math.PI * 2,
            ], idx * 4);
        }
    }
    for (let s = 0; s < sites.length; s++) {
        const site = sites[s];
        kinds[idx] = CORE_SHARD;
        anchors.set([site.x, site.y, site.z], idx * 3);
        orbits.set([0, 0, 1.35, s * 2.1], idx * 4);
        idx++;
    }

    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute("position", plane.attributes.position);
    geometry.setAttribute("aKind", new THREE.InstancedBufferAttribute(kinds, 1));
    geometry.setAttribute("aAnchor", new THREE.InstancedBufferAttribute(anchors, 3));
    geometry.setAttribute("aOrbit", new THREE.InstancedBufferAttribute(orbits, 4));
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = total;
    return geometry;
}

export default class WorldMemories {
    /**
     * @param {GameScene} scene
     * @param {THREE.Vector3[]} sites World floor positions of Memory markers
     */
    constructor(scene, sites = []) {
        this.sites = sites.map((p) => p.clone());
        this._drawn = false;
        this._lastTime = performance.now() * 0.001;

        if (this.sites.length === 0) {
            this.mesh = null;
            return;
        }

        this.material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
                uTime: { value: 0 },
                uFade: { value: new THREE.Vector2(...(MAP.isV2 ? ORB_FADE : [0, 0])) }, // AIGEN
                uLight: { value: new THREE.Color(0x9fd0ff) },
                uCore: { value: new THREE.Color(0xffffff) },
            }]),
            fog: true,
            transparent: true,
            depthWrite: false,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
        });

        this.mesh = new THREE.Mesh(buildGeometry(this.sites), this.material);
        this.mesh.name = "WorldMemories";
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 1;
        this.mesh.onAfterRender = () => { this._drawn = true; };
        scene.root.add(this.mesh);
    }

    update(playerPos) {
        if (!this.mesh || !playerPos) return;
        const now = performance.now() * 0.001;
        const dt = Math.min(Math.max(now - this._lastTime, 0.001), 0.1);
        this._lastTime = now;
        this.material.uniforms.uTime.value += dt;

        let nearAny = false;
        for (let i = 0; i < this.sites.length; i++) {
            const site = this.sites[i];
            if (
                Math.abs(playerPos.y - site.y) < VIEW_HEIGHT
                && Math.hypot(playerPos.x - site.x, playerPos.z - site.z) < VIEW_DISTANCE
            ) {
                nearAny = true;
                break;
            }
        }
        // Render once on load so the shader compiles upfront instead of hitching on approach
        this.mesh.visible = !this._drawn || nearAny;
    }
}
