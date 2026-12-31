/** AIGEN
 * prompt 1: wrap the existing MVP map definition with map-loader fields (markers, AreaBanner areas, depthY, forestTownX, saveSlot) without changing any MVP values
 * prompt 2: hold the Memory Echoes, people, gates, one-way door, levers, lift and goTo() spots of this map, moved here from MainLoop.js and WorldMechanisms.js with the same values
 * prompt 3: hold where the bosses stand, their fog gates, the moods and the lamps of this map, so the new map can have its own
 * prompt 4: hold the slope limits and the tutorial messages of this map, with the same values
 */
import { WORLD_ACCENT_LIGHTS, WORLD_ATMOSPHERE_ZONES, WORLD_BRAZIER_FLAMES, WORLD_FOG_GATES, WORLD_TORCH_LANDMARKS } from "../config/atmosphere/presets.js";
import { AREAS } from "../data/areas.js";
import { DEBUG_SPOTS } from "../data/debugSpots.js";
import { MVP_MAP } from "../data/maps/mvp.js";
import { TUTORIAL_MESSAGES } from "../data/tutorials.js";

const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;
const GHOST = "./models/Ghost1/Ghost1.glb";

// Fast travel names without the codes of the map. position is only used when there is no marker. options go to MemoryEcho
const echoes = Object.freeze([
    // a small radius so it doesn't overlap the Spirit's prompt; nobody else stands here, because the level-up Spirit is this echo's person
    { id: "rest_f05", name: "Forest Camp", marker: "REST_MEMORY_ECHO_F05", position: [3.125, 0.0759, -8.75], activated: true, options: { interactRadius: 1.9, modelUrl: null } },
    // outside the shortcut door from the forest to the town (GATE_S2): the flat ground west of it, clear of its wings when they swing open
    { id: "rest_s2", name: "Castle Postern", position: [148, -14, 60], options: { modelUrl: GHOST } },
    {
        // only there once Geron is beaten; he stands here, as tall as in his fight, until his echo is released
        id: "rest_c05", name: "Geron's Court", marker: "REST_MEMORY_ECHO_C05", position: [240.39, -12.42, -9.48],
        options: { modelUrl: "./models/Geron/Geron.glb", modelHeight: 3, appearsAfter: "geron", leavesAfter: "reminiscence_geron" },
    },
    // already active on the dev server so the Lower Kingdom and final arena lighting can be checked; still dormant in builds
    { id: "rest_l05", name: "Guard Hall", marker: "REST_MEMORY_ECHO_L05", position: [235.69, -52.005, 8.17], activated: import.meta.env.DEV, options: { modelUrl: GHOST } },
    // in the final arena once the First Remnant is dead, without a person: in view from the door, past its pillars and outside the pool where his echo waits
    { id: "rest_t02", name: "Main Chamber", position: [215.5, -52, -121], options: { modelUrl: null, appearsAfter: "final_boss" } },
]);

const npcs = Object.freeze({
    blacksmith: { marker: "INTERACT_UPGRADE_BOOTH", position: [8.375, 0, -16.5], yaw: -Math.PI * 0.25 },
    spirit: { position: [5.9, 0.07, -7.9], yaw: -0.4 }, // to the right of the camp's echo and a bit farther, so they don't overlap; turned a little towards it
});

// offset is added to the marker. GATE_S2 marks the left hinge, not the middle
const gates = Object.freeze([
    { id: "GATE_S2", marker: "GATE_S2", offset: [2.325, 0, 0], kind: "doors", url: "/models/props/door_postern.glb", yaw: 0, width: 4.65, height: 3.58 },
    { id: "GATE_S3", marker: "MARKER_GATE_S3", kind: "portcullis", url: "/models/props/gate_s3.glb", yaw: QUARTER_TURN, width: 3.08, height: 4.5 },
    { id: "GATE_G3", marker: "MARKER_GATE_G3", kind: "portcullis", url: "/models/props/gate_g3.glb", yaw: 0, width: 4.4, height: 4.5 },
    { id: "GATE_S4", marker: "MARKER_GATE_S4", kind: "portcullis", url: "/models/props/gate_s4.glb", yaw: QUARTER_TURN, width: 3.48, height: 4.5 },
]);

// The map has no marker for this door, so its position was measured from the opening. It swings toward L07 (+z)
const oneWayDoors = Object.freeze([
    { id: "DOOR_L08_L07", position: [258.37, -52.5, -58.5], kind: "doors", url: "/models/props/door_sealed.glb", yaw: 0, width: 3.24, height: 4 },
]);

// yaw is the way Orin faces while pulling; the markers' own rotations don't say. LEVER_F floats 2 cm above its pedestal
const levers = Object.freeze([
    { id: "LEVER_F", marker: "LEVER_F", offset: [0, -0.02, 0], type: "pedestal", yaw: 0, opens: ["GATE_S2"] },
    { id: "LEVER_B", marker: "MARKER_LEVER_B", type: "floor", yaw: 0, opens: ["GATE_S3"] },
    { id: "LEVER_C", marker: "MARKER_LEVER_C", type: "floor", yaw: -QUARTER_TURN, opens: ["GATE_G3"], notice: "A gate has opened somewhere" },
    { id: "LEVER_D", marker: "MARKER_LEVER_D", type: "floor", yaw: HALF_TURN, opens: ["GATE_S4"] },
]);

// The lever calls the lift down; it can't be sent up from below, because the plate does that
const lift = Object.freeze({
    top: { marker: "LIFT_L03_L04" },
    bottom: { marker: "LIFT_ARRIVAL_L04" },
    callLever: { id: "LEVER_A", marker: "MARKER_LEVER_A", type: "floor", yaw: 0, springsBackAfter: 1.5 },
});

// yaw: the way he faces, toward the entrance. Without arenaRadius it is the one in BossEncounter.js
const bossArenas = Object.freeze({
    final_boss: { marker: "BOSS_KING", gate: "FOG_GATE_G4", yaw: 0 },
    geron: { marker: "BOSS_GERON", gate: "FOG_GATE_C05", yaw: -QUARTER_TURN },
});

const mvp = Object.freeze({
    ...MVP_MAP,
    id: "mvp",
    isV2: false,
    saveSlot: "progress",
    useMvpTemplates: true,
    visibilityAreas: MVP_MAP.areas,
    areas: AREAS,
    bundles: null,
    forestTownX: 108,
    depthY: (position) => (position ? position.y : 0),
    areaAt: () => null,
    echoes,
    npcs,
    gates,
    oneWayDoors,
    levers,
    lift,
    bossArenas,
    fogGates: WORLD_FOG_GATES,
    atmosphereZones: WORLD_ATMOSPHERE_ZONES,
    lamps: { accents: WORLD_ACCENT_LIGHTS, torches: WORLD_TORCH_LANDMARKS, braziers: WORLD_BRAZIER_FLAMES }, // the sconces and chandeliers come with the templates of its model
    debugSpots: DEBUG_SPOTS,
    slopes: Object.freeze({ climb: 65, slide: 60 }), // degrees: steeper ground can't be climbed, and he slides down from "slide" on
    tutorials: TUTORIAL_MESSAGES,
});

export default mvp;
