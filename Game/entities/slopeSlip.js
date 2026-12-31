/** AIGEN
 * prompt 1: make ledges deadlier: ground steeper than 50 degrees is slippery, and touching such a ledge does not end a fall
 * prompt 2: walking against a wall kept him hanging on it, because the physics count a near-vertical wall he touches as ground
 * prompt 3: he also slips when he falls into the broken hole of the bridge, whose stones are flat enough to stand on
 * - Knows nothing about the player or the engine, so a test can run it too. PlayerControls.applyPhysics() uses it
 * - He stands as long as some ground near his feet is flat enough. Once he slips or falls, he needs more of it to stop
 * - With no floor at all under his feet he only touches a wall: he falls on along it and is pushed away from it
 * - Wedged between steep faces he stops, and may climb out as steeply as on the old map, close to that spot
 */
const NEAR = [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]];
const RING = Array.from({ length: 8 }, (_, i) => [0.35 * Math.cos((i * Math.PI) / 4), 0.35 * Math.sin((i * Math.PI) / 4)]);
const LIFT = 0.7; // the rays start this far above his feet
const REACH = 1.3;
const FOOTHOLD = 5; // of the 13 rays, to stop a slip
const DELAY = 0.1; // seconds on steep ground before he slips, so small bumps don't matter
const TOP_SPEED = 24; // m/s
const STEER = 0.3; // share of his own walking speed that is left, never uphill
const SINK = 0.1; // metres; less than this and he is held by something
const WRIGGLE_AFTER = 0.2; // seconds held, then he tries to get free sideways
const WRIGGLE = 3; // m/s
const WRIGGLE_TURNS = [0, 1, -1, 2, -2, 3, -3, 4]; // eighths of a turn from straight away from the wall, 0.1 s each
const WEDGED_AFTER = 1; // seconds held, then he stands
const WALL_RING = 0.55; // metres around him where the wall is looked for
const WALL_PUSH = 2; // m/s away from a wall he hangs on
const LET_GO_AFTER = 0.15; // seconds without touching that wall
const FREE_RADIUS = 2; // metres around a spot where he got wedged
const WIDE = 0.9; // metres around him where the way down is looked for in a slippery zone
const DEEPEST = 3; // metres; a deeper drop doesn't pull more
const ZONE_FALL = 0.6; // how steeply he slips on flat stones there, 1 is straight down

export default class SlopeSlip {
    /**
     * @param {number} limit steepest ground he can stand on, in radians
     * @param {{ min: number[], max: number[] }[]} zones
     */
    constructor(limit, zones = []) {
        this.flatEnough = Math.cos(limit);
        this.zones = zones; // AIGEN: boxes { min, max } in which even flat ground is slippery
        this.wedgedAt = null;
        this.reset();
    }

    reset() {
        this.active = false;
        this.speed = 0;
        this.steepTime = 0;
        this.heldTime = 0;
        this.lowest = Infinity;
        this.downhill = null;
        this.push = null; // m/s away from a wall, only while there is no floor under him
        this.airTime = 0;
        this.lastSpot = null; // AIGEN
    }

    /** True close to a spot where he got wedged: there he may climb steeper ground. */
    isFree(pos) {
        const spot = this.wedgedAt;
        if (spot && Math.hypot(pos.x - spot.x, pos.y - spot.y, pos.z - spot.z) > FREE_RADIUS) this.wedgedAt = null;
        return this.wedgedAt !== null;
    }

    /**
     * Unit direction down the slope he touches, straight down if there is no floor under him, or null if he can stand here.
     * @param {(x: number, y: number, z: number, length: number) => ({ normal: { x: number, y: number, z: number } } | null)} cast a ray straight down
     */
    _findDownhill(pos, cast, moving) {
        const zone = this._zoneAt(pos); // AIGEN
        if (zone) return this._findWayOut(pos, cast, zone);
        let flat = 0;
        let steep = 0;
        let nx = 0;
        let ny = 0;
        let nz = 0;
        const look = ([x, z]) => {
            const hit = cast(pos.x + x, pos.y + LIFT, pos.z + z, REACH);
            if (!hit || hit.normal.y <= 0.02) return;
            if (hit.normal.y >= this.flatEnough) flat++;
            else {
                steep++;
                nx += hit.normal.x;
                ny += hit.normal.y;
                nz += hit.normal.z;
            }
        };
        for (const offset of NEAR) {
            look(offset);
            if (flat && !moving) return null;
        }
        RING.forEach(look);
        this.push = null;
        if (!flat && !steep) {
            this.push = this._awayFromWall(pos, cast);
            return { x: 0, y: -1, z: 0 };
        }
        if (!steep || flat >= (moving ? FOOTHOLD : 1) || flat > steep) return null;
        const side = Math.hypot(nx, nz);
        if (side < 1e-3) return null;
        const length = Math.hypot(side, ny);
        return { x: (nx / side) * (ny / length), y: -side / length, z: (nz / side) * (ny / length) };
    }

    _zoneAt({ x, y, z }) {
        return this.zones.find(({ min, max }) => x > min[0] && x < max[0] && y > min[1] && y < max[1] && z > min[2] && z < max[2]) ?? null;
    }

