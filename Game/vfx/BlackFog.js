/** AIGEN
 * prompt 1: black fog that gathers around the King, covers him completely while he changes, and drifts away to show Orin's form; usable for any character and color
 * prompt 2: it was blurry; draw it like the black clouds that trail behind the Memories (ArenaMemories), so they look like one thing
 * prompt 3: no red outline, only black, and each cloud gets more transparent toward the end of its life so the fog isn't so solid
 * prompt 4: also a few loose clouds that drift around someone for as long as he is there (CloudAura.js)
 * prompt 5: those clouds belong to parts of his body, not to the place he stands on; they floated above him when he rolled
 * prompt 6: many thin, see-through ones like the fog at his feet, instead of a few solid ones
 * prompt 7: keep those closer to him, and add clouds he leaves behind, which stay where they were let go
 * prompt 8: red sparks that fly off him
 * - The same formula as those clouds, and the same size of detail however large a puff is. Stretching the detail over large puffs is what blurred it
 * - follow(actor) keeps it on a posed character's bones, so it hugs him kneeling as well as standing
 * - update(dt, { body, clear, ground, specks }) sets each part, 0 to 1. body 1 hides him completely, clear 1 has blown it all away
 * - With { wisps, trail, sparks } it is only that many loose clouds, and that many clouds and sparks to let go with drop() and spark(); update() takes { wisps } instead
 * - One draw call, moved entirely in the vertex shader; premultiplied blending, so smoke covers and never adds light (like WaveCloud)
 */
import * as THREE from "three";

const BONES = [
    "Head", "UpperTorso", "LowerTorso",
    "LeftUpperArm", "LeftLowerArm", "LeftHand", "RightUpperArm", "RightLowerArm", "RightHand",
    "LeftUpperLeg", "LeftLowerLeg", "LeftFoot", "RightUpperLeg", "RightLowerLeg", "RightFoot",
];
const PLACES = [...BONES.keys(), 0, 0, 0, 0, 1]; // which bone each puff belongs to; extra ones for the head, which has no neighbours to help cover it
const GROUND = 0;
const BODY = 1;
const SPECK = 2;
const WISP = 3;
const TRAIL = 4;
const TRAIL_LIFE = 1.8; // seconds
const SPARK = 5;
const SPARK_LIFE = 1.5;
const WISP_PLACES = ["Head", "UpperTorso", "LeftUpperArm", "RightUpperArm", "LowerTorso", "Head", "RightLowerLeg", "UpperTorso", "LeftLowerLeg"].map((name) => BONES.indexOf(name)); // not the hands: they are too fast in a swing
const PUFFS = [[GROUND, 90], [BODY, 320], [SPECK, 110]]; // drawn in this order

