/** AIGEN
 * prompt: Epilogue Scene (E01 — Ruined Mnelum Castle) for the Verdant (True) Ending credits-roll diorama
 * - Loads public/models/map/epilogue_e01.glb (non-playable static diorama, zero colliders/navmesh)
 * - Replaces placeholder low-poly far-forest cones with GPU-instanced main-map trees from public/models/map/epilogue_trees.glb
 * - Applies Option 1 Stylized Painterly textures (warm hand-painted limestone + upward-facing moss, painterly meadow grass + warm
 *   sandy-earth pool shoreline, calm rippling teal water with soft edge fade, and 1-draw-call swaying foreground grass tufts)
 * - Golden hour morning lighting, sky gradient dome with in-frame sun glow, light valley mist, and 1-draw-call golden dust motes
 * - Exposes scene.epilogueAnchors and scene.attachOrin() for Lead's resting Orin pose and GavMS's Verdant ending handoff
 */
import * as THREE from "three";
import GameScene from "../../Engine/GameObjects/Scene/GameScene.js";
import Environment from "../../Engine/GameObjects/Scene/Environment.js";
import GameCamera from "../../Engine/GameObjects/3D/GameCamera.js";
import { Vector3 } from "../../Engine/Util/Math.js";
import { applyGroundOffset } from "../../Engine/Util/ThreeHelpers.js";
import { game } from "../scripts/Game.js";

export const EPILOGUE_ASSETS = Object.freeze({
    visualUrl: "/models/map/epilogue_e01.glb",
    treesUrl: "/models/map/epilogue_trees.glb",
    orinUrl: "/models/Orin/Orin.glb",
    orinPoseUrl: "/cutscenes/ending_verdant/player.glb",
    swordUrl: "/models/Items/Straightsword/Straightsword.glb",
    shieldUrl: "/models/Items/Shield/Kite Shield.glb",
    textures: Object.freeze({
        stoneColor: "/textures/epilogue/painterly_limestone_color.jpg",
        stoneBump: "/textures/epilogue/painterly_limestone_bump.jpg",
        grassColor: "/textures/epilogue/painterly_grass_color.jpg",
        earthColor: "/textures/epilogue/painterly_earth_color.jpg",
    }),
});

// Match-cut layout aligned with ending_verdant SHOT_05 final seated frame (frame 922, hfov 54.432 -> vfov 32.3°):
// Orin seated in shallow pool FG left-center, kite shield & planted sword FG right-center in water, 2 broken columns behind pool, boulder-choked arch far right
export const EPILOGUE_MARKERS = Object.freeze({
    heroSlabOrigin: Object.freeze([-0.6, 0.0, -3.2]),
    orinSeat: Object.freeze([0.60, 0.08, 1.35]),
    bladeShield: Object.freeze([0.16, 0.08, 2.19]),
    camStart: Object.freeze([-3.24, 0.92, 1.15]),
    camTarget: Object.freeze([8.76, 1.12, 0.65]),
});

// Exact ending_verdant SHOT_05 final-frame seated pose & gear transforms (from shots.json frame 922 + stage.js ENDING.gear)
const CUTSCENE_FINAL_POSE = Object.freeze({
    rigYaw: 0.9599, // aligns cutscene camera forward onto +X
    orinHeight: 1.8,
    clipTime: 30.73,
    clipScale: 0.32556,
    orinQuat: Object.freeze([0, -1, 0, 0]),
    swordHandPos: Object.freeze([-0.8118, 0.9023, 0.3386]),
    swordHandQuat: Object.freeze([-0.74485, 0.06926, 0.07829, 0.65899]),
    swordAttachPos: Object.freeze([-0.01, 0.18, 0.05]),
    swordAttachRot: Object.freeze([-Math.PI / 2, 0, 0]),
    swordAttachScale: Object.freeze([0.95, 0.29, 0.46]),
    shieldHandPos: Object.freeze([-0.9484, 0.4252, 0.1163]),
    shieldHandQuat: Object.freeze([0.51292, 0.60291, -0.48674, 0.36947]),
    shieldAttachPos: Object.freeze([0.14, 0.084, 0.105]),
    shieldAttachRot: Object.freeze([-Math.PI / 2, Math.PI / 2, 0]),
    shieldAttachScale: Object.freeze([0.3, 0.3, 0.3]),
});

const FOLIAGE_ALPHA_TEST = 0.22;

