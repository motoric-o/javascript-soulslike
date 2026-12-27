/** #AI GEN - Prompt: Create Phase 2 atmosphere, lighting, and RenderManager post-processing presets for WorldScene (Surface, Underground, Boss Arenas, landmark torches, accent point lights, and Fog Gate configs). */
import * as THREE from "three";

export const POST_PROCESSING_PRESETS = Object.freeze({
    soulsSurface: {
        bloom: {
            intensity: 0.65,
            luminanceThreshold: 0.85,
            luminanceSmoothing: 0.15,
            mipmapBlur: true,
        },
        vignette: {
            offset: 0.34,
            darkness: 0.55,
        },
        toneMapping: {
            mode: "aces",
        },
        smaa: true,
    },
    soulsUnderground: {
        bloom: {
            intensity: 0.85,
            luminanceThreshold: 0.78,
            luminanceSmoothing: 0.15,
            mipmapBlur: true,
        },
        vignette: {
            offset: 0.3,
            darkness: 0.72,
        },
        toneMapping: {
            mode: "aces",
        },
        smaa: true,
    },
    soulsBoss: {
        bloom: {
            intensity: 0.92,
            luminanceThreshold: 0.75,
            luminanceSmoothing: 0.15,
            mipmapBlur: true,
        },
        vignette: {
            offset: 0.26,
            darkness: 0.78,
        },
        toneMapping: {
            mode: "aces",
        },
        smaa: true,
    },
});

export const WORLD_ATMOSPHERE_ZONES = Object.freeze({
    surface: {
        fogColor: 0x222933,
        fogDensity: 0.0045,
        ambientIntensity: 0.32,
        hemiSkyColor: 0xb8cde8,
        hemiGroundColor: 0x2c241d,
        hemiIntensity: 0.62,
        sunColor: 0xfff1d6,
        sunIntensity: 1.35,
        bloomIntensity: POST_PROCESSING_PRESETS.soulsSurface.bloom.intensity,
        vignetteOffset: POST_PROCESSING_PRESETS.soulsSurface.vignette.offset,
        vignetteDarkness: POST_PROCESSING_PRESETS.soulsSurface.vignette.darkness,
    },
    underground: {
        fogColor: 0x121822,
        fogDensity: 0.0068,
        ambientIntensity: 0.52,
        hemiSkyColor: 0x6b84a8,
        hemiGroundColor: 0x33271e,
        hemiIntensity: 0.78,
        sunColor: 0xaec2de,
        sunIntensity: 0.3,
        bloomIntensity: 0.78,
        vignetteOffset: 0.34,
        vignetteDarkness: 0.56,
    },
    bossGeron: {
        marker: "BOSS_GERON",
        innerRadius: 16,
        outerRadius: 30,
        fogColor: 0x1c202b,
        fogDensity: 0.0062,
        ambientIntensity: 0.24,
        hemiSkyColor: 0x8ea3bf,
        hemiGroundColor: 0x291a16,
        hemiIntensity: 0.45,
        sunColor: 0xffd7a8,
        sunIntensity: 0.95,
        bloomIntensity: 0.82,
        vignetteOffset: 0.28,
        vignetteDarkness: 0.72,
    },
    bossKing: {
        marker: "BOSS_KING",
        innerRadius: 18,
        outerRadius: 34,
        fogColor: 0x101520,
        fogDensity: 0.0072,
        ambientIntensity: 0.28,
        hemiSkyColor: 0x4b658c,
        hemiGroundColor: 0x241a15,
        hemiIntensity: 0.48,
        sunColor: 0x8ea6cc,
        sunIntensity: 0.2,
        bloomIntensity: POST_PROCESSING_PRESETS.soulsBoss.bloom.intensity,
        vignetteOffset: 0.3,
        vignetteDarkness: 0.6,
    },
});

export const TORCH_POST_ASSET = "/models/props/lantern_post.glb";
export const TORCH_POST_FLAME_LOCAL = Object.freeze([0, 2.02, 0.62]);

