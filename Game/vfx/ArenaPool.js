/** AIGEN
 * prompt: put the water back into the final arena's pool: dark, shallow and still, with the candles reflecting in it, ripples from feet and a splash where something hits it
 * - The map has this pool (WATER_T02_POOL: 6 m radius on the MVP map, surface at the walking floor) but its water isn't in the exported model
 * - follow(models): their feet make ripples while they touch the water. splash(position, strength): drops and three rings
 * prompt 2: the pool of the new map is larger: options.radius
 * - Two draw calls, and the drops are only drawn during a splash
 */
import * as THREE from "three";
import ShaderLibrary from "../../Engine/Rendering/ShaderLibrary.js";
import { game } from "../scripts/Game.js";

const RADIUS = 6.05; // on the MVP map: a little under the stone rim
const SURFACE = 0.015; // metres above the floor, so soles get wet
const RIPPLES = 12;
const RIPPLE_LIFE = 3.2;
const DROPS = 80;
const DROP_LIFE = 1.1;
const VIEW_DISTANCE = 45;
const FEET = ["LeftFoot", "RightFoot"];
const FOOT_HEIGHT = 0.17; // a foot bone lower than this share of the character's height is in the water
const STEP = 0.4; // metres a foot slides before it makes the next ripple

const waterVertex = /* glsl */`
    varying vec3 vWorldSpot;
    void main() {
        vWorldSpot = (modelMatrix * vec4(position, 1.0)).xyz;
    }
`;

const waterFragment = /* glsl */`
    uniform float uTime;
    uniform vec4 uRipples[${RIPPLES}]; // x, z, start time, strength
    uniform vec3 uDeep;
    uniform vec3 uWalls;
    uniform vec3 uDome;
    uniform vec3 uCrest;
    varying vec3 vWorldSpot;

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
    float drift(vec2 p) {
        return noise(p * 1.1 + uTime * 0.09) + 0.5 * noise(p * 2.7 - uTime * 0.13);
    }

    void main() {
        vec2 p = vWorldSpot.xz;
        float here = drift(p);
        vec2 slope = vec2(drift(p + vec2(0.1, 0.0)) - here, drift(p + vec2(0.0, 0.1)) - here) * 0.16;
        float crest = 0.0;
        for (int i = 0; i < ${RIPPLES}; i++) {
            vec4 ripple = uRipples[i];
            float age = uTime - ripple.z;
            if (ripple.w <= 0.0 || age < 0.0 || age > ${RIPPLE_LIFE.toFixed(1)}) continue;
            vec2 away = p - ripple.xy;
            float dist = length(away);
            float x = dist - age * (1.5 - 0.22 * age); // the front of the ring, slowing down
            float ring = exp(-x * x * 34.0) * ripple.w * exp(-age * 1.35) * smoothstep(${RIPPLE_LIFE.toFixed(1)}, 2.2, age);
            slope += away / max(dist, 0.05) * cos(x * 21.0) * ring * 0.5;
            crest += ring * max(cos(x * 21.0), 0.0);
        }
        vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
        csm_FragNormal = normalize((viewMatrix * vec4(n, 0.0)).xyz);

        // the hall around the pool, seen in it, in the cold blue of the shots: lighter walls low, the dark dome above
        vec3 toEye = normalize(cameraPosition - vWorldSpot);
        vec3 seen = reflect(-toEye, n);
        float mirror = 0.03 + 0.97 * pow(1.0 - max(dot(n, toEye), 0.0), 4.0);
        csm_DiffuseColor = vec4(uDeep, 1.0);
        csm_Emissive += mix(uWalls, uDome, smoothstep(0.02, 0.4, seen.y)) * mirror + uCrest * min(crest, 1.2);
    }
`;

const dropVertex = /* glsl */`
    attribute vec4 aSeed;
    uniform float uAge;
    uniform float uStrength;
    varying vec2 vUv2;
    varying float vAlpha;

    void main() {
        float angle = aSeed.x * 6.2832;
        float out_ = (0.25 + aSeed.y * 1.1) * uStrength;
        float up = (1.4 + aSeed.z * 2.1) * sqrt(uStrength);
        vec3 centre = vec3(sin(angle) * out_ * uAge, up * uAge - 4.9 * uAge * uAge, cos(angle) * out_ * uAge);
        float size = (0.003 + aSeed.w * aSeed.w * 0.008) * (0.75 + 0.25 * uStrength);
        vec4 mvPosition = modelViewMatrix * vec4(centre, 1.0);
        vec2 stretch = vec2(0.8, 1.0 + min(abs(up - 9.8 * uAge) * 0.45, 1.4)); // fast drops are long
        mvPosition.xy += position.xy * size * stretch * 2.0;
        gl_Position = projectionMatrix * mvPosition;
        if (centre.y < -0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // back in the water
        vUv2 = position.xy * 2.0;
        vAlpha = 1.0 - smoothstep(0.6, ${DROP_LIFE.toFixed(1)}, uAge);
    }
`;

