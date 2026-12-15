/** AIGEN
 * WorldScene loading the imported Blender map bundles (surface + lower visual & trimesh colliders)
 * and markers.json metadata (recommended FogExp2, camera far plane, rest zones, spawn points).
 * Optimizes static draw calls via spatial-chunk geometry merging by material, selective shadow
 * casting, frozen static matrices, and height-based surface/lower visibility culling.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import GameScene from "../../Engine/GameObjects/Scene/GameScene.js";
import Environment from "../../Engine/GameObjects/Scene/Environment.js";
import GameCamera from "../../Engine/GameObjects/3D/GameCamera.js";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { Vector3 } from "../../Engine/Util/Math.js";
import { game } from "../scripts/Game.js";

export const MAP_ASSETS = Object.freeze({
    markersUrl: "/models/map/markers.json",
    surfaceVisual: "/models/map/surface_visual.glb",
    surfaceCollider: "/models/map/surface_collider.glb",
    lowerVisual: "/models/map/lower_visual.glb",
    lowerCollider: "/models/map/lower_collider.glb",
});

const CHUNK_SIZE = 50;
const SHADOW_CAST_MIN_HEIGHT = 2.5;

export async function loadMapMarkers() {
    const res = await fetch(MAP_ASSETS.markersUrl);
    if (!res.ok) {
        throw new Error(`Failed to load ${MAP_ASSETS.markersUrl}: HTTP ${res.status}`);
    }
    return res.json();
}

export function findMapMarker(markersData, name) {
    if (!markersData?.markers) return null;
    for (const areaList of Object.values(markersData.markers)) {
        if (!Array.isArray(areaList)) continue;
        const found = areaList.find((m) => m.name === name);
        if (found) return found;
    }
    return null;
}

/**
 * Bake world transform into a non-indexed clone without stripping vertex colors, secondary UVs,
 * or tangents — preserving every material's exact shading and textures.
 */
function prepareWorldGeometry(rawGeom, matrixWorld) {
    const g = rawGeom.index ? rawGeom.toNonIndexed() : rawGeom.clone();
    g.applyMatrix4(matrixWorld);
    if (!g.attributes.normal) {
        g.computeVertexNormals();
    }
    return g;
}

const FOLIAGE_ALPHA_TEST = 0.5; // AIGEN: alpha cutoff for foliage cutouts

/** AIGEN
 * prompt: fix see-through leaves and forest FPS drops by turning BLEND foliage materials into depth-writing cutouts so they can be merged
 * The map exports bark, leaves and flowers as BLEND. Treat them as cutouts instead, so they
 * write depth, draw once and can be merged. Safe to run again on cached materials.
 */
function makeFoliageCutout(material) {
    if (!material.transparent || !material.map || material.opacity < 1) return;
    material.transparent = false;
    material.depthWrite = true; // GLTFLoader turns this off for BLEND
    material.alphaTest = FOLIAGE_ALPHA_TEST;
    material.needsUpdate = true;
}

