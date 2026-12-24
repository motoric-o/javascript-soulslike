/** AIGEN
 * prompt: the effects of a cutscene, timed by the same Blender frames as its shots: black fog around a character, the arena's Memories streaming into him, splashes, ripples and camera shake
 * prompt 2: a character's weapon can light up gradually
 * prompt 3: the endings and Geron's intro: the glowing echo and the dust it turns into, falling stones, the ash-covered world, red light and glowing eyes, and dust under a slammed halberd
 * What happens when is in data/cutscenes; how it looks is in vfx/ (BlackFog, ArenaPool, ArenaMemories, EchoOrb, MemoryDust, Rockfall, AshenWorld, DustPuffs, StageLight).
 */
import * as THREE from "three";
import AshenWorld from "../vfx/AshenWorld.js";
import BlackFog from "../vfx/BlackFog.js";
import DustPuffs from "../vfx/DustPuffs.js";
import EchoOrb from "../vfx/EchoOrb.js";
import MemoryDust from "../vfx/MemoryDust.js";
import Rockfall from "../vfx/Rockfall.js";
import StageLight from "../vfx/StageLight.js";
import { placeAt, valueAt } from "./tracks.js";

const SHAKE_FADE = 11; // how fast a shake dies down, per second
const EYE_RED = new THREE.Color(1, 0.004, 0.004);

const _place = new THREE.Vector3();

export default class CutsceneEffects {
    constructor(scene, def = {}, { actors, props = {}, arenaMemories, arenaPool }) {
        const { fog = null, memories = null, hits = [], glow = null } = def;
        const { orbs = [], dust = null, stones = null, puffs = null, lights = [], fill = null, ashenFrom = null, eyes = null } = def;
        this.actors = actors;
        this.arenaMemories = arenaMemories;
        this.arenaPool = arenaPool;
        this.fogTracks = fog;
        this.fog = fog ? new BlackFog(scene.root) : null;
        this.memories = memories?.withDust ? { ...memories, flight: dust } : memories;
        this.glow = glow;
        this.hits = hits.map((hit) => ({ ...hit, done: false }));
        this.shake = { strength: 0, time: 0 };
        this.offset = new THREE.Vector3();

        this.orbs = orbs.map((orb) => ({ ...orb, orb: new EchoOrb(scene, orb.look) }));
        this.dustInto = dust?.into ?? null;
        this.dust = dust ? new MemoryDust(scene.root, dust) : null;
        this.stones = stones ? new Rockfall(scene.root, stones, arenaPool) : null;
        this.puffs = puffs ? new DustPuffs(scene.root, puffs.hits, puffs.look) : null;
        this.lights = lights.map((light) => ({ ...light, light: new StageLight(scene, light) }));
        this.fill = fill ? { ...fill, offset: new THREE.Vector3(...fill.offset), light: new StageLight(scene, fill) } : null;
        this.ashenFrom = ashenFrom;
        this.ashen = ashenFrom === null ? null : new AshenWorld(scene);
        this.eyes = eyes ? { ...eyes, mesh: lightEyes(props[eyes.prop], actors[eyes.on[0]], eyes.on[1]) } : null;
    }

    /** The picture cuts to another camera: the borrowed lamps may be in it now, so others are picked. */
    cut() {
        for (const { orb } of this.orbs) orb.light.release();
        for (const { light } of this.lights) light.release();
        this.fill?.light.release();
    }

    /**
     * Returns how far the camera is shaken away from its shot.
     * @param {boolean} rehearsing Drawn behind the black screen: nothing may splash, shake or ripple yet
     * @param {{ position: THREE.Vector3, quaternion: THREE.Quaternion }} view The camera of this moment
     */
    update(dt, frame, rehearsing, view) {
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
            const { into, from, to, flight, gray } = this.memories;
            this.arenaMemories.stream = flight ? { flight, frame, gray: gray ? valueAt(gray, frame) : 0 } : {
                share: THREE.MathUtils.clamp((frame - from) / (to - from), 0, 1),
                target: this.actors[into].boneAt("UpperTorso", new THREE.Vector3()),
            };
        }
        if (this.glow) this._glowing.setOwnGlow(valueAt(this.glow.share, frame));
        this._updateScenery(dt, frame, rehearsing, view);
        if (this.fill) { // moves with the camera, so faces turned away from the world's light aren't black
            const { light, offset, strength } = this.fill;
            light.set(_place.copy(offset).applyQuaternion(view.quaternion).add(view.position), strength, view);
        }
        if (rehearsing) return this.offset;
        this.arenaPool?.follow(Object.values(this.actors).filter((actor) => actor.model.root.visible).map((actor) => actor.model));

        for (const hit of this.hits) {
            if (hit.done || frame < hit.frame) continue;
            hit.done = true;
            this._hit(hit);
        }
        return this._shakeOffset(dt);
    }

    _updateScenery(dt, frame, rehearsing, view) {
        this.ashen?.update(frame, frame >= this.ashenFrom); // first: it puts out every lamp, also the borrowed ones
        for (const { orb, place, size, gray, light } of this.orbs) {
            orb.update(dt, placeAt(place, frame, this.actors, _place), {
                size: valueAt(size, frame),
                gray: gray ? valueAt(gray, frame) : 0,
                light: light ? valueAt(light, frame) : 0,
            }, view);
        }
        for (const { light, place, strength } of this.lights) light.set(placeAt(place, frame, this.actors, _place), valueAt(strength, frame), view);
        this.dust?.update(frame, this.dustInto && placeAt(this.dustInto, frame, this.actors, _place));
        this.stones?.update(frame, rehearsing);
        this.puffs?.update(frame);
        if (this.eyes?.mesh) {
            const strength = valueAt(this.eyes.strength, frame);
            this.eyes.mesh.visible = strength > 0;
            this.eyes.mesh.material.color.copy(EYE_RED).multiplyScalar(strength);
        }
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
        for (const part of [this.fog, this.dust, this.stones, this.puffs, this.ashen]) part?.destroy();
        this.cut(); // gives the lamps back
        for (const { orb } of this.orbs) orb.destroy();
        this.eyes?.mesh?.removeFromParent();
        this.eyes?.mesh?.material.dispose();
        if (this.glow) this._glowing.setOwnGlow(); // also after a skip
        if (this.memories && this.arenaMemories) this.arenaMemories.stream = null;
    }
}

/** The openings of the visor as a glowing mesh, from the cutscene's folder (a prop of tools/blender/export_cutscene.py), on the character's head. */
function lightEyes(prop, actor, boneName) {
    const bone = actor.model.getBone(boneName);
    let mesh = null;
    prop?.traverse((child) => { mesh ??= child.isMesh ? child : null; });
    if (!mesh || !bone) return null;
    mesh.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false });
    mesh.frustumCulled = false;
    bone.add(mesh);
    return mesh;
}
