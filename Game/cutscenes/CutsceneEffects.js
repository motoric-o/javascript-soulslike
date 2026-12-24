/** AIGEN
 * prompt: the effects of a cutscene, timed by the same Blender frames as its shots: black fog around a character, the arena's Memories streaming into him, splashes, ripples and camera shake
 * prompt 2: a character's weapon can light up gradually
 * What happens when is in data/cutscenes; how it looks is in vfx/BlackFog.js, vfx/ArenaPool.js and vfx/ArenaMemories.js.
 */
import * as THREE from "three";
import BlackFog from "../vfx/BlackFog.js";

const SHAKE_FADE = 11; // how fast a shake dies down, per second

export default class CutsceneEffects {
    constructor(scene, { fog = null, memories = null, hits = [], glow = null } = {}, { actors, arenaMemories, arenaPool }) {
        this.actors = actors;
        this.arenaMemories = arenaMemories;
        this.arenaPool = arenaPool;
        this.fogTracks = fog;
        this.fog = fog ? new BlackFog(scene.root) : null;
        this.memories = memories;
        this.glow = glow;
        this.hits = hits.map((hit) => ({ ...hit, done: false }));
        this.shake = { strength: 0, time: 0 };
        this.offset = new THREE.Vector3();
    }

    /**
     * Returns how far the camera is shaken away from its shot.
     * @param {boolean} rehearsing Drawn behind the black screen: nothing may splash, shake or ripple yet
     */
    update(dt, frame, rehearsing = false) {
        if (this.fog) {
            const { around, body, clear, ground, specks } = this.fogTracks;
            const actor = around.map((name) => this.actors[name]).find((each) => each.model.root.visible);
            if (actor) this.fog.follow(actor);
            this.fog.update(dt, {
                body: valueAt(body, frame),
                clear: valueAt(clear, frame),
                ground: valueAt(ground, frame),
                specks: valueAt(specks, frame),
            });
        }
        if (this.memories && this.arenaMemories) {
            const { into, from, to } = this.memories;
            this.arenaMemories.stream = {
                share: THREE.MathUtils.clamp((frame - from) / (to - from), 0, 1),
                target: this.actors[into].boneAt("UpperTorso", new THREE.Vector3()),
            };
        }
        if (this.glow) this._glowing.setOwnGlow(valueAt(this.glow.share, frame));
        if (rehearsing) return this.offset;
        this.arenaPool?.follow(Object.values(this.actors).filter((actor) => actor.model.root.visible).map((actor) => actor.model));

        for (const hit of this.hits) {
            if (hit.done || frame < hit.frame) continue;
            hit.done = true;
            this._hit(hit);
        }
        return this._shakeOffset(dt);
    }

    get _glowing() {
        return this.actors[this.glow.weaponOf].model.ownerEnemy;
    }

    /** @param {{ at?: number[], by?: [actor: string, bone: string] }} hit A fixed place, or wherever a bone is */
    _hit({ at, by, splash = 0, shake = 0 }) {
        const spot = at ? new THREE.Vector3(...at) : this.actors[by[0]].boneAt(by[1], new THREE.Vector3());
        if (splash) this.arenaPool?.splash(spot, splash);
        this.shake = { strength: shake, time: 0 };
    }

    _shakeOffset(dt) {
        const { shake } = this;
        shake.time += dt;
        const strength = shake.strength * Math.exp(-shake.time * SHAKE_FADE);
        if (strength < 0.0005) return this.offset.set(0, 0, 0);
        return this.offset.set(Math.sin(shake.time * 71) * 0.6, Math.cos(shake.time * 83), Math.sin(shake.time * 59 + 1) * 0.6).multiplyScalar(strength);
    }

    destroy() {
        this.fog?.destroy();
        if (this.glow) this._glowing.setOwnGlow(); // also after a skip
        if (this.memories && this.arenaMemories) this.arenaMemories.stream = null;
    }
}

/** A [[frame, value], ...] track, straight lines between its points. */
function valueAt(track, frame) {
    if (frame <= track[0][0]) return track[0][1];
    for (let i = 1; i < track.length; i++) {
        const [toFrame, to] = track[i];
        if (frame > toFrame) continue;
        const [fromFrame, from] = track[i - 1];
        return from + (to - from) * ((frame - fromFrame) / (toFrame - fromFrame));
    }
    return track.at(-1)[1];
}
