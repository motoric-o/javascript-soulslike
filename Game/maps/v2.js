/** AIGEN
 * prompt 1: define the new Mnelum Kingdom (v2) map bundles, merged markers, height mapping (depthY), area rules, and save slot for MAP_LOADER_PLAN Phase 1
 * prompt 2: list only the areas whose files are in the repository as ready, and show the forest's own visual now that it is handed in
 * prompt 3: add what stands on the map (v2Placements.js), and let Orin wake at the start until he has found a Memory Echo
 * prompt 4: add the look and sound of the map (v2Atmosphere.js)
 * prompt 5: list the paths of the enemies per area, made by tools/build-navmesh.js
 * prompt 6: draw each area in full, far or not at all, and lower the slope limits
 * - Add an area to `ready` when its collider and markers arrive, and set its `visual` and `far` when those files arrive. A listed area without files stops the game from loading.
 */
import * as atmosphere from "./v2Atmosphere.js";
import * as placements from "./v2Placements.js";

// AIMOD: only list areas whose files are in public/models/map_v2, a missing file stops the loading. Add "castle" and "lower" once they are exported
const ready = Object.freeze(["forest", "town", "castle_walls"]); // AIMOD: + town, + castle_walls. Take castle_walls out once "castle" is listed too, their files bring the same walls

