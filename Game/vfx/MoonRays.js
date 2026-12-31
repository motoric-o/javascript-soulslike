/** AIGEN
 * prompt 1: moon rays for the new map's night, instead of brighter light everywhere
 * prompt 2: rays in real time that come from a moon that shines in the sky, instead of fixed shafts beside the trees
 * prompt 3: looking at the moon from the dense forest was far too bright: less of a boost behind trees, and a limit
 * - Every frame: where the sky around the moon is visible on screen is light, everything in front of it is dark.
 *   That small picture is smeared away from the moon, so trees, cliffs and enemies cut the light into rays
 * - Works at a low resolution (270 lines), then goes over the full picture before the tone mapping
 * - When trees or rocks cover the sky around the moon, the rays get stronger; under open sky they stay faint, or they would be a white fog
 * - Screen effect: there are rays while the moon is in the picture or just outside it
 */
import * as THREE from "three";
import { EffectAttribute } from "postprocessing";
import { game } from "../scripts/Game.js";

let made = 0; // the next scene is built before the old one is cleaned up, so each needs a name of its own
const LINES = 270; // height of the small pictures
const EDGE = 0.7; // how far outside the picture (1 = half a screen) the moon may be before the rays are gone

const vertexShader = /* glsl */`
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
    }
`;

const maskShader = /* glsl */`
    uniform sampler2D uDepth;
    uniform vec2 uMoon;
    uniform float uAspect;
    varying vec2 vUv;
    void main() {
        vec2 near = 0.25 / vec2(textureSize(uDepth, 0)) * 3.0; // four spots per small pixel, so thin branches don't flicker
        float sky = 0.25 * (step(0.999999, texture2D(uDepth, vUv + near).r) + step(0.999999, texture2D(uDepth, vUv - near).r)
            + step(0.999999, texture2D(uDepth, vUv + vec2(near.x, -near.y)).r) + step(0.999999, texture2D(uDepth, vUv + vec2(-near.x, near.y)).r));
        float away = length((vUv - uMoon) * vec2(uAspect, 1.0));
        gl_FragColor = vec4(sky * (exp(-away * 9.0) + 0.16 * exp(-away * 2.6)), sky, 0.0, 1.0);
    }
`;

// Twice: long steps first, then short ones that fill the gaps. 24 x 24 samples for the price of 48
const smearShader = /* glsl */`
    uniform sampler2D uFrom;
    uniform vec2 uMoon;
    uniform float uReach;
    varying vec2 vUv;
    const int STEPS = 24;
    void main() {
        vec2 stride = (uMoon - vUv) * uReach / float(STEPS);
        vec2 at = vUv;
        float light = 0.0;
        for (int i = 0; i < STEPS; i++) {
            vec2 inside = step(vec2(0.0), at) * step(at, vec2(1.0));
            light += texture2D(uFrom, at).r * inside.x * inside.y;
            at += stride;
        }
        gl_FragColor = vec4(vec3(light / float(STEPS)), 1.0);
    }
`;

// How much of the sky around the moon is open, in one pixel that follows slowly, like eyes that get used to it
const openShader = /* glsl */`
    uniform sampler2D uFrom;
    uniform vec2 uMoon;
    uniform float uAspect;
    uniform float uFollow;
    void main() {
        float open = 0.0;
        float seen = 0.001;
        for (int i = 0; i < 48; i++) {
            float turn = float(i) * 2.39996; // spreads the spots evenly over a disc
            vec2 at = uMoon + vec2(cos(turn) / uAspect, sin(turn)) * 0.2 * sqrt((float(i) + 0.5) / 48.0);
            vec2 inside = step(vec2(0.0), at) * step(at, vec2(1.0));
            seen += inside.x * inside.y;
            open += texture2D(uFrom, at).g * inside.x * inside.y;
        }
        gl_FragColor = vec4(vec3(seen < 1.0 ? 1.0 : open / seen), uFollow);
    }
`;

// Far things have more lit air in front of them than near ones
const fragmentShader = /* glsl */`
    uniform sampler2D uRays;
    uniform sampler2D uOpen;
    uniform vec3 uColor;
    uniform float uStrength;
    void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        float air = 0.12 + 0.88 * (1.0 - exp(getViewZ(depth) / 45.0));
        float gain = mix(1.1, 0.08, smoothstep(0.25, 0.9, texture2D(uOpen, vec2(0.5)).r));
        gain *= depth > 0.999999 ? 0.4 : 1.0; // the sky is light enough
        float glow = texture2D(uRays, uv).r * air * gain * uStrength;
        glow /= 1.0 + glow * 5.0; // never a white wall
        outputColor = vec4(inputColor.rgb + uColor * glow, inputColor.a);
    }
`;

