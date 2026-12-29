/** AIGEN
 * prompt: releasing a Reminiscence Echo plays a clip: a prayer near a Reminiscence, crushing it in his hand anywhere else; he can't walk meanwhile
 * prompt 2: consuming an echo plays a clip too, and only slows him down like healing: he crushes it and takes it in
 * prompt 3: the dust of a consumed echo is pulled into Orin too, because he takes it in
 * prompt 4: not at once: it spreads first, spins around Orin and then enters him
 * prompt 5: a released echo loses its colour and leaves gray dust, as in the ashen ending, once the Verdant ending can't be reached any more
 * The glowing echo in his hands while Player.releaseEcho() or consumeEcho() runs its clip. It bursts in the crush and fades into rising motes in the prayer.
 * Times are the clips' Blender frames / 30. Offsets are in the hand bone's space, in metres (Blender units * 0.32556).
 */
import * as THREE from "three";
import { isVerdantLost } from "../../data/endings.js"; // AIGEN
import { getEchoesAtFight, isBossDefeated } from "../../scripts/core/BossProgress.js"; // AIGEN
import EchoOrb from "../../vfx/EchoOrb.js";
import { memoryEchoEmbers, removeEmitter } from "../../vfx/ParticlePresets.js";

const PRAYER_RANGE = 5; // metres from a Reminiscence
const PRAYER_HEIGHT = 2; // one on another floor doesn't count
const LIGHT = 2.2; // candela, as in the verdant ending
// AIGEN
const GRAY_DUST = { startColor: 0x87878b, endColor: 0x2a2a2c, blending: THREE.NormalBlending }; // like the dust of data/cutscenes/ending_ashen.js (its colour times its glow): solid ash, no glowing sparks
const GRAYS_IN = 1; // seconds before it is spent in which the echo loses its colour

/** `at` is when the echo is spent, `gone` when nothing is left of it */
export const RELEASES = {
    pray: { clip: "ReleaseEcho_Pray", appears: [0.4, 0.75], at: 84 / 30, gone: 104 / 30, hands: { RightHand: [0.114, 0.215, 0.036], LeftHand: [-0.114, 0.215, 0.036] } },
    crush: { clip: "ReleaseEcho_Crush", appears: [0.4, 0.75], at: 54 / 30, gone: 55 / 30, hands: { RightHand: [0.137, 0.169, 0] } },
};

/** Only the arms play; the body, head and legs follow the walk. The dust goes `into` the middle between two bones, his chest. `ends` cuts the slow opening of the hand at the end of the clip; the dust goes on after it */
export const CONSUME = { ...RELEASES.crush, into: ["UpperTorso", "Head"], ends: 2.5 };

/** The dust of a consumed echo. Radius and height are around his chest, in metres; the times are shares of a mote's life (lifetimeMin to lifetimeMax seconds) */
const SWIRL = {
    count: 56, life: [2.1, 2.7], spread: [0.25, 0.7], spreadUntil: 0.3,
    orbit: [0.12, 0.42], radius: [0.55, 0.85], height: [-0.45, 0.4], turns: [1.8, 2.3], enter: [0.62, 1],
};

const _spot = new THREE.Vector3();
const _chest = new THREE.Vector3();
const _hand = new THREE.Vector3();

/** The Reminiscence he would pray at, or null */
export function findNearbyReminiscence(scene, position) {
    let nearest = null;
    let best = PRAYER_RANGE;
    for (const echo of scene?.memoryEchoes ?? []) {
        if (!echo.present || Math.abs(echo.position.y - position.y) > PRAYER_HEIGHT) continue;
        const distance = Math.hypot(echo.position.x - position.x, echo.position.z - position.z);
        if (distance > best) continue;
        best = distance;
        nearest = echo;
    }
    return nearest;
}

export default class EchoRelease {
    constructor(scene, model, release) {
        this.scene = scene;
        this.model = model;
        this.release = release;
        this.isGray = !release.into && isVerdantLost(isBossDefeated, getEchoesAtFight); // AIGEN: a consumed one stays blue
        this.orb = new EchoOrb(scene);
        this.orb.group.visible = false;
        this.motes = null;
    }

    _place() {
        const hands = Object.entries(this.release.hands);
        _spot.set(0, 0, 0);
        for (const [name, offset] of hands) _spot.add(this.model.getBone(name).localToWorld(_hand.set(...offset)));
        return _spot.divideScalar(hands.length);
    }