export const WORLD_TORCH_LANDMARKS = Object.freeze([
    { marker: "INTERACT_UPGRADE_BOOTH", offset: [-2.8, 0, 0.4], yaw: 0.45, light: true, lightIntensity: 9.0, lightDistance: 14 },
    { marker: "INTERACT_UPGRADE_BOOTH", offset: [2.6, 0, 0.4], yaw: -0.45, light: true, lightIntensity: 8.5, lightDistance: 14 },
    { marker: "LIFT_L03_L04", offset: [-2.4, 0, -2.2], yaw: Math.PI * 0.25, light: true, lightIntensity: 8.0, lightDistance: 13 },
    { marker: "LIFT_ARRIVAL_L04", offset: [-2.4, 0, -2.2], yaw: Math.PI * 0.25, light: true, lightIntensity: 8.5, lightDistance: 14 },
    { marker: "LIFT_ARRIVAL_L04", offset: [2.4, 0, -2.2], yaw: -Math.PI * 0.25, light: true, lightIntensity: 8.5, lightDistance: 14 },
    { marker: "FOG_GATE_C05", offset: [-0.8, 0, -3.4], yaw: 0, light: true, lightIntensity: 8.5, lightDistance: 13 },
    { marker: "FOG_GATE_C05", offset: [-0.8, 0, 3.4], yaw: Math.PI, light: true, lightIntensity: 8.5, lightDistance: 13 },
    { marker: "FOG_GATE_G4", offset: [-2.8, 0, 0.8], yaw: Math.PI * 0.5, light: true, lightIntensity: 9.0, lightDistance: 14 },
    { marker: "FOG_GATE_G4", offset: [2.8, 0, 0.8], yaw: -Math.PI * 0.5, light: true, lightIntensity: 9.0, lightDistance: 14 },
]);

// #AI GEN - Prompt: Hide plain yellow corridor wall mark cubes & empty G3 wall brackets in lower_visual.glb so they can be cleanly replaced by cloned wall sconces at runtime
export const LOWER_HIDDEN_MAP_NODES = Object.freeze([
    "VIS_FIX_CON_L04_L05_MarkA",
    "VIS_FIX_CON_L04_L05_MarkB",
    "VIS_FIX_CON_L05_L06_MarkA",
    "VIS_FIX_CON_L05_L06_MarkB",
    "VIS_FIX_CON_L10_T02_MarkA",
    "VIS_FIX_CON_L10_T02_MarkB",
    "A03_G3_Wall_Bracket_84.6",
    "A03_G3_Wall_Bracket_86.25",
    "A03_G3_Wall_Bracket_90.6",
]);

// #AI GEN - Prompt: Build inward-facing wall sconces for all 12 Final Boss (T02) rotunda pillars around center [222.06, -127.49]
const T02_ARENA_CENTER = [222.06, -127.49];
const T02_PILLAR_CENTERS = [
    [218.41, -141.11],
    [212.09, -137.46],
    [208.44, -131.14],
    [208.44, -123.84],
    [212.09, -117.52],
    [218.48, -113.86],
    [225.64, -113.86],
    [232.03, -117.52],
    [235.68, -123.84],
    [235.68, -131.14],
    [232.03, -137.46],
    [225.71, -141.11],
];
const T02_PILLAR_SCONCES = T02_PILLAR_CENTERS.map(([px, pz], idx) => {
    const dx = T02_ARENA_CENTER[0] - px;
    const dz = T02_ARENA_CENTER[1] - pz;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    const shaftRadius = 0.62;
    const hasLight = idx % 2 === 0; // 6 alternating pillars + 1 chandelier = 7 lights (fits inside 8-slot pool with zero swapping)
    return {
        position: [
            Number((px + ux * shaftRadius).toFixed(2)),
            -49.1,
            Number((pz + uz * shaftRadius).toFixed(2)),
        ],
        yaw: Math.atan2(-uz, ux),
        light: hasLight,
        lightIntensity: 15.0,
        lightDistance: 28,
        lightDecay: 1.4,
        flickerAmp: 0.045,
    };
});