const dropFragment = /* glsl */`
    #include <common>
    uniform vec3 uColor;
    varying vec2 vUv2;
    varying float vAlpha;

    void main() {
        float d = length(vUv2);
        if (d > 1.0) discard;
        float glint = smoothstep(0.6, 0.0, length(vUv2 - vec2(-0.15, 0.25)));
        gl_FragColor = vec4(uColor + vec3(0.5) * glint, vAlpha * smoothstep(1.0, 0.35, d) * (0.6 + 0.4 * glint));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

const _spot = new THREE.Vector3();

export default class ArenaPool {
    /**
     * @param {THREE.Vector3} center Floor in the middle of the pool
     * @param {{ radius?: number }} options
     */
    constructor(scene, center, { radius = RADIUS } = {}) {
        this.radius = radius;
        this.center = center.clone();
        this.center.y += SURFACE;
        this.time = 0;
        this._next = 0;
        this._drops = Infinity; // seconds since the last splash
        this._feet = new Map(); // model -> its feet and where each one last made a ripple
        this._late = []; // rings of a splash that start a moment later

        this.uniforms = {
            uTime: { value: 0 },
            uRipples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4()) },
            uDeep: { value: new THREE.Color(0.017, 0.05, 0.072) },
            uWalls: { value: new THREE.Color(0.055, 0.072, 0.115) },
            uDome: { value: new THREE.Color(0.03, 0.052, 0.095) },
            uCrest: { value: new THREE.Color(0.055, 0.085, 0.12) },
        };
        this.water = new THREE.Mesh(new THREE.CircleGeometry(radius, 64).rotateX(-Math.PI / 2), ShaderLibrary.create(game?.Render, {
            baseMaterial: THREE.MeshStandardMaterial,
            roughness: 0.16,
            metalness: 0,
            uniforms: this.uniforms,
            vertexShader: waterVertex,
            fragmentShader: waterFragment,
        }));
        this.water.name = "ArenaPool";
        this.water.receiveShadow = true;
        this.water.position.copy(this.center);

        const plane = new THREE.PlaneGeometry(1, 1);
        const drops = new THREE.InstancedBufferGeometry();
        drops.index = plane.index;
        drops.setAttribute("position", plane.attributes.position);
        drops.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(DROPS * 4).map(() => Math.random()), 4));
        drops.instanceCount = DROPS;
        this.drops = new THREE.Mesh(drops, new THREE.ShaderMaterial({
            vertexShader: dropVertex,
            fragmentShader: dropFragment,
            uniforms: { uAge: { value: 0 }, uStrength: { value: 1 }, uColor: { value: new THREE.Color(0x7f9fc4) } },
            transparent: true,
            depthWrite: false,
        }));
        this.drops.frustumCulled = false;
        this.drops.renderOrder = 3;
        this.drops.position.copy(this.center);
        this.drops.onAfterRender = () => { this._compiled = true; };
        scene.root.add(this.water, this.drops); // freed with the rest of the scene by SceneCleanup
    }

    /** Ripples under these models' feet. Call it every rendered frame, after they are posed. */
    follow(models) {
        for (const model of models) {
            if (!this._isInside(model.root.position, 1)) continue;
            if (!this._feet.has(model)) {
                this._feet.set(model, FEET.map((name) => ({ bone: model.getBone(name), last: new THREE.Vector3(), wet: false })));
            }
            const height = FOOT_HEIGHT * 1.8 * model.root.scale.y;
            for (const foot of this._feet.get(model)) {
                if (!foot.bone) continue;
                _spot.setFromMatrixPosition(foot.bone.matrixWorld);
                const wet = _spot.y < this.center.y + height && _spot.y > this.center.y - 1 && this._isInside(_spot, 0);
                if (wet && (!foot.wet || _spot.distanceTo(foot.last) > STEP)) {
                    foot.last.copy(_spot);
                    this.ripple(_spot, 0.38 * model.root.scale.y);
                }
                foot.wet = wet;
            }
        }
    }

    ripple({ x, z }, strength = 0.4) {
        this.uniforms.uRipples.value[this._next].set(x, z, this.time, strength);
        this._next = (this._next + 1) % RIPPLES;
    }

    splash(position, strength = 1) {
        const spot = position.clone();
        this.ripple(spot, strength);
        this._late.push({ at: this.time + 0.16, spot, strength: strength * 0.75 }, { at: this.time + 0.36, spot, strength: strength * 0.5 });
        this._drops = 0;
        this.drops.position.set(spot.x, this.center.y, spot.z);
        this.drops.material.uniforms.uStrength.value = strength;
    }

    update(dt, viewPos) {
        this.time += dt;
        this.uniforms.uTime.value = this.time;
        this._late = this._late.filter((ring) => {
            if (ring.at > this.time) return true;
            this.ripple(ring.spot, ring.strength);
            return false;
        });
        this._drops += dt;
        this.drops.material.uniforms.uAge.value = Math.min(this._drops, 10);
        const near = viewPos.distanceTo(this.center) < VIEW_DISTANCE;
        this.water.visible = near;
        // drawn once wherever the player is, so the shader compiles while loading instead of at the first splash
        this.drops.visible = !this._compiled || (near && this._drops < DROP_LIFE);
    }

    /** AIGEN
     * prompt 1: falling stones splash in the pool and raise dust next to it
     * prompt 2: footsteps in the pool sound like water
     */
    contains(position) {
        return this._isInside(position, 0);
    }

    /** For a character's position. The map has other floors above the pool, so the height counts too. */
    isStandingIn(position) {
        return Math.abs(position.y - this.center.y) < 1.5 && this._isInside(position, 0);
    }

    _isInside(position, margin) {
        return Math.hypot(position.x - this.center.x, position.z - this.center.z) < this.radius + margin;
    }
}
