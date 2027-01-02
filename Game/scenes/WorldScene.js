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
import {
    LOWER_HIDDEN_MAP_NODES,
    TORCH_POST_ASSET,
    TORCH_POST_FLAME_LOCAL,
    WORLD_CLONED_CHANDELIERS,
    WORLD_CLONED_CORRIDOR_ARCHES,
    WORLD_CLONED_CORRIDOR_PROPS,
    WORLD_CLONED_WALL_SCONCES,
    colorFromHex,
} from "../config/atmosphere/presets.js"; // #AI GEN - Prompt: Phase 2 atmosphere, lighting, and VFX placement presets
import { fountainSprings, torchFlame } from "../vfx/ParticlePresets.js"; // #AI GEN - Prompt: landmark torch flame & C05 fountain springs VFX
import { fountainWater } from "../vfx/ShaderPresets.js"; // #AI GEN - Prompt: animated octagonal C05 fountain water surface
import WorldMemories from "../vfx/WorldMemories.js"; // #AI GEN - Prompt: discoverable world Memory VFX
import { createWorldAmbientAudio } from "./WorldAmbientAudio.js"; // #AI GEN - Prompt: positional torch and fountain ambient audio
import { createWorldMechanisms } from "./WorldMechanisms.js"; // AIGEN: levers and shortcut gates
import { createWorldLadders } from "./WorldLadders.js"; // AIGEN: world ladders from map markers
import FogGate from "../entities/FogGate.js"; // AIMOD: fog gates you can push through (were bare fog walls)
import { updateAreaReverb } from "../audio/AreaReverb.js"; // AIGEN
import { createAreaAmbience } from "../audio/AreaAmbience.js"; // AIGEN: looping ambience per area
import SkyDome, { SKIES } from "../vfx/SkyDome.js"; // AIGEN
import AreaBanner from "../ui/hud/AreaBanner.js"; // AIGEN: souls-like area name banner
import TutorialMessages from "../ui/hud/TutorialMessages.js"; // AIGEN: tutorial messages in the forest
import { game } from "../scripts/Game.js";
import { getShadowQuality, setPixelRatioCap } from "../scripts/core/GraphicsQuality.js"; // AIGEN: resolution cap and shadow quality presets
import MoonRays from "../vfx/MoonRays.js"; // AIGEN
import VolumetricLight from "../vfx/VolumetricLight.js"; // AIGEN
import { fadeDistance, fadingCopy, markFade, updateDistanceFade } from "../vfx/DistanceFade.js"; // AIGEN
import FallingLeaves from "../vfx/FallingLeaves.js"; // AIGEN
import MapFires, { findCoals, findFires, findPots } from "../vfx/MapFires.js"; // AIGEN
import { populateTownAtmosphere, TOWN_WIND_SPOTS } from "../vfx/TownAtmosphere.js"; // AIGEN: prompt: chimney smoke, market dust and Silent Stretch wind for Kingdom Town
import { createPlaceSounds, spotsAlong } from "../audio/PlaceSounds.js"; // AIGEN
import { fadeShadowEdge } from "../vfx/ShadowFade.js"; // AIGEN
import ContactShadows from "../vfx/ContactShadows.js"; // AIGEN
import AreaGrading from "../vfx/AreaGrading.js"; // AIGEN
import WaterMist from "../vfx/WaterMist.js"; // AIGEN
import WaterSplashes from "../vfx/WaterSplashes.js"; // AIGEN
import { isWater, makeWaterFlow } from "../vfx/Water.js"; // AIGEN
import { WIND_HEAD, WIND_MOVE, addSway } from "../vfx/Wind.js"; // AIGEN
import { rim } from "../vfx/RimLight.js"; // AIGEN
import { createPropBatches } from "./PropBatches.js"; // AIGEN: BatchedMesh instancing and distance LOD for repeated surface props
import { isBossDefeated } from "../scripts/core/BossProgress.js"; // AIGEN
import { isOpened } from "../scripts/core/Mechanisms.js"; // AIGEN
import { validateMapDefinition } from "../data/maps/mvp.js"; // AIGEN: area-based map definition validation
import { placeEntry } from "../maps/placement.js"; // AIGEN
import { MAP, SHOW_COLLIDERS } from "../maps/index.js"; // AIGEN: active map selection (mvp or v2) and ?colliders=1 debug flag

export const MAP_ASSETS = MAP;

const CHUNK_SIZE = 50;
const SHADOW_CAST_MIN_HEIGHT = 2.5;

/** AIMOD
 * prompt: load either a single MVP markers file or merge per-area v2 marker files keyed by area name (avoiding the shared A2 code collision)
 */
export async function loadMapMarkers(mapDef = MAP) {
    if (mapDef.markers && typeof mapDef.markers === "object" && !Array.isArray(mapDef.markers)) {
        const readySet = new Set(mapDef.ready ?? Object.keys(mapDef.markers));
        const entries = Object.entries(mapDef.markers).filter(([areaId]) => readySet.has(areaId));
        const loaded = await Promise.all(
            entries.map(async ([areaId, url]) => {
                const res = await fetch(url);
                if (!res.ok) throw new Error(`Failed to load ${url}: HTTP ${res.status}`);
                const data = await res.json();
                const list = Object.values(data?.markers ?? {}).flat();
                return [areaId, list];
            })
        );
        return {
            schemaVersion: 2,
            markers: Object.fromEntries(loaded),
        };
    }
    const url = mapDef.markersUrl ?? MAP.markersUrl;
    const res = await fetch(url);
    if (!res.ok) {
        throw new Error(`Failed to load ${url}: HTTP ${res.status}`);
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

/** AIMOD
 * prompt: keep geometry indices when cloning world meshes so shared vertices are not duplicated during chunk merging
 * Bake world transform into a clone without stripping vertex colors, secondary UVs,
 * or tangents — preserving every material's exact shading and textures.
 */
function prepareWorldGeometry(rawGeom, matrixWorld) {
    const g = rawGeom.clone();
    g.applyMatrix4(matrixWorld);
    if (!g.attributes.normal) {
        g.computeVertexNormals();
    }
    return g;
}

const FOLIAGE_ALPHA_TEST = 0.5; // AIGEN: alpha cutoff for foliage cutouts

const SOLID_FLAME = /\bfire$/i; // AIGEN: prompt: name of the material of the solid flames, which real fire replaces
// AIGEN: prompt: names of the props in Blender that get an effect: coals in the forge, steam over the pots, leaves under the leafy trees
const FORGE = /^forge/i;
const COALS_HEIGHT = 0.3; // metres; the only part of a forge this low is its bed of coals
const POT = /kettle|cooking.?pot/i;
const POT_RIM = 0.35; // metres above the bottom of the pot
const LEAFY_TREE = /^tree(?!.*(dead|fir|pine))/i;
const SWAYS = /plants|meadow|fir/i; // AIGEN: names of the materials the wind moves

/** AIGEN
 * prompt 1: with the low moon behind them the leaves got a pale shine, as if they were covered in frost. Leaves have no shine now
 * prompt 2: they also sway in the wind
 */
function dullLeaves(material) {
    if (!MAP.moon || !(material.alphaTest > 0) || !material.isMeshStandardMaterial) return;
    const sways = SWAYS.test(material.name);
    material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n    reflectedLight.directSpecular = vec3( 0.0 );");
        if (!sways) return;
        shader.uniforms.uTime = game.Render?.uniforms.uTime ?? { value: 0 };
        shader.vertexShader = `${WIND_HEAD}${shader.vertexShader}`.replace("#include <begin_vertex>", WIND_MOVE);
    };
    material.customProgramCacheKey = () => (sways ? "dullLeavesWind" : "dullLeaves");
}

/** AIGEN
 * prompt: fix see-through leaves and forest FPS drops by turning BLEND foliage materials into depth-writing cutouts so they can be merged
 * The map exports bark, leaves and flowers as BLEND. Treat them as cutouts instead, so they
 * write depth, draw once and can be merged. Safe to run again on cached materials.
 */
export function makeFoliageCutout(material) {
    dullLeaves(material); // AIGEN
    if (!material.transparent || !material.map || material.opacity < 1) return;
    material.transparent = false;
    material.depthWrite = true; // GLTFLoader turns this off for BLEND
    material.alphaTest = FOLIAGE_ALPHA_TEST;
    material.needsUpdate = true;
}

/** #AI GEN - Prompt: Extract a reusable centered THREE.Group prop template directly from a baked map GLB node (zero GLB edits needed) */
function extractCenteredPropTemplate(visualRoot, nodeName, anchorMode) {
    const target = visualRoot.getObjectByName(nodeName);
    if (!target) return null;

    const parts = [];
    const totalBox = new THREE.Box3();
    target.traverse((child) => {
        if (!child.isMesh || !child.geometry || !child.material) return;
        const baked = prepareWorldGeometry(child.geometry, child.matrixWorld);
        baked.computeBoundingBox();
        totalBox.union(baked.boundingBox);
        parts.push({ geometry: baked, material: child.material });
    });
    if (parts.length === 0 || totalBox.isEmpty()) return null;

    const center = new THREE.Vector3();
    totalBox.getCenter(center);
    const anchor = anchorMode === "westWall"
        ? new THREE.Vector3(totalBox.min.x, center.y, center.z)
        : anchorMode === "floor"
            ? new THREE.Vector3(center.x, totalBox.min.y, center.z)
            : new THREE.Vector3(center.x, totalBox.max.y, center.z);

    const group = new THREE.Group();
    group.name = `template_${nodeName}`;
    for (const part of parts) {
        part.geometry.translate(-anchor.x, -anchor.y, -anchor.z);
        part.geometry.computeBoundingBox();
        part.geometry.computeBoundingSphere();
        const mesh = new THREE.Mesh(part.geometry, part.material);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        group.add(mesh);
    }
    return group;
}

function isHiddenNode(obj, skipSet) {
    if (!skipSet || skipSet.size === 0) return false;
    let cur = obj;
    while (cur) {
        if (cur.name && skipSet.has(cur.name)) return true;
        cur = cur.parent;
    }
    return false;
}

/** AIGEN
 * prompt: glowing coals and sparks in the forge, steam over the cooking pots, and falling leaves
 * Remembers where these props are, before their parts are merged with the rest of the map.
 */
function notePropEffects(mesh, props) {
    const names = `${mesh.name} ${mesh.parent?.name ?? ""}`;
    const material = mesh.material.name ?? "";
    const place = () => new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position).applyMatrix4(mesh.matrixWorld);
    if (FORGE.test(mesh.name) || FORGE.test(mesh.parent?.name ?? "")) {
        const box = place();
        if (box.max.y - box.min.y < COALS_HEIGHT) props.coals.push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
    } else if (POT.test(names) && /iron|metal/i.test(material)) {
        const box = place();
        props.pots.push(box.getCenter(new THREE.Vector3()).setY(box.min.y + POT_RIM));
    } else if (LEAFY_TREE.test(mesh.name) && (mesh.material.alphaTest > 0 || mesh.material.transparent)) {
        props.trees.push({ crown: place(), ground: mesh.getWorldPosition(new THREE.Vector3()).y });
    }
}

/** AIGEN
 * prompt: load sidecar Cycles lightmap manifest + WebP atlases and create Option B lightmapped materials
 *         (full static moon + lamps + GI/AO from UV2 lightMap, zero double-lighting, while preserving real-time
 *         dynamic entity shadows cast onto the static world)
 */