/** Deterministic seeded PRNG (Mulberry32) for repeatable foliage & tree placement */
function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function hash2(x, y, seed = 0) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function tileNoise(u, v, period, seed = 0) {
    const x = u * period;
    const y = v * period;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const x0 = ((ix % period) + period) % period;
    const y0 = ((iy % period) + period) % period;
    const x1 = (x0 + 1) % period;
    const y1 = (y0 + 1) % period;
    const a = hash2(x0, y0, seed);
    const b = hash2(x1, y0, seed);
    const c = hash2(x0, y1, seed);
    const d = hash2(x1, y1, seed);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

function tileFbm(u, v, basePeriod, octaves, seed = 0) {
    let sum = 0;
    let amp = 0.5;
    let norm = 0;
    let p = basePeriod;
    for (let o = 0; o < octaves; o++) {
        sum += amp * tileNoise(u, v, p, seed + o * 31);
        norm += amp;
        amp *= 0.5;
        p *= 2;
    }
    return sum / norm;
}

/** Seamless procedural normal map for calm shimmering morning pool ripples */
function createWaterRippleNormalMap() {
    const size = 256;
    const heights = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
            const u = x / size;
            const w1 = Math.sin((u * 3 + v * 2) * Math.PI * 2) * 0.32;
            const w2 = Math.cos((u * 5 - v * 4) * Math.PI * 2) * 0.22;
            const w3 = (tileFbm(u, v, 8, 3, 409) - 0.5) * 0.75;
            heights[y * size + x] = w1 + w2 + w3;
        }
    }
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(size, size);
    const strength = 2.1;
    for (let y = 0; y < size; y++) {
        const ym = (y - 1 + size) % size;
        const yp = (y + 1) % size;
        for (let x = 0; x < size; x++) {
            const xm = (x - 1 + size) % size;
            const xp = (x + 1) % size;
            const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
            const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
            const len = Math.hypot(dx, dy, 1.0);
            const idx = (y * size + x) * 4;
            img.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
            img.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
            img.data[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
            img.data[idx + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}

/** Loads the 512px seamless stylized painterly textures */
async function loadPainterlyTextures() {
    const loader = new THREE.TextureLoader();
    const loadTex = (url, isColor = true) => new Promise((resolve, reject) => {
        loader.load(
            url,
            (tex) => {
                tex.wrapS = THREE.RepeatWrapping;
                tex.wrapT = THREE.RepeatWrapping;
                tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
                tex.anisotropy = 4;
                tex.needsUpdate = true;
                resolve(tex);
            },
            undefined,
            reject
        );
    });

    const t = EPILOGUE_ASSETS.textures;
    const [stoneColor, stoneBump, grassColor, earthColor] = await Promise.all([
        loadTex(t.stoneColor, true),
        loadTex(t.stoneBump, false),
        loadTex(t.grassColor, true),
        loadTex(t.earthColor, true),
    ]);
    const waterNormal = createWaterRippleNormalMap();
    const all = [stoneColor, stoneBump, grassColor, earthColor, waterNormal];

    return {
        stoneColor,
        stoneBump,
        grassColor,
        earthColor,
        waterNormal,
        dispose() {
            for (const tex of all) tex.dispose();
        },
    };
}

/** Computes clean world-space box-projected UVs on untextured meshes */
function ensureBoxProjectedUVs(mesh, tileSize) {
    const geom = mesh.geometry;
    if (!geom || geom.attributes.uv || !geom.attributes.position) return;

    const pos = geom.attributes.position;
    let norm = geom.attributes.normal;
    if (!norm) {
        geom.computeVertexNormals();
        norm = geom.attributes.normal;
    }

    const uvArray = new Float32Array(pos.count * 2);
    const vPos = new THREE.Vector3();
    const vNorm = new THREE.Vector3();
    const normalMat = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
    const invTile = 1 / tileSize;

    for (let i = 0; i < pos.count; i++) {
        vPos.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
        vNorm.fromBufferAttribute(norm, i).applyMatrix3(normalMat).normalize();
        const ax = Math.abs(vNorm.x);
        const ay = Math.abs(vNorm.y);
        const az = Math.abs(vNorm.z);

        let u, v;
        if (ay >= ax && ay >= az) {
            u = vPos.x * invTile;
            v = vPos.z * invTile;
        } else if (ax >= ay && ax >= az) {
            u = vPos.z * invTile;
            v = vPos.y * invTile;
        } else {
            u = vPos.x * invTile;
            v = vPos.y * invTile;
        }
        uvArray[i * 2] = u;
        uvArray[i * 2 + 1] = v;
    }
    geom.setAttribute("uv", new THREE.BufferAttribute(uvArray, 2));
}

/** Adds gentle painterly olive-moss dusting on upward-facing stone tops + subtle ground-contact grounding */
function applyPainterlyStoneShader(mat) {
    if (mat.userData._epiloguePainterlyStone) return;
    mat.userData._epiloguePainterlyStone = true;
    mat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
            .replace(
                "#include <common>",
                "#include <common>\nvarying vec3 vEpWorldPos;\nvarying vec3 vEpWorldNorm;"
            )
            .replace(
                "#include <begin_vertex>",
                "#include <begin_vertex>\nvec4 epWp = modelMatrix * vec4(transformed, 1.0);\nvEpWorldPos = epWp.xyz;\nvEpWorldNorm = normalize(mat3(modelMatrix) * objectNormal);"
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                "#include <common>",
                "#include <common>\nvarying vec3 vEpWorldPos;\nvarying vec3 vEpWorldNorm;"
            )
            .replace(
                "#include <color_fragment>",
                `#include <color_fragment>
                float epN1 = sin(vEpWorldPos.x * 0.85 + vEpWorldPos.z * 0.72) * cos(vEpWorldPos.z * 0.95 - vEpWorldPos.x * 0.55);
                float epN2 = sin(vEpWorldPos.x * 2.4 - vEpWorldPos.z * 2.1 + vEpWorldPos.y * 1.4);
                float epPatch = clamp(0.5 + 0.34 * epN1 + 0.16 * epN2, 0.0, 1.0);
                // Soft painterly olive moss dusting on stone tops
                float epUp = smoothstep(0.60, 0.94, vEpWorldNorm.y);
                float epMoss = epUp * smoothstep(0.45, 0.82, epPatch) * 0.44;
                vec3 epMossCol = vec3(0.26, 0.34, 0.13);
                diffuseColor.rgb = mix(diffuseColor.rgb, epMossCol, epMoss);
                // Gentle earthy contact shading where stones meet the grass
                float epBaseDark = smoothstep(0.38, 0.0, vEpWorldPos.y) * 0.16;
                diffuseColor.rgb *= (1.0 - epBaseDark);`
            );
    };
    mat.customProgramCacheKey = () => "epilogue_painterly_stone_v1";
}

/** Blends painterly meadow grass with warm sandy-earth bank hugging the pool shore + sunlit golden sweeps */
function applyPainterlyGrassShader(mat, earthTex, poolCenterXZ, poolRadiusXZ) {
    if (mat.userData._epiloguePainterlyGrass) return;
    mat.userData._epiloguePainterlyGrass = true;
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uEarthMap = { value: earthTex };
        shader.uniforms.uPoolCenter = { value: poolCenterXZ.clone() };
        shader.uniforms.uPoolRadius = { value: poolRadiusXZ.clone() };
        shader.vertexShader = shader.vertexShader
            .replace(
                "#include <common>",
                "#include <common>\nvarying vec3 vEpGrassPos;"
            )
            .replace(
                "#include <begin_vertex>",
                "#include <begin_vertex>\nvEpGrassPos = (modelMatrix * vec4(transformed, 1.0)).xyz;"
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                "#include <common>",
                "#include <common>\nuniform sampler2D uEarthMap;\nuniform vec2 uPoolCenter;\nuniform vec2 uPoolRadius;\nvarying vec3 vEpGrassPos;"
            )
            .replace(
                "#include <map_fragment>",
                `#include <map_fragment>
                vec3 epEarth = texture2D(uEarthMap, vEpGrassPos.xz * 0.28).rgb;
                float gWave1 = sin(vEpGrassPos.x * 0.22 + vEpGrassPos.z * 0.17) * cos(vEpGrassPos.z * 0.25 - vEpGrassPos.x * 0.13);
                float gWave2 = sin(vEpGrassPos.x * 0.65 - vEpGrassPos.z * 0.58);
                float gSun = clamp(0.5 + 0.36 * gWave1 + 0.14 * gWave2, 0.0, 1.0);
                // Organic sandy-earth bank hugging the exact pool perimeter
                vec2 pNorm = (vEpGrassPos.xz - uPoolCenter) / max(uPoolRadius, vec2(0.5));
                float pNoise = (gWave2 * 0.12 + gWave1 * 0.08);
                float pDist = length(pNorm) + pNoise;
                float shoreBank = (1.0 - smoothstep(0.86, 1.32, pDist)) * 0.78;
                diffuseColor.rgb = mix(diffuseColor.rgb, epEarth * vec3(0.95, 0.90, 0.78), shoreBank);
                // Broad sunlit golden-olive vs shaded lush emerald meadow sweeps
                vec3 warmSun = vec3(1.12, 1.08, 0.86);
                vec3 coolShade = vec3(0.80, 0.90, 0.76);
                diffuseColor.rgb *= mix(coolShade, warmSun, gSun);`
            );
    };
    mat.customProgramCacheKey = () => "epilogue_painterly_grass_v1";
}

/** Soft translucent shoreline rim on the pool water so it blends naturally into the warm earthy bank */
function applyWaterShoreFade(mat, poolCenterXZ, poolRadiusXZ) {
    if (mat.userData._epilogueWaterShore) return;
    mat.userData._epilogueWaterShore = true;
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uPoolCenter = { value: poolCenterXZ.clone() };
        shader.uniforms.uPoolRadius = { value: poolRadiusXZ.clone() };
        shader.vertexShader = shader.vertexShader
            .replace(
                "#include <common>",
                "#include <common>\nvarying vec3 vEpWaterPos;"
            )
            .replace(
                "#include <begin_vertex>",
                "#include <begin_vertex>\nvEpWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;"
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                "#include <common>",
                "#include <common>\nuniform vec2 uPoolCenter;\nuniform vec2 uPoolRadius;\nvarying vec3 vEpWaterPos;"
            )
            .replace(
                "#include <opaque_fragment>",
                `vec2 wNorm = (vEpWaterPos.xz - uPoolCenter) / max(uPoolRadius, vec2(0.01));
                float wEdge = length(wNorm);
                float shoreFade = 1.0 - smoothstep(0.72, 1.04, wEdge);
                // Pale shallow rim transitioning to calm deeper teal center + warm golden morning sun reflection in front-right
                float sunBand = exp(-pow((vEpWaterPos.z - 2.35) * 0.85, 2.0)) * smoothstep(-1.5, 3.8, vEpWaterPos.x);
                vec3 warmReflect = vec3(1.0, 0.84, 0.56) * (0.28 * sunBand);
                outgoingLight = mix(outgoingLight * 1.16, outgoingLight * 0.86, clamp(1.0 - wEdge, 0.0, 1.0)) + warmReflect;
                diffuseColor.a *= (0.42 + 0.58 * shoreFade);
                #include <opaque_fragment>`
            );
    };
    mat.customProgramCacheKey = () => "epilogue_water_shore_v3";
}

/** Repositions E01 landmarks to match ending_verdant SHOT_05 final seated composition (match-cut epilogue) */
function applyMatchCutLayout(root) {
    const place = (namePart, fn) => {
        root.traverse((obj) => {
            if (obj.name && obj.name.includes(namePart) && obj.parent === root) {
                fn(obj);
                obj.updateMatrix();
            }
        });
    };

    // 1. Shift shallow pool forward under Orin's seated legs & kite shield/sword (matching SHOT_05 water floor)
    place("E01_POOL_WATER", (obj) => {
        obj.position.x -= 2.2;
        obj.position.y += 0.04;
        obj.position.z += 1.15;
    });

    // 2. Move ruined arch to far-right background (matching the boulder-choked archway on the right of SHOT_05)
    place("E01_RUINED_ARCH", (obj) => {
        obj.position.set(12.2, -0.05, 7.6);
        obj.rotation.set(0, -0.22, 0);
    });

    // 3. Pile collapse boulders inside/around the right-side archway mouth
    place("E01_COLLAPSE_DEBRIS", (obj) => {
        obj.position.set(9.6, 0.0, 10.6);
        obj.scale.setScalar(1.12);
    });

    // 4. Frame the 2 broken columns cleanly behind the pool (left-center behind Orin's helm & right-center behind sword/shield)
    place("E01_T02_BROKEN_COLUMNS", (obj) => {
        obj.position.set(5.4, 0.0, 1.35);
    });

    // 5. Move hero slab off to the far-left edge so Orin sits freely in the open shallow pool like SHOT_05
    place("E01_HERO_SLAB", (obj) => {
        obj.position.set(-0.6, 0.0, -3.2);
        obj.scale.set(0.85, 0.62, 0.85);
    });

    // 6. Hide fallen lantern bar & baked groundcover/flora groups cleanly so the meadow stays uncluttered
    place("E01_FALLEN_LANTERN", (obj) => { obj.visible = false; });
    place("E01_GROUNDCOVER", (obj) => { obj.visible = false; });
    place("E01_HERO_FLORA", (obj) => { obj.visible = false; });

    // 7. Frame distant ruined Mnelum Castle in the open left-center valley between the two broken columns
    place("E01_DISTANT_CASTLE_RUIN", (obj) => {
        obj.position.set(82.0, -1.2, -8.0);
    });

    // 8. Shift fallen pillar back-left so the foreground pool view stays wide open
    place("E01_FALLEN_PILLAR", (obj) => {
        obj.position.set(1.2, 0.0, -2.8);
    });
}

