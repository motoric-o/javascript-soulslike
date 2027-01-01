/** AIGEN
 * prompt: contact shadows (ambient occlusion): soft darkening where things touch, with its own graphics setting
 * - For every pixel it looks at the depth around it. Where near things stand in front of the open air, less light gets in
 * - Works in a small picture that is smoothed without crossing edges, like the volumetric light
 * - Fades out in the distance, where a contact is smaller than a pixel
 */
import * as THREE from "three";
import { EffectAttribute } from "postprocessing";
import { game } from "../scripts/Game.js";
import { getContactShadowQuality } from "../scripts/core/GraphicsQuality.js";
import { smoothShader, vertexShader } from "./VolumetricLight.js";

const QUALITY = Object.freeze({
    high: Object.freeze({ lines: 540, spots: 14 }),
    low: Object.freeze({ lines: 300, spots: 8 }),
});

const lookShader = /* glsl */`
    uniform sampler2D uDepth;
    uniform mat4 uToView; // from the screen
    uniform float uZoom;
    uniform float uAspect;
    uniform float uRadius; // metres
    varying vec2 vUv;

    vec3 viewAt(vec2 uv) {
        vec4 at = uToView * vec4(vec3(uv, texture2D(uDepth, uv).r) * 2.0 - 1.0, 1.0);
        return at.xyz / at.w;
    }

    void main() {
        vec3 here = viewAt(vUv);
        float far = -here.z;
        if (far > 75.0) {
            gl_FragColor = vec4(1.0, far, 0.0, 1.0);
            return;
        }
        // the nearer neighbour on each side, so the surface isn't bent at an edge
        vec2 pixel = 1.0 / vec2(textureSize(uDepth, 0));
        vec3 r = viewAt(vUv + vec2(pixel.x, 0.0)) - here;
        vec3 l = here - viewAt(vUv - vec2(pixel.x, 0.0));
        vec3 u = viewAt(vUv + vec2(0.0, pixel.y)) - here;
        vec3 d = here - viewAt(vUv - vec2(0.0, pixel.y));
        vec3 normal = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));

        float reach = min(uRadius * uZoom * 0.5 / far, 0.16);
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float closed = 0.0;
        for (int i = 0; i < SPOTS; i++) {
            float turn = (float(i) + grain) * 2.39996;
            float out_ = sqrt((float(i) + 0.5) / float(SPOTS)) * reach;
            vec3 to = viewAt(vUv + vec2(cos(turn) / uAspect, sin(turn)) * out_) - here;
            float away = length(to);
            closed += max(0.0, dot(to, normal) / (away + 0.0001) - 0.12 - 0.0015 * far) * (1.0 - smoothstep(uRadius * 0.5, uRadius * 1.3, away));
        }
        float open = 1.0 - clamp(closed / float(SPOTS) * 2.6, 0.0, 1.0);
        open = mix(1.0, open, smoothstep(0.9, 1.9, far)); // the pattern of a see-through player would get dark dots
        gl_FragColor = vec4(mix(open, 1.0, smoothstep(40.0, 75.0, far)), far, 0.0, 1.0);
    }
`;

const fragmentShader = /* glsl */`
    uniform sampler2D uShade;
    uniform float uStrength;
    void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        float own = -getViewZ(depth);
        vec2 pixel = 1.0 / vec2(textureSize(uShade, 0));
        vec2 sum = vec2(0.0);
        for (int i = 0; i < 4; i++) {
            vec2 there = texture2D(uShade, uv + (vec2(i & 1, i >> 1) - 0.5) * pixel).rg;
            sum += vec2(there.r, 1.0) / (0.02 + abs(there.g - own) / (own + 0.1));
        }
        float open = mix(1.0, sum.x / sum.y, uStrength);
        open = mix(open, 1.0, smoothstep(0.4, 1.2, max(inputColor.r, max(inputColor.g, inputColor.b)))); // flames and lamps stay bright
        outputColor = vec4(inputColor.rgb * open, inputColor.a);
    }
`;

let made = 0; // the next scene is built before the old one is cleaned up, so each needs a name of its own

export default class ContactShadows {
    /** @param {{ strength?: number, radius?: number }} options radius: how far a thing darkens what is beside it, in metres */
    constructor({ strength = 0.85, radius = 0.8 } = {}) {
        this.strength = strength;
        this.size = new THREE.Vector2();
        const picture = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
        this.raw = picture();
        this.clean = picture();
        this.lookMaterial = new THREE.ShaderMaterial({
            vertexShader,
            fragmentShader: lookShader,
            defines: { SPOTS: QUALITY.high.spots },
            uniforms: {
                uDepth: { value: null },
                uToView: { value: new THREE.Matrix4() },
                uZoom: { value: 1 },
                uAspect: { value: 1 },
                uRadius: { value: radius },
            },
            depthTest: false,
            depthWrite: false,
        });
        this.smoothMaterial = new THREE.ShaderMaterial({ vertexShader, fragmentShader: smoothShader, uniforms: { uFrom: { value: this.raw.texture } }, depthTest: false, depthWrite: false });
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.lookMaterial);
        this.quad.frustumCulled = false;
        this.stage = new THREE.Scene();
        this.stage.add(this.quad);
        this.lens = new THREE.Camera();

        this.name = `contactShadows${made++}`;
        this.on = true;
        this.effect = game.Render?.addCustomEffect(this.name, { fragmentShader, uniforms: { uShade: this.clean.texture, uStrength: 0 } }) ?? null;
        if (!this.effect) return;
        this.effect.setAttributes(EffectAttribute.DEPTH);
        this.effect.setDepthTexture = (texture) => { this.lookMaterial.uniforms.uDepth.value = texture; };
        this.effect.update = (renderer) => this._draw(renderer);
        this.update();
    }

    /** Call it every frame: follows the graphics settings and costs nothing when it is off. */
    update() {
        this.quality = QUALITY[getContactShadowQuality()] ?? null;
        const on = this.quality !== null;
        if (on === this.on) return;
        this.on = on;
        game.Render?.setEffectEnabled(this.name, on);
    }

    _draw(renderer) {
        const { lookMaterial, quality } = this;
        const { uniforms } = lookMaterial;
        const camera = game.camera?.root;
        const ready = Boolean(quality && camera && uniforms.uDepth.value);
        this.effect.uniforms.get("uStrength").value = ready ? this.strength : 0;
        if (!ready) return;

        renderer.getDrawingBufferSize(this.size);
        const aspect = this.size.x / this.size.y;
        const height = Math.min(quality.lines, this.size.y);
        this.raw.setSize(Math.round(height * aspect), height);
        this.clean.setSize(Math.round(height * aspect), height);
        if (lookMaterial.defines.SPOTS !== quality.spots) {
            lookMaterial.defines.SPOTS = quality.spots;
            lookMaterial.needsUpdate = true;
        }
        uniforms.uToView.value.copy(camera.projectionMatrixInverse);
        uniforms.uZoom.value = camera.projectionMatrix.elements[5];
        uniforms.uAspect.value = aspect;

        const before = renderer.getRenderTarget();
        this._pass(renderer, lookMaterial, this.raw);
        this._pass(renderer, this.smoothMaterial, this.clean);
        renderer.setRenderTarget(before);
    }

    _pass(renderer, material, target) {
        this.quad.material = material;
        renderer.setRenderTarget(target);
        renderer.render(this.stage, this.lens);
    }

    dispose() {
        game.Render?.removeEffect(this.name);
        for (const each of [this.raw, this.clean, this.lookMaterial, this.smoothMaterial, this.quad.geometry]) each.dispose();
    }
}