    /** The moment it is spent */
    scatter() {
        const burst = this.release !== RELEASES.pray;
        this.motes = memoryEchoEmbers(this.scene, this._place().clone(), this.release.into
            ? { rate: 0, maxParticles: SWIRL.count, spawnRadius: 0.04, lifetimeMin: SWIRL.life[0], lifetimeMax: SWIRL.life[1], size: 0.06, endColor: 0x7fb2f5 } // still bright when it reaches him
            : burst ? { rate: 0, spawnRadius: 0.04, speedMin: 0.4, speedMax: 1.3, spread: 1, lifetimeMin: 0.7, lifetimeMax: 1.6, size: 0.06, ...(this.isGray && GRAY_DUST) }
            : { rate: 34, spawnRadius: 0.07, speedMin: 0.2, speedMax: 0.5, spread: 0.35, size: 0.06, ...(this.isGray && GRAY_DUST) });
        if (burst) this.motes.burst(this.release.into ? SWIRL.count : 36);
        if (this.release.into) this._swirl(this.motes);
    }

    _chestPlace() {
        const [waist, neck] = this.release.into.map((name) => this.model.getBone(name));
        return waist.getWorldPosition(_chest).lerp(neck.getWorldPosition(_hand), 0.5);
    }

    /**
     * Each mote spreads out from his fist, is drawn into a ring around him, and spirals into his chest as its life ends.
     * The path is relative to his chest, so it goes with him while he walks. It runs in every game step, not every frame.
     */
    _swirl(motes) {
        const { particles, positions, root } = motes;
        const { smoothstep, lerp, randFloat } = THREE.MathUtils;
        const chest = this._chestPlace();
        const paths = particles.map((_, i) => ({
            from: new THREE.Vector3().fromArray(positions, i * 3).add(root.position).sub(chest),
            out: new THREE.Vector3().randomDirection().multiplyScalar(randFloat(...SWIRL.spread)),
            radius: randFloat(...SWIRL.radius),
            height: randFloat(...SWIRL.height),
            angle: randFloat(...SWIRL.turns) * Math.PI * 2,
            fan: randFloat(-Math.PI, Math.PI), // or they would circle as one clump
        }));
        const step = motes.update.bind(motes);
        motes.update = (dt) => {
            if (!(dt > 0)) return;
            const center = this._chestPlace();
            particles.forEach((mote, i) => {
                if (!mote.alive) return;
                const { from, out, radius, height, angle, fan } = paths[i];
                const share = Math.min((mote.age + dt) / mote.lifetime, 1);
                const spread = 1 - (1 - Math.min(share / SWIRL.spreadUntil, 1)) ** 3; // fast at first, then it hangs
                _hand.copy(out).multiplyScalar(spread).add(from);
                const ring = smoothstep(share, ...SWIRL.orbit);
                const left = 1 - smoothstep(share, ...SWIRL.enter);
                const turned = Math.atan2(_hand.z, _hand.x) + fan * ring + angle * Math.max(share - SWIRL.orbit[0], 0) ** 1.2;
                const r = lerp(Math.hypot(_hand.x, _hand.z), radius, ring) * left;
                _hand.set(Math.cos(turned) * r, lerp(_hand.y, height, ring) * left, Math.sin(turned) * r).add(center).sub(root.position);
                mote.vx = (_hand.x - positions[i * 3]) / dt;
                mote.vy = (_hand.y - positions[i * 3 + 1]) / dt;
                mote.vz = (_hand.z - positions[i * 3 + 2]) / dt;
            });
            step(dt);
        };
    }

    /** Every frame, after the animation. @param {number} time seconds into the clip */
    update(dt, time, view) {
        const { appears, at, gone } = this.release;
        const size = THREE.MathUtils.smoothstep(time, ...appears) * (1 - THREE.MathUtils.clamp((time - at) / (gone - at), 0, 1));
        const gray = this.isGray ? THREE.MathUtils.smoothstep(time, at - GRAYS_IN, at) : 0; // AIGEN
        this.orb.update(dt, this._place(), { size, gray, light: LIGHT * size }, view);
        if (this.motes && time >= gone) this._letMotesFade();
    }

    _letMotesFade() {
        const { motes } = this;
        this.motes = null;
        motes.emitting = false;
        setTimeout(() => removeEmitter(motes), 4000);
    }

    destroy() {
        if (this.motes) this._letMotesFade();
        this.orb.destroy();
    }
}