function prepareEpilogueVisual(root, textures) {
    applyMatchCutLayout(root);
    root.updateMatrixWorld(true);
    const terrainMeshes = [];
    const terraceMeshes = [];
    const styledMaterials = new Set();

    // First pass: measure exact pool bounds so grass bank & water shore fade align seamlessly
    let poolCenterXZ = new THREE.Vector2(4.4, 0.45);
    let poolRadiusXZ = new THREE.Vector2(3.4, 2.3);
    let poolBox = null;
    root.traverse((child) => {
        if (child.isMesh && child.name.includes("POOL_WATER")) {
            poolBox = new THREE.Box3().setFromObject(child);
            const c = new THREE.Vector3();
            const s = new THREE.Vector3();
            poolBox.getCenter(c);
            poolBox.getSize(s);
            poolCenterXZ.set(c.x, c.z);
            poolRadiusXZ.set(Math.max(s.x * 0.5, 1.0), Math.max(s.z * 0.5, 1.0));
        }
    });

    root.traverse((child) => {
        if (!child.isMesh || !child.material) return;

        // Hide placeholder far-forest cones & baked groundcover/flora (replaced with instanced main-map forest trees & foliage)
        if (
            child.name.includes("FAR_FOREST") ||
            child.name.includes("GROUNDCOVER") ||
            child.name.includes("HERO_FLORA")
        ) {
            child.visible = false;
            return;
        }

        const isTerrain = child.name.includes("TERRAIN");
        const isTerrace = child.name.includes("TERRACE_BASE") || child.name.includes("HERO_DAIS");
        const isWater = child.name.includes("POOL_WATER");

        if (isTerrain) terrainMeshes.push(child);
        if (isTerrace) terraceMeshes.push(child);

        // Box-project UVs on untextured stone, terrace, terrain, and water meshes
        if (isWater) {
            ensureBoxProjectedUVs(child, 3.0);
        } else if (isTerrain) {
            ensureBoxProjectedUVs(child, 7.5);
        } else if (isTerrace) {
            ensureBoxProjectedUVs(child, 3.2);
        } else {
            ensureBoxProjectedUVs(child, 3.0);
        }

        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of materials) {
            if (styledMaterials.has(mat)) continue;
            styledMaterials.add(mat);

            const name = mat.name || "";

            if (isWater || name.includes("WATER")) {
                mat.color.setHex(0x5b8d95);
                mat.transparent = true;
                mat.opacity = 0.80;
                mat.roughness = 0.08;
                mat.metalness = 0.18;
                mat.normalMap = textures.waterNormal;
                mat.normalScale = new THREE.Vector2(0.28, 0.28);
                mat.depthWrite = false;
                applyWaterShoreFade(mat, poolCenterXZ, poolRadiusXZ);
                mat.needsUpdate = true;
                continue;
            }

            if (name === "MAT_CASTLE_STONE" || name === "MAT_FOREST_STONE") {
                mat.map = textures.stoneColor;
                mat.bumpMap = textures.stoneBump;
                mat.bumpScale = name === "MAT_FOREST_STONE" ? 0.055 : 0.042;
                mat.roughness = 0.87;
                if (name === "MAT_CASTLE_STONE") {
                    mat.color.setRGB(0.92, 0.90, 0.85);
                } else {
                    mat.color.setRGB(0.84, 0.82, 0.78);
                }
                applyPainterlyStoneShader(mat);
                mat.needsUpdate = true;
                continue;
            }

            if (name === "MAT_MOSS" || name === "MAT_VERDANT_GRASS" || name === "MAT_FAR_HILLS") {
                mat.map = textures.grassColor;
                mat.roughness = 0.94;
                if (name === "MAT_FAR_HILLS") {
                    mat.color.setRGB(0.90, 0.96, 0.84);
                } else {
                    mat.color.setRGB(0.94, 0.95, 0.88);
                    applyPainterlyGrassShader(mat, textures.earthColor, poolCenterXZ, poolRadiusXZ);
                }
                mat.needsUpdate = true;
                continue;
            }

            if (mat.transparent && mat.map && mat.opacity >= 1) {
                mat.transparent = false;
                mat.depthWrite = true;
                mat.alphaTest = FOLIAGE_ALPHA_TEST;
                mat.needsUpdate = true;
            }
        }

        child.castShadow = !isWater && !isTerrain;
        child.receiveShadow = !isWater;
        child.matrixAutoUpdate = false;
        child.updateMatrix();
    });
    root.matrixAutoUpdate = false;
    root.updateMatrix();
    return { root, terrainMeshes, terraceMeshes, poolCenterXZ, poolRadiusXZ };
}

/** Instanced main-map forest grass, ferns & wildflowers placed cleanly on open moss (strictly avoiding all rocks & pool) */
function buildForestGroundFoliage(treesRoot, terraceMeshes, poolCenterXZ, poolRadiusXZ, rockExclusions = []) {
    const group = new THREE.Group();
    group.name = "EpilogueForestGroundFoliage";
    const empty = { group, dispose() {} };
    if (!terraceMeshes.length) return empty;

    // Use only clean green forest ferns (no flowers or mixed purple/orange plants)
    const targetNames = new Set(["Fern_1"]);
    const prototypes = new Map();
    treesRoot.updateMatrixWorld(true);
    treesRoot.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry || !obj.material) return;
        let key = null;
        let cur = obj;
        while (cur) {
            if (targetNames.has(cur.name)) {
                key = cur.name;
                break;
            }
            cur = cur.parent;
        }
        if (!key) return;
        const mat = obj.material;
        mat.transparent = false;
        mat.alphaTest = 0.45;
        mat.depthWrite = true;
        mat.side = THREE.DoubleSide;
        mat.needsUpdate = true;
        if (!prototypes.has(key)) prototypes.set(key, []);
        prototypes.get(key).push({ geometry: obj.geometry, material: mat });
    });
    if (!prototypes.size) return empty;

    const raycaster = new THREE.Raycaster();
    const downDir = new THREE.Vector3(0, -1, 0);
    const rayOrigin = new THREE.Vector3();
    const rng = makeRng(9097);

    const placements = {
        Fern_1: [],
    };
    const placedXZ = [];

    for (let i = 0; i < 650 && placedXZ.length < 44; i++) {
        const x = -1.4 + rng() * 11.4;
        const z = -5.6 + rng() * 11.0;

        // Skip inside the pool & immediate wet shore
        const pd = Math.hypot((x - poolCenterXZ.x) / (poolRadiusXZ.x * 1.18), (z - poolCenterXZ.y) / (poolRadiusXZ.y * 1.18));
        if (pd < 1.08) continue;

        // Keep Orin, leaning boulder, shield & sword cleanly unobstructed
        if (Math.hypot(x - EPILOGUE_MARKERS.orinSeat[0], z - EPILOGUE_MARKERS.orinSeat[2]) < 1.35) continue;
        if (Math.hypot(x - EPILOGUE_MARKERS.bladeShield[0], z - EPILOGUE_MARKERS.bladeShield[2]) < 1.05) continue;

        // Keep clear of every cave-in, pool, leaning & foreground boulder so nothing clips
        let hitsRock = false;
        for (const rock of rockExclusions) {
            if (Math.hypot(x - rock.x, z - rock.z) < rock.r + 0.48) {
                hitsRock = true;
                break;
            }
        }
        if (hitsRock) continue;

        // Avoid clumping on top of another fern
        let tooClose = false;
        for (const prev of placedXZ) {
            if (Math.hypot(x - prev[0], z - prev[1]) < 0.62) {
                tooClose = true;
                break;
            }
        }
        if (tooClose) continue;

        rayOrigin.set(x, 4.0, z);
        raycaster.set(rayOrigin, downDir);
        const hits = raycaster.intersectObjects(terraceMeshes, false);
        if (!hits.length) continue;
        const y = hits[0].point.y;
        // Only place on flat mossy terrace ground (never on raised flagstones or wall bases)
        if (y < -0.14 || y > 0.20) continue;

        placements.Fern_1.push({
            x,
            y: y - 0.02,
            z,
            rotY: rng() * Math.PI * 2,
            scale: 0.22 + rng() * 0.16,
        });
        placedXZ.push([x, z]);
    }

    const dummy = new THREE.Object3D();
    const instancedMeshes = [];
    for (const [type, list] of Object.entries(placements)) {
        const parts = prototypes.get(type);
        if (!parts || !list.length) continue;
        for (const part of parts) {
            const im = new THREE.InstancedMesh(part.geometry, part.material, list.length);
            im.castShadow = false;
            im.receiveShadow = true;
            for (let i = 0; i < list.length; i++) {
                const p = list[i];
                dummy.position.set(p.x, p.y, p.z);
                dummy.rotation.set(0, p.rotY, 0);
                dummy.scale.setScalar(p.scale);
                dummy.updateMatrix();
                im.setMatrixAt(i, dummy.matrix);
            }
            im.instanceMatrix.needsUpdate = true;
            group.add(im);
            instancedMeshes.push(im);
        }
    }

    return {
        group,
        dispose() {
            for (const im of instancedMeshes) im.dispose();
        },
    };
}

