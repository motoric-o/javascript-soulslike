/** AIGEN
 * prompt 1: instead of a glowing texture inside the helmet, two shining particles as his eyes, for Orin at the end of the enduring kingdom ending and for the final boss in his fight
 * prompt 2: the same eyes for the King, over the ones painted on his face
 * - Each eye is a hot spark with a red shine around it. Small embers come off it and stay where they were let go, so a fast move draws two red streaks
 * - The eyes are put on the head right before they are drawn (onBeforeRender), because the animations move it after every update(); a frame late, they would shake
 * - They fade out when he looks away, so they don't shine through the back of the helmet
 * - One draw call that adds light and never makes a lamp of it. Drawn before the black clouds, which can cover them
 */
import * as THREE from "three";

/** Behind the openings of Orin's visor. The First Remnant wears the same helmet. */
export const ORIN_EYES = { spots: [[0.085, 0.212, -0.25], [-0.085, 0.212, -0.25]] };
/** In the middle of the eyes painted on the King's face. */
export const KING_EYES = { spots: [[0.087, 0.17, -0.195], [-0.087, 0.17, -0.195]] };

const EMBERS = 160;
const EMBER_LIFE = 0.55; // seconds
const PER_SECOND = 30; // embers of each eye while he stands still
const PER_METRE = 24; // and more the faster his head moves
const FAST = 4; // metres per second: from here on the embers are at their largest and run together into a streak
const CUT = 1.5; // metres in one frame: a cut or a respawn, not a step

const vertexShader = /* glsl */`
    attribute vec2 aKind; // 0 an eye, 1 an ember; which eye
    attribute vec4 aSeed;
    attribute vec4 aDropped; // where and when an ember was let go
    attribute float aFast; // how fast he moved then, 0 to 1
    uniform float uTime;
    uniform float uStrength;
    uniform float uScale;
    uniform float uSize;
    uniform vec3 uEyes[2];
    uniform vec3 uFront;
    uniform vec3 uRight;
    varying vec2 vSpot;
    varying float vKind;
    varying float vLight;
    varying float vNarrow;

    void main() {
        vKind = aKind.x;
        vSpot = position.xy * 2.0;
        vNarrow = 1.0;
        vec4 mvPosition;
        float nearer; // metres its depth is pulled to the camera, so the visor doesn't cut through the shine
        if (vKind < 0.5) {
            vec3 eye = uEyes[int(aKind.y + 0.5)];
            float facing = dot(normalize(cameraPosition - eye), uFront);
            vLight = uStrength * smoothstep(-0.05, 0.4, facing);
            vLight *= 0.92 + 0.08 * sin(uTime * 13.0 + aKind.y * 1.7) * sin(uTime * 5.3); // it burns, it isn't a lamp
            mvPosition = viewMatrix * vec4(eye, 1.0);
            // turned with his head; from the side an eye is narrower
            vec2 along = (viewMatrix * vec4(uRight, 0.0)).xy;
            vNarrow = clamp(length(along), 0.35, 1.0);
            along = normalize(along + vec2(0.0001, 0.0));
            vec2 corner = position.xy * uSize * 2.0 * uScale * (0.75 + 0.25 * min(uStrength, 1.5));
            mvPosition.xy += along * corner.x + vec2(-along.y, along.x) * corner.y;
            nearer = 0.07 * uScale;
        } else {
            float age = clamp((uTime - aDropped.w) / (${EMBER_LIFE.toFixed(2)} * (0.5 + 0.5 * aSeed.x)), 0.0, 1.0);
            vec3 centre = aDropped.xyz;
            centre.y += (0.05 + 0.17 * aSeed.y) * age * uScale;
            centre += vec3(sin(age * 7.0 + aSeed.z * 20.0), 0.0, cos(age * 6.0 + aSeed.w * 20.0)) * 0.03 * age * uScale;
            mvPosition = viewMatrix * vec4(centre, 1.0);
            mvPosition.xy += position.xy * uSize * mix(0.1 + 0.14 * aSeed.w * aSeed.w, 0.55, aFast) * (1.0 - 0.6 * age) * uScale;
            vLight = uStrength * (1.0 - age) * (1.0 - age) * smoothstep(0.0, 0.08, age);
            nearer = 0.03 * uScale;
        }
        gl_Position = projectionMatrix * mvPosition;
        vec4 front = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + nearer, -0.1), 1.0);
        gl_Position.z = front.z / front.w * gl_Position.w;
        if (vLight <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }
`;

