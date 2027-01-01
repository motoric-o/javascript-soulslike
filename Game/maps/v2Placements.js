/** AIGEN
 * prompt: everything that stands on the new map: enemy types, items, Memory Echoes, people, gates, levers, one-way doors, the lift and the goTo() spots (MAP_LOADER_PLAN Phase 2)
 * - Places come from the markers of the four areas. An entry is skipped until its `area` is in the `ready` list of v2.js. See placement.js for the fields.
 * - Yaw comes from the marker, except where one is given here.
 */
import { tutorialText } from "../data/tutorials.js"; // AIGEN

const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;
const GHOST = "./models/Ghost1/Ghost1.glb";

/** The types the enemy markers use. Written down because their models load before the markers do. */
export const enemyTypes = Object.freeze([
    "bandit", "bandit_crossbow", "guard_knight", "guard_crossbow", "guard_veteran", "elite_shield", "elite_greatsword", "remnant_knight",
]);

const item = (area, marker, look, ...drops) => ({ id: marker, area, marker, look, drops: drops.map(([itemId, qty = 1]) => ({ itemId, qty })) });

/** The markers' own `gives` text is for people; this table decides. look is the colour of the orb. */
export const items = Object.freeze([
    item("forest", "ITEM_F_01", "loot", ["memory_shard"]),
    item("forest", "ITEM_F_02", "loot", ["memory_shard"]),
    item("forest", "ITEM_F_03", "equipment", ["kite_shield_bash"]),
    item("forest", "ITEM_F_04", "loot", ["memory_shard"]),
    item("town", "ITEM_T_01", "equipment", ["crossbow"], ["bolt", 6]),
    item("town", "ITEM_T_02", "loot", ["memory_shard", 2]),
    item("town", "ITEM_T_03", "loot", ["memory_shard", 2], ["bolt", 6]),
    item("town", "ITEM_T_04", "equipment", ["knight_greatsword"]),
    item("town", "ITEM_T_05", "equipment", ["tower_shield"]),
    item("lower", "ITEM_L_01", "loot", ["memory_shard", 3], ["bolt", 8]),
    item("lower", "ITEM_L_02", "loot", ["memory_shard", 3]),
    item("lower", "ITEM_L_03", "loot", ["memory_shard", 3]),
    item("forest", "ECHO_DEPARTED", "echo", ["reminiscence_departed"]),
    item("town", "ECHO_ABANDONED", "echo", ["reminiscence_abandoned"]),
    item("castle", "ECHO_CHAPEL", "echo", ["reminiscence_fourth"]),
    item("lower", "ECHO_UNFORGIVEN", "echo", ["reminiscence_unforgiven"]),
]);

/** None is active from the start: Orin wakes 146 m before the first one. options go to MemoryEcho. */
export const echoes = Object.freeze([
    { id: "rest_f05", name: "Ruined Camp", area: "forest", marker: "REST_MEMORY_ECHO_F05", options: { interactRadius: 1.9, modelUrl: null } },
    { id: "rest_bridge", name: "Great Bridge", area: "forest", marker: "REST_BRIDGE", options: { modelUrl: GHOST } },
    { id: "rest_square", name: "Echo Square", area: "town", marker: "REST_ECHO_SQUARE", options: { modelUrl: GHOST } },
    {
        id: "rest_c05", name: "Geron's Court", area: "town", marker: "REST_MEMORY_ECHO_C05",
        options: { modelUrl: "./models/Geron/Geron.glb", modelHeight: 3, appearsAfter: "geron", leavesAfter: "reminiscence_geron" },
    },
    { id: "rest_undercroft", name: "Undercroft", area: "castle", marker: "REST_UNDERCROFT", options: { modelUrl: GHOST } },
    { id: "rest_l05", name: "Guard Hall", area: "lower", marker: "REST_MEMORY_ECHO_L05", options: { modelUrl: GHOST } },
    { id: "rest_echo_room", name: "Echo Room", area: "lower", marker: "REST_ECHO_ROOM", options: { modelUrl: GHOST } },
    { id: "rest_t02", name: "Main Chamber", area: "lower", position: [334.7, -72.4, -249.9], options: { modelUrl: null, appearsAfter: "final_boss" } },
]);

export const npcs = Object.freeze({
    blacksmith: { area: "forest", marker: "INTERACT_UPGRADE_BOOTH" },
    spirit: { area: "forest", marker: "NPC_SPIRIT_LEVELUP" },
});

