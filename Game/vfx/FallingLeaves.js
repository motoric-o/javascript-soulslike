/** AIGEN
 * prompt: a few falling leaves under the leafy trees of the new map
 * - Every tree found by WorldScene.js drops its own leaves, so they follow each change made in Blender
 * - One draw call. The leaves fall, sway and turn in the vertex shader, and drift the same way as the wind in Wind.js
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

const PER_TREE = 14; // about half of them are in the air at once

const vertexShader = /* glsl */`
    attribute vec4 aHome; // where it lets go, and how far it falls
    attribute vec4 aSeed;
    uniform float uTime;
    varying vec2 vSpot;
    varying float vShine;
    varying float vSeed;

    vec3 turn(vec3 v, vec3 axis, float angle) {
        return mix(axis * dot(axis, v), v, cos(angle)) + cross(axis, v) * sin(angle);
    }

    void main() {
        float speed = mix(0.7, 1.2, aSeed.x);
        float fall = aHome.w / speed;
        float round = fall * mix(1.6, 2.6, aSeed.y); // then it waits for its next turn
        float t = mod(uTime + aSeed.z * round, round);
        vec3 at = aHome.xyz;
        float swing = t * mix(1.3, 2.1, aSeed.w) + aSeed.y * 6.3;
        at.y -= t * speed + 0.12 * sin(swing * 2.0);
        at.xz += vec2(-0.85, 0.35) * t * 0.22;
        at.xz += vec2(sin(swing), cos(swing * 0.8 + aSeed.x * 6.0)) * 0.45;
        float away = distance(cameraPosition, at);
        float size = mix(0.045, 0.08, aSeed.w) + 0.0006 * away;
        size *= smoothstep(0.0, 0.4, t) * (1.0 - smoothstep(fall - 0.4, fall, t)) * (1.0 - smoothstep(32.0, 45.0, away));
        vec3 axis = normalize(vec3(aSeed.x - 0.5, 0.35, aSeed.y - 0.5));
        float angle = t * mix(1.5, 3.5, aSeed.z) + sin(swing) * 1.2;
        vec3 leaf = turn(vec3(position.x * 0.62, 0.0, position.y), axis, angle);
        vec3 normal2 = turn(vec3(0.0, 1.0, 0.0), axis, angle);
        gl_Position = size > 0.001 ? projectionMatrix * viewMatrix * vec4(at + leaf * 2.0 * size, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        vSpot = position.xy * 2.0;
        vShine = 0.45 + 0.55 * abs(normal2.y);
        vSeed = aSeed.w;
    }
`;

const fragmentShader = /* glsl */`
    varying vec2 vSpot;
    varying float vShine;
    varying float vSeed;
    void main() {
        float side = abs(vSpot.x) / max(1.0 - vSpot.y * vSpot.y, 0.001); // pointed at both ends
        if (side > 1.0) discard;
        vec3 color = mix(vec3(0.16, 0.13, 0.045), vec3(0.2, 0.085, 0.035), vSeed);
        color *= vec3(0.8, 0.95, 1.25) * vShine * (0.75 + 0.25 * smoothstep(0.0, 0.18, side)); // moonlight, and a dark middle rib
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

/** The same number for the same input, so nothing changes between two visits. */
function random(seed) {
    const value = Math.sin(seed * 78.233) * 43758.5453;
    return value - Math.floor(value);
}

export default class FallingLeaves {
    /** @param {{ crown: THREE.Box3, ground: number }[]} trees the space their leaves fill, and the height of their foot */
    constructor(trees, parent) {
        const home = [];
        const seed = [];
        const middle = new THREE.Vector3();
        const size = new THREE.Vector3();
        trees.forEach(({ crown, ground }, n) => {
            crown.getCenter(middle);
            crown.getSize(size);
            for (let i = 0; i < PER_TREE; i++) {
                const r = (k) => random(n * 97 + i * 13 + k);
                const angle = r(1) * Math.PI * 2;
                const reach = 0.42 * Math.sqrt(r(2));
                const y = crown.min.y + size.y * (0.1 + 0.4 * r(3));
                home.push(middle.x + Math.cos(angle) * reach * size.x, y, middle.z + Math.sin(angle) * reach * size.z, Math.max(y - ground + 0.3, 1));
                seed.push(r(4), r(5), r(6), r(7));
            }
        });
        const plane = new THREE.PlaneGeometry(1, 1);
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.index = plane.index;
        geometry.setAttribute("position", plane.attributes.position);
        geometry.setAttribute("aHome", new THREE.InstancedBufferAttribute(new Float32Array(home), 4));
        geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(seed), 4));
        geometry.instanceCount = seed.length / 4;
        this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: { uTime: game.Render?.uniforms.uTime ?? { value: 0 } },
            side: THREE.DoubleSide,
        }));
        this.mesh.name = "FallingLeaves";
        this.mesh.frustumCulled = false;
        parent.add(this.mesh);
    }

    dispose() {
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
    }
}
