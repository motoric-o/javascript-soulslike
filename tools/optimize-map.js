/** AIGEN
 * prompt: create tools/optimize-map.js to split repeated surface props into instanced LOD0/LOD1/LOD2 libraries, decimate solid parts with MeshoptSimplifier, reduce and enlarge leaf cards, generate opt/preview.glb, and report builder-limit warnings
 *
 * Usage:
 *   npm run optimize:map                       -> optimizes defaultMapDir from tools/optimize-map.config.json
 *   npm run optimize:map -- public/models/map  -> optimizes the given map folder into <folder>/opt/
 *
 * Never overwrites or deletes any source file.
 */
const fs = require("fs");
const path = require("path");
const { buildViewpoints, triangleVisibility } = require("./far-visibility.js"); // AIGEN

const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "optimize-map.config.json");
const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));

const targetArg = process.argv.slice(2).find((a) => !a.startsWith("-"));
const mapDir = targetArg
    ? (path.isAbsolute(targetArg) ? targetArg : path.resolve(ROOT, targetArg))
    : path.resolve(ROOT, config.defaultMapDir);
const outDir = path.join(mapDir, "opt");

// Triangle targets per kind (PERFORMANCE_PLAN.md 2.3)
const LOD_TARGETS = {
    tree: { lod0: 1500, lod1: 400, lod2: 60 },
    bush: { lod0: 500, lod1: 120, lod2: null },
    rock: { lod0: null, lod1: 150, lod2: 40 }, // lod0: null => keep as now
    prop: { lod0: 500, lod1: 150, lod2: 40 },
};

const LEAF_MATERIAL_RE = /leaves|leaf|flower|foliage/i;
const TREE_NAME_RE = /tree|pine|broadleaf|oak|birch|spruce/i;
const BUSH_NAME_RE = /bush|fern|flower|plant|grass|shrub|weed|mushroom/i;
const ROCK_NAME_RE = /rock|pebble|stone|boulder/i;

function classifyModel(name) {
    if (TREE_NAME_RE.test(name)) return "tree";
    if (BUSH_NAME_RE.test(name)) return "bush";
    if (ROCK_NAME_RE.test(name)) return "rock";
    return "prop";
}

function isLeafPrimitive(prim) {
    const matName = prim.getMaterial()?.getName() || "";
    return LEAF_MATERIAL_RE.test(matName);
}

function primTriCount(prim) {
    const idx = prim.getIndices();
    if (idx) return Math.floor(idx.getCount() / 3);
    const pos = prim.getAttribute("POSITION");
    return pos ? Math.floor(pos.getCount() / 3) : 0;
}

function meshTriCount(mesh) {
    let total = 0;
    for (const p of mesh.listPrimitives()) total += primTriCount(p);
    return total;
}

function matrixDeterminant3x3(m) {
    return (
        m[0] * (m[5] * m[10] - m[6] * m[9]) -
        m[4] * (m[1] * m[10] - m[2] * m[9]) +
        m[8] * (m[1] * m[6] - m[2] * m[5])
    );
}

function formatMB(bytes) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function transformPoint(m, x, y, z) {
    return [
        m[0] * x + m[4] * y + m[8] * z + m[12],
        m[1] * x + m[5] * y + m[9] * z + m[13],
        m[2] * x + m[6] * y + m[10] * z + m[14],
    ];
}

function transformNormal(m, nx, ny, nz) {
    const x = m[0] * nx + m[4] * ny + m[8] * nz;
    const y = m[1] * nx + m[5] * ny + m[9] * nz;
    const z = m[2] * nx + m[6] * ny + m[10] * nz;
    const len = Math.hypot(x, y, z) || 1;
    return [x / len, y / len, z / len];
}

function getNodeWorldBounds(node) {
    const mesh = node.getMesh();
    const wm = node.getWorldMatrix();
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute("POSITION");
        if (!pos) continue;
        const arr = pos.getArray();
        for (let i = 0; i < arr.length; i += 3) {
            const [wx, wy, wz] = transformPoint(wm, arr[i], arr[i + 1], arr[i + 2]);
            if (wx < minX) minX = wx;
            if (wy < minY) minY = wy;
            if (wz < minZ) minZ = wz;
            if (wx > maxX) maxX = wx;
            if (wy > maxY) maxY = wy;
            if (wz > maxZ) maxZ = wz;
        }
    }
    if (!Number.isFinite(minX)) return { center: [0, 0, 0], size: [0, 0, 0] };
    return {
        center: [(minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5],
        size: [maxX - minX, maxY - minY, maxZ - minZ],
    };
}

/** AIGEN
 * prompt 1: estimate the average linear colour of a material for the textureless far models
 * prompt 2: measure the real average of the texture, because guessed colours didn't match the full version
 */
const averageColors = new Map();
async function averageMaterialColor(mat) {
    if (!mat) return [0.2, 0.2, 0.2];
    if (averageColors.has(mat)) return averageColors.get(mat);
    let color = mat.getBaseColorFactor().slice(0, 3);
    const image = mat.getBaseColorTexture()?.getImage();
    if (image) {
        const sharp = require("sharp"); // comes with @gltf-transform/functions
        const { data } = await sharp(Buffer.from(image)).resize(64, 64, { fit: "fill" }).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        const sum = [0, 0, 0];
        let weight = 0;
        for (let i = 0; i < data.length; i += 4) {
            const alpha = data[i + 3] / 255;
            weight += alpha;
            for (let k = 0; k < 3; k++) {
                const c = data[i + k] / 255;
                sum[k] += alpha * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
            }
        }
        color = color.map((factor, k) => factor * sum[k] / Math.max(weight, 1e-6));
    }
    averageColors.set(mat, color);
    return color;
}

