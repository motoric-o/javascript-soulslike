/** AIGEN
 * prompt: make the wave attack a wall of rolling cloud like the dark blast instead of a flat ring, so it looks dangerous
 * - The look of a Shockwave: smoke that rolls over itself, a glow at its foot, a trail behind it and sparks ahead of it
 * - The smoke is laid around the wave's sphere hitboxes, so the cloud is where it hurts
 * - One draw call, moved entirely in the vertex shader from uTime; the owner calls update()
 * - Premultiplied blending: smoke covers what is behind it, glow and sparks only add light
 */
import * as THREE from "three";

const GLOW = 0;
const FRONT = 1;
const TRAIL = 2;
const SPARK = 3;

export const CLOUD_LINGER = 0.85; // seconds the smoke needs to thin out after the wave has stopped

const vertexShader = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    attribute vec2 aPuff; // kind, angle
    attribute vec4 aSeed;
    uniform float uTime;
    uniform float uSpeed;
    uniform float uMaxRadius;
    uniform float uSphere;
    varying vec2 vUv2;
    varying float vAlpha;
    varying float vKind;
    varying float vSeed;

    void main() {
        float kind = aPuff.x;
        float travel = uMaxRadius / uSpeed;
        float front = min(uTime * uSpeed, uMaxRadius);
        float grow = 0.35 + 0.65 * smoothstep(0.0, 1.8, front);
        float ending = 1.0 - smoothstep(travel, travel + 0.45, uTime);
        float radial = 0.0;
        float y = 0.0;
        float size = 0.0;
        float alpha = 0.0;

        if (kind < 0.5) { // glow at the foot of the wall
            radial = front + 0.15 + aSeed.x * 0.3;
            y = 0.1 + aSeed.z * 0.45;
            size = (0.9 + aSeed.y * 0.7) * grow;
            alpha = (0.3 + 0.25 * sin(uTime * 25.0 + aSeed.w * 40.0)) * ending;
        } else if (kind < 1.5) { // smoke rolling forward over itself
            float roll = aSeed.x * 6.2832 + uTime * 7.0;
            float arm = uSphere * (0.25 + 0.75 * aSeed.y) * grow;
            radial = front + sin(roll) * arm;
            y = uSphere * 0.95 * grow + cos(roll) * arm;
            size = uSphere * (1.3 + aSeed.z * 1.1) * grow;
            alpha = 0.9 * ending;
        } else if (kind < 2.5) { // smoke left behind
            float birth = aSeed.x * travel;
            float age = uTime - birth;
            float k = age / (0.4 + 0.45 * aSeed.y);
            radial = birth * uSpeed + uSpeed * 0.3 * age;
            y = 0.2 + aSeed.z * uSphere * 1.6 + age * 1.1;
            size = 0.8 + max(k, 0.0) * 1.5;
            alpha = k < 0.0 || k > 1.0 ? 0.0 : 0.5 * (1.0 - k) * smoothstep(0.0, 0.15, k);
        } else { // sparks
            float birth = aSeed.x * travel;
            float age = uTime - birth;
            float k = age / (0.25 + 0.3 * aSeed.y);
            radial = birth * uSpeed + age * uSpeed * (0.8 + 0.7 * aSeed.y);
            y = 0.3 + aSeed.z + age * (1.0 + 4.0 * aSeed.w) - 6.0 * age * age;
            size = 0.045 + 0.05 * aSeed.w;
            alpha = k < 0.0 || k > 1.0 ? 0.0 : 1.0 - k;
        }

        vec3 centre = vec3(sin(aPuff.y) * radial, y, cos(aPuff.y) * radial);
        vec4 mvPosition = modelViewMatrix * vec4(centre, 1.0);
        alpha *= smoothstep(0.6, 2.2, -mvPosition.z); // never a black screen when it rolls over the camera

        float turn = (aSeed.w - 0.5) * (6.0 + uTime * 5.0);
        vec2 corner = position.xy * size;
        mvPosition.xy += vec2(corner.x * cos(turn) - corner.y * sin(turn), corner.x * sin(turn) + corner.y * cos(turn));
        gl_Position = projectionMatrix * mvPosition;
        // depth a little nearer to the camera, so the floor doesn't cut the puffs in a straight line
        vec4 nearer = projectionMatrix * vec4(mvPosition.xy, min(mvPosition.z + size * 0.5, -0.2), 1.0);
        gl_Position.z = nearer.z / nearer.w * gl_Position.w;
        if (alpha <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);

        vUv2 = position.xy * 2.0;
        vAlpha = alpha;
        vKind = kind;
        vSeed = aSeed.w * 37.0 + aSeed.x * 11.0;
        #include <fog_vertex>
    }
