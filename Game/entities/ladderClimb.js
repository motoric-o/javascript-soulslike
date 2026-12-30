/** AIGEN
 * prompt 1: one climbing logic for the player and enemies: get on at either end, climb rung by rung, slide down the rails and get off
 * prompt 2: punch up, kick down, and lose the grip: hang on for a moment, tip over and fall to the floor behind the ladder
 * - The clips stay in place, so the root is moved here. While hands and boots are on the rungs its height is read from the clip's
 *   own time; a timer beside it would make them slip. applyPose() does that again for every drawn frame.
 * - rung is the rung of the lower foot, side is the foot on it. The clips move two rungs per loop and are at R at 0 s, at L at 0.5 s.
 * - Knows nothing about who climbs: the owner reads the input, reacts to the events and takes the character back at the end.
 */
import { LoopOnce, LoopRepeat, MathUtils, Vector3 } from "three";
import { HurtboxRegistry } from "../combat/HurtboxRig.js";
import { HIT_GRACE, LADDER_ATTACKS, LADDER_END_REACH, LADDER_HITBOX } from "../data/ladderCombat.js";
import { game } from "../scripts/Game.js";

export const RUNG = 0.375; // metres
export const FIRST_RUNG = 1; // he stands on it after getting on at the bottom
export const CLIMBER_GAP = 5; // rungs between the roots of two climbers
export const TOP_MARGIN = 4; // rungs below the upper floor where he gets on and off at the top
const ON_LADDER = 0.456; // metres in front of the rungs while climbing
export const STAND_BOTTOM = 0.635;
export const STAND_TOP = -0.749;
const FOOT_GAP = 0.0205; // the controller sticks to a floor it is closer to than its offset
const STEP_TIME = 0.5; // seconds of the loop per rung
/** AIGEN
 * prompt 1: a faster base speed, a faster sprint, and like on the ground it speeds up gradually
 * prompt 2: both slightly slower again
 */
const CLIMB_RATE = { normal: 1.25, fast: 2.05, gain: 1.45 }; // times the clip's 0.75 m/s, and how much that changes per second
const SLIDE = { speed: 4.5, gain: 9, brake: 25, slowest: 1.2 }; // m/s and m/s²
/**
 * slip: clip time at which LadderFall lets go; until then his boots are on the rungs
 * dead: clip time at which a dead man starts it, because he doesn't hold on
 * out, outTime: he falls this far away from the ladder, so he passes whoever climbs below him
 * low: below this height there is no room to tip over, so he only drops onto his feet, a step back
 */
const FALL = { slip: 0.83, dead: 0.6, out: 0.9, outTime: 0.5, low: 1, lowOut: 0.5, lowOutTime: 0.3, body: 0.45 };
const DOWN = new Vector3(0, -1, 0);
const NOT_FLOOR = ["enemy", "player_body", "ladder"]; // AIMOD: + player_body, or an enemy above him lands on his head and stays there

/** Monotone cubic through [frame, metres] points: smooth, and never past a point. */
function curve(frames, values) {
    const last = frames.length - 1;
    const rise = values.slice(1).map((v, i) => (v - values[i]) / (frames[i + 1] - frames[i]));
    const slopes = values.map((_, i) => {
        if (i === 0 || i === last || rise[i - 1] * rise[i] <= 0) return 0; // starts and ends at rest
        return (2 * rise[i - 1] * rise[i]) / (rise[i - 1] + rise[i]);
    });
    return (frame) => {
        if (frame <= frames[0]) return values[0];
        if (frame >= frames[last]) return values[last];
        const i = frames.findIndex((f) => f > frame) - 1;
        const h = frames[i + 1] - frames[i];
        const t = (frame - frames[i]) / h;
        return (1 + 2 * t) * (1 - t) ** 2 * values[i] + t * (1 - t) ** 2 * h * slopes[i]
            + t * t * (3 - 2 * t) * values[i + 1] + t * t * (t - 1) * h * slopes[i + 1];
    };
}
const ease = (from, length) => (frame) => MathUtils.smootherstep(frame, from, from + length);