// #AI GEN - Prompt: Runtime-cloned wall sconces (reusing A03_L05_WallSconce_01 from lower_visual.glb) for corridors, G3 brackets, and all 12 Final Boss pillars
export const WORLD_CLONED_WALL_SCONCES = Object.freeze([
    // L04-L05 corridor (East wall faces -X, West wall faces +X)
    { position: [238.12, -47.95, 25.45], yaw: Math.PI, lightIntensity: 11.5, lightDistance: 17 },
    { position: [233.32, -47.95, 25.45], yaw: 0, lightIntensity: 11.5, lightDistance: 17 },
    // L05-L06 corridor
    { position: [238.56, -49.95, -7.29], yaw: Math.PI, lightIntensity: 11.5, lightDistance: 17 },
    { position: [233.41, -49.95, -7.29], yaw: 0, lightIntensity: 11.5, lightDistance: 17 },
    // L06-L09 corridor (replacing empty A03_G3_Wall_Bracket_* shelves with full sconces)
    { position: [228.67, -50.22, -43.73], yaw: 0, lightIntensity: 11.5, lightDistance: 17 },
    { position: [234.3, -50.22, -45.38], yaw: Math.PI, lightIntensity: 11.5, lightDistance: 17 },
    { position: [228.67, -50.22, -49.73], yaw: 0, lightIntensity: 11.5, lightDistance: 17 },
    // L10-T02 corridor (approaching Boss King — bright ceremonial gold)
    { position: [224.15, -49.95, -109.19], yaw: Math.PI, lightColor: 0xffab52, lightIntensity: 12.5, lightDistance: 18 },
    { position: [219.98, -49.95, -109.19], yaw: 0, lightColor: 0xffab52, lightIntensity: 12.5, lightDistance: 18 },
    // L06-L07 diagonal connector (~7.9m, opposite pair at midpoint)
    { position: [251.31, -49.9, -23.76], yaw: 1.9909, lightColor: 0xff9244, lightIntensity: 11.0, lightDistance: 17 },
    { position: [249.37, -49.9, -28.23], yaw: -1.1622, lightColor: 0xff9244, lightIntensity: 11.0, lightDistance: 17 },
    // L07-L08 long connector (~20.3m, staggered zig-zag rhythm, deeper side-branch amber)
    { position: [261.58, -50.1, -42.73], yaw: -3.0481, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 17 },
    { position: [257.06, -50.1, -48.15], yaw: 0.0333, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 17 },
    { position: [260.52, -50.1, -54.06], yaw: -3.0481, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 17 },
    // L09-L10 approach connector (~14.8m, processional symmetrical pairs in warm gold leading toward Boss King)
    { position: [227.33, -49.9, -82.05], yaw: -2.8722, lightColor: 0xffab52, lightIntensity: 12.5, lightDistance: 18 },
    { position: [222.53, -49.9, -80.65], yaw: 0.2906, lightColor: 0xffab52, lightIntensity: 12.5, lightDistance: 18 },
    { position: [225.59, -49.9, -88.35], yaw: -2.8722, lightColor: 0xffab52, lightIntensity: 12.5, lightDistance: 18 },
    { position: [220.66, -49.9, -86.91], yaw: 0.2906, lightColor: 0xffab52, lightIntensity: 12.5, lightDistance: 18 },
    // Curved G3 / L06-L08 outer-bend guide torch
    { position: [247.97, -50.0, -52.03], yaw: 2.258, lightColor: 0xff8a3d, lightIntensity: 11.0, lightDistance: 17 },
    // Curved L08-L09 U-connector (~28m, outer-wall leading torches in deeper amber)
    { position: [229.23, -50.2, -82.0], yaw: 0, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 17 },
    { position: [230.62, -50.2, -90.38], yaw: -0.6872, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 17 },
    { position: [241.0, -50.2, -92.32], yaw: -1.5708, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 17 },
    { position: [252.75, -50.2, -90.75], yaw: -2.258, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 17 },
    { position: [254.46, -50.2, -82.0], yaw: -Math.PI, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 17 },
    // S4 long shortcut corridor (L06 Gallery <-> L09 Archive, ~52m, staggered zig-zag every 9m, moody amber)
    { position: [210.75, -49.64, -30.0], yaw: 0, lightColor: 0xff8238, lightIntensity: 10.0, lightDistance: 16 },
    { position: [214.23, -49.55, -39.0], yaw: Math.PI, lightColor: 0xff8238, lightIntensity: 10.0, lightDistance: 16 },
    { position: [210.75, -49.46, -48.0], yaw: 0, lightColor: 0xff8238, lightIntensity: 10.0, lightDistance: 16 },
    { position: [214.23, -49.36, -57.0], yaw: Math.PI, lightColor: 0xff8238, lightIntensity: 10.0, lightDistance: 16 },
    { position: [210.75, -49.27, -66.0], yaw: 0, lightColor: 0xff8238, lightIntensity: 10.0, lightDistance: 16 },
    // HiddenReturn long shortcut corridor (L07 <-> L04, ~55m, N-S zig-zag + NE bend + E-W leg, moody amber)
    { position: [260.15, -50.14, -10.0], yaw: 0, lightColor: 0xff8238, lightIntensity: 9.8, lightDistance: 16 },
    { position: [263.23, -50.06, -2.0], yaw: Math.PI, lightColor: 0xff8238, lightIntensity: 9.8, lightDistance: 16 },
    { position: [260.15, -49.99, 6.0], yaw: 0, lightColor: 0xff8238, lightIntensity: 9.8, lightDistance: 16 },
    { position: [263.23, -49.91, 14.0], yaw: Math.PI, lightColor: 0xff8238, lightIntensity: 9.8, lightDistance: 16 },
    { position: [260.15, -49.84, 22.0], yaw: 0, lightColor: 0xff8238, lightIntensity: 9.8, lightDistance: 16 },
    { position: [263.23, -49.77, 30.0], yaw: Math.PI, lightColor: 0xff8238, lightIntensity: 9.8, lightDistance: 16 },
    { position: [261.94, -49.45, 37.24], yaw: 2.258, lightColor: 0xff8238, lightIntensity: 10.5, lightDistance: 16 },
    { position: [255.0, -49.01, 38.5], yaw: Math.PI * 0.5, lightColor: 0xff8238, lightIntensity: 9.8, lightDistance: 16 },
    { position: [248.0, -48.28, 35.42], yaw: -Math.PI * 0.5, lightColor: 0xff8238, lightIntensity: 9.8, lightDistance: 16 },
    // Final Boss Throne Room (T02) 12 rotunda pillars
    ...T02_PILLAR_SCONCES,
]);

