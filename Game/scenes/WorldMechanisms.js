/** AIGEN
 * prompt 1: place the shortcut levers and gates in the world from a table; positions come from the map markers
 * prompt 2: add the door between L08 and L07, which only opens from the L08 side
 * prompt 3: add the lift between L03 and L04 with its call lever A
 * prompt 4: add gate G1 behind Geron, which has no lever: it opens when he is beaten, so nobody can leave his fight or walk past him
 * Lever F opens the postern (S2), B opens S3, C opens G3 and D opens S4.
 */
import * as THREE from "three";
import Lever from "../entities/Lever.js";
import Lift, { LIFT_STATES } from "../entities/Lift.js";
import OneWayDoor from "../entities/OneWayDoor.js";
import ShortcutGate from "../entities/ShortcutGate.js";
import { STATES } from "../entities/Character.js";
import { game } from "../scripts/Game.js"; // AIGEN
import { isBossDefeated } from "../scripts/core/BossProgress.js"; // AIGEN
import { isOpened, markOpened } from "../scripts/core/Mechanisms.js"; // AIMOD: + markOpened

const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;
const NOTICE_TIME = 3;

/** offset is added to the marker. GATE_S2 marks the left hinge, not the middle. */
const GATES = [
    { id: "GATE_S2", marker: "GATE_S2", offset: [2.325, 0, 0], kind: "doors", url: "/models/props/door_postern.glb", yaw: 0, width: 4.65, height: 3.58 },
    { id: "GATE_S3", marker: "MARKER_GATE_S3", kind: "portcullis", url: "/models/props/gate_s3.glb", yaw: QUARTER_TURN, width: 3.08, height: 4.5 },
    { id: "GATE_G3", marker: "MARKER_GATE_G3", kind: "portcullis", url: "/models/props/gate_g3.glb", yaw: 0, width: 4.4, height: 4.5 },
    { id: "GATE_S4", marker: "MARKER_GATE_S4", kind: "portcullis", url: "/models/props/gate_s4.glb", yaw: QUARTER_TURN, width: 3.48, height: 4.5 },
    { id: "GATE_G1", marker: "MARKER_GATE_G1", kind: "portcullis", url: "/models/props/gate_g3.glb", yaw: 0, width: 5.72, height: 4.5, scale: [1.3, 1, 1] }, // AIGEN: G3's model, stretched until it has its own
];

/** The map has no marker for this door, so its position was measured from the opening. It swings toward L07 (+z). */
const ONE_WAY_DOOR = { id: "DOOR_L08_L07", position: [258.37, -52.5, -58.5], kind: "doors", url: "/models/props/door_sealed.glb", yaw: 0, width: 3.24, height: 4 };

/** yaw is the way Orin faces while pulling; the markers' own rotations don't say. LEVER_F floats 2 cm above its pedestal. */
const LEVERS = [
    { id: "LEVER_F", marker: "LEVER_F", offset: [0, -0.02, 0], type: "pedestal", yaw: 0, opens: "GATE_S2" },
    { id: "LEVER_B", marker: "MARKER_LEVER_B", type: "floor", yaw: 0, opens: "GATE_S3" },
    { id: "LEVER_C", marker: "MARKER_LEVER_C", type: "floor", yaw: -QUARTER_TURN, opens: "GATE_G3", notice: "A gate has opened somewhere" },
    { id: "LEVER_D", marker: "MARKER_LEVER_D", type: "floor", yaw: HALF_TURN, opens: "GATE_S4" },
];

function placeOf(scene, { marker, offset = [0, 0, 0] }) {
    const found = scene.getMarker(marker);
    if (!found) throw new Error(`[WorldMechanisms] the map has no marker "${marker}"`);
    return new THREE.Vector3(...found.position).add(new THREE.Vector3(...offset));
}

/** Calls the lift down; it can't be sent up from below, because the plate does that. */
const LIFT_LEVER = { id: "LEVER_A", marker: "MARKER_LEVER_A", type: "floor", yaw: 0, springsBackAfter: 1.5 };

/** Call while the scene is being built, because bodies register when it is entered. */
export async function createWorldMechanisms(scene) {
    const notice = { text: "", time: 0 };
    if (isBossDefeated("geron")) markOpened("GATE_G1"); // AIGEN: also after closeAll(), or the way on would stay shut
    const gates = await Promise.all(GATES.map((entry) => ShortcutGate.create(scene, { ...entry, position: placeOf(scene, entry) })));
    const levers = await Promise.all(LEVERS.map((entry) => Lever.create(scene, {
        ...entry,
        position: placeOf(scene, entry),
        canPull: () => !isOpened(entry.opens),
        onPull: () => {
            gates.find((gate) => gate.id === entry.opens).open();
            if (entry.notice) Object.assign(notice, { text: entry.notice, time: NOTICE_TIME });
        },
    })));

    // AIGEN
    // prompt: Geron's defeat opens the gate to the undercroft
    const offDefeated = game.Event.on("boss:defeated", ({ id }) => {
        if (id === "geron") gates.find((gate) => gate.id === "GATE_G1").open();
    });

    const sealedDoor = await ShortcutGate.create(scene, { ...ONE_WAY_DOOR, position: new THREE.Vector3(...ONE_WAY_DOOR.position) });
    gates.push(sealedDoor);
    const lift = await Lift.create(scene, {
        top: placeOf(scene, { marker: "LIFT_L03_L04" }),
        bottomY: placeOf(scene, { marker: "LIFT_ARRIVAL_L04" }).y,
    });
    let playerPos = null; // of the last update, for the lever's callback
    levers.push(await Lever.create(scene, {
        ...LIFT_LEVER,
        position: placeOf(scene, LIFT_LEVER),
        canPull: () => lift.state === LIFT_STATES.TOP,
        onPull: () => lift.call(LIFT_STATES.BOTTOM, playerPos),
    }));
    const interactables = [...levers, new OneWayDoor(sealedDoor, { width: ONE_WAY_DOOR.width })];

    // Shares the prompt line: a real prompt always wins, and only the notice's own text is taken down
    const updateNotice = (dt, player, screenBanner) => {
        if (!notice.text || !screenBanner) return;
        notice.time -= dt;
        const isShown = screenBanner.promptText === notice.text;
        if (notice.time <= 0 || player.state === STATES.DEAD) {
            if (isShown) screenBanner.hideInteractionPrompt();
            notice.text = "";
        } else if (!screenBanner.promptText) {
            screenBanner.showInteractionPrompt(notice.text);
        }
    };

    return {
        gates,
        lift,
        interactables,
        /** Must run right after player.controls.update(), so the lift and its rider move in the same tick. */
        updateLift(dt, player) {
            playerPos = player.model.getPosition();
            lift.update(dt, player);
        },
        /** Must run right after the enemies' update. */
        carryEnemies: (dt) => lift.carryEnemies(dt, scene.enemies, scene.lootOrbs),
        update(dt, player, screenBanner, target) {
            for (const item of interactables) item.update(dt, player, screenBanner, item === target);
            for (const gate of gates) gate.update(dt);
            updateNotice(dt, player, screenBanner);
        },
        destroy() {
            offDefeated(); // AIGEN
            for (const item of [...levers, ...gates, lift]) item.destroy(); // the one-way door owns nothing itself
        },
    };
}
