/** AIGEN
 * prompt 1: replace the solid flames of the campfires and lanterns with real fire particles: flames, embers, smoke and a glow
 * prompt 2: glowing coals and sparks in the blacksmith's forge, and steam over the cooking pots
 * prompt 3: curl fire tongues into an organic S-curve with richer rising embers and sparks for torches and braziers
 * - Made from the map itself: every LIGHT_ marker with the colour "fire" burns, the other colours only glow
 * - Where the model has a solid flame (material "Grey fire"), WorldScene leaves it out and the fire takes its exact place and size
 * - One draw call for all fires. The particles move in the vertex shader, so they cost no time in the game loop
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

const NEAR_MARKER = 3; // metres between a marker and the solid flame it belongs to
const BIG = 0.4; // metres; a solid flame at least this high is a campfire, not a lantern
const FLAME = 0, EMBER = 1, SMOKE = 2, HALO = 3, SPARK = 4, STEAM = 5;

/** How a light of each colour shines: the lamp that lights the walls, and the glow in the air. */
export const MAP_LIGHTS = Object.freeze({
    fire: Object.freeze({ color: 0xff7722, glow: 0xff8a3a, intensity: 11, distance: 18, flicker: true }),
    warm: Object.freeze({ color: 0xffab5e, glow: 0xffab5e, intensity: 10, distance: 16, flicker: true }),
    blue: Object.freeze({ color: 0x7fa8ff, glow: 0x7fa8ff, intensity: 14, distance: 26, flicker: false }),
    violet: Object.freeze({ color: 0x9a78ff, glow: 0x9a78ff, intensity: 13, distance: 24, flicker: false }),
    moon: Object.freeze({ color: 0xb4ccff, glow: 0xb4ccff, intensity: 6, distance: 20, flicker: false }),
});

/** The bed of coals in a forge. */
const COALS = Object.freeze({ color: 0xff5a1c, glow: 0xff5a1c, intensity: 6, distance: 10, flicker: true });