/** Collects primitive sub-meshes for each tree prototype inside epilogue_trees.glb */
function extractTreePrototypes(treesRoot) {
    const groups = new Map();
    treesRoot.updateMatrixWorld(true);
    treesRoot.traverse((obj) => {
        if (!obj.isMesh || !obj.geometry || !obj.material) return;
        let key = null;
        let cur = obj;
        while (cur) {
            if (cur.name === "LOD_Stylized_Pine" || cur.name === "LIB_R_Pine_2" || cur.name === "LIB_R_CommonTree_3") {
                key = cur.name;
                break;
            }
            cur = cur.parent;
        }
        if (!key) return;
        const mat = obj.material;
        if (mat.name && mat.name.includes("Leaves")) {
            mat.transparent = false;
            mat.alphaTest = FOLIAGE_ALPHA_TEST;
            mat.depthWrite = true;
            mat.side = THREE.DoubleSide;
            mat.needsUpdate = true;
        }
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ geometry: obj.geometry, material: mat });
    });
    return groups;
}

/** Spawns GPU-instanced main-map trees flush onto all E01_TERRAIN sub-meshes across the hills */
function buildInstancedMainMapForest(treesRoot, terrainMeshes) {
    const forestGroup = new THREE.Group();
    forestGroup.name = "EpilogueMainMapForest";
    const prototypes = extractTreePrototypes(treesRoot);
    if (!prototypes.size || !terrainMeshes.length) return { group: forestGroup, dispose() {} };

    const raycaster = new THREE.Raycaster();
    const downDir = new THREE.Vector3(0, -1, 0);
    const rayOrigin = new THREE.Vector3();

    const sampleGroundY = (x, z) => {
        rayOrigin.set(x, 60, z);
        raycaster.set(rayOrigin, downDir);
        const hits = raycaster.intersectObjects(terrainMeshes, false);
        return hits.length ? hits[0].point.y : null;
    };

    const rng = makeRng(20261226);
    const placements = {
        LOD_Stylized_Pine: [],
        LIB_R_Pine_2: [],
        LIB_R_CommonTree_3: [],
    };

    // 1. Midground framing trees (left behind arch & right past parapet)
    const framingSpecs = [
        { type: "LIB_R_CommonTree_3", x: 15.5, z: -13.5, scale: 1.0 },
        { type: "LIB_R_Pine_2", x: 19.0, z: -17.0, scale: 1.12 },
        { type: "LIB_R_CommonTree_3", x: 22.5, z: 14.5, scale: 0.96 },
        { type: "LIB_R_Pine_2", x: 27.0, z: 18.5, scale: 1.08 },
        { type: "LIB_R_Pine_2", x: 31.0, z: -20.0, scale: 1.15 },
    ];
    for (const s of framingSpecs) {
        const y = sampleGroundY(s.x, s.z);
        if (y !== null && placements[s.type]) {
            placements[s.type].push({ x: s.x, y: y - 0.15, z: s.z, scale: s.scale, rotY: rng() * Math.PI * 2 });
        }
    }

    // 2. Rolling hill treeline focused inside the camera frustum corridor using 100% full-detail trees (no coarse LOD_Stylized_Pine)
    // Keep a clear sightline around E01_DISTANT_CASTLE_RUIN at Three.js (82, -1.2, -12)
    const castleX = 82.0;
    const castleZ = -12.0;
    let attempts = 0;
    const targetCount = 92;
    let placed = 0;
    while (placed < targetCount && attempts < 700) {
        attempts++;
        const x = 28 + rng() * 80;
        const z = -42 + rng() * 64;

        const dCastle = Math.hypot(x - castleX, z - castleZ);
        if (dCastle < 14.5) continue;
        if (x > 42 && x < 78 && z > -18 && z < -4) continue;

        const y = sampleGroundY(x, z);
        if (y === null || y < -10.5) continue;

        const type = rng() < 0.65 ? "LIB_R_Pine_2" : "LIB_R_CommonTree_3";
        const baseScale = type === "LIB_R_Pine_2"
            ? 0.98 + rng() * 0.48
            : 0.92 + rng() * 0.44;
        placements[type].push({
            x,
            y: y - 0.2,
            z,
            scale: baseScale,
            rotY: rng() * Math.PI * 2,
        });
        placed++;
    }

    const dummy = new THREE.Object3D();
    const instancedMeshes = [];

    for (const [type, list] of Object.entries(placements)) {
        const parts = prototypes.get(type);
        if (!parts || !list.length) continue;
        for (const part of parts) {
            const im = new THREE.InstancedMesh(part.geometry, part.material, list.length);
            im.castShadow = false;
            im.receiveShadow = false;
            im.frustumCulled = false;
            for (let i = 0; i < list.length; i++) {
                const p = list[i];
                dummy.position.set(p.x, p.y, p.z);
                dummy.rotation.set(0, p.rotY, 0);
                dummy.scale.setScalar(p.scale);
                dummy.updateMatrix();
                im.setMatrixAt(i, dummy.matrix);
            }
            im.instanceMatrix.needsUpdate = true;
            forestGroup.add(im);
            instancedMeshes.push(im);
        }
    }

    return {
        group: forestGroup,
        dispose() {
            for (const im of instancedMeshes) im.dispose();
        },
    };
}

/** Crisp golden-hour morning sky dome with visible warm sun glow in the upper-right of the camera frame */
function createMorningSkyDome(skySunDir) {
    const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
            uTopColor: { value: new THREE.Color(0x6ba2d6) },
            uMidColor: { value: new THREE.Color(0xb8d4e8) },
            uHorizonColor: { value: new THREE.Color(0xf7dfaa) },
            uGroundColor: { value: new THREE.Color(0xc5d2b5) },
            uSunColor: { value: new THREE.Color(0xfff1c4) },
            uSunDir: { value: skySunDir.clone().normalize() },
        },
        vertexShader: /* glsl */`
            varying vec3 vWorldDir;
            void main() {
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                vWorldDir = normalize(worldPos.xyz);
                gl_Position = projectionMatrix * viewMatrix * worldPos;
            }
        `,
        fragmentShader: /* glsl */`
            uniform vec3 uTopColor;
            uniform vec3 uMidColor;
            uniform vec3 uHorizonColor;
            uniform vec3 uGroundColor;
            uniform vec3 uSunColor;
            uniform vec3 uSunDir;
            varying vec3 vWorldDir;
            void main() {
                vec3 dir = normalize(vWorldDir);
                float h = dir.y;
                vec3 col;
                if (h >= 0.0) {
                    vec3 lower = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.24, h));
                    col = mix(lower, uTopColor, smoothstep(0.20, 0.72, h));
                } else {
                    col = mix(uHorizonColor, uGroundColor, clamp(-h * 3.2, 0.0, 1.0));
                }
                float sunAmt = max(dot(dir, uSunDir), 0.0);
                col += uSunColor * (pow(sunAmt, 7.0) * 0.34 + pow(sunAmt, 42.0) * 0.42 + pow(sunAmt, 240.0) * 1.15);
                gl_FragColor = vec4(col, 1.0);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
            }
        `,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 24, 16), skyMat);
    dome.name = "EpilogueMorningSky";
    dome.frustumCulled = false;
    return dome;
}

