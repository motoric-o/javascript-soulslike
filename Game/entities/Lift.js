/** AIGEN
 * prompt 1: the lift between L03 and L04: a pressure plate starts it, it carries Orin, railings close the open shaft, and a lever calls it down
 * prompt 2: enemies on the platform ride along and keep fighting instead of falling through it; bodies and loot go with it too
 * prompt 3: choose the side it is entered from at the top (entry) and where its cables end (cableTop), for the new map
 * - update() must run right after the player's controls. The character controller doesn't follow moving ground, so the lift puts
 *   the player on its surface in the same tick, which keeps both exactly together.
 * - Every scene starts with the lift at the top. If the player gets back to the upper floor without it, it returns by itself,
 *   because the call lever only exists at the bottom.
 */
import * as THREE from "three";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { playSfx, stopSfx } from "../audio/SoundFX.js";
import { shakeCamera } from "../scripts/camera/CameraShake.js"; // AIGEN
import { game } from "../scripts/Game.js";
import { removeStaticObject } from "../scripts/core/removeStaticObject.js";
import { STATES } from "./Character.js";

export const LIFT_STATES = Object.freeze({ TOP: "top", BOTTOM: "bottom", MOVING: "moving" });

const PLATFORM_URL = "/models/props/lift_platform.glb";
const BARRIER_URL = "/models/props/lift_barrier.glb";
const SPEED = 4; // m/s
const ACCELERATION = 2; // m/s², also for braking
const PLATE_RADIUS = 0.7;
const PLATE_DELAY = 0.5;
const RETURN_DELAY = 3;
const HALF_SIZE = 2.28; // of the platform's collider
const RIDE_LIMIT = 1.85; // from the centre while moving: there are no shaft walls near the bottom
const EASE_SPEED = 3; // m/s, for enemies that stood across the edge when it left
const CLEAR_DISTANCE = 3.5; // an empty lift only leaves when the player is this far away, so no railing rises inside Orin
const FOOT_GAP = 0.0205; // just over the character controller's offset of 0.02, see _keepFootGap()
const CABLE_TOP = -11.5; // where the hoist chains of the MVP map end
const NORTH = [0, -1]; // AIGEN: x, z
const BARRIER_DISTANCE = 2.42;
const BARRIER_SINK = 1.15;
const BARRIER_TIME = 0.6;

/** Metres travelled after `time` seconds of a trip that speeds up, cruises and brakes. */
function travelled(time, distance) {
    const rampTime = SPEED / ACCELERATION;
    const ramp = (SPEED * rampTime) / 2;
    const cruiseTime = (distance - 2 * ramp) / SPEED;
    if (time <= rampTime) return (ACCELERATION * time * time) / 2;
    if (time <= rampTime + cruiseTime) return ramp + SPEED * (time - rampTime);
    const left = Math.max(0, 2 * rampTime + cruiseTime - time);
    return distance - (ACCELERATION * left * left) / 2;
}

/** One side of the shaft. Without a model it is only the invisible blocker. */
class Barrier {
    constructor(scene, { x, y, z, yaw }, model = null) {
        this.scene = scene;
        this.floorY = y;
        this.model = model;
        this.raised = true;
        this._up = 1; // 0 sunk into the floor, 1 raised
        if (model) {
            model.position.set(x, y, z);
            model.rotation.y = yaw;
            model.traverse((child) => {
                if (child.isMesh) child.castShadow = child.receiveShadow = true;
            });
            scene.root.add(model);
        }
        const box = new THREE.Mesh(new THREE.BoxGeometry(4.9, 2.2, 0.24), new THREE.MeshBasicMaterial());
        box.visible = false;
        box.position.set(x, y + 1.1, z);
        box.rotation.y = yaw;
        this.blocker = new PhysicalObject(box);
        this.blocker.tags.push("lift_barrier", "camera_ignore");
        this.blocker.collisionBlacklistTags.push("camera");
        scene.addStaticObject(this.blocker);
    }

    snap(raised) {
        this.raised = raised;
        this._up = raised ? 1 : 0;
        this._pose();
    }

