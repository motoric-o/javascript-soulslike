/** AIGEN
 * prompt: implement Phase 1 RenderManager powered by pmndrs/postprocessing (merged EffectPass pipeline, custom GLSL Effect support, direct-render bypass, opt-in presets, shared uTime/uResolution uniforms)
 */
import * as THREE from "three";
import {
    BloomEffect,
    ChromaticAberrationEffect,
    Effect,
    EffectComposer,
    EffectPass,
    RenderPass,
    SMAAEffect,
    ToneMappingEffect,
    ToneMappingMode,
    VignetteEffect
} from "postprocessing";
import { Vector2 } from "../Util/index.js";

const STAGE_ORDER = {
    bloom: 0,
    custom: 1,
    color: 2,
    output: 3,
    antialias: 4
};

export default class RenderManager {
    constructor(renderer, settings = {}) {
        this.renderer = renderer;
        this.enabled = true;

        this.effects = new Map();
        this.composer = null;
        this.renderPass = null;
        this.effectPass = null;
        this._lastCamera = null;
        this._dirty = false;

        const width = settings.width ?? window.innerWidth;
        const height = settings.height ?? window.innerHeight;

        this.uniforms = {
            uTime: { value: 0 },
            uResolution: { value: Vector2(width, height) }
        };
    }

    _ensureComposer(scene, camera) {
        if (!this.composer) {
            this.composer = new EffectComposer(this.renderer, {
                frameBufferType: THREE.HalfFloatType
            });
            this.renderPass = new RenderPass(scene, camera);
            this.composer.addPass(this.renderPass);
            this._lastCamera = camera;
            this._dirty = true;
        }
    }

    _rebuildEffectPass(camera) {
        if (!this.composer) {
            return;
        }

        if (this.effectPass) {
            this.composer.removePass(this.effectPass);
            this.effectPass.dispose();
            this.effectPass = null;
        }

        const activeEffects = Array.from(this.effects.values())
            .filter(entry => entry.enabled)
            .sort((a, b) => (STAGE_ORDER[a.stage] ?? 99) - (STAGE_ORDER[b.stage] ?? 99))
            .map(entry => entry.effect);

        if (activeEffects.length > 0 && camera) {
            this.effectPass = new EffectPass(camera, ...activeEffects);
            this.composer.addPass(this.effectPass);
        }

        this._lastCamera = camera;
        this._dirty = false;
    }

    hasActiveEffects() {
        if (!this.enabled) {
            return false;
        }
        for (const entry of this.effects.values()) {
            if (entry.enabled) {
                return true;
            }
        }
        return false;
    }

    addEffect(name, options = {}) {
        const key = name.toLowerCase();
        let effect = null;
        let stage = "custom";

        if (key === "bloom") {
            effect = new BloomEffect({
                intensity: options.intensity ?? 0.8,
                luminanceThreshold: options.luminanceThreshold ?? 0.85,
                luminanceSmoothing: options.luminanceSmoothing ?? 0.1,
                mipmapBlur: options.mipmapBlur ?? true
            });
            stage = "bloom";
        } else if (key === "vignette") {
            effect = new VignetteEffect({
                offset: options.offset ?? 0.35,
                darkness: options.darkness ?? 0.65
            });
            stage = "color";
        } else if (key === "chromaticaberration") {
            const offset = options.offset ?? [0.001, 0.001];
            effect = new ChromaticAberrationEffect({
                offset: Array.isArray(offset) ? Vector2(offset[0], offset[1]) : offset
            });
            stage = "color";
        } else if (key === "tonemapping") {
            const modeMap = {
                aces: ToneMappingMode.ACES_FILMIC,
                reinhard: ToneMappingMode.REINHARD2,
                agx: ToneMappingMode.AGX,
                neutral: ToneMappingMode.NEUTRAL
            };
            effect = new ToneMappingEffect({
                mode: modeMap[(options.mode ?? "aces").toLowerCase()] ?? ToneMappingMode.ACES_FILMIC
            });
            stage = "output";
        } else if (key === "smaa") {
            effect = new SMAAEffect();
            stage = "antialias";
        } else {
            console.warn(`RenderManager.addEffect: Unknown built-in effect "${name}". Use addCustomEffect() for custom GLSL.`);
            return null;
        }

        this.effects.set(name, { effect, stage, enabled: true });
        this._dirty = true;
        return effect;
    }

    addCustomEffect(name, { fragmentShader, uniforms = {}, stage = "custom" } = {}) {
        const uniformMap = new Map();
        for (const [key, val] of Object.entries(uniforms)) {
            uniformMap.set(key, val instanceof THREE.Uniform ? val : new THREE.Uniform(val));
        }

        const effect = new Effect(name, fragmentShader, { uniforms: uniformMap });
        this.effects.set(name, { effect, stage, enabled: true });
        this._dirty = true;
        return effect;
    }

    setEffectEnabled(name, enabled) {
        const entry = this.effects.get(name);
        if (!entry) {
            return this;
        }
        entry.enabled = Boolean(enabled);
        this._dirty = true;
        return this;
    }

    getEffect(name) {
        return this.effects.get(name)?.effect ?? null;
    }

    removeEffect(name) {
        const entry = this.effects.get(name);
        if (!entry) {
            return this;
        }
        entry.effect.dispose?.();
        this.effects.delete(name);
        this._dirty = true;
        return this;
    }

    clearEffects() {
        for (const entry of this.effects.values()) {
            entry.effect.dispose?.();
        }
        this.effects.clear();
        this._dirty = true;
        return this;
    }

    usePreset(presetName) {
        for (const [name, entry] of this.effects.entries()) {
            if (entry.stage !== "custom") {
                entry.effect.dispose?.();
                this.effects.delete(name);
            }
        }
        const key = presetName.toLowerCase();

        if (key === "souls") {
            this.addEffect("bloom", { intensity: 0.75, luminanceThreshold: 0.85, mipmapBlur: true });
            this.addEffect("vignette", { offset: 0.35, darkness: 0.65 });
            this.addEffect("toneMapping", { mode: "aces" });
            this.addEffect("smaa");
        } else {
            console.warn(`RenderManager.usePreset: Unknown preset "${presetName}".`);
        }

        return this;
    }

    render(scene, camera, dt = 0) {
        this.uniforms.uTime.value += dt;

        if (!this.hasActiveEffects()) {
            this.renderer.render(scene, camera);
            return;
        }

        this._ensureComposer(scene, camera);
        this.renderPass.mainScene = scene;
        this.renderPass.mainCamera = camera;

        if (this._dirty || this._lastCamera !== camera) {
            this._rebuildEffectPass(camera);
        }

        this.composer.render(dt);
    }

    setSize(width, height) {
        this.uniforms.uResolution.value.set(width, height);
        this.composer?.setSize(width, height);
    }

    dispose() {
        this.clearEffects();
        if (this.effectPass) {
            this.effectPass.dispose();
            this.effectPass = null;
        }
        if (this.renderPass) {
            this.renderPass.dispose?.();
            this.renderPass = null;
        }
        if (this.composer) {
            this.composer.dispose();
            this.composer = null;
        }
    }
}