/** Lightweight 1-draw-call golden morning dust motes drifting across the ruined terrace */
function createMorningMotes(count = 48) {
    const anchors = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
        anchors[i * 3 + 0] = THREE.MathUtils.lerp(-2.5, 11.5, Math.random());
        anchors[i * 3 + 1] = THREE.MathUtils.lerp(0.45, 3.8, Math.random());
        anchors[i * 3 + 2] = THREE.MathUtils.lerp(-6.0, 5.0, Math.random());
        seeds[i * 4 + 0] = Math.random();
        seeds[i * 4 + 1] = Math.random();
        seeds[i * 4 + 2] = Math.random();
        seeds[i * 4 + 3] = Math.random();
    }

    const plane = new THREE.PlaneGeometry(1, 1);
    const geom = new THREE.InstancedBufferGeometry();
    geom.index = plane.index;
    geom.setAttribute("position", plane.attributes.position);
    geom.setAttribute("aAnchor", new THREE.InstancedBufferAttribute(anchors, 3));
    geom.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 4));
    geom.instanceCount = count;

    const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(0xffe6a3) },
        },
        vertexShader: /* glsl */`
            attribute vec3 aAnchor;
            attribute vec4 aSeed;
            uniform float uTime;
            varying vec2 vUv2;
            varying float vAlpha;
            void main() {
                float phase = aSeed.x * 6.2832;
                float age = fract(uTime * (0.045 + aSeed.y * 0.04) + aSeed.z);
                vec3 pos = aAnchor + vec3(
                    sin(uTime * 0.35 + phase) * 0.45,
                    (age - 0.5) * 1.4,
                    cos(uTime * 0.28 + phase) * 0.45
                );
                float size = 0.045 + aSeed.w * 0.055;
                vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
                mvPosition.xy += position.xy * size;
                gl_Position = projectionMatrix * mvPosition;
                vUv2 = position.xy * 2.0;
                vAlpha = sin(age * 3.1416) * (0.35 + 0.35 * sin(uTime * 1.4 + phase));
            }
        `,
        fragmentShader: /* glsl */`
            uniform vec3 uColor;
            varying vec2 vUv2;
            varying float vAlpha;
            void main() {
                float d = length(vUv2);
                if (d > 1.0) discard;
                float glow = (1.0 - d * d) * (1.0 - d * d);
                gl_FragColor = vec4(uColor * glow * vAlpha, glow * vAlpha);
            }
        `,
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = "EpilogueMorningMotes";
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return { mesh, mat };
}

/** Creates a faceted low-poly boulder BufferGeometry with deterministic organic displacement */
function createFacetedBoulderGeometry(radius, detail, seed, scaleVec = [1, 1, 1]) {
    const raw = new THREE.DodecahedronGeometry(radius, detail);
    const geom = raw.index ? raw.toNonIndexed() : raw;
    if (geom !== raw) raw.dispose();
    const pos = geom.attributes.position;
    const [sx, sy, sz] = scaleVec;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const len = Math.hypot(x, y, z) || 1;
        const nx = x / len;
        const ny = y / len;
        const nz = z / len;
        const n1 = Math.sin(nx * 3.7 + seed * 1.3) * Math.cos(ny * 4.1 - seed * 0.9);
        const n2 = Math.sin(nz * 5.3 + ny * 2.9 + seed * 2.1);
        const disp = 1.0 + n1 * 0.14 + n2 * 0.08;
        // Gently flatten underside so boulders sit naturally in rubble/water
        const flatY = ny < -0.35 ? 0.84 : 1.0;
        pos.setXYZ(i, x * disp * sx, y * disp * sy * flatY, z * disp * sz);
    }
    geom.computeVertexNormals();
    return geom;
}

