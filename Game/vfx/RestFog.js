/** AIGEN
 * prompt 1: as the player starts resting, fog covers the whole map like in Dark Souls
 * prompt 2: thick fog behind the player instead of over him, until only he and the echo can be seen
 * prompt 3: the fog circles the player and the echo instead of standing behind them in a line
 * prompt 4: no crisp edge: wide, torn fades and particles, like real fog
 * - three.js fogs by the depth from the camera, which is a flat sheet. This adds a second fog to its shader code, by the distance from a point between the player and the echo.
 *   It closes in from far away, holds as a circle around them and opens again. At strength 0 nothing looks different
 * - Domes around the same point hide what takes no fog: the sky, flames and water. They thin out toward the ground, or an arc shows where they cut it
 * - Clouds of mist drift around the edge. Those between the camera and the player only lie on the ground, so they never cover him
 * - The player and the echo take no fog (keepClear). Without it they look the same in normal play, because the world's fog is far too thin to show on them
 * - The enemies come back at the thickest moment (onPeak), so nobody sees them appear
 * - This file must be imported before any material is made, as MainLoop does
 */
import * as THREE from "three";

export const REST_FOG = {
    rise: 1.2, // seconds until it is thickest
    hold: 0.6,
    fall: 2.2,
    from: 22, // metres; how far away it starts to close in
    clear: 1.4, // metres around the middle that stay clear
    edge: 2.2, // metres from there until nothing can be seen, once it has closed in
    spread: 0.75, // how much wider the edge is for each metre the circle is bigger
    haze: 0.4, // how much fog lies on the ground inside the circle
    puffs: 170, // clouds of mist
    puffAlpha: 0.85,
    color: 0x7f8a96,
};
const DOMES = [26, 16, 9, 5]; // metres, the farthest first. The camera is always inside most of them
const GROUND = 0.5; // metres from the middle down to the ground
const FRONT = 1000; // render order of the domes; what stays clear is drawn after them, because the echo's spirit is see-through

// Shared by every material: three.js copies a material's uniforms, but keeps typed arrays as they are
const circle = new Float32Array(4); // the middle, and the strength from 0 to 1
const shape = new Float32Array(3); // the clear radius, the time, and the width of the edge

const NOISE = /* glsl */`
    float restHash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float restNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
            mix(mix(restHash(i), restHash(i + vec3(1, 0, 0)), f.x), mix(restHash(i + vec3(0, 1, 0)), restHash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(restHash(i + vec3(0, 0, 1)), restHash(i + vec3(1, 0, 1)), f.x), mix(restHash(i + vec3(0, 1, 1)), restHash(i + vec3(1, 1, 1)), f.x), f.y),
            f.z);
    }
    // the fog at this distance from the middle, from 0 to 1; the noise tears its edge into wisps
    float restFog(vec3 offset, float far, vec3 shape) {
        vec3 drift = vec3(shape.y * 0.35, -shape.y * 0.12, shape.y * 0.2);
        float n = restNoise(offset * 0.45 + drift) * 0.5 + restNoise(offset * 1.1 - drift) * 0.32 + restNoise(offset * 2.6 + drift * 2.0) * 0.18;
        float t = clamp((far + (n - 0.5) * shape.z * 1.3 - shape.x) / shape.z, 0.0, 1.0);
        return t * t * (3.0 - 2.0 * t);
    }
`;

const color = new THREE.Color(REST_FOG.color);
const glslColor = `vec3(${color.toArray().map((part) => part.toFixed(5)).join(", ")})`;

function addToFogShaders() {
    const { ShaderChunk, ShaderLib, UniformsLib } = THREE;
    const inFog = (code) => `\n#ifdef USE_FOG\n${code}\n#endif\n`;
    ShaderChunk.fog_pars_vertex += inFog("varying vec3 vRestView;\nuniform vec4 restCircle;");
    ShaderChunk.fog_vertex += inFog("vRestView = mvPosition.xyz - (viewMatrix * vec4(restCircle.xyz, 1.0)).xyz;");
    ShaderChunk.fog_pars_fragment += inFog(`varying vec3 vRestView;\nuniform vec4 restCircle;\nuniform vec3 restShape;\n${NOISE}`);
    ShaderChunk.fog_fragment += inFog(/* glsl */`
        if (restCircle.w > 0.0) {
            vec3 restOffset = vRestView * mat3(viewMatrix); // from the middle, in world directions
            float restAmount = restFog(restOffset, length(restOffset), restShape);
            // wisps on the ground inside the circle, once it has closed in
            float restWisp = smoothstep(0.3, 0.75, restNoise(vec3(restOffset.xz * 1.3 + restShape.y * 0.3, restShape.y * 0.4)) * 0.6 + restNoise(vec3(restOffset.xz * 3.1 - restShape.y * 0.25, 4.0)) * 0.4);
            float restHaze = ${REST_FOG.haze.toFixed(2)} * (0.45 + restWisp) * (1.0 - smoothstep(1.0, 9.0, restShape.x)) * (1.0 - smoothstep(-0.3, 0.3, restOffset.y));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, ${glslColor}, restCircle.w * max(restAmount, restHaze));
        }
    `);
    for (const uniforms of [UniformsLib.fog, ...Object.values(ShaderLib).map((shader) => shader.uniforms)]) {
        if (!uniforms?.fogColor) continue;
        uniforms.restCircle = { value: circle };
        uniforms.restShape = { value: shape };
    }
}
addToFogShaders();

