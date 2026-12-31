/** AIGEN
 * prompt 1: low mist over the ponds, the river and in the ravine, and fireflies near the water
 * prompt 2: the mist was too subtle: thicker, taller and lighter
 * prompt 3: the mist is too high and a little too thick
 * - The mist: soft flat clouds that are worked out in the picture itself, so they never cut into the ground with a hard line
 * - It places itself on the water of the map, so it follows every change made in Blender. Only the nearest clouds are drawn
 * - The fireflies: one draw call. They wander and blink in the vertex shader
 */
import * as THREE from "three";
import { EffectAttribute } from "postprocessing";
import { game } from "../scripts/Game.js";

const CLOUDS = 10; // drawn at once
const CELL = 13; // metres between two clouds along a river
const SEEN = [70, 110]; // metres; small clouds fade out over this distance

const mistShader = /* glsl */`
    uniform mat4 uToWorld;
    uniform vec3 uEye;
    uniform vec4 uAt[CLOUDS]; // where, and how thick
    uniform vec3 uSize[CLOUDS];
    uniform vec3 uColor;
    uniform float uClock;

    void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        vec4 end = uToWorld * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
        vec3 path = end.xyz / end.w - uEye;
        float whole = length(path);
        vec3 dir = path / whole;
        float clear = 1.0;
        for (int i = 0; i < CLOUDS; i++) {
            if (uAt[i].w <= 0.0) continue;
            // squeezed so that the cloud is a ball of size 1; its thickness along the way has an exact answer
            vec3 from = (uEye - uAt[i].xyz) / uSize[i];
            vec3 way = dir / uSize[i];
            float a = dot(way, way);
            float b = dot(from, way) / a;
            float c = (dot(from, from) - 1.0) / a;
            float h = b * b - c;
            if (h <= 0.0) continue;
            h = sqrt(h);
            float t0 = max(-b - h, 0.0);
            float t1 = min(-b + h, whole);
            if (t1 <= t0) continue;
            float middle = (t0 + t1) * 0.5;
            vec3 at = uEye + dir * middle;
            float inside = clamp(1.0 - dot(from + way * middle, from + way * middle), 0.0, 1.0);
            float drift = 0.7 + 0.3 * sin(at.x * 0.31 + uClock * 0.22 + sin(at.z * 0.23 - uClock * 0.15) * 1.7);
            clear *= exp(-(t1 - t0) * inside * inside * uAt[i].w * drift);
        }
        outputColor = vec4(mix(uColor, inputColor.rgb, clear), inputColor.a);
    }
`;

const flyVertex = /* glsl */`
    attribute vec3 aHome;
    attribute vec4 aSeed;
    uniform float uClock;
    varying vec2 vSpot;
    varying float vGlow;
    void main() {
        float t = uClock * mix(0.25, 0.6, aSeed.x) + aSeed.y * 60.0;
        vec3 at = aHome + vec3(sin(t) + 0.5 * sin(t * 2.3 + 1.0), 0.45 * sin(t * 1.3 + aSeed.z * 6.0), cos(t * 0.8) + 0.5 * cos(t * 1.9)) * vec3(1.3, 1.0, 1.3);
        float blink = sin(uClock * mix(0.9, 1.7, aSeed.w) + aSeed.z * 40.0);
        float away = distance(cameraPosition, at);
        vGlow = smoothstep(0.1, 0.8, blink) * (1.0 - smoothstep(35.0, 60.0, away));
        vec4 view = viewMatrix * vec4(at, 1.0);
        view.xy += position.xy * (0.09 + 0.004 * away); // never smaller than about a pixel
        gl_Position = vGlow > 0.003 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
        vSpot = position.xy * 2.0;
    }
`;