// #AI GEN - Prompt: Runtime-cloned stone arch ribs (reusing DET_B_L10_ThresholdArch_01, top-anchored flush to ceiling) positioned at midpoints between wall sconces so arches never overlap torches
export const WORLD_CLONED_CORRIDOR_ARCHES = Object.freeze([
    // S4 shortcut corridor (midpoints between z=-30,-39,-48,-57,-66 sconces; width 3.48m)
    { position: [212.49, -47.4, -34.5], yaw: 0, scale: [0.61, 0.65, 1.0] },
    { position: [212.49, -47.3, -43.5], yaw: 0, scale: [0.61, 0.65, 1.0] },
    { position: [212.49, -47.21, -52.5], yaw: 0, scale: [0.61, 0.65, 1.0] },
    { position: [212.49, -47.12, -61.5], yaw: 0, scale: [0.61, 0.65, 1.0] },
    // HiddenReturn shortcut corridor (midpoints between N-S z=-10,-2,6,14,22,30 & E-W x=255,248 sconces)
    { position: [261.69, -47.9, -6.0], yaw: 0, scale: [0.54, 0.62, 1.0] },
    { position: [261.69, -47.83, 2.0], yaw: 0, scale: [0.54, 0.62, 1.0] },
    { position: [261.69, -47.75, 10.0], yaw: 0, scale: [0.54, 0.62, 1.0] },
    { position: [261.69, -47.68, 18.0], yaw: 0, scale: [0.54, 0.62, 1.0] },
    { position: [261.69, -47.6, 26.0], yaw: 0, scale: [0.54, 0.62, 1.0] },
    { position: [258.2, -47.14, 36.96], yaw: Math.PI * 0.5, scale: [0.54, 0.62, 1.0] },
    { position: [251.5, -46.45, 36.96], yaw: Math.PI * 0.5, scale: [0.54, 0.62, 1.0] },
    // L07-L08 connector (midpoints between z=-42.73,-48.15,-54.06 sconces; width ~4.0m)
    { position: [259.23, -47.95, -45.44], yaw: 0.06, scale: [0.72, 0.68, 1.0] },
    { position: [258.88, -47.95, -51.1], yaw: 0.06, scale: [0.68, 0.68, 1.0] },
    // Rounded L08-L09 south straight leg (flanking x=241.0 center sconce symmetrically)
    { position: [236.0, -47.95, -90.33], yaw: Math.PI * 0.5, scale: [0.7, 0.68, 1.0] },
    { position: [246.0, -47.95, -90.33], yaw: Math.PI * 0.5, scale: [0.7, 0.68, 1.0] },
]);