const topUp = curve([1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49], [0, 0.081, 0.221, 0.404, 0.597, 0.812, 1.035, 1.218, 1.343, 1.421, 1.468, 1.491, 1.5]);
const topForward = curve([1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49], [0, 0.001, 0.004, 0.008, 0.028, 0.122, 0.397, 0.595, 0.812, 1, 1.129, 1.182, 1.205]);
const topDown = curve([1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49, 53], [0, 0, 0, 0, 0.007, 0.114, 0.258, 0.471, 0.788, 1.072, 1.256, 1.377, 1.456, 1.5]);
const topOut = curve([1, 5, 9, 13, 17, 21, 25, 29, 33, 37, 41, 45, 49, 53], [0, 0.072, 0.161, 0.233, 0.325, 0.516, 0.668, 0.832, 1.048, 1.167, 1.196, 1.201, 1.203, 1.205]);
const mountUp = ease(19, 21);
const mountIn = ease(1.5, 26.5);
const leaveDown = ease(4, 25);
const leaveBack = ease(13, 23);

/** Root travel of the one-shot clips, measured from the clips: (frame at 30 fps, height of the upper floor) -> metres in front of the rungs and above the lower floor. */
const TRAVEL = {
    LadderMountBottom: (f) => ({ inFront: MathUtils.lerp(STAND_BOTTOM, ON_LADDER, mountIn(f)), height: RUNG * mountUp(f) + FOOT_GAP * (1 - mountUp(f)) }),
    LadderDismountBottom: (f) => ({ inFront: MathUtils.lerp(ON_LADDER, STAND_BOTTOM, leaveBack(f)), height: RUNG * (1 - leaveDown(f)) + FOOT_GAP * leaveDown(f) }),
    LadderMountTop: (f, top) => ({ inFront: STAND_TOP + topOut(f), height: top - topDown(f) + FOOT_GAP * (1 - topDown(f) / 1.5) }),
    LadderDismountTop: (f, top) => ({ inFront: ON_LADDER - topForward(f), height: top - 1.5 + topUp(f) + (FOOT_GAP * topUp(f)) / 1.5 }),
};

const _pos = new Vector3();
const _from = new Vector3();
const _back = new Vector3();
const loopTime = (t) => ((t % 1) + 1) % 1;

export class LadderClimber {
    /** owner is the Player or Enemy, to recognise him in a hit */
    constructor(ladder, model, owner = null) {
        this.ladder = ladder;
        this.model = model;
        this.owner = owner;
        this.rung = FIRST_RUNG;
        this.side = "R";
        this.phase = "approach"; // then mount, idle, step, slide, attack, dismount, fall
        this.yaw = ladder.yaw;
        this.height = 0; // of the root above the lower floor
        this.inFront = ON_LADDER;
        this.events = [];
        this.shaken = 0; // seconds in which another hit takes no stamina
        this.drinking = false; // AIGEN
        this.hitsTaken = 0; // AIGEN: an enemy falls after ENEMY_HITS_TO_FALL
        this.slipPending = false; // AIMOD: true only after a hit leaves stamina at 0; own attacks never set it
        this._action = null;
        this._clip = null;
    }

    /** For the distance to other climbers. */
    get rungHeight() {
        return this.phase === "approach" || this.phase === "mount" ? this.rung : this.height / RUNG;
    }

    /** On the rungs, so an empty stamina bar makes him fall. Getting on or off and an attack finish first. */
    get canSlip() {
        return this.phase === "idle" || this.phase === "step" || this.phase === "slide";
    }

    /** AIGEN: getting on or falling, when nothing may hit the player. */
    get untouchable() {
        return this.phase === "approach" || this.phase === "mount" || this.phase === "fall";
    }