function smallPicture() {
    return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
}

export default class MoonRays {
    /** @param {{ sky: object, toward: THREE.Vector3, color?: number, strength?: number }} options sky: the SkyDome, so the rays go when it does; toward: the direction of the moon */
    constructor({ sky, toward, color = 0xa9c6ff, strength = 1 }) {
        this.sky = sky;
        this.toward = toward.clone().normalize();
        this.strength = strength;
        this.moon = new THREE.Vector3();
        this.size = new THREE.Vector2();
        this.mask = smallPicture();
        this.half = smallPicture();
        this.rays = smallPicture();
        this.open = smallPicture();
        this.drawnAt = 0;
        const uAspect = { value: 1 };
        const uMoon = { value: new THREE.Vector2() };
        const material = (shader, uniforms) => new THREE.ShaderMaterial({ vertexShader, fragmentShader: shader, uniforms, depthTest: false, depthWrite: false });
        this.maskMaterial = material(maskShader, { uDepth: { value: null }, uMoon, uAspect });
        this.smearMaterial = material(smearShader, { uFrom: { value: null }, uMoon, uReach: { value: 1 } });
        this.openMaterial = material(openShader, { uFrom: { value: this.mask.texture }, uMoon, uAspect, uFollow: { value: 1 } });
        this.openMaterial.transparent = true;
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.maskMaterial);
        this.quad.frustumCulled = false;
        this.stage = new THREE.Scene();
        this.stage.add(this.quad);
        this.lens = new THREE.Camera();

        this.name = `moonRays${made++}`;
        this.effect = game.Render?.addCustomEffect(this.name, {
            fragmentShader,
            uniforms: { uRays: this.rays.texture, uOpen: this.open.texture, uColor: new THREE.Color(color), uStrength: 0 },
        }) ?? null;
        if (!this.effect) return;
        this.effect.setAttributes(EffectAttribute.DEPTH);
        this.effect.setDepthTexture = (texture) => { this.maskMaterial.uniforms.uDepth.value = texture; };
        this.effect.update = (renderer) => this._draw(renderer);
    }

    /** How strong the rays are now; also works out where the moon is on screen. */
    _aim() {
        const camera = game.camera?.root;
        if (!camera || !this.sky.root.visible || !this.maskMaterial.uniforms.uDepth.value) return 0;
        const { moon } = this;
        moon.copy(this.toward).transformDirection(camera.matrixWorldInverse);
        if (moon.z > -0.05) return 0; // behind the camera
        moon.applyMatrix4(camera.projectionMatrix);
        this.maskMaterial.uniforms.uMoon.value.set(moon.x * 0.5 + 0.5, moon.y * 0.5 + 0.5);
        const outside = Math.max(Math.abs(moon.x), Math.abs(moon.y)) - 1;
        const near = 1 - THREE.MathUtils.smoothstep(outside, 0, EDGE);
        return near * this.sky.uniforms.uAmount.value * this.strength;
    }

    _draw(renderer) {
        const amount = this._aim();
        this.effect.uniforms.get("uStrength").value = amount;
        if (amount <= 0.001) return;

        renderer.getDrawingBufferSize(this.size);
        const aspect = this.size.x / this.size.y;
        const height = Math.min(LINES, this.size.y);
        for (const target of [this.mask, this.half, this.rays]) target.setSize(Math.round(height * aspect), height);
        this.maskMaterial.uniforms.uAspect.value = aspect;

        const before = renderer.getRenderTarget();
        this._pass(renderer, this.maskMaterial, this.mask);
        const now = performance.now();
        this.openMaterial.uniforms.uFollow.value = 1 - Math.exp((this.drawnAt - now) / 400);
        this.drawnAt = now;
        const { autoClear } = renderer;
        renderer.autoClear = false; // the pixel keeps its last value
        this._pass(renderer, this.openMaterial, this.open);
        renderer.autoClear = autoClear;
        this._smear(renderer, this.mask, this.half, 0.94);
        this._smear(renderer, this.half, this.rays, 0.94 / 24);
        renderer.setRenderTarget(before);
    }

    _smear(renderer, from, to, reach) {
        this.smearMaterial.uniforms.uFrom.value = from.texture;
        this.smearMaterial.uniforms.uReach.value = reach;
        this._pass(renderer, this.smearMaterial, to);
    }

    _pass(renderer, material, target) {
        this.quad.material = material;
        renderer.setRenderTarget(target);
        renderer.render(this.stage, this.lens);
    }

    dispose() {
        game.Render?.removeEffect(this.name);
        for (const each of [this.mask, this.half, this.rays, this.open, this.maskMaterial, this.smearMaterial, this.openMaterial, this.quad.geometry]) each.dispose();
    }
}
