/** AIGEN
 * prompt 1: define the new Mnelum Kingdom (v2) map bundles, merged markers, height mapping (depthY), area rules, and save slot for MAP_LOADER_PLAN Phase 1
 * prompt 2: list only the areas whose files are in the repository as ready, and show the forest's own visual now that it is handed in
 * prompt 3: add what stands on the map (v2Placements.js), and let Orin wake at the start until he has found a Memory Echo
 * prompt 4: add the look and sound of the map (v2Atmosphere.js)
 * prompt 5: list the paths of the enemies per area, made by tools/build-navmesh.js
 * prompt 6: draw each area in full, far or not at all, with its own fog density, and lower the slope limits
 * - Add an area to `ready` when its collider and markers arrive, and set its `visual` and `far` when those files arrive. A listed area without files stops the game from loading.
 */
import * as atmosphere from "./v2Atmosphere.js";
import * as placements from "./v2Placements.js";

const ready = Object.freeze(["forest", "town"]); // AIMOD: + town

const bundles = Object.freeze([
    Object.freeze({
        id: "forest",
        group: "surface",
        visual: "/models/map_v2/forest_visual.glb",
        collider: "/models/map_v2/forest_collider.glb",
        far: "/models/map_v2/forest_far.glb",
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
 * prompt 2: thick mist only in the deep forest; clear air in the camp, on the hillside and on the bridge, so the way ahead can be seen
 * - The area changes only when he leaves its box and is in another one, so the boxes overlap to keep it from flickering
 * - Geron's court and the cellars are over the border of the castle, but still in the box of the town, which shows everything
 * - deep_forest, echo_ledge and field are parts of the forest without files of their own
 */
const box = (min, max) => Object.freeze({ min, max });
const CLEAR_AIR = 0.0022;
const AROUND_FOREST = { full: ["forest", "town"], far: ["castle"] };
const visibilityAreas = Object.freeze([
    { id: "forest", box: box([-800, -60, -300], [-288, 80, 300]), ...AROUND_FOREST, fogDensity: CLEAR_AIR },
    { id: "deep_forest", box: box([-300, -60, -300], [-212, -17, 300]), ...AROUND_FOREST, fogDensity: 0.035 },
    { id: "echo_ledge", box: box([-300, -20, -300], [-212, 80, 300]), ...AROUND_FOREST, fogDensity: CLEAR_AIR },
    { id: "field", box: box([-224, -60, -300], [-10, 80, 300]), ...AROUND_FOREST, fogDensity: CLEAR_AIR },
    { id: "town", box: box([-28, -60, -300], [270, 80, 300]), full: ["forest", "castle"], far: [], fogDensity: 0.0045 },
    { id: "castle", box: box([255, -45, -300], [600, 80, 300]), full: ["town"], far: ["forest"], fogDensity: 0.0045 },
    // the castle stays until depthY hides the whole surface, or the lift would ride through an empty shaft
    { id: "lower", box: box([270, -120, -400], [600, -30, 300]), full: ["castle"], far: [], fogDensity: 0.0045 },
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
    cameraFar: 900,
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
