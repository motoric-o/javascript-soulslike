/** AIGEN
 * prompt 1: real volumetric moonlight that shows in every direction, not only when the moon is in the picture, with its own graphics setting
 * prompt 2: it was far too bright in the dense forest: less of a boost under trees, and a limit to how much light the air can add
 * - For every pixel it walks from the camera into the world and asks the moon's shadow map at each step whether that air is lit.
 *   Lit air glows a little, so shafts of light stand between trees and beside cliffs
 * - Under trees the light is stronger, in the open it is faint, or it would be an even fog
 * - Works in a small picture with a different start for each pixel, then smooths that grain without crossing edges
 * - Reaches as far as the shadows do, so it needs them to be on. The rays from the moon itself are in MoonRays.js
 */
import * as THREE from "three";
import { EffectAttribute } from "postprocessing";
import { game } from "../scripts/Game.js";
import { getVolumetricQuality } from "../scripts/core/GraphicsQuality.js";

const QUALITY = Object.freeze({
    high: Object.freeze({ lines: 360, steps: 32 }),
    low: Object.freeze({ lines: 216, steps: 16 }),
});

export const vertexShader = /* glsl */`
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
    }
`;

const marchShader = /* glsl */`
    uniform sampler2D uDepth;
    uniform sampler2DShadow uShadow;
    uniform mat4 uToShadow;
    uniform mat4 uToWorld; // from the screen
    uniform vec3 uEye;
    uniform vec3 uToward;
    uniform float uReach;
    uniform float uTime;
    varying vec2 vUv;

    void main() {
        vec4 end = uToWorld * vec4(vec3(vUv, texture2D(uDepth, vUv).r) * 2.0 - 1.0, 1.0);
        vec3 path = end.xyz / end.w - uEye;
        float whole = length(path);
        vec3 dir = path / whole;
        float far = min(whole, uReach);
        float stride = far / float(STEPS);
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

        float light = 0.0;
        vec2 share = vec2(0.0, 0.001); // of the air on the way, how much is lit
        for (int i = 0; i < STEPS; i++) {
            float along = (float(i) + grain) * stride;
            vec3 at = uEye + dir * along;
            vec3 spot = (uToShadow * vec4(at, 1.0)).xyz;
            float lit = texture(uShadow, vec3(spot.xy, spot.z - 0.0015));
            vec2 rim = min(spot.xy, 1.0 - spot.xy);
            lit *= smoothstep(0.0, 0.08, min(rim.x, rim.y)); // past the shadow map nobody knows
            // thin mist that drifts, thicker in some places
            float mist = 0.75 + 0.25 * sin(at.x * 0.21 + uTime * 0.13) * sin(at.z * 0.17 - uTime * 0.09) + 0.2 * sin(at.y * 0.45 + at.x * 0.11 + uTime * 0.07);
            float weight = 1.0 - smoothstep(0.4, 1.0, along / uReach);
            light += lit * mist * weight;
            share += vec2(lit, 1.0) * weight;
        }
        // air scatters light mostly onwards, so it glows more towards the moon, but never goes out
        float facing = dot(dir, uToward) * 0.5 + 0.5;
        light *= stride * (0.45 + 1.1 * facing * facing);
        float open = share.x / share.y;
        light *= open * sqrt(open) * 1.6; // more contrast between a shaft and the dark air beside it
        gl_FragColor = vec4(light, whole, open, 1.0);
    }
`;

// How open the place is, in one pixel that follows slowly, like eyes that get used to it
const openShader = /* glsl */`
    uniform sampler2D uFrom;
    uniform float uFollow;
    void main() {
        float open = 0.0;
        for (int y = 0; y < 8; y++) for (int x = 0; x < 8; x++) open += texture2D(uFrom, (vec2(x, y) + 0.5) / 8.0).b;
        gl_FragColor = vec4(vec3(open / 64.0), uFollow);
    }
`;

// The grain repeats about every four pixels, so an average over four by four takes it out
export const smoothShader = /* glsl */`
    uniform sampler2D uFrom;
    varying vec2 vUv;
    void main() {
        vec2 pixel = 1.0 / vec2(textureSize(uFrom, 0));
        float own = texture2D(uFrom, vUv).g;
        vec2 sum = vec2(0.0);
        for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
            vec2 there = texture2D(uFrom, vUv + (vec2(x, y) - 1.5) * pixel).rg;
            sum += vec2(there.r, 1.0) * (0.001 + max(0.0, 1.0 - abs(there.g - own) / (0.15 * own + 0.2)));
        }
        gl_FragColor = vec4(sum.x / sum.y, own, 0.0, 1.0);
    }
`;

const fragmentShader = /* glsl */`
    uniform sampler2D uLight;
    uniform sampler2D uOpen;
    uniform vec3 uColor;
    uniform float uStrength;
    void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        // of the four small pixels around it, take those at the same distance, so light doesn't bleed over edges
        float own = -getViewZ(depth);
        vec2 pixel = 1.0 / vec2(textureSize(uLight, 0));
        vec2 sum = vec2(0.0);
        for (int i = 0; i < 4; i++) {
            vec2 there = texture2D(uLight, uv + (vec2(i & 1, i >> 1) - 0.5) * pixel).rg;
            sum += vec2(there.r, 1.0) / (0.05 + abs(there.g - own) / (own + 0.1));
        }
        float gain = mix(2.1, 0.2, smoothstep(0.45, 0.92, texture2D(uOpen, vec2(0.5)).r));
        float glow = sum.x / sum.y * gain * uStrength;
        glow /= 1.0 + glow * 6.0; // long lit ways would turn the air into white fog
        outputColor = vec4(inputColor.rgb + uColor * glow, inputColor.a);
    }
`;