async function loadLightmapBundle(manifestUrl) {
    if (!manifestUrl) return null;
    try {
        const res = await fetch(manifestUrl, { cache: "no-cache" });
        if (!res.ok) {
            console.warn(`[WorldScene] Lightmap manifest ${manifestUrl} not available (HTTP ${res.status}); using real-time lighting`);
            return null;
        }
        const manifest = await res.json();
        const loader = new THREE.TextureLoader();
        const atlases = new Map();
        const channel = manifest.uvChannel ?? 1;
        await Promise.all(
            (manifest.atlases ?? []).map(async (entry) => {
                const tex = await loader.loadAsync(entry.file);
                tex.flipY = false; // glTF TEXCOORD_1 uses top-left origin matching raw Blender WebP output
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.channel = channel;
                tex.wrapS = THREE.ClampToEdgeWrapping;
                tex.wrapT = THREE.ClampToEdgeWrapping;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.magFilter = THREE.LinearFilter;
                tex.anisotropy = 4;
                tex.needsUpdate = true;
                atlases.set(entry.id, tex);
            })
        );
        console.log(`[WorldScene] Loaded ${atlases.size} lightmap atlas(es) from ${manifestUrl}`);
        return {
            hdrScale: manifest.hdrScale ?? 4.0,
            channel,
            atlases,
            objects: manifest.objects ?? {},
            groundProjection: manifest.groundProjection ?? null,
            ambientFloor: manifest.ambientFloor ?? [0.032, 0.048, 0.110], // AIGEN: indoor areas can override Forest's blue shadow floor
            keepLiveAmbient: Boolean(manifest.keepLiveAmbient), // AIGEN: preserve live AmbientLight + HemisphereLight on baked indoor meshes
            receiveDynamicShadow: manifest.receiveDynamicShadow !== false, // AIGEN: avoid double-darkening indoor baked walls under their own roof shell
            shellShadowCasters: new Set(manifest.shellShadowCasters ?? []), // AIGEN: room shell meshes kept in directional shadow map for volumetric moonbeams & actor shadowing
            dispose() {
                for (const tex of atlases.values()) tex.dispose();
                atlases.clear();
            },
        };
    } catch (err) {
        console.warn(`[WorldScene] Failed to load lightmaps from ${manifestUrl}:`, err);
        return null;
    }
}

function resolveLightmapId(mesh, lightmapBundle) {
    if (!lightmapBundle) return null;
    const direct = mesh.userData?.lightmap ?? mesh.parent?.userData?.lightmap;
    if (direct && lightmapBundle.atlases.has(direct)) return direct;
    const objs = lightmapBundle.objects;
    if (!objs) return null;
    const candidates = [mesh.name, mesh.parent?.name, mesh.name?.replace(/_/g, " "), mesh.parent?.name?.replace(/_/g, " ")];
    for (const c of candidates) {
        if (!c) continue;
        if (objs[c] && lightmapBundle.atlases.has(objs[c])) return objs[c];
        const stripped = c.replace(/_\d+$/, "");
        if (objs[stripped] && lightmapBundle.atlases.has(objs[stripped])) return objs[stripped];
    }
    return null;
}

function makeLightmappedMaterial(baseMaterial, lightMapTex, hdrScale, { ambientFloor = [0.032, 0.048, 0.110], receiveDynamicShadow = true, keepLiveAmbient = false } = {}) {
    const mat = baseMaterial.clone();
    const prevCompile = baseMaterial.onBeforeCompile;
    const prevKey = Object.hasOwn(baseMaterial, "customProgramCacheKey") ? baseMaterial.customProgramCacheKey() : "";
    mat.lightMap = lightMapTex;
    mat.lightMapIntensity = hdrScale * Math.PI;
    const useShadowEdge = Boolean(MAP.moon);
    const floorVec = `vec3( ${ambientFloor[0].toFixed(4)}, ${ambientFloor[1].toFixed(4)}, ${ambientFloor[2].toFixed(4)} )`;
    const floorKey = ambientFloor.map((v) => v.toFixed(3)).join("_");
    mat.onBeforeCompile = (shader, renderer) => {
        if (prevCompile) prevCompile.call(mat, shader, renderer);
        const edgeExpr = useShadowEdge
            ? "mix( 1.0, rawDynShadow, shadowEdge( vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w ) )"
            : "rawDynShadow";
        const dynShadowBlock = receiveDynamicShadow
            ? `float lmDynShadow = 1.0;
                #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
                if ( receiveShadow ) {
                    DirectionalLightShadow lmDls = directionalLightShadows[ 0 ];
                    float rawDynShadow = getShadow( directionalShadowMap[ 0 ], lmDls.shadowMapSize, lmDls.shadowIntensity, lmDls.shadowBias, lmDls.shadowRadius, vDirectionalShadowCoord[ 0 ] );
                    lmDynShadow = ${edgeExpr};
                }
                #endif`
            : `float lmDynShadow = 1.0;`;
        const clearIrradiance = keepLiveAmbient ? "" : "irradiance = vec3( 0.0 );";
        shader.fragmentShader = shader.fragmentShader
            .replace(
                "#include <lights_fragment_begin>",
                `#include <lights_fragment_begin>
                ${dynShadowBlock}
                reflectedLight.directDiffuse = vec3( 0.0 );
                reflectedLight.directSpecular *= 0.35 * lmDynShadow;
                ${clearIrradiance}`
            )
            .replace(
                "#include <lights_fragment_maps>",
                `#include <lights_fragment_maps>
                irradiance = max( irradiance, ${floorVec} * ${(hdrScale * Math.PI).toFixed(4)} );
                irradiance *= mix( 0.42, 1.0, lmDynShadow );`
            );
    };
    mat.customProgramCacheKey = () => `${prevKey}|bakedLM_${useShadowEdge ? 1 : 0}_${receiveDynamicShadow ? 1 : 0}_${keepLiveAmbient ? 1 : 0}_${floorKey}`;
    mat.needsUpdate = true;
    return mat;
}

/** AIGEN: stamp per-vertex height lift (0 for low grass/bushes/rocks, smooth 0->1 trunk->canopy for tall trees). */
function markPropLift(geometry, minY, sizeY) {
    const pos = geometry.attributes.position;
    const arr = new Float32Array(pos.count);
    if (sizeY >= 3.2) {
        const y0 = minY + sizeY * 0.20;
        const invSpan = 1.0 / Math.max(0.5, sizeY * 0.65);
        for (let i = 0; i < pos.count; i++) {
            const t = Math.max(0, Math.min(1, (pos.getY(i) - y0) * invSpan));
            arr[i] = t * t * (3 - 2 * t);
        }
    }
    geometry.setAttribute("aPropLift", new THREE.BufferAttribute(arr, 1));
}

/** AIGEN: sample the baked Ground lightmap by world XZ for instanced Props (trees, grass, bushes, rocks, lamps). */
function makeGroundLightmappedPropMaterial(baseMaterial, groundTex, groundProj, hdrScale) {
    const mat = baseMaterial.clone();
    const prevCompile = baseMaterial.onBeforeCompile;
    const prevKey = Object.hasOwn(baseMaterial, "customProgramCacheKey") ? baseMaterial.customProgramCacheKey() : "";
    const useShadowEdge = Boolean(MAP.moon);
    const isOpaque = baseMaterial.alphaTest === 0;
    const sunDir = new THREE.Vector3(...(MAP.sunOffset ?? [72, 66, 4])).normalize();
    const uOffset = new THREE.Vector3(...groundProj.gameOffset);
    const uX = new THREE.Vector4(...groundProj.x);
    const uY = new THREE.Vector4(...groundProj.y);
    const uU = new THREE.Vector4(...groundProj.u);
    const uV = new THREE.Vector4(...groundProj.v);

    mat.onBeforeCompile = (shader, renderer) => {
        if (prevCompile) prevCompile.call(mat, shader, renderer);
        shader.uniforms.uPropLightmap = { value: groundTex };
        shader.uniforms.uPropLmOffset = { value: uOffset };
        shader.uniforms.uPropLmX = { value: uX };
        shader.uniforms.uPropLmY = { value: uY };
        shader.uniforms.uPropLmU = { value: uU };
        shader.uniforms.uPropLmV = { value: uV };
        shader.uniforms.uPropLmHdrScale = { value: hdrScale };
        shader.uniforms.uPropLmSunDir = { value: sunDir };

        shader.vertexShader = `attribute float aPropLift;
varying vec3 vPropWorldPos;
varying vec3 vPropWorldNormal;
varying float vPropLift;
${shader.vertexShader}`.replace(
            "#include <defaultnormal_vertex>",
            `#include <defaultnormal_vertex>
            vPropWorldPos = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
            vPropWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );
            vPropLift = aPropLift;`
        );

        const edgeExpr = useShadowEdge
            ? "mix( 1.0, pRawDynShadow, shadowEdge( vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w ) )"
            : "pRawDynShadow";

        // Opaque solid props (boulders, logs, trunks, lamps) cast pitch-black occlusion onto the Ground
        // triangles buried directly underneath themselves; sample outward along the normal + a 2.2 m ring
        // and enforce a night-sky shadow floor so rock tops never pick up their own buried black footprint.
        const sampleExpr = isOpaque
            ? `vec3 pLmN = normalize( vPropWorldNormal );
                    vec2 pOut = vec2( propBx, propBy ) + vec2( pLmN.x, -pLmN.z ) * 1.6;
                    vec3 pLmRaw = propLmSample( pOut.x, pOut.y );
                    pLmRaw = max( pLmRaw, propLmSample( propBx + 2.2, propBy ) );
                    pLmRaw = max( pLmRaw, propLmSample( propBx - 2.2, propBy ) );
                    pLmRaw = max( pLmRaw, propLmSample( propBx, propBy + 2.2 ) );
                    pLmRaw = max( pLmRaw, propLmSample( propBx, propBy - 2.2 ) );
                    pLmRaw = max( pLmRaw, vec3( 0.055, 0.082, 0.175 ) );
                    float pNdl = dot( pLmN, uPropLmSunDir );
                    float pVolShade = mix( 0.68, 1.18, clamp( pNdl * 0.5 + 0.5, 0.0, 1.0 ) );`
            : `vec3 pLmN = normalize( vPropWorldNormal );
                    vec3 pLmRaw = propLmSample( propBx, propBy );
                    float pNdl = dot( pLmN, uPropLmSunDir );
                    float pVolShade = mix( 0.78, 1.14, clamp( pNdl * 0.5 + 0.5, 0.0, 1.0 ) );
                    pVolShade = mix( pVolShade, 1.0, smoothstep( 0.60, 0.92, pLmN.y ) );`;

        shader.fragmentShader = `uniform sampler2D uPropLightmap;
uniform vec3 uPropLmOffset;
uniform vec4 uPropLmX;
uniform vec4 uPropLmY;
uniform vec4 uPropLmU;
uniform vec4 uPropLmV;
uniform float uPropLmHdrScale;
uniform vec3 uPropLmSunDir;
varying vec3 vPropWorldPos;
varying vec3 vPropWorldNormal;
varying float vPropLift;
float propLmWarp( float val, vec4 dom, vec4 rng ) {
    if ( val <= dom.y ) {
        float t = clamp( ( val - dom.x ) / max( 1e-5, dom.y - dom.x ), 0.0, 1.0 );
        return mix( rng.x, rng.y, t );
    }
    if ( val <= dom.z ) {
        float t = ( val - dom.y ) / max( 1e-5, dom.z - dom.y );
        return mix( rng.y, rng.z, t );
    }
    float t = clamp( ( val - dom.z ) / max( 1e-5, dom.w - dom.z ), 0.0, 1.0 );
    return mix( rng.z, rng.w, t );
}
vec3 propLmSample( float bx, float by ) {
    float u = propLmWarp( bx, uPropLmX, uPropLmU );
    float v = propLmWarp( by, uPropLmY, uPropLmV );
    return texture2D( uPropLightmap, vec2( u, 1.0 - v ) ).rgb;
}
${shader.fragmentShader}`
            .replace(
                "#include <lights_fragment_begin>",
                `#include <lights_fragment_begin>
                float propLmDynShadow = 1.0;
                #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
                if ( receiveShadow ) {
                    DirectionalLightShadow pDls = directionalLightShadows[ 0 ];
                    float pRawDynShadow = getShadow( directionalShadowMap[ 0 ], pDls.shadowMapSize, pDls.shadowIntensity, pDls.shadowBias, pDls.shadowRadius, vDirectionalShadowCoord[ 0 ] );
                    propLmDynShadow = ${edgeExpr};
                }
                #endif
                float propBx = vPropWorldPos.x - uPropLmOffset.x;
                float propBy = uPropLmOffset.z - vPropWorldPos.z;
                float propInBounds = step( uPropLmX.x, propBx ) * step( propBx, uPropLmX.w ) * step( uPropLmY.x, propBy ) * step( propBy, uPropLmY.w );
                float propLiveBlend = mix( 1.0, clamp( vPropLift * 0.78, 0.0, 0.78 ), propInBounds );
                reflectedLight.directDiffuse *= propLiveBlend;
                reflectedLight.directSpecular *= mix( 0.35 * propLmDynShadow, 1.0, propLiveBlend );
                irradiance *= propLiveBlend;`
            )
            .replace(
                "#include <lights_fragment_maps>",
                `#include <lights_fragment_maps>
                if ( propLiveBlend < 0.999 ) {
                    ${sampleExpr}
                    vec3 pBakedIr = pLmRaw * ( uPropLmHdrScale * 3.14159265 ) * pVolShade;
                    irradiance += ( 1.0 - propLiveBlend ) * pBakedIr * mix( 0.42, 1.0, propLmDynShadow );
                }`
            );
    };
    mat.customProgramCacheKey = () => `${prevKey}|propGroundLM_${useShadowEdge ? 1 : 0}_${isOpaque ? 1 : 0}`;
    mat.needsUpdate = true;
    return mat;
}

