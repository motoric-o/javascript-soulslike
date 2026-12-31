/** AIGEN
 * prompt 1: the final arena stands somewhere else on the new map, so move its cutscenes there without editing their files
 * prompt 2: the floor around the old pool is 0.4 m higher than its middle. The new floor is flat (MAP.cutsceneFloorY), so set Orin down on it at the start of the King's intro, and the stones that fall around the pool
 * - MAP.cutsceneShift is the new middle of the pool minus the old one. Without it nothing changes.
 * - Every world position below y -30 moves. Everything else stays: Geron's court, which the ashen ending cuts to, is where it was.
 * - Offsets from a hand (orbs) or from the camera (fill) are not world positions, so they stay too.
 */
import { CUTSCENES } from "../data/cutscenes/index.js";
import { MAP } from "../maps/index.js";

const ARENA_BELOW = -30;
const STEP = 0.4; // metres
const VALUES_PER_FRAME = 7; // position x y z, rotation x y z w

const moved = new Map(); // id -> definition on the active map

/** The definition of a cutscene, placed on the active map. undefined if it doesn't exist. */
export function getCutscene(id) {
    const def = CUTSCENES[id];
    if (!def || !MAP.cutsceneShift) return def;
    if (!moved.has(id)) moved.set(id, moveDefinition(def, MAP.cutsceneShift));
    return moved.get(id);
}

/** The camera and the characters of a shot file, in place. Call it once per file. */
export function moveShots({ camera, actors }, shift = MAP.cutsceneShift) {
    if (!shift) return;
    const { cutsceneFloorY: floorY = -Infinity } = MAP;
    for (const values of [camera, ...Object.values(actors).map((actor) => actor.root)]) {
        for (let i = 0; i < values.length; i += VALUES_PER_FRAME) {
            if (values[i + 1] >= ARENA_BELOW) continue;
            for (let axis = 0; axis < 3; axis++) values[i + axis] += shift[axis];
            if (values !== camera && values[i + 1] > floorY && values[i + 1] < floorY + STEP + 0.1) values[i + 1] = floorY;
        }
    }
}

function moveDefinition(def, shift) {
    /** x, y and z start at `from` in the row; whatever is around them stays. */
    const row = (values, from = 0) => (values[from + 1] < ARENA_BELOW ? values.map((value, i) => value + (shift[i - from] ?? 0)) : values);
    const frames = (track) => (typeof track[0] === "string" ? track : track.map((values) => row(values, 1))); // [actor, bone] or [[frame, x, y, z], ...]
    const at = (thing) => (thing.at ? { ...thing, at: row(thing.at) } : thing);
    const place = (orb) => (orb.carriedBy ? { ...orb, stays: row(orb.stays) } : frames(orb));
    const [dx, dy, dz] = shift;
    const stone = ([start, land, x, z, top, rest, w, h, d, ...from]) => { // all of them fall in the arena
        const lies = rest + dy;
        const onStep = !from.length && lies - h / 2 > MAP.cutsceneFloorY; // not the last one, which hits the camera
        return [start, land, x + dx, z + dz, top + dy, onStep ? lies - STEP : lies, w, h, d, ...from.map((value, i) => value + (i === 0 ? dx : dz))];
    };

    const copy = { ...def };
    if (def.focus) copy.focus = typeof def.focus[0] === "number" ? row(def.focus) : def.focus.map(([frame, spot]) => [frame, row(spot)]);
    if (def.gear) copy.gear = Object.fromEntries(Object.entries(def.gear).map(([slot, hand]) => [slot, { ...hand, position: row(hand.position) }]));
    if (!def.effects) return copy;

    const effects = copy.effects = { ...def.effects };
    const { lights, orbs, dust, stones, puffs, hits, sounds } = effects;
    if (lights) effects.lights = lights.map((light) => ({ ...light, place: place(light.place) }));
    if (orbs) effects.orbs = orbs.map((orb) => ({ ...orb, place: place(orb.place) }));
    if (dust) effects.dust = { ...dust, path: dust.path.map((values) => row(values)), ...(dust.into && { into: frames(dust.into) }) };
    if (stones) effects.stones = stones.map(stone);
    if (puffs) effects.puffs = { ...puffs, hits: puffs.hits.map(at) };
    if (hits) effects.hits = hits.map(at);
    if (sounds?.steps) effects.sounds = { ...sounds, steps: sounds.steps.map((step) => (step.on ? { ...step, on: row(step.on) } : step)) };
    return copy;
}