const vertexShader = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    attribute vec2 aPuff; // kind, bone
    attribute vec4 aSeed;
    attribute vec4 aDropped; // where and when a trailing cloud was let go
    uniform float uTime;
    uniform float uBody;
    uniform float uClear;
    uniform float uGround;
    uniform float uSpecks;
    uniform float uWisps;
    uniform float uScale;
    uniform vec3 uFeet;
    uniform vec3 uBones[${BONES.length}];
    varying vec2 vUv2;
    varying float vAlpha;
    varying float vKind;
    varying float vSeed;
    varying float vLight;
    varying float vHeight;
    varying float vNear;
    varying float vDetail;
    varying float vUp;

    void main() {
        float kind = aPuff.x;
        float order = fract(aSeed.x * 7.31 + aSeed.w * 3.17); // which puffs come first as it gets thicker
        vec3 centre;
        float size;
        float alpha;
        float nearer = 0.0; // metres its depth is pulled to the camera
        vLight = 1.0;

        if (kind < 0.5) { // low fog that creeps around his feet
            float angle = aSeed.x * 6.2832 + uTime * (0.05 + 0.06 * aSeed.y);
            float radius = (0.3 + sqrt(aSeed.y) * 2.6) * uScale * (0.75 + 0.25 * uGround);
            centre = uFeet + vec3(sin(angle) * radius, (0.14 + aSeed.z * 0.16) * uScale, cos(angle) * radius);
            size = (0.75 + aSeed.w * 0.7) * uScale;
            alpha = 0.36 * smoothstep(order * 0.8, order * 0.8 + 0.25, uGround) * (0.7 + 0.3 * sin(uTime * 0.7 + aSeed.w * 30.0));
            nearer = (0.12 + 0.6 * smoothstep(0.45, 1.0, uBody) * (1.0 - uClear)) * uScale;
            vLight = 0.35;
        } else if (kind < 1.5) { // smoke that comes out of his body
            float age = fract(uTime * (0.22 + aSeed.x * 0.16) + aSeed.y);
            vec3 dir = normalize(vec3(sin(aSeed.z * 6.2832), (aSeed.w - 0.35) * 1.3, cos(aSeed.z * 6.2832)));
            vec3 bone = uBones[int(aPuff.y + 0.5)];
            float thick = smoothstep(0.45, 1.0, uBody);
            centre = bone + dir * (0.08 + age * (0.2 + 0.22 * thick)) * uScale;
            centre.y += age * age * 0.45 * uScale;
            vec3 blown = vec3(bone.x - uFeet.x, 0.0, bone.z - uFeet.z) * 0.6 + vec3(dir.x, 0.35 + 0.5 * aSeed.w, dir.z) * (0.7 + 0.8 * aSeed.x);
            centre += blown * uClear * (1.3 - 0.3 * uClear) * uScale;
            centre.y = max(centre.y, uFeet.y + 0.08);
            size = (0.26 + 0.24 * aSeed.w + age * 0.3) * uScale * (0.8 + 0.45 * thick + 0.5 * uClear);
            alpha = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.3, 1.0, age)) * smoothstep(order * 0.85, order * 0.85 + 0.15, uBody);
            // most puffs leave early and a few linger; if all left evenly, he would show all at once when the last layer goes
            float leaves = min(-log(max(1.0 - order, 0.02)) * 0.2, 0.68);
            alpha *= mix(0.6, 1.0, thick) * (1.0 - smoothstep(leaves, leaves + 0.3, uClear));
            nearer = mix(-0.4, 1.15, thick) * uScale; // thin smoke stays behind him, thick smoke covers him
            vLight = (0.75 + 0.5 * aSeed.x) * mix(0.55, 1.25, clamp((centre.y - uFeet.y) / (2.0 * uScale), 0.0, 1.0)); // darker toward the floor
        } else if (kind < 2.5) { // specks of him that rise and burn out
            float age = fract(uTime * (0.1 + aSeed.x * 0.12) + aSeed.y);
            float angle = aSeed.z * 6.2832 + age * 2.2;
            float radius = (0.25 + aSeed.w * 1.25) * uScale;
            centre = uFeet + vec3(sin(angle) * radius, age * (1.1 + aSeed.x * 1.2) * uScale, cos(angle) * radius);
            size = (0.012 + 0.022 * aSeed.x * aSeed.x) * uScale;
            alpha = sin(age * 3.1416) * smoothstep(order * 0.9, order * 0.9 + 0.1, uSpecks);
        } else if (kind < 3.5) { // loose clouds that circle him slowly
            float age = fract(uTime * (0.09 + aSeed.x * 0.07) + aSeed.y);
            float angle = aSeed.z * 6.2832 + uTime * (0.22 + 0.2 * aSeed.w);
            float radius = (0.2 + aSeed.w * 0.38) * uScale;
            centre = uBones[int(aPuff.y + 0.5)];
            centre += vec3(sin(angle) * radius, (order * 0.3 - 0.1 + age * 0.3) * uScale, cos(angle) * radius);
            size = (0.42 + 0.36 * aSeed.x + age * 0.2) * uScale;
            alpha = 0.17 * sin(age * 3.1416) * uWisps; // thin: with this many, more of it adds up to one black smear
            vLight = 0.8;
        } else if (kind < 4.5) { // clouds he left behind: they stay there, spread a little and fade
            float age = clamp((uTime - aDropped.w) / (${TRAIL_LIFE.toFixed(1)} * (0.6 + 0.4 * aSeed.x)), 0.0, 1.0);
            centre = aDropped.xyz + vec3(aSeed.x - 0.5, 0.5 * aSeed.z, aSeed.w - 0.5) * age * 0.5 * uScale;
            size = (0.4 + 0.3 * aSeed.w + age * 0.45) * uScale;
            alpha = 0.26 * smoothstep(0.0, 0.08, age) * (1.0 - age) * uWisps;
            vLight = 0.8;
        } else { // sparks: thrown off, then carried up while they burn out
            float age = clamp((uTime - aDropped.w) / (${SPARK_LIFE.toFixed(1)} * (0.45 + 0.55 * aSeed.x)), 0.0, 1.0);
            float angle = aSeed.z * 6.2832;
            float away = 0.25 + (1.0 - (1.0 - age) * (1.0 - age)) * (0.2 + 0.5 * aSeed.w); // from his surface: inside him nobody would see them
            centre = aDropped.xyz + vec3(sin(angle) * away, age * (0.35 + 0.75 * aSeed.y), cos(angle) * away) * uScale;
            centre += vec3(sin(age * 9.0 + aSeed.x * 20.0), 0.0, cos(age * 8.0 + aSeed.y * 20.0)) * 0.05 * uScale;
            size = (0.04 + 0.045 * aSeed.w * aSeed.w) * uScale * (1.0 - 0.6 * age);
            alpha = step(0.0001, age) * (1.0 - smoothstep(0.45, 1.0, age)) * (0.75 + 0.25 * sin(uTime * 30.0 + aSeed.x * 40.0)) * uWisps;
        }

        vec4 mvPosition = modelViewMatrix * vec4(centre, 1.0);
        vNear = smoothstep(0.35, 1.3, -mvPosition.z); // never a black screen when one drifts into the camera
        float turn = aSeed.w * 6.2832 + uTime * (aSeed.x - 0.5) * 0.7;
        vec2 corner = position.xy * size;
        if (kind < 0.5) corner = vec2(corner.x * 1.5, corner.y * 0.55); // flat, along the floor
        else corner = vec2(corner.x * cos(turn) - corner.y * sin(turn), corner.x * sin(turn) + corner.y * cos(turn));
        mvPosition.xy += corner;
        gl_Position = projectionMatrix * mvPosition;
        vHeight = dot(vec3(viewMatrix[1]), mvPosition.xyz - (viewMatrix * vec4(uFeet, 1.0)).xyz) / uScale;
        // depth nearer to the camera, so a puff inside his body still covers him
        vec4 front = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + nearer, -0.1), 1.0);
        gl_Position.z = front.z / front.w * gl_Position.w;
        if (alpha <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);

        vUv2 = position.xy * 2.0;
        vAlpha = alpha;
        vUp = (corner.y / size) * 2.0;
        vDetail = max(size / (0.5 * uScale), 1.0); // a Memory's cloud is about 0.5 m
        vKind = kind;
        vSeed = aSeed.w * 37.0 + aSeed.x * 11.0;
        #include <fog_vertex>
    }