// modelSize is the real size of the model, which is scaled to width and height
const portcullis = (area, id, width, height) => ({ id, area, marker: id, kind: "portcullis", url: "/models/props/gate_s3.glb", modelSize: [3.08, 4.5], width, height });
const doors = (area, id, width, height, yaw) => ({ id, area, marker: id, kind: "doors", url: "/models/props/door_sealed.glb", modelSize: [3.24, 4], width, height, yaw });

/** GATE_CASTLE_WEST, GATE_CASTLE_EAST and DOOR_L_DECORATION never open: they are part of the map's walls. */
export const gates = Object.freeze([
    portcullis("town", "GATE_T", 12, 12),
    portcullis("castle", "GATE_C_LOWER", 6, 6),
    portcullis("castle", "GATE_C_UPPER", 6, 6),
    portcullis("lower", "GATE_L_WEST", 6, 6),
    portcullis("lower", "GATE_L_ARCHIVE", 6, 6),
    doors("lower", "GATE_L_GREAT", 9, 18),
]);

/** They swing toward +z of their yaw and open from the other side. Two of the markers point the other way, so the yaws are written here. */
export const oneWayDoors = Object.freeze([
    doors("town", "DOOR_SET_TABLE", 3, 4, 0),
    doors("town", "DOOR_T3", 3, 4.5, 0),
    doors("lower", "DOOR_CELL", 2.8, 3.5, QUARTER_TURN),
    doors("lower", "DOOR_L_SHORTCUT", 6, 6, -QUARTER_TURN),
]);

const FAR_NOTICE = "A gate has opened somewhere"; // for gates out of sight of their lever

export const levers = Object.freeze([
    { id: "LEVER_T", area: "town", marker: "LEVER_T", type: "floor", opens: ["GATE_T"], notice: FAR_NOTICE },
    { id: "LEVER_C_LIFT", area: "castle", marker: "LEVER_C_LIFT", type: "floor", opens: ["GATE_C_LOWER", "GATE_C_UPPER"], notice: FAR_NOTICE },
    { id: "LEVER_L_1", area: "lower", marker: "LEVER_L_1", type: "floor", opens: ["GATE_L_WEST"], notice: FAR_NOTICE },
    { id: "LEVER_L_2", area: "lower", marker: "LEVER_L_2", type: "floor", opens: ["GATE_L_ARCHIVE"], notice: FAR_NOTICE },
    { id: "LEVER_L_3", area: "lower", marker: "LEVER_L_3", type: "floor", opens: ["GATE_L_GREAT"] },
]);

/** It joins two areas, so it needs both. entry is the open side at the top, as [x, z]. */
export const lift = Object.freeze({
    top: { area: ["castle", "lower"], marker: "LIFT_L03_L04" },
    bottom: { area: ["castle", "lower"], marker: "LIFT_ARRIVAL_L04" },
    entry: [-1, 0],
    cableTop: 5.6, // the ceiling of the lift room
    callLever: { id: "LEVER_LIFT_CALL", area: ["castle", "lower"], marker: "LEVER_LIFT_CALL", type: "floor", springsBackAfter: 1.5 },
});

/** AIGEN
 * prompt: the bosses of the new map. The King waits at the middle of the pool, where his cutscenes show him, not at BOSS_KING
 * The arenas are 54 m wide, so the fight's own radius would reset it at their edges.
 */
export const bossArenas = Object.freeze({
    final_boss: { area: "lower", marker: "ARENA_CENTRE", gate: "FOG_GATE_G4", yaw: 0, arenaRadius: 32 },
    geron: { area: "town", marker: "BOSS_GERON", gate: "FOG_GATE_C05", yaw: -QUARTER_TURN, arenaRadius: 38 },
});

const WEST = -QUARTER_TURN;
const EAST = QUARTER_TURN;
const NORTH = HALF_TURN;
const SOUTH = 0;
const spot = (area, marker, offset, yaw) => ({ area, marker, offset, yaw });