// #AI GEN - Prompt: Runtime-cloned edge-hugging stone rubble clusters (reusing ENV_RUBBLE_L08_01/02) tucked along corridor wall bases for environmental storytelling without blocking movement
export const WORLD_CLONED_CORRIDOR_PROPS = Object.freeze([
    // S4 shortcut wall-edge rubble
    { template: "rubbleSmall", position: [213.85, -51.9, -34.5], yaw: 0.4, scale: [0.62, 0.65, 0.62] },
    { template: "rubbleLarge", position: [211.15, -51.76, -46.5], yaw: 1.9, scale: [0.55, 0.6, 0.55] },
    { template: "rubbleSmall", position: [213.85, -51.62, -61.0], yaw: 2.8, scale: [0.65, 0.65, 0.65] },
    // HiddenReturn wall-edge rubble
    { template: "rubbleSmall", position: [262.9, -52.4, -6.0], yaw: 1.2, scale: [0.55, 0.58, 0.55] },
    { template: "rubbleLarge", position: [260.48, -52.25, 10.0], yaw: 0.5, scale: [0.5, 0.55, 0.5] },
    { template: "rubbleSmall", position: [262.9, -52.1, 26.0], yaw: 2.4, scale: [0.55, 0.58, 0.55] },
    { template: "rubbleSmall", position: [262.4, -51.8, 37.8], yaw: 0.8, scale: [0.58, 0.6, 0.58] },
    // L07-L08 & L08-L09 outer-wall rubble
    { template: "rubbleLarge", position: [257.45, -52.5, -45.2], yaw: 0.7, scale: [0.65, 0.68, 0.65] },
    { template: "rubbleSmall", position: [260.45, -52.5, -51.5], yaw: 2.1, scale: [0.7, 0.7, 0.7] },
    { template: "rubbleLarge", position: [230.2, -52.5, -91.4], yaw: 1.1, scale: [0.65, 0.68, 0.65] },
    { template: "rubbleSmall", position: [252.8, -52.5, -91.3], yaw: 2.6, scale: [0.65, 0.68, 0.65] },
]);

// #AI GEN - Prompt: Runtime-cloned chandeliers (reusing A03_L09_Prop_Chandelier) hung flush to Lower Kingdom room ceilings to eliminate unmotivated wall lights
export const WORLD_CLONED_CHANDELIERS = Object.freeze([
    // L06 Hall of Pillars (two nave chandeliers)
    { position: [232.0, -43.22, -18.5], lightOffsetY: -2.95, color: 0xffab5e, intensity: 16.0, distance: 28, decay: 1.45 },
    { position: [232.0, -43.22, -30.5], lightOffsetY: -2.95, color: 0xffab5e, intensity: 16.0, distance: 28, decay: 1.45 },
    // L07 Lever Room
    { position: [261.22, -44.5, -27.54], lightOffsetY: -2.95, color: 0xffab5e, intensity: 15.0, distance: 26, decay: 1.45 },
    // L08 Lower Vault
    { position: [252.97, -44.85, -68.16], lightOffsetY: -2.95, color: 0xffab5e, intensity: 15.0, distance: 26, decay: 1.45 },
    // L10 Antechamber before Boss King
    { position: [222.03, -45.02, -99.66], lightOffsetY: -2.95, color: 0xffb36b, intensity: 14.0, distance: 26, decay: 1.45 },
]);