    update(dt) {
        const goal = this.raised ? 1 : 0;
        if (this._up !== goal) {
            const step = dt / BARRIER_TIME;
            this._up = this.raised ? Math.min(1, this._up + step) : Math.max(0, this._up - step);
            this._pose();
        }
        // Shut at once, but free only when the railing is almost down. The collider exists only after the scene is entered.
        const solid = this.raised || this._up > 0.3;
        const collider = this.blocker?.collider;
        if (collider && collider.isEnabled() !== solid) collider.setEnabled(solid);
    }

    _pose() {
        if (this.model) this.model.position.y = this.floorY - BARRIER_SINK * (1 - THREE.MathUtils.smoothstep(this._up, 0, 1));
    }

    destroy() {
        removeStaticObject(this.scene, this.blocker);
        this.blocker = null;
        this.model?.removeFromParent();
    }
}

export default class Lift {
    /** Loads the models first. Call it while the scene is being built, because bodies register when it is entered. */
    static async create(scene, options) { // AIMOD: takes all options
        const [platform, ...railings] = await Promise.all([PLATFORM_URL, ...Array(5).fill(BARRIER_URL)].map((url) => game.Assets.instantiate(url)));
        return new Lift(scene, platform, railings, options);
    }

    /** top is the centre of the platform's surface at the upper floor, entry the open side there */
    constructor(scene, model, railings, { top, bottomY, entry = NORTH, cableTop = CABLE_TOP }) { // AIMOD: + entry, cableTop
        this.cableTop = cableTop; // AIGEN
        this.scene = scene;
        this.center = top.clone();
        this.topY = top.y;
        this.bottomY = bottomY;
        this.distance = top.y - bottomY;
        this.duration = this.distance / SPEED + SPEED / ACCELERATION;
        this.state = LIFT_STATES.TOP;
        this.carrying = false; // decided once, when a trip starts
        this._riders = null; // enemies on board: a Set during a trip
        this._step = 0; // metres the platform moved this tick
        this._goal = null;
        this._time = 0;
        this._plateTime = 0;
        this._returnTime = 0;
        this._armed = true; // false after a ride, until the player has stepped off the plate
        this._loop = null;

        model.position.copy(top);
        model.traverse((child) => {
            if (child.isMesh) child.castShadow = child.receiveShadow = true;
        });
        this.cable = model.getObjectByName("Cable");
        this.platform = new PhysicalObject(model);
        this.platform.setBodyType("kinematicPosition");
        this.platform.setColliderShape("box", {
            halfExtents: { x: HALF_SIZE, y: 0.2, z: HALF_SIZE },
            offset: { x: 0, y: -0.2, z: 0 }, // its top is the model's origin
        });
        this.platform.tags.push("lift");
        this.platform.collisionBlacklistTags.push("camera");
        scene.addObject(this.platform);
        this._stretchCable();

        const side = (y, x, z) => ({ x: top.x + x * BARRIER_DISTANCE, y, z: top.z + z * BARRIER_DISTANCE, yaw: x ? Math.PI / 2 : 0 });
        const sides = [[0, -1], [0, 1], [1, 0], [-1, 0]];
        this.topBarrier = new Barrier(scene, side(this.topY, ...entry), railings[0]); // AIMOD: was always the north
        this.curbs = sides.filter(([x, z]) => x !== entry[0] || z !== entry[1]).map(([x, z]) => new Barrier(scene, side(this.topY, x, z))); // the curb has no collider
        this.bottomBarriers = sides.map(([x, z], i) => new Barrier(scene, side(bottomY, x, z), railings[i + 1]));
        this._setBarriers();
        for (const barrier of [this.topBarrier, ...this.bottomBarriers]) barrier.snap(barrier.raised);
    }

    get y() {
        return this.platform.root.position.y;
    }

    /** Whether a position is on the platform. */
    holds(pos) {
        return Math.abs(pos.x - this.center.x) < HALF_SIZE && Math.abs(pos.z - this.center.z) < HALF_SIZE && Math.abs(pos.y - this.y) < 0.5;
    }

    /** Sends the empty lift to a floor, unless the player is too close to it. Returns whether it left. */
    call(goal, playerPos) {
        if (this.state === LIFT_STATES.MOVING || this.state === goal) return false;
        const near = Math.hypot(playerPos.x - this.center.x, playerPos.z - this.center.z) < CLEAR_DISTANCE;
        const isOnTheSameFloor = Math.abs(playerPos.y - this.y) < 5;
        if (near && isOnTheSameFloor) return false;
        this._depart(goal, false);
        return true;
    }

