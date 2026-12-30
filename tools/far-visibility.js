/** AIGEN
 * prompt: fix the deformed far models (ISSUE-1) by keeping only the original triangles that can be seen from where the player stands, instead of simplifying the whole area
 *
 * Draws the area into a depth buffer from many viewpoints and returns, for every triangle, the most pixels it ever covers.
 * The viewpoints are shared between worker threads, so this file is both the module and the worker.
 */
const os = require("os");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");

// One unit of slope is PIXELS_PER_SLOPE pixels. The game has about 770 at 1080p with its 70 degree camera.
const PIXELS_PER_SLOPE = 1000;
const WIDTH = 5000;
const HEIGHT = 1400;
const HORIZON = 0.4; // share of the image below eye level
const NEAR = 1;

/** Highest point of the triangles at x, z that is below maxY, or null. */
function groundHeight(tris, x, z, maxY) {
    let ground = null;
    for (let k = 0; k < tris.length; k += 9) {
        const ax = tris[k] - x, az = tris[k + 2] - z;
        const bx = tris[k + 3] - x, bz = tris[k + 5] - z;
        const cx = tris[k + 6] - x, cz = tris[k + 8] - z;
        const u = bx * cz - bz * cx, v = cx * az - cz * ax, w = ax * bz - az * bx;
        if (!((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0))) continue;
        const area = u + v + w;
        if (Math.abs(area) < 1e-9) continue;
        const y = (u * tris[k + 1] + v * tris[k + 4] + w * tris[k + 7]) / area;
        if (y < maxY && (ground === null || y > ground)) ground = y;
    }
    return ground;
}

/** Camera positions from { x: [], z: [], up: [], maxGroundY }, standing on the ground triangles. */
function buildViewpoints(spec, groundTris) {
    const views = [];
    for (const x of spec.x) {
        for (const z of spec.z) {
            const ground = groundHeight(groundTris, x, z, spec.maxGroundY ?? Infinity);
            if (ground === null) continue;
            for (const up of spec.up) views.push([x, ground + up, z]);
        }
    }
    return views;
}

// dir is 1 when looking towards +x, -1 towards -x
function drawTriangle(tris, k, id, view, dir, depth, ids) {
    const da = (tris[k] - view[0]) * dir, db = (tris[k + 3] - view[0]) * dir, dc = (tris[k + 6] - view[0]) * dir;
    if (da < NEAR || db < NEAR || dc < NEAR) return;
    const S = PIXELS_PER_SLOPE, midX = WIDTH / 2, midY = HEIGHT * HORIZON;
    const ax = (tris[k + 2] - view[2]) / da * S + midX, ay = (tris[k + 1] - view[1]) / da * S + midY;
    const bx = (tris[k + 5] - view[2]) / db * S + midX, by = (tris[k + 4] - view[1]) / db * S + midY;
    const cx = (tris[k + 8] - view[2]) / dc * S + midX, cy = (tris[k + 7] - view[1]) / dc * S + midY;
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(WIDTH - 1, Math.floor(Math.max(ax, bx, cx) - 0.5));
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(HEIGHT - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const px = x + 0.5, py = y + 0.5;
            const u = ((bx - px) * (cy - py) - (by - py) * (cx - px)) / area;
            const v = ((cx - px) * (ay - py) - (cy - py) * (ax - px)) / area;
            const w = 1 - u - v;
            if (u < 0 || v < 0 || w < 0) continue;
            const inverse = u / da + v / db + w / dc;
            const at = y * WIDTH + x;
            if (inverse > depth[at]) {
                depth[at] = inverse;
                ids[at] = id;
            }
        }
    }
}

function countPixels({ tris, occluders, views, dir }) {
    const count = tris.length / 9;
    const best = new Uint32Array(count);
    const depth = new Float32Array(WIDTH * HEIGHT);
    const ids = new Int32Array(WIDTH * HEIGHT);
    for (const view of views) {
        depth.fill(0);
        ids.fill(-1);
        for (let k = 0; k < occluders.length; k += 9) drawTriangle(occluders, k, -1, view, dir, depth, ids);
        for (let i = 0; i < count; i++) drawTriangle(tris, i * 9, i, view, dir, depth, ids);
        const pixels = new Uint32Array(count);
        for (let i = 0; i < ids.length; i++) if (ids[i] >= 0) pixels[ids[i]]++;
        for (let i = 0; i < count; i++) if (pixels[i] > best[i]) best[i] = pixels[i];
    }
    return best;
}

/** Most pixels each triangle of `tris` covers in any view. Both arrays hold 9 world-space numbers per triangle. */
async function triangleVisibility(tris, occluders, views, dir) {
    const threads = Math.max(1, Math.min(6, os.cpus().length - 2, views.length));
    const parts = Array.from({ length: threads }, (_, t) => views.filter((_view, i) => i % threads === t));
    const results = await Promise.all(parts.map((part) => new Promise((resolve, reject) => {
        const worker = new Worker(__filename, { workerData: { tris, occluders, views: part, dir } });
        worker.once("message", resolve);
        worker.once("error", reject);
        worker.once("exit", (code) => reject(new Error(`far-visibility worker stopped early (${code})`)));
    })));
    const best = new Uint32Array(tris.length / 9);
    for (const result of results) for (let i = 0; i < best.length; i++) best[i] = Math.max(best[i], result[i]);
    return best;
}

if (isMainThread) module.exports = { buildViewpoints, triangleVisibility };
else parentPort.postMessage(countPixels(workerData));