function buildOptimizedVisualGroup(visualRoot, label) {
    visualRoot.updateMatrixWorld(true);

    const optimizedGroup = new THREE.Group();
    optimizedGroup.name = `${label}_optimized`;
    optimizedGroup.matrixAutoUpdate = false;

    // Bucket key: `${chunkX},${chunkZ}|${matId}|${hasUv ? 1 : 0}|${castShadow ? 1 : 0}`
    const buckets = new Map();
    const fallbacks = [];
    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    let originalDrawCalls = 0;

    visualRoot.traverse((child) => {
        if (!child.isMesh || !child.geometry || !child.material) return;
        if (!Array.isArray(child.material)) makeFoliageCutout(child.material); // AIMOD: foliage becomes a mergeable cutout
        if (Array.isArray(child.material) || child.material.transparent || child.isSkinnedMesh || child.isInstancedMesh) {
            child.receiveShadow = true;
            fallbacks.push(child);
            originalDrawCalls += 1;
            return;
        }

        originalDrawCalls += 1;
        if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
        box.copy(child.geometry.boundingBox).applyMatrix4(child.matrixWorld);
        box.getCenter(center);
        box.getSize(size);

        const cx = Math.floor(center.x / CHUNK_SIZE);
        const cz = Math.floor(center.z / CHUNK_SIZE);
        const castShadow = size.y >= SHADOW_CAST_MIN_HEIGHT;
        const baked = prepareWorldGeometry(child.geometry, child.matrixWorld);
        const attrSig = Object.keys(baked.attributes)
            .sort()
            .map((name) => `${name}:${baked.attributes[name].itemSize}`)
            .join(",");
        const key = `${cx},${cz}|${child.material.uuid}|${attrSig}|${castShadow ? 1 : 0}`;

        let bucket = buckets.get(key);
        if (!bucket) {
            bucket = { material: child.material, castShadow, geoms: [] };
            buckets.set(key, bucket);
        }
        bucket.geoms.push(baked);
    });

    let mergedDrawCalls = 0;
    for (const bucket of buckets.values()) {
        const merged = bucket.geoms.length === 1
            ? bucket.geoms[0]
            : mergeGeometries(bucket.geoms, false);

        if (merged) {
            if (bucket.geoms.length > 1) {
                for (const g of bucket.geoms) g.dispose();
            }
            merged.computeBoundingBox();
            merged.computeBoundingSphere();
            const mesh = new THREE.Mesh(merged, bucket.material);
            mesh.castShadow = bucket.castShadow;
            mesh.receiveShadow = bucket.material.alphaTest === 0; // AIMOD: leaves cast shadows but don't receive them
            mesh.frustumCulled = true;
            mesh.matrixAutoUpdate = false;
            mesh.updateMatrix();
            optimizedGroup.add(mesh);
            mergedDrawCalls += 1;
        } else {
            // Fallback: keep individual world-baked meshes if merge fails
            for (const g of bucket.geoms) {
                g.computeBoundingBox();
                g.computeBoundingSphere();
                const mesh = new THREE.Mesh(g, bucket.material);
                mesh.castShadow = bucket.castShadow;
                mesh.receiveShadow = bucket.material.alphaTest === 0; // AIMOD: same rule as the merged branch
                mesh.matrixAutoUpdate = false;
                mesh.updateMatrix();
                optimizedGroup.add(mesh);
                mergedDrawCalls += 1;
            }
        }
    }

    for (const fb of fallbacks) {
        optimizedGroup.attach(fb);
        fb.updateMatrix();
        fb.matrixAutoUpdate = false;
        mergedDrawCalls += 1;
    }

    optimizedGroup.updateMatrix();
    console.log(`[WorldScene] ${label} draw calls optimized: ${originalDrawCalls} -> ${mergedDrawCalls}`);
    return optimizedGroup;
}

async function addMapBundle(scene, label, visualUrl, colliderUrl) {
    const visualRoot = await game.Assets.instantiate(visualUrl);
    const optimizedVisual = buildOptimizedVisualGroup(visualRoot, label);
    scene.root.add(optimizedVisual);

    const colliderRoot = await game.Assets.instantiate(colliderUrl);
    colliderRoot.updateMatrixWorld(true);
    colliderRoot.visible = false;
    const colliderObj = new PhysicalObject(colliderRoot);
    colliderObj.tags.push("world");
    colliderObj.setColliderShape("trimesh");
    scene.addStaticObject(colliderObj);

    return optimizedVisual;
}

const SUN_OFFSET = new THREE.Vector3(45, 80, 35);
const SHADOW_EXTENT = 70;
const SHADOW_MAP_SIZE = 2048;
const SHADOW_FADE_TOP = -16;
const SHADOW_FADE_BOTTOM = -20;

/** AIGEN
 * prompt: make the sun's shadow area follow the player (snapped to shadow-map texels so edges don't shimmer) and fade shadows out underground
 * Fades with light.shadow.intensity; castShadow is never toggled, which would recompile every lit material.
 */