    /** Right after player.controls.update() */
    update(dt, player) {
        const pos = player.model.getPosition();
        this._step = 0;
        if (this.state === LIFT_STATES.MOVING) this._ride(dt, player);
        else this._wait(dt, player, pos);
        if (player.cc?.grounded) this._keepFootGap(player.model);
        for (const barrier of [this.topBarrier, ...this.curbs, ...this.bottomBarriers]) barrier.update(dt);
    }

    /**
     * Rapier can't move a capsule that rests a hair closer to a flat floor than its offset, and rounding puts characters there
     * on the platform, so they would stick to it.
     */
    _keepFootGap(model) {
        const pos = model.getPosition();
        if (!this.holds(pos)) return;
        const gap = pos.y - this.y;
        if (gap < FOOT_GAP && gap > -0.1) model.setPosition(pos.x, this.y + FOOT_GAP, pos.z);
    }

    /**
     * Right after the enemies' own update, which still sees the platform where it was a tick ago.
     * @param orbs the scene's loot orbs
     */
    carryEnemies(dt, enemies = [], orbs = []) {
        if (!this._step && this.state !== LIFT_STATES.MOVING) {
            this._riders = null;
            for (const enemy of enemies) {
                if (enemy.present && !enemy.isDead && enemy.cc?.grounded) this._keepFootGap(enemy.model);
            }
            return;
        }
        const before = this.y - this._step;
        if (!this._riders) {
            this._riders = new Set();
            for (const enemy of enemies) {
                const pos = enemy.model.getPosition();
                const isLevel = Math.abs(pos.y - (enemy.model.lockLift ?? 0) - before) < 0.6;
                if (enemy.present && isLevel && this._edgeDistance(pos) < BARRIER_DISTANCE) this._riders.add(enemy);
            }
        }
        for (const enemy of enemies) {
            if (this._riders.has(enemy)) this._carryEnemy(dt, enemy, before);
            else if (enemy.present && !enemy.isDead) this._clearBarrier(dt, enemy);
        }
        for (const orb of orbs) {
            if (this._edgeDistance(orb.position) > HALF_SIZE || Math.abs(orb.position.y - before) > 0.6) continue;
            orb.position.y += this._step;
            orb.group.position.y += this._step;
        }
    }

    _carryEnemy(dt, enemy, before) {
        const { model, ai } = enemy;
        const pos = model.getPosition();
        const leap = model.lockLift ?? 0; // how high it is in a leap attack
        // Sent home by a rest or the player's death
        if (Math.abs(pos.y - leap - before) > 1.5 || this._edgeDistance(pos) > 4) {
            this._riders.delete(enemy);
            return;
        }
        if (enemy.isDead) {
            if (enemy._death) enemy._death.y += this._step; // the fall animation places the body from here
            model.setPosition(pos.x, pos.y + this._step, pos.z);
            return;
        }
        const limit = Math.max(RIDE_LIMIT, this._edgeDistance(pos) - EASE_SPEED * dt);
        const { x, z } = this.center;
        model.setPosition(THREE.MathUtils.clamp(pos.x, x - limit, x + limit), this.y + FOOT_GAP + leap, THREE.MathUtils.clamp(pos.z, z - limit, z + limit));
        ai.verticalVelocity = 0;
    }

    /** Eases an enemy outward that a railing rose into. */
    _clearBarrier(dt, enemy) {
        const pos = enemy.model.getPosition();
        const clear = BARRIER_DISTANCE + 0.15 + (enemy.config.colliderRadius ?? 0.48);
        const distance = this._edgeDistance(pos);
        const isOnAFloor = Math.abs(pos.y - this.topY) < 1 || Math.abs(pos.y - this.bottomY) < 1;
        if (!isOnAFloor || distance >= clear || distance < BARRIER_DISTANCE) return;
        const dx = pos.x - this.center.x;
        const dz = pos.z - this.center.z;
        const step = Math.min(EASE_SPEED * dt, clear - distance);
        if (Math.abs(dx) > Math.abs(dz)) enemy.model.setPosition(pos.x + Math.sign(dx) * step, pos.y, pos.z);
        else enemy.model.setPosition(pos.x, pos.y, pos.z + Math.sign(dz) * step);
    }

