/** AIGEN
 * prompt: the kingdom's remaining Memories float around the final arena until the First Remnant absorbs them and takes Orin's form
 * - Small glowing fragments drift between the columns. When the boss changes form they darken and stream into him with dark trails
 * - Only reads the state of the boss fight, so it works before the boss is placed, during the fight, after a reset and after the win
 * - One draw call, moved entirely in the vertex shader; premultiplied blending, so smoke covers and glow only adds light (like WaveCloud)
 * prompt 2: a cutscene can drive the stream itself, in time with its shots (set stream, and null to give it back)
 * prompt 3: they turn red instead of purple while he absorbs them, like his sword
 */
import * as THREE from "three";
import BossEncounter from "../entities/BossEncounter.js";

const MEMORY = 0;
const MOTE = 1;
const TRAIL = 2;
const MOTES_EACH = 3;
const TRAILS_EACH = 14;

const VIEW_DISTANCE = 60; // metres; further away nothing is drawn
const VIEW_HEIGHT = 25; // the map is stacked
const FADE_IN = 2.5; // seconds to come back after a reset
const DEFAULT_CHANGE = 3; // seconds, same as BossEncounter's own default
const CHEST = 0.6; // share of the boss's height they stream into

const vertexShader = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    attribute vec2 aKind; // kind, place in the trail (0 to 1)
    attribute vec4 aHome; // angle, radius, height, phase
    attribute vec4 aSeed;
    uniform float uTime;
    uniform float uAbsorb; // 0: floating, 1: all absorbed
    uniform float uFade;
    uniform vec3 uTarget;
    varying vec2 vUv2;
    varying vec2 vTurned;
    varying float vAlpha;
    varying float vKind;
    varying float vDark;
    varying float vSeed;

    void main() {
        float kind = aKind.x;
        float phase = aHome.w;

        // floating: a slow drift around the arena
        float angle = aHome.x + uTime * 0.018 * (phase > 3.1416 ? 1.0 : 0.7);
        float radius = aHome.y + sin(uTime * 0.23 + phase) * 0.6;
        vec3 home = vec3(sin(angle) * radius, aHome.z + sin(uTime * 0.55 + phase * 2.0) * 0.35, cos(angle) * radius);

        // absorbed: each one leaves at its own moment, slowly at first, and spirals in
        float leave = fract(phase * 1.618) * 0.42;
        float lag = kind > 1.5 ? aKind.y * 0.11 : 0.0; // trail puffs are the same path, a little later
        float k = clamp((uAbsorb - leave - lag) / 0.46, 0.0, 1.0);
        float e = k * k * (1.6 - 0.6 * k);
        float swirl = e * 2.4;
        vec2 away = home.xz - uTarget.xz;
        away = vec2(away.x * cos(swirl) - away.y * sin(swirl), away.x * sin(swirl) + away.y * cos(swirl)) * (1.0 - e);
        vec3 centre = vec3(uTarget.x + away.x, mix(home.y, uTarget.y, e) + sin(k * 3.1416) * 0.9, uTarget.z + away.y);

        float arrived = smoothstep(0.93, 1.0, k);
        float dark = smoothstep(0.0, 0.3, clamp((uAbsorb - leave + 0.06) / 0.46, 0.0, 1.0));
        float size;
        float alpha;
        if (kind < 0.5) {
            size = 0.95 + aSeed.x * 0.55;
            alpha = 0.72 + 0.28 * sin(uTime * (0.8 + aSeed.y) + phase * 3.0);
        } else if (kind < 1.5) { // dust that rises around each Memory
            float age = fract(uTime * (0.12 + aSeed.x * 0.1) + aSeed.y);
            centre += vec3(sin(aSeed.z * 6.2832 + age * 2.0) * 0.35, (age - 0.4) * 1.3, cos(aSeed.z * 6.2832 + age * 2.0) * 0.35) * (1.0 - e);
            size = 0.05 + aSeed.w * 0.05;
            alpha = sin(age * 3.1416) * 0.75;
        } else {
            centre += (aSeed.xyz - 0.5) * (0.15 + aKind.y * 0.5) * (1.0 - e * 0.6);
            size = (0.34 + aSeed.w * 0.3) * (1.0 + aKind.y * 0.7);
            alpha = k <= 0.0 ? 0.0 : 0.8 * (1.0 - aKind.y * 0.8) * smoothstep(0.0, 0.12, k);
        }
        alpha *= (1.0 - arrived) * uFade;

        vec4 mvPosition = modelViewMatrix * vec4(centre, 1.0);
        alpha *= smoothstep(0.5, 1.8, -mvPosition.z); // never fills the screen when one drifts past the camera
        mvPosition.xy += position.xy * size;
        gl_Position = projectionMatrix * mvPosition;
        if (alpha <= 0.001) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);

        // the fragment seems to spin: it gets thin, then wide again
        float lean = (aSeed.z - 0.5) * 1.2 + sin(uTime * 0.4 + phase) * 0.25;
        vUv2 = position.xy * 2.0;
        vTurned = vec2(vUv2.x * cos(lean) - vUv2.y * sin(lean), vUv2.x * sin(lean) + vUv2.y * cos(lean));
        vTurned.x /= 0.28 + 0.72 * abs(cos(uTime * (0.35 + aSeed.w * 0.5) + phase));
        vAlpha = alpha;
        vKind = kind;
        vDark = dark;
        vSeed = aSeed.x * 37.0 + aSeed.w * 11.0;
        #include <fog_vertex>
    }
