/** AIGEN
 * prompt 1: a few dark clouds that drift around the final boss in both of his forms
 * prompt 2: attach them to his body, so they don't float above him when he rolls
 * prompt 3: mostly transparent, but many of them, like the fog at his feet when he changes
 * prompt 4: closer to him, plus clouds that don't follow him, so he leaves a trail
 * prompt 5: red sparks fly off him too
 * prompt 6: fewer: only now and then, 2 to 5 at the same time
 * - Made by Enemy.spawn() for a config with `aura`; MainLoop calls update() every frame, also in cutscenes
 * - The same clouds as the black fog of his change, so the two run into each other
 * - The trail is let go from random bones, more of it the further he moves, and stays where it is
 * - Each other cloud belongs to a bone and lags a little behind it, and fade away when he falls
 */
import * as THREE from "three";
import BlackFog from "./BlackFog.js";

const CATCH_UP = 22; // how fast they follow a bone, per second
const JUMP = 5; // further than this in one frame is a cut or a respawn, not a step
const TRAIL_BONES = ["Head", "UpperTorso", "LowerTorso", "LeftUpperArm", "RightUpperArm", "LeftLowerLeg", "RightLowerLeg"];
const PER_METRE = 9; // trailing clouds
const PER_SECOND = 5; // also while he stands still
const SPARKS = [2, 5]; // in one burst, from one spot
const SPARK_PAUSE = [2, 4.5]; // seconds between bursts
const CUT = 1.5; // metres in one frame; no trail across a cut or a respawn
const FADE_TIME = 1.5; // seconds

export default class CloudAura {
    /** @param {{ clouds?: number, trail?: number, sparks?: boolean }} options How many drift around him, and how many of his trail can be in the air at once */
    constructor(scene, enemy, { clouds = 90, trail = 120, sparks = true } = {}) {
        this.enemy = enemy;
        this.model = enemy.model;
        this.fog = new BlackFog(scene.root, { wisps: clouds, trail, sparks: sparks ? SPARKS[1] * 2 : 0 });
        this.strength = 1;
        this._bones = new Map();
        this._late = new Map(); // where each bone's clouds are, a little behind it
        this._follow = 1; // share of the way they catch up this frame
        this._now = new THREE.Vector3();
        this._from = null; // his chest in the last frame
        this._step = new THREE.Vector3();
        this._owed = 0; // trailing clouds, in fractions
        this._nextSparks = THREE.MathUtils.randFloat(...SPARK_PAUSE);
    }

    /** Not the bone itself, but the point that trails it. */
    boneAt(name, out) {
        if (!this._bones.has(name)) this._bones.set(name, this.model.getBone(name) ?? null);
        const bone = this._bones.get(name);
        if (bone) this._now.setFromMatrixPosition(bone.matrixWorld);
        else this._now.copy(this.model.root.position);
        const late = this._late.get(name);
        if (!late || late.distanceTo(this._now) > JUMP) this._late.set(name, this._now.clone());
        else late.lerp(this._now, this._follow);
        return out.copy(this._late.get(name));
    }

    update(dt) {
        const { fog, enemy, model } = this;
        this.strength = enemy.isDead ? Math.max(0, this.strength - dt / FADE_TIME) : 1;
        fog.mesh.visible = model.root.visible && this.strength > 0;
        if (!fog.mesh.visible) {
            if (this._from) fog.clearTrail();
            this._from = null;
            this._late.clear();
            return;
        }
        this._follow = 1 - Math.exp(-CATCH_UP * dt);
        fog.follow(this);
        fog.update(dt, { wisps: this.strength });
        if (enemy.isDead) return;
        this._leaveTrail(dt);
        this._nextSparks -= dt;
        if (this._nextSparks > 0) return;
        this._nextSparks = THREE.MathUtils.randFloat(...SPARK_PAUSE);
        const spot = this._somewhereOnHim();
        for (let i = THREE.MathUtils.randInt(...SPARKS); i > 0; i--) fog.spark(spot);
    }

    _leaveTrail(dt) {
        const chest = this._late.get("UpperTorso");
        if (!this._from) this._from = chest.clone();
        this._step.subVectors(chest, this._from);
        this._from.copy(chest);
        const moved = this._step.length();
        if (moved > CUT) return;
        this._owed += moved * PER_METRE + dt * PER_SECOND;
        for (; this._owed >= 1; this._owed--) this.fog.drop(this._somewhereOnHim());
    }

    _somewhereOnHim() {
        const bone = TRAIL_BONES[Math.floor(Math.random() * TRAIL_BONES.length)];
        // anywhere along this frame's step, or a fast roll leaves them in clumps
        return this._now.copy(this._late.get(bone)).addScaledVector(this._step, -Math.random());
    }
}