/** AIGEN: world-space triangles of some nodes, 9 numbers each */
function collectTriangles(nodes) {
    const out = [];
    for (const node of nodes) {
        const wm = node.getWorldMatrix();
        for (const prim of node.getMesh().listPrimitives()) {
            const pos = prim.getAttribute("POSITION")?.getArray();
            if (!pos) continue;
            for (const v of getOrBuildIndices(prim)) out.push(...transformPoint(wm, pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]));
        }
    }
    return Float32Array.from(out);
}

/**
 * Create a standalone Document containing a subset of nodes (baked with world transforms).
 */
function buildAreaDocument(Document, nodes, sceneName, KHRMaterialsEmissiveStrength) {
    const doc = new Document();
    const scene = doc.createScene(sceneName);
    doc.createBuffer();
    const matCache = new Map();
    const texCache = new Map();
    const meshCache = new Map();

    for (const srcNode of nodes) {
        const srcMesh = srcNode.getMesh();
        if (!srcMesh) continue;
        let dstMesh = meshCache.get(srcMesh);
        if (!dstMesh) {
            dstMesh = copyMeshToDoc(doc, srcMesh, srcMesh.getName(), matCache, texCache, KHRMaterialsEmissiveStrength);
            meshCache.set(srcMesh, dstMesh);
        }
        const dstNode = doc.createNode(srcNode.getName()).setMesh(dstMesh);
        dstNode.setMatrix(srcNode.getWorldMatrix());
        scene.addChild(dstNode);
    }
    return doc;
}

/** AIGEN
 * prompt 1: build a single textureless vertex-colored far proxy mesh (<= maxTriangles) using simplifySloppy
 * prompt 2: keep the original triangles that can be seen from the other areas instead, because simplifying deformed the towers and the gatehouse (ISSUE-1)
 */
async function buildFarProxyDocument(Document, nodes, areaName, maxTriangles, { occluderNodes, views: viewSpec }) {
    const positions = [];
    const normals = [];
    const colors = [];
    const indices = [];
    let vertOffset = 0;

    for (const node of nodes) {
        const mesh = node.getMesh();
        if (!mesh) continue;
        const wm = node.getWorldMatrix();
        for (const prim of mesh.listPrimitives()) {
            const posAcc = prim.getAttribute("POSITION");
            if (!posAcc) continue;
            const normAcc = prim.getAttribute("NORMAL");
            const colAcc = prim.getAttribute("COLOR_0");
            const matCol = await averageMaterialColor(prim.getMaterial());
            const posArr = posAcc.getArray();
            const normArr = normAcc ? normAcc.getArray() : null;
            const colArr = colAcc ? colAcc.getArray() : null;
            const colElem = colAcc ? colAcc.getElementSize() : 0;
            const colNorm = colAcc ? colAcc.getNormalized() : false;
            const colMax = colNorm && colArr instanceof Uint16Array ? 65535 : colNorm && colArr instanceof Uint8Array ? 255 : 1;

            const vCount = posAcc.getCount();
            for (let i = 0; i < vCount; i++) {
                const [wx, wy, wz] = transformPoint(wm, posArr[i * 3], posArr[i * 3 + 1], posArr[i * 3 + 2]);
                positions.push(wx, wy, wz);
                if (normArr) {
                    const [nx, ny, nz] = transformNormal(wm, normArr[i * 3], normArr[i * 3 + 1], normArr[i * 3 + 2]);
                    normals.push(nx, ny, nz);
                } else {
                    normals.push(0, 1, 0);
                }
                if (colArr && colElem >= 3) {
                    const r = (colArr[i * colElem] / colMax) * matCol[0];
                    const g = (colArr[i * colElem + 1] / colMax) * matCol[1];
                    const b = (colArr[i * colElem + 2] / colMax) * matCol[2];
                    colors.push(r, g, b);
                } else {
                    colors.push(matCol[0], matCol[1], matCol[2]);
                }
            }

            const srcIdx = getOrBuildIndices(prim);
            for (let i = 0; i < srcIdx.length; i++) {
                indices.push(srcIdx[i] + vertOffset);
            }
            vertOffset += vCount;
        }
    }

    const posF32 = new Float32Array(positions);
    const normF32 = new Float32Array(normals);
    const colF32 = new Float32Array(colors);
    let idxU32 = new Uint32Array(indices);

    const occluders = collectTriangles(occluderNodes);
    const views = buildViewpoints(viewSpec, occluders);
    const pixels = await triangleVisibility(collectTriangles(nodes), occluders, views, viewSpec.x[0] < posF32[0] ? 1 : -1);
    const seen = [];
    for (let i = 0; i < pixels.length; i++) if (pixels[i] >= (viewSpec.minPixels ?? 2)) seen.push(i);
    const seenCount = seen.length;
    if (seenCount > maxTriangles) {
        seen.sort((a, b) => pixels[b] - pixels[a]); // over the limit: the smallest ones go
        seen.length = maxTriangles;
    }
    const seenIdx = new Uint32Array(seen.length * 3);
    seen.forEach((tri, i) => seenIdx.set(idxU32.subarray(tri * 3, tri * 3 + 3), i * 3));
    idxU32 = seenIdx;

    // Compact referenced vertices
    const remap = new Map();
    const keptVerts = [];
    const compactIdx = new Uint32Array(idxU32.length);
    for (let i = 0; i < idxU32.length; i++) {
        const old = idxU32[i];
        let next = remap.get(old);
        if (next === undefined) {
            next = keptVerts.length;
            remap.set(old, next);
            keptVerts.push(old);
        }
        compactIdx[i] = next;
    }

    const n = keptVerts.length;
    const outPos = new Float32Array(n * 3);
    const outNorm = new Float32Array(n * 3);
    const outCol = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
        const old = keptVerts[i];
        outPos[i * 3] = posF32[old * 3];
        outPos[i * 3 + 1] = posF32[old * 3 + 1];
        outPos[i * 3 + 2] = posF32[old * 3 + 2];
        outNorm[i * 3] = normF32[old * 3];
        outNorm[i * 3 + 1] = normF32[old * 3 + 1];
        outNorm[i * 3 + 2] = normF32[old * 3 + 2];
        outCol[i * 3] = colF32[old * 3];
        outCol[i * 3 + 1] = colF32[old * 3 + 1];
        outCol[i * 3 + 2] = colF32[old * 3 + 2];
    }

    const doc = new Document();
    const buffer = doc.createBuffer();
    const mat = doc.createMaterial(`${areaName}_far_mat`)
        .setBaseColorFactor([1, 1, 1, 1])
        .setMetallicFactor(0)
        .setRoughnessFactor(0.95);

    const prim = doc.createPrimitive()
        .setMaterial(mat)
        .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(outPos).setBuffer(buffer))
        .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(outNorm).setBuffer(buffer))
        .setAttribute("COLOR_0", doc.createAccessor().setType("VEC3").setArray(outCol).setBuffer(buffer))
        .setIndices(doc.createAccessor().setType("SCALAR").setArray(n <= 65535 ? new Uint16Array(compactIdx) : compactIdx).setBuffer(buffer));

    const mesh = doc.createMesh(`${areaName}_far`).addPrimitive(prim);
    const node = doc.createNode(`${areaName}_far`).setMesh(mesh);
    doc.createScene(`${areaName}_far`).addChild(node);
    return { doc, triangles: Math.floor(compactIdx.length / 3), seen: seenCount, views: views.length };
}