    /** AIGEN
     * prompt: allow healing on ladders
     * While he rests on a rung: frees his left arm and head for the drink, or puts the hand back. The owner keeps him from moving meanwhile.
     */
    drink(on) {
        this.drinking = on;
        if (this.phase !== "idle") return;
        const { time } = this._action;
        const clip = `LadderIdle_${this.side}`;
        this._play(on && this.model.hasAnimation(`${clip}_Drink`) ? `${clip}_Drink` : clip, LoopRepeat, on ? 0.12 : 0.2);
        this._action.time = time;
    }

    /** @returns {boolean} false if the last hit was a moment ago, so this one takes no stamina */
    shake() {
        if (this.shaken > 0) return false;
        this.shaken = HIT_GRACE;
        return true;
    }

    /** He glides to the spot where the clip starts, then gets on. */
    start(end, yaw) {
        const { ladder, model } = this;
        const top = end === "top";
        this.end = end;
        this.rung = top ? ladder.rungs - TOP_MARGIN : FIRST_RUNG;
        const from = model.getPosition().clone();
        const to = ladder.pointAt(top ? STAND_TOP : STAND_BOTTOM, (top ? ladder.height : 0) + FOOT_GAP);
        const goal = ladder.yaw + (top ? Math.PI : 0);
        this._approach = {
            time: 0,
            length: Math.max(0.15, from.distanceTo(to) / 3),
            from,
            to,
            yaw,
            turn: Math.atan2(Math.sin(goal - yaw), Math.cos(goal - yaw)), // the short way round
        };
        this.yaw = yaw;
        ladder.enter(this);
        model.play("Idle", 0.12);
    }

    /**
     * @param {number} dt
     * @param {object} input
     * @param {number} input.want -1 down, 0 or 1 up
     * @param {boolean} input.fast climbs faster
     * @param {boolean} input.slide slides instead of climbing down
     * @param {"punch" | "kick" | null} input.attack starts on the next rung
     * @returns {string[]} what happened: "rung", "turned", "attack", "leftBottom", "leftTop", "slipped", "landed", "landedLow"
     */
    update(dt, { want = 0, fast = false, slide = false, attack = null } = {}) {
        this.events.length = 0;
        this.shaken = Math.max(0, this.shaken - dt);
        this._wish = attack;
        if (this.phase === "approach") this._glide(dt);
        else if (this.phase === "mount" || this.phase === "dismount") this._followClip();
        else if (this.phase === "step") this._step(dt, want, fast, slide);
        else if (this.phase === "slide") this._slide(dt, want < 0 && slide);
        else if (this.phase === "attack") this._finishAttack(want, slide);
        else if (this.phase === "fall") this._fallDown(dt);
        else if (this.phase === "idle") this._decide(want, slide);
        if (this.phase !== "approach") {
            const { x, y, z } = this.ladder.pointAt(this.inFront, this.height, _pos);
            this.model.setPosition(x, y, z);
        }
        this.model.setRotation(0, this.yaw, 0);
        return this.events;
    }

    /** Every drawn frame, after the clips moved: puts the root exactly where the drawn pose needs it. */
    applyPose() {
        let { inFront, height } = this;
        if (this.phase === "approach" || this.phase === "slide" || this.phase === "fall") return; // the engine's own smoothing between ticks fits these
        if (this.phase === "step") height = this._stepHeight(this._moved + loopTime(this._action.time - this._lastTime));
        else if (this.phase === "mount" || this.phase === "dismount") ({ inFront, height } = this._travel());
        this.model.root.position.copy(this.ladder.pointAt(inFront, height, _pos));
        this.model.root.rotation.set(0, this.yaw, 0); // the half turn at the top must not be drawn halfway
    }

    /** Lets go of the ladder. Safe to call more than once. */
    release() {
        this.ladder.leave(this);
        for (const name of ["LadderUp", "LadderDown"]) {
            const action = this.model.actions.get(name);
            if (action) action.timeScale = 1;
        }
    }

    _play(name, loop, fade) {
        this.model.fadeTo(name, fade, loop);
        this._clip = name;
        this._action = this.model.currentAction;
        this._action.timeScale = 1; // the action keeps it from the last time
    }