// #AI GEN - Prompt: exact world-space cup centers of baked C01/C04 braziers (surface_visual.glb) and A03 L04/L05/G3/L09 wall sconces & torches (lower_visual.glb)
export const WORLD_BRAZIER_FLAMES = Object.freeze([
    { position: [113.09, -12.42, 0.22], light: true, lightIntensity: 11.0, lightDistance: 16 },
    { position: [113.09, -12.42, -6.98], light: true, lightIntensity: 11.0, lightDistance: 16 },
    { position: [198.4, -10.22, 1.55], light: false },
    { position: [198.4, -10.22, -8.31], light: false },
    { position: [201.4, -9.72, 1.55], light: true, lightIntensity: 10.5, lightDistance: 16 },
    { position: [201.4, -9.72, -8.31], light: true, lightIntensity: 10.5, lightDistance: 16 },
    { position: [214.4, -9.72, 1.55], light: true, lightIntensity: 11.0, lightDistance: 16 },
    { position: [214.4, -9.72, -8.31], light: true, lightIntensity: 11.0, lightDistance: 16 },
    // Lower Kingdom L04 Lift Room wall sconces (offset forward over cup center)
    { position: [238.34, -47.62, 48.62], light: true, lightIntensity: 14.0, lightDistance: 20, size: 0.16, spawnRadius: 0.04, maxParticles: 28, rate: 22 },
    { position: [233.04, -47.62, 48.62], light: true, lightIntensity: 14.0, lightDistance: 20, size: 0.16, spawnRadius: 0.04, maxParticles: 28, rate: 22 },
    // Lower Kingdom L05 Guard Hall wall sconces (offset forward over cup center)
    { position: [225.28, -49.0, 11.52], light: true, lightIntensity: 14.5, lightDistance: 22, size: 0.16, spawnRadius: 0.04, maxParticles: 28, rate: 22 },
    { position: [225.28, -49.0, 6.66], light: true, lightIntensity: 14.5, lightDistance: 22, size: 0.16, spawnRadius: 0.04, maxParticles: 28, rate: 22 },
    { position: [246.15, -49.0, 11.17], light: true, lightIntensity: 14.5, lightDistance: 22, size: 0.16, spawnRadius: 0.04, maxParticles: 28, rate: 22 },
    { position: [246.15, -49.0, 7.01], light: true, lightIntensity: 14.5, lightDistance: 22, size: 0.16, spawnRadius: 0.04, maxParticles: 28, rate: 22 },
    // Lower Kingdom G3 curved corridor wall torches (offset +0.23m out from brick wall over cup center)
    { position: [242.19, -48.96, -54.12], light: true, lightIntensity: 13.0, lightDistance: 19, size: 0.15, spawnRadius: 0.04, maxParticles: 26, rate: 20 },
    { position: [237.84, -49.19, -54.12], light: true, lightIntensity: 13.0, lightDistance: 19, size: 0.15, spawnRadius: 0.04, maxParticles: 26, rate: 20 },
    // Lower Kingdom L09 Archive wall sconces (A03_L09_Prop_WallSconces)
    { position: [216.62, -47.92, -70.59], light: true, lightIntensity: 11.0, lightDistance: 16, size: 0.12, spawnRadius: 0.03, maxParticles: 20, rate: 16 },
    { position: [216.62, -47.92, -75.54], light: true, lightIntensity: 11.0, lightDistance: 16, size: 0.12, spawnRadius: 0.03, maxParticles: 20, rate: 16 },
    { position: [232.55, -48.87, -57.2], light: true, lightIntensity: 11.0, lightDistance: 16, size: 0.12, spawnRadius: 0.03, maxParticles: 20, rate: 16 },
    { position: [225.37, -48.87, -56.55], light: true, lightIntensity: 11.0, lightDistance: 16, size: 0.12, spawnRadius: 0.03, maxParticles: 20, rate: 16 },
    { position: [232.82, -48.87, -65.54], light: true, lightIntensity: 11.0, lightDistance: 16, size: 0.12, spawnRadius: 0.03, maxParticles: 20, rate: 16 },
]);