function getMeshBounds(mesh) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (const prim of mesh.listPrimitives()) {
        const pos = prim.getAttribute("POSITION");
        if (!pos) continue;
        const arr = pos.getArray();
        for (let i = 0; i < arr.length; i += 3) {
            const x = arr[i], y = arr[i + 1], z = arr[i + 2];
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (z < minZ) minZ = z;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
            if (z > maxZ) maxZ = z;
        }
    }
    if (!Number.isFinite(minX)) return { min: [0, 0, 0], max: [0, 0, 0], size: [1, 1, 1] };
    return {
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
        size: [maxX - minX, maxY - minY, maxZ - minZ],
    };
}

/**
 * Compact a primitive's vertex buffers to only vertices referenced by `newIndices`,
 * preserving every semantic (POSITION, NORMAL, TEXCOORD_*, COLOR_*, TANGENT, etc.).
 */
function rebuildPrimitiveWithIndices(doc, srcPrim, newIndices, posOverrides = null) {
    const buffer = doc.getRoot().listBuffers()[0] || doc.createBuffer();
    const remap = new Map();
    const keptOldVerts = [];
    const compactedIndices = new Uint32Array(newIndices.length);

    for (let i = 0; i < newIndices.length; i++) {
        const oldIdx = newIndices[i];
        let nextIdx = remap.get(oldIdx);
        if (nextIdx === undefined) {
            nextIdx = keptOldVerts.length;
            remap.set(oldIdx, nextIdx);
            keptOldVerts.push(oldIdx);
        }
        compactedIndices[i] = nextIdx;
    }

    const prim = doc.createPrimitive();
    prim.setMode(srcPrim.getMode());
    prim.setMaterial(srcPrim.getMaterial());

    const vertCount = keptOldVerts.length;
    for (const semantic of srcPrim.listSemantics()) {
        const srcAcc = srcPrim.getAttribute(semantic);
        const elemSize = srcAcc.getElementSize();
        const srcArr = srcAcc.getArray();
        const TypedArrayCtor = srcArr.constructor;
        const dstArr = new TypedArrayCtor(vertCount * elemSize);

        for (let i = 0; i < vertCount; i++) {
            const oldIdx = keptOldVerts[i];
            if (semantic === "POSITION" && posOverrides && posOverrides.has(oldIdx)) {
                const p = posOverrides.get(oldIdx);
                dstArr[i * 3] = p[0];
                dstArr[i * 3 + 1] = p[1];
                dstArr[i * 3 + 2] = p[2];
            } else {
                const srcOff = oldIdx * elemSize;
                const dstOff = i * elemSize;
                for (let k = 0; k < elemSize; k++) {
                    dstArr[dstOff + k] = srcArr[srcOff + k];
                }
            }
        }

        const dstAcc = doc.createAccessor()
            .setType(srcAcc.getType())
            .setNormalized(srcAcc.getNormalized())
            .setArray(dstArr)
            .setBuffer(buffer);
        prim.setAttribute(semantic, dstAcc);
    }

    const idxArray = vertCount <= 65535 ? new Uint16Array(compactedIndices) : compactedIndices;
    const idxAcc = doc.createAccessor()
        .setType("SCALAR")
        .setArray(idxArray)
        .setBuffer(buffer);
    prim.setIndices(idxAcc);
    return prim;
}

function getOrBuildIndices(prim) {
    const idxAcc = prim.getIndices();
    if (idxAcc) return new Uint32Array(idxAcc.getArray());
    const pos = prim.getAttribute("POSITION");
    const count = pos ? pos.getCount() : 0;
    const arr = new Uint32Array(count);
    for (let i = 0; i < count; i++) arr[i] = i;
    return arr;
}

