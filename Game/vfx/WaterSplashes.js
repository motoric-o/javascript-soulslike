/** AIGEN
 * prompt: the shallow river and the ponds splash when somebody steps in them
 * - Knows the water of the map from its own meshes, so it follows every change made in Blender. The deadly ravine and the waterfalls don't count
 * - A foot that comes down throws a few drops and starts a ring on the water (Water.js draws the rings). Landing and rolling splash more
 * - One draw call for all drops, and none while nothing splashes
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { STATES } from "../entities/Character.js";
import { startRing } from "./Water.js";

const CELL = 3; // metres; the water's triangles are sorted into squares, so a look-up is quick
const DEEPEST = 1.5; // metres below the surface where somebody still stands in the water
const BURSTS = 10; // splashes at the same time
const DROPS = 36; // per splash
const LIFE = 0.9;
const RANGE = 35; // metres from the camera
const FEET = ["LeftFoot", "RightFoot"];
// Shares of the height above a planted ankle: the same as in SoundFX.js, so every splash comes with its sound
const PLAYER_FEET = Object.freeze({ down: 0.012, lifted: 0.037 });
const ENEMY_FEET = Object.freeze({ down: 0.006, lifted: 0.022 });
const ROLL_LANDS = 0.27; // seconds after the button press
const STEP_POWER = Object.freeze({ [STATES.SPRINT]: 1, [STATES.JOG]: 0.75 }); // walking: 0.5

const vertexShader = /* glsl */`
    attribute vec4 aSeed;
    attribute float aBurst;
    uniform vec4 uBursts[${BURSTS}]; // where, and when it began
    uniform float uPower[${BURSTS}];
    uniform float uTime;
    varying vec2 vSpot;
    varying float vAlpha;
    varying float vSoft;
    void main() {
        int which = int(aBurst + 0.5);
        vec4 burst = uBursts[which];
        float power = uPower[which];
        float age = uTime - burst.w;
        bool spray = aSeed.w > 0.72; // some are not drops but a soft puff of fine water
        float angle = aSeed.x * 6.2832;
        float out_ = (0.3 + aSeed.y * 1.1) * sqrt(power);
        float up = (1.2 + aSeed.z * 2.2) * sqrt(power) * (spray ? 0.6 : 1.0);
        vec3 at = vec3(sin(angle), 0.0, cos(angle)) * (0.08 + out_ * age);
        at.y = up * age - 4.9 * age * age;
        vec4 view = viewMatrix * vec4(burst.xyz + at, 1.0);
        float size = (spray ? 0.07 + 0.22 * age : 0.011 + aSeed.w * aSeed.w * 0.03) * (0.7 + 0.3 * power);
        view.xy += position.xy * size * 2.0 * (spray ? vec2(1.0) : vec2(0.8, 1.0 + min(abs(up - 9.8 * age) * 0.4, 1.3))); // fast drops are long
        bool gone = power <= 0.0 || age < 0.0 || age > ${LIFE.toFixed(1)} || at.y < -0.01;
        gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
        vSpot = position.xy * 2.0;
        vSoft = spray ? 1.0 : 0.0;
        vAlpha = spray ? 0.3 * (1.0 - smoothstep(0.05, 0.45, age)) : 1.0 - smoothstep(0.5, ${LIFE.toFixed(1)}, age);
    }
`;

