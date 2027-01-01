/** AIGEN
 * prompt 1: play a cutscene in the game with the shots, poses and timing designed in Blender, and never leave the game stuck when something is missing
 * prompt 2: connect it to the boss fight: hold a waiting boss in his first pose, and tell onComplete where everyone ended up
 * prompt 3: the last shot keeps moving until the screen is black, instead of stopping before the fade
 * prompt 4: the endings and Geron's intro: a stage without anyone else, his gear standing in the pool, fades inside the shots, and a cutscene that moves to another part of the map
 * prompt 5: a cutscene can fade in slowly (fadeIn in its data)
 * prompt 6: let the last sounds finish on black, with a little pause, before the next scene (lingers in its data, seconds)
 * prompt 7: the player can skip a cutscene that was started with skippable
 * prompt 8: read the cutscenes as they stand on the active map (moveToMap.js)
 * - One per scene (scene.cutscenes). Start a cutscene with playCutscene(), not with this class
 * - Order: fade to black, take over the characters, play, black, give everything back, onComplete, fade back
 * - A cutscene without shots, or whose files or characters are missing here, is a short fade with its lines as text
 * - Behind the black screen every shot is drawn once, so new materials load there and never freeze a shot
 * - While active, MainLoop freezes the game and calls update() (fixed step) and render() (every frame, after the engine's own animation)
 */
import * as THREE from "three";
import { setOnlyVoiceLines } from "../audio/SoundFX.js"; // AIGEN
import { CUTSCENES } from "../data/cutscenes/index.js";
import BossEncounter from "../entities/BossEncounter.js";
import { ACT_STATES, STATES } from "../entities/Character.js";
import { game, INPUT_CONTEXTS, pushInputContext } from "../scripts/Game.js";
import CutsceneScreen from "../ui/hud/CutsceneScreen.js";
import CutsceneActor from "./CutsceneActor.js";
import CutsceneEffects from "./CutsceneEffects.js";
import CutsceneStage from "./CutsceneStage.js";
import { LINE_GAP, readingTimes } from "./readingTimes.js"; // AIGEN: moved out, the bosses' last words use it too
import { getCutscene } from "./moveToMap.js"; // AIGEN
import Shots from "./Shots.js";

const OPEN_TIME = 0.35; // seconds to fade to black
const SETTLE_TIME = 0.3; // still black: the lamps of the arena light up
const START_FADE = 0.3;
const CLOSE_TIME = 0.25;
const RETURN_TIME = 0.5;
const SILENCE_TIME = 1.6; // AIGEN: seconds before the end of `lingers` in which the hall itself goes quiet too
const FADE_MARGIN = 0.07; // the browser starts a fade a few frames late; wait until it is really black
const NEAR = 0.05; // some shots are closer to a character than the gameplay camera ever is
const FRAMED_ASPECT = 16 / 9;
const HOLD_DISTANCE = 45; // metres; further away a held character isn't posed
const HOLD_HEIGHT = 20; // the map is stacked

const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();

export default class CutsceneDirector {
    constructor(scene, { player, arenaMemories = null, arenaPool = null }) {
        this.scene = scene;
        this.player = player;
        this.arenaMemories = arenaMemories;
        this.arenaPool = arenaPool;
        this.screen = new CutsceneScreen();
        this._run = null;
        this._holds = new Map(); // enemy -> { actor, shots }, or null while its files load
    }

    /** True from the first fade to black until the game goes on. */
    get active() {
        return this._run !== null;
    }

    /** Where the arena is watched from, for the lamps and level culling. null: wherever the player is. */
    get focus() {
        return this._run?.focus ?? null;
    }

    /** @param {{ onComplete?: Function, skippable?: boolean }} options skippable: the player may hold a key to skip it */
    play(id, { onComplete = null, skippable = false } = {}) { // AIMOD: + skippable
        if (this._run || this.player.state === STATES.DEAD) return false;
        const def = getCutscene(id) ?? { lines: [] }; // AIMOD
        if (!CUTSCENES[id]) console.warn(`[Cutscene] "${id}" doesn't exist. Known: ${Object.keys(CUTSCENES).join(", ")}`);

        const run = {
            id, def, onComplete,
            stage: "opening", // opening | settling | playing | closing
            timer: OPEN_TIME + FADE_MARGIN,
            clock: { time: 0 },
            loaded: undefined, // the shots, or null for the short version
            skipped: false,
            fadingSince: null, // performance.now() when the last shot started to fade to black
            focus: null,
            line: null,
        };
        this._run = run;
        game.hitstopTimer = 0;
        settlePlayer(this.player);
        pushInputContext(INPUT_CONTEXTS.CUTSCENE);
        this.screen.open({ onSkip: skippable ? () => this.skip() : null }); // AIMOD
        this.screen.setBlack(true, OPEN_TIME);
        this._load(def).then(
            (loaded) => { run.loaded = loaded; },
            (err) => {
                console.warn(`[Cutscene] "${id}" can't show its shots, so its lines play as text:`, err);
                run.loaded = null;
            }
        );
        return true;
    }