function weldIndicesByPosition(indices, posArr, quantize = 10000) {
    const posMap = new Map();
    const welded = new Uint32Array(indices.length);
    for (let i = 0; i < indices.length; i++) {
        const vi = indices[i];
        const key = `${Math.round(posArr[vi * 3] * quantize)},${Math.round(posArr[vi * 3 + 1] * quantize)},${Math.round(posArr[vi * 3 + 2] * quantize)}`;
        let canon = posMap.get(key);
        if (canon === undefined) {
            canon = vi;
            posMap.set(key, canon);
        }
        welded[i] = canon;
    }
    return welded;
}

/**
 * Simplify a solid primitive (bark, rock, mushroom) using MeshoptSimplifier.
 * Tries preserving UV/normal seams first; if split vertices block simplification,
 * welds coincident positions so bark/rock trunks collapse cleanly to the target.
 */
function simplifySolidPrimitive(doc, srcPrim, targetTris, MeshoptSimplifier, allowSloppy = false) {
    const currentTris = primTriCount(srcPrim);
    if (currentTris <= targetTris || currentTris <= 4) {
        return rebuildPrimitiveWithIndices(doc, srcPrim, getOrBuildIndices(srcPrim));
    }

    const indices = getOrBuildIndices(srcPrim);
    const posAcc = srcPrim.getAttribute("POSITION");
    const rawPos = posAcc.getArray();
    const positions = rawPos instanceof Float32Array ? rawPos : new Float32Array(rawPos);
    const targetIndices = Math.max(12, Math.floor(targetTris) * 3);

    const trySimplify = (srcIndices) => {
        let best = srcIndices;
        const errors = [0.01, 0.04, 0.12, 0.35, 1.0];
        for (const err of errors) {
            const [out] = MeshoptSimplifier.simplify(srcIndices, positions, 3, targetIndices, err);
            if (out.length >= 12 && out.length < best.length) {
                best = out;
            }
            if (best.length <= targetIndices * 1.15) break;
        }
        return best;
    };

    let bestIndices = trySimplify(indices);

    // If UV/normal splits prevented reaching the target, weld coincident positions and retry
    if (bestIndices.length > targetIndices * 1.25) {
        const welded = weldIndicesByPosition(indices, positions);
        const weldedOut = trySimplify(welded);
        if (weldedOut.length >= 12 && weldedOut.length < bestIndices.length) {
            bestIndices = weldedOut;
        }
    }

    if ((allowSloppy || bestIndices.length > targetIndices * 1.5) && bestIndices.length > targetIndices * 1.35) {
        const [sloppy] = MeshoptSimplifier.simplifySloppy(bestIndices, positions, 3, null, targetIndices, 1.0);
        if (sloppy.length >= 12 && sloppy.length < bestIndices.length) {
            bestIndices = sloppy;
        }
    }

    return rebuildPrimitiveWithIndices(doc, srcPrim, bestIndices);
}

/**
 * Reduce loose leaf-card primitives (<= 4 tris per connected card, e.g. 2-tri leaf quads)
 * by keeping an evenly distributed share across the crown and gently enlarging each kept card.
 * For sculpted 3D foliage meshes (e.g. 22-tri pine boughs, 32-tri fern fronds, 13-tri flowers),
 * delegates to solid MeshoptSimplifier so branches keep their exact original scale and silhouette.
 */