const vertexShader = /* glsl */`
    attribute vec4 aFire; // where its foot is, and how high it burns
    attribute float aWide;
    attribute float aKind;
    attribute vec4 aSeed;
    attribute vec3 aGlow;
    uniform float uTime;
    varying vec2 vSpot;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vAge;
    varying float vKind;
    varying float vSeed;

    void main() {
        float tall = aFire.w;
        float away = distance(cameraPosition, aFire.xyz);
        float turn = aSeed.y * 6.2832;
        vec3 at = aFire.xyz;
        vec2 size = vec2(0.0);
        float pull = 0.0; // metres toward the camera
        vAge = 0.0;
        vAlpha = 0.0;
        vTint = vec3(1.0);

        if (aKind < 0.5) { // flame: organic rising S-curve sway
            vAge = fract(uTime * mix(1.05, 1.75, aSeed.x) + aSeed.z);
            float sPhase = vAge * 5.2 - uTime * 3.6 + aSeed.y * 6.2832;
            at.xz += vec2(cos(turn), sin(turn)) * aWide * sqrt(aSeed.w) * (1.0 - vAge * 0.82);
            at.xz += vec2(sin(sPhase), cos(sPhase * 0.85 + 1.1)) * 0.16 * tall * smoothstep(0.0, 0.35, vAge);
            at.y += tall * (0.10 + vAge * 0.82 * mix(0.75, 1.15, aSeed.w));
            float wide = tall * 0.25 * (1.0 - 0.58 * vAge) * smoothstep(0.0, 0.14, vAge) + 0.0007 * away;
            size = vec2(wide, wide * 2.15);
            vAlpha = smoothstep(0.0, 0.14, vAge) * (1.0 - smoothstep(0.55, 1.0, vAge));
            vTint = mix(vec3(1.0, 0.72, 0.28), vec3(1.0, 0.24, 0.03), smoothstep(0.08, 0.78, vAge));
        } else if (aKind < 1.5) { // ember
            vAge = fract(uTime * mix(0.3, 0.6, aSeed.x) + aSeed.z);
            at.xz += vec2(cos(turn), sin(turn)) * aWide * 0.8;
            at.xz += vec2(sin(uTime * 1.9 + aSeed.w * 40.0), cos(uTime * 1.5 + aSeed.x * 40.0)) * 0.28 * tall * vAge;
            at.y += tall * (0.3 + vAge * mix(1.4, 3.0, aSeed.w));
            size = vec2(0.006 + 0.005 * aSeed.w + 0.0008 * away);
            vAlpha = smoothstep(0.0, 0.05, vAge) * (1.0 - vAge) * (0.6 + 0.4 * sin(uTime * 17.0 + aSeed.y * 50.0)) * (1.0 - smoothstep(25.0, 45.0, away));
            vTint = vec3(1.0, 0.42, 0.1);
        } else if (aKind < 2.5) { // smoke
            vAge = fract(uTime * mix(0.14, 0.2, aSeed.x) + aSeed.z);
            at.xz += vec2(cos(turn), sin(turn)) * aWide * 0.6 + vec2(0.7, 0.25) * tall * vAge * vAge;
            at.xz += vec2(sin(uTime * 0.6 + aSeed.w * 20.0), cos(uTime * 0.5 + aSeed.y * 20.0)) * 0.2 * tall * vAge;
            at.y += tall * (0.8 + vAge * 4.0);
            size = vec2(tall * mix(0.22, 1.0, vAge));
            vAlpha = smoothstep(0.0, 0.2, vAge) * (1.0 - smoothstep(0.35, 1.0, vAge)) * (1.0 - smoothstep(50.0, 80.0, away));
        } else if (aKind > 4.5) { // steam
            vAge = fract(uTime * mix(0.28, 0.4, aSeed.x) + aSeed.z);
            at.xz += vec2(cos(turn), sin(turn)) * aWide * sqrt(aSeed.w) + vec2(-0.3, 0.12) * vAge * vAge;
            at.xz += vec2(sin(uTime * 0.9 + aSeed.w * 20.0), cos(uTime * 0.8 + aSeed.y * 20.0)) * 0.08 * vAge;
            at.y += tall * vAge;
            size = vec2(mix(0.1, 0.38, vAge));
            vAlpha = smoothstep(0.0, 0.2, vAge) * (1.0 - smoothstep(0.3, 1.0, vAge)) * (1.0 - smoothstep(25.0, 40.0, away));
        } else if (aKind > 3.5) { // sparks: a handful jumps out together every few seconds
            float group = floor(aSeed.w * 3.0);
            float since = mod(uTime + group * 2.3, 4.1 + group * 1.7) - aSeed.z * 0.12;
            vAge = since / mix(0.5, 1.0, aSeed.x);
            if (since > 0.0 && vAge < 1.0) {
                at.xz += vec2(cos(turn), sin(turn)) * (aWide * 0.5 + mix(0.15, 0.7, aSeed.x) * since);
                at.y += 0.05 + mix(1.0, 2.1, aSeed.z) * since - 2.4 * since * since;
                size = vec2(0.006 + 0.0008 * away);
                vAlpha = (1.0 - vAge) * (1.0 - smoothstep(25.0, 40.0, away));
            }
            vTint = vec3(1.0, 0.55, 0.16);
        } else { // the glow in the air around it
            at.y += tall * 0.45;
            size = vec2(aWide + 0.006 * away);
            pull = min(aWide * 0.5, away * 0.4);
            vAlpha = 0.88 + aSeed.x * (0.08 * sin(uTime * 8.2 + aSeed.y * 30.0) + 0.05 * sin(uTime * 14.5 + aSeed.z * 30.0));
            vAlpha *= 1.0 - smoothstep(160.0, 260.0, away);
            vTint = aGlow;
        }
        vec4 view = viewMatrix * vec4(at, 1.0);
        view.xyz *= 1.0 - pull / max(length(view.xyz), 0.01);
        view.xy += position.xy * 2.0 * size;
        gl_Position = vAlpha > 0.002 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
        vSpot = position.xy * 2.0;
        vKind = aKind;
        vSeed = aSeed.y;
    }
`;

