/** AIGEN
 * prompt: build the walkable mesh of one area of the new map from its collider, so enemies find their way around obstacles; keep only the parts enemies stand on and report markers that are too far from it
 *
 * Usage:
 *   npm run build:navmesh -- forest                       -> public/models/map_v2/forest_navmesh.json
 *   npm run build:navmesh -- town castle lower            -> several areas
 *   npm run build:navmesh -- forest --dir=path/to/folder  -> read and write another folder
 *
 * Reads <area>_collider.glb and <area>_markers.json. Run it again after every hand-in.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const args = process.argv.slice(2);
const areas = args.filter((a) => !a.startsWith("--"));
const dirArg = args.find((a) => a.startsWith("--dir="))?.slice("--dir=".length);
const mapDir = path.resolve(ROOT, dirArg ?? "public/models/map_v2");

const CELL = 0.2; // the radius is rounded up to whole cells: 0.25 makes it 0.75 m, which closes stairs that are 3 m wide
const CELL_HEIGHT = 0.15;
const AGENT = { height: 2.6, radius: 0.6, climb: 0.4, slope: 45 }; // meters and degrees; the tallest enemy is 2.5
const MAX_EDGE = 6; // Navigation.findPath() picks the triangle with the closest centre, so none may be large
const MARKER_TOLERANCE = 0.7;
const WALKER_CATEGORY_RE = /^(enemy|patrol|boss)/;

async function readCollider(file) {
    const { NodeIO } = await import("@gltf-transform/core");
    const { ALL_EXTENSIONS } = await import("@gltf-transform/extensions");
    const document = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(file);
    const positions = [];
    const indices = [];
    for (const node of document.getRoot().listNodes()) {
        const mesh = node.getMesh();
        if (!mesh) continue;
        const m = node.getWorldMatrix();
        const mirrored = m[0] * (m[5] * m[10] - m[6] * m[9]) - m[4] * (m[1] * m[10] - m[2] * m[9]) + m[8] * (m[1] * m[6] - m[2] * m[5]) < 0;
        for (const prim of mesh.listPrimitives()) {
            const position = prim.getAttribute("POSITION");
            if (!position) continue;
            const base = positions.length / 3;
            for (let i = 0; i < position.getCount(); i++) {
                const [x, y, z] = position.getElement(i, []);
                positions.push(
                    m[0] * x + m[4] * y + m[8] * z + m[12],
                    m[1] * x + m[5] * y + m[9] * z + m[13],
                    m[2] * x + m[6] * y + m[10] * z + m[14]
                );
            }
            const index = prim.getIndices();
            const count = index ? index.getCount() : position.getCount();
            for (let i = 0; i < count; i += 3) {
                const [a, b, c] = [0, 1, 2].map((k) => base + (index ? index.getScalar(i + k) : i + k));
                indices.push(a, mirrored ? c : b, mirrored ? b : c); // Recast tells floors from ceilings by the winding
            }
        }
    }
    return { positions, indices };
}

function readWalkers(file) {
    const { markers } = JSON.parse(fs.readFileSync(file, "utf8"));
    return Object.values(markers).flat().filter((m) => WALKER_CATEGORY_RE.test(m.category));
}

/** Triangles of the walkable floor as [a, b, c] with shared corners: { points: [x, y, z][], triangles } */
async function buildFloor({ positions, indices }) {
    const { init } = await import("recast-navigation");
    const { generateSoloNavMesh } = await import("recast-navigation/generators");
    await init();
    // One mesh, because the corners of tiles don't meet at the borders. All agent values are in cells
    const result = generateSoloNavMesh(positions, indices, {
        cs: CELL,
        ch: CELL_HEIGHT,
        walkableHeight: Math.ceil(AGENT.height / CELL_HEIGHT),
        walkableRadius: Math.ceil(AGENT.radius / CELL),
        walkableClimb: Math.round(AGENT.climb / CELL_HEIGHT),
        walkableSlopeAngle: AGENT.slope,
        maxEdgeLen: Math.round(MAX_EDGE / CELL),
        maxVertsPerPoly: 3,
    }, true);
    if (!result.success) throw new Error(result.error);

    // The plain mesh, without Recast's detail mesh: that one adds corners along the edges, which would break the connections
    const mesh = result.intermediates.polyMesh;
    const min = mesh.bmin();
    const points = [];
    for (let i = 0; i < mesh.nverts(); i++) {
        points.push([
            min.x + mesh.verts(i * 3) * CELL,
            min.y + mesh.verts(i * 3 + 1) * CELL_HEIGHT,
            min.z + mesh.verts(i * 3 + 2) * CELL,
        ]);
    }
    const triangles = [];
    const stride = mesh.nvp() * 2; // the corners, then the neighbours
    for (let i = 0; i < mesh.npolys(); i++) triangles.push([0, 1, 2].map((k) => mesh.polys(i * stride + k)));
    return { points, triangles };
}

const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