`;

const fragmentShader = /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    uniform vec3 uSmoke;
    uniform vec3 uEdge;
    uniform float uTime;
    uniform float uBody;
    uniform float uClear;
    varying vec2 vUv2;
    varying float vAlpha;
    varying float vKind;
    varying float vSeed;
    varying float vLight;
    varying float vHeight; // above the floor
    varying float vNear;
    varying float vDetail;
    varying float vUp;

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
        float d = length(vUv2);
        if (d > 1.0) discard;
        // no hard line where it meets the floor; the thickest fog reaches lower, to cover his feet
        float hidden = smoothstep(0.45, 1.0, uBody) * (1.0 - uClear);
        float floorFade = smoothstep(mix(0.02, -0.12, hidden), mix(0.22, 0.0, hidden), vHeight);
        vec3 color;
        float alpha;
        if (vKind > 4.5) {
            alpha = vAlpha * (1.0 - d) * (1.0 - d);
            color = mix(uEdge, vec3(1.0, 0.75, 0.5), smoothstep(0.55, 0.0, d) * 0.6) * 3.0; // hot in the middle
        } else if (vKind > 1.5 && vKind < 2.5) {
            alpha = vAlpha * (1.0 - d * d) * floorFade;
            color = mix(uSmoke, uEdge * 0.35, step(0.72, fract(vSeed)) * (1.0 - d * d)); // some still glow
        } else {
            vec2 p = vUv2 * 1.7 * vDetail + vSeed;
            float n = noise(p) * 0.6 + noise(p * 2.3 + uTime * 0.6) * 0.4;
            float shape = smoothstep(0.0, 0.5 / vDetail, (1.0 - d) - (0.6 - n) * 0.7);
            // faint charcoal toward the top of each cloud, or a pile of them is one flat black patch
            color = uSmoke * (0.5 + n) * vLight;
            if (vKind > 0.5) color += vec3(0.034, 0.03, 0.032) * n * n * smoothstep(-0.5, 0.9, vUp) * vLight;
            alpha = vAlpha * shape * floorFade;
        }
        alpha *= vNear;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, vKind > 4.5 ? 0.0 : alpha); // sparks add light, smoke covers
    }
`;