const fragmentShader = /* glsl */`
    uniform float uTime;
    varying vec2 vSpot;
    varying vec3 vTint;
    varying float vAlpha;
    varying float vAge;
    varying float vKind;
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

    // The colour is added to the picture; only smoke also covers what is behind it (alpha)
    void main() {
        float d = length(vSpot);
        vec3 light = vec3(0.0);
        float cover = 0.0;
        if (vKind < 0.5) {
            vec2 p = vSpot;
            float h = clamp(p.y * 0.5 + 0.5, 0.0, 1.0);
            // Graceful S-curve bend along the flame tongue from base to flickering tip
            p.x -= sin(h * 5.0 - uTime * 4.4 + vSeed * 25.0) * 0.28 * smoothstep(0.05, 0.9, h);
            p.x /= mix(1.0, 0.26, pow(h, 1.15)); // narrow curling tip
            float torn = noise(vec2(p.x * 1.7 + vSeed * 90.0, vSpot.y * 1.8 - uTime * 2.8 + vSeed * 70.0));
            float body = 1.0 - smoothstep(0.18, 1.0, length(p) + (torn - 0.45) * 0.85 + vAge * 0.28);
            body *= 1.0 - smoothstep(0.7, 1.0, max(abs(vSpot.x), abs(vSpot.y)));
            light = (vTint + vec3(0.3, 0.34, 0.18) * body * (1.0 - vAge)) * body * vAlpha * 0.92;
        } else if (vKind < 1.5 || (vKind > 3.5 && vKind < 4.5)) {
            light = vTint * (1.0 - smoothstep(0.2, 1.0, d)) * vAlpha * 3.0;
        } else if (vKind < 2.5) {
            float puff = noise(vSpot * 1.6 + vSeed * 60.0 + vec2(0.0, -uTime * 0.25));
            cover = (1.0 - smoothstep(0.1, 1.0, d + (puff - 0.5) * 0.7)) * (1.0 - smoothstep(0.8, 1.0, d)) * vAlpha * 0.17;
            light = mix(vec3(0.16, 0.09, 0.05), vec3(0.055, 0.07, 0.1), smoothstep(0.0, 0.3, vAge)) * cover;
        } else if (vKind > 4.5) {
            float puff = noise(vSpot * 1.4 + vSeed * 60.0 + vec2(0.0, -uTime * 0.4));
            cover = (1.0 - smoothstep(0.0, 1.0, d + (puff - 0.5) * 0.8)) * (1.0 - smoothstep(0.8, 1.0, d)) * vAlpha * 0.5;
            light = mix(vec3(0.42, 0.33, 0.27), vec3(0.2, 0.25, 0.34), smoothstep(0.0, 0.5, vAge)) * cover;
        } else {
            float soft = max(1.0 - d, 0.0);
            light = vTint * soft * soft * (0.1 + 0.35 * soft * soft) * vAlpha;
        }
        gl_FragColor = vec4(light, cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

const coalVertex = /* glsl */`
    varying vec3 vAt;
    void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * at;
    }