function simplifyLeafCardsPrimitive(doc, srcPrim, targetTris, MeshoptSimplifier, { minCards = 4, maxScale = 1.6, allowSloppy = false } = {}) {
    const currentTris = primTriCount(srcPrim);
    const indices = getOrBuildIndices(srcPrim);
    if (currentTris <= targetTris || currentTris <= minCards) {
        return rebuildPrimitiveWithIndices(doc, srcPrim, indices);
    }

    const posAcc = srcPrim.getAttribute("POSITION");
    const posArr = posAcc.getArray();
    const triCount = Math.floor(indices.length / 3);

    // Group triangles into connected components (leaf cards) by welded vertex positions
    const parent = new Int32Array(triCount);
    for (let i = 0; i < triCount; i++) parent[i] = i;
    const find = (x) => {
        while (parent[x] !== x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    };
    const unite = (a, b) => {
        const ra = find(a), rb = find(b);
        if (ra !== rb) parent[ra] = rb;
    };

    const vertToTri = new Map();
    const posKey = (vi) => {
        const x = Math.round(posArr[vi * 3] * 1000);
        const y = Math.round(posArr[vi * 3 + 1] * 1000);
        const z = Math.round(posArr[vi * 3 + 2] * 1000);
        return `${x},${y},${z}`;
    };

    for (let t = 0; t < triCount; t++) {
        for (let k = 0; k < 3; k++) {
            const key = posKey(indices[t * 3 + k]);
            const prev = vertToTri.get(key);
            if (prev !== undefined) unite(prev, t);
            else vertToTri.set(key, t);
        }
    }

    const cardMap = new Map();
    for (let t = 0; t < triCount; t++) {
        const root = find(t);
        let card = cardMap.get(root);
        if (!card) {
            card = { tris: [], verts: new Set() };
            cardMap.set(root, card);
        }
        card.tris.push(t);
        card.verts.add(indices[t * 3]);
        card.verts.add(indices[t * 3 + 1]);
        card.verts.add(indices[t * 3 + 2]);
    }

    const cards = Array.from(cardMap.values());
    const triSizes = cards.map((c) => c.tris.length).sort((a, b) => a - b);
    const medianCardTris = triSizes[Math.floor(triSizes.length / 2)] ?? 2;

    // Multi-triangle 3D boughs/fronds/flowers should be decimated in place, never dropped and scaled up
    if (medianCardTris > 4) {
        return simplifySolidPrimitive(doc, srcPrim, targetTris, MeshoptSimplifier, allowSloppy);
    }

    // Compute each card's centroid and sort spatially (height bands + azimuth) for even crown coverage
    let minY = Infinity, maxY = -Infinity;
    for (const card of cards) {
        let cx = 0, cy = 0, cz = 0;
        for (const vi of card.verts) {
            cx += posArr[vi * 3];
            cy += posArr[vi * 3 + 1];
            cz += posArr[vi * 3 + 2];
        }
        const n = card.verts.size || 1;
        card.cx = cx / n;
        card.cy = cy / n;
        card.cz = cz / n;
        if (card.cy < minY) minY = card.cy;
        if (card.cy > maxY) maxY = card.cy;
    }

    const heightSpan = Math.max(maxY - minY, 0.001);
    cards.sort((a, b) => {
        const bandA = Math.floor(((a.cy - minY) / heightSpan) * 6);
        const bandB = Math.floor(((b.cy - minY) / heightSpan) * 6);
        if (bandA !== bandB) return bandA - bandB;
        return Math.atan2(a.cz, a.cx) - Math.atan2(b.cz, b.cx);
    });

    const avgTrisPerCard = currentTris / Math.max(cards.length, 1);
    const keepCount = Math.max(
        Math.min(minCards, cards.length),
        Math.min(cards.length, Math.round(targetTris / Math.max(avgTrisPerCard, 1)))
    );
    const actualShare = keepCount / Math.max(cards.length, 1);
    const scale = Math.min(maxScale, 1 / Math.sqrt(Math.max(actualShare, 0.05)));

    const keptIndices = [];
    const posOverrides = new Map();
    for (let i = 0; i < keepCount; i++) {
        const card = cards[Math.floor((i * cards.length) / keepCount)];
        for (const t of card.tris) {
            keptIndices.push(indices[t * 3], indices[t * 3 + 1], indices[t * 3 + 2]);
        }
        if (scale > 1.01) {
            for (const vi of card.verts) {
                const vx = posArr[vi * 3];
                const vy = posArr[vi * 3 + 1];
                const vz = posArr[vi * 3 + 2];
                posOverrides.set(vi, [
                    card.cx + (vx - card.cx) * scale,
                    card.cy + (vy - card.cy) * scale,
                    card.cz + (vz - card.cz) * scale,
                ]);
            }
        }
    }

    return rebuildPrimitiveWithIndices(doc, srcPrim, new Uint32Array(keptIndices), posOverrides);
}

/**
 * Build a simplified mesh for a given LOD target, distributing the triangle budget
 * across solid and leaf primitives. At LOD0, preserves foliage detail and cuts heavy bark first.
 */
function buildLodMesh(doc, srcMesh, lodName, targetTris, MeshoptSimplifier, lodLevel = 0) {
    const outMesh = doc.createMesh(lodName);
    const prims = srcMesh.listPrimitives();
    const totalTris = meshTriCount(srcMesh);
    const isLod2 = lodLevel === 2;

    if (targetTris == null || totalTris <= targetTris) {
        for (const srcPrim of prims) {
            outMesh.addPrimitive(rebuildPrimitiveWithIndices(doc, srcPrim, getOrBuildIndices(srcPrim)));
        }
        return outMesh;
    }

    const minFloor = isLod2 ? 12 : 24;
    const isLeafFlags = prims.map(isLeafPrimitive);
    const hasBothSolidAndLeaf = isLeafFlags.some(Boolean) && isLeafFlags.some((f) => !f);

    let budgets;
    if (lodLevel === 0 && hasBothSolidAndLeaf) {
        // At LOD0, protect leaves (up to 65% of the target) so bark absorbs most of the decimation
        const leafTotal = prims.reduce((s, p, i) => s + (isLeafFlags[i] ? primTriCount(p) : 0), 0);
        const solidTotal = Math.max(totalTris - leafTotal, 1);
        const leafBudgetTotal = Math.min(leafTotal, Math.round(targetTris * 0.65));
        const solidBudgetTotal = Math.max(minFloor, targetTris - leafBudgetTotal);
        budgets = prims.map((p, i) => {
            const pt = primTriCount(p);
            if (isLeafFlags[i]) {
                return Math.max(Math.min(pt, minFloor), Math.round(leafBudgetTotal * (pt / Math.max(leafTotal, 1))));
            }
            return Math.max(Math.min(pt, minFloor), Math.round(solidBudgetTotal * (pt / solidTotal)));
        });
    } else {
        budgets = prims.map((p) => {
            const pt = primTriCount(p);
            const share = pt / Math.max(totalTris, 1);
            return Math.max(Math.min(pt, minFloor), Math.round(targetTris * share));
        });
    }

    const leafMaxScale = lodLevel === 0 ? 1.25 : lodLevel === 1 ? 1.6 : 2.4;

    for (let i = 0; i < prims.length; i++) {
        const srcPrim = prims[i];
        const budget = budgets[i];
        const nextPrim = isLeafFlags[i]
            ? simplifyLeafCardsPrimitive(doc, srcPrim, budget, MeshoptSimplifier, {
                minCards: isLod2 ? 4 : 8,
                maxScale: leafMaxScale,
                allowSloppy: isLod2,
            })
            : simplifySolidPrimitive(doc, srcPrim, budget, MeshoptSimplifier, isLod2);
        outMesh.addPrimitive(nextPrim);
    }

    return outMesh;
}

function cloneMaterialWithTextures(dstDoc, srcMat, matCache, texCache, KHRMaterialsEmissiveStrength) {
    if (!srcMat) return null;
    if (matCache.has(srcMat)) return matCache.get(srcMat);

    const copyTex = (srcTex) => {
        if (!srcTex) return null;
        if (texCache.has(srcTex)) return texCache.get(srcTex);
        const dstTex = dstDoc.createTexture(srcTex.getName())
            .setMimeType(srcTex.getMimeType())
            .setImage(srcTex.getImage());
        texCache.set(srcTex, dstTex);
        return dstTex;
    };

    const dstMat = dstDoc.createMaterial(srcMat.getName())
        .setBaseColorFactor(srcMat.getBaseColorFactor())
        .setAlphaMode(srcMat.getAlphaMode())
        .setAlphaCutoff(srcMat.getAlphaCutoff())
        .setDoubleSided(srcMat.getDoubleSided())
        .setMetallicFactor(srcMat.getMetallicFactor())
        .setRoughnessFactor(srcMat.getRoughnessFactor())
        .setEmissiveFactor(srcMat.getEmissiveFactor())
        .setNormalScale(srcMat.getNormalScale())
        .setOcclusionStrength(srcMat.getOcclusionStrength());

    const baseTex = copyTex(srcMat.getBaseColorTexture());
    if (baseTex) dstMat.setBaseColorTexture(baseTex);
    const normTex = copyTex(srcMat.getNormalTexture());
    if (normTex) dstMat.setNormalTexture(normTex);
    const mrTex = copyTex(srcMat.getMetallicRoughnessTexture());
    if (mrTex) dstMat.setMetallicRoughnessTexture(mrTex);
    const occTex = copyTex(srcMat.getOcclusionTexture());
    if (occTex) dstMat.setOcclusionTexture(occTex);
    const emTex = copyTex(srcMat.getEmissiveTexture());
    if (emTex) dstMat.setEmissiveTexture(emTex);

    // Preserve extensions such as KHR_materials_emissive_strength
    if (KHRMaterialsEmissiveStrength) {
        const emExt = srcMat.getExtension("KHR_materials_emissive_strength");
        if (emExt) {
            const dstExt = dstDoc.createExtension(KHRMaterialsEmissiveStrength);
            const prop = dstExt.createEmissiveStrength().setEmissiveStrength(emExt.getEmissiveStrength());
            dstMat.setExtension("KHR_materials_emissive_strength", prop);
        }
    }

    matCache.set(srcMat, dstMat);
    return dstMat;
}

function copyMeshToDoc(dstDoc, srcMesh, name, matCache, texCache, KHRMaterialsEmissiveStrength) {
    const buffer = dstDoc.getRoot().listBuffers()[0] || dstDoc.createBuffer();
    const dstMesh = dstDoc.createMesh(name);
    for (const srcPrim of srcMesh.listPrimitives()) {
        const dstPrim = dstDoc.createPrimitive();
        dstPrim.setMode(srcPrim.getMode());
        dstPrim.setMaterial(cloneMaterialWithTextures(dstDoc, srcPrim.getMaterial(), matCache, texCache, KHRMaterialsEmissiveStrength));
        for (const semantic of srcPrim.listSemantics()) {
            const srcAcc = srcPrim.getAttribute(semantic);
            const dstAcc = dstDoc.createAccessor()
                .setType(srcAcc.getType())
                .setNormalized(srcAcc.getNormalized())
                .setArray(srcAcc.getArray().slice())
                .setBuffer(buffer);
            dstPrim.setAttribute(semantic, dstAcc);
        }
        const srcIdx = srcPrim.getIndices();
        if (srcIdx) {
            const dstIdx = dstDoc.createAccessor()
                .setType(srcIdx.getType())
                .setArray(srcIdx.getArray().slice())
                .setBuffer(buffer);
            dstPrim.setIndices(dstIdx);
        }
        dstMesh.addPrimitive(dstPrim);
    }
    return dstMesh;
}

async function run() {
    const { Document, NodeIO } = await import("@gltf-transform/core");
    const { ALL_EXTENSIONS, KHRMaterialsEmissiveStrength } = await import("@gltf-transform/extensions");
    const { prune } = await import("@gltf-transform/functions");
    const { MeshoptSimplifier } = await import("meshoptimizer");
    await MeshoptSimplifier.ready;

    const surfaceInPath = path.join(mapDir, config.surface.visual);
    if (!fs.existsSync(surfaceInPath)) {
        console.error(`optimize-map: surface visual not found: ${surfaceInPath}`);
        process.exit(1);
    }

    fs.mkdirSync(outDir, { recursive: true });

    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    const surfaceDoc = await io.read(surfaceInPath);
    const root = surfaceDoc.getRoot();
    const beforeSize = fs.statSync(surfaceInPath).size;

    // Group nodes by shared Mesh
    const meshNodes = new Map();
    let beforeTotalTris = 0;
    for (const node of root.listNodes()) {
        const mesh = node.getMesh();
        if (!mesh) continue;
        beforeTotalTris += meshTriCount(mesh);
        if (!meshNodes.has(mesh)) meshNodes.set(mesh, []);
        meshNodes.get(mesh).push(node);
    }

    const minCopies = config.surface.minCopies ?? 3;
    const instancesDoc = new Document();
    const instancesScene = instancesDoc.createScene("Instances");
    instancesDoc.createBuffer();
    const instMatCache = new Map();
    const instTexCache = new Map();

    const previewDoc = new Document();
    const previewScene = previewDoc.createScene("Preview");
    previewDoc.createBuffer();
    const prevMatCache = new Map();
    const prevTexCache = new Map();

    const copiesOut = [];
    const modelReport = [];
    const warnings = [];
    const usedNames = new Set();

    let previewZ = 0;
    let skippedNegativeScale = 0;

    for (const [mesh, nodes] of meshNodes.entries()) {
        if (nodes.length < minCopies) continue;

        let modelName = (mesh.getName() || nodes[0].getName() || "Prop").replace(/[^a-zA-Z0-9_-]/g, "_");
        while (usedNames.has(modelName)) modelName += "_dup";
        usedNames.add(modelName);

        const kind = classifyModel(modelName);
        const targets = LOD_TARGETS[kind] || LOD_TARGETS.prop;
        const origTris = meshTriCount(mesh);

        // Extract valid (non-mirrored) copies
        const validNodes = [];
        for (const node of nodes) {
            const worldMat = Array.from(node.getWorldMatrix());
            if (matrixDeterminant3x3(worldMat) < 0) {
                skippedNegativeScale += 1;
                warnings.push(`Negative scale copy kept in surface_visual.glb: ${node.getName() || modelName}`);
                continue;
            }
            validNodes.push({ node, worldMat });
        }

        if (validNodes.length < minCopies) continue;

        for (const { node, worldMat } of validNodes) {
            copiesOut.push({ model: modelName, matrix: worldMat });
            node.setMesh(null);
            if (node.listChildren().length === 0) {
                node.dispose();
            }
        }

        // Copy base mesh into instancesDoc, then build LOD0, LOD1, LOD2
        const baseMesh = copyMeshToDoc(instancesDoc, mesh, `${modelName}__BASE`, instMatCache, instTexCache);
        const lod0Mesh = buildLodMesh(instancesDoc, baseMesh, `${modelName}__LOD0`, targets.lod0, MeshoptSimplifier, 0);
        const lod1Mesh = buildLodMesh(instancesDoc, baseMesh, `${modelName}__LOD1`, targets.lod1, MeshoptSimplifier, 1);
        const lod2Mesh = targets.lod2 != null
            ? buildLodMesh(instancesDoc, baseMesh, `${modelName}__LOD2`, targets.lod2, MeshoptSimplifier, 2)
            : null;
        baseMesh.dispose();

        instancesScene.addChild(instancesDoc.createNode(`${modelName}__LOD0`).setMesh(lod0Mesh));
        instancesScene.addChild(instancesDoc.createNode(`${modelName}__LOD1`).setMesh(lod1Mesh));
        if (lod2Mesh) {
            instancesScene.addChild(instancesDoc.createNode(`${modelName}__LOD2`).setMesh(lod2Mesh));
        }

        // Add row to preview.glb: [LOD0, LOD1, LOD2] side by side along X
        const bounds = getMeshBounds(lod0Mesh);
        const colStep = Math.max(bounds.size[0], bounds.size[2], 2.5) + 2.5;
        const rowDepth = Math.max(bounds.size[2], 2.5) + 3.5;

        const prevLod0 = copyMeshToDoc(previewDoc, lod0Mesh, `${modelName}__LOD0`, prevMatCache, prevTexCache);
        const prevLod1 = copyMeshToDoc(previewDoc, lod1Mesh, `${modelName}__LOD1`, prevMatCache, prevTexCache);
        previewScene.addChild(previewDoc.createNode(`${modelName}__LOD0`).setMesh(prevLod0).setTranslation([0, -bounds.min[1], previewZ]));
        previewScene.addChild(previewDoc.createNode(`${modelName}__LOD1`).setMesh(prevLod1).setTranslation([colStep, -bounds.min[1], previewZ]));
        if (lod2Mesh) {
            const prevLod2 = copyMeshToDoc(previewDoc, lod2Mesh, `${modelName}__LOD2`, prevMatCache, prevTexCache);
            previewScene.addChild(previewDoc.createNode(`${modelName}__LOD2`).setMesh(prevLod2).setTranslation([colStep * 2, -bounds.min[1], previewZ]));
        }
        previewZ += rowDepth;

        const lod0Tris = meshTriCount(lod0Mesh);
        const lod1Tris = meshTriCount(lod1Mesh);
        const lod2Tris = lod2Mesh ? meshTriCount(lod2Mesh) : null;

        modelReport.push({
            Model: modelName,
            Kind: kind,
            Copies: validNodes.length,
            "Before Tris": origTris,
            LOD0: lod0Tris,
            LOD1: lod1Tris,
            LOD2: lod2Tris ?? "hidden",
            "Total Before": origTris * validNodes.length,
            "Total LOD0": lod0Tris * validNodes.length,
        });

        // Builder limit checks on LOD0
        if (kind === "tree" && lod0Tris > config.limits.treeTriangles * 1.15) {
            warnings.push(`Tree "${modelName}" LOD0 has ${lod0Tris} tris (limit: ${config.limits.treeTriangles})`);
        } else if (kind !== "tree" && lod0Tris > config.limits.propTriangles * 1.15) {
            warnings.push(`Prop "${modelName}" LOD0 has ${lod0Tris} tris (limit: ${config.limits.propTriangles})`);
        }
    }

    // Prune unused meshes/accessors/materials from the remaining surface visual
    await surfaceDoc.transform(prune());

    let remainingSurfaceTris = 0;
    for (const node of root.listNodes()) {
        const mesh = node.getMesh();
        if (mesh) remainingSurfaceTris += meshTriCount(mesh);
    }

    // Check texture size and material count limits on surface
    const limits = config.limits;
    for (const tex of root.listTextures()) {
        const size = tex.getSize?.();
        if (size && (size[0] > limits.maxTextureSize || size[1] > limits.maxTextureSize)) {
            warnings.push(`Texture "${tex.getName() || "unnamed"}" is ${size[0]}x${size[1]} (limit: ${limits.maxTextureSize}x${limits.maxTextureSize})`);
        }
    }
    if (remainingSurfaceTris > limits.areaTriangles * 2) {
        warnings.push(`Remaining surface_visual.glb has ${remainingSurfaceTris.toLocaleString()} tris (map builder limit is ${limits.areaTriangles.toLocaleString()} per area)`);
    }

    // Write outputs to <mapDir>/opt/
    const surfaceOutPath = path.join(outDir, config.surface.visual);
    const instancesGlbPath = path.join(outDir, "instances.glb");
    const instancesJsonPath = path.join(outDir, "instances.json");
    const previewGlbPath = path.join(outDir, "preview.glb");

    await io.write(surfaceOutPath, surfaceDoc);
    await io.write(instancesGlbPath, instancesDoc);
    fs.writeFileSync(instancesJsonPath, JSON.stringify(copiesOut));
    await io.write(previewGlbPath, previewDoc);

    // Phase 4 (4.2 & 4.3): Split remaining surface meshes into base + areas, plus textureless far models
    const areaReport = [];
    if (config.areas) {
        const { baseSpanMeters = 100, splitX = 114, westId = "forest", eastId = "town", farMaxTriangles = 8000, farViews } = config.areas;
        const groups = { base: [], [westId]: [], [eastId]: [] };
        for (const node of root.listNodes()) {
            if (!node.getMesh()) continue;
            const { center, size } = getNodeWorldBounds(node);
            const maxSpan = Math.max(size[0], size[1], size[2]);
            if (maxSpan > baseSpanMeters) groups.base.push(node);
            else if (center[0] < splitX) groups[westId].push(node);
            else groups[eastId].push(node);
        }

        for (const [id, nodes] of Object.entries(groups)) {
            const areaDoc = buildAreaDocument(Document, nodes, id, KHRMaterialsEmissiveStrength);
            const areaPath = path.join(outDir, `${id}.glb`);
            await io.write(areaPath, areaDoc);
            const tris = nodes.reduce((s, n) => s + meshTriCount(n.getMesh()), 0);
            let farInfo = "-";
            if (id !== "base") {
                const { doc: farDoc, triangles: farTris, seen, views } = await buildFarProxyDocument(
                    Document, nodes, id, farMaxTriangles, { occluderNodes: groups.base, views: farViews[id] }
                );
                const farPath = path.join(outDir, `${id}_far.glb`);
                await io.write(farPath, farDoc);
                farInfo = `${farTris.toLocaleString()} tris (${(fs.statSync(farPath).size / 1024).toFixed(1)} KB), ${seen.toLocaleString()} seen from ${views} viewpoints`;
            }
            areaReport.push({
                Area: id,
                Meshes: nodes.length,
                "Full Tris": tris.toLocaleString(),
                "Full Size": formatMB(fs.statSync(areaPath).size),
                "Far Model": farInfo,
            });
        }
    }

    const afterSurfaceSize = fs.statSync(surfaceOutPath).size;
    const instancesGlbSize = fs.statSync(instancesGlbPath).size;
    const instancesJsonSize = fs.statSync(instancesJsonPath).size;
    const previewGlbSize = fs.statSync(previewGlbPath).size;

    const totalInstLod0Tris = modelReport.reduce((sum, r) => sum + r["Total LOD0"], 0);
    const afterTotalTris = remainingSurfaceTris + totalInstLod0Tris;

    console.log(`\n=== optimize-map: ${path.relative(ROOT, mapDir)} -> ${path.relative(ROOT, outDir)} ===\n`);
    modelReport.sort((a, b) => b["Total Before"] - a["Total Before"]);
    console.table(modelReport);

    console.table([
        {
            Metric: "Total Surface Triangles (LOD0)",
            Before: beforeTotalTris.toLocaleString(),
            After: afterTotalTris.toLocaleString(),
            Delta: `${(((afterTotalTris - beforeTotalTris) / Math.max(beforeTotalTris, 1)) * 100).toFixed(1)}%`,
        },
        {
            Metric: "Remaining Static Surface Tris",
            Before: beforeTotalTris.toLocaleString(),
            After: remainingSurfaceTris.toLocaleString(),
            Delta: `${copiesOut.length} copies extracted (${skippedNegativeScale} mirrored kept)`,
        },
        {
            Metric: "surface_visual.glb size",
            Before: formatMB(beforeSize),
            After: formatMB(afterSurfaceSize),
            Delta: `+ ${formatMB(instancesGlbSize)} instances.glb + ${(instancesJsonSize / 1024).toFixed(1)} KB instances.json`,
        },
        {
            Metric: "preview.glb size",
            Before: "-",
            After: formatMB(previewGlbSize),
            Delta: `${modelReport.length} models (LOD0 / LOD1 / LOD2)`,
        },
    ]);

    if (areaReport.length > 0) {
        console.log("\nArea Split & Far Models:");
        console.table(areaReport);
    }

    if (warnings.length > 0) {
        console.warn(`\nWarnings (${warnings.length}):`);
        for (const w of warnings) console.warn(`  - ${w}`);
    } else {
        console.log("\nNo builder-limit warnings.");
    }
}

run().catch((err) => {
    console.error("optimize-map failed:", err);
    process.exit(1);
});
