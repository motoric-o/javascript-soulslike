/** AIGEN
 * prompt: render repeated surface props with THREE.BatchedMesh and 3-level distance LOD (LOD0/LOD1/LOD2/Hidden) with 10% hysteresis, 4 Hz updates, and instant switching on camera jumps
 */
import * as THREE from "three";
import { getDetailScale } from "../scripts/core/GraphicsQuality.js";
import { makeFoliageCutout } from "./WorldScene.js";

const SHADOW_CAST_MIN_HEIGHT = 2.5;
// AIMOD: raised LOD distances so tree/bush transitions happen deep in the distance/fog
const LOD1_DIST = 100;
const LOD2_DIST = 220;
const HIDE_BUSH_DIST = 120;
const HIDE_SOLID_DIST = 600;
const HYSTERESIS = 0.9; // switch back to higher detail only when 10% closer
const UPDATE_INTERVAL_MS = 250; // 4 times per second
const CAMERA_JUMP_DIST_SQ = 20 * 20;

const LEVEL_LOD0 = 0;
const LEVEL_LOD1 = 1;
const LEVEL_LOD2 = 2;
const LEVEL_HIDDEN = 3;

function getAttrSignature(geometry) {
    const attrs = Object.keys(geometry.attributes)
        .sort()
        .map((name) => {
            const a = geometry.attributes[name];
            return `${name}:${a.itemSize}:${a.normalized ? 1 : 0}`;
        })
        .join(",");
    return `${attrs}|${geometry.index ? 1 : 0}`;
}

function collectNodeMeshes(node) {
    const meshes = [];
    node.traverse((child) => {
        if (!child.isMesh || !child.geometry || !child.material) return;
        if (Array.isArray(child.material)) return;
        makeFoliageCutout(child.material);
        meshes.push(child);
    });
    return meshes;
}

function parseLibrary(libraryRoot) {
    const rawModels = new Map();
    libraryRoot.traverse((child) => {
        if (!child.name) return;
        const match = /^(.*)__LOD([012])$/.exec(child.name);
        if (!match) return;
        const [, modelName, lodStr] = match;
        const lodIdx = Number(lodStr);
        let entry = rawModels.get(modelName);
        if (!entry) {
            entry = { lodNodes: [null, null, null] };
            rawModels.set(modelName, entry);
        }
        entry.lodNodes[lodIdx] = child;
    });

    const models = new Map();
    for (const [modelName, { lodNodes }] of rawModels.entries()) {
        if (!lodNodes[0]) continue;
        const partsByLayout = new Map();
        const lod0Box = new THREE.Box3();

        for (let lod = 0; lod < 3; lod++) {
            const node = lodNodes[lod];
            if (!node) continue;
            const meshes = collectNodeMeshes(node);
            for (const mesh of meshes) {
                const geom = mesh.geometry;
                if (!geom.boundingBox) geom.computeBoundingBox();
                if (lod === 0 && geom.boundingBox) {
                    lod0Box.union(geom.boundingBox);
                }
                const layoutKey = `${mesh.material.uuid}|${getAttrSignature(geom)}`;
                let part = partsByLayout.get(layoutKey);
                if (!part) {
                    part = { layoutKey, material: mesh.material, geoms: [null, null, null] };
                    partsByLayout.set(layoutKey, part);
                }
                part.geoms[lod] = geom;
            }
        }

        const parts = Array.from(partsByLayout.values()).filter((p) => p.geoms[0]);
        if (parts.length === 0) continue;
        models.set(modelName, {
            name: modelName,
            hasLod2: Boolean(lodNodes[2]),
            lod0Box,
            parts,
        });
    }
    return models;
}

function chooseLevel(dist, currentLevel, hasLod2, scale, useHysteresis) {
    const d1 = LOD1_DIST * scale;
    const d2 = LOD2_DIST * scale;
    const dHide = (hasLod2 ? HIDE_SOLID_DIST : HIDE_BUSH_DIST) * scale;

    if (!useHysteresis) {
        if (dist >= dHide) return LEVEL_HIDDEN;
        if (hasLod2 && dist >= d2) return LEVEL_LOD2;
        if (dist >= d1) return LEVEL_LOD1;
        return LEVEL_LOD0;
    }

    let level = currentLevel;
    // Step down in detail (moving away)
    if (dist >= dHide) return LEVEL_HIDDEN;
    if (hasLod2 && dist >= d2 && level < LEVEL_LOD2) level = LEVEL_LOD2;
    else if (dist >= d1 && level < LEVEL_LOD1) level = LEVEL_LOD1;

    // Step up in detail (moving closer, with 10% hysteresis)
    if (level === LEVEL_HIDDEN && dist < dHide * HYSTERESIS) {
        level = hasLod2 ? LEVEL_LOD2 : LEVEL_LOD1;
    }
    if (hasLod2 && level === LEVEL_LOD2 && dist < d2 * HYSTERESIS) {
        level = LEVEL_LOD1;
    }
    if (level === LEVEL_LOD1 && dist < d1 * HYSTERESIS) {
        level = LEVEL_LOD0;
    }

    return level;
}