    /** AIGEN
     * prompt: slip down the flat stones in the broken hole of the bridge
     * The ground around him decides the way, not the stone he stands on: toward the lowest side, or the nearer long side of the zone if all is level.
     */
    _findWayOut(pos, cast, { min, max }) {
        this.push = null;
        if (![...NEAR, ...RING].some(([x, z]) => cast(pos.x + x, pos.y + LIFT, pos.z + z, REACH))) {
            this.push = this._awayFromWall(pos, cast);
            return { x: 0, y: -1, z: 0 };
        }
        let x = 0;
        let z = 0;
        for (const [a, b] of RING) {
            const hit = cast(pos.x + (a / 0.35) * WIDE, pos.y + LIFT, pos.z + (b / 0.35) * WIDE, LIFT + DEEPEST);
            const drop = hit ? hit.distance - LIFT : DEEPEST;
            x += a * drop;
            z += b * drop;
        }
        if (Math.hypot(x, z) < 0.15) {
            x = 0;
            z = pos.z - min[2] < max[2] - pos.z ? -1 : 1;
        }
        const along = Math.sqrt(1 - ZONE_FALL * ZONE_FALL) / Math.hypot(x, z);
        return { x: x * along, y: -ZONE_FALL, z: z * along };
    }

    _awayFromWall(pos, cast) {
        let x = 0;
        let z = 0;
        for (const [a, b] of RING) {
            const dx = (a / 0.35) * WALL_RING;
            const dz = (b / 0.35) * WALL_RING;
            if (!cast(pos.x + dx, pos.y + 1.6, pos.z + dz, 2.2)) continue;
            x -= dx;
            z -= dz;
        }
        const length = Math.hypot(x, z);
        return length > 0.1 ? { x: (x / length) * WALL_PUSH, z: (z / length) * WALL_PUSH } : { x: 0, z: 0 };
    }

    /**
     * One tick on the ground. Returns how he wants to move (metres), or null while he stands.
     * @param {number} fallSpeed his vertical speed before touching the ground, 0 or less
     * @param {boolean} wasFalling he slips at once instead of finding his feet first
     */
    update(dt, { pos, cast, walk, fallSpeed, wasFalling, gravity }) {
        const downhill = this._findDownhill(pos, cast, this.active || wasFalling);
        if (!downhill || (this.isFree(pos) && (!this.push || this.wedgedAt.bare))) {
            this.reset();
            return null;
        }
        if (!this.active) {
            this.steepTime += dt;
            if (!wasFalling && !this.push && this.steepTime < DELAY) return null;
            this.active = true;
            this.speed = Math.max(1, fallSpeed * downhill.y);
        }
        this.downhill = downhill;
        this.speed = Math.min(TOP_SPEED, this.speed + gravity * downhill.y * dt); // both are negative

        if (this.heldTime > WRIGGLE_AFTER) {
            const out = this._awayFromWall(pos, cast);
            const turn = WRIGGLE_TURNS[Math.floor((this.heldTime - WRIGGLE_AFTER) * 10) % WRIGGLE_TURNS.length];
            const angle = Math.atan2(out.x, out.z) + (turn * Math.PI) / 4;
            return { x: Math.sin(angle) * WRIGGLE * dt, y: 0, z: Math.cos(angle) * WRIGGLE * dt };
        }
        if (this.push) {
            // only the part of his own walking that leads away from the wall
            const away = Math.max(0, walk.x * this.push.x + walk.z * this.push.z) / (WALL_PUSH * WALL_PUSH);
            return { x: this.push.x * (1 + away * STEER) * dt, y: -this.speed * dt, z: this.push.z * (1 + away * STEER) * dt };
        }
        const side = Math.hypot(downhill.x, downhill.z);
        const uphill = Math.min(0, (walk.x * downhill.x + walk.z * downhill.z) / side);
        const steerX = (walk.x - (uphill * downhill.x) / side) * STEER;
        const steerZ = (walk.z - (uphill * downhill.z) / side) * STEER;
        return {
            x: (downhill.x * this.speed + steerX) * dt,
            y: downhill.y * this.speed * dt,
            z: (downhill.z * this.speed + steerZ) * dt,
        };
    }

    /** After the move, with his new position. Returns true if nothing gets him free: he stands now. */
    moved(dt, pos, touches) {
        this.airTime = touches ? 0 : this.airTime + dt;
        if (this.airTime > (this.push ? LET_GO_AFTER : 0)) {
            this.reset(); // over an edge, or free of the wall: a normal fall from here
            return false;
        }
        // AIGEN: on flat stones he gets on sideways, without sinking
        const last = this.lastSpot;
        if (!last || (this._zoneAt(pos) && Math.hypot(pos.x - last.x, pos.z - last.z) > SINK * 4)) {
            this.lastSpot = { x: pos.x, z: pos.z };
            this.heldTime = 0;
        }
        if (pos.y < this.lowest - SINK) {
            this.lowest = pos.y;
            this.heldTime = 0;
            return false;
        }
        this.heldTime += dt;
        if (this.heldTime > WRIGGLE_AFTER) this.speed = 1;
        if (this.heldTime < WEDGED_AFTER) return false;
        const bare = this.push !== null;
        this.reset();
        this.wedgedAt = { x: pos.x, y: pos.y, z: pos.z, bare };
        return true;
    }
}