function buildOptimizedVisualGroup(visualRoot, label, skipNames = null, lightmapBundle = null) {
    visualRoot.updateMatrixWorld(true);
    const skipSet = skipNames ? new Set(skipNames) : null;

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
    let lightmappedCount = 0;
    let propLightmappedCount = 0;
    const groundProj = lightmapBundle?.groundProjection ?? null;
    const groundLmTex = groundProj ? lightmapBundle.atlases.get(groundProj.atlasId) : null;
    const flames = optimizedGroup.userData.flames = []; // AIGEN: where MapFires.js puts real fire

    // AIGEN: prompt: props get see-through far away. A prop with several materials fades as one
    const fading = optimizedGroup.userData.fading = [];
    const copies = new Map();
    const lmCopies = new Map();
    const fadeOf = (mesh) => {
        const { parent } = mesh;
        const whole = parent && parent !== visualRoot && parent.children.every((each) => each.isMesh) ? parent : mesh;
        whole.userData.fade ??= fadeDistance(new THREE.Box3().setFromObject(whole).getSize(new THREE.Vector3()), `${whole.name} ${mesh.name}`);
        return whole.userData.fade;
    };
    const props = optimizedGroup.userData.props = { coals: [], pots: [], trees: [] }; // AIGEN

    visualRoot.traverse((child) => {
        if (!child.isMesh || !child.geometry || !child.material) return;
        if (isHiddenNode(child, skipSet)) return;
        if (MAP.isV2) notePropEffects(child, props); // AIGEN
        if (MAP.isV2 && SOLID_FLAME.test(child.material.name ?? "")) { // AIGEN: prompt: real fire instead of the solid flames
            flames.push(new THREE.Box3().setFromBufferAttribute(child.geometry.attributes.position).applyMatrix4(child.matrixWorld));
            return;
        }
        if (!Array.isArray(child.material)) makeFoliageCutout(child.material); // AIMOD: foliage becomes a mergeable cutout
        if (Array.isArray(child.material) || child.material.transparent || child.isSkinnedMesh || child.isInstancedMesh) {
            child.receiveShadow = true;
            if (lightmapBundle) child.castShadow = false;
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
        // When a bundle has baked lightmaps, static world geometry + static shadow-baked props leave the real-time shadow pass,
        // except designated indoor shellShadowCasters (kept for volumetric moonbeam shafts & indoor actor/prop shadowing).
        const isShellCaster = Boolean(
            lightmapBundle?.shellShadowCasters?.size && (
                lightmapBundle.shellShadowCasters.has(child.name) ||
                lightmapBundle.shellShadowCasters.has(child.parent?.name) ||
                lightmapBundle.shellShadowCasters.has(child.name?.replace(/_/g, " ")) ||
                lightmapBundle.shellShadowCasters.has(child.parent?.name?.replace(/_/g, " "))
            )
        );
        const castShadow = lightmapBundle ? isShellCaster : (size.y >= SHADOW_CAST_MIN_HEIGHT);
        const baked = prepareWorldGeometry(child.geometry, child.matrixWorld);
        if (MAP.moon && child.material.alphaTest > 0 && SWAYS.test(child.material.name)) addSway(baked); // AIGEN: prompt: wind in the grass and the leaves
        // AIGEN
        let { material } = child;
        const fade = MAP.isV2 && material.isMeshStandardMaterial ? fadeOf(child) : 0;
        if (fade > 0) {
            markFade(baked, fade);
            if (!copies.has(material)) copies.set(material, fadingCopy(material));
            material = copies.get(material);
        }
        // Attach baked UV2 lightmap material when available for this static Visual mesh,
        // or world-space Ground lightmap sampling for instanced Props (trees, grass, bushes, rocks, lamps).
        const lmId = lightmapBundle && material.isMeshStandardMaterial && baked.attributes.uv1
            ? resolveLightmapId(child, lightmapBundle)
            : null;
        if (lmId) {
            const lmKey = `${material.uuid}|${lmId}`;
            if (!lmCopies.has(lmKey)) {
                lmCopies.set(lmKey, makeLightmappedMaterial(material, lightmapBundle.atlases.get(lmId), lightmapBundle.hdrScale, {
                    ambientFloor: lightmapBundle.ambientFloor,
                    receiveDynamicShadow: lightmapBundle.receiveDynamicShadow,
                    keepLiveAmbient: lightmapBundle.keepLiveAmbient,
                }));
            }
            material = lmCopies.get(lmKey);
            lightmappedCount += 1;
        } else if (groundProj && groundLmTex && material.isMeshStandardMaterial) {
            markPropLift(baked, box.min.y, size.y);
            const propKey = `${material.uuid}|propGroundLM`;
            if (!lmCopies.has(propKey)) {
                lmCopies.set(propKey, makeGroundLightmappedPropMaterial(material, groundLmTex, groundProj, lightmapBundle.hdrScale));
            }
            material = lmCopies.get(propKey);
            propLightmappedCount += 1;
        }
        const attrSig = Object.keys(baked.attributes)
            .sort()
            .map((name) => `${name}:${baked.attributes[name].itemSize}`)
            .join(",");
        // AIMOD: include indexed vs non-indexed in the bucket key because mergeGeometries() fails on a mix
        const key = `${cx},${cz}|${material.uuid}|${attrSig}|${baked.index ? 1 : 0}|${castShadow ? 1 : 0}`;

        let bucket = buckets.get(key);
        if (!bucket) {
            bucket = { material, castShadow, fade: 0, geoms: [] }; // AIMOD: + fade
            buckets.set(key, bucket);
        }
        bucket.fade = Math.max(bucket.fade, fade); // AIGEN
        bucket.geoms.push(baked);
    });
    if (lightmappedCount > 0 || propLightmappedCount > 0) {
        console.log(
            `[WorldScene] ${label}: attached UV2 lightmaps to ${lightmappedCount} static meshes + world-XZ lightmaps to ${propLightmappedCount} props (static castShadow disabled)`
        );
    }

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
            if (bucket.fade > 0) { // AIGEN
                mesh.userData.fade = bucket.fade;
                fading.push(mesh);
            }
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

/** AIGEN
 * prompt: load opt/instances.glb and opt/instances.json and build BatchedMesh LOD batches under scene.surfaceVisualRoot
 */
async function loadPropBatches(instancesSpec, parent) {
    if (!instancesSpec?.library || !instancesSpec?.copies) return null;
    const [libraryRoot, copiesRes] = await Promise.all([
        game.Assets.instantiate(instancesSpec.library),
        fetch(instancesSpec.copies),
    ]);
    if (!copiesRes.ok) {
        throw new Error(`Failed to load ${instancesSpec.copies}: HTTP ${copiesRes.status}`);
    }
    const copies = await copiesRes.json();
    return createPropBatches(libraryRoot, copies, parent);
}

const DEBUG_COLLIDER_MATERIAL = new THREE.MeshStandardMaterial({
    color: 0x8a8f99,
    roughness: 0.9,
    metalness: 0.0,
    side: THREE.DoubleSide,
}); // AIGEN: plain grey material for ?colliders=1 visualization

async function addStaticColliderBundle(scene, colliderUrl) {
    const colliderRoot = await game.Assets.instantiate(colliderUrl);
    colliderRoot.updateMatrixWorld(true);
    colliderRoot.visible = SHOW_COLLIDERS; // AIMOD: draw colliders in plain grey when ?colliders=1 is set
    if (SHOW_COLLIDERS) {
        colliderRoot.traverse((child) => {
            if (!child.isMesh) return;
            child.material = DEBUG_COLLIDER_MATERIAL;
            child.receiveShadow = true;
            child.castShadow = false;
        });
    }
    const colliderObj = new PhysicalObject(colliderRoot);
    colliderObj.tags.push("world");
    colliderObj.setColliderShape("trimesh");
    scene.addStaticObject(colliderObj);
    return colliderRoot;
}

/** AIGEN
 * prompt: load area-split surface visuals (base + per-area full & far proxy models) and build an overlap-safe area visibility switcher
 */
function pointInBox(pos, box) {
    return (
        pos.x >= box.min[0] && pos.x <= box.max[0] &&
        pos.y >= box.min[1] && pos.y <= box.max[1] &&
        pos.z >= box.min[2] && pos.z <= box.max[2]
    );
}

/** AIGEN
 * prompt 1: load a far proxy model of an area: no shadows, no collider, hidden until it is needed
 * prompt 2: share it with the new map, which loads its areas as bundles
 */
async function loadFarModel(areaId, url, parent) {
    const farGroup = await game.Assets.instantiate(url);
    farGroup.name = `area_${areaId}_far`;
    farGroup.traverse((child) => {
        if (!child.isMesh) return;
        child.castShadow = false;
        child.receiveShadow = false;
        child.matrixAutoUpdate = false;
        child.updateMatrix();
    });
    farGroup.matrixAutoUpdate = false;
    farGroup.updateMatrix();
    farGroup.visible = false;
    parent.add(farGroup);
    return farGroup;
}

async function loadSurfaceAreas(scene, mapDef) {
    const surfaceRoot = new THREE.Group();
    surfaceRoot.name = "surface_root";
    surfaceRoot.matrixAutoUpdate = false;
    surfaceRoot.updateMatrix();
    scene.root.add(surfaceRoot);

    const areaGroups = [];

    if (mapDef.base) {
        const baseRoot = await game.Assets.instantiate(mapDef.base);
        const baseOpt = buildOptimizedVisualGroup(baseRoot, "surface_base");
        surfaceRoot.add(baseOpt);
        areaGroups.push(baseOpt);
    }

    const areaEntries = [];
    for (const area of mapDef.visibilityAreas ?? mapDef.areas ?? []) {
        let fullGroup = null;
        if (area.visual) {
            const fullRaw = await game.Assets.instantiate(area.visual);
            fullGroup = buildOptimizedVisualGroup(fullRaw, `area_${area.id}`);
            surfaceRoot.add(fullGroup);
            areaGroups.push(fullGroup);
        }

        let farGroup = null;
        if (area.farModel) {
            farGroup = await loadFarModel(area.id, area.farModel, surfaceRoot); // AIMOD: shared with the new map
            areaGroups.push(farGroup);
        }

        areaEntries.push({ def: area, fullGroup, farGroup });
    }

    await addStaticColliderBundle(scene, mapDef.surfaceCollider);
    scene.areaGroups = areaGroups;
    return { surfaceRoot, ...createAreaSwitcher(scene, mapDef, areaEntries) }; // AIMOD: shared with the new map
}

/** AIGEN
 * prompt 1: an overlap-safe area visibility switcher that shows each area in full, as its far model, or not at all
 * prompt 2: share it with the new map. An area that should be far but has no far model yet is shown in full
 * @param {{ def: object, fullGroup: THREE.Object3D | null, farGroup: THREE.Object3D | null }[]} areaEntries
 */
function createAreaSwitcher(scene, mapDef, areaEntries) {
    let currentArea = null;
    const applyAreaVisibility = (nextArea) => {
        currentArea = nextArea;
        if (!currentArea) return;
        const fullSet = new Set([currentArea.def.id, ...(currentArea.def.full ?? [])]);
        const farSet = new Set(currentArea.def.far ?? []);
        for (const entry of areaEntries) {
            if (entry.fullGroup) entry.fullGroup.visible = fullSet.has(entry.def.id) || (!entry.farGroup && farSet.has(entry.def.id)); // AIMOD
            if (entry.farGroup) entry.farGroup.visible = farSet.has(entry.def.id);
        }
    };

    const undergroundCfg = mapDef.underground ?? {};
    const surfaceHideY = undergroundCfg.surfaceHideY ?? -30;
    const lowerShowY = undergroundCfg.lowerShowY ?? -18;

    const updateAreas = (focusPos) => {
        if (areaEntries.length > 0 && focusPos) {
            // Only switch when outside the current area's box and inside another area's box (no flicker in overlapping gate zones)
            if (!currentArea || !pointInBox(focusPos, currentArea.def.box)) {
                const match = areaEntries.find((e) => pointInBox(focusPos, e.def.box));
                if (match && match !== currentArea) {
                    applyAreaVisibility(match);
                } else if (!currentArea) {
                    applyAreaVisibility(areaEntries[0]);
                }
            }
        }

        const inUndergroundArea = Boolean(currentArea?.def?.underground);
        const y = mapDef.depthY ? mapDef.depthY(focusPos) : (focusPos?.y ?? 0); // AIMOD: use MAP.depthY for underground visibility
        if (scene.surfaceVisualRoot) {
            scene.surfaceVisualRoot.visible = !inUndergroundArea && y > surfaceHideY;
        }
        if (scene.lowerVisualRoot) {
            scene.lowerVisualRoot.visible = inUndergroundArea || y < lowerShowY;
        }
    };

    if (areaEntries.length > 0) applyAreaVisibility(areaEntries[0]);

    return {
        updateAreas,
        getCurrentArea: () => currentArea?.def ?? null,
    };
}

async function addMapBundle(scene, label, visualUrl, colliderUrl, options = {}) {
    let optimizedVisual = null;
    if (visualUrl) { // AIMOD: allow stand-in bundles with visual: null
        const [visualRoot, lightmapBundle] = await Promise.all([
            game.Assets.instantiate(visualUrl),
            options.lightmaps ? loadLightmapBundle(options.lightmaps) : Promise.resolve(null),
        ]);
        if (lightmapBundle) {
            scene.onExit.push(() => lightmapBundle.dispose());
            scene.hasBakedLightmaps = true;
        }
        visualRoot.updateMatrixWorld(true);
        if (options.extractTemplates && options.templatesOut) {
            for (const [key, spec] of Object.entries(options.extractTemplates)) {
                options.templatesOut[key] = extractCenteredPropTemplate(visualRoot, spec.nodeName, spec.anchorMode);
            }
        }
        optimizedVisual = buildOptimizedVisualGroup(visualRoot, label, options.skipNames, lightmapBundle);
        (options.parent ?? scene.root).add(optimizedVisual);
    }

    if (colliderUrl) {
        await addStaticColliderBundle(scene, colliderUrl);
    }

    return optimizedVisual;
}

/** AIGEN
 * prompt: footsteps turned to stone on the forest path near the castle, because the sound was chosen by height
 * The collider map has the forest ground as one mesh, apart from the paving, stairs and walls. Whichever is highest under the feet is what the player stands on.
 */
const SOIL_COLLIDER = "COL_TERRAIN_F05";

function createSoilCheck(colliderRoot) {
    if (!colliderRoot) {
        console.warn(`[WorldScene] ${SOIL_COLLIDER} not found, so every footstep sounds like stone`);
        return () => false;
    }
    if (!SHOW_COLLIDERS) { // AIMOD: keep grey debug collider material when ?colliders=1 is active
        const ground = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); // never drawn, the colliders are hidden
        colliderRoot.traverse((child) => {
            if (child.isMesh) child.material = ground;
        });
    }
    const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0, -1, 0), 0, 1.2);
    return (pos) => {
        ray.ray.origin.set(pos.x, pos.y + 0.4, pos.z);
        return ray.intersectObject(colliderRoot, true)[0]?.object.name === SOIL_COLLIDER;
    };
}