`;

const fragmentShader = /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    uniform vec3 uSmoke;
    uniform vec3 uGlow;
    uniform float uTime;
    varying vec2 vUv2;
    varying float vAlpha;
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

    void main() {
        float d = length(vUv2);
        if (d > 1.0) discard;
        bool smoky = vKind > 0.5 && vKind < 2.5;
        vec3 color = uGlow;
        float shape = (1.0 - d) * (1.0 - d);

        if (smoky) {
            vec2 p = vUv2 * 1.8 + vSeed;
            float n = noise(p) * 0.6 + noise(p * 2.3 + uTime) * 0.4;
            shape = smoothstep(0.0, 0.55, (1.0 - d) - (0.62 - n) * 0.7);
            float rim = smoothstep(0.55, 0.0, shape) * n; // thin edges catch the glow
            color = uSmoke * (0.5 + n) + uGlow * rim * (vKind < 1.5 ? 0.45 : 0.15);
        } else if (vKind > 2.5) {
            color = mix(uGlow, vec3(1.0), 0.35);
            shape = 1.0 - d * d;
        }

        float alpha = vAlpha * shape;
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if (smoky) {
            #include <fog_fragment>
        }
        gl_FragColor = vec4(gl_FragColor.rgb * alpha, smoky ? alpha : 0.0);
    }
`;

const baseMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uTime: { value: 0 },
        uSpeed: { value: 10 },
        uMaxRadius: { value: 8 },
        uSphere: { value: 0.75 },
        uSmoke: { value: new THREE.Color() },
        uGlow: { value: new THREE.Color() },
    }]),
    fog: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
});

function buildGeometry(sphereCount) {
    // drawn in this order: the glow lies behind the smoke, the sparks on top
    const layers = [[TRAIL, 8], [GLOW, 3], [FRONT, 7], [SPARK, 5]]; // kind, puffs per sphere
    const total = layers.reduce((sum, [, each]) => sum + each, 0) * sphereCount;
    const puffs = new Float32Array(total * 2);
    const seeds = new Float32Array(total * 4).map(() => Math.random());
    let i = 0;
    for (const [kind, each] of layers) {
        for (let n = 0; n < each * sphereCount; n++, i++) {
            puffs[i * 2] = kind;
            puffs[i * 2 + 1] = ((n % sphereCount) + Math.random() - 0.5) * ((Math.PI * 2) / sphereCount);
        }
    }
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute("position", plane.attributes.position);
    geometry.setAttribute("aPuff", new THREE.InstancedBufferAttribute(puffs, 2));
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = total;
    return geometry;
}

export default class WaveCloud {
    constructor(parent, center, { radius, speed, sphereRadius, sphereCount, color, glow }) {
        this.material = baseMaterial.clone();
        const u = this.material.uniforms;
        u.uSpeed.value = speed;
        u.uMaxRadius.value = radius;
        u.uSphere.value = sphereRadius;
        u.uSmoke.value.set(color);
        u.uGlow.value.set(glow);
        this.mesh = new THREE.Mesh(buildGeometry(sphereCount), this.material);
        this.mesh.position.copy(center);
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 2;
        parent.add(this.mesh);
    }

    /** @param {number} time Seconds since the wave left */
    update(time) {
        this.material.uniforms.uTime.value = time;
    }

    destroy() {
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.material.dispose();
    }

    /** AIGEN
     * prompt: compile the cloud's shader while the enemy loads, so the first wave of a fight doesn't stutter
     */
    static prewarm(parent) {
        const mesh = new THREE.Mesh(buildGeometry(1), baseMaterial); // at time 0 every puff is tiny; the base material is never disposed, which keeps the shader
        mesh.scale.setScalar(0.0001);
        mesh.position.y = -500;
        mesh.frustumCulled = false;
        mesh.onAfterRender = () => {
            mesh.removeFromParent();
            mesh.geometry.dispose();
        };
        parent.add(mesh);
    }
}
