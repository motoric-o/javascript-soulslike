/** AIGEN
 * prompt 1: the arena collapses at the end of the verdant ending: stones fall around Orin, close the entrance and end the last shot, at the places and frames set in Blender
 * - Stones that land in the pool splash, the others raise dust
 * prompt 2: every stone is heard as it lands, larger ones louder and deeper
 * prompt 3: now and then a stone breaks right after it lands
 * - One draw call for all stones, one for the dust
 */
import * as THREE from "three";
import { playSfx } from "../audio/SoundFX.js";
import DustPuffs from "./DustPuffs.js";

const FACETS = 13;
const BREAKS_EVERY = 5; // stones, in the order they land
const BREAK_DELAY = 0.2; // seconds after the landing
const STONE = 0x6b5546;

const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _spin = new THREE.Quaternion();
const _turn = new THREE.Quaternion();

export default class Rockfall {
    /**
     * @param {number[][]} stones [start frame, landing frame, x, z, height it falls from, height it lies at, width, height, depth, x and z it starts from if it doesn't fall straight]
     * @param {ArenaPool | null} pool
     */
    constructor(parent, stones, pool) {
        this.pool = pool;
        this.landings = 0;
        this.stones = stones.map(([start, land, x, z, top, rest, w, h, d, fromX = x, fromZ = z]) => ({
            start, land,
            from: new THREE.Vector3(fromX, top, fromZ),
            to: new THREE.Vector3(x, rest, z),
            size: new THREE.Vector3(w, h, d),
            lying: new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.5, Math.random() * 6.28, (Math.random() - 0.5) * 0.5)),
            axis: new THREE.Vector3().randomDirection(),
            speed: 1.5 + Math.random() * 3,
            wet: Boolean(pool?.contains({ x, z })),
            landed: false,
        }));
        this.mesh = new THREE.InstancedMesh(chippedRock(), new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.95, metalness: 0, vertexColors: true }), stones.length);
        this.mesh.name = "Rockfall";
        this.mesh.frustumCulled = false;
        this.mesh.receiveShadow = true;
        parent.add(this.mesh);
        this.dust = new DustPuffs(parent, this.stones.filter((stone) => !stone.wet).map((stone) => ({
            frame: stone.land,
            at: [stone.to.x, stone.to.y - stone.size.y * 0.4, stone.to.z],
            size: 1.1 * Math.max(stone.size.x, stone.size.z),
        })));
    }

    /** @param {boolean} rehearsing Drawn behind the black screen: nothing may splash yet */
    update(frame, rehearsing) {
        this.stones.forEach((stone, i) => {
            const { start, land, from, to, size, lying, axis, speed } = stone;
            const fallen = THREE.MathUtils.clamp((frame - start) / (land - start), 0, 1);
            _position.lerpVectors(from, to, fallen);
            _position.y = from.y + (to.y - from.y) * fallen * fallen;
            _turn.copy(lying).premultiply(_spin.setFromAxisAngle(axis, (1 - fallen) * speed)); // turns until it lands
            _scale.copy(size).multiplyScalar(frame >= start ? 1 : 0);
            this.mesh.setMatrixAt(i, _matrix.compose(_position, _turn, _scale));
            if (rehearsing || stone.landed || fallen < 1) return;
            stone.landed = true;
            const width = Math.max(size.x, size.z);
            playSfx("stoneFall", { at: to, volume: 0.4 + 0.35 * width, rate: 1.2 - 0.2 * width });
            if (++this.landings % BREAKS_EVERY === 2) playSfx("stoneBreak", { at: to, volume: 0.4 + 0.35 * width, delay: BREAK_DELAY });
            if (!stone.wet) return;
            this.pool.splash(to, 1.1 + 0.9 * width);
            playSfx("stoneFallSplash", { at: to, volume: 0.4 + 0.35 * width });
        });
        this.mesh.instanceMatrix.needsUpdate = true;
        this.dust.update(frame);
    }

    destroy() {
        this.dust.destroy();
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
        this.mesh.dispose();
    }
}

/** A ball cut flat on random sides, one metre across; each side has its own shade. */
function chippedRock() {
    const cuts = Array.from({ length: FACETS }, () => ({ normal: new THREE.Vector3().randomDirection(), depth: 0.33 + Math.random() * 0.12 }));
    const geometry = new THREE.IcosahedronGeometry(1, 6);
    const { position } = geometry.attributes;
    const colors = new Float32Array(position.count * 3);
    const corner = new THREE.Vector3();
    const middle = new THREE.Vector3();
    const reach = (direction) => {
        let best = 0.5;
        let side = -1;
        cuts.forEach(({ normal, depth }, i) => {
            const toward = direction.dot(normal);
            if (toward <= 0.05 || depth / toward >= best) return;
            best = depth / toward;
            side = i;
        });
        return { best, side };
    };
    for (let i = 0; i < position.count; i += 3) {
        middle.set(0, 0, 0);
        for (let n = 0; n < 3; n++) middle.add(corner.fromBufferAttribute(position, i + n));
        const shade = 0.78 + 0.3 * ((reach(middle.normalize()).side * 0.37 + 1) % 1);
        for (let n = 0; n < 3; n++) {
            corner.fromBufferAttribute(position, i + n).normalize();
            corner.multiplyScalar(reach(corner).best);
            position.setXYZ(i + n, corner.x, corner.y, corner.z);
            colors.fill(shade, (i + n) * 3, (i + n) * 3 + 3);
        }
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometry.computeVertexNormals(); // three separate corners per face, so the sides stay flat
    return geometry;
}
