/** AIGEN
 * prompt 1: the dust an echo turns into in the endings: released along a path out of the arena, or circling Orin once, turning red and going into his chest
 * prompt 2: it looked twitchy: every grain now has a slow sway of its own instead of a noise field it raced through, and grains never get smaller than a pixel, which made them flicker; it flies on to the end of the hallway
 * - The camera follows this dust, so its first metres keep the timing of EV_Dust in the ending files
 * - Everything comes from the frame number alone, so it is right at any moment, also behind the black screen
 * - One draw call, moved entirely in the vertex shader
 */
import * as THREE from "three";
import { PATH_SHADER, pathUniforms, setFlight } from "./dustPath.js";

const vertexShader = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    ${PATH_SHADER}
    attribute vec4 aSeed;
    attribute vec4 aSeed2;
    attribute vec3 aAway; // which side of the path it flies on
    uniform float uFrame;
    uniform vec2 uSize;
    uniform float uSway;
    uniform float uGrow;
    uniform vec3 uTarget;
    uniform float uScreen; // height of the picture in pixels
    varying vec2 vSpot;
    varying float vHeat;
    varying float vLight;
    varying float vAlpha;

    const float SMALLEST = 2.2; // pixels

    // 4 to 9 seconds for one swing, different for every grain
    vec3 swaying() {
        vec3 speed = mix(vec3(0.023), vec3(0.052), aSeed2.xyz);
        vec3 phase = aSeed.wzy * 6.2832;
        return sin(uFrame * speed + phase) + 0.35 * sin(uFrame * speed.zxy * 1.7 + phase.yzx);
    }

    void main() {
        vec3 centre;
        float size;
        #ifdef INTO
            float age = uFrame - (uFlight.x + aSeed.x * uFlight.y);
            float rise = clamp(age / 16.0, 0.0, 1.0);
            centre = pathAt(rise * rise * (3.0 - 2.0 * rise) * aSeed.y).xyz + aAway * (0.05 + rise * aSeed2.x * 0.07);
            // one sweep around him that narrows into his chest
            float w = clamp((age - 4.0) / mix(uFlight.z, uFlight.w, aSeed.z), 0.0, 1.0);
            float e = pow(w, uPace.x);
            float angle = mix(0.7, 2.4, aSeed.w) - 7.5 * e;
            float radius = (1.0 - e) * mix(0.75, 1.65, aSeed2.y);
            vec3 circling = vec3(uTarget.x + cos(angle) * radius, mix(mix(-0.58, 1.02, aSeed2.z) + uTarget.y, uTarget.y, e), uTarget.z - sin(angle) * radius);
            float leaves = clamp(w * 2.6, 0.0, 1.0);
            centre = mix(centre, circling, leaves * leaves * (3.0 - 2.0 * leaves)) + swaying() * (1.0 - e) * rise * uSway;
            vHeat = clamp((w - 0.1) * 2.6, 0.0, 1.0);
            vHeat = vHeat * vHeat * (3.0 - 2.0 * vHeat);
            size = mix(uSize.x, uSize.y, aSeed2.w) * step(0.0, age) * min(rise * 9.0, 1.0) * min((1.0 - w) * 9.0, 1.0);
        #else
            float age = flightAt(uFrame, pow(aSeed.x, 0.8), aSeed.y);
            float t = clamp(age, 0.0, 1.0);
            float e = pow(t, uPace.x);
            vec4 onPath = pathAt(e);
            float turn = t * 2.2 + e * 1.5; // the whole stream turns slowly around its own middle
            vec3 lane = vec3(aAway.x * cos(turn) - aAway.y * sin(turn), aAway.x * sin(turn) + aAway.y * cos(turn), aAway.z);
            centre = onPath.xyz + lane * (0.055 + onPath.w * mix(0.15, 1.0, aSeed.z)) + swaying() * smoothstep(0.0, 0.5, t) * uSway;
            size = mix(uSize.x, uSize.y, aSeed.w) * step(0.0, age) * min(t * 14.0, 1.0) * min((1.0 - t) * 10.0, 1.0) * (1.0 + e * uGrow);
            vHeat = 0.0;
        #endif

        vec4 mvPosition = modelViewMatrix * vec4(centre, 1.0);
        float wide = size * 2.6;
        float pixels = wide * projectionMatrix[1][1] * 0.5 * uScreen / max(-mvPosition.z, 0.05);
        float grown = max(1.0, SMALLEST / max(pixels, 0.001)); // a smaller one would blink from pixel to pixel; it gets fainter instead
        vAlpha = 1.0 / grown;
        mvPosition.xy += position.xy * wide * grown;
        gl_Position = projectionMatrix * mvPosition;
        if (size < 0.0005) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vSpot = position.xy * 2.0;
        vLight = 0.75 + 0.25 * sin(uFrame * 0.1 + aSeed2.x * 60.0);
        #include <fog_vertex>
    }