const vertexShader = /* glsl */`
    uniform vec4 restCircle;
    varying vec3 vDirection;
    varying float vRadius;
    void main() {
        vDirection = normalize(position);
        vRadius = length(position);
        gl_Position = projectionMatrix * viewMatrix * vec4(restCircle.xyz + position, 1.0);
        if (restCircle.w <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // nothing to draw
    }
`;

const fragmentShader = /* glsl */`
    uniform vec4 restCircle;
    uniform vec3 restShape;
    varying vec3 vDirection;
    varying float vRadius;
    ${NOISE}
    void main() {
        vec3 p = normalize(vDirection) * 3.0;
        float n = restNoise(p + vec3(restShape.y * 0.35, 0.0, restShape.y * 0.2)) * 0.65 + restNoise(p * 2.3 - vec3(restShape.y * 0.3)) * 0.35;
        // as thick as the fog on the ground at that distance, so no edge shows where they meet
        vec3 offset = normalize(vDirection) * vRadius;
        float cover = restCircle.w * restFog(offset, vRadius, restShape);
        cover *= smoothstep(0.0, min(1.5, vRadius * 0.2), offset.y + ${GROUND.toFixed(2)});
        float contrast = 0.5 * smoothstep(0.05, 0.5, vDirection.y); // even near the ground
        gl_FragColor = vec4(${glslColor} * (1.0 + contrast * (n - 0.5)), cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

const puffVertexShader = /* glsl */`
    attribute vec4 aSeed;
    uniform vec4 restCircle;
    uniform vec3 restShape;
    varying vec2 vSpot;
    varying float vAlpha;
    varying float vSeed;
    varying float vHeight;
    varying float vFront;
    void main() {
        float angle = aSeed.x * 6.2832 + restShape.y * mix(0.12, 0.35, aSeed.y);
        float far = restShape.x + restShape.z * mix(0.05, 1.0, aSeed.z);
        float size = mix(1.4, 2.8, aSeed.w) * (1.0 + restShape.x * 0.12);
        vec3 centre = vec3(sin(angle) * far, mix(-0.1, 1.9, aSeed.y * aSeed.y) * (1.0 + restShape.x * 0.08) + 0.15 * sin(restShape.y + aSeed.w * 6.0), cos(angle) * far);
        vec4 mvPosition = viewMatrix * vec4(restCircle.xyz + centre, 1.0);
        float middle = -(viewMatrix * vec4(restCircle.xyz, 1.0)).z;
        vAlpha = restCircle.w * smoothstep(0.8, 2.5, -mvPosition.z);
        vFront = 1.0 - smoothstep(0.4, 1.6, -mvPosition.z - middle);
        float turn = aSeed.w * 6.2832 + restShape.y * (aSeed.z - 0.5) * 0.5;
        mvPosition.xy += mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * 2.0 * size;
        vHeight = (vec4(mvPosition.xyz, 0.0) * viewMatrix).y - (vec4((viewMatrix * vec4(restCircle.xyz, 1.0)).xyz, 0.0) * viewMatrix).y + ${GROUND.toFixed(2)};
        gl_Position = projectionMatrix * mvPosition;
        if (vAlpha <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        vSpot = position.xy * 2.0;
        vSeed = aSeed.x * 40.0;
    }
`;

const puffFragmentShader = /* glsl */`
    uniform vec3 restShape;
    varying vec2 vSpot;
    varying float vAlpha;
    varying float vSeed;
    varying float vHeight;
    varying float vFront;
    ${NOISE}
    void main() {
        float d = length(vSpot);
        if (d > 1.0) discard;
        vec3 p = vec3(vSpot * 1.6 + vSeed, restShape.y * 0.3);
        float n = restNoise(p) * 0.65 + restNoise(p * 2.4) * 0.35;
        float soft = (1.0 - d) * (1.0 - d) * smoothstep(0.2, 0.75, n + 0.25 * (1.0 - d));
        // thins out toward the ground, or a line shows where it cuts the ground
        gl_FragColor = vec4(${glslColor} * (0.78 + 0.45 * n), vAlpha * ${REST_FOG.puffAlpha.toFixed(2)} * 2.0 * soft * smoothstep(0.0, 0.6, vHeight) * (1.0 - vFront * mix(0.45, 1.0, smoothstep(0.2, 0.7, vHeight))));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

function makePuffs() {
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute("position", plane.attributes.position);
    const seeds = new Float32Array(REST_FOG.puffs * 4).map(() => Math.random());
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    geometry.instanceCount = REST_FOG.puffs;
    return new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        uniforms: { restCircle: { value: circle }, restShape: { value: shape } },
        vertexShader: puffVertexShader,
        fragmentShader: puffFragmentShader,
        transparent: true,
        depthWrite: false,
    }));
}

