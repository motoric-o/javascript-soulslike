/** AIMOD
 * prompt: dying leaves all carried memories where the player stood about 5 seconds earlier; dying again loses them for good
 */
import { Vector3 } from "../../../Engine/Util/Math.js";
import { STATES } from "../../entities/Character.js";
import MemoryDrop from "../../entities/MemoryDrop.js";

const SAFE_DELAY = 5; // seconds before death
const SAMPLE_INTERVAL = 0.25;
const TELEPORT_DISTANCE = 8; // further than this between two samples means respawn or fast travel

/** Remembers where the player last stood on the ground about 5 seconds ago. */
export class SafeSpotTracker {
    constructor() {
        this.samples = [];
        this.time = 0;
        this.nextSample = 0;
    }

    /** AIMOD
     * prompt: don't sample on the lift, or lost memories could end up floating in its shaft
     */
    update(dt, player, isOnLift = false) {
        this.time += dt;
        if (isOnLift || this.time < this.nextSample) return;
        this.nextSample = this.time + SAMPLE_INTERVAL;
        if (player.state === STATES.DEAD || !player.cc?.grounded) return;

        const p = player.model.getPosition();
        const last = this.samples[this.samples.length - 1];
        if (last && Math.hypot(p.x - last.x, p.z - last.z) > TELEPORT_DISTANCE) this.samples = [];
        this.samples.push({ time: this.time, x: p.x, y: p.y, z: p.z });
        // keep exactly one sample that is at least SAFE_DELAY old
        while (this.samples.length > 1 && this.samples[1].time <= this.time - SAFE_DELAY) this.samples.shift();
    }

    get spot() {
        return this.samples[0] ?? null;
    }
}

// Module state, so the memories survive fast travel, which rebuilds the scene
let lost = null; // { sceneName, amount, x, y, z }
let drop = null;

/** Take the player's memories at the moment of death. Anything still lying around is gone for good. */
export function loseMemories(scene, player, tracker) {
    drop?.remove();
    drop = null;
    lost = null;
    const spot = tracker.spot ?? player.respawnPoint;
    const amount = player.loseMemories();
    if (amount > 0) lost = { sceneName: scene.name, amount, x: spot.x, y: spot.y, z: spot.z };
}

/** AIGEN
 * prompt: save the lost memories too, or closing the page after dying would lose them for good
 */
export function getLostMemories() {
    return lost ? { ...lost } : null;
}

export function setLostMemories(saved) {
    clearLostMemories();
    lost = saved ? { ...saved } : null;
}

// AIGEN: a new game starts without memories lying around
export function clearLostMemories() {
    drop?.remove();
    drop = null;
    lost = null;
}

/** Put the orb in the scene if the lost memories belong to it. Call after respawning and after building a scene. */
export function placeLostMemories(scene, screenBanner) {
    if (!lost || lost.sceneName !== scene.name) return;
    drop = new MemoryDrop(scene, Vector3(lost.x, lost.y, lost.z), lost.amount, () => {
        lost = null;
        drop = null;
        screenBanner?.showBanner("MEMORIES RECOVERED", "bonfire", 2.2);
    });
}
