/** AIGEN
 * prompt: a skybox that fits the game's theme, for the world and for the ending scene
 * - A sphere around the camera with the upper half of a sky photo. It is drawn behind everything and costs one draw call
 * - The horizon fades into the scene's fog, so far hills never stand out against it
 * - `toward` is the direction of the light that casts the shadows; the photo is turned so its column `lightAt` is there
 * - The photos are in public/textures/sky, 4096 wide, horizon at the bottom edge
 * prompt 2: a sharper sky for the true ending. Its camera stays in one place, so its photo is only the part it sees, cut from a 16K one
 * prompt 3: a moon that shines in the sky almost like a sun. The photo has no disc of its own, only bright clouds
 */
import * as THREE from "three";

export const SKIES = Object.freeze({
    // lightAt: from 0 (left edge) to 1 (right edge)
    night: { url: "/textures/sky/night_clouds.jpg", lightAt: 0.605 }, // the moon
    // a quarter turn wide and a quarter of the way up to the zenith; past its sides it repeats mirrored
    morning: { url: "/textures/sky/morning_section.jpg", lightAt: 0.627, wide: 0.25, high: 0.25 },
});

const vertexShader = /* glsl */`
    varying vec3 vDir;
    void main() {
        vDir = position;
        vec4 place = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); // turns with the camera, never moves
        gl_Position = place.xyww; // as far away as possible
    }
`;

const fragmentShader = /* glsl */`
    uniform sampler2D uSky;
    uniform float uLightAt;
    uniform float uLightAngle;
    uniform vec2 uSize;
    uniform float uSkip;
    uniform vec3 uTint;
    uniform float uContrast;
    uniform float uAmount;
    uniform vec3 uFog;
    uniform vec2 uHorizon;
    uniform vec3 uGlow;
    uniform vec3 uToward;
    uniform vec3 uMoon;
    uniform float uMoonSize;
    varying vec3 vDir;
    void main() {
        vec3 dir = normalize(vDir);
        float up = asin(clamp(dir.y, 0.0, 1.0)) / 1.5708;
        vec2 uv = vec2(uLightAt + (fract(atan(dir.z, dir.x) / 6.28319 - uLightAngle + 0.5) - 0.5) / uSize.x, mix(uSkip, 0.998, min(up / uSize.y, 1.0)));
        vec3 color = pow(texture2D(uSky, uv).rgb, vec3(uContrast)) * uTint;
        color = mix(uFog, color, smoothstep(uHorizon.x, uHorizon.y, dir.y) * uAmount);
        float sun = max(dot(dir, uToward), 0.0);
        color += uGlow * (pow(sun, 7.0) * 0.34 + pow(sun, 42.0) * 0.42 + pow(sun, 240.0) * 1.15);
        // AIGEN: the moon: a disc with a few faint seas, and light around it
        float away = acos(clamp(dot(dir, uToward), -1.0, 1.0));
        vec3 spot = (dir - uToward) / uMoonSize;
        float seas = 1.0 - 0.16 * smoothstep(0.2, 0.9, sin(spot.x * 3.1 + 1.0) * sin(spot.y * 3.7 + 0.6) + 0.5 * sin(spot.z * 5.3 + spot.y * 4.1));
        float disc = (1.0 - smoothstep(uMoonSize * 0.93, uMoonSize, away)) * seas;
        color += uMoon * uAmount * (disc * 2.6 + 0.5 * exp(-away * 16.0) + 0.14 * exp(-away * 4.0));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

export default class SkyDome {
    /**
     * @param sky one of SKIES
     * @param options { toward: Vector3, fog: Color (shared, so it follows the fog), tint, contrast, skip: how much of the hazy bottom of the photo to leave out, horizon: [the sky starts, the fog ends] as heights from 0 to 1, glow: colour of a sun at `toward`, glowStrength, moon: colour of a moon at `toward`, moonSize: its radius in degrees }
     */
    static async load(sky, { toward, fog, tint = 0xffffff, contrast = 1, skip = 0.002, horizon = [0, 0.25], glow = 0x000000, glowStrength = 1, moon = 0x000000, moonSize = 1.5 }) {
        const texture = await new THREE.TextureLoader().loadAsync(sky.url).catch(() => null);
        if (!texture) {
            console.warn(`[SkyDome] ${sky.url} did not load, so the sky stays plain`);
            return null;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = sky.wide ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
        texture.generateMipmaps = false; // they would draw a line where the two ends of the photo meet
        texture.minFilter = THREE.LinearFilter;
        return new SkyDome(texture, {
            uSky: { value: texture },
            uLightAt: { value: sky.lightAt },
            uLightAngle: { value: Math.atan2(toward.z, toward.x) / (Math.PI * 2) },
            uSize: { value: new THREE.Vector2(sky.wide ?? 1, sky.high ?? 1) },
            uSkip: { value: skip },
            uTint: { value: new THREE.Color(tint) },
            uContrast: { value: contrast },
            uAmount: { value: 1 },
            uFog: { value: fog },
            uHorizon: { value: new THREE.Vector2(...horizon) },
            uGlow: { value: new THREE.Color(glow).multiplyScalar(glowStrength) },
            uToward: { value: toward.clone().normalize() },
            uMoon: { value: new THREE.Color(moon) }, // AIGEN
            uMoonSize: { value: THREE.MathUtils.degToRad(moonSize) }, // AIGEN
        });
    }

    constructor(texture, uniforms) {
        this.texture = texture;
        this.uniforms = uniforms;
        this.root = new THREE.Mesh(
            new THREE.SphereGeometry(1, 32, 16),
            new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, side: THREE.BackSide, depthWrite: false, fog: false })
        );
        this.root.name = "SkyDome";
        this.root.frustumCulled = false;
        this.root.renderOrder = 1; // after the solid things, so only the visible sky is drawn
    }

    /** 1 shows the sky, 0 only the fog colour. */
    set amount(value) {
        this.uniforms.uAmount.value = value;
        this.root.visible = value > 0;
    }

    get tint() {
        return this.uniforms.uTint.value;
    }

    dispose() {
        this.root.removeFromParent();
        this.root.geometry.dispose();
        this.root.material.dispose();
        this.texture.dispose();
    }
}