/** Procedural alpha-cutout hanging ivy/vine cluster texture for overgrown ceiling & arch ruins */
function createHangingVineTexture() {
    const w = 128;
    const h = 256;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    const rng = makeRng(7741);

    // Draw 5 slender trailing stems with painterly olive/emerald leaf clusters
    const stems = [0.22, 0.38, 0.52, 0.68, 0.82];
    for (let s = 0; s < stems.length; s++) {
        let cx = stems[s] * w;
        const maxY = h * (0.58 + rng() * 0.38);
        ctx.strokeStyle = "#3b4b1e";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        const pts = [];
        for (let y = 0; y <= maxY; y += 10) {
            cx += (rng() - 0.5) * 6.5;
            pts.push([cx, y]);
            ctx.lineTo(cx, y);
        }
        ctx.stroke();

        for (const [px, py] of pts) {
            const density = py < h * 0.25 ? 3 : 2;
            for (let k = 0; k < density; k++) {
                const lx = px + (rng() - 0.5) * 14;
                const ly = py + (rng() - 0.5) * 8;
                const rx = 4.5 + rng() * 5.0;
                const ry = 2.8 + rng() * 3.5;
                const rot = (rng() - 0.5) * 1.4;
                const palette = ["#3e541c", "#526d24", "#69842e", "#2f4116", "#7c9438"];
                ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
                ctx.save();
                ctx.translate(lx, ly);
                ctx.rotate(rot);
                ctx.beginPath();
                ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
}

/**
 * Builds Option 1 (Overgrown Cave-In) ruins around the match-cut diorama:
 * - Chokes the right archway with massive mossy boulders + dark cavern backing + right masonry wall wing
 * - Adds fractured left-center & right broken ceiling overhangs with supporting pillar, gnarled roots & hanging vines
 * - Scatters half-submerged pool boulders, back-rim fallen slabs, and foreground framing stones
 * - Projects soft diagonal golden morning sunbeam shafts through the breached ceiling gap
 */
function buildOvergrownCaveIn(visualRoot, textures) {
    const group = new THREE.Group();
    group.name = "EpilogueOvergrownCaveIn";
    const geometries = [];
    const materials = [];
    const extraTextures = [];

    const trackGeom = (g) => { geometries.push(g); return g; };
    const trackMat = (m) => { materials.push(m); return m; };

    // Shared painterly limestone material (matching E01 stone + upward moss shader)
    const stoneMat = trackMat(new THREE.MeshStandardMaterial({
        color: new THREE.Color(0.88, 0.85, 0.79),
        map: textures.stoneColor,
        bumpMap: textures.stoneBump,
        bumpScale: 0.048,
        roughness: 0.88,
        metalness: 0.02,
    }));
    applyPainterlyStoneShader(stoneMat);

    // Warm earthy-brown mossy cave-in boulder material (echoing ending_verdant's collapsed tunnel rocks)
    const caveBoulderMat = trackMat(new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x887052),
        map: textures.earthColor,
        bumpMap: textures.stoneBump,
        bumpScale: 0.06,
        roughness: 0.90,
        metalness: 0.02,
        flatShading: true,
    }));
    applyPainterlyStoneShader(caveBoulderMat);

    // Lighter warm-grey weathered cobble material for foreground & pool stones
    const mossyRockMat = trackMat(new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x887c6a),
        map: textures.stoneColor,
        bumpMap: textures.stoneBump,
        bumpScale: 0.045,
        roughness: 0.90,
        metalness: 0.02,
        flatShading: true,
    }));
    applyPainterlyStoneShader(mossyRockMat);

    // Dark bark material for gnarled hanging roots
    const rootMat = trackMat(new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x473524),
        roughness: 0.95,
        metalness: 0.0,
    }));

    // Hanging vine alpha-cutout material with gentle wind sway
    const vineTex = createHangingVineTexture();
    extraTextures.push(vineTex);
    const vineUniforms = { uTime: { value: 0 } };
    const vineMat = trackMat(new THREE.MeshLambertMaterial({
        map: vineTex,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
    }));
    vineMat.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = vineUniforms.uTime;
        shader.vertexShader = shader.vertexShader
            .replace("#include <common>", "#include <common>\nuniform float uTime;")
            .replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                float hangFactor = clamp(1.0 - uv.y, 0.0, 1.0);
                float sway = sin(uTime * 1.15 + position.x * 0.8 + position.z * 0.6) * 0.065 * hangFactor * hangFactor;
                transformed.x += sway;
                transformed.z += sway * 0.5;`
            );
    };
    vineMat.customProgramCacheKey = () => "epilogue_vine_sway_v1";

    // Measure E01_RUINED_ARCH world bounds so cave-in boulders plug the exact archway opening
    let archBox = null;
    visualRoot.traverse((obj) => {
        if (obj.name && obj.name.includes("E01_RUINED_ARCH") && obj.parent === visualRoot) {
            archBox = new THREE.Box3().setFromObject(obj);
        }
    });
    const archCenter = new THREE.Vector3(12.2, 2.0, 7.6);
    const archSize = new THREE.Vector3(3.2, 4.4, 5.2);
    if (archBox && !archBox.isEmpty()) {
        archBox.getCenter(archCenter);
        archBox.getSize(archSize);
    }
    const archOpenX = archCenter.x - archSize.x * 0.05;
    const archOpenZ = archBox ? (archBox.min.z + archSize.z * 0.56) : 7.4;
    const archBaseY = archBox ? archBox.min.y : 0.0;

    // Helper to add a box-projected stone slab/block
    const addStoneBlock = (w, h, d, pos, rot = [0, 0, 0], mat = stoneMat) => {
        const geom = trackGeom(new THREE.BoxGeometry(w, h, d));
        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(...pos);
        mesh.rotation.set(...rot);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.updateMatrixWorld(true);
        geom.deleteAttribute("uv");
        ensureBoxProjectedUVs(mesh, 2.6);
        group.add(mesh);
        return mesh;
    };

    const rockExclusions = [];

    // Helper to add a faceted boulder (and register its footprint so ground foliage never overlaps it)
    const addBoulder = (radius, detail, seed, scaleVec, pos, rot, mat = caveBoulderMat) => {
        const geom = trackGeom(createFacetedBoulderGeometry(radius, detail, seed, scaleVec));
        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(...pos);
        mesh.rotation.set(...rot);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        rockExclusions.push({
            x: pos[0],
            z: pos[2],
            r: radius * Math.max(scaleVec[0], scaleVec[2]),
        });
        return mesh;
    };

    // -------------------------------------------------------------------------
    // 1. RIGHT ARCHWAY CAVE-IN: Packed mossy boulders + dark cavern backing + right wall wing
    // -------------------------------------------------------------------------
    const backingMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x161410, side: THREE.DoubleSide }));
    const backingGeom = trackGeom(new THREE.PlaneGeometry(archSize.z * 0.72, archSize.y * 0.86));
    const backing = new THREE.Mesh(backingGeom, backingMat);
    backing.position.set(archOpenX + 0.95, archBaseY + archSize.y * 0.44, archOpenZ + 0.15);
    backing.rotation.y = -Math.PI / 2 - 0.22;
    group.add(backing);

    // Dense mound of 16 large boulders choking the archway opening & spilling forward
    const archBoulders = [
        // Deep core layer filling the arch opening
        { r: 0.95, s: [1.1, 0.92, 1.15], p: [0.15, 0.75, -0.55], rot: [0.2, 0.4, 0.1] },
        { r: 1.05, s: [1.05, 0.95, 1.1], p: [0.20, 0.82, 0.45], rot: [0.4, 1.2, -0.2] },
        { r: 0.92, s: [1.1, 0.88, 1.05], p: [0.35, 1.75, -0.35], rot: [-0.3, 0.8, 0.2] },
        { r: 0.98, s: [1.0, 0.92, 1.12], p: [0.30, 1.85, 0.55], rot: [0.5, 2.1, 0.1] },
        { r: 0.88, s: [1.15, 0.85, 1.0], p: [0.40, 2.72, 0.05], rot: [0.1, 1.5, -0.3] },
        { r: 0.78, s: [1.05, 0.88, 1.05], p: [0.45, 2.55, -0.78], rot: [-0.2, 0.3, 0.4] },
        { r: 0.82, s: [1.0, 0.9, 1.08], p: [0.45, 2.58, 0.88], rot: [0.3, 2.6, -0.2] },
        { r: 0.72, s: [1.1, 0.82, 1.05], p: [0.55, 3.35, 0.08], rot: [0.2, 0.9, 0.1] },
        // Front spill layer bulging forward out of the arch
        { r: 0.82, s: [1.12, 0.82, 1.15], p: [-0.75, 0.58, -0.82], rot: [0.1, 0.7, 0.2] },
        { r: 0.88, s: [1.05, 0.86, 1.12], p: [-0.82, 0.62, 0.18], rot: [-0.2, 1.9, -0.1] },
        { r: 0.90, s: [1.15, 0.84, 1.08], p: [-0.65, 0.65, 1.15], rot: [0.3, 2.4, 0.15] },
        { r: 0.76, s: [1.08, 0.88, 1.02], p: [-0.52, 1.48, -0.18], rot: [0.4, 0.5, -0.2] },
        { r: 0.74, s: [1.04, 0.85, 1.1], p: [-0.45, 1.52, 0.78], rot: [-0.1, 1.4, 0.3] },
        { r: 0.68, s: [1.1, 0.80, 1.0], p: [-0.30, 2.28, 0.25], rot: [0.2, 2.8, -0.1] },
        // Spill rocks resting on the ground in front-right of the arch
        { r: 0.58, s: [1.18, 0.72, 1.1], p: [-1.75, 0.32, 0.85], rot: [0.1, 1.1, 0.08] },
        { r: 0.54, s: [1.22, 0.70, 1.05], p: [-1.55, 0.28, -1.25], rot: [-0.1, 0.4, -0.05] },
    ];
    archBoulders.forEach((b, idx) => {
        addBoulder(
            b.r, 1, 100 + idx * 17, b.s,
            [archOpenX + b.p[0], archBaseY + b.p[1], archOpenZ + b.p[2]],
            b.rot,
            caveBoulderMat
        );
    });

    // Tilted broken lintel slabs & fallen masonry blocks spilling from the arch base
    addStoneBlock(1.4, 0.58, 2.8, [archOpenX - 1.55, archBaseY + 0.32, archOpenZ - 0.15], [0.06, -0.24, -0.08]);
    addStoneBlock(1.1, 0.52, 2.1, [archOpenX - 1.35, archBaseY + 0.45, archOpenZ + 1.55], [-0.42, -0.32, 0.18]);
    addStoneBlock(1.0, 0.48, 1.9, [archOpenX - 1.65, archBaseY + 0.38, archOpenZ - 1.75], [0.35, 0.18, -0.22]);

    // Crumbling right-side masonry wall wing extending from the arch to the right edge of frame
    addStoneBlock(1.35, 4.9, 4.2, [archOpenX + 0.45, archBaseY + 2.45, archOpenZ + 3.85], [0, -0.22, 0]);
    addStoneBlock(1.25, 3.6, 2.4, [archOpenX - 0.35, archBaseY + 1.80, archOpenZ + 4.95], [0, -0.18, 0]);

    // -------------------------------------------------------------------------
    // 2. BROKEN HANGING CEILING SLABS + SUPPORTING PILLAR + SKY BREACH
    // -------------------------------------------------------------------------
    // Tall weathered left-center column supporting the left broken ceiling slab (keeps far-left hills open)
    addStoneBlock(0.72, 3.25, 0.72, [6.35, 1.60, -0.78], [0, 0.08, 0]);
    addStoneBlock(0.96, 0.28, 0.96, [6.35, 3.18, -0.78], [0, 0.08, 0]);
    addStoneBlock(0.92, 0.26, 0.92, [6.35, 0.12, -0.78], [0, 0.08, 0]);

    // Shorter jagged broken pillar right-behind Orin's helmet (matching Opsi 1 silhouette)
    addStoneBlock(0.62, 2.25, 0.62, [7.65, 1.05, 1.55], [0.05, -0.14, -0.06]);

    // Left-center fractured ceiling overhang resting on the tall column (jagged stepped right break edge)
    addStoneBlock(3.8, 0.62, 5.4, [5.85, 3.62, -1.65], [0.03, 0.06, -0.05]);
    addStoneBlock(2.4, 0.48, 2.2, [6.30, 3.45, 0.75], [-0.04, 0.12, -0.07]);
    addStoneBlock(1.5, 0.38, 1.3, [6.75, 3.38, 1.62], [0.07, -0.15, -0.09]);
    addStoneBlock(2.2, 0.42, 2.6, [5.20, 3.92, -0.45], [0.02, 0.04, -0.03]);

    // Right fractured ceiling overhang above the boulder-choked archway (leaves upper-center sky breach open)
    addStoneBlock(3.8, 0.85, 6.2, [10.45, 4.72, 6.95], [-0.04, -0.18, 0.04]);
    addStoneBlock(2.2, 0.62, 2.4, [9.65, 4.45, 4.35], [-0.08, -0.24, 0.06]);
    addStoneBlock(1.6, 0.46, 1.6, [9.25, 4.32, 3.65], [0.05, -0.10, 0.08]);

    // -------------------------------------------------------------------------
    // 3. GNARLED HANGING ROOTS & DRAPING IVY VINES
    // -------------------------------------------------------------------------
    const addHangingRoot = (pts, radiusTop) => {
        const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
        const geom = trackGeom(new THREE.TubeGeometry(curve, 8, radiusTop, 5, false));
        const mesh = new THREE.Mesh(geom, rootMat);
        mesh.castShadow = true;
        group.add(mesh);
    };
    addHangingRoot([[5.95, 3.35, -0.25], [6.02, 2.90, -0.15], [5.92, 2.48, -0.28], [6.05, 2.12, -0.18]], 0.045);
    addHangingRoot([[6.10, 3.32, -0.08], [6.18, 2.85, 0.05], [6.12, 2.42, -0.04]], 0.032);
    addHangingRoot([[6.55, 3.28, 0.95], [6.48, 2.82, 1.05], [6.60, 2.38, 0.92], [6.52, 2.02, 1.02]], 0.038);
    addHangingRoot([[6.72, 3.25, 1.18], [6.80, 2.75, 1.24], [6.70, 2.35, 1.15]], 0.026);

    // Draping ivy curtains hanging only from the left ceiling overhang (keep right archway doorway clean)
    const vineSpecs = [
        { p: [5.45, 2.78, -1.25], w: 1.05, h: 1.45, ry: 0.15 },
        { p: [6.05, 2.72, -0.52], w: 1.15, h: 1.55, ry: -0.25 },
        { p: [6.45, 2.68, 0.42], w: 1.25, h: 1.48, ry: 0.30 },
        { p: [6.72, 2.65, 1.15], w: 1.10, h: 1.38, ry: -0.18 },
        { p: [5.95, 2.95, 0.88], w: 0.95, h: 1.25, ry: 0.55 },
    ];
    for (const v of vineSpecs) {
        const vGeom = trackGeom(new THREE.PlaneGeometry(v.w, v.h, 2, 5));
        const vMesh = new THREE.Mesh(vGeom, vineMat);
        vMesh.position.set(...v.p);
        vMesh.rotation.y = Math.PI / 2 + v.ry;
        group.add(vMesh);
    }

    // -------------------------------------------------------------------------
    // 4. ORIN'S LEANING BACKREST BOULDER, POOL BOULDERS & FOREGROUND STONES
    // -------------------------------------------------------------------------
    // Mossy backrest boulder tucked cleanly behind Orin's armor backplate (zero clipping into his body or sword)
    addBoulder(0.50, 1, 291, [1.05, 1.06, 1.10], [1.34, 0.44, 1.72], [0.12, 0.95, -0.18], mossyRockMat);
    addBoulder(0.32, 1, 297, [1.18, 0.68, 1.08], [1.66, 0.18, 1.32], [-0.06, 0.40, 0.08], caveBoulderMat);

    // Half-submerged mossy boulders in the shallow pool
    addBoulder(0.42, 1, 301, [1.18, 0.86, 1.12], [2.45, 0.14, -0.35], [0.1, 0.6, 0.05], caveBoulderMat);
    addBoulder(0.56, 1, 307, [1.15, 0.82, 1.10], [4.55, 0.24, 2.38], [0.05, 1.4, -0.08], caveBoulderMat);
    addBoulder(0.36, 1, 313, [1.25, 0.76, 1.05], [3.85, 0.14, 0.35], [-0.08, 2.1, 0.06], caveBoulderMat);
    addBoulder(0.52, 1, 319, [1.20, 0.78, 1.12], [6.65, 0.22, 5.45], [0.08, 0.9, -0.04], caveBoulderMat);

    // Foreground framing mossy stones & flat limestone slabs along bottom-left, bottom-center & bottom-right
    addBoulder(0.46, 1, 401, [1.35, 0.42, 1.18], [0.35, 0.08, -0.45], [0.04, 0.5, 0.06], mossyRockMat);
    addBoulder(0.34, 1, 407, [1.28, 0.38, 1.15], [1.15, 0.06, -0.78], [-0.05, 1.3, 0.04], mossyRockMat);
    addBoulder(0.38, 1, 413, [1.45, 0.34, 1.22], [-0.10, 0.04, 0.22], [0.03, 0.8, -0.04], mossyRockMat);
    addBoulder(0.44, 1, 419, [1.55, 0.30, 1.30], [-0.22, 0.02, 0.95], [0.02, 0.2, 0.03], mossyRockMat);
    addBoulder(0.48, 1, 425, [1.65, 0.28, 1.35], [-0.26, 0.01, 1.92], [-0.02, -0.3, 0.02], mossyRockMat);
    // Bottom-right mossy foreground boulder anchoring the corner without blocking the pool
    addBoulder(0.46, 1, 431, [1.15, 0.85, 1.12], [-0.10, 0.10, 3.36], [0.12, 1.8, -0.08], caveBoulderMat);

    // -------------------------------------------------------------------------
    // 5. DIAGONAL GOLDEN MORNING SUNBEAM SHAFTS THROUGH THE BREACHED CEILING
    // -------------------------------------------------------------------------
    const beamUniforms = {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xffe7b3) },
    };
    const beamMat = trackMat(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: beamUniforms,
        vertexShader: /* glsl */`
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: /* glsl */`
            uniform float uTime;
            uniform vec3 uColor;
            varying vec2 vUv;
            void main() {
                float edgeX = smoothstep(0.0, 0.42, vUv.x) * smoothstep(1.0, 0.58, vUv.x);
                float edgeY = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
                float streak = 0.78 + 0.22 * sin(vUv.x * 16.0 + uTime * 0.25);
                float alpha = edgeX * edgeY * streak * 0.13;
                gl_FragColor = vec4(uColor * alpha, alpha);
            }
        `,
    }));

    const beamSpecs = [
        { p: [6.4, 2.55, 2.15], w: 2.4, h: 6.4, rx: 0.42, ry: Math.PI / 2 - 0.14 },
        { p: [7.1, 2.75, 2.85], w: 1.9, h: 6.8, rx: 0.46, ry: Math.PI / 2 - 0.18 },
        { p: [5.6, 2.35, 1.35], w: 2.1, h: 5.8, rx: 0.38, ry: Math.PI / 2 - 0.10 },
    ];
    for (const bs of beamSpecs) {
        const bGeom = trackGeom(new THREE.PlaneGeometry(bs.w, bs.h));
        const bMesh = new THREE.Mesh(bGeom, beamMat);
        bMesh.position.set(...bs.p);
        bMesh.rotation.order = "YXZ";
        bMesh.rotation.y = bs.ry;
        bMesh.rotation.x = bs.rx;
        bMesh.renderOrder = 3;
        group.add(bMesh);
    }

    return {
        group,
        vineUniforms,
        beamUniforms,
        rockExclusions,
        dispose() {
            for (const g of geometries) g.dispose();
            for (const m of materials) m.dispose();
            for (const t of extraTextures) t.dispose();
        },
    };
}

