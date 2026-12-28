/** AIGEN
 * prompt 1: the effects of a cutscene, timed by the same Blender frames as its shots: black fog around a character, the arena's Memories streaming into him, splashes, ripples and camera shake
 * prompt 2: a character's weapon can light up gradually
 * prompt 3: the endings and Geron's intro: the glowing echo and the dust it turns into, falling stones, the ash-covered world, red light and glowing eyes, and dust under a slammed halberd
 * prompt 4: the eyes are two shining particles instead of a glowing mesh inside the helmet
 * prompt 5: footsteps and other sounds, like the slam of a weapon, are heard on their exact frames
 * prompt 6: an ambient sound can loop until the cutscene ends
 * prompt 7: from sounds.onlyVoiceFrom on, only the voice lines are heard
 * prompt 8: a loop can fade out at a frame, like the orb's hum as it turns to dust
 * prompt 9: a gray world without fires or town sounds (sounds.quietWorldFrom), and steps heard on another floor than the one he stands on (`on`)
 * What happens when is in data/cutscenes; how it looks is in vfx/ (BlackFog, ArenaPool, ArenaMemories, EchoOrb, MemoryDust, Rockfall, AshenWorld, DustPuffs, ShiningEyes, StageLight).
 */
import * as THREE from "three";
import { fadeOutBossMusic } from "../audio/BossMusic.js";
import { fadeOutSfx, playCutsceneStep, playSfx, setOnlyVoiceLines, setWorldQuiet } from "../audio/SoundFX.js";
import AshenWorld from "../vfx/AshenWorld.js";
import BlackFog from "../vfx/BlackFog.js";
import DustPuffs from "../vfx/DustPuffs.js";
import EchoOrb from "../vfx/EchoOrb.js";
import MemoryDust from "../vfx/MemoryDust.js";
import Rockfall from "../vfx/Rockfall.js";
import ShiningEyes, { ORIN_EYES } from "../vfx/ShiningEyes.js";
import StageLight from "../vfx/StageLight.js";
import { placeAt, valueAt } from "./tracks.js";

const SHAKE_FADE = 11; // how fast a shake dies down, per second
const HUSH_FADE = 0.15; // seconds until only the voice is left; short, but without a click
const SOUND_FADE = 0.8; // seconds; a cue that still plays when the cutscene ends

const _place = new THREE.Vector3();

export default class CutsceneEffects {
    constructor(scene, def = {}, { actors, arenaMemories, arenaPool }) {
        const { fog = null, memories = null, hits = [], glow = null } = def;
        const { orbs = [], dust = null, stones = null, puffs = null, lights = [], fill = null, ashenFrom = null, eyes = null, sounds = null } = def;
        this.actors = actors;
        this.arenaMemories = arenaMemories;
        this.arenaPool = arenaPool;
        this.fogTracks = fog;
        this.fog = fog ? new BlackFog(scene.root) : null;
        this.memories = memories?.withDust ? { ...memories, flight: dust } : memories;
        this.glow = glow;
        this.hits = hits.map((hit) => ({ ...hit, done: false }));
        this.sounds = soundsInOrder(sounds);
        this.onlyVoiceFrom = sounds?.onlyVoiceFrom ?? Infinity;
        this.quietWorldFrom = sounds?.quietWorldFrom ?? Infinity; // AIGEN
        this.loops = []; // started, or waiting for their file to load
        this.heard = []; // the cues so far, so a long one doesn't go on after a skip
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
        this.eyes = eyes ? { ...eyes, shine: new ShiningEyes(scene.root, actors[eyes.of].model, { ...ORIN_EYES, ...eyes.look }) } : null;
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
        if (frame >= this.quietWorldFrom) setWorldQuiet(true); // AIGEN
        if (frame >= this.onlyVoiceFrom) this._keepOnlyVoice();
        while (this.sounds.length && frame >= this.sounds[0].frame) this._sound(this.sounds.shift());
        this._updateLoops(frame);
        return this._shakeOffset(dt);
    }

    _keepOnlyVoice() {
        this.onlyVoiceFrom = Infinity;
        setOnlyVoiceLines(true, HUSH_FADE);
        fadeOutBossMusic(HUSH_FADE);
    }

    _updateLoops(frame) {
        for (const loop of this.loops) {
            if (frame < loop.until) {
                loop.playing ??= playSfx(loop.sound, { volume: loop.volume, loop: true });
                continue;
            }
            fadeOutSfx(loop.playing, loop.fade);
            this.heard.push(loop.playing); // a skip still cuts a long fade short
        }
        this.loops = this.loops.filter((loop) => frame < loop.until);
    }

    _sound({ of, on, boss, volume, sound, loop, until = Infinity, fade = SOUND_FADE }) {
        if (loop) this.loops.push({ sound, volume, until, fade, playing: null });
        else if (sound) this.heard.push(playSfx(sound, { volume }));
        else playCutsceneStep(on ? new THREE.Vector3(...on) : this.actors[of].model.getPosition(), { boss, volume });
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
        this.eyes?.shine.update(dt, valueAt(this.eyes.strength, frame));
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
        setOnlyVoiceLines(false);
        setWorldQuiet(false); // AIGEN
        for (const sound of [...this.heard, ...this.loops.map((loop) => loop.playing)]) if (sound?.isPlaying) fadeOutSfx(sound, SOUND_FADE);
        for (const part of [this.fog, this.dust, this.stones, this.puffs, this.ashen]) part?.destroy();
        this.cut(); // gives the lamps back
        for (const { orb } of this.orbs) orb.destroy();
        this.eyes?.shine.destroy();
        if (this.glow) this._glowing.setOwnGlow(); // also after a skip
        if (this.memories && this.arenaMemories) this.arenaMemories.stream = null;
    }
}

/** AIGEN
 * prompt: footsteps and other sounds, like the slam of a weapon, are heard on their exact frames
 * @param {{ steps?: object[], cues?: object[] } | null} sounds steps: { of, on, boss, at: [[frame, volume], ...] }, `on` a place whose floor is heard instead of the one he stands on, cues: { frame, sound, volume, loop, until, fade } with a name from SOUND_BANK; a loop goes on until the cutscene ends, or fades out for `fade` seconds from the frame `until`; onlyVoiceFrom: the frame from which only voice lines are heard; quietWorldFrom: the frame from which the loops of the world (ambience, fires, water) are silent
 */
function soundsInOrder(sounds) {
    const { steps = [], cues = [] } = sounds ?? {};
    const all = steps.flatMap(({ of, on, boss = false, at }) => at.map(([frame, volume]) => ({ frame, volume, of, on, boss })));
    return [...all, ...cues].sort((a, b) => a.frame - b.frame);
}