    /** Load a cutscene's files early, so it starts without a wait. */
    preload(id) {
        const def = getCutscene(id); // AIMOD
        return def ? this._load(def).catch(() => null) : Promise.resolve(null);
    }

    /** True if this cutscene's shots belong to the current scene. */
    hasShots(id) {
        const def = getCutscene(id); // AIMOD
        return Boolean(def?.folder) && def.scene === this.scene.name;
    }

    /** Keep an enemy in the first pose of a cutscene until release(), like the King kneeling before his fight. Only the picture: its body stays at its post. */
    async hold(id, enemy) {
        if (!this.hasShots(id) || this._holds.has(enemy)) return;
        this._holds.set(enemy, null);
        const files = await this.preload(id);
        const name = Object.entries(getCutscene(id).actors).find(([, who]) => this._findModel(who) === enemy.model)?.[0];
        if (!files || !name || !this._holds.has(enemy)) {
            this._holds.delete(enemy);
            return;
        }
        const actor = new CutsceneActor(enemy.model, files.clips[name], `cutscene:${id}:${name}`, files.shots.data.actors[name]);
        this._holds.set(enemy, { actor, shots: files.shots });
        enemy.posed = true;
    }

    release(enemy) {
        const held = this._holds.get(enemy);
        this._holds.delete(enemy);
        enemy.posed = false;
        held?.actor.release();
    }

    /** Every frame, after the engine's own animation. */
    renderHeld() {
        if (!this._holds.size) return;
        const viewer = this.player.model.getPosition();
        for (const held of this._holds.values()) {
            if (!held) continue;
            const { actor, shots } = held;
            const [x, y, z] = actor.track.root;
            const near = Math.hypot(viewer.x - x, viewer.z - z) < HOLD_DISTANCE && Math.abs(viewer.y - y) < HOLD_HEIGHT;
            if (near !== actor.posing) {
                if (near) actor.takeOver();
                else actor.release();
            }
            if (near) actor.hold(shots, shots.at(0));
        }
    }

    skip() {
        const run = this._run;
        if (!run || run.skipped) return;
        if (run.stage === "closing") { // AIGEN: already black, only its last sounds are left
            if (run.lingering) run.timer = 0;
            return;
        }
        run.skipped = true;
        if (run.stage !== "playing") return; // ends as soon as the screen is black
        game.Cutscene.stop();
        this._close();
    }

    update(dt) {
        const run = this._run;
        if (!run) return;
        this.screen.update(dt);
        if (run.stage === "playing") return; // GSAP runs the clock
        if (run.stage === "settling" && run.rehearsal?.length) return;
        run.timer -= dt;
        if (run.stage === "closing" && run.def.lingers && (run.skipped || run.timer < SILENCE_TIME)) setOnlyVoiceLines(true, run.skipped ? CLOSE_TIME : 0.8); // AIGEN: another scene follows, so nothing may still play then; effects.destroy() turns it off again
        if (run.timer > 0) return;
        if (run.stage === "opening") {
            if (run.skipped) this._finish();
            else if (run.loaded !== undefined) this._settle();
        } else if (run.stage === "settling") {
            if (run.skipped) this._finish();
            else this._roll();
        } else {
            this._finish();
        }
    }

    render(dt) {
        const run = this._run;
        if (!run) return;
        if (run.stage === "playing") {
            this._updateLine(run);
            this._fadeLastShot(run);
        }
        if (!run.actors) {
            this.renderHeld(); // still fading to black
            return;
        }

        const rehearsing = run.stage === "settling";
        const moment = run.shots.at((rehearsing && run.rehearsal.shift()) || run.clock.time);
        this._watchFrom(run, moment.frame, moment.shot);
        const { swap } = run.def;
        for (const [name, actor] of Object.entries(run.actors)) {
            const swapped = swap && moment.frame >= swap.frame;
            const visible = !swap || (name !== swap.hide && name !== swap.show) || (name === swap.show) === swapped;
            actor.pose(run.shots, moment, visible);
        }
        const fade = run.def.fades?.findLast(({ frame }) => frame <= moment.frame && frame >= moment.shot.frame);
        this._cutToBlack(run, fade?.black ?? moment.shot.black, fade?.seconds);

        run.shots.sampleCamera(moment, _position, _quaternion);
        _position.add(run.effects.update(dt, moment.frame, rehearsing, { position: _position, quaternion: _quaternion }));
        this._aim(moment.shot);
    }