const fragmentShader = /* glsl */`
    uniform vec3 uColor;
    varying vec2 vSpot;
    varying float vAlpha;
    varying float vSoft;
    void main() {
        float d = length(vSpot);
        if (d > 1.0) discard;
        float glint = smoothstep(0.6, 0.0, length(vSpot - vec2(-0.15, 0.25))) * (1.0 - vSoft);
        gl_FragColor = vec4(uColor * (1.0 + 1.6 * glint), vAlpha * smoothstep(1.0, 0.35 * (1.0 - vSoft), d) * (0.55 + 0.45 * glint));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

const _foot = new THREE.Vector3();

export default class WaterSplashes {
    /** @param {THREE.Mesh[]} waters the map's water, already marked by makeWaterFlow() */
    constructor(waters, { parent, color = 0x8fb0d6 }) {
        this.cells = new Map();
        this.puddleCells = new Map(); // AIGEN: shallow stone-floor puddles get water splashes + concrete/stone boot thuds
        for (const mesh of waters) {
            const kind = mesh.userData.water;
            if (kind === "river" || kind === "still" || kind === "puddle") this._sort(mesh, this.cells);
            if (kind === "puddle") this._sort(mesh, this.puddleCells);
        }
        this.feet = new Map(); // model -> its two feet
        this.next = 0;
        this.until = 0; // when the last drop is gone
        this.lastState = null;
        this.rollsFor = Infinity;

        const plane = new THREE.PlaneGeometry(1, 1);
        const geometry = new THREE.InstancedBufferGeometry();
        const total = BURSTS * DROPS;
        geometry.index = plane.index;
        geometry.setAttribute("position", plane.attributes.position);
        geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(total * 4).map(() => Math.random()), 4));
        geometry.setAttribute("aBurst", new THREE.InstancedBufferAttribute(new Float32Array(total).map((_, i) => Math.floor(i / DROPS)), 1));
        geometry.instanceCount = total;
        this.uniforms = {
            uBursts: { value: Array.from({ length: BURSTS }, () => new THREE.Vector4()) },
            uPower: { value: new Array(BURSTS).fill(0) },
            uTime: game.Render?.uniforms.uTime ?? { value: 0 },
            uColor: { value: new THREE.Color(color) },
        };
        this.drops = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, transparent: true, depthWrite: false }));
        this.drops.name = "WaterDrops";
        this.drops.frustumCulled = false;
        this.drops.renderOrder = 4;
        this.drops.onAfterRender = () => { this.compiled = true; }; // drawn once while loading, not first at a splash
        parent.add(this.drops);
    }

    _sort(mesh, target = this.cells) {
        const { position } = mesh.geometry.attributes;
        const { index } = mesh.geometry;
        const count = index ? index.count : position.count;
        for (let i = 0; i < count; i += 3) {
            const tri = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld));
            const xs = tri.map(({ x }) => Math.floor(x / CELL));
            const zs = tri.map(({ z }) => Math.floor(z / CELL));
            for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
                for (let z = Math.min(...zs); z <= Math.max(...zs); z++) {
                    const key = `${x},${z}`;
                    if (!target.has(key)) target.set(key, []);
                    target.get(key).push(tri);
                }
            }
        }
    }

    /** Height of the water over this spot, or null where it is dry. y: only water at about this height counts. */
    surfaceAt(x, y, z, cells = this.cells) {
        let best = null;
        for (const [a, b, c] of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
            const area = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
            if (Math.abs(area) < 1e-9) continue;
            const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / area;
            const v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / area;
            if (u < 0 || v < 0 || u + v > 1) continue;
            const height = u * a.y + v * b.y + (1 - u - v) * c.y;
            if (Math.abs(height - y) < DEEPEST && (best === null || height > best)) best = height;
        }
        return best;
    }

    /** For a character's position, which is at his soles. Also used by the footstep sounds. */
    isStandingIn({ x, y, z }) {
        const surface = this.surfaceAt(x, y, z);
        return surface !== null && y < surface - 0.02;
    }

    /** AIGEN: returns puddle surface Y if (x, y, z) is on a thin stone-floor puddle (within 5 cm of the water film). */
    _inPuddle(x, y, z) {
        const surface = this.surfaceAt(x, y, z, this.puddleCells);
        return surface !== null && y <= surface + 0.05 ? surface : null;
    }

    /** AIGEN: true when standing in a shallow stone-floor puddle (e.g. castle undercroft) rather than a forest river/pond. */
    isStandingInPuddle({ x, y, z }) {
        return this._inPuddle(x, y, z) !== null;
    }

    /** Drops and a ring. power: 0.5 is a step, 1.6 somebody who lands in it. */
    splash(x, surface, z, power) {
        const now = this.uniforms.uTime.value;
        this.uniforms.uBursts.value[this.next].set(x, surface, z, now);
        this.uniforms.uPower.value[this.next] = power;
        this.next = (this.next + 1) % BURSTS;
        this.until = now + LIFE;
        startRing(x, z, now, Math.min(power, 1.3));
    }

    /** Somewhere a character is, if there is water. */
    splashAt({ x, y, z }, power) {
        const puddle = this._inPuddle(x, y, z);
        if (puddle !== null) return this.splash(x, puddle, z, power);
        const surface = this.surfaceAt(x, y, z);
        if (surface !== null && y < surface) this.splash(x, surface, z, power);
    }

    /** Every rendered frame, after everybody is posed. */
    update(player, enemies, dt) {
        this.drops.visible = !this.compiled || this.uniforms.uTime.value < this.until;
        const { state, model } = player;
        const at = model.getPosition();
        if (state !== this.lastState) {
            if (this.lastState === STATES.FALL && state !== STATES.DEAD) this.splashAt(at, 1.7);
            this.rollsFor = state === STATES.ROLL || state === STATES.BACKSTEP ? 0 : Infinity;
            this.lastState = state;
        }
        if (this.rollsFor < ROLL_LANDS && (this.rollsFor += dt) >= ROLL_LANDS) this.splashAt(at, state === STATES.ROLL ? 1.6 : 1);

        this._steps(model, 1.8, 0.063, STEP_POWER[state] ?? 0.5, PLAYER_FEET);
        for (const enemy of enemies ?? []) {
            if (enemy.isDead || enemy.dormant || !enemy.model) continue;
            if (enemy.model.getPosition().distanceToSquared(at) > RANGE * RANGE) continue;
            const height = enemy.config?.height ?? 2.2;
            this._steps(enemy.model, height, enemy.config?.ankleHeight ?? 0.063, 0.35 * height, ENEMY_FEET);
        }
    }

    _steps(model, height, ankle, power, { down, lifted }) {
        let feet = this.feet.get(model);
        if (!feet) {
            feet = FEET.map((name) => ({ bone: model.root.getObjectByName(name), lifted: false })).filter(({ bone }) => bone);
            this.feet.set(model, feet);
        }
        const floor = model.root.matrixWorld.elements[13];
        for (const foot of feet) {
            _foot.setFromMatrixPosition(foot.bone.matrixWorld);
            const above = (_foot.y - floor) / height - ankle;
            if (above > lifted) {
                foot.lifted = true;
            } else if (foot.lifted && above < down) {
                foot.lifted = false;
                const puddle = this._inPuddle(_foot.x, floor, _foot.z);
                if (puddle !== null) {
                    this.splash(_foot.x, puddle, _foot.z, Math.max(power, 0.7));
                } else {
                    const surface = this.surfaceAt(_foot.x, floor, _foot.z);
                    if (surface !== null && floor < surface - 0.02) this.splash(_foot.x, surface, _foot.z, power);
                }
            }
        }
    }

    dispose() {
        this.drops.removeFromParent();
        this.drops.geometry.dispose();
        this.drops.material.dispose();
    }
}
