/** AIGEN
 * prompt: dust that bursts up where something heavy hits the ground in a cutscene: the falling stones of the verdant ending and Geron's halberd
 * - Everything comes from the frame number alone. One draw call, moved in the vertex shader
 */
import * as THREE from "three";

const EACH = 14; // clouds per hit

const vertexShader = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    attribute vec4 aHit; // where, and at which frame
    attribute vec4 aSeed;
    attribute float aSize;
    uniform float uFrame;
    varying vec2 vSpot;
    varying float vAlpha;
    varying float vSeed;

    void main() {
        float age = (uFrame - aHit.w) / mix(35.0, 80.0, aSeed.x);
        float angle = aSeed.y * 6.2832;
        float out_ = 1.0 - pow(1.0 - clamp(age, 0.0, 1.0), 3.0); // fast at first, then it hangs in the air
        vec3 centre = aHit.xyz + vec3(sin(angle), 0.0, cos(angle)) * out_ * (0.35 + 0.75 * aSeed.z) * aSize;
        centre.y += (0.1 + out_ * (0.1 + 0.45 * aSeed.w)) * aSize;
        float size = (0.35 + 0.35 * aSeed.w + 0.7 * out_) * aSize;
        vAlpha = step(0.0, age) * (1.0 - smoothstep(0.15, 1.0, age));
        vec4 mvPosition = modelViewMatrix * vec4(centre, 1.0);
        vAlpha *= smoothstep(0.3, 1.2, -mvPosition.z);
        float turn = aSeed.x * 6.2832 + age * (aSeed.z - 0.5);
        mvPosition.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * size;
        gl_Position = projectionMatrix * mvPosition;
        if (vAlpha <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vSpot = position.xy * 2.0;
        vSeed = aSeed.w * 37.0 + aSeed.x * 11.0;
        #include <fog_vertex>
    }
`;

const fragmentShader = /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    uniform vec3 uColor;
    uniform float uAlpha;
    varying vec2 vSpot;
    varying float vAlpha;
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
        float d = length(vSpot);
        if (d > 1.0) discard;
        vec2 p = vSpot * 1.9 + vSeed;
        float n = noise(p) * 0.6 + noise(p * 2.3) * 0.4;
        gl_FragColor = vec4(uColor * (0.7 + 0.6 * n), vAlpha * uAlpha * smoothstep(0.0, 0.6, (1.0 - d) - (0.6 - n) * 0.7));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
    }
`;

export default class DustPuffs {
    /** @param {{ frame: number, at: number[], size?: number }[]} hits size: about how far it spreads, in metres */
    constructor(parent, hits, { color = 0x3a302a, alpha = 0.4 } = {}) {
        const total = hits.length * EACH;
        const plane = new THREE.PlaneGeometry(1, 1);
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.index = plane.index;
        geometry.setAttribute("position", plane.attributes.position);
        const places = new Float32Array(total * 4);
        const sizes = new Float32Array(total);
        for (let i = 0; i < total; i++) {
            const { frame, at, size = 1 } = hits[Math.floor(i / EACH)];
            places.set([...at, frame], i * 4);
            sizes[i] = size;
        }
        geometry.setAttribute("aHit", new THREE.InstancedBufferAttribute(places, 4));
        geometry.setAttribute("aSize", new THREE.InstancedBufferAttribute(sizes, 1));
        geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(total * 4).map(() => Math.random()), 4));
        geometry.instanceCount = total;
        this.material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
                uFrame: { value: 0 },
                uColor: { value: new THREE.Color(color) },
                uAlpha: { value: alpha },
            }]),
            fog: true,
            transparent: true,
            depthWrite: false,
        });
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.name = "DustPuffs";
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 4;
        parent.add(this.mesh);
    }

    update(frame) {
        this.material.uniforms.uFrame.value = frame;
    }

    destroy() {
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.material.dispose();
    }
}