const smooth = (t) => t * t * (3 - 2 * t);

/** AIGEN
 * prompt: the player and the echo stay out of the resting fog
 * Copies the materials first, because models from the same file share them
 * Call it while loading: it makes new shaders. Gear he puts on later keeps its fog, which doesn't show inside the clear circle
 */
export function keepClear(root) {
    const clear = (material) => {
        if (!material || material.fog === false) return material;
        const own = material.clone();
        own.fog = false;
        return own;
    };
    root?.traverse((part) => {
        if (part.material) part.material = Array.isArray(part.material) ? part.material.map(clear) : clear(part.material);
    });
}

export default class RestFog {
    constructor(scene) {
        this.time = -1; // seconds into the effect, or -1
        this.onPeak = null;
        this._orders = new Map(); // the render order of what stays clear, to put back
        this._middle = new THREE.Vector3();
        circle[3] = 0; // a scene change can cut a rest short
        this.material = new THREE.ShaderMaterial({
            uniforms: { restCircle: { value: circle }, restShape: { value: shape } },
            vertexShader,
            fragmentShader,
            side: THREE.BackSide,
            transparent: true,
            depthWrite: false,
        });
        // They stay visible, with nothing to draw between rests, so the shader is ready before the first one
        DOMES.forEach((radius, i) => {
            const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), this.material);
            dome.frustumCulled = false;
            dome.renderOrder = FRONT + i;
            scene.root.add(dome);
        });
        const puffs = makePuffs();
        puffs.frustumCulled = false;
        puffs.renderOrder = FRONT + DOMES.length;
        scene.root.add(puffs);
    }

    /**
     * @param {{ player: THREE.Object3D, echo: THREE.Vector3, clear: THREE.Object3D[], onPeak?: () => void }} options
     *   clear: the echo's parts, drawn after the domes like the player; onPeak runs once, when the fog is thickest
     */
    start({ player, echo, clear, onPeak = null }) {
        this._restoreOrders();
        for (const root of [player, ...clear]) {
            root?.traverse((part) => {
                this._orders.set(part, part.renderOrder);
                part.renderOrder = FRONT + DOMES.length + 1;
            });
        }
        player.getWorldPosition(this._middle).add(echo).multiplyScalar(0.5);
        circle.set([this._middle.x, echo.y + GROUND, this._middle.z, 0]);
        this.time = 0;
        this.onPeak = onPeak;
    }

    _restoreOrders() {
        for (const [part, order] of this._orders) part.renderOrder = order;
        this._orders.clear();
    }

    update(dt) {
        if (this.time < 0) return;
        this.time += dt;
        const { rise, hold, fall, from, clear, edge, spread } = REST_FOG;
        if (this.time >= rise && this.onPeak) {
            const { onPeak } = this;
            this.onPeak = null;
            onPeak();
        }
        if (this.time >= rise + hold + fall) {
            this.time = -1;
            circle[3] = 0;
            this._restoreOrders();
            return;
        }
        const up = Math.min(1, this.time / rise);
        const down = THREE.MathUtils.clamp((this.time - rise - hold) / fall, 0, 1);
        const amount = smooth(up) * (1 - smooth(down));
        circle[3] = Math.min(1, amount * 1.4);
        shape[0] = THREE.MathUtils.lerp(from, clear, 1 - (1 - amount) ** 2); // it slows down as it gets close
        shape[1] = this.time;
        shape[2] = edge + (shape[0] - clear) * spread;
    }
}