const bundles = Object.freeze([
    Object.freeze({
        id: "forest",
        group: "surface",
        visual: "/models/map_v2/forest_visual.glb?v=1798773000", // AIMOD: show the finished forest instead of only its collisions
        collider: "/models/map_v2/forest_collider.glb?v=1798773000",
        lightmaps: "/models/map_v2/forest_lightmaps.json", // AIGEN: sidecar Cycles baked lightmaps (UV2)
        far: "/models/map_v2/forest_far.glb", // AIMOD: seen from the castle
    }),
    // AIGEN: prompt: show the castle's gate, outer walls and outline from the forest before the town and castle are built
    Object.freeze({
        id: "castle_walls",
        group: "surface",
        visual: "/models/map_v2/castle_walls_visual.glb?v=1798777073",
        collider: "/models/map_v2/castle_walls_collider.glb",
        lightmaps: "/models/map_v2/castle_walls_lightmaps.json", // AIGEN: sidecar Cycles baked lightmaps (UV2)
        far: null,
    }),
    Object.freeze({
        id: "town",
        group: "surface",
        visual: "/models/map_v2/town_visual.glb", // AIMOD: the town was handed in
        collider: "/models/map_v2/town_collider.glb",
        far: "/models/map_v2/town_far.glb",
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

/** AIGEN
 * prompt 1: what is drawn while the player is in each area: `full`, `far` (the simple model) or, if it isn't listed, nothing
 * prompt 2: no fog density of their own, so the whole surface keeps the clear air of `night`. An area can still get its own `fogDensity`
 * - The area changes only when he leaves its box and is in another one, so the boxes overlap to keep it from flickering
 * - Geron's court and the cellars are over the border of the castle, but still in the box of the town, which shows everything
 * - deep_forest, echo_ledge and field are parts of the forest without files of their own
 */
const box = (min, max) => Object.freeze({ min, max });
const AROUND_FOREST = { full: ["forest", "town"], far: ["castle"] };
const visibilityAreas = Object.freeze([
    { id: "forest", box: box([-800, -60, -300], [-288, 80, 300]), ...AROUND_FOREST },
    { id: "deep_forest", box: box([-300, -60, -300], [-212, -17, 300]), ...AROUND_FOREST },
    { id: "echo_ledge", box: box([-300, -20, -300], [-212, 80, 300]), ...AROUND_FOREST },
    { id: "field", box: box([-224, -60, -300], [-10, 80, 300]), ...AROUND_FOREST },
    { id: "town", box: box([-28, -60, -300], [270, 80, 300]), full: ["forest", "castle"], far: [] },
    { id: "castle", box: box([255, -45, -300], [600, 80, 300]), full: ["town"], far: ["forest"] },
    // the castle stays until depthY hides the whole surface, or the lift would ride through an empty shaft
    { id: "lower", box: box([270, -120, -400], [600, -30, 300]), full: ["castle"], far: [] },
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

// Made by `npm run build:navmesh -- <area>`. Run it again whenever the collider or the markers of an area change
const navmeshes = Object.freeze({
    forest: "/models/map_v2/forest_navmesh.json",
    town: "/models/map_v2/town_navmesh.json",
    castle: "/models/map_v2/castle_navmesh.json",
    lower: "/models/map_v2/lower_navmesh.json",
});

const v2 = Object.freeze({
    id: "v2",
    isV2: true,
    saveSlot: "progress_v2",
    useMvpTemplates: false,
    ready,
    bundles,
    markers,
    navmeshes, // AIGEN
    ladderModels: Object.freeze(["/models/map_v2/forest_ladders.glb"]), // AIGEN: standalone ladder GLBs (never preloaded or merged)
    visibilityAreas, // AIGEN
    slopes: Object.freeze({ climb: 48, slide: 43 }), // AIGEN: degrees. The steepest stairs have 37, and closed ground has 50 or more
    areas,
    killPlaneY: -110,
    slipAngle: (50 * Math.PI) / 180, // AIGEN: prompt: the player slips on steeper ground, so a ledge doesn't stop his fall
    // AIGEN: prompt: he slips when he falls into the broken hole of the bridge. Nothing below the deck (y -39.4) holds him, whatever its shape
    slipZones: Object.freeze([
        Object.freeze({ min: [-135, -78, 48.5], max: [-24, -39.9, 63.7] }),
    ]),
    // AIGEN: prompt: the river in the ravine kills on touch. Its surface is at y -78.6; the walkable stream lies about 39 m higher
    deadlyWater: Object.freeze([
        Object.freeze({ min: [-150, -140, -320], max: [-21, -78.6, 320] }),
    ]),
    // AIGEN: prompt 1: a vibrant, bright night: strong moonlight, bluish shadows, and air clear enough to see the castle from the camp
    // prompt 2: that was too bright; as dark as the old map again, but bluish, with moon rays
    night: Object.freeze({
        fogColor: 0x30496f,
        fogDensity: 0.0012,
        ambientColor: 0x86a8ff,
        ambientIntensity: 0.5,
        hemiSkyColor: 0x7fa6ff,
        hemiGroundColor: 0x2b3a55,
        hemiIntensity: 0.92,
        sunColor: 0xcfe0ff,
        sunIntensity: 1.9,
    }),
    sky: Object.freeze({ tint: 0x7d95bd, contrast: 1.4, horizon: Object.freeze([0.0, 0.3]) }),
    // AIGEN: prompt: a moon that shines almost like a sun, with rays that come from it
    // It hangs low over the castle, so the third-person camera sees it. The light comes from the same side but higher, or the cliffs would shade everything
    moon: Object.freeze({
        toward: Object.freeze([95, 31, 5]), // x is east, y up, z south
        color: 0xdbe7ff,
        size: 1.9, // radius in degrees
        rays: 0.8, // strength of the rays around the moon itself
        air: 0.0055, // strength of the volumetric light, which shows in every direction
    }),
    sunOffset: Object.freeze([72, 66, 4]),
    rim: 0.7, // AIGEN: prompt: strength of the moonlit edge on the player and the enemies
    mist: Object.freeze({ color: 0x5f7899, flies: 5 }), // AIGEN: prompt: low mist and fireflies near the water; flies: how many over each patch
    // AIGEN: prompt: a slight colour tint for every area. dark and light multiply the dark and the light parts; 1 changes nothing
    looks: Object.freeze({
        forest: Object.freeze({ dark: [0.9, 1.0, 1.1], light: [0.97, 1.0, 1.03], saturation: 1.06 }),
        // AIMOD: prompt: match Kingdom Town color grading to the Forest's cool moonlit palette for a seamless transition across the bridge
        town: Object.freeze({ dark: [0.9, 1.0, 1.1], light: [0.97, 1.0, 1.03], saturation: 1.06 }),
        castle: Object.freeze({ dark: [0.96, 0.97, 1.08], light: [1.03, 1.0, 0.97], saturation: 0.9 }),
        lower: Object.freeze({ dark: [0.86, 0.98, 1.16], light: [0.94, 1.0, 1.06], saturation: 0.92 }),
    }),
    cameraFar: 1400, // AIMOD: the castle is about 800 m from the camp
    forestTownX: -19.3,
    underground: Object.freeze({
        surfaceHideY: -30,
        lowerShowY: -18,
        shadowFadeTop: -16,
        shadowFadeBottom: -20,
        dimTop: -16,
        dimBottom: -24,
    }),
    depthY,
    areaAt,
    respawnsAtStart: true, // AIGEN: dying before the first Memory Echo leads back to SPAWN_PLAYER
    ...placements, // AIGEN
    ...atmosphere, // AIGEN
});

export default v2;