    destroy() {
        const run = this._run;
        this._run = null;
        if (run) {
            if (run.stage === "playing") game.Cutscene.stop();
            this._giveBack(run);
        }
        for (const enemy of [...this._holds.keys()]) this.release(enemy);
        this.screen.destroy();
    }

    // ---- stages ----

    async _load(def) {
        if (!def.folder) return null;
        if (def.scene !== this.scene.name) throw new Error(`its shots are made for the scene "${def.scene}", not "${this.scene.name}"`);
        const files = await Shots.load(def.folder, Object.keys(def.actors));
        for (const [name, clip] of Object.entries(files.clips)) if (!clip) throw new Error(`no clip for "${name}"`);
        return files;
    }

    _findModel(who) {
        if (who === "player") return this.player.model;
        return BossEncounter.find(this.scene, who.boss)?.forms[who.form]?.model ?? null;
    }

    /** The screen is black: put the characters and the camera on the first shot. */
    _settle() {
        const run = this._run;
        run.stage = "settling";
        run.timer = SETTLE_TIME;
        const models = Object.entries(run.loaded ? run.def.actors : {}).map(([name, who]) => [name, this._findModel(who)]);
        const missing = models.filter(([, model]) => !model).map(([name]) => name);
        if (missing.length) console.warn(`[Cutscene] "${run.id}" plays as text, because these characters aren't in the scene: ${missing.join(", ")}`);
        if (!run.loaded || missing.length) {
            run.lines = readingTimes(run.def.lines);
            run.duration = Math.max(0.3, (run.lines.at(-1)?.to ?? 0) + LINE_GAP);
            return;
        }

        for (const held of this._holds.values()) held?.actor.release(); // renderHeld() takes them again afterwards, unless they were released
        const { shots, clips } = run.loaded;
        const { fps, start } = shots.data;
        run.shots = shots;
        run.duration = shots.duration;
        run.lines = run.def.lines.map(({ text, from, to }) => ({ text, from: (from - start) / fps, to: (to - start) / fps }));
        run.rehearsal = shots.edges();
        this._watchFrom(run, start, null);
        run.actors = {};
        for (const [name, model] of models) {
            run.actors[name] = new CutsceneActor(model, clips[name], `cutscene:${run.id}:${name}`, shots.data.actors[name]);
            run.actors[name].takeOver();
        }
        run.set = new CutsceneStage(this.scene, this.player, run.actors, run.def);
        const camera = game.camera.root;
        run.camera = { fov: camera.fov, near: camera.near };
        run.effects = new CutsceneEffects(this.scene, run.def.effects, {
            actors: run.actors,
            arenaMemories: this.arenaMemories,
            arenaPool: this.arenaPool,
        });
    }

    _roll() {
        const run = this._run;
        run.stage = "playing";
        run.shot = null; // all lamps are lit by now, so the first shot counts as a cut too
        run.black = true;
        this._cutToBlack(run, !run.shots, run.def.fadeIn ?? START_FADE); // the short version stays black behind its lines
        game.Cutscene.play((timeline) => {
            timeline.to(run.clock, { time: run.duration, duration: run.duration, ease: "none" });
        }, { lockInput: false, onComplete: () => this._close() });
        game.Event?.fire("cutscene:started", { id: run.id, duration: run.duration });
    }

    _close() {
        const run = this._run;
        if (!run || run.stage === "closing") return;
        run.stage = "closing";
        const faded = run.fadingSince === null ? 0 : (performance.now() - run.fadingSince) / 1000;
        run.timer = Math.max(0, CLOSE_TIME + FADE_MARGIN - faded); // AIGEN: never below 0, or a slow computer shortens `lingers`
        run.lingering = !run.skipped && Boolean(run.def.lingers); // AIGEN
        if (run.lingering) run.timer += run.def.lingers;
        run.black = true;
        this.screen.showSubtitle("");
        if (run.fadingSince === null) this.screen.setBlack(true, CLOSE_TIME);
    }

