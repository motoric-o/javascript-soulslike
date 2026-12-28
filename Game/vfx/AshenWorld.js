/** AIGEN
 * prompt: the world without Memories in the ashen ending: everything gray under pale haze, a layer of ash, ash falling like snow, no fire left, and only the last flake still blue
 * - Colour goes in one effect on the whole picture, which leaves strong bright blue alone
 * - The haze, the light and the dead torches are set over the world's own each frame. The world sets its own again on the next tick, so only the embers and lantern glass in the map have to be given back
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

const EFFECT = "ashenWorld";
const HAZE = new THREE.Color(0.42, 0.425, 0.44);
const HAZE_DENSITY = 0.0125;
const SKY = new THREE.Color(0.95, 0.96, 1);
const CLOUDS = new THREE.Color(1.35, 1.38, 1.45); // AIGEN: about as light as the haze
const GROUND = new THREE.Color(0.2, 0.2, 0.21);
const FLAKES = 14000;

const grayFragment = /* glsl */`
    uniform float uAmount;
    void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 color = inputColor.rgb;
        float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
        float blue = smoothstep(0.3, 0.45, (color.b - max(color.r, color.g * 0.9)) / max(color.b, 0.001)) * smoothstep(0.12, 0.4, color.b);
        vec3 gray = (0.022 + light * 1.12) * vec3(0.98, 0.99, 1.03); // no real black left in this air
        outputColor = vec4(mix(color, gray, uAmount * (1.0 - blue)), inputColor.a);
    }
`;

const ashVertex = /* glsl */`
    #include <common>
    #include <fog_pars_vertex>
    attribute vec4 aSeed;
    attribute vec4 aSeed2;
    uniform float uFrame;
    varying float vLight;

    void main() {
        // a box of air around the camera that flakes leave on one side and enter on the other
        vec3 box = vec3(26.0, 13.0, 26.0);
        float phase = aSeed.w * 6.2832;
        vec3 place = aSeed.xyz * box;
        place.x += uFrame * -0.007 + sin(uFrame * 0.045 + phase) * 0.22;
        place.z -= uFrame * 0.003 + sin(uFrame * 0.037 + phase * 2.3) * 0.22;
        place.y -= uFrame * mix(0.011, 0.021, aSeed2.x);
        vec3 offset = mod(place - cameraPosition + box * 0.5, box) - box * 0.5;
        vec3 centre = cameraPosition + offset;
        bool under = centre.z > 11.4 && abs(centre.x - 235.7) < 4.6; // the roofed stairs out of the castle
        bool shown = !under && length(offset) > 0.55;

        vec3 turn = aSeed2.yzw * 6.2832 + vec3(uFrame * 0.05, uFrame * 0.035, 0.0);
        vec3 corner = position * mix(0.009, 0.026, aSeed2.w);
        corner.yz = mat2(cos(turn.x), sin(turn.x), -sin(turn.x), cos(turn.x)) * corner.yz;
        corner.xz = mat2(cos(turn.y), sin(turn.y), -sin(turn.y), cos(turn.y)) * corner.xz;
        vec4 mvPosition = viewMatrix * vec4(centre + corner, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        if (!shown) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vLight = 0.75 + 0.25 * sin(turn.x + turn.y);
        #include <fog_vertex>
    }
`;

const ashFragment = /* glsl */`
    #include <common>
    #include <fog_pars_fragment>
    varying float vLight;
    void main() {
        gl_FragColor = vec4(vec3(0.95, 0.95, 0.98) * vLight, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
    }
`;

export default class AshenWorld {
    constructor(scene) {
        this.scene = scene;
        const { children } = scene.root;
        this.lights = {
            ambient: children.find((child) => child.isAmbientLight),
            hemi: children.find((child) => child.isHemisphereLight),
            sun: children.find((child) => child.isDirectionalLight),
            lamps: children.filter((child) => child.isPointLight),
        };
        this.effect = game.Render?.addCustomEffect(EFFECT, { fragmentShader: grayFragment, uniforms: { uAmount: 0 } }) ?? null;

        this.embers = new Map(); // glowing material -> how bright it was
        scene.surfaceVisualRoot?.traverse(({ material }) => {
            for (const each of [material].flat()) {
                if (each?.emissive && each.emissiveIntensity > 0 && each.emissive.getHex() !== 0) this.embers.set(each, each.emissiveIntensity);
            }
        });

        const flake = new THREE.CircleGeometry(1, 5);
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.index = flake.index;
        geometry.setAttribute("position", flake.attributes.position);
        const random = () => new THREE.InstancedBufferAttribute(new Float32Array(FLAKES * 4).map(() => Math.random()), 4);
        geometry.setAttribute("aSeed", random());
        geometry.setAttribute("aSeed2", random());
        geometry.instanceCount = FLAKES;
        this.ash = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
            vertexShader: ashVertex,
            fragmentShader: ashFragment,
            uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uFrame: { value: 0 } }]),
            fog: true,
            side: THREE.DoubleSide,
        }));
        this.ash.name = "AshFall";
        this.ash.frustumCulled = false;
        scene.root.add(this.ash);
    }

    /** Call it every frame, after the world has set its own light. */
    update(frame, on) {
        this.ash.visible = on;
        if (this.effect) this.effect.uniforms.get("uAmount").value = on ? 1 : 0;
        for (const [material, intensity] of this.embers) material.emissiveIntensity = on ? 0 : intensity;
        if (!on) return;
        this.ash.material.uniforms.uFrame.value = frame;

        const { root, vfxEmitters, flameGlows } = this.scene;
        if (root.fog) {
            root.fog.color.copy(HAZE);
            root.fog.density = HAZE_DENSITY;
        }
        if (root.background?.isColor) root.background.copy(HAZE);
        // AIGEN: prompt: the skybox: pale clouds that barely show through the haze
        if (this.scene.sky) {
            this.scene.sky.tint.copy(CLOUDS);
            this.scene.sky.amount = 0.55;
        }
        const { ambient, hemi, sun, lamps } = this.lights;
        ambient.intensity = 0.25;
        hemi.color.copy(SKY);
        hemi.groundColor.copy(GROUND);
        hemi.intensity = 2;
        sun.color.copy(SKY);
        sun.intensity = 0.8;
        const vignette = game.Render?.getEffect("vignette");
        if (vignette) vignette.darkness = 0.35;
        for (const lamp of lamps) lamp.intensity = 0;
        for (const emitter of vfxEmitters ?? []) if (emitter.root) emitter.root.visible = false;
        for (const glow of flameGlows ?? []) glow.visible = false;
    }

    destroy() {
        game.Render?.removeEffect(EFFECT);
        for (const [material, intensity] of this.embers) material.emissiveIntensity = intensity;
        this.ash.removeFromParent();
        this.ash.geometry.dispose();
        this.ash.material.dispose();
    }
}
