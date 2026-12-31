/** AIGEN
 * prompt: define the new Mnelum Kingdom (v2) map bundles, merged markers, height mapping (depthY), area rules, and save slot for MAP_LOADER_PLAN Phase 1
 */
const ready = Object.freeze(["forest", "town", "castle", "lower"]);

const bundles = Object.freeze([
    Object.freeze({
        id: "forest",
        group: "surface",
        visual: null,
        collider: "/models/map_v2/forest_collider.glb",
        far: null,
    }),
    Object.freeze({
        id: "town",
        group: "surface",
        visual: null,
        collider: "/models/map_v2/town_collider.glb",
        far: null,
    }),
    Object.freeze({
        id: "castle",
        group: "surface",
        visual: null,
        collider: "/models/map_v2/castle_collider.glb",
        far: null,
    }),
    Object.freeze({
        id: "lower",
        group: "lower",
        visual: null,
        collider: "/models/map_v2/lower_collider.glb",
        far: null,
    }),
]);

const markers = Object.freeze({
    forest: "/models/map_v2/forest_markers.json",
    town: "/models/map_v2/town_markers.json",
    castle: "/models/map_v2/castle_markers.json",
    lower: "/models/map_v2/lower_markers.json",
});

// First match wins; Lower Kingdom ends at y -55 so its banner shows on arrival at the bottom of the lift.
const areas = Object.freeze([
    Object.freeze({ id: "lower_kingdom", name: "Lower Kingdom", min: [270, -120, -400], max: [600, -55, 200] }),
    Object.freeze({ id: "forest", name: "Forest", min: [-800, -60, -300], max: [-19.31, 80, 300] }),
    Object.freeze({ id: "castle", name: "Castle", min: [263, -55, -300], max: [600, 80, 300] }),
    Object.freeze({ id: "castle", name: "Castle", min: [225, -55, 23.1], max: [600, 80, 300] }),
    Object.freeze({ id: "kingdom_town", name: "Kingdom Town", min: [-19.31, -55, -300], max: [600, 80, 300] }),
]);

/** Map v2 world height into MVP height space so culling, shadows, fog, ambience, and reverb thresholds keep working. */
function depthY(position) {
    if (!position) return 0;
    const { x, y } = position;
    // Only the lift shaft and the Lower Kingdom count as underground
    if (x < 270 || y > -25) return Math.max(y, -12);
    return -12 - (-25 - y) * 1.3; // grows evenly during the lift ride
}

/** First match wins: lower -> forest -> castle -> town. */
function areaAt(position) {
    if (!position) return "forest";
    const { x, y, z } = position;
    if (x > 270 && y < -30) return "lower";
    if (x < -19.31) return "forest";
    if (x > 263 || (x > 225 && z > 23.1)) return "castle";
    return "town";
}

const v2 = Object.freeze({
    id: "v2",
    isV2: true,
    saveSlot: "progress_v2",
    useMvpTemplates: false,
    ready,
    bundles,
    markers,
    ladderModels: Object.freeze(["/models/map_v2/forest_ladders.glb"]), // AIGEN: standalone ladder GLBs (never preloaded or merged)
    visibilityAreas: null,
    areas,
    killPlaneY: -110,
    cameraFar: 900,
    forestTownX: -19.3,
    underground: Object.freeze({
        surfaceHideY: -30,
        lowerShowY: -18,
        shadowFadeTop: -16,
        shadowFadeBottom: -20,
        dimTop: -16,
        dimBottom: -24,
        navLowerY: -30,
    }),
    depthY,
    areaAt,
});

export default v2;
