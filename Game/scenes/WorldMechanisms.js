/** AIGEN
 * prompt 1: place the shortcut levers and gates in the world from a table; positions come from the map markers
 * prompt 2: add the door between L08 and L07, which only opens from the L08 side
 * prompt 3: add the lift between L03 and L04 with its call lever A
 * prompt 4: the tables moved into the map definition (maps/mvp.js, maps/v2Placements.js), so both maps use this file
 * On the MVP map, lever F opens the postern (S2), B opens S3, C opens G3 and D opens S4.
 */
import Lever from "../entities/Lever.js";
import Lift, { LIFT_STATES } from "../entities/Lift.js";
import OneWayDoor from "../entities/OneWayDoor.js";
import ShortcutGate from "../entities/ShortcutGate.js";
import { STATES } from "../entities/Character.js";
import { isOpened } from "../scripts/core/Mechanisms.js";
import { MAP } from "../maps/index.js"; // AIGEN
import { placeEntry } from "../maps/placement.js"; // AIGEN

const NOTICE_TIME = 3;

/** Call while the scene is being built, because bodies register when it is entered. */
export async function createWorldMechanisms(scene, mapDef = MAP) {
    const notice = { text: "", time: 0 };
    // AIGEN: entries whose area isn't there yet are left out
    const placed = (entries) => entries.map((entry) => ({ entry, place: placeEntry(scene, mapDef, entry) })).filter(({ place }) => place);

    const gates = await Promise.all(placed(mapDef.gates).map(({ entry, place }) => ShortcutGate.create(scene, { ...entry, ...place })));
    const levers = await Promise.all(placed(mapDef.levers).map(({ entry, place }) => Lever.create(scene, {
        ...entry,
        ...place,
        canPull: () => entry.opens.some((id) => !isOpened(id)),
        onPull: () => {
            for (const id of entry.opens) gates.find((gate) => gate.id === id)?.open(); // AIMOD: one lever may open several gates
            if (entry.notice) Object.assign(notice, { text: entry.notice, time: NOTICE_TIME });
        },
    })));

    // AIMOD: any number of one-way doors
    const oneWayDoors = await Promise.all(placed(mapDef.oneWayDoors).map(async ({ entry, place }) => {
        const gate = await ShortcutGate.create(scene, { ...entry, ...place });
        gates.push(gate);
        return new OneWayDoor(gate, { width: entry.width });
    }));

    // AIMOD: no lift until both of its floors are there
    const top = placeEntry(scene, mapDef, mapDef.lift.top);
    const bottom = placeEntry(scene, mapDef, mapDef.lift.bottom);
    const lift = top && bottom
        ? await Lift.create(scene, { top: top.position, bottomY: bottom.position.y, entry: mapDef.lift.entry, cableTop: mapDef.lift.cableTop })
        : null;
    let playerPos = null; // of the last update, for the lever's callback
    if (lift) {
        for (const { entry, place } of placed([mapDef.lift.callLever])) {
            levers.push(await Lever.create(scene, {
                ...entry,
                ...place,
                canPull: () => lift.state === LIFT_STATES.TOP,
                onPull: () => lift.call(LIFT_STATES.BOTTOM, playerPos),
            }));
        }
    }
    const interactables = [...levers, ...oneWayDoors];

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
            if (!lift) return; // AIGEN
            playerPos = player.model.getPosition();
            lift.update(dt, player);
        },
        /** Must run right after the enemies' update. */
        carryEnemies: (dt) => lift?.carryEnemies(dt, scene.enemies, scene.lootOrbs),
        update(dt, player, screenBanner, target) {
            for (const item of interactables) item.update(dt, player, screenBanner, item === target);
            for (const gate of gates) gate.update(dt);
            updateNotice(dt, player, screenBanner);
        },
        destroy() {
            for (const item of [...levers, ...gates, lift]) item?.destroy(); // the one-way door owns nothing itself
        },
    };
}
