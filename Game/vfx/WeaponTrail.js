/** AIGEN
 * prompt: add combat effects: a thin trail behind a swinging blade that fades out within about 0.15 s, only around the damage window
 * - The attacker calls sample() on every tick its blade can hit. When it stops, the ribbon closes and fades on its own
 * - Ribbons are reused by every fighter, so a swing builds and compiles nothing
 * - Normal blending and a low alpha, so it never glows
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { addRuntimeEffect } from "./ParticlePresets.js";

const SAMPLES = 20; // blade positions a ribbon remembers
const SMOOTH = 4; // quads between two of them, along a curve
const ROWS = (SAMPLES - 1) * SMOOTH + 1;
const LIFE = 0.15; // seconds
const DEFAULT = { color: 0xaeb4bd, alpha: 0.3 };

const material = new THREE.ShaderMaterial({
    vertexShader: /* glsl */`
        #include <common>
        #include <fog_pars_vertex>
        attribute vec2 aFade; // how fresh, and 0 at the grip to 1 at the tip
        varying vec2 vFade;
        void main() {
            vFade = aFade;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
        }
    `,
    fragmentShader: /* glsl */`
        #include <common>
        #include <fog_pars_fragment>
        uniform vec3 uColor;
        uniform float uAlpha;
        varying vec2 vFade;
        void main() {
            float edge = smoothstep(0.0, 0.75, vFade.y) * (1.0 - 0.6 * smoothstep(0.93, 1.0, vFade.y));
            gl_FragColor = vec4(uColor, uAlpha * edge * vFade.x * vFade.x);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
        }
    `,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color() }, uAlpha: { value: 0 } }]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
});

const free = [];
const _base = new THREE.Vector3();
const _tip = new THREE.Vector3();

const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

class Ribbon {
    constructor() {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ROWS * 6), 3).setUsage(THREE.DynamicDrawUsage));
        geometry.setAttribute("aFade", new THREE.BufferAttribute(new Float32Array(ROWS * 4), 2).setUsage(THREE.DynamicDrawUsage));
        const index = [];
        for (let i = 0; i < ROWS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        geometry.setIndex(index);
        this.mesh = new THREE.Mesh(geometry, material.clone());
        this.mesh.name = "WeaponTrail";
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 5;
        this.points = []; // oldest first: { base, tip, age }
        this.destroyed = true;
    }

    start(parent, { color, alpha, life = LIFE }) {
        this.points.length = 0;
        this.life = life;
        this.mesh.material.uniforms.uColor.value.set(color);
        this.mesh.material.uniforms.uAlpha.value = alpha;
        this.mesh.geometry.setDrawRange(0, 0);
        this.mesh.visible = true;
        parent.add(this.mesh);
        this.open = true;
        this.sampled = true;
        this.destroyed = false;
        addRuntimeEffect(this);
    }

    add(base, tip) {
        this.sampled = true;
        const last = this.points[this.points.length - 1];
        if (last && last.tip.distanceToSquared(tip) < 1e-6) return; // the pose only changes once per drawn frame
        const point = this.points.length >= SAMPLES ? this.points.shift() : { base: new THREE.Vector3(), tip: new THREE.Vector3(), age: 0 };
        point.base.copy(base);
        point.tip.copy(tip);
        point.age = 0;
        this.points.push(point);
    }

    /** Once per game tick, before the fighters move. Not during hitstop, so the ribbon freezes with the hit. */
    update(dt) {
        if (!this.sampled) this.open = false;
        this.sampled = false;
        for (const point of this.points) point.age += dt;
        while (this.points.length && this.points[0].age >= this.life) this.points.shift();
        if (!this.open && this.points.length < 2) {
            this.mesh.removeFromParent();
            this.destroyed = true; // stops the updates
            free.push(this);
            return;
        }
        this._build();
    }

    _build() {
        const { points } = this;
        const { position, aFade } = this.mesh.geometry.attributes;
        let row = 0;
        for (let i = 0; i < points.length - 1; i++) {
            const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
            const last = i === points.length - 2;
            for (let s = 0; s < SMOOTH + (last ? 1 : 0); s++, row++) {
                const t = s / SMOOTH;
                const fresh = Math.max(0, 1 - (b.age + (c.age - b.age) * t) / this.life);
                ["base", "tip"].forEach((end, side) => {
                    const at = row * 2 + side;
                    position.setXYZ(at, ...["x", "y", "z"].map((axis) => curve(a[end][axis], b[end][axis], c[end][axis], d[end][axis], t)));
                    aFade.setXY(at, fresh, side);
                });
            }
        }
        this.mesh.geometry.setDrawRange(0, Math.max(0, row - 1) * 6);
        position.needsUpdate = true;
        aFade.needsUpdate = true;
    }
}

export default class WeaponTrail {
    constructor() {
        this.ribbon = null;
    }

    /**
     * Call on every tick the blade should leave a trail.
     * @param {object} model the attacker's model
     * @param {object} weapon its bone, bladeBase, bladeTip and optional trail: { color, alpha }, or false for none
     */
    sample(model, weapon) {
        if (!weapon?.bladeTip || weapon.trail === false) return;
        const name = weapon.bone ?? "RightHand";
        const bone = model.getBone?.(name) ?? model.root.getObjectByName(name);
        if (!bone) return;
        bone.updateWorldMatrix(true, false);
        _base.set(...weapon.bladeBase).applyMatrix4(bone.matrixWorld);
        _tip.set(...weapon.bladeTip).applyMatrix4(bone.matrixWorld);
        _base.lerp(_tip, 0.35); // only the outer part of the blade
        this.samplePoints(_base, _tip, weapon.trail);
    }

    /** The same for any two points, such as a streak of wind. */
    samplePoints(base, tip, look = null) {
        const parent = game.Scene?.currentScene?.root;
        if (!parent) return;
        if (!this.ribbon?.open || this.ribbon.destroyed) {
            this.ribbon = free.pop() ?? new Ribbon();
            this.ribbon.start(parent, { ...DEFAULT, ...look });
        }
        this.ribbon.add(base, tip);
    }
}

/** Hidden ribbons in the scene while it loads, so the first swing compiles nothing. */
export function prewarmTrails(parent) {
    while (free.length < 3) free.push(new Ribbon());
    for (const ribbon of free) {
        ribbon.mesh.visible = false;
        parent.add(ribbon.mesh);
    }
}