let made = 0; // the next scene is built before the old one is cleaned up, so each needs a name of its own

function smallPicture() {
    return new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
}

export default class VolumetricLight {
    /** @param {{ light: THREE.DirectionalLight, sky: object, toward: THREE.Vector3, color?: number, strength?: number, reach?: number }} options light: it needs a shadow; toward: where the light comes from; reach: metres from the camera */
    constructor({ light, sky, toward, color = 0x9dbcff, strength = 0.01, reach = 50 }) {
        this.light = light;
        this.sky = sky;
        this.strength = strength;
        this.size = new THREE.Vector2();
        this.raw = smallPicture();
        this.clean = smallPicture();
        this.open = smallPicture();
        this.drawnAt = 0;
        this.marchMaterial = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader: marchShader,
            defines: { STEPS: QUALITY.high.steps },
            uniforms: {
                uDepth: { value: null },
                uShadow: { value: null },
                uToShadow: { value: light.shadow.matrix },
                uToWorld: { value: new THREE.Matrix4() },
                uEye: { value: new THREE.Vector3() },
                uToward: { value: toward.clone().normalize() },
                uReach: { value: reach },
                uTime: { value: 0 },
            },
            depthTest: false,
            depthWrite: false,
        });
        this.smoothMaterial = new THREE.ShaderMaterial({ vertexShader, fragmentShader: smoothShader, uniforms: { uFrom: { value: this.raw.texture } }, depthTest: false, depthWrite: false });
        this.openMaterial = new THREE.ShaderMaterial({ vertexShader, fragmentShader: openShader, uniforms: { uFrom: { value: this.raw.texture }, uFollow: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false });
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.marchMaterial);
        this.quad.frustumCulled = false;
        this.stage = new THREE.Scene();
        this.stage.add(this.quad);
        this.lens = new THREE.Camera();

        this.name = `volumetricLight${made++}`;
        this.on = true;
        this.effect = game.Render?.addCustomEffect(this.name, {
            fragmentShader,
            uniforms: { uLight: this.clean.texture, uOpen: this.open.texture, uColor: new THREE.Color(color), uStrength: 0 },
        }) ?? null;
        if (!this.effect) return;
        this.effect.setAttributes(EffectAttribute.DEPTH);
        this.effect.setDepthTexture = (texture) => { this.marchMaterial.uniforms.uDepth.value = texture; };
        this.effect.update = (renderer) => this._draw(renderer);
        this.update();
    }

    /** Call it every frame: follows the graphics settings and costs nothing when it is off. */
    update() {
        this.quality = QUALITY[getVolumetricQuality()] ?? null;
        const on = this.quality !== null;
        if (on === this.on) return;
        this.on = on;
        game.Render?.setEffectEnabled(this.name, on);
    }

    _draw(renderer) {
        const { light, marchMaterial, quality } = this;
        const { uniforms } = marchMaterial;
        const camera = game.camera?.root;
        const shadow = light.shadow.map?.depthTexture;
        const ready = quality && camera && shadow && uniforms.uDepth.value && this.sky.root.visible;
        const amount = ready ? this.strength * light.shadow.intensity * this.sky.uniforms.uAmount.value * light.intensity : 0;
        this.effect.uniforms.get("uStrength").value = amount;
        if (amount <= 0) return;

        renderer.getDrawingBufferSize(this.size);
        const height = Math.min(quality.lines, this.size.y);
        const width = Math.round((height * this.size.x) / this.size.y);
        this.raw.setSize(width, height);
        this.clean.setSize(width, height);
        if (marchMaterial.defines.STEPS !== quality.steps) {
            marchMaterial.defines.STEPS = quality.steps;
            marchMaterial.needsUpdate = true;
        }
        uniforms.uShadow.value = shadow;
        uniforms.uToWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
        uniforms.uEye.value.setFromMatrixPosition(camera.matrixWorld);
        uniforms.uTime.value = performance.now() / 1000;

        const before = renderer.getRenderTarget();
        this._pass(renderer, marchMaterial, this.raw);
        this._pass(renderer, this.smoothMaterial, this.clean);
        const now = performance.now();
        this.openMaterial.uniforms.uFollow.value = 1 - Math.exp((this.drawnAt - now) / 600);
        this.drawnAt = now;
        const { autoClear } = renderer;
        renderer.autoClear = false; // the pixel keeps its last value
        this._pass(renderer, this.openMaterial, this.open);
        renderer.autoClear = autoClear;
        renderer.setRenderTarget(before);
    }

    _pass(renderer, material, target) {
        this.quad.material = material;
        renderer.setRenderTarget(target);
        renderer.render(this.stage, this.lens);
    }

    dispose() {
        game.Render?.removeEffect(this.name);
        for (const each of [this.raw, this.clean, this.open, this.marchMaterial, this.smoothMaterial, this.openMaterial, this.quad.geometry]) each.dispose();
    }
}