/** goTo() in the browser console: a place beside each marker, facing it. A ladder's top is 9 m up. */
export const debugSpots = Object.freeze({
    start: spot("forest", "SPAWN_PLAYER", [0, 0, 0], EAST),
    campEcho: spot("forest", "REST_MEMORY_ECHO_F05", [3, 0, 0], WEST),
    ladderForestTop: spot("forest", "LADDER_FOREST_CLIFF", [-2.3, 9, 0], EAST),
    ladderForestBottom: spot("forest", "LADDER_FOREST_CLIFF", [3, 0, 0], WEST),
    bridgeEcho: spot("forest", "REST_BRIDGE", [3, 0, 0], WEST),
    forestToTown: spot("forest", "CONNECTION_1", [-5, 0, 0], EAST),

    squareEcho: spot("town", "REST_ECHO_SQUARE", [0, 0, 3], NORTH),
    ladderTownTop: spot("town", "LADDER_TOWN_T1", [2.3, 9, 0], WEST),
    ladderTownBottom: spot("town", "LADDER_TOWN_T1", [-3, 0, 0], EAST),
    doorSetTableInside: spot("town", "DOOR_SET_TABLE", [0, 0, -2.5], SOUTH),
    doorSetTableOutside: spot("town", "DOOR_SET_TABLE", [0, 0, 2.5], NORTH),
    doorT3Outside: spot("town", "DOOR_T3", [0, 0, -2.5], SOUTH),
    doorT3Inside: spot("town", "DOOR_T3", [0, 0, 2.5], NORTH),
    leverT: spot("town", "LEVER_T", [0, 0, 2], NORTH),
    gateT: spot("town", "GATE_T", [-6, 0, 0], EAST),
    geronEcho: spot("town", "REST_MEMORY_ECHO_C05", [0, 0, 3], NORTH),
    townToCastle: spot("town", "CONNECTION_2", [0, 0, -4], SOUTH),

    undercroftEcho: spot("castle", "REST_UNDERCROFT", [-3, 0, 0], EAST),
    gateCLower: spot("castle", "GATE_C_LOWER", [-4, 0, 0], EAST),
    gateCUpper: spot("castle", "GATE_C_UPPER", [-4, 0, 0], EAST),
    leverCLift: spot("castle", "LEVER_C_LIFT", [-2, 0, 0], EAST),
    liftTop: spot("castle", "LIFT_L03_L04", [-5, 0, 0], EAST),

    liftBottom: spot("lower", "LIFT_ARRIVAL_L04", [-5, 0, 0], EAST),
    leverLiftCall: spot("lower", "LEVER_LIFT_CALL", [2, 0, 0], WEST),
    guardHallEcho: spot("lower", "REST_MEMORY_ECHO_L05", [0, 0, 3], NORTH),
    leverL1: spot("lower", "LEVER_L_1", [0, 0, 2], NORTH),
    gateLWest: spot("lower", "GATE_L_WEST", [4, 0, 0], WEST),
    doorCellInside: spot("lower", "DOOR_CELL", [-2, 0, 0], EAST),
    doorCellOutside: spot("lower", "DOOR_CELL", [2, 0, 0], WEST),
    leverL2: spot("lower", "LEVER_L_2", [0, 0, 2], NORTH),
    gateLArchive: spot("lower", "GATE_L_ARCHIVE", [0, 0, 4], NORTH),
    leverL3: spot("lower", "LEVER_L_3", [2, 0, 0], WEST),
    gateLGreat: spot("lower", "GATE_L_GREAT", [0, 0, 5], NORTH),
    echoRoom: spot("lower", "REST_ECHO_ROOM", [-3, 0, 0], EAST),
    doorLShortcutEast: spot("lower", "DOOR_L_SHORTCUT", [2.5, 0, 0], WEST),
    doorLShortcutWest: spot("lower", "DOOR_L_SHORTCUT", [-2.5, 0, 0], EAST),
    arenaEcho: { area: "lower", position: [334.7, -72.4, -246.9], yaw: NORTH },
});

/** AIGEN
 * prompt 1: the tutorial messages of the MVP map, at places on the way through the new one
 * prompt 2: none in the camp, and each one more than 13 m from the next group and its patrol, because enemies notice the player from there
 */
const message = (id, marker, offset, area = "forest") => ({ id, text: tutorialText(id), area, marker, offset });
export const tutorials = Object.freeze([
    message("move", "SPAWN_PLAYER", [3, 0, 0]),
    message("attack", "ENEMY_STD_F_01", [-14.2, 0, 9.9]),
    message("lockon", "ENEMY_STD_F_02", [-13.2, 0, 6.5]),
    message("heal", "ENEMY_STD_F_03", [11, 0, 1.7]),
    message("elite", "ENEMY_ELITE_F_01", [-28.7, 0, 1]), // in front of the gate pillars of his clearing
    message("crossbow", "ITEM_T_01", [-2, 0, 0], "town"),
]);