const SUN_OFFSET = new THREE.Vector3(...(MAP.sunOffset ?? [45, 80, 35])); // AIMOD: a map can bring its own direction of the light
const MOON_TOWARD = MAP.moon ? new THREE.Vector3(...MAP.moon.toward) : SUN_OFFSET; // AIGEN: where the moon is in the sky
const NIGHT_SKY = MAP.sky ?? Object.freeze({ tint: 0x77859a, contrast: 1.5, horizon: [0.02, 0.34] }); // AIGEN: moonlit clouds, dark and blue like the fog // AIMOD: a map can bring its own
const SURFACE_NIGHT = Object.freeze({ ...MAP.atmosphereZones.surface, ...MAP.night }); // AIGEN: prompt: the new map gets a brighter, bluer night than the old one
if (MAP.moon) fadeShadowEdge(); // AIGEN: prompt: shadows fade out at the end of the shadow area instead of a hard line
const SHADOW_AHEAD = MAP.moon ? 0.5 : 0; // AIGEN: prompt: shadows reach farther where the camera looks; share of the area's half size
const SHADOW_EXTENT = 70;
const SHADOW_MAP_SIZE = 2048;
const SHADOW_FADE_TOP = -16;
const SHADOW_FADE_BOTTOM = -20;

// AIGEN: shadow quality presets (map size, half-extent around player, redraw cadence in fixed ticks)
const SHADOW_PRESETS = Object.freeze({
    high: Object.freeze({ mapSize: 2048, extent: 70, interval: 1 }),
    medium: Object.freeze({ mapSize: 2048, extent: 50, interval: 2 }),
    low: Object.freeze({ mapSize: 1024, extent: 35, interval: 2 }),
    off: Object.freeze({ mapSize: 0, extent: 0, interval: 0 }),
});

// AIGEN: tighter dynamic-only shadow follower presets when static world shadows are baked into lightmaps
const DYNAMIC_SHADOW_PRESETS = Object.freeze({
    high: Object.freeze({ mapSize: 1024, extent: 28, interval: 1 }),
    medium: Object.freeze({ mapSize: 1024, extent: 24, interval: 2 }),
    low: Object.freeze({ mapSize: 512, extent: 20, interval: 2 }),
    off: Object.freeze({ mapSize: 0, extent: 0, interval: 0 }),
});

/** AIGEN
 * prompt 1: make the sun's shadow area follow the player (snapped to shadow-map texels so edges don't shimmer) and fade shadows out underground
 * prompt 2: support High/Medium/Low/Off shadow quality levels with configurable map size, area, and tick-rate redraws using autoUpdate = false
 * Fades with light.shadow.intensity; castShadow is never toggled, which would recompile every lit material.
 */
