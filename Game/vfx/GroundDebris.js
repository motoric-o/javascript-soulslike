/** AIGEN
 * prompt: Geron's slam breaks up the ground instead of raising a cloud: slabs of the floor burst up where the wave is, tumble and sink away, with chips flying ahead and only a thin, low dust
 * prompt 2: the stones grow with the wave's hitbox (growth)
 * - The look of a Shockwave, like WaveCloud: the same methods, so the wave can use either
 * - A slab is at its highest at the moment the wave's sphere hitboxes pass it, so the stones are where it hurts
 * - Every stone's position comes from the time alone. Two draw calls: the stones and the dust
 */
import * as THREE from "three";
import DustPuffs from "./DustPuffs.js";

export const DEBRIS_LINGER = 1.1; // seconds the last stones and the dust need after the wave has stopped

const ROW = 0.55; // metres the wave travels between two rows of slabs
const RISE = 0.07; // seconds a slab needs to its highest point
const LIFE = 0.72; // seconds from there until it has sunk away
const SINK = 0.22; // the last part of that
const CHIPS_PER_ROW = 3;
const DUST_FPS = 75; // DustPuffs counts frames and lingers for up to 80 of them, which is too long for a fight

// shared by every wave and never disposed, so a slam in the middle of a fight compiles and builds nothing
let slabShape = null;
let stone = null;
const slabGeometry = () => (slabShape ??= brokenSlab());
const stoneMaterial = () => (stone ??= new THREE.MeshStandardMaterial({ color: 0x5a524a, roughness: 0.95, metalness: 0, vertexColors: true }));