    /** The screen is black again: everything goes back before anyone hears that it is over. */
    _finish() {
        const run = this._run;
        this._run = null;
        this._giveBack(run);
        const { contexts } = game.Input;
        const i = contexts.lastIndexOf(INPUT_CONTEXTS.CUTSCENE);
        if (i > 0) contexts.splice(i, 1);
        game.Event?.fire("cutscene:ended", { id: run.id, skipped: run.skipped });
        let endsBlack = Boolean(run.def.endsBlack && run.onComplete); // without onComplete nothing follows it
        try {
            run.onComplete?.({ skipped: run.skipped, marks: marksOf(run) });
        } catch (err) { // an uncaught error here would stop the game loop behind a black screen
            console.error(`[Cutscene] onComplete of "${run.id}" failed:`, err);
            endsBlack = false;
        }
        if (this._run) return; // onComplete started the next one
        if (!endsBlack) this.screen.setBlack(false, RETURN_TIME);
        this.screen.close();
    }

    // ---- helpers ----

    _giveBack(run) {
        run.effects?.destroy();
        run.set?.destroy();
        for (const actor of Object.values(run.actors ?? {})) actor.release();
        if (!run.camera) return;
        const camera = game.camera.root;
        camera.fov = run.camera.fov;
        camera.near = run.camera.near;
        camera.updateProjectionMatrix();
    }

    /**
     * The place the arena's lamps, culling and light follow. A cutscene that moves there and back has a list, [[from frame, place], ...].
     * MainLoop only sets them on the next tick, which is too late for the first picture after a cut.
     */
    _watchFrom(run, frame, shot) {
        const { focus } = run.def;
        const place = typeof focus[0] === "number" ? focus : focus.findLast(([from]) => from <= frame)[1];
        if (run.watching === place && run.shot === shot) return;
        run.watching = place;
        run.shot = shot;
        run.focus = new THREE.Vector3(...place);
        this.scene.updateLevelCulling?.(run.focus); // AIMOD: pass full position for MAP.depthY
        this.scene.updateShadowTarget?.(run.focus);
        run.effects?.cut(); // after the lamps are back at their own places
    }

    /** The fade ends together with the shots, so the picture never stands still under it. */
    _fadeLastShot(run) {
        if (run.fadingSince !== null || run.clock.time < run.duration - CLOSE_TIME - FADE_MARGIN) return;
        this._cutToBlack(run, true, CLOSE_TIME);
        run.fadingSince = performance.now();
    }

    _cutToBlack(run, black, seconds = 0) {
        if (run.stage !== "playing" || run.fadingSince !== null || run.black === black) return;
        run.black = black;
        this.screen.setBlack(black, seconds);
    }

    _updateLine(run) {
        const { time } = run.clock;
        const line = run.lines.find(({ from, to }) => time >= from && time < to) ?? null;
        if (line === run.line) return;
        run.line = line;
        this.screen.showSubtitle(line?.text ?? "", line ? line.to - time : 0);
    }

    /** Screens narrower than 16:9 keep the width of the shot, so nobody is cut off; wider ones keep its height. */
    _aim(shot) {
        const camera = game.camera.root;
        const halfWidth = Math.tan(THREE.MathUtils.degToRad(shot.hfov / 2));
        camera.position.copy(_position);
        camera.quaternion.copy(_quaternion);
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfWidth / Math.min(camera.aspect, FRAMED_ASPECT)));
        camera.near = NEAR;
        camera.updateProjectionMatrix();
    }
}

/** Where the last frame leaves everyone, also after a skip: [{ who, position, yaw }]. Empty for the short version. */
function marksOf({ def, loaded }) {
    if (!loaded) return [];
    const { data } = loaded.shots;
    return Object.entries(def.actors).map(([name, who]) => {
        const position = new THREE.Vector3();
        loaded.shots.sample(data.actors[name].root, { index: data.end - data.start, blend: 0 }, position, _quaternion);
        const facing = new THREE.Vector3(0, 0, 1).applyQuaternion(_quaternion);
        return { who, position, yaw: Math.atan2(facing.x, facing.z) };
    });
}

/** Whatever the player was doing is dropped, so nothing is half done when the game goes on. Same steps as a fog gate. */
function settlePlayer(player) {
    const { controls } = player;
    controls.combat.cancelAttack();
    controls.dropAim(); // AIGEN: the cutscene remembers the camera's field of view, so the zoom must be gone already
    controls.endFogTraverse();
    controls.endMechanism(); // AIGEN: a lever pull ends too
    controls.endClimb(); // AIGEN
    controls.endConsume(); // AIGEN
    controls.endReload(); // AIGEN
    player.setActState(ACT_STATES.IDLE);
    player.setState(STATES.IDLE);
    player.invulnerable = false; // a roll keeps it through cancelAttack()
    controls.rollTimer = 0;
    player.model.stopAllOverlays(0.1);
    controls.inputBuffer.clear();
    controls.drink = null;
    controls.pickUp = null;
    controls.knockback.set(0, 0, 0);
    controls.verticalVelocity = 0;
    player.syncHandProps();
}