`;

const fragmentShader = /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    uniform vec3 uLight;
    uniform vec3 uEmber;
    uniform vec3 uSmoke;
    uniform float uTime;
    varying vec2 vUv2;
    varying vec2 vTurned;
    varying float vAlpha;
    varying float vKind;
    varying float vDark;
    varying float vSeed;

    float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
    }
    float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    void main() {
        float d = length(vUv2);
        if (d > 1.0) discard;
        vec3 light = mix(uLight, uEmber, vDark);
        vec3 color = light;
        float shape;
        float cover = 0.0; // how much it hides what is behind it

        if (vKind < 0.5) {
            float halo = (1.0 - d) * (1.0 - d);
            float shard = abs(vTurned.x) * 2.1 + abs(vTurned.y); // a long, thin diamond
            float body = 1.0 - smoothstep(0.25, 0.34, shard);
            float edge = body * smoothstep(0.12, 0.3, shard);
            color = light * (halo * 0.34 + body * 0.5 + edge * 0.75) + vec3(1.0) * body * 0.3 * (1.0 - vDark);
            shape = 1.0;
            cover = max(body * 0.35, halo * 0.8 * vDark);
        } else if (vKind < 1.5) {
            shape = 1.0 - d * d;
        } else {
            vec2 p = vUv2 * 1.7 + vSeed;
            float n = noise(p) * 0.6 + noise(p * 2.3 + uTime * 1.5) * 0.4;
            shape = smoothstep(0.0, 0.5, (1.0 - d) - (0.6 - n) * 0.7);
            color = uSmoke * (0.5 + n) + uEmber * smoothstep(0.5, 0.0, shape) * n * 0.3;
            cover = 1.0;
        }

        float alpha = vAlpha * shape;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if (vKind > 1.5) {
            #include <fog_fragment>
        }
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, alpha * cover);
    }
`;

function buildGeometry(count, { innerRadius, outerRadius, minHeight, maxHeight }) {
    const each = 1 + MOTES_EACH + TRAILS_EACH;
    const total = count * each;
    const kinds = new Float32Array(total * 2);
    const homes = new Float32Array(total * 4);
    const seeds = new Float32Array(total * 4).map(() => Math.random());
    const memories = Array.from({ length: count }, (_, i) => [
        ((i + Math.random() * 0.8) / count) * Math.PI * 2, // spread evenly, so no side looks empty
        Math.sqrt(THREE.MathUtils.lerp(innerRadius ** 2, outerRadius ** 2, Math.random())),
        THREE.MathUtils.lerp(minHeight, maxHeight, ((i * 0.618) % 1) * 0.8 + Math.random() * 0.2),
        Math.random() * Math.PI * 2,
    ]);
    let i = 0;
    // drawn in this order: smoke first, then dust, the Memories on top
    for (const [kind, copies] of [[TRAIL, TRAILS_EACH], [MOTE, MOTES_EACH], [MEMORY, 1]]) {
        for (const home of memories) {
            for (let c = 0; c < copies; c++, i++) {
                kinds.set([kind, copies > 1 ? c / (copies - 1) : 0], i * 2);
                homes.set(home, i * 4);
            }
        }
    }
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute("position", plane.attributes.position);
    geometry.setAttribute("aKind", new THREE.InstancedBufferAttribute(kinds, 2));
    geometry.setAttribute("aHome", new THREE.InstancedBufferAttribute(homes, 4));
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = total;
    return geometry;
}