    /** Once, as its mirrored copy when he stands on the left foot. */
    _playSide(clip, fade) {
        this._play(this.side === "L" && this.model.hasAnimation(`${clip}_L`) ? `${clip}_L` : clip, LoopOnce, fade);
    }

    _glide(dt) {
        const a = this._approach;
        a.time += dt;
        const k = MathUtils.smoothstep(a.time, 0, a.length);
        const { x, y, z } = _pos.lerpVectors(a.from, a.to, k);
        this.model.setPosition(x, y, z);
        this.yaw = a.yaw + a.turn * k;
        if (k < 1) return;
        this.phase = "mount";
        this._play(this.end === "top" ? "LadderMountTop" : "LadderMountBottom", LoopOnce, 0.1);
        ({ inFront: this.inFront, height: this.height } = this._travel());
    }

    _travel() {
        return TRAVEL[this._clip.replace(/_L$/, "")](this._action.time * 30, this.ladder.height);
    }

    _followClip() {
        ({ inFront: this.inFront, height: this.height } = this._travel());
        if (this._action.time < this._action.getClip().duration - 1e-3) return;
        if (this.phase === "dismount") {
            this.events.push(this.end === "top" ? "leftTop" : "leftBottom");
            return;
        }
        if (this.end === "top") {
            // The clip turned the bones, not the root. Any fade here would show him spinning
            this.yaw = this.ladder.yaw;
            this.events.push("turned");
        }
        this.side = "R";
        this._rest(this.end === "top" ? 0 : 0.1);
    }

    _rest(fade = 0.15) {
        this.phase = "idle";
        this.inFront = ON_LADDER;
        this.height = this.rung * RUNG;
        this._play(`LadderIdle_${this.side}`, LoopRepeat, fade);
    }

    /** Starts what he wants to do from standing on a rung. Returns false if there is nothing to do. */
    _decide(want, slide) {
        if (this._wish) return this._attack(this._wish);
        if (want > 0 && this.rung >= this.ladder.rungs - TOP_MARGIN) return this._getOff("top");
        if (want < 0 && this.rung <= FIRST_RUNG) return this._getOff("bottom");
        if (want < 0 && slide && this._lowestRung() < this.rung) {
            this.phase = "slide";
            this._speed = 0;
            this._stopAt = null;
            this._play(this.model.hasAnimation("LadderSlide") ? "LadderSlide" : "LadderIdle_R", LoopRepeat, 0.12);
            return true;
        }
        if (!want || !this._hasRoom(want)) return false;
        this.phase = "step";
        this._rate = CLIMB_RATE.normal;
        this._way = want;
        this._moved = 0; // seconds of the loop since the last rung
        this._play(want > 0 ? "LadderUp" : "LadderDown", LoopRepeat, 0.1);
        this._lastTime = this._action.time = this.side === "R" ? 0 : STEP_TIME;
        return true;
    }

    _getOff(end) {
        this.phase = "dismount";
        this.end = end;
        this._playSide(end === "top" ? "LadderDismountTop" : "LadderDismountBottom", 0.08);
        return true;
    }

    _hasRoom(way) {
        const other = way > 0 ? this.ladder.nearestAbove(this) : this.ladder.nearestBelow(this);
        return !other || Math.abs(other.rungHeight - (this.rung + way)) >= CLIMBER_GAP;
    }

    _stepHeight(moved) {
        return (this.rung + (this._way * moved) / STEP_TIME) * RUNG;
    }