const fragmentShader = /* glsl */`
    #include <common>
    uniform vec3 uColor;
    uniform vec3 uHot;
    varying vec2 vSpot;
    varying float vKind;
    varying float vLight;
    varying float vNarrow;

    void main() {
        float d = length(vSpot);
        if (d > 1.0) discard;
        float edge = 1.0 - d;
        vec3 color;
        if (vKind < 0.5) {
            vec2 p = vec2(vSpot.x / vNarrow, vSpot.y);
            float core = exp(-dot(p * vec2(6.5, 11.0), p * vec2(6.5, 11.0))); // wider than high, like an eye
            float shine = exp(-abs(p.y) * 26.0) * pow(max(1.0 - abs(p.x), 0.0), 3.0); // the streak of something bright
            float halo = edge * edge * edge;
            color = uHot * core * 3.2 + uColor * (shine * 1.5 + halo * 0.6 + exp(-d * d * 22.0) * 1.6);
            color *= smoothstep(0.0, 0.25, edge);
        } else {
            color = mix(uColor, uHot, edge * edge * 0.5) * edge * edge * 1.8;
        }
        gl_FragColor = vec4(color * vLight, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

export default class ShiningEyes {
    /**
     * @param {ModelObject} model
     * @param {{ spots: number[][], bone?: string, front?: number[], color?: number, hot?: number, size?: number }} look
     *   spots: where the left and the right eye are, in the space of the bone. front: which way the face looks there. size: how far the shine reaches, for someone of normal height
     */
    constructor(parent, model, { spots, bone = "Head", front = [0, 0, -1], color = 0xff1206, hot = 0xffa58c, size = 0.085 }) {
        this.model = model;
        this.bone = model.getBone(bone);
        this.spots = spots.map((spot) => new THREE.Vector3(...spot));
        this._front = new THREE.Vector3(...front);
        this._now = this.spots.map(() => new THREE.Vector3());
        this._before = null; // where the eyes were in the last frame
        this._owed = 0; // embers, in fractions
        this._next = 0;

        this.material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: {
                uTime: { value: 0 },
                uStrength: { value: 0 },
                uScale: { value: 1 },
                uSize: { value: size },
                uEyes: { value: this.spots.map(() => new THREE.Vector3()) },
                uFront: { value: new THREE.Vector3(0, 0, 1) },
                uRight: { value: new THREE.Vector3(1, 0, 0) },
                uColor: { value: new THREE.Color(color) },
                uHot: { value: new THREE.Color(hot) },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        });
        this.mesh = new THREE.Mesh(buildGeometry(), this.material);
        this.mesh.name = "ShiningEyes";
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 3; // under BlackFog
        this.mesh.visible = false;
        this.mesh.onBeforeRender = () => this._putOnHead();
        parent.add(this.mesh);
    }

    _putOnHead() {
        const { uniforms: u } = this.material;
        const { matrixWorld } = this.bone;
        this.spots.forEach((spot, i) => u.uEyes.value[i].copy(spot).applyMatrix4(matrixWorld));
        u.uFront.value.copy(this._front).transformDirection(matrixWorld);
        u.uRight.value.subVectors(u.uEyes.value[0], u.uEyes.value[1]).normalize();
        this.material.uniformsNeedUpdate = true;
    }

    /** @param {number} strength 0 is off, 1 is normal */
    update(dt, strength = 1) {
        const visible = Boolean(this.bone) && strength > 0 && this.model.root.visible;
        this.mesh.visible = visible;
        if (!visible) {
            this._before = null;
            return;
        }
        const { uniforms: u } = this.material;
        u.uTime.value += dt;
        u.uStrength.value = strength;
        u.uScale.value = this.model.root.scale.y;
        this._leaveEmbers(dt);
    }

    _leaveEmbers(dt) {
        this.spots.forEach((spot, i) => this._now[i].copy(spot).applyMatrix4(this.bone.matrixWorld));
        const moved = this._before ? this._before[0].distanceTo(this._now[0]) : Infinity;
        if (moved < CUT) {
            this._owed += dt * PER_SECOND + moved * PER_METRE;
            const count = Math.floor(this._owed);
            const fast = THREE.MathUtils.clamp(moved / Math.max(dt, 0.001) / FAST, 0, 1) ** 2;
            this._owed -= count;
            for (let n = 0; n < count; n++) {
                // spread over this frame's step, or a fast move leaves them in clumps
                for (const i of this.spots.keys()) this._letGo(this._before[i], this._now[i], (n + Math.random()) / count, fast);
            }
        }
        this._before ??= this._now.map(() => new THREE.Vector3());
        this._before.forEach((spot, i) => spot.copy(this._now[i]));
    }

    _letGo(from, to, share, fast) {
        const { aDropped, aFast } = this.mesh.geometry.attributes;
        aFast.setX(this.spots.length + this._next, fast);
        aFast.needsUpdate = true;
        aDropped.setXYZW(
            this.spots.length + this._next,
            from.x + (to.x - from.x) * share,
            from.y + (to.y - from.y) * share,
            from.z + (to.z - from.z) * share,
            this.material.uniforms.uTime.value,
        );
        aDropped.needsUpdate = true;
        this._next = (this._next + 1) % EMBERS;
    }

    destroy() {
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.material.dispose();
    }
}

function buildGeometry() {
    const total = 2 + EMBERS;
    const kinds = new Float32Array(total * 2);
    for (let i = 0; i < total; i++) kinds.set([i < 2 ? 0 : 1, i % 2], i * 2);
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute("position", plane.attributes.position);
    geometry.setAttribute("aKind", new THREE.InstancedBufferAttribute(kinds, 2));
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(total * 4).map(() => Math.random()), 4));
    const dropped = new THREE.InstancedBufferAttribute(new Float32Array(total * 4).fill(-1000), 4); // long gone
    dropped.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aDropped", dropped);
    geometry.setAttribute("aFast", new THREE.InstancedBufferAttribute(new Float32Array(total), 1).setUsage(THREE.DynamicDrawUsage));
    geometry.instanceCount = total;
    return geometry;
}