export default class ArenaMemories {
    /**
     * @param {GameScene} scene
     * @param {THREE.Vector3} center Floor in the middle of the arena
     * @param {{ bossId?: string, count?: number, innerRadius?: number, outerRadius?: number, minHeight?: number, maxHeight?: number }} options
     */
    constructor(scene, center, { bossId = "final_boss", count = 40, innerRadius = 5, outerRadius = 13, minHeight = 2, maxHeight = 7.5 } = {}) {
        this.scene = scene;
        this.bossId = bossId;
        this.center = center.clone();
        this.absorbTime = 0;
        this.fade = 1;
        this.stream = null; // AIGEN: { share: 0 to 1, target: world position } while a cutscene drives it
        this._drawn = false;
        this.material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
                uTime: { value: 0 },
                uAbsorb: { value: 0 },
                uFade: { value: 1 },
                uTarget: { value: new THREE.Vector3(0, 1.8, 0) },
                uLight: { value: new THREE.Color(0x9fd0ff) },
                uEmber: { value: new THREE.Color(0xff1f1a) },
                uSmoke: { value: new THREE.Color(0x0a0405) },
            }]),
            fog: true,
            transparent: true,
            depthWrite: false,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
        });
        this.mesh = new THREE.Mesh(buildGeometry(count, { innerRadius, outerRadius, minHeight, maxHeight }), this.material);
        this.mesh.name = "ArenaMemories";
        this.mesh.position.copy(this.center);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 1;
        this.mesh.onAfterRender = () => { this._drawn = true; };
        scene.root.add(this.mesh); // freed with the rest of the scene by SceneCleanup
    }

    update(dt, playerPos) {
        const u = this.material.uniforms;
        const encounter = BossEncounter.find(this.scene, this.bossId);
        const absorbing = encounter?.state === "intermission" && encounter.formIndex === 0;
        const gone = encounter && (encounter.state === "defeated" || encounter.formIndex > 0);

        if (this.stream) { // AIGEN: a cutscene leads, whatever the fight is doing
            this.absorbTime = Math.max(this.stream.share, 1e-3); // so they come back afterwards, as after a reset
            this.fade = 1;
            u.uAbsorb.value = this.stream.share;
            u.uTarget.value.copy(this.stream.target).sub(this.center);
        } else if (absorbing) {
            const duration = encounter.def.intermission?.duration ?? DEFAULT_CHANGE;
            this.absorbTime += dt;
            u.uAbsorb.value = Math.min(1, this.absorbTime / duration);
            const boss = encounter.currentForm;
            const pos = boss.model.getPosition();
            u.uTarget.value.set(pos.x, pos.y + boss.config.height * CHEST, pos.z).sub(this.center);
        } else if (gone) {
            this.fade = 0;
        } else {
            if (this.absorbTime > 0) { // the fight was reset: they come back
                this.absorbTime = 0;
                this.fade = 0;
            }
            u.uAbsorb.value = 0;
            this.fade = Math.min(1, this.fade + dt / FADE_IN);
        }
        u.uFade.value = this.fade;
        u.uTime.value += dt;

        const near = Math.hypot(playerPos.x - this.center.x, playerPos.z - this.center.z) < VIEW_DISTANCE
            && Math.abs(playerPos.y - this.center.y) < VIEW_HEIGHT;
        // drawn once wherever the player is, so the shader compiles while loading instead of at the arena door
        this.mesh.visible = !this._drawn || (near && this.fade > 0);
    }
}