    /** One rung is never left halfway. While the direction is held, the loop simply goes on. */
    _step(dt, want, fast, slide) {
        const goal = fast ? CLIMB_RATE.fast : CLIMB_RATE.normal;
        this._rate += MathUtils.clamp(goal - this._rate, -CLIMB_RATE.gain * dt, CLIMB_RATE.gain * dt);
        this._action.timeScale = this._rate;
        this._moved += loopTime(this._action.time - this._lastTime);
        this._lastTime = this._action.time;
        while (this._moved >= STEP_TIME) {
            this._moved -= STEP_TIME;
            this.rung += this._way;
            this.side = this.side === "R" ? "L" : "R";
            this.events.push("rung");
            const atEnd = this._way > 0 ? this.rung >= this.ladder.rungs - TOP_MARGIN : this.rung <= FIRST_RUNG;
            if (!this._wish && want === this._way && !atEnd && !(want < 0 && slide) && this._hasRoom(want)) continue;
            // Holds the loop on this rung while the next clip fades in
            this._action.time = this.side === "R" ? 0 : STEP_TIME;
            this._action.paused = true;
            this.height = this.rung * RUNG;
            if (!this._decide(want, slide)) this._rest();
            return;
        }
        this.height = this._stepHeight(this._moved);
    }

    _attack(kind) {
        this.phase = "attack";
        this.attack = LADDER_ATTACKS[kind];
        this._struck = new Set();
        this._lastPoint = null;
        this.inFront = ON_LADDER;
        this.height = this.rung * RUNG;
        this._playSide(this.attack.clip, 0.08);
        this.events.push("attack");
        return true;
    }

    _finishAttack(want, slide) {
        if (this._action.time < this._action.getClip().duration - 1e-3) return;
        this.attack = null;
        if (this._wish || !this._decide(want, slide)) this._rest(0.1); // the owner may be out of stamina, so the next attack waits for its next tick
    }

    /**
     * Whom his fist or boot touches in this tick, each of them once per attack. Only other climbers of this ladder and whoever stands at its ends count.
     * @returns {object[]} hits as from HurtboxRegistry
     */
    findHits() {
        const { attack, model } = this;
        if (this.phase !== "attack" || this._action.time < attack.from || this._action.time > attack.to) return [];
        const name = this.side === "R" ? attack.bone : attack.bone.replace(/^(Left|Right)/, (s) => (s === "Left" ? "Right" : "Left"));
        const bone = model.root.getObjectByName(name);
        if (!bone) return [];
        model.root.updateMatrixWorld(true);
        const point = bone.getWorldPosition(new Vector3());
        const tip = point.clone();
        tip.y += attack.way * LADDER_HITBOX.length;
        const last = this._lastPoint ?? { point, tip };
        this._lastPoint = { point, tip };
        return HurtboxRegistry.querySweptBlade(last.point, last.tip, point, tip, LADDER_HITBOX.radius, this.owner).filter(({ owner }) => {
            if (this._struck.has(owner) || !this._canStrike(owner)) return false;
            this._struck.add(owner);
            return true;
        });
    }

    _canStrike(victim) {
        const { ladder } = this;
        if (ladder.occupants.some((other) => other.owner === victim)) return true;
        const at = (victim.model ?? victim).getPosition?.();
        if (!at) return false;
        return [[STAND_BOTTOM, 0], [STAND_TOP, ladder.height]].some(([inFront, height]) => ladder.pointAt(inFront, height, _pos).distanceTo(at) <= LADDER_END_REACH);
    }

    /**
     * Loses his grip. "slipped" follows when he lets go, then "landed" on his back or "landedLow" on his feet.
     * @param {number} gravity m/s², negative
     * @param {boolean} dead he doesn't hold on first
     */
    fall({ gravity, dead = false }) {
        this.slipPending = false; // AIMOD
        // Between two rungs the pose fits neither, so he settles on the nearer one
        if (this.phase === "step" && this._moved > STEP_TIME / 2) {
            this.rung += this._way;
            this.side = this.side === "R" ? "L" : "R";
        } else if (this.phase === "slide") {
            this.rung = Math.max(FIRST_RUNG, Math.round(this.height / RUNG));
            this.side = "R";
        }
        const low = this.rung * RUNG < FALL.low;
        this.phase = "fall";
        this.fallHeight = 0; // metres to the floor, known when he lands
        this._fall = { gravity, low, speed: 0, time: 0, held: 0, from: this.height, settle: 0, loose: false };
        this._hasFallClip = this.model.hasAnimation("LadderFall");
        if (low) this._play("Fall", LoopRepeat, 0.12);
        else if (this._hasFallClip) {
            this._playSide("LadderFall", dead ? 0.12 : 0.05);
            if (dead) this._action.time = FALL.dead;
        } else {
            this._play("Knockdown_Launch", LoopOnce, 0.15);
            this._action.time = 0.5;
            this._action.paused = true;
        }
    }