// #AI GEN - Prompt: Strictly motivated POI and existing-chandelier PointLights (all unmotivated floating wall lights removed)
export const WORLD_ACCENT_LIGHTS = Object.freeze([
    { marker: "WATER_C05_FOUNTAIN", offset: [0, 1.6, 0], color: 0x7dd3fc, intensity: 6.0, distance: 16, decay: 1.7 },
    { marker: "BOSS_GERON", offset: [0, 5.5, 0], color: 0xffb36b, intensity: 10.0, distance: 30, decay: 1.5 },
    { marker: "INTERACT_T03_FINAL_CHOICE", offset: [0, 5.5, 0], color: 0xffe4b5, intensity: 11.0, distance: 20, decay: 1.6 }, // AIMOD: raised from 2.2, because the King now waits below it and it would sit inside his body
    { marker: "REST_MEMORY_ECHO_L05", offset: [0, 3.8, 0], color: 0x9ec5fe, intensity: 12.0, distance: 26, decay: 1.5 },
    // Existing baked chandeliers in L09 Archive & T02 Boss King Throne Room
    { position: [228.82, -47.5, -61.34], color: 0xffab5e, intensity: 16.0, distance: 28, decay: 1.45 },
    { position: [222.06, -45.5, -127.49], color: 0xffbe78, intensity: 20.0, distance: 38, decay: 1.35 },
]);

export const WORLD_FOG_GATES = Object.freeze([
    {
        marker: "FOG_GATE_C05",
        width: 10.2,
        height: 7.8,
        yawOffset: Math.PI / 2,
        color: 0x8ea0b8,
        opacity: 1.0, // AIMOD: 0.78 to 1.0, you can't see through a fog gate
        speed: 0.35,
        arched: true,
        entrySide: -1, // AIMOD: flipped to -1 so player enters from Castle Town (-X) toward Geron (+X)
    },
    {
        marker: "FOG_GATE_G4",
        width: 7.4,
        height: 6.2,
        yawOffset: Math.PI / 2,
        color: 0x859ab5,
        opacity: 1.0, // AIMOD: 0.78 to 1.0, you can't see through a fog gate
        speed: 0.42,
        arched: true,
        entrySide: -1, // AIMOD: flipped to -1 so player enters from L10 (+Z) toward Boss King (-Z)
    },
    /** AIGEN
     * prompt: block the way from Geron's court to the undercroft with a fog wall that disappears once he is defeated
     */
    {
        marker: "MARKER_GATE_G1",
        width: 5.8, // the corridor behind the arch is 5.7 m wide
        height: 5, // the arch is 4.6 m high
        color: 0x8ea0b8,
        opacity: 1.0,
        speed: 0.35,
        arched: false,
        opensAfter: "geron", // nobody can push through this one
    },
]);

export function configurePostProcessing(renderManager, graphicsSettings = {}, presetName = "soulsSurface") {
    if (!renderManager) return;
    const preset = POST_PROCESSING_PRESETS[presetName] ?? POST_PROCESSING_PRESETS.soulsSurface;

    if (!renderManager.getEffect("bloom")) {
        renderManager.addEffect("bloom", preset.bloom);
    }
    if (!renderManager.getEffect("vignette")) {
        renderManager.addEffect("vignette", preset.vignette);
    }
    if (!renderManager.getEffect("toneMapping")) {
        renderManager.addEffect("toneMapping", preset.toneMapping);
    }
    if (preset.smaa && !renderManager.getEffect("smaa")) {
        renderManager.addEffect("smaa");
    }

    syncPostProcessingSettings(renderManager, graphicsSettings);
}

export function syncPostProcessingSettings(renderManager, graphicsSettings = {}) {
    if (!renderManager) return;
    if (renderManager.getEffect("bloom")) {
        renderManager.setEffectEnabled("bloom", graphicsSettings.bloom ?? true);
    }
    if (renderManager.getEffect("vignette")) {
        renderManager.setEffectEnabled("vignette", graphicsSettings.vignette ?? true);
    }
}

export function colorFromHex(hex) {
    return new THREE.Color(hex);
}
