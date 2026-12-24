/** AIGEN
 * prompt: the First Remnant's echo, the glowing orb Orin holds in the endings: a bright core with a soft halo that shrinks as it turns to dust and can lose its colour
 * Also the last blue flake of the ashen ending, which is the same thing much smaller.
 */
import * as THREE from "three";
import StageLight from "./StageLight.js";

const GRAY = new THREE.Color(0.5, 0.5, 0.53);

const haloVertex = /* glsl */`
    uniform float uRadius;
    varying vec2 vSpot;
    void main() {
        vec4 mvPosition = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mvPosition.xy += position.xy * uRadius * 2.0;
        gl_Position = projectionMatrix * mvPosition;
        vSpot = position.xy * 2.0;
    }
`;

const haloFragment = /* glsl */`
    #include <common>
    uniform vec3 uColor;
    uniform float uCore; // radius of the core, as a share of the halo
    varying vec2 vSpot;
    void main() {
        float d = length(vSpot);
        if (d > 1.0) discard;
        float away = clamp((d - uCore) / (1.0 - uCore), 0.0, 1.0);
        gl_FragColor = vec4(uColor * (0.75 * pow(1.0 - away, 2.6) + 0.12 * (1.0 - away)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

export default class EchoOrb {
    /** @param {{ radius?: number, halo?: number, color?: number, core?: number, flake?: boolean, reach?: number }} look radius and halo in metres; reach: how far its light goes */
    constructor(scene, { radius = 0.075, halo = 0.24, color = 0x9ec5fe, core = 0xd8e8ff, flake = false, reach = 5 } = {}) {
        this.color = new THREE.Color(color);
        this.coreColor = new THREE.Color(core);
        this.halo = halo;
        this.time = 0;
        this.group = new THREE.Group();
        this.group.name = "EchoOrb";

        const shape = flake ? new THREE.IcosahedronGeometry(radius, 0).scale(1, 0.25, 0.85) : new THREE.SphereGeometry(radius, 32, 20);
        this.core = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ fog: false }));
        this.glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
            vertexShader: haloVertex,
            fragmentShader: haloFragment,
            uniforms: { uRadius: { value: halo }, uColor: { value: new THREE.Color() }, uCore: { value: radius / halo } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }));
        this.glow.frustumCulled = false;
        this.glow.renderOrder = 2;
        this.group.add(this.core, this.glow);
        scene.root.add(this.group);
        this.light = new StageLight(scene, { color, distance: reach });
    }

    /** @param {{ size?: number, gray?: number, light?: number }} state size and gray 0 to 1, light in candela */
    update(dt, position, { size = 1, gray = 0, light = 0 }, view) {
        this.time += dt;
        this.group.visible = size > 0.01;
        this.group.position.copy(position);
        this.core.scale.setScalar(size);
        this.core.rotation.y = this.time * 0.6;
        this.core.material.color.copy(this.coreColor).lerp(GRAY, gray).multiplyScalar(THREE.MathUtils.lerp(2.6, 1, gray)); // over 1 it blooms
        const u = this.glow.material.uniforms;
        u.uRadius.value = this.halo * size * (1 + Math.sin(this.time * 1.7) * 0.03);
        u.uColor.value.copy(this.color).lerp(GRAY, gray).multiplyScalar(THREE.MathUtils.lerp(1, 0.4, gray));
        this.light.color.copy(this.color).lerp(GRAY, gray);
        this.light.set(position, light, view);
    }

    destroy() {
        this.light.release();
        this.group.removeFromParent();
        for (const mesh of [this.core, this.glow]) {
            mesh.geometry.dispose();
            mesh.material.dispose();
        }
    }
}