/** A jagged piece of paving, one metre across and one metre thick before scaling; its top is lighter than its broken sides. */
function brokenSlab() {
    const corners = [[0.5, 0.05], [0.22, 0.46], [-0.18, 0.38], [-0.5, 0.12], [-0.34, -0.4], [0.16, -0.5]]; // x, z
    const positions = [];
    const colors = [];
    const face = (points, shade) => {
        for (const point of points) positions.push(...point);
        for (let i = 0; i < points.length * 3; i++) colors.push(shade);
    };
    const top = corners.map(([x, z], i) => [x, 0.5 - 0.18 * (i % 2), z]);
    const bottom = corners.map(([x, z], i) => [x * 0.72, -0.5 + 0.3 * ((i * 2) % 3) / 2, z * 0.72]);
    corners.forEach((_, i) => {
        const n = (i + 1) % corners.length;
        const shade = 0.5 + 0.12 * (i % 3);
        face([[0, 0.5, 0], top[n], top[i]], 0.85 + 0.25 * (i % 2));
        face([top[i], top[n], bottom[i]], shade);
        face([top[n], bottom[n], bottom[i]], shade * 0.85);
        face([[0, -0.5, 0], bottom[i], bottom[n]], 0.4);
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals(); // no shared corners, so every face stays flat
    return geometry;
}

const UP = new THREE.Vector3(0, 1, 0);
const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _turn = new THREE.Quaternion();
const _tilt = new THREE.Quaternion();
const between = (min, max) => min + Math.random() * (max - min);

export default class GroundDebris {
    /**
     * @param {THREE.Object3D} parent
     * @param {THREE.Vector3} center Where the slam landed, at floor height
     * @param {object} options { radius, speed, shape, yaw, width, endWidth, growth } as in Shockwave: "ring" spreads out to radius, "line" runs radius metres along yaw, width metres wide at first and endWidth at its end. growth(far) is how many times their normal size the hitboxes are there
     */
    constructor(parent, center, { radius, speed, shape = "ring", yaw = 0, width = 2.4, endWidth = width, growth = () => 1 }) { // AIMOD: + growth
        this.speed = speed;
        this.stones = [];
        const puffs = [];
        for (let far = 0.3, row = 0; far <= radius; far += ROW, row++) {
            const line = shape === "line";
            const wide = width + (endWidth - width) * (far / radius);
            const across = line ? wide : Math.PI * 2 * far; // metres of ground along this row
            const slabs = Math.max(3, Math.round(across / (line ? 0.75 + 0.35 * Math.min(1, far / 10) : 1.3)));
            for (let n = 0; n < slabs + CHIPS_PER_ROW; n++) {
                const chip = n >= slabs;
                const spot = chip ? Math.random() : (n + between(0.2, 0.8)) / slabs; // 0 to 1 along the row
                const reach = far + between(-0.2, 0.2);
                this.stones.push(this._stone(line ? yaw : yaw + spot * Math.PI * 2, line ? (spot - 0.5) * wide : 0, reach, chip, growth(far)));
            }
            if (row % 2) continue;
            const clouds = line ? Math.max(1, Math.round(across / 3)) : Math.max(2, Math.round(across / 3));
            for (let n = 0; n < clouds; n++) {
                const angle = line ? yaw : yaw + ((n + Math.random()) / clouds) * Math.PI * 2;
                const aside = line ? ((n + 0.5) / clouds - 0.5) * wide : 0;
                const at = [Math.sin(angle) * far + Math.cos(angle) * aside, 0, Math.cos(angle) * far - Math.sin(angle) * aside];
                puffs.push({ frame: (far / speed) * DUST_FPS, at, size: (line ? 0.8 : 1) * Math.sqrt(growth(far)) }); // AIMOD: + growth
            }
        }

        this.mesh = new THREE.InstancedMesh(slabGeometry(), stoneMaterial(), this.stones.length);
        this.mesh.name = "GroundDebris";
        const shade = new THREE.Color();
        this.stones.forEach((_, i) => this.mesh.setColorAt(i, shade.setScalar(between(0.45, 1.15)))); // told apart from the front, where they overlap
        this.mesh.position.copy(center);
        this.mesh.frustumCulled = false;
        this.mesh.receiveShadow = true;
        parent.add(this.mesh);
        this.dust = new DustPuffs(parent, puffs, { color: 0x4a4038, alpha: 0.22 });
        this.dust.mesh.position.copy(center);
        this.update(0);
    }

    _stone(angle, side, far, chip, grown) { // AIMOD: + grown
        const ahead = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
        const across = new THREE.Vector3(ahead.z, 0, -ahead.x);
        const size = chip
            ? new THREE.Vector3(between(0.07, 0.17), between(0.06, 0.12), between(0.07, 0.17))
            : new THREE.Vector3(between(0.5, 1.25), between(0.14, 0.26), between(0.5, 1.1));
        if (!chip) size.multiplyScalar(Math.sqrt(grown)); // AIGEN: higher more than wider, or they would hide each other
        return {
            chip,
            size,
            ahead,
            across, // turning around it tips the slab's top forward, the way the wave runs
            from: ahead.clone().multiplyScalar(far).addScaledVector(across, side),
            peak: far / this.speed, // when the wave is right under it
            rise: RISE * grown, // AIGEN: a bigger hitbox arrives earlier, so its stones do too
            hop: (chip ? between(0.9, 1.9) : between(0.35, 0.95)) * grown,
            push: chip ? between(1.5, 3.5) : between(0.15, 0.45), // metres it travels
            tilt: chip ? between(4, 12) : between(0.6, 1.7), // radians
            // which way it lies in the floor, and how far it tips to one side once it is up
            yaw: new THREE.Quaternion().setFromAxisAngle(UP, Math.random() * Math.PI * 2),
            lean: chip ? 0 : between(-0.6, 0.6),
        };
    }

    /** @param {number} time Seconds since the wave left */
    update(time) {
        this.stones.forEach((s, i) => {
            const age = time - s.peak;
            const shown = age > -s.rise && age < LIFE;
            if (shown) {
                const flight = THREE.MathUtils.clamp((age + s.rise) / (LIFE - SINK + s.rise), 0, 1); // 0 in the floor, 1 down again
                const up = age < 0 ? 1 - (age / s.rise) ** 2 : Math.max(0, 1 - (age / (LIFE - SINK)) ** 2);
                const sunk = THREE.MathUtils.smoothstep(age, LIFE - SINK, LIFE);
                _position.copy(s.from).addScaledVector(s.ahead, s.push * flight);
                _position.y = s.hop * up - s.size.y * 0.35 - sunk * (s.size.x + s.size.y);
                const tipped = s.chip ? flight : Math.min(1, 0.25 + flight * 3.5); // a slab is thrown up on its edge at once
                _turn.copy(s.yaw)
                    .premultiply(_tilt.setFromAxisAngle(s.across, s.tilt * tipped))
                    .premultiply(_tilt.setFromAxisAngle(s.ahead, s.lean * tipped));
            }
            _scale.copy(s.size).multiplyScalar(shown ? 1 : 0);
            this.mesh.setMatrixAt(i, _matrix.compose(_position, _turn, _scale));
        });
        this.mesh.instanceMatrix.needsUpdate = true;
        this.dust.update(time * DUST_FPS);
    }

    destroy() {
        this.dust.destroy();
        this.mesh.removeFromParent();
        this.mesh.dispose(); // only its own instances; the slab and its material are shared
    }

    /** AIGEN
     * prompt: build and compile everything while the enemy loads, so the first slam of a fight doesn't stutter
     */
    static prewarm(parent) {
        const debris = new GroundDebris(parent, new THREE.Vector3(0, -500, 0), { radius: 0.5, speed: 1 });
        debris.mesh.onAfterRender = () => {
            // never disposed: removing the dust's material would throw its shader away again
            debris.mesh.removeFromParent();
            debris.dust.mesh.removeFromParent();
        };
    }
}