/** Builds Orin frozen in ending_verdant's final resting pose leaning back against the boulder alongside his sword & shield */
function buildRestingOrinRig(orinRoot, poseClips, swordRoot, shieldRoot) {
    const rigGroup = new THREE.Group();
    rigGroup.name = "EpilogueRestingOrinRig";
    rigGroup.position.set(...EPILOGUE_MARKERS.orinSeat);
    rigGroup.rotation.y = CUTSCENE_FINAL_POSE.rigYaw;

    // 1. Scale & ground Orin to exact gameplay height (1.8m), with subtle backward lean against his backrest boulder
    orinRoot.updateMatrixWorld(true);
    const skinBox = new THREE.Box3();
    orinRoot.traverse((child) => {
        if (child.isSkinnedMesh || child.isMesh) {
            skinBox.expandByObject(child);
        }
    });
    const rawHeight = skinBox.isEmpty() ? 1.8 : Math.max(skinBox.max.y - skinBox.min.y, 0.01);
    orinRoot.scale.setScalar(CUTSCENE_FINAL_POSE.orinHeight / rawHeight);
    applyGroundOffset(orinRoot, 0);
    orinRoot.quaternion.set(...CUTSCENE_FINAL_POSE.orinQuat);
    orinRoot.rotateX(-0.14);
    orinRoot.position.y -= 0.02;
    orinRoot.traverse((child) => {
        if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            child.frustumCulled = false;
        }
    });
    rigGroup.add(orinRoot);

    // 2. Freeze Orin on ending_verdant's final seated frame (exact CutsceneActor + ModelObject.getBone sanitization)
    let mixer = null;
    const rawClip = poseClips?.[0] ?? null;
    if (rawClip) {
        const findBone = (name) =>
            orinRoot.getObjectByName(name) ??
            orinRoot.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name));

        const clip = rawClip.clone();
        clip.name = "epilogue_orin_rest";
        clip.tracks = clip.tracks.filter((track) => {
            const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(track.name);
            return propertyName !== "scale" && Boolean(findBone(nodeName));
        });
        for (const track of clip.tracks) {
            if (track.name.endsWith(".position")) {
                track.values = track.values.map((v) => v * CUTSCENE_FINAL_POSE.clipScale);
            }
        }
        if (clip.tracks.length) {
            mixer = new THREE.AnimationMixer(orinRoot);
            const action = mixer.clipAction(clip);
            action.reset();
            action.setLoop(THREE.LoopOnce, 1);
            action.clampWhenFinished = true;
            action.play();
            action.paused = true;
            action.time = Math.min(CUTSCENE_FINAL_POSE.clipTime, clip.duration);
            mixer.update(0);
            orinRoot.updateMatrixWorld(true);
        } else {
            console.warn("[EpilogueScene] No matching bone tracks found for Orin resting pose.");
        }
    }

    // 3. Attach Iron Shortsword at ending_verdant's exact final planted rightHand transform
    if (swordRoot) {
        const swordHand = new THREE.Group();
        swordHand.name = "EpilogueSwordHand";
        swordHand.position.set(...CUTSCENE_FINAL_POSE.swordHandPos);
        swordHand.quaternion.set(...CUTSCENE_FINAL_POSE.swordHandQuat);
        swordRoot.position.set(...CUTSCENE_FINAL_POSE.swordAttachPos);
        swordRoot.rotation.set(...CUTSCENE_FINAL_POSE.swordAttachRot);
        swordRoot.scale.set(...CUTSCENE_FINAL_POSE.swordAttachScale);
        swordRoot.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
        swordHand.add(swordRoot);
        rigGroup.add(swordHand);
    }

    // 4. Attach Kite Shield at ending_verdant's exact final resting leftHand transform
    if (shieldRoot) {
        const shieldHand = new THREE.Group();
        shieldHand.name = "EpilogueShieldHand";
        shieldHand.position.set(...CUTSCENE_FINAL_POSE.shieldHandPos);
        shieldHand.quaternion.set(...CUTSCENE_FINAL_POSE.shieldHandQuat);
        shieldRoot.position.set(...CUTSCENE_FINAL_POSE.shieldAttachPos);
        shieldRoot.rotation.set(...CUTSCENE_FINAL_POSE.shieldAttachRot);
        shieldRoot.scale.set(...CUTSCENE_FINAL_POSE.shieldAttachScale);
        shieldRoot.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });
        shieldHand.add(shieldRoot);
        rigGroup.add(shieldHand);
    }

    rigGroup.updateMatrixWorld(true);
    return {
        group: rigGroup,
        dispose() {
            if (mixer) {
                mixer.stopAllAction();
                mixer.uncacheRoot(orinRoot);
            }
        },
    };
}

