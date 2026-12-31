/** AIGEN
 * prompt: a slight colour tint for every area of the new map, such as a cold blue forest and a warmer town
 * - Changes the finished picture before the tone mapping: a tint for the dark parts, one for the light parts, and how strong the colours are
 * - Goes over to the next area's look within a few seconds
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";

const fragmentShader = /* glsl */`
    uniform vec3 uDark;
    uniform vec3 uLight;
    uniform float uSaturation;
    void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        float light = dot(inputColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        vec3 color = max(mix(vec3(light), inputColor.rgb, uSaturation), 0.0);
        outputColor = vec4(color * mix(uDark, uLight, smoothstep(0.02, 0.45, light)), inputColor.a);
    }
`;

const PLAIN = Object.freeze({ dark: [1, 1, 1], light: [1, 1, 1], saturation: 1 });
const RATE = 1.2; // per second

let made = 0;

export default class AreaGrading {
    /** @param {{ looks: Record<string, { dark: number[], light: number[], saturation: number }>, areaAt: (position) => string }} options */
    constructor({ looks, areaAt }) {
        this.looks = looks;
        this.areaAt = areaAt;
        this.now = null; // the first look is there at once
        this.last = 0;
        this.target = new THREE.Vector3();
        this.name = `areaGrading${made++}`;
        this.effect = game.Render?.addCustomEffect(this.name, {
            fragmentShader,
            uniforms: { uDark: new THREE.Vector3(1, 1, 1), uLight: new THREE.Vector3(1, 1, 1), uSaturation: 1 },
        }) ?? null;
    }

    /** Call it every frame with the player's position. */
    update(position) {
        if (!this.effect) return;
        const time = performance.now() / 1000;
        const share = this.now === null ? 1 : 1 - Math.exp(-RATE * Math.min(time - this.last, 0.1));
        this.last = time;
        this.now = this.areaAt(position);
        const look = this.looks[this.now] ?? PLAIN;
        const { uniforms } = this.effect;
        uniforms.get("uDark").value.lerp(this.target.fromArray(look.dark), share);
        uniforms.get("uLight").value.lerp(this.target.fromArray(look.light), share);
        uniforms.get("uSaturation").value += (look.saturation - uniforms.get("uSaturation").value) * share;
    }

    dispose() {
        game.Render?.removeEffect(this.name);
    }
}