const flyFragment = /* glsl */`
    uniform vec3 uColor;
    varying vec2 vSpot;
    varying float vGlow;
    void main() {
        float d = length(vSpot);
        gl_FragColor = vec4(uColor * (smoothstep(0.35, 0.0, d) * 3.0 + 0.5 * pow(max(1.0 - d, 0.0), 2.0)) * vGlow, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

/** The same number for the same input, so they are in the same places every time. */
function random(seed) {
    const value = Math.sin(seed * 127.1) * 43758.5453;
    return value - Math.floor(value);
}

/** One cloud for a big water, otherwise one for every stretch of it. */
function cloudsOver(mesh) {
    const box = new THREE.Box3().setFromObject(mesh);
    const size = box.getSize(new THREE.Vector3());
    if (mesh.userData.water === "ravine") {
        const at = box.getCenter(new THREE.Vector3());
        return [{ at, size: new THREE.Vector3(size.x * 0.42, 13, size.z * 0.6), thick: 0.085, big: true }];
    }
    if (mesh.userData.water !== "river" && mesh.userData.water !== "still") return [];
    const cells = new Map();
    const at = new THREE.Vector3();
    const { position } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
        at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
        const key = `${Math.round(at.x / CELL)},${Math.round(at.z / CELL)}`;
        const cell = cells.get(key) ?? { sum: new THREE.Vector3(), count: 0 };
        cell.sum.add(at);
        cell.count += 1;
        cells.set(key, cell);
    }
    return [...cells.values()].map(({ sum, count }) => ({ at: sum.divideScalar(count), size: new THREE.Vector3(CELL * 0.95, 1.2, CELL * 0.95), thick: 0.085, big: false }));
}

let made = 0;

export default class WaterMist {
    /**
     * @param {THREE.Object3D} root the visible map, with its water meshes already marked by makeWaterFlow()
     * @param {{ parent: THREE.Object3D, color?: number, flies?: number }} options flies: how many over each cloud
     */
    constructor(root, { parent, color = 0x3d5a8c, flies = 5 }) {
        this.clouds = [];
        root.updateMatrixWorld(true);
        root.traverse((child) => {
            if (child.isMesh && child.userData.water) this.clouds.push(...cloudsOver(child));
        });
        this.clock = { value: 0 };
        this._addFlies(parent, flies);

        this.at = Array.from({ length: CLOUDS }, () => new THREE.Vector4());
        this.size = Array.from({ length: CLOUDS }, () => new THREE.Vector3(1, 1, 1));
        this.name = `waterMist${made++}`;
        this.effect = game.Render?.addCustomEffect(this.name, {
            fragmentShader: mistShader.replaceAll("CLOUDS", String(CLOUDS)),
            uniforms: { uToWorld: new THREE.Matrix4(), uEye: new THREE.Vector3(), uAt: this.at, uSize: this.size, uColor: new THREE.Color(color), uClock: 0 },
        }) ?? null;
        if (!this.effect) return;
        this.effect.setAttributes(EffectAttribute.DEPTH);
        this.effect.update = () => this._aim();
    }

    _addFlies(parent, each) {
        const homes = this.clouds.filter(({ big }) => !big);
        const total = homes.length * each;
        if (total === 0) return;
        const places = new Float32Array(total * 3);
        const seeds = new Float32Array(total * 4);
        for (let i = 0; i < total; i++) {
            const { at } = homes[Math.floor(i / each)];
            const angle = random(i + 1) * Math.PI * 2;
            const out = 2 + random(i + 0.4) * 7;
            places.set([at.x + Math.sin(angle) * out, at.y + 0.7 + random(i + 0.6) * 1.6, at.z + Math.cos(angle) * out], i * 3);
            seeds.set([random(i + 0.1), random(i + 0.2), random(i + 0.3), random(i + 0.8)], i * 4);
        }
        const plane = new THREE.PlaneGeometry(1, 1);
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.index = plane.index;
        geometry.setAttribute("position", plane.attributes.position);
        geometry.setAttribute("aHome", new THREE.InstancedBufferAttribute(places, 3));
        geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
        geometry.instanceCount = total;
        this.flies = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
            vertexShader: flyVertex,
            fragmentShader: flyFragment,
            uniforms: { uClock: this.clock, uColor: { value: new THREE.Color(0xd8ff7a) } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }));
        this.flies.name = "Fireflies";
        this.flies.frustumCulled = false;
        this.flies.renderOrder = 5;
        parent.add(this.flies);
    }

    /** Every frame: the nearest clouds, and where the camera looks. */
    _aim() {
        const camera = game.camera?.root;
        if (!camera) return;
        const { uniforms } = this.effect;
        const eye = uniforms.get("uEye").value.setFromMatrixPosition(camera.matrixWorld);
        uniforms.get("uToWorld").value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
        this.clock.value = performance.now() / 1000;
        uniforms.get("uClock").value = this.clock.value;
        for (const cloud of this.clouds) cloud.away = cloud.big ? 0 : cloud.at.distanceTo(eye);
        this.clouds.sort((a, b) => a.away - b.away);
        for (let i = 0; i < CLOUDS; i++) {
            const cloud = this.clouds[i];
            const share = cloud ? 1 - THREE.MathUtils.smoothstep(cloud.away, ...SEEN) : 0;
            this.at[i].w = share * (cloud?.thick ?? 0);
            if (share <= 0) continue;
            this.at[i].set(cloud.at.x, cloud.at.y, cloud.at.z, this.at[i].w);
            this.size[i].copy(cloud.size);
        }
    }

    dispose() {
        game.Render?.removeEffect(this.name);
        this.flies?.removeFromParent();
        this.flies?.geometry.dispose();
        this.flies?.material.dispose();
    }
}