    /** Distance from the centre, measured like the square platform. */
    _edgeDistance(pos) {
        return Math.max(Math.abs(pos.x - this.center.x), Math.abs(pos.z - this.center.z));
    }

    _wait(dt, player, pos) {
        const fromCenter = Math.hypot(pos.x - this.center.x, pos.z - this.center.z);
        const isOnPlate = this.holds(pos) && fromCenter < PLATE_RADIUS;
        if (!isOnPlate) this._armed = true;
        const pressed = isOnPlate && this._armed && player.cc?.grounded && player.state !== STATES.DEAD;
        this._plateTime = pressed ? this._plateTime + dt : 0;
        if (this._plateTime >= PLATE_DELAY) {
            this._depart(this.state === LIFT_STATES.TOP ? LIFT_STATES.BOTTOM : LIFT_STATES.TOP, true);
            return;
        }

        const isLeftBehind = this.state === LIFT_STATES.BOTTOM && pos.y > this.topY - 12 && player.state !== STATES.DEAD;
        this._returnTime = isLeftBehind ? this._returnTime + dt : 0;
        if (this._returnTime >= RETURN_DELAY) this.call(LIFT_STATES.TOP, pos);
    }

    _depart(goal, carrying) {
        this.state = LIFT_STATES.MOVING;
        this.carrying = carrying;
        this._riders = null; // decided anew for every trip
        this._goal = goal;
        this._time = 0;
        this._plateTime = 0;
        this._returnTime = 0;
        this._setBarriers();
        playSfx("liftStart", { at: this._soundPos() });
        this._loop = playSfx("liftLoop", { at: this._soundPos(), loop: true });
    }

    _ride(dt, player) {
        const { root } = this.platform;
        this._time += dt;
        const goesDown = this._goal === LIFT_STATES.BOTTOM;
        const hasArrived = this._time >= this.duration;
        const way = travelled(this._time, this.distance);
        const before = root.position.y;
        let y = goesDown ? this.topY - way : this.bottomY + way;
        if (hasArrived) y = goesDown ? this.bottomY : this.topY;
        this._step = y - before;

        if (this.carrying) {
            const pos = player.model.getPosition();
            // Respawned or moved by a console command: he isn't on it any more
            if (Math.abs(pos.y - before) > 1.5 || Math.hypot(pos.x - this.center.x, pos.z - this.center.z) > 4) this.carrying = false;
            else {
                const { x, z } = this.center;
                player.model.setPosition(
                    THREE.MathUtils.clamp(pos.x, x - RIDE_LIMIT, x + RIDE_LIMIT),
                    y + FOOT_GAP, // on the surface, also where he pushes against the shaft and the controller would lift him
                    THREE.MathUtils.clamp(pos.z, z - RIDE_LIMIT, z + RIDE_LIMIT),
                );
                player.controls.verticalVelocity = 0;
                player.controls.airborneTime = 0;
                player.controls.resetFall(); // AIGEN: riding down is no fall
            }
        }
        this.platform.setPosition(root.position.x, y, root.position.z);
        this._stretchCable();
        if (this._loop) this._loop.position.y = y;
        if (hasArrived) this._arrive();
    }

    _arrive() {
        this.state = this._goal;
        this._armed = !this.carrying;
        this.carrying = false;
        this._setBarriers();
        this._stopLoop();
        playSfx("liftStop", { at: this._soundPos() });
        shakeCamera(0.3, { at: this._soundPos(), range: 14 }); // AIGEN: prompt: shake the camera where it fits
    }

    _setBarriers() {
        this.topBarrier.raised = this.state !== LIFT_STATES.TOP;
        for (const barrier of this.bottomBarriers) barrier.raised = this.state !== LIFT_STATES.BOTTOM;
    }

    _stretchCable() {
        this.cable.scale.y = this.cableTop - this.y; // the cable model is 1 m tall
    }

    _soundPos() {
        return this.platform.root.position.clone();
    }

    _stopLoop() {
        stopSfx(this._loop);
        this._loop = null;
    }

    destroy() {
        this._stopLoop();
        for (const barrier of [this.topBarrier, ...this.curbs, ...this.bottomBarriers]) barrier.destroy();
        this.platform.destroy();
    }
}