function createShadowFollower(light, undergroundCfg = {}, isUndergroundArea = null, depthY = (p) => p.y, dynamicOnly = false) {
    const presets = dynamicOnly ? DYNAMIC_SHADOW_PRESETS : SHADOW_PRESETS;
    const basis = new THREE.Matrix4().lookAt(SUN_OFFSET, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const right = new THREE.Vector3().setFromMatrixColumn(basis, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(basis, 1);
    const center = new THREE.Vector3();
    const ahead = new THREE.Vector3();
    const fadeTop = undergroundCfg.shadowFadeTop ?? SHADOW_FADE_TOP;
    const fadeBottom = undergroundCfg.shadowFadeBottom ?? SHADOW_FADE_BOTTOM;

    light.shadow.autoUpdate = false;
    let currentLevel = null;
    let texel = (presets.high.extent * 2) / presets.high.mapSize;
    let tickCount = 0;
    let hasRenderedOnce = false;
    let wasCulled = true;

    const applyPreset = (level) => {
        currentLevel = level;
        const preset = presets[level] ?? presets.high;
        if (preset.interval === 0) {
            light.shadow.intensity = 0;
            light.shadow.needsUpdate = false;
            return preset;
        }

        const cam = light.shadow.camera;
        if (cam.right !== preset.extent) {
            cam.left = -preset.extent;
            cam.right = preset.extent;
            cam.top = preset.extent;
            cam.bottom = -preset.extent;
            cam.updateProjectionMatrix();
        }
        if (light.shadow.mapSize.width !== preset.mapSize || light.shadow.mapSize.height !== preset.mapSize) {
            light.shadow.mapSize.set(preset.mapSize, preset.mapSize);
            if (light.shadow.map) {
                light.shadow.map.dispose();
                light.shadow.map = null;
            }
            if (light.shadow.mapPass) {
                light.shadow.mapPass.dispose();
                light.shadow.mapPass = null;
            }
        }
        texel = (preset.extent * 2) / preset.mapSize;
        tickCount = 0;
        return preset;
    };

    applyPreset(getShadowQuality());

    return (playerPos) => {
        const level = getShadowQuality();
        const preset = level !== currentLevel
            ? applyPreset(level)
            : (presets[currentLevel] ?? presets.high);

        if (preset.interval === 0) {
            light.shadow.intensity = 0;
            light.shadow.needsUpdate = false;
            wasCulled = true;
            return;
        }

        const fade = isUndergroundArea?.()
            ? 0
            : THREE.MathUtils.clamp((depthY(playerPos) - fadeBottom) / (fadeTop - fadeBottom), 0, 1); // AIMOD: use MAP.depthY
        light.shadow.intensity = fade;
        if (fade <= 0) {
            wasCulled = true;
            if (!hasRenderedOnce) {
                hasRenderedOnce = true;
                light.shadow.needsUpdate = true; // initialize shadow map once even if starting underground
            }
            return;
        }

        if (wasCulled) {
            wasCulled = false;
            tickCount = 0;
        }

        const shouldRedraw = (tickCount % preset.interval) === 0;
        tickCount += 1;
        if (!shouldRedraw) return;

        center.copy(playerPos);
        // AIGEN: prompt: shadows reach farther where the camera looks, because nobody sees the ones behind it
        if (SHADOW_AHEAD && game?.camera?.root) {
            game.camera.root.getWorldDirection(ahead).setY(0);
            center.addScaledVector(ahead, preset.extent * SHADOW_AHEAD);
        }
        const r = center.dot(right);
        const u = center.dot(up);
        center.addScaledVector(right, Math.round(r / texel) * texel - r);
        center.addScaledVector(up, Math.round(u / texel) * texel - u);
        light.target.position.copy(center);
        light.position.copy(center).add(SUN_OFFSET);
        hasRenderedOnce = true;
        light.shadow.needsUpdate = true;
    };
}

// #AI GEN - Prompt: shift underground dimming below A1/A2 outdoor elevations (min -15.33) so Forest and City stay fully lit until entering the lift/Lower Kingdom
const DIM_TOP = -16.0;
const DIM_BOTTOM = -24.0;

function markerWorldPos(markersData, name, offset = [0, 0, 0]) {
    const m = findMapMarker(markersData, name);
    if (!m?.position) return null;
    return new THREE.Vector3(
        m.position[0] + (offset[0] ?? 0),
        m.position[1] + (offset[1] ?? 0),
        m.position[2] + (offset[2] ?? 0)
    );
}

/** #AI GEN - Prompt: Blend Surface, Underground, and Boss Arena lighting, fog, and RenderManager bloom/vignette uniforms smoothly without recompiling shaders or rebuilding EffectPass */
/** AIMOD
 * prompt: blend surface fog density toward the active area's fogDensity over ~2s before boss zones, and read underground dimming thresholds from mapDef
 */
function createAtmosphereController({ zones, scene, ambient, hemi, sun, markersData, undergroundCfg = {}, getCurrentArea = null, depthY = (p) => p.y }) {
    const surf = SURFACE_NIGHT; // AIMOD: + the map's own night
    const { underground: under } = zones; // AIMOD: the moods of the active map
    const dimTop = undergroundCfg.dimTop ?? DIM_TOP;
    const dimBottom = undergroundCfg.dimBottom ?? DIM_BOTTOM;
    const zoneColors = {
        surfFog: colorFromHex(surf.fogColor),
        underFog: colorFromHex(under.fogColor),
        surfSky: colorFromHex(surf.hemiSkyColor),
        underSky: colorFromHex(under.hemiSkyColor),
        surfGround: colorFromHex(surf.hemiGroundColor),
        underGround: colorFromHex(under.hemiGroundColor),
        surfSun: colorFromHex(surf.sunColor),
        underSun: colorFromHex(under.sunColor),
    };

    const bossZones = [zones.bossGeron, zones.bossKing]
        .map((cfg) => {
            const pos = markerWorldPos(markersData, cfg.marker);
            if (!pos) return null;
            return {
                cfg,
                pos,
                fog: colorFromHex(cfg.fogColor),
                sky: colorFromHex(cfg.hemiSkyColor),
                ground: colorFromHex(cfg.hemiGroundColor),
                sun: colorFromHex(cfg.sunColor),
            };
        })
        .filter(Boolean);

    const tmpFog = new THREE.Color();
    const tmpSky = new THREE.Color();
    const tmpGround = new THREE.Color();
    const tmpSun = new THREE.Color();
    let blendedAreaFog = null;
    let lastTime = performance.now() * 0.001;

    return (playerPos) => {
        const now = performance.now() * 0.001;
        const dt = Math.min(Math.max(now - lastTime, 0.001), 0.1);
        lastTime = now;

        const area = getCurrentArea?.();
        const targetAreaFog = area?.fogDensity ?? surf.fogDensity;
        if (blendedAreaFog === null) {
            blendedAreaFog = targetAreaFog;
        } else {
            blendedAreaFog = THREE.MathUtils.lerp(blendedAreaFog, targetAreaFog, 1 - Math.exp(-dt * 1.5));
        }

        const underT = area?.underground
            ? 1
            : THREE.MathUtils.clamp((dimTop - depthY(playerPos)) / (dimTop - dimBottom), 0, 1); // AIMOD: use MAP.depthY

        let ambientIntensity = THREE.MathUtils.lerp(surf.ambientIntensity, under.ambientIntensity, underT);
        let hemiIntensity = THREE.MathUtils.lerp(surf.hemiIntensity, under.hemiIntensity, underT);
        let sunIntensity = THREE.MathUtils.lerp(surf.sunIntensity, under.sunIntensity, underT);
        let fogDensity = THREE.MathUtils.lerp(blendedAreaFog, under.fogDensity, underT);
        let bloomIntensity = THREE.MathUtils.lerp(surf.bloomIntensity, under.bloomIntensity, underT);
        let vignetteOffset = THREE.MathUtils.lerp(surf.vignetteOffset, under.vignetteOffset, underT);
        let vignetteDarkness = THREE.MathUtils.lerp(surf.vignetteDarkness, under.vignetteDarkness, underT);

        tmpFog.lerpColors(zoneColors.surfFog, zoneColors.underFog, underT);
        tmpSky.lerpColors(zoneColors.surfSky, zoneColors.underSky, underT);
        tmpGround.lerpColors(zoneColors.surfGround, zoneColors.underGround, underT);
        tmpSun.lerpColors(zoneColors.surfSun, zoneColors.underSun, underT);

        for (const bz of bossZones) {
            const dist = playerPos.distanceTo(bz.pos);
            if (dist >= bz.cfg.outerRadius) continue;
            const w = THREE.MathUtils.clamp(
                (bz.cfg.outerRadius - dist) / Math.max(bz.cfg.outerRadius - bz.cfg.innerRadius, 0.001),
                0,
                1
            );
            ambientIntensity = THREE.MathUtils.lerp(ambientIntensity, bz.cfg.ambientIntensity, w);
            hemiIntensity = THREE.MathUtils.lerp(hemiIntensity, bz.cfg.hemiIntensity, w);
            sunIntensity = THREE.MathUtils.lerp(sunIntensity, bz.cfg.sunIntensity, w);
            fogDensity = THREE.MathUtils.lerp(fogDensity, bz.cfg.fogDensity, w);
            bloomIntensity = THREE.MathUtils.lerp(bloomIntensity, bz.cfg.bloomIntensity, w);
            vignetteOffset = THREE.MathUtils.lerp(vignetteOffset, bz.cfg.vignetteOffset, w);
            vignetteDarkness = THREE.MathUtils.lerp(vignetteDarkness, bz.cfg.vignetteDarkness, w);
            tmpFog.lerp(bz.fog, w);
            tmpSky.lerp(bz.sky, w);
            tmpGround.lerp(bz.ground, w);
            tmpSun.lerp(bz.sun, w);
        }

        ambient.intensity = ambientIntensity;
        hemi.intensity = hemiIntensity;
        hemi.color.copy(tmpSky);
        hemi.groundColor.copy(tmpGround);
        sun.intensity = sunIntensity;
        sun.color.copy(tmpSun);

        if (scene.root.fog) {
            scene.root.fog.color.copy(tmpFog);
            scene.root.fog.density = fogDensity;
        }
        if (scene.root.background?.isColor) {
            scene.root.background.copy(tmpFog);
        }
        // AIGEN: prompt: the skybox: no sky underground. The ashen ending sets its own over this
        if (scene.sky) {
            scene.sky.amount = 1 - underT;
            scene.sky.tint.set(NIGHT_SKY.tint);
        }

        const bloom = game?.Render?.getEffect?.("bloom");
        if (bloom) bloom.intensity = bloomIntensity;
        const vignette = game?.Render?.getEffect?.("vignette");
        if (vignette) {
            vignette.offset = vignetteOffset;
            vignette.darkness = vignetteDarkness;
        }
    };
}

const POINT_LIGHT_POOL_SIZE = 8;
const BAKED_POINT_LIGHT_POOL_SIZE = 3; // AIGEN: smaller dynamic point-light pool when static world lamps are baked into lightmaps
const LIGHT_CULL_DIST = 32;
const LIGHT_FADE_START = 18;
const LIGHT_HYSTERESIS_METERS = 0.5; // AIMOD: smaller now that scores no longer swing with the camera
// AIGEN: a pooled light fades to zero over this many metres before a closer light takes its slot
const BUDGET_FADE_BAND = 3;
const LIGHT_FADE_SPEED = 3.0; // ~0.33s smooth fade-in/out
const VFX_CULL_DIST_SQ = 42 * 42;
const GLOW_FADE_START = 30;
const GLOW_CULL_DIST = 48;

/** #AI GEN - Prompt: Shared soft radial glow texture for zero-light-cost torch halos */
function createFlameGlowTexture() {
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0.0, "rgba(255, 235, 185, 0.95)");
    grad.addColorStop(0.25, "rgba(255, 165, 65, 0.65)");
    grad.addColorStop(0.6, "rgba(255, 95, 20, 0.18)");
    grad.addColorStop(1.0, "rgba(255, 60, 0, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
}

/** #AI GEN - Prompt: Pooled 8-light manager with camera-forward weighting, hysteresis, smooth fade-in/out swaps, VFX culling, and flame glow sprites */
/** AIMOD
 * prompt: lights must not switch when the camera turns; pick by distance and fade a light out before its slot is reused
 * `camera` is no longer read but stays in the signature so callers don't change.
 */
function createLightAndVfxManager(env, camera, lightSources, vfxEntries, glowEntries, poolSize = POINT_LIGHT_POOL_SIZE) {
    const slots = [];
    for (let i = 0; i < poolSize; i++) {
        slots.push({
            light: env.addPointLight(0xff8833, 0, new THREE.Vector3(0, -999, 0), 16, 1.8, false),
            src: null,
            pendingSrc: null,
            blend: 0,
            targetBlend: 0,
        });
    }

    const activeSet = new Set();
    const desiredSet = new Set();
    const candidates = [];
    let lastTime = performance.now() * 0.001;

    return (playerPos) => {
        const now = performance.now() * 0.001;
        const dt = Math.min(Math.max(now - lastTime, 0.001), 0.1);
        lastTime = now;

        activeSet.clear();
        for (let i = 0; i < poolSize; i++) {
            if (slots[i].src) activeSet.add(slots[i].src);
        }

        // AIMOD: score by distance only (with hysteresis), so turning the camera never reassigns lights
        candidates.length = 0;
        for (let i = 0; i < lightSources.length; i++) {
            const src = lightSources[i];
            const dist = src.pos.distanceTo(playerPos);
            const cullDist = Math.max(LIGHT_CULL_DIST, src.distance * 1.55);
            if (dist >= cullDist) continue;

            let score = dist;
            if (activeSet.has(src)) {
                score = Math.max(0, score - LIGHT_HYSTERESIS_METERS);
            }
            candidates.push({ src, dist, score });
        }

        candidates.sort((a, b) => a.score - b.score);

        // AIGEN: distance of the closest light left out of the pool. Lit slots fade to zero as they
        // approach it, so a slot is already dark when a closer light takes it over.
        let budgetCutoff = Infinity;
        for (let i = poolSize; i < candidates.length; i++) {
            budgetCutoff = Math.min(budgetCutoff, candidates[i].dist);
        }
        // A lit light keeps its slot until it is this much farther than the closest unpicked one.
        budgetCutoff += LIGHT_HYSTERESIS_METERS;

        desiredSet.clear();
        const desiredList = [];
        const pickCount = Math.min(poolSize, candidates.length);
        for (let i = 0; i < pickCount; i++) {
            desiredSet.add(candidates[i].src);
            desiredList.push(candidates[i].src);
        }

        // Keep currently active sources that remain in desiredList
        const claimed = new Set();
        for (let i = 0; i < poolSize; i++) {
            const slot = slots[i];
            if (slot.src && desiredSet.has(slot.src)) {
                slot.pendingSrc = null;
                slot.targetBlend = 1;
                claimed.add(slot.src);
            }
        }

        // Build list of newly desired sources that need a slot
        const unassigned = [];
        for (let i = 0; i < desiredList.length; i++) {
            const src = desiredList[i];
            if (!claimed.has(src)) unassigned.push(src);
        }

        // Assign unassigned sources to empty slots first, then queue fade-out swaps
        let uIdx = 0;
        for (let i = 0; i < poolSize; i++) {
            const slot = slots[i];
            if (slot.src) continue;
            if (uIdx < unassigned.length) {
                slot.src = unassigned[uIdx++];
                slot.pendingSrc = null;
                slot.blend = 0;
                slot.targetBlend = 1;
            } else {
                slot.pendingSrc = null;
                slot.targetBlend = 0;
            }
        }

        for (let i = 0; i < poolSize; i++) {
            const slot = slots[i];
            if (!slot.src || desiredSet.has(slot.src)) continue;
            slot.pendingSrc = uIdx < unassigned.length ? unassigned[uIdx++] : null;
            slot.targetBlend = 0;
        }

        // Step smooth fade & apply flicker
        const fadeStep = dt * LIGHT_FADE_SPEED;
        for (let i = 0; i < poolSize; i++) {
            const slot = slots[i];
            if (slot.blend < slot.targetBlend) {
                slot.blend = Math.min(slot.targetBlend, slot.blend + fadeStep);
            } else if (slot.blend > slot.targetBlend) {
                slot.blend = Math.max(slot.targetBlend, slot.blend - fadeStep);
            }

            if (slot.targetBlend === 0 && slot.blend <= 0.01) {
                slot.src = slot.pendingSrc;
                slot.pendingSrc = null;
                slot.targetBlend = slot.src ? 1 : 0;
            }

            const light = slot.light;
            const src = slot.src;
            if (!src || slot.blend <= 0.005) {
                light.intensity = 0;
                continue;
            }

            const dist = src.pos.distanceTo(playerPos);
            const fadeStart = Math.max(LIGHT_FADE_START, src.distance * 1.1);
            const cullDist = Math.max(LIGHT_CULL_DIST, src.distance * 1.55);
            const rawFade = dist <= fadeStart
                ? 1
                : THREE.MathUtils.clamp((cullDist - dist) / Math.max(cullDist - fadeStart, 0.001), 0, 1);
            const distFade = rawFade * rawFade * (3 - 2 * rawFade);
            // AIGEN: budget fade, see budgetCutoff above
            const rawBudget = THREE.MathUtils.clamp((budgetCutoff - dist) / BUDGET_FADE_BAND, 0, 1);
            const budgetFade = rawBudget * rawBudget * (3 - 2 * rawBudget);
            const amp = src.flickerAmp ?? 0.08;
            const flicker = src.flicker
                ? 1 + Math.sin(now * 7.5 + src.phase) * amp + Math.sin(now * 13.0 + src.phase * 1.7) * (amp * 0.5)
                : 1;

            light.position.copy(src.pos);
            light.color.copy(src.color);
            light.distance = src.distance;
            light.decay = src.decay;
            light.intensity = src.intensity * distFade * budgetFade * slot.blend * flicker; // AIMOD: add budgetFade
        }

        // Distance-cull particle emitters
        for (let i = 0; i < vfxEntries.length; i++) {
            const entry = vfxEntries[i];
            const active = entry.pos.distanceToSquared(playerPos) <= VFX_CULL_DIST_SQ;
            entry.emitter.enabled = active;
            if (entry.emitter.root) entry.emitter.root.visible = active;
        }

        // Update cheap additive glow sprites with smooth distance fade
        for (let i = 0; i < glowEntries.length; i++) {
            const g = glowEntries[i];
            const dist = g.pos.distanceTo(playerPos);
            const visible = dist < GLOW_CULL_DIST;
            g.sprite.visible = visible;
            if (!visible) continue;
            const glowFade = dist <= GLOW_FADE_START
                ? 1
                : THREE.MathUtils.clamp((GLOW_CULL_DIST - dist) / (GLOW_CULL_DIST - GLOW_FADE_START), 0, 1);
            const flicker = 1 + Math.sin(now * 8.2 + g.phase) * 0.1 + Math.sin(now * 14.5 + g.phase * 1.3) * 0.05;
            const s = g.baseScale * flicker;
            g.sprite.scale.set(s, s, 1);
            g.material.opacity = g.baseOpacity * glowFade * (0.9 + Math.sin(now * 6.4 + g.phase) * 0.1);
        }
    };
}

/** AIGEN
 * prompt: every LIGHT_ marker of the new map becomes a lamp: "fire" burns, flickers and crackles, "warm" and "blue" only glow
 * Works for all areas by itself. MAP_LIGHTS in MapFires.js has the colours and strengths.
 */
function lightMapFromMarkers(scene, markersData, rawLightSources) {
    const markers = Object.values(markersData.markers).flat().filter((marker) => marker?.category === "light" && Array.isArray(marker.position));
    for (const [root, isHere] of [[scene.surfaceVisualRoot, (at) => MAP.areaAt(at) !== "lower"], [scene.lowerVisualRoot, (at) => MAP.areaAt(at) === "lower"]]) {
        const flames = root.children.flatMap((bundle) => bundle.userData.flames ?? []);
        // AIGEN: prompt: coals, pots and falling leaves
        const props = (kind) => root.children.flatMap((bundle) => bundle.userData.props?.[kind] ?? []);
        const fires = [...findFires(markers.filter(({ position: [x, y, z] }) => isHere({ x, y, z })), flames), ...findCoals(props("coals")), ...findPots(props("pots"))];
        const trees = props("trees");
        if (trees.length > 0) {
            const leaves = new FallingLeaves(trees, root);
            scene.onExit.push(() => leaves.dispose());
        }
        if (fires.length === 0) continue;
        const burning = new MapFires(fires, root);
        scene.flameGlows.push(burning.mesh, ...burning.coals); // the ashen ending puts them out
        scene.onExit.push(() => burning.dispose());
        scene.mapFires.push(...fires);
    }
    scene.mapFires.forEach(({ look, lamp, burns, big, foot }, i) => {
        if (burns && !big) scene.torchAudioPositions.push(foot);
        if (!lamp) return;
        rawLightSources.push({
            pos: lamp,
            color: colorFromHex(look.color),
            intensity: look.intensity,
            distance: look.distance,
            decay: 1.6,
            flicker: look.flicker,
            phase: i * 1.7,
        });
    });
}

/** #AI GEN - Prompt: Place static lantern_post.glb props, cloned Lower Kingdom sconces & chandeliers, distance-culled torchFlame emitters, glow sprites, pooled PointLights, and Fog Gate mist walls */
async function populateWorldAtmosphereVFX(scene, env, camera, markersData, propTemplates = {}, mapDef = MAP) { // AIMOD: + mapDef, for its own fog gates and lamps
    const rawLightSources = [];
    scene.mapFires = []; // AIGEN
    const vfxEntries = [];
    const glowEntries = [];
    const torchLightColor = new THREE.Color(0xff7722);
    const glowTexture = createFlameGlowTexture();
    const { accents = [], torches = [], braziers = [] } = mapDef.lamps; // AIGEN

    function addFlameGlow(pos, baseScale = 0.9, baseOpacity = 0.62, phase = 0) {
        const material = new THREE.SpriteMaterial({
            map: glowTexture,
            color: 0xffaa44,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            transparent: true,
            opacity: baseOpacity,
        });
        const sprite = new THREE.Sprite(material);
        sprite.position.copy(pos);
        sprite.scale.set(baseScale, baseScale, 1);
        scene.root.add(sprite);
        scene.flameGlows.push(sprite);
        glowEntries.push({ sprite, material, pos, baseScale, baseOpacity, phase });
    }

    for (const lightCfg of accents) {
        const pos = lightCfg.position
            ? new THREE.Vector3(...lightCfg.position)
            : markerWorldPos(markersData, lightCfg.marker, lightCfg.offset);
        if (!pos) continue;
        rawLightSources.push({
            pos,
            color: colorFromHex(lightCfg.color),
            intensity: lightCfg.intensity,
            distance: lightCfg.distance,
            decay: lightCfg.decay ?? 1.6,
            flicker: false,
            phase: 0,
        });
    }

    scene.vfxEmitters = [];
    scene.torchPosts = [];
    scene.flameGlows = [];
    scene.torchAudioPositions = [];
    const flameLocal = new THREE.Vector3(...TORCH_POST_FLAME_LOCAL);
    const upAxis = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i < torches.length; i++) {
        const torchCfg = torches[i];
        const basePos = markerWorldPos(markersData, torchCfg.marker, torchCfg.offset);
        if (!basePos) continue;
        const yaw = torchCfg.yaw ?? 0;

        const post = await game.Assets.instantiate(TORCH_POST_ASSET);
        post.position.copy(basePos);
        post.rotation.y = yaw;
        post.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
        post.updateMatrix();
        post.matrixAutoUpdate = false; // static prop, never needs per-frame transform updates
        scene.root.add(post);
        scene.torchPosts.push(post);

        const flamePos = flameLocal.clone().applyAxisAngle(upAxis, yaw).add(basePos);
        const emitter = torchFlame(scene, flamePos, {
            light: false,
            maxParticles: 32,
            rate: 24,
            spawnRadius: 0.03,
            size: 0.13,
        });
        scene.vfxEmitters.push(emitter);
        vfxEntries.push({ emitter, pos: flamePos });
        scene.torchAudioPositions.push(flamePos);
        addFlameGlow(flamePos, 0.85, 0.58, i * 1.9);

        if (torchCfg.light !== false) {
            rawLightSources.push({
                pos: flamePos,
                color: torchLightColor,
                intensity: torchCfg.lightIntensity ?? 8.5,
                distance: torchCfg.lightDistance ?? 14,
                decay: 1.7,
                flicker: true,
                phase: i * 1.7,
            });
        }
    }

    // #AI GEN - Prompt: spawn runtime-cloned wall sconces (reusing A03_L05_WallSconce_01) replacing plain corridor marks
    const sconceFlameLocal = new THREE.Vector3(0.28, 0.4, 0);
    const lowerPropParent = scene.lowerVisualRoot ?? scene.root;
    if (propTemplates.wallSconce) {
        for (let i = 0; i < WORLD_CLONED_WALL_SCONCES.length; i++) {
            const cfg = WORLD_CLONED_WALL_SCONCES[i];
            const basePos = new THREE.Vector3(...cfg.position);
            const yaw = cfg.yaw ?? 0;
            const sconce = propTemplates.wallSconce.clone();
            sconce.position.copy(basePos);
            sconce.rotation.y = yaw;
            sconce.updateMatrix();
            sconce.matrixAutoUpdate = false;
            lowerPropParent.add(sconce);

            const flamePos = sconceFlameLocal.clone().applyAxisAngle(upAxis, yaw).add(basePos);
            const emitter = torchFlame(scene, flamePos, {
                light: false,
                maxParticles: 26,
                rate: 20,
                spawnRadius: 0.04,
                size: 0.15,
            });
            scene.vfxEmitters.push(emitter);
            vfxEntries.push({ emitter, pos: flamePos });
            scene.torchAudioPositions.push(flamePos);
            addFlameGlow(flamePos, 0.86, 0.62, (i + 13) * 1.6);

            if (cfg.light !== false) {
                rawLightSources.push({
                    pos: flamePos,
                    color: cfg.lightColor !== undefined ? colorFromHex(cfg.lightColor) : torchLightColor,
                    intensity: cfg.lightIntensity ?? 11.5,
                    distance: cfg.lightDistance ?? 17,
                    decay: cfg.lightDecay ?? 1.65,
                    flicker: true,
                    flickerAmp: cfg.flickerAmp ?? 0.08,
                    phase: (i + 19) * 1.4,
                });
            }
        }
    }

    // #AI GEN - Prompt: spawn runtime-cloned stone arch ribs & corner rubble props along long Lower Kingdom connectors
    if (propTemplates.corridorArch) {
        for (const cfg of WORLD_CLONED_CORRIDOR_ARCHES) {
            const arch = propTemplates.corridorArch.clone();
            arch.position.set(...cfg.position);
            arch.rotation.y = cfg.yaw ?? 0;
            if (cfg.scale) arch.scale.set(...cfg.scale);
            arch.updateMatrix();
            arch.matrixAutoUpdate = false;
            lowerPropParent.add(arch);
        }
    }
    for (const cfg of WORLD_CLONED_CORRIDOR_PROPS) {
        const tpl = propTemplates[cfg.template];
        if (!tpl) continue;
        const prop = tpl.clone();
        prop.position.set(...cfg.position);
        prop.rotation.y = cfg.yaw ?? 0;
        if (cfg.scale) prop.scale.set(...cfg.scale);
        prop.updateMatrix();
        prop.matrixAutoUpdate = false;
        lowerPropParent.add(prop);
    }

    // #AI GEN - Prompt: spawn runtime-cloned chandeliers (reusing A03_L09_Prop_Chandelier) flush to ceilings in L06/L07/L08/L10
    if (propTemplates.chandelier) {
        for (let i = 0; i < WORLD_CLONED_CHANDELIERS.length; i++) {
            const cfg = WORLD_CLONED_CHANDELIERS[i];
            const basePos = new THREE.Vector3(...cfg.position);
            const chand = propTemplates.chandelier.clone();
            chand.position.copy(basePos);
            chand.updateMatrix();
            chand.matrixAutoUpdate = false;
            lowerPropParent.add(chand);

            const lightPos = new THREE.Vector3(basePos.x, basePos.y + (cfg.lightOffsetY ?? -2.95), basePos.z);
            addFlameGlow(lightPos, 1.85, 0.42, (i + 29) * 1.1);
            rawLightSources.push({
                pos: lightPos,
                color: colorFromHex(cfg.color ?? 0xffab5e),
                intensity: cfg.intensity ?? 15.0,
                distance: cfg.distance ?? 26,
                decay: cfg.decay ?? 1.45,
                flicker: true,
                phase: (i + 31) * 0.9,
            });
        }
    }

    // #AI GEN - Prompt: attach distance-culled torchFlame emitters, additive glow sprites & pooled PointLights onto baked braziers and Lower Kingdom wall sconces/torches/brackets
    for (let i = 0; i < braziers.length; i++) {
        const brazierCfg = braziers[i];
        const pos = new THREE.Vector3(...brazierCfg.position);
        const emitter = torchFlame(scene, pos, {
            light: false,
            maxParticles: brazierCfg.maxParticles ?? 48,
            rate: brazierCfg.rate ?? 34,
            spawnRadius: brazierCfg.spawnRadius ?? 0.18,
            size: brazierCfg.size ?? 0.26,
        });
        scene.vfxEmitters.push(emitter);
        vfxEntries.push({ emitter, pos });
        scene.torchAudioPositions.push(pos);
        const glowScale = (brazierCfg.size ?? 0.26) >= 0.24 ? 1.28 : 0.84;
        addFlameGlow(pos, glowScale, 0.62, (i + 5) * 1.5);

        if (brazierCfg.light !== false) {
            rawLightSources.push({
                pos,
                color: torchLightColor,
                intensity: brazierCfg.lightIntensity ?? 11.0,
                distance: brazierCfg.lightDistance ?? 18,
                decay: 1.6,
                flicker: true,
                phase: (i + 7) * 1.3,
            });
        }
    }

    // AIMOD: prompt 1: Spawn animated octagonal water surface and four spring streams at WATER_C05_FOUNTAIN
    // prompt 2: match Forest moonlit sky reflection, tighter basin radius (2.28m), and aligned stream splash radius (1.55m)
    scene.waterSurfaces = [];
    const fountainMarker = findMapMarker(markersData, "WATER_C05_FOUNTAIN");
    if (fountainMarker?.position) {
        const fountainPos = new THREE.Vector3(...fountainMarker.position);
        scene.waterSurfaces.push(fountainWater(scene, fountainPos, {
            circumradius: 2.28,
            skyColor: env.fog?.color?.getHex?.() ?? 0x355078,
        }));
        const springEmitters = fountainSprings(scene, fountainPos, {
            spoutRadius: 1.01,
            spoutHeight: 1.02,
            splashRadius: 1.55,
        });
        for (const emitter of springEmitters) {
            scene.vfxEmitters.push(emitter);
            vfxEntries.push({ emitter, pos: fountainPos });
        }
    }

    if (MAP.isV2) {
        lightMapFromMarkers(scene, markersData, rawLightSources); // AIGEN: prompt: fires and lamps of the new map come from its markers
        if (mapDef.ready?.includes("town")) populateTownAtmosphere(scene, vfxEntries); // AIGEN: prompt: add chimney smoke and market dust when Kingdom Town is ready
    }

    scene.fogGates = {};
    for (const gateCfg of mapDef.fogGates) {
        const marker = findMapMarker(markersData, gateCfg.marker);
        if (!marker?.position) continue;
        if (gateCfg.opensAfter && isBossDefeated(gateCfg.opensAfter)) continue; // AIGEN: already open
        if (gateCfg.opensAfterEnemy && isOpened(gateCfg.opensAfterEnemy)) continue; // AIGEN: he is dead already
        const yaw = (marker.rotationY ?? 0) + (gateCfg.yawOffset ?? 0);
        // AIMOD: FogGate wraps the fog wall and adds a collider and the push-through interaction
        scene.fogGates[gateCfg.marker] = new FogGate(scene, {
            id: gateCfg.marker,
            position: marker.position,
            width: gateCfg.width,
            height: gateCfg.height,
            yaw,
            color: gateCfg.color,
            opacity: gateCfg.opacity,
            speed: gateCfg.speed,
            arched: gateCfg.arched,
            entrySide: gateCfg.entrySide ?? 1, // AIGEN: one way
            opensAfter: gateCfg.opensAfter, // AIGEN
            opensAfterEnemy: gateCfg.opensAfterEnemy, // AIGEN
        });
    }

    const poolSize = scene.hasBakedLightmaps ? BAKED_POINT_LIGHT_POOL_SIZE : POINT_LIGHT_POOL_SIZE;
    return createLightAndVfxManager(env, camera, rawLightSources, vfxEntries, glowEntries, poolSize);
}

/** AIGEN
 * prompt: the tutorial messages of the active map, at their markers, without those of an area whose files haven't arrived
 */
function placeTutorials(scene, mapDef) {
    return mapDef.tutorials.flatMap((entry) => {
        const place = placeEntry(scene, mapDef, entry);
        return place ? [{ ...entry, position: place.position.toArray() }] : [];
    });
}

export async function createWorldScene(mapDef = MAP) {
    const visAreas = mapDef.visibilityAreas ?? mapDef.areas; // AIMOD: both maps have them
    if (visAreas?.length) validateMapDefinition({ ...mapDef, areas: visAreas });
    const markersData = await loadMapMarkers(mapDef);
    const envCfg = markersData?.recommendedEnvironment ?? {};
    const zones = mapDef.atmosphereZones; // AIGEN
    const surf = SURFACE_NIGHT; // AIMOD: + the map's own night
    const fogCfg = envCfg.fog ?? { color: surf.fogColor, density: surf.fogDensity };
    const fogColor = new THREE.Color(fogCfg.color ?? surf.fogColor);

    // Cap high-DPI pixel ratio to keep fill-rate smooth on large scenes
    setPixelRatioCap(1.5); // AIMOD: cap pixel ratio through GraphicsQuality so resolution setting is preserved

    const camera = new GameCamera();
    camera.root.far = mapDef.cameraFar ?? envCfg.cameraFar ?? 500;
    camera.root.updateProjectionMatrix();
    camera.root.position.set(0, 3, 7);
    camera.lookAt(Vector3(0, 0.5, 0));

    const env = new Environment()
        .setBackground(fogColor.clone())
        .setExpFog(fogColor, fogCfg.density ?? surf.fogDensity);
    const ambient = env.addAmbientLight(surf.ambientColor ?? 0xd8e2f0, surf.ambientIntensity);
    // #AI GEN - Prompt: add HemisphereLight for sky/ground contrast alongside directional sun
    const hemi = env.addHemisphereLight(surf.hemiSkyColor, surf.hemiGroundColor, surf.hemiIntensity);
    // AIMOD: shadow area is 70 m around the player with a 220 m depth range, set up for createShadowFollower()
    const sun = env.addDirectionalLight(surf.sunColor, surf.sunIntensity, SUN_OFFSET, {
        castShadow: true,
        mapSize: SHADOW_MAP_SIZE,
        extent: SHADOW_EXTENT,
        far: 220,
        bias: -0.00025,
    });
    sun.shadow.normalBias = 0.08; // removes the striped shadow acne on sloped ground

    const scene = new GameScene("world", camera, env);
    scene.onExit.push(() => setPixelRatioCap()); // AIGEN: restore default pixel ratio cap when leaving the world scene
    scene.markers = markersData;
    scene.getMarker = (name) => findMapMarker(markersData, name);
    // AIGEN: prompt: contact shadows. Before the light effects, which would be darkened too
    if (MAP.moon) {
        scene.contactShadows = new ContactShadows();
        scene.onExit.push(() => scene.contactShadows.dispose());
    }
    // AIGEN: prompt: a skybox for the world, with the moon where the light comes from
    scene.sky = await SkyDome.load(SKIES.night, { ...NIGHT_SKY, toward: MOON_TOWARD, fog: env.fog.color, moon: MAP.moon?.color, moonSize: MAP.moon?.size });
    if (scene.sky) {
        scene.root.add(scene.sky.root);
        scene.onExit.push(() => scene.sky.dispose());
        // AIGEN: prompt: rays in real time from the moon in the sky
        if (MAP.moon) {
            const rays = new MoonRays({ sky: scene.sky, toward: MOON_TOWARD, strength: MAP.moon.rays });
            scene.onExit.push(() => rays.dispose());
            // AIGEN: prompt: volumetric moonlight that shows in every direction
            scene.volumetricLight = new VolumetricLight({ light: sun, sky: scene.sky, toward: SUN_OFFSET, strength: MAP.moon.air });
            scene.onExit.push(() => scene.volumetricLight.dispose());
        }
    }
    scene.killPlaneY = mapDef.killPlaneY ?? -70; // AIMOD: read kill plane from map definition

    let areaController = null;
    let propBatches = null;
    let messageGround = null; // AIGEN
    const propTemplates = {};
    if (mapDef.bundles) { // AIGEN: v2 area bundle loader (surface group holds forest/town/castle; lower holds lower)
        const readySet = new Set(mapDef.ready ?? []);
        scene.surfaceVisualRoot = new THREE.Group();
        scene.surfaceVisualRoot.name = "surface_root";
        scene.root.add(scene.surfaceVisualRoot);
        scene.lowerVisualRoot = new THREE.Group();
        scene.lowerVisualRoot.name = "lower_root";
        scene.root.add(scene.lowerVisualRoot);
        const loaded = new Map(); // AIGEN
        for (const bundle of mapDef.bundles) {
            if (!readySet.has(bundle.id)) continue;
            const parent = bundle.group === "lower" ? scene.lowerVisualRoot : scene.surfaceVisualRoot;
            const fullGroup = await addMapBundle(scene, bundle.id, bundle.visual, bundle.collider, { parent, lightmaps: bundle.lightmaps });
            const farGroup = bundle.far ? await loadFarModel(bundle.id, bundle.far, parent) : null; // AIGEN
            loaded.set(bundle.id, { fullGroup, farGroup }); // AIGEN
        }
        // AIGEN: prompt: moving water, mist and fireflies over it, a tint for every area, and a moonlit edge on characters
        if (MAP.moon) {
            const waters = scene.mapWaters = [];
            scene.surfaceVisualRoot.traverse((child) => { if (child.isMesh && isWater(child)) waters.push(child); });
            for (const water of waters) makeWaterFlow(water, env.fog.color);
            const mist = scene.waterMist = new WaterMist(scene.surfaceVisualRoot, { parent: scene.surfaceVisualRoot, ...MAP.mist });
            // AIGEN: prompt: add low cold water mist over Geron arena fountain matching Forest WaterMist without fireflies
            const fountainMistMarker = findMapMarker(markersData, "WATER_C05_FOUNTAIN");
            if (fountainMistMarker?.position && mist?.clouds) {
                const fp = new THREE.Vector3(...fountainMistMarker.position);
                mist.clouds.push({
                    at: new THREE.Vector3(fp.x, fp.y + 0.32, fp.z),
                    size: new THREE.Vector3(3.6, 0.9, 3.6),
                    thick: 0.14,
                    big: false,
                });
            }
            scene.waterSplashes = new WaterSplashes(waters, { parent: scene.surfaceVisualRoot }); // AIGEN: prompt: steps in the shallow river and the ponds splash
            scene.areaGrading = new AreaGrading({ looks: MAP.looks, areaAt: MAP.areaAt });
            rim.uRimToward.value.copy(SUN_OFFSET);
            scene.onExit.push(() => {
                mist.dispose();
                scene.waterSplashes.dispose();
                scene.areaGrading.dispose();
                for (const water of waters) water.material.dispose();
                rim.uRimAmount.value = 0;
            });
        }
        // AIGEN: prompt: draw each area in full, far or not at all, depending on where the player is
        areaController = createAreaSwitcher(scene, mapDef, visAreas.map((def) => ({ def, fullGroup: null, farGroup: null, ...loaded.get(def.id) })));
        const fullGroups = [...loaded.values()].map((entry) => entry.fullGroup).filter(Boolean);
        scene.areaGroups = [...loaded.values()].flatMap((entry) => [entry.fullGroup, entry.farGroup]).filter(Boolean);
        messageGround = fullGroups; // the far models are only roughly as high as the ground
        scene.isOnSoil = createSoilCheck(scene.root.getObjectByName(SOIL_COLLIDER)?.parent);
    } else {
        if (visAreas?.length) {
            areaController = await loadSurfaceAreas(scene, mapDef); // AIGEN: load split base + areas + far proxy models
            scene.surfaceVisualRoot = areaController.surfaceRoot;
        } else {
            scene.surfaceVisualRoot = await addMapBundle(scene, "surface", mapDef.surfaceVisual, mapDef.surfaceCollider);
        }
        propBatches = await loadPropBatches(mapDef.surfaceInstances, scene.surfaceVisualRoot); // AIGEN: instanced props with distance LOD
        if (propBatches) {
            scene.onExit.push(() => propBatches.dispose());
        }
        scene.isOnSoil = createSoilCheck(scene.root.getObjectByName(SOIL_COLLIDER)?.parent); // AIGEN: for the footstep sounds
        scene.lowerVisualRoot = await addMapBundle(scene, "lower", mapDef.lowerVisual, mapDef.lowerCollider, {
            skipNames: mapDef.useMvpTemplates !== false ? LOWER_HIDDEN_MAP_NODES : null,
            extractTemplates: mapDef.useMvpTemplates !== false ? {
                wallSconce: { nodeName: "A03_L05_WallSconce_01", anchorMode: "westWall" },
                chandelier: { nodeName: "A03_L09_Prop_Chandelier", anchorMode: "ceiling" },
                corridorArch: { nodeName: "DET_B_L10_ThresholdArch_01", anchorMode: "ceiling" },
                rubbleLarge: { nodeName: "ENV_RUBBLE_L08_01", anchorMode: "floor" },
                rubbleSmall: { nodeName: "ENV_RUBBLE_L08_02", anchorMode: "floor" },
            } : null,
            templatesOut: propTemplates,
        });
    }

    scene.mechanisms = await createWorldMechanisms(scene, mapDef); // AIMOD: from the tables of the map definition
    scene.ladders = await createWorldLadders(scene, mapDef.ladderModels); // AIMOD: load optional ladder model GLBs and attach by marker

    const updateLightsAndVfx = await populateWorldAtmosphereVFX(scene, env, camera, markersData, propTemplates, mapDef);

    const worldMemorySites = ["MEMORY_1", "MEMORY_C02_01", "MEMORY_ECHO_L06", "MEMORY_SEALED_WING"] // AIMOD: + the Sealed Wing, only on the new map
        .map((name) => markerWorldPos(markersData, name))
        .filter(Boolean);
    scene.worldMemories = new WorldMemories(scene, worldMemorySites);

    const fountainAudioPos = markerWorldPos(markersData, "WATER_C05_FOUNTAIN", [0, 1.0, 0]);
    const updateAmbientAudio = createWorldAmbientAudio(scene, {
        torchPositions: scene.torchAudioPositions,
        fountainPosition: fountainAudioPos,
    });
    
    // AIGEN: prompt: crackling campfires, the river, the waterfalls and the ravine can be heard
    if (MAP.isV2) {
        const ofKind = (kind) => scene.mapWaters.filter((mesh) => mesh.userData.water === kind);
        scene.placeSounds = createPlaceSounds(scene.root, {
            campfire: scene.mapFires.filter(({ big }) => big).map(({ foot }) => foot),
            forge: scene.mapFires.filter(({ bed }) => bed).map(({ foot }) => foot),
            pot: scene.mapFires.filter(({ pot }) => pot).map(({ foot }) => foot),
            river: spotsAlong(ofKind("river")),
            waterfall: ofKind("fall").map((mesh) => new THREE.Box3().setFromObject(mesh)).map((box) => box.getCenter(new THREE.Vector3()).setY(box.min.y + 1)),
            ravine: spotsAlong(ofKind("ravine"), 14),
            wind: mapDef.ready?.includes("town") ? TOWN_WIND_SPOTS : [], // AIGEN: prompt: subtle wind along Kingdom Town's Silent Stretch
        });
        scene.onExit.push(() => scene.placeSounds.dispose());
    }

    const depthY = mapDef.depthY ?? ((pos) => (pos ? pos.y : 0)); // AIGEN: map-aware underground depth
    scene.areaAmbience = createAreaAmbience({ 
        geronPos: markerWorldPos(markersData, zones.bossGeron.marker), // AIMOD
        campPos: markerWorldPos(markersData, "REST_MEMORY_ECHO_F05"), // AIGEN
        finalPos: markerWorldPos(markersData, zones.bossKing.marker), // AIGEN
        depthY, // AIGEN
        forestTownX: mapDef.forestTownX, // AIGEN
        radii: mapDef.ambienceRadii, // AIGEN
    });
    scene.areaBanner = new AreaBanner(mapDef.areas); // AIMOD: pass active map's area banner boxes
    scene.tutorialMessages = new TutorialMessages(scene, messageGround ?? [scene.surfaceVisualRoot].filter(Boolean), placeTutorials(scene, mapDef)); // AIMOD: from the active map

    // AIMOD: area and underground visibility now run inside updateShadowTarget(focus) with the full 3D position;
    // keep updateLevelCulling as a no-op when areaController is active so existing callers don't change.
    const undergroundCfg = mapDef.underground ?? {};
    scene.updateLevelCulling = areaController
        ? () => {}
        : (posOrY) => {
            const y = typeof posOrY === "number" ? posOrY : depthY(posOrY); // AIMOD: accept full position for MAP.depthY
            if (scene.surfaceVisualRoot) {
                scene.surfaceVisualRoot.visible = y > (undergroundCfg.surfaceHideY ?? -30);
            }
            if (scene.lowerVisualRoot) {
                scene.lowerVisualRoot.visible = y < (undergroundCfg.lowerShowY ?? -18);
            }
        };
    if (!areaController) scene.updateLevelCulling(0);

    const getCurrentArea = () => areaController?.getCurrentArea?.() ?? null;
    const followShadows = createShadowFollower(
        sun,
        undergroundCfg,
        () => Boolean(getCurrentArea()?.underground),
        depthY,
        Boolean(scene.hasBakedLightmaps)
    );
    const updateAtmosphere = createAtmosphereController({
        zones,
        scene,
        ambient,
        hemi,
        sun,
        markersData,
        undergroundCfg,
        getCurrentArea,
        depthY,
    });
    const lodCamPos = new THREE.Vector3();
    const fadingProps = MAP.isV2 ? [scene.surfaceVisualRoot, scene.lowerVisualRoot].flatMap((root) => root.children.flatMap((bundle) => bundle.userData.fading ?? [])) : null; // AIGEN
    // AIGEN: called each frame from MainLoop with the player position
    scene.updateShadowTarget = (playerPos) => {
        areaController?.updateAreas(playerPos);
        followShadows(playerPos);
        scene.volumetricLight?.update(); // AIGEN
        // AIGEN: prompt: contact shadows, area tints and the moonlit edge, which needs the sky
        if (MAP.moon) {
            scene.contactShadows.update();
            scene.areaGrading?.update(playerPos);
            rim.uRimAmount.value = MAP.areaAt(playerPos) === "lower" ? 0 : MAP.rim;
        }
        if (propBatches) {
            const cam = game?.camera?.root ?? scene.camera?.root;
            if (cam) {
                cam.getWorldPosition(lodCamPos);
                propBatches.update(lodCamPos);
            } else {
                propBatches.update(playerPos);
            }
        }
        updateAtmosphere(playerPos);
        updateLightsAndVfx(playerPos);
        scene.worldMemories.update(playerPos);
        updateAmbientAudio(playerPos);
        scene.placeSounds?.update(playerPos); // AIGEN
        if (fadingProps) { // AIGEN: prompt: props and enemies get see-through far away
            const cam = game?.camera?.root ?? scene.camera?.root;
            if (cam) updateDistanceFade(fadingProps, scene.enemies, cam);
        }
        scene.areaAmbience.update(playerPos); 
        updateAreaReverb(playerPos); // AIGEN: the Lower Kingdom echoes
    };

    return scene;
}
