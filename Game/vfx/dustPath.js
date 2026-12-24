/** AIGEN
 * prompt: let the dust of an echo and the floating Memories leave the arena together: one path and one timing, used by both shaders
 * - A path is [[x, y, z, width], ...] in the world; width is how far from the middle they may fly there, in metres
 * - Every piece has a turn (0 to 1): when it leaves. The last ones are faster, so the whole stream arrives in time
 */
import * as THREE from "three";

const PATH_POINTS = 48;

export const PATH_SHADER = /* glsl */`
    #define PATH_LAST ${PATH_POINTS - 1}
    uniform vec4 uPath[${PATH_POINTS}]; // w: how wide the stream is there
    uniform vec4 uFlight; // first frame, frames in which they leave, shortest and longest flight
    uniform vec2 uPace; // how slowly they start, how much faster the last one is

    // a smooth curve through the points, because straight pieces would make every grain turn at the same spot
    vec4 pathAt(float share) {
        float at = clamp(share, 0.0, 1.0) * float(${PATH_POINTS - 1});
        int i = int(min(floor(at), float(${PATH_POINTS - 2})));
        float f = at - float(i);
        vec4 a = uPath[max(i - 1, 0)];
        vec4 b = uPath[i];
        vec4 c = uPath[i + 1];
        vec4 d = uPath[min(i + 2, ${PATH_POINTS - 1})];
        return b + 0.5 * f * (c - a + f * (2.0 * a - 5.0 * b + 4.0 * c - d + f * (3.0 * (b - c) + d - a)));
    }
    // 0: about to leave, 1: at the end of the path
    float flightAt(float frame, float turn, float speed) {
        return (frame - uFlight.x - turn * uFlight.y) / (mix(uFlight.z, uFlight.w, speed) * (1.0 - uPace.y * turn));
    }
`;

/** The uniforms of PATH_SHADER, empty until setFlight(). */
export function pathUniforms() {
    return {
        uPath: { value: Array.from({ length: PATH_POINTS }, () => new THREE.Vector4()) },
        uFlight: { value: new THREE.Vector4(0, 1, 1, 1) },
        uPace: { value: new THREE.Vector2(1, 0) },
    };
}

/**
 * @param {Record<string, { value: any }>} uniforms
 * @param {{ path: number[][], from: number, over: number, life: number[], ease: number, hurry?: number }} flight from, over and life in frames
 * @param {THREE.Vector3} [origin] Where the mesh stands
 */
export function setFlight(uniforms, { path, from, over, life, ease, hurry = 0 }, origin = new THREE.Vector3()) {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z).sub(origin)));
    const point = new THREE.Vector3();
    uniforms.uPath.value.forEach((spot, i) => {
        const t = curve.getUtoTmapping(i / (PATH_POINTS - 1)); // evenly spaced along the path
        const before = Math.min(Math.floor(t * (path.length - 1)), path.length - 2);
        const width = THREE.MathUtils.lerp(path[before][3] ?? 0, path[before + 1][3] ?? 0, t * (path.length - 1) - before);
        curve.getPoint(t, point);
        spot.set(point.x, point.y, point.z, width);
    });
    uniforms.uFlight.value.set(from, over, ...life);
    uniforms.uPace.value.set(ease, hurry);
}
