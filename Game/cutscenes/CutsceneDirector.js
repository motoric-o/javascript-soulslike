/** AIGEN
 * prompt: play a cutscene in the game with the shots, poses and timing designed in Blender, and never leave the game stuck when something is missing
 * - One per scene (scene.cutscenes). Start a cutscene with playCutscene(), not with this class
 * - Order: fade to black, take over the characters, play, black, give everything back, onComplete, fade back
 * - A cutscene without shots, or whose files or characters are missing here, is a short fade with its lines as text
 * - Behind the black screen every shot is drawn once, so new materials load there and never freeze a shot
 * - While active, MainLoop freezes the game and calls update() (fixed step) and render() (every frame, after the engine's own animation)
 */
import * as THREE from "three";
import { CUTSCENES } from "../data/cutscenes/index.js";
import BossEncounter from "../entities/BossEncounter.js";
import { ACT_STATES, STATES } from "../entities/Character.js";
import { game, INPUT_CONTEXTS, pushInputContext } from "../scripts/Game.js";
import CutsceneScreen from "../ui/hud/CutsceneScreen.js";
import CutsceneActor from "./CutsceneActor.js";
import CutsceneEffects from "./CutsceneEffects.js";
import Shots from "./Shots.js";

const OPEN_TIME = 0.35; // seconds to fade to black
const SETTLE_TIME = 0.3; // still black: the lamps of the arena light up
const START_FADE = 0.3;
const CLOSE_TIME = 0.25;
const RETURN_TIME = 0.5;
const FADE_MARGIN = 0.07; // the browser starts a fade a few frames late; wait until it is really black
const NEAR = 0.05; // some shots are closer to a character than the gameplay camera ever is
const FRAMED_ASPECT = 16 / 9;

// a line without frames, read as text
const PER_LETTER = 0.06;
const SHORTEST_LINE = 2;
const LINE_GAP = 0.35;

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
    }

    /** True from the first fade to black until the game goes on. */
    get active() {
        return this._run !== null;
    }

    /** Where the arena is watched from, for the lamps and level culling. null: wherever the player is. */
    get focus() {
        return this._run?.focus ?? null;
    }

    play(id, { onComplete = null } = {}) {
        if (this._run || this.player.state === STATES.DEAD) return false;
        const def = CUTSCENES[id] ?? { lines: [] };
        if (!CUTSCENES[id]) console.warn(`[Cutscene] "${id}" doesn't exist. Known: ${Object.keys(CUTSCENES).join(", ")}`);

        const run = {
            id, def, onComplete,
            stage: "opening", // opening | settling | playing | closing
            timer: OPEN_TIME + FADE_MARGIN,
            clock: { time: 0 },
            loaded: undefined, // the shots, or null for the short version
            skipped: false,
            focus: null,
            line: null,
        };
        this._run = run;
        game.hitstopTimer = 0;
        settlePlayer(this.player);
        pushInputContext(INPUT_CONTEXTS.CUTSCENE);
        this.screen.open({ onSkip: () => this.skip() });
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
        const def = CUTSCENES[id];
        return def ? this._load(def).catch(() => null) : Promise.resolve(null);
    }

    skip() {
        const run = this._run;
        if (!run || run.skipped || run.stage === "closing") return;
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
        if (run.stage === "playing") this._updateLine(run);
        if (!run.actors) return;

        const rehearsing = run.stage === "settling";
        const moment = run.shots.at((rehearsing && run.rehearsal.shift()) || run.clock.time);
        const { swap } = run.def;
        for (const [name, actor] of Object.entries(run.actors)) {
            const swapped = swap && moment.frame >= swap.frame;
            const visible = !swap || (name !== swap.hide && name !== swap.show) || (name === swap.show) === swapped;
            actor.pose(run.shots, moment, visible);
        }
        this._cutToBlack(run, moment.shot.black);

        run.shots.sampleCamera(moment, _position, _quaternion);
        _position.add(run.effects.update(dt, moment.frame, rehearsing));
        this._aim(moment.shot);
    }

    destroy() {
        const run = this._run;
        this._run = null;
        if (run) {
            if (run.stage === "playing") game.Cutscene.stop();
            this._giveBack(run);
        }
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

        const { shots, clips } = run.loaded;
        const { fps, start } = shots.data;
        run.shots = shots;
        run.duration = shots.duration;
        run.lines = run.def.lines.map(({ text, from, to }) => ({ text, from: (from - start) / fps, to: (to - start) / fps }));
        run.rehearsal = shots.edges();
        run.focus = new THREE.Vector3(...run.def.focus);
        run.actors = {};
        for (const [name, model] of models) {
            run.actors[name] = new CutsceneActor(model, clips[name], `cutscene:${run.id}:${name}`, shots.data.actors[name]);
            run.actors[name].takeOver();
        }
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
        run.black = true;
        this._cutToBlack(run, !run.shots, START_FADE); // the short version stays black behind its lines
        game.Cutscene.play((timeline) => {
            timeline.to(run.clock, { time: run.duration, duration: run.duration, ease: "none" });
        }, { lockInput: false, onComplete: () => this._close() });
        game.Event?.fire("cutscene:started", { id: run.id, duration: run.duration });
    }

    _close() {
        const run = this._run;
        if (!run || run.stage === "closing") return;
        run.stage = "closing";
        run.timer = CLOSE_TIME + FADE_MARGIN;
        run.black = true;
        this.screen.showSubtitle("");
        this.screen.setBlack(true, CLOSE_TIME);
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
            run.onComplete?.({ skipped: run.skipped });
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
        for (const actor of Object.values(run.actors ?? {})) actor.release();
        if (!run.camera) return;
        const camera = game.camera.root;
        camera.fov = run.camera.fov;
        camera.near = run.camera.near;
        camera.updateProjectionMatrix();
    }

    _cutToBlack(run, black, seconds = 0) {
        if (run.stage !== "playing" || run.black === black) return;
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

function readingTimes(lines) {
    let at = LINE_GAP;
    return lines.map(({ text }) => {
        const from = at;
        const to = from + Math.max(SHORTEST_LINE, text.length * PER_LETTER);
        at = to + LINE_GAP;
        return { text, from, to };
    });
}

/** Whatever the player was doing is dropped, so nothing is half done when the game goes on. Same steps as a fog gate. */
function settlePlayer(player) {
    const { controls } = player;
    controls.combat.cancelAttack();
    controls.endFogTraverse();
    player.setActState(ACT_STATES.IDLE);
    player.setState(STATES.IDLE);
    player.model.stopAllOverlays(0.1);
    controls.inputBuffer.clear();
    controls.drink = null;
    controls.pickUp = null;
    controls.knockback.set(0, 0, 0);
    controls.verticalVelocity = 0;
    player.syncHandProps();
}