function createShadowFollower(light) {
    const basis = new THREE.Matrix4().lookAt(SUN_OFFSET, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const right = new THREE.Vector3().setFromMatrixColumn(basis, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(basis, 1);
    const texel = (SHADOW_EXTENT * 2) / SHADOW_MAP_SIZE;
    const center = new THREE.Vector3();

    light.shadow.needsUpdate = true; // always render once, even if the player starts underground

    return (playerPos) => {
        const fade = THREE.MathUtils.clamp(
            (playerPos.y - SHADOW_FADE_BOTTOM) / (SHADOW_FADE_TOP - SHADOW_FADE_BOTTOM), 0, 1
        );
        light.shadow.intensity = fade;
        light.shadow.autoUpdate = fade > 0; // skip the shadow pass underground
        if (fade <= 0) return;

        center.copy(playerPos);
        const r = center.dot(right);
        const u = center.dot(up);
        center.addScaledVector(right, Math.round(r / texel) * texel - r);
        center.addScaledVector(up, Math.round(u / texel) * texel - u);
        light.target.position.copy(center);
        light.position.copy(center).add(SUN_OFFSET);
    };
}

// Underground dimming: the Upper Lift Room (y about -18) and the Lower Kingdom (y -50 and below) are lit darker than the surface
const AMBIENT_SURFACE = 0.6;
const AMBIENT_UNDERGROUND = 0.2;
const SUN_SURFACE = 1.35;
const SUN_UNDERGROUND = 0.2;
const DIM_TOP = -13; // above the cellar stairs: surface lighting (the courtyard Memory Echo is at -12.4)
const DIM_BOTTOM = -17; // below this the lift room and Lower Kingdom are fully dim

/** AIGEN
 * prompt: make the ambient of the Upper Lift Room and the Lower Kingdom relatively dark
 * Blends ambient and sun intensity by player height. Intensity is a uniform, so this causes no shader recompile.
 */
function createUndergroundDimmer(ambient, sun) {
    return (playerY) => {
        const t = THREE.MathUtils.clamp((DIM_TOP - playerY) / (DIM_TOP - DIM_BOTTOM), 0, 1);
        ambient.intensity = THREE.MathUtils.lerp(AMBIENT_SURFACE, AMBIENT_UNDERGROUND, t);
        sun.intensity = THREE.MathUtils.lerp(SUN_SURFACE, SUN_UNDERGROUND, t);
    };
}

export async function createWorldScene() {
    const markersData = await loadMapMarkers();
    const envCfg = markersData?.recommendedEnvironment ?? {};
    const fogCfg = envCfg.fog ?? { color: "#222933", density: 0.0045 };
    const fogColor = new THREE.Color(fogCfg.color ?? "#222933");

    // Cap high-DPI pixel ratio to keep fill-rate smooth on large scenes
    if (game?.renderer?.setPixelRatio) {
        game.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    }

    const camera = new GameCamera();
    camera.root.far = envCfg.cameraFar ?? 500;
    camera.root.updateProjectionMatrix();
    camera.root.position.set(0, 3, 7);
    camera.lookAt(Vector3(0, 0.5, 0));

    const env = new Environment()
        .setBackground(fogColor.clone())
        .setExpFog(fogColor, fogCfg.density ?? 0.0045);
    const ambient = env.addAmbientLight(0xd8e2f0, AMBIENT_SURFACE);
    // AIMOD: shadow area is 70 m around the player with a 220 m depth range, set up for createShadowFollower()
    const sun = env.addDirectionalLight(0xfff4e0, SUN_SURFACE, SUN_OFFSET, {
        castShadow: true,
        mapSize: SHADOW_MAP_SIZE,
        extent: SHADOW_EXTENT,
        far: 220,
        bias: -0.00025,
    });
    sun.shadow.normalBias = 0.08; // removes the striped shadow acne on sloped ground

    const scene = new GameScene("world", camera, env);
    scene.markers = markersData;
    scene.getMarker = (name) => findMapMarker(markersData, name);
    scene.killPlaneY = -70; // AIGEN: lowest map collider is at -52.7; below this the player/enemies are dead

    scene.surfaceVisualRoot = await addMapBundle(scene, "surface", MAP_ASSETS.surfaceVisual, MAP_ASSETS.surfaceCollider);
    scene.lowerVisualRoot = await addMapBundle(scene, "lower", MAP_ASSETS.lowerVisual, MAP_ASSETS.lowerCollider);

    scene.updateLevelCulling = (playerY) => {
        if (scene.surfaceVisualRoot) {
            scene.surfaceVisualRoot.visible = playerY > -30;
        }
        if (scene.lowerVisualRoot) {
            scene.lowerVisualRoot.visible = playerY < -18;
        }
    };
    scene.updateLevelCulling(0);
    const followShadows = createShadowFollower(sun);
    const dimUnderground = createUndergroundDimmer(ambient, sun);
    // AIGEN: called each frame from MainLoop with the player position
    scene.updateShadowTarget = (playerPos) => {
        followShadows(playerPos);
        dimUnderground(playerPos.y);
    };

    return scene;
}