/** Halves every edge that is too long, in all triangles that share it, so they stay connected. */
function splitLongEdges({ points, triangles }) {
    for (;;) {
        const middles = new Map();
        const length = (a, b) => Math.hypot(...points[a].map((v, k) => v - points[b][k]));
        // Only a triangle's longest edge is halved, or the triangles would get thinner every round
        for (const t of triangles) {
            const edges = [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]].map(([a, b]) => ({ a, b, l: length(a, b) }));
            const longest = edges.reduce((best, e) => (e.l > best.l ? e : best));
            const key = edgeKey(longest.a, longest.b);
            if (longest.l <= MAX_EDGE || middles.has(key)) continue;
            middles.set(key, points.push(points[longest.a].map((v, k) => (v + points[longest.b][k]) / 2)) - 1);
        }
        if (!middles.size) return { points, triangles };

        const split = (t) => {
            for (let i = 0; i < 3; i++) {
                const [a, b, c] = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]];
                const m = middles.get(edgeKey(a, b));
                if (m !== undefined) return [...split([a, m, c]), ...split([m, b, c])];
            }
            return [t];
        };
        triangles = triangles.flatMap(split);
    }
}

function connectedParts({ triangles }) {
    const byEdge = new Map();
    triangles.forEach((t, i) => {
        for (const key of [edgeKey(t[0], t[1]), edgeKey(t[1], t[2]), edgeKey(t[2], t[0])]) {
            (byEdge.get(key) ?? byEdge.set(key, []).get(key)).push(i);
        }
    });
    const part = new Array(triangles.length).fill(-1);
    let count = 0;
    for (let start = 0; start < triangles.length; start++) {
        if (part[start] !== -1) continue;
        const queue = [start];
        part[start] = count;
        while (queue.length) {
            const t = triangles[queue.pop()];
            for (const key of [edgeKey(t[0], t[1]), edgeKey(t[1], t[2]), edgeKey(t[2], t[0])]) {
                for (const next of byEdge.get(key)) {
                    if (part[next] !== -1) continue;
                    part[next] = count;
                    queue.push(next);
                }
            }
        }
        count += 1;
    }
    return { part, count };
}

/** Closest triangle to a marker: { distance, triangle } */
function closestTriangle(THREE, { points, triangles }, position) {
    const target = new THREE.Vector3(...position);
    const triangle = new THREE.Triangle();
    const hit = new THREE.Vector3();
    let best = { distance: Infinity, triangle: -1 };
    triangles.forEach((t, i) => {
        triangle.a.fromArray(points[t[0]]);
        triangle.b.fromArray(points[t[1]]);
        triangle.c.fromArray(points[t[2]]);
        const distance = triangle.closestPointToPoint(target, hit).distanceTo(target);
        if (distance < best.distance) best = { distance, triangle: i };
    });
    return best;
}

async function buildArea(area) {
    const colliderFile = path.join(mapDir, `${area}_collider.glb`);
    const markerFile = path.join(mapDir, `${area}_markers.json`);
    for (const file of [colliderFile, markerFile]) {
        if (!fs.existsSync(file)) throw new Error(`${file} doesn't exist`);
    }
    const THREE = await import("three");
    const walkers = readWalkers(markerFile);
    const floor = splitLongEdges(await buildFloor(await readCollider(colliderFile)));

    // Roofs and the tops of walls are parts of their own that no enemy stands on
    const { part, count } = connectedParts(floor);
    const spots = walkers.map((m) => ({ name: m.name, ...closestTriangle(THREE, floor, m.position) }));
    const kept = new Set(spots.filter((s) => s.distance <= MARKER_TOLERANCE).map((s) => part[s.triangle]));
    const triangles = floor.triangles.filter((_, i) => kept.has(part[i]));
    if (!triangles.length) throw new Error(`${area}: no enemy stands on walkable floor, so nothing was written`);

    const newIndex = new Map();
    const positions = [];
    const indices = triangles.flat().map((id) => {
        if (!newIndex.has(id)) {
            newIndex.set(id, newIndex.size);
            positions.push(...floor.points[id].map((v) => Math.round(v * 100) / 100)); // the pathfinder rounds to 0.01 too
        }
        return newIndex.get(id);
    });
    const file = path.join(mapDir, `${area}_navmesh.json`);
    fs.writeFileSync(file, JSON.stringify({ positions, indices }));

    console.log(`${area}: ${triangles.length} triangles, ${kept.size} connected parts kept, ${count - kept.size} without enemies left out`);
    console.log(`  ${path.relative(ROOT, file)} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
    const far = spots.filter((s) => s.distance > MARKER_TOLERANCE);
    for (const s of far) console.warn(`  WARNING: ${s.name} is ${s.distance.toFixed(2)} m from the walkable floor`);
    if (!far.length) console.log(`  all ${spots.length} enemy and patrol markers stand on it`);
}

async function main() {
    if (!areas.length) throw new Error("name an area, for example: npm run build:navmesh -- forest");
    for (const area of areas) await buildArea(area);
}

main().catch((err) => {
    console.error(`build-navmesh: ${err.message}`);
    process.exit(1);
});