export function createPropBatches(libraryRoot, copies, parent) {
    const models = parseLibrary(libraryRoot);
    const group = new THREE.Group();
    group.name = "surface_prop_batches";
    group.matrixAutoUpdate = false;
    group.updateMatrix();

    const buckets = new Map();
    const preparedCopies = [];
    const box = new THREE.Box3();
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();

    // Pass 1: classify copies and gather unique geometries per batch bucket
    for (const copy of copies) {
        const modelDef = models.get(copy.model);
        if (!modelDef || !Array.isArray(copy.matrix)) continue;

        const worldMatrix = new THREE.Matrix4().fromArray(copy.matrix);
        box.copy(modelDef.lod0Box).applyMatrix4(worldMatrix);
        box.getSize(size);
        box.getCenter(center);
        const castShadow = size.y >= SHADOW_CAST_MIN_HEIGHT;

        for (const part of modelDef.parts) {
            const bucketKey = `${part.layoutKey}|${castShadow ? 1 : 0}`;
            let bucket = buckets.get(bucketKey);
            if (!bucket) {
                bucket = {
                    material: part.material,
                    castShadow,
                    uniqueGeoms: new Set(),
                    instanceCount: 0,
                    batched: null,
                    geoIds: new Map(),
                };
                buckets.set(bucketKey, bucket);
            }
            for (const g of part.geoms) {
                if (g) bucket.uniqueGeoms.add(g);
            }
            bucket.instanceCount += 1;
        }

        preparedCopies.push({
            modelDef,
            worldMatrix,
            castShadow,
            x: center.x,
            y: center.y,
            z: center.z,
        });
    }

    // Pass 2: allocate one BatchedMesh per bucket and register all LOD geometries
    const batches = [];
    for (const bucket of buckets.values()) {
        let maxVerts = 0;
        let maxIndices = 0;
        for (const g of bucket.uniqueGeoms) {
            maxVerts += g.attributes.position.count;
            maxIndices += g.index ? g.index.count : g.attributes.position.count;
        }
        const batched = new THREE.BatchedMesh(bucket.instanceCount, maxVerts, maxIndices, bucket.material);
        batched.castShadow = bucket.castShadow;
        batched.receiveShadow = bucket.material.alphaTest === 0;
        batched.perObjectFrustumCulled = true;
        batched.sortObjects = true;
        batched.matrixAutoUpdate = false;
        batched.updateMatrix();

        for (const g of bucket.uniqueGeoms) {
            bucket.geoIds.set(g, batched.addGeometry(g));
        }
        bucket.batched = batched;
        batches.push(batched);
        group.add(batched);
    }

    // Pass 3: add instances to their batches and link multi-part copies together
    const instances = [];
    for (const entry of preparedCopies) {
        const slots = [];
        for (const part of entry.modelDef.parts) {
            const bucketKey = `${part.layoutKey}|${entry.castShadow ? 1 : 0}`;
            const bucket = buckets.get(bucketKey);
            const lod0Id = bucket.geoIds.get(part.geoms[0]);
            const lod1Id = part.geoms[1] ? bucket.geoIds.get(part.geoms[1]) : lod0Id;
            const lod2Id = part.geoms[2] ? bucket.geoIds.get(part.geoms[2]) : null;
            const instanceId = bucket.batched.addInstance(lod0Id);
            bucket.batched.setMatrixAt(instanceId, entry.worldMatrix);
            slots.push({ batch: bucket.batched, instanceId, lodGeoIds: [lod0Id, lod1Id, lod2Id] });
        }
        instances.push({
            x: entry.x,
            y: entry.y,
            z: entry.z,
            hasLod2: entry.modelDef.hasLod2,
            level: LEVEL_LOD0,
            slots,
        });
    }

    for (const batched of batches) {
        batched.computeBoundingBox();
        batched.computeBoundingSphere();
    }

    if (parent) parent.add(group);
    console.log(`[PropBatches] ${instances.length} instances across ${batches.length} BatchedMesh batches`);

    let initialized = false;
    let lastUpdateMs = -Infinity;
    let lastDetailScale = getDetailScale();
    const lastCamPos = new THREE.Vector3();

    function update(cameraPos) {
        if (!cameraPos || batches.length === 0) return;
        const now = performance.now();
        const detailScale = getDetailScale();
        const jumped = !initialized || cameraPos.distanceToSquared(lastCamPos) > CAMERA_JUMP_DIST_SQ;
        const scaleChanged = detailScale !== lastDetailScale;

        if (!jumped && !scaleChanged && (now - lastUpdateMs) < UPDATE_INTERVAL_MS) {
            return;
        }

        const useHysteresis = initialized && !jumped && !scaleChanged;
        initialized = true;
        lastUpdateMs = now;
        lastDetailScale = detailScale;
        lastCamPos.copy(cameraPos);

        const cx = cameraPos.x;
        const cy = cameraPos.y;
        const cz = cameraPos.z;

        for (let i = 0; i < instances.length; i++) {
            const inst = instances[i];
            const dx = inst.x - cx;
            const dy = inst.y - cy;
            const dz = inst.z - cz;
            const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
            const nextLevel = chooseLevel(dist, inst.level, inst.hasLod2, detailScale, useHysteresis);
            if (nextLevel === inst.level) continue;

            const wasHidden = inst.level === LEVEL_HIDDEN;
            const nowHidden = nextLevel === LEVEL_HIDDEN;
            for (let s = 0; s < inst.slots.length; s++) {
                const slot = inst.slots[s];
                if (nowHidden) {
                    slot.batch.setVisibleAt(slot.instanceId, false);
                } else {
                    if (wasHidden) slot.batch.setVisibleAt(slot.instanceId, true);
                    const geoId = slot.lodGeoIds[nextLevel] ?? slot.lodGeoIds[0];
                    slot.batch.setGeometryIdAt(slot.instanceId, geoId);
                }
            }
            inst.level = nextLevel;
        }
    }

    function dispose() {
        for (const batched of batches) {
            batched.dispose();
        }
        batches.length = 0;
        instances.length = 0;
        group.removeFromParent();
    }

    return { update, dispose };
}