function buildGeometry(kinds) {
    const total = kinds.reduce((sum, [, count]) => sum + count, 0);
    const puffs = new Float32Array(total * 2);
    let i = 0;
    for (const [kind, count] of kinds) {
        for (let n = 0; n < count; n++, i++) {
            const places = kind === WISP ? WISP_PLACES : PLACES;
            puffs.set([kind, places[n % places.length]], i * 2);
        }
    }
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute("position", plane.attributes.position);
    geometry.setAttribute("aPuff", new THREE.InstancedBufferAttribute(puffs, 2));
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(new Float32Array(total * 4).map(() => Math.random()), 4));
    const dropped = new THREE.InstancedBufferAttribute(new Float32Array(total * 4).fill(-1000), 4); // long gone
    dropped.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("aDropped", dropped);
    geometry.instanceCount = total;
    return geometry;
}

export default class BlackFog {
    constructor(parent, { color = 0x0a0405, edge = 0xff1f1a, wisps = 0, trail = 0, sparks = 0 } = {}) {
        this.loose = wisps > 0;
        this._trail = { first: 0, count: trail, next: 0 };
        this._sparks = { first: trail + wisps, count: sparks, next: 0 };
        this.material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
                uTime: { value: 0 },
                uBody: { value: 0 },
                uClear: { value: 0 },
                uGround: { value: 0 },
                uSpecks: { value: 0 },
                uWisps: { value: 0 },
                uScale: { value: 1 },
                uFeet: { value: new THREE.Vector3() },
                uBones: { value: BONES.map(() => new THREE.Vector3()) },
                uSmoke: { value: new THREE.Color(color) },
                uEdge: { value: new THREE.Color(edge) },
            }]),
            fog: true,
            transparent: true,
            depthWrite: false,
            blending: THREE.CustomBlending,
            blendSrc: THREE.OneFactor,
            blendDst: THREE.OneMinusSrcAlphaFactor,
        });
        this.mesh = new THREE.Mesh(buildGeometry(wisps ? [[TRAIL, trail], [WISP, wisps], [SPARK, sparks]] : PUFFS), this.material);
        this.mesh.name = "BlackFog";
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 4;
        parent.add(this.mesh);
    }

    /** @param {{ model: ModelObject, boneAt(name: string, out: THREE.Vector3): THREE.Vector3 }} actor */
    follow(actor) {
        const u = this.material.uniforms;
        BONES.forEach((name, i) => actor.boneAt(name, u.uBones.value[i]));
        const left = u.uBones.value[BONES.indexOf("LeftFoot")];
        const right = u.uBones.value[BONES.indexOf("RightFoot")];
        u.uFeet.value.addVectors(left, right).multiplyScalar(0.5);
        u.uFeet.value.y = Math.min(...(this.loose ? u.uBones.value : [left, right]).map((bone) => bone.y)) - 0.1; // in a roll his feet are above him
        u.uScale.value = actor.model.root.scale.y;
    }

    /** Leave a cloud behind at a place; the oldest one is used again. */
    drop(position) {
        this._letGo(this._trail, position);
    }

    spark(position) {
        this._letGo(this._sparks, position);
    }

    _letGo(pool, position) {
        if (!pool.count) return;
        const { aDropped } = this.mesh.geometry.attributes;
        aDropped.setXYZW(pool.first + pool.next, position.x, position.y, position.z, this.material.uniforms.uTime.value);
        aDropped.needsUpdate = true;
        pool.next = (pool.next + 1) % pool.count;
    }

    clearTrail() {
        const { aDropped } = this.mesh.geometry.attributes;
        aDropped.array.fill(-1000);
        aDropped.needsUpdate = true;
    }

    update(dt, { body = 0, clear = 0, ground = 0, specks = 0, wisps = 0 }) {
        const u = this.material.uniforms;
        u.uTime.value += dt;
        u.uBody.value = body;
        u.uClear.value = clear;
        u.uGround.value = ground;
        u.uSpecks.value = specks;
        u.uWisps.value = wisps;
    }

    destroy() {
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.material.dispose();
    }
}