`;

const fragmentShader = /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    uniform vec3 uColor;
    uniform vec3 uHot;
    uniform float uGlow;
    varying vec2 vSpot;
    varying float vHeat;
    varying float vLight;
    varying float vAlpha;

    void main() {
        float d = length(vSpot);
        if (d > 1.0) discard;
        gl_FragColor = vec4(mix(uColor, uHot, vHeat) * vLight * uGlow, smoothstep(1.0, 0.45, d) * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
    }
`;

const _screen = new THREE.Vector2();

export default class MemoryDust {
    /**
     * @param {{ path: number[][], from: number, over: number, life: number[], ease: number, hurry?: number, sway: number, count: number, size: number[],
     *   grow?: number, color?: number, hot?: number, glow?: number, into?: string[] }} def
     *   The path and its times: dustPath.js. With `into` they circle and enter that bone
     */
    constructor(parent, def) {
        const { sway, count, size, grow = 0, color = 0xbcd6ff, hot = 0xff2a18, glow = 1.6, into = null } = def;
        const plane = new THREE.PlaneGeometry(1, 1);
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.index = plane.index;
        geometry.setAttribute("position", plane.attributes.position);
        const random = (n) => new THREE.InstancedBufferAttribute(new Float32Array(count * n).map(() => Math.random()), n);
        geometry.setAttribute("aSeed", random(4));
        geometry.setAttribute("aSeed2", random(4));
        const away = new Float32Array(count * 3);
        const side = new THREE.Vector3();
        for (let i = 0; i < count; i++) side.randomDirection().toArray(away, i * 3);
        geometry.setAttribute("aAway", new THREE.InstancedBufferAttribute(away, 3));
        geometry.instanceCount = count;

        this.material = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader,
            defines: into ? { INTO: "" } : {},
            uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, pathUniforms(), {
                uFrame: { value: 0 },
                uSize: { value: new THREE.Vector2(...size) },
                uSway: { value: sway },
                uGrow: { value: grow },
                uTarget: { value: new THREE.Vector3() },
                uScreen: { value: 1080 },
                uColor: { value: new THREE.Color(color) },
                uHot: { value: new THREE.Color(hot) },
                uGlow: { value: glow },
            }]),
            fog: true,
            transparent: true,
            depthWrite: false,
        });
        setFlight(this.material.uniforms, def);
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.name = "MemoryDust";
        this.mesh.frustumCulled = false;
        this.mesh.renderOrder = 3;
        this.mesh.onBeforeRender = (renderer) => { this.material.uniforms.uScreen.value = renderer.getDrawingBufferSize(_screen).y; };
        parent.add(this.mesh);
    }

    /** @param {THREE.Vector3} [target] Where it goes in, for dust with `into` */
    update(frame, target = null) {
        this.material.uniforms.uFrame.value = frame;
        if (target) this.material.uniforms.uTarget.value.copy(target);
    }

    destroy() {
        this.mesh.removeFromParent();
        this.mesh.geometry.dispose();
        this.material.dispose();
    }
}