`;

// Added on top of the dark stones: hot between them, with heat that slowly wanders
const coalFragment = /* glsl */`
    uniform float uTime;
    uniform vec3 uMiddle;
    uniform vec3 uSize;
    varying vec3 vAt;

    float hash(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
    }
    float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        vec4 low = vec4(hash(i), hash(i + vec3(1, 0, 0)), hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)));
        vec4 high = vec4(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)));
        vec4 z = mix(low, high, f.z);
        return mix(mix(z.x, z.y, f.x), mix(z.z, z.w, f.x), f.y);
    }

    void main() {
        vec3 from = (vAt - uMiddle) / uSize; // -0.5 to 0.5
        float cracks = 1.0 - abs(noise(vAt * 34.0) * 2.0 - 1.0);
        float heat = noise(vAt * 9.0 + vec3(0.0, uTime * 0.25, uTime * 0.12));
        float hot = 1.0 - smoothstep(0.15, 0.62, length(from.xz));
        hot *= 1.0 - 0.45 * smoothstep(-0.2, 0.5, from.y); // the tops are covered in ash
        hot *= 0.35 + 0.95 * heat + 0.1 * sin(uTime * 1.1);
        float glow = hot * (0.25 + 1.1 * cracks * cracks);
        gl_FragColor = vec4(mix(vec3(0.9, 0.07, 0.01), vec3(1.0, 0.42, 0.08), smoothstep(0.25, 0.9, glow)) * glow * 1.5, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

/** The same number for the same input, so nothing changes between two visits. */
function random(seed) {
    const value = Math.sin(seed * 91.7) * 43758.5453;
    return value - Math.floor(value);
}

/**
 * Where it burns and where it only glows.
 * @param {object[]} markers the map's light markers: position, properties.color, and properties.size for the height of a flame in metres
 * @param {THREE.Box3[]} flames the solid flames of the model
 */
export function findFires(markers, flames) {
    const left = [...flames];
    const middle = new THREE.Vector3();
    const height = (box) => box.max.y - box.min.y;
    const asFire = (box) => {
        const big = height(box) >= BIG;
        box.getCenter(middle);
        return { foot: new THREE.Vector3(middle.x, box.min.y, middle.z), big, tall: big ? height(box) * 1.6 : height(box) * 1.25 };
    };
    const fires = markers.map(({ name, position, properties = {} }) => {
        const look = MAP_LIGHTS[properties.color] ?? MAP_LIGHTS.warm;
        const lamp = new THREE.Vector3(...position);
        const burns = look === MAP_LIGHTS.fire;
        const halo = properties.halo !== false; // AIGEN: allow fill/ambient markers to light without drawing a floating orb
        const nearest = burns && left
            .map((box) => ({ box, away: box.distanceToPoint(lamp) }))
            .filter(({ away }) => away < NEAR_MARKER)
            .sort((a, b) => a.away - b.away)[0]?.box;
        if (nearest) {
            left.splice(left.indexOf(nearest), 1);
            return { name, look, lamp: nearest.getCenter(new THREE.Vector3()), burns, halo, ...asFire(nearest) };
        }
        const tall = Number(properties.size) || 0.3;
        return { name, look, lamp, burns, halo, foot: lamp.clone().setY(lamp.y - tall * 0.4), big: tall >= BIG, tall };
    });
    // a flame without a marker still burns, but lights nothing
    return [...fires, ...left.map((box) => ({ look: MAP_LIGHTS.fire, lamp: null, burns: true, ...asFire(box) }))];
}

/** @param {THREE.BufferGeometry[]} beds the coals of every forge, in world space */
export function findCoals(beds) {
    return beds.map((bed) => {
        bed.computeBoundingBox();
        const foot = bed.boundingBox.getCenter(new THREE.Vector3()).setY(bed.boundingBox.max.y - 0.03);
        return { look: COALS, lamp: foot.clone().setY(foot.y + 0.3), burns: false, big: false, tall: 0.3, foot, bed };
    });
}

/** @param {THREE.Vector3[]} rims the middle of every cooking pot's opening */
export function findPots(rims) {
    return rims.map((foot) => ({ look: MAP_LIGHTS.fire, lamp: null, burns: false, big: false, tall: 1.1, foot, pot: true }));
}

export default class MapFires {
    /** @param {ReturnType<typeof findFires>} fires */
    constructor(fires, parent) {
        const rows = [];
        const glow = new THREE.Color();
        this.coals = [];
        for (const { look, burns, halo, foot, big, tall, bed, pot } of fires) {
            glow.set(look.glow);
            const add = (kind, count, wide) => {
                for (let i = 0; i < count; i++) {
                    const n = rows.length * 4;
                    const seed = [random(n + 1), random(n + 2), random(n + 3), random(n + 4)];
                    if (kind === HALO) seed[0] = look.flicker ? 1 : 0;
                    rows.push({ foot, tall, kind, wide, seed, glow: glow.toArray() });
                }
            };
            if (pot) {
                add(STEAM, 14, 0.14);
                continue;
            }
            if (halo !== false) add(HALO, 1, big ? 2.2 : 0.85); // AIMOD: skip floating orb halo when marker sets halo: false
            if (bed) {
                add(EMBER, 6, 0.14);
                add(SPARK, 24, 0.14);
                this.coals.push(this._addCoals(bed, parent));
            }
            if (!burns) continue;
            if (big) {
                add(SMOKE, 9, tall * 0.2);
                add(SPARK, 10, tall * 0.18); // rising ember sparks from braziers, firepits and fireplaces
            }
            add(FLAME, big ? 32 : 12, tall * (big ? 0.24 : 0.14));
            add(EMBER, big ? 18 : 4, tall * 0.22);
        }
        const plane = new THREE.PlaneGeometry(1, 1);
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.index = plane.index;
        geometry.setAttribute("position", plane.attributes.position);
        const each = (name, size, read) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(read)), size));
        each("aFire", 4, ({ foot, tall }) => [foot.x, foot.y, foot.z, tall]);
        each("aWide", 1, ({ wide }) => [wide]);
        each("aKind", 1, ({ kind }) => [kind]);
        each("aSeed", 4, ({ seed }) => seed);
        each("aGlow", 3, (row) => row.glow);
        geometry.instanceCount = rows.length;
        this.mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: { uTime: game.Render?.uniforms.uTime ?? { value: 0 } },
            transparent: true,
            depthWrite: false,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
        }));
        this.mesh.name = "MapFires";
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 6;
        parent.add(this.mesh);
    }

    _addCoals(bed, parent) {
        const box = bed.boundingBox;
        const mesh = new THREE.Mesh(bed, new THREE.ShaderMaterial({
            vertexShader: coalVertex,
            fragmentShader: coalFragment,
            uniforms: {
                uTime: game.Render?.uniforms.uTime ?? { value: 0 },
                uMiddle: { value: box.getCenter(new THREE.Vector3()) },
                uSize: { value: box.getSize(new THREE.Vector3()) },
            },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
        }));
        mesh.name = "ForgeCoals";
        parent.add(mesh);
        return mesh;
    }

    dispose() {
        for (const coal of this.coals) {
            coal.removeFromParent();
            coal.geometry.dispose();
            coal.material.dispose();
        }
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.mesh.material.dispose();
    }
}
