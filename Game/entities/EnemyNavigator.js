/** AIGEN
 * prompt: add an enemy path follower that walks the navmesh, sidesteps when caught on corners and limits path searches per tick
 */
const WAYPOINT_RADIUS = 0.4;
const REPATH_INTERVAL = 0.5;
const PROGRESS_INTERVAL = 0.5;

export default class EnemyNavigator {
    static budget = 1; // path searches left this tick; MainLoop refills it

    constructor() {
        this.direction = { x: 0, z: 0 }; // reused result of steer()
        this.reset();
    }

    reset() {
        this.path = [];
        this.index = 0;
        this.repathTimer = 0;
        this.hasPath = false;
        this.progressTimer = 0;
        this.progressX = null;
        this.progressZ = null;
        this.sidestepTimer = 0;
        this.sidestepSide = 1;
        this.tries = 0;
        this.stuckTime = 0; // seconds without real progress, 0 while moving normally
    }

    /**
     * Unit direction to walk this tick, following the navmesh when there is one.
     * Without a navmesh or a path it heads straight for the target.
     */
    steer(dt, from, to, speed, navigation = null, zone = null) {
        this._updatePath(dt, from, to, navigation, zone);

        while (this.index < this.path.length) {
            const w = this.path[this.index];
            if (Math.hypot(w.x - from.x, w.z - from.z) >= WAYPOINT_RADIUS) break;
            this.index += 1;
        }
        const goal = this.path[this.index] ?? to;
        let dx = goal.x - from.x;
        let dz = goal.z - from.z;

        this._updateProgress(dt, from, speed);
        if (this.sidestepTimer > 0) {
            this.sidestepTimer -= dt;
            const angle = this.sidestepSide * (this.tries > 4 ? 2.1 : 1.22); // 70 degrees, then 120 if that keeps failing
            const c = Math.cos(angle);
            const s = Math.sin(angle);
            [dx, dz] = [dx * c - dz * s, dx * s + dz * c];
        }

        const len = Math.hypot(dx, dz) || 1;
        this.direction.x = dx / len;
        this.direction.z = dz / len;
        return this.direction;
    }

    _updatePath(dt, from, to, navigation, zone) {
        if (!navigation || !zone || !navigation.hasZone(zone)) {
            this.path = [];
            return;
        }
        this.repathTimer -= dt;
        if (this.hasPath && this.repathTimer > 0) return;
        if (EnemyNavigator.budget <= 0) return; // try again next tick
        EnemyNavigator.budget -= 1;
        this.repathTimer = REPATH_INTERVAL;
        this.hasPath = true;
        this.path = navigation.findPath(from, to, zone);
        this.index = 0;
    }

    _updateProgress(dt, from, speed) {
        if (this.progressX === null) {
            this.progressX = from.x;
            this.progressZ = from.z;
        }
        this.progressTimer += dt;
        if (this.progressTimer < PROGRESS_INTERVAL) return;

        const moved = Math.hypot(from.x - this.progressX, from.z - this.progressZ);
        const blocked = moved < speed * this.progressTimer * 0.35;
        this.stuckTime = blocked ? this.stuckTime + this.progressTimer : 0;
        this.progressTimer = 0;
        this.progressX = from.x;
        this.progressZ = from.z;

        if (this.sidestepTimer > 0) return;
        if (blocked) {
            this.tries += 1;
            this.sidestepSide = this.tries % 2 ? 1 : -1;
            this.sidestepTimer = 0.35 + 0.25 * Math.min(4, this.tries >> 1);
        } else {
            this.tries = 0;
        }
    }
}