export async function createEpilogueScene() {
    if (game?.renderer?.setPixelRatio) {
        game.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    }

    const camStart = new THREE.Vector3(...EPILOGUE_MARKERS.camStart);
    const camTarget = new THREE.Vector3(...EPILOGUE_MARKERS.camTarget);

    // Exact vertical FOV matching ending_verdant SHOT_05 (hfov 54.432° at 16:9 = 32.3° vfov)
    const camera = new GameCamera(16 / 9, 32.3, 0.1, 380);
    camera.root.position.copy(camStart);
    camera.lookAt(camTarget);

    // Lighter warm golden valley mist so distant hills & castle silhouette stay crisp and bright
    const fogColor = new THREE.Color(0xede2c6);
    const env = new Environment()
        .setBackground(new THREE.Color(0xcde0f0))
        .setExpFog(fogColor, 0.0028);

    env.addAmbientLight(0xfff5e4, 0.48);
    env.addHemisphereLight(0xcbe2fa, 0x6b7d4e, 0.95);

    // Side-lit golden morning sun (front-right-above) so stone blocks & hero slab show rich relief instead of black silhouettes
    const sunPos = Vector3(22, 20, 34);
    const sun = env.addDirectionalLight(0xffdda3, 2.35, sunPos, {
        castShadow: true,
        mapSize: 2048,
        extent: 26,
        far: 120,
        bias: -0.0003,
    });
    sun.shadow.normalBias = 0.06;
    sun.target.position.set(2.5, 0.2, -1.0);
    sun.target.updateMatrixWorld();

    // Golden morning rim light behind-right of Orin & shield (echoing SHOT_05's warm glow across the water)
    env.addPointLight(0xffd89b, 3.0, Vector3(1.8, 2.2, 3.2), 14, 1.3, false);
    // Warm front-fill on Orin's dark armor & kite shield boss so details stay crisp
    env.addPointLight(0xffe8c2, 2.8, Vector3(-1.8, 1.7, 1.2), 12, 1.3, false);
    // Soft warm bounce light illuminating the collapsed boulders inside the right archway
    env.addPointLight(0xffdfb0, 2.4, Vector3(9.6, 2.0, 7.2), 11, 1.4, false);

    const scene = new GameScene("epilogue", camera, env);
    scene.epilogueAnchors = {
        heroSlabOrigin: new THREE.Vector3(...EPILOGUE_MARKERS.heroSlabOrigin),
        orinSeat: new THREE.Vector3(...EPILOGUE_MARKERS.orinSeat),
        bladeShield: new THREE.Vector3(...EPILOGUE_MARKERS.bladeShield),
        camStart: camStart.clone(),
        camTarget: camTarget.clone(),
    };

    // Visual sun disc placed in the upper-right quadrant of the camera view (like Reference #1)
    const skySunDir = new THREE.Vector3(1.0, 0.19, 0.36);
    const skyDome = createMorningSkyDome(skySunDir);
    scene.root.add(skyDome);

    const [textures, visualRoot, treesRoot, orinRoot, poseClips, swordRoot, shieldRoot] = await Promise.all([
        loadPainterlyTextures(),
        game.Assets.instantiate(EPILOGUE_ASSETS.visualUrl),
        game.Assets.instantiate(EPILOGUE_ASSETS.treesUrl),
        game.Assets.instantiate(EPILOGUE_ASSETS.orinUrl),
        game.Assets.getAnimations(EPILOGUE_ASSETS.orinPoseUrl),
        game.Assets.instantiate(EPILOGUE_ASSETS.swordUrl),
        game.Assets.instantiate(EPILOGUE_ASSETS.shieldUrl),
    ]);

    const prepared = prepareEpilogueVisual(visualRoot, textures);
    scene.epilogueVisualRoot = prepared.root;
    scene.root.add(scene.epilogueVisualRoot);

    const caveIn = buildOvergrownCaveIn(prepared.root, textures);
    scene.root.add(caveIn.group);

    const orinRig = buildRestingOrinRig(orinRoot, poseClips, swordRoot, shieldRoot);
    scene.epilogueOrinRig = orinRig.group;
    scene.root.add(orinRig.group);

    const forest = buildInstancedMainMapForest(treesRoot, prepared.terrainMeshes);
    scene.root.add(forest.group);

    const forestFoliage = buildForestGroundFoliage(
        treesRoot,
        prepared.terraceMeshes,
        prepared.poolCenterXZ,
        prepared.poolRadiusXZ,
        caveIn.rockExclusions
    );
    scene.root.add(forestFoliage.group);

    const motes = createMorningMotes(48);
    scene.root.add(motes.mesh);

    // Helper for Lead / GavMS to override Orin's resting pose if needed (hides default rig when called)
    scene.attachOrin = (object3D, { yaw = 0, offset = [0, 0, 0] } = {}) => {
        if (!object3D) return null;
        orinRig.group.visible = false;
        const target = object3D.root ?? object3D;
        target.position.set(
            scene.epilogueAnchors.orinSeat.x + (offset[0] ?? 0),
            scene.epilogueAnchors.orinSeat.y + (offset[1] ?? 0),
            scene.epilogueAnchors.orinSeat.z + (offset[2] ?? 0),
        );
        target.rotation.y = yaw;
        scene.root.add(target);
        return target;
    };

    /** AIGEN
     * prompt: the game goes back to the title after the credits, so give it its own bloom, vignette and resolution back
     */
    let restoreLook = null;

    // Soften bloom & vignette for peaceful golden-hour Verdant mood
    scene.onEnter.push(() => {
        const bloom = game?.Render?.getEffect?.("bloom");
        const normalBloom = bloom?.intensity; // AIGEN
        if (bloom) bloom.intensity = 0.45;
        const vignette = game?.Render?.getEffect?.("vignette");
        // AIGEN
        const before = { intensity: normalBloom, offset: vignette?.offset, darkness: vignette?.darkness };
        restoreLook = () => {
            if (bloom) bloom.intensity = before.intensity;
            if (vignette) Object.assign(vignette, { offset: before.offset, darkness: before.darkness });
            game.renderer.setPixelRatio(game.settings.pixelRatio);
        };
        if (vignette) {
            vignette.offset = 0.4;
            vignette.darkness = 0.28;
        }
    });

    scene.onExit.push(() => {
        restoreLook?.(); // AIGEN
        textures.dispose();
        caveIn.dispose();
        forest.dispose();
        forestFoliage.dispose();
        orinRig.dispose();
    });

    // Subtle slow cinematic drift + gentle water ripples & hanging vines sway suitable behind scrolling end credits
    let elapsed = 0;
    scene.bindToUpdate((dt) => {
        elapsed += dt;
        motes.mat.uniforms.uTime.value = elapsed;
        caveIn.vineUniforms.uTime.value = elapsed;
        caveIn.beamUniforms.uTime.value = elapsed;
        textures.waterNormal.offset.set(elapsed * 0.016, elapsed * 0.011);
        camera.root.position.set(
            camStart.x + Math.sin(elapsed * 0.14) * 0.15,
            camStart.y + Math.sin(elapsed * 0.21) * 0.05,
            camStart.z + Math.cos(elapsed * 0.12) * 0.16,
        );
        camera.lookAt(camTarget);
    });

    return scene;
}