    _fallDown(dt) {
        const f = this._fall;
        const { ladder } = this;
        if (!f.loose) {
            f.held += dt;
            f.settle = Math.min(1, f.settle + dt / 0.12);
            this.height = MathUtils.lerp(f.from, this.rung * RUNG, MathUtils.smoothstep(f.settle, 0, 1));
            if (!(f.low || (this._hasFallClip ? this._action.time >= FALL.slip : f.held > 0.3))) return;
            f.loose = true;
            f.start = this.height;
            f.out = this._getRoomBehind(f.low ? FALL.lowOut : FALL.out);
            ladder.leave(this); // the others may climb past
            this.events.push("slipped");
        }
        f.time += dt;
        f.speed += f.gravity * dt;
        this.height += f.speed * dt;
        this.inFront = ON_LADDER + f.out * MathUtils.smoothstep(f.time, 0, f.low ? FALL.lowOutTime : FALL.outTime);

        ladder.pointAt(this.inFront, this.height + 0.6, _from);
        const hit = game.Physics.raycast(_from, DOWN, 200, this.model, NOT_FLOOR);
        const floor = hit ? hit.point.y - ladder.base.y : 0;
        if (this.height <= floor) {
            this.height = floor + FOOT_GAP;
            this.fallHeight = f.start - floor;
            this.events.push(f.low ? "landedLow" : "landed");
        } else if (!f.low && this._hasFallClip && this._clip !== "LadderFallLoop" && this._action.time >= this._action.getClip().duration - 1e-3
            && this.model.hasAnimation("LadderFallLoop")) {
            this._play("LadderFallLoop", LoopRepeat, this._clip === "LadderFall" ? 0 : 0.2); // the loop has no mirrored copy
        }
    }

    /** How far he can fall away from the ladder before something is in the way. */
    _getRoomBehind(wanted) {
        _back.copy(this.ladder.forward).negate();
        let room = wanted;
        for (const height of [0.3, 1.3]) {
            this.ladder.pointAt(ON_LADDER, this.height + height, _from);
            const hit = game.Physics.raycast(_from, _back, wanted + FALL.body, this.model, NOT_FLOOR);
            if (hit) room = Math.min(room, Math.max(0, hit.distance - FALL.body));
        }
        return room;
    }

    _lowestRung() {
        const other = this.ladder.nearestBelow(this);
        return Math.max(FIRST_RUNG, other ? Math.ceil(other.rungHeight - 1e-3) + CLIMBER_GAP : FIRST_RUNG);
    }

    /** Down the rails. The only phase where the speed moves the root, because the pose doesn't touch the rungs. */
    _slide(dt, held) {
        const lowest = Math.min(this._lowestRung(), Math.floor(this.height / RUNG + 1e-6)); // never back up, if the one below climbs toward him
        if (this._stopAt === null) {
            this._speed = Math.min(SLIDE.speed, this._speed + SLIDE.gain * dt);
            const stopped = this.height - this._speed ** 2 / (2 * SLIDE.brake); // where full braking would leave him
            if (!held) this._stopAt = Math.max(lowest, Math.floor(stopped / RUNG + 1e-6));
            else if (stopped - this._speed * dt <= lowest * RUNG) this._stopAt = lowest;
        }
        if (this._stopAt !== null) {
            const left = Math.max(1e-3, this.height - this._stopAt * RUNG);
            this._speed = Math.max(SLIDE.slowest, this._speed - (this._speed ** 2 / (2 * left)) * dt);
        }
        this.height -= this._speed * dt;
        if (this._stopAt === null || this.height > this._stopAt * RUNG) return;
        this.rung = this._stopAt;
        this.side = "R";
        this.events.push("rung");
        this._rest();
    }
}
