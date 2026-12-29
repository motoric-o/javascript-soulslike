/** AIGEN
 * prompt: run one boss fight from start to defeat: the boss waits at its post, plays its intro, fights to the end, resets when the player dies or leaves, and stays beaten for good
 * prompt 2: a boss can fall and come back as another form with its own HP bar, where the last one fell; only the last form ends the fight
 * prompt 3: a form can also change while alive, at a share of its health (changeAt): it stops, can't be hurt, and the next form takes its place at full health
 * prompt 4: the intro and a change alive can be cutscenes, the first time they are seen; afterwards and in other scenes the short clips play
 * prompt 5: a cutscene with everyTime in its data plays in every attempt; from the second time on it can be skipped
 * - spawn() places a boss, find() gets a fight from a fog gate, sensor or dialogue script, start() begins it
 * - States: dormant | intro | fighting | intermission (between two forms) | defeated
 * - Fires boss:started, boss:phase, boss:intermission, boss:formChanged, boss:reset and boss:defeated with { id, encounter };
 *   boss:phase adds phase and boss:formChanged adds form (both count from 1), boss:intermission adds duration in seconds (null for a cutscene)
 * - With a cutscene, boss:started is sent when it ends, so the fight music doesn't play over its lines
 * - Every form is spawned at the start, because loading a model mid-fight can stutter; later forms stay hidden until their turn
 * - The boss's drops are granted here, never as an orb: a boss doesn't respawn, so an orb left behind would be lost
 */
import Enemy from "./Enemy.js";
import LootOrb from "./LootOrb.js";
import Shockwave from "../combat/Shockwave.js";
import { slideCharacter } from "./groundChecks.js";
import { STATES } from "./Character.js";
import { PLAYER_STATES } from "./Player/Player.js"; // AIGEN
import { game } from "../scripts/Game.js";
import { playSfx } from "../audio/SoundFX.js";
import { isBossDefeated, markBossDefeated, noteEchoesAtWin } from "../scripts/core/BossProgress.js";
import { hasSeen, markSeen } from "../scripts/core/SeenCutscenes.js";
import { placeOnMark } from "../cutscenes/placeOnMark.js";

const TRIGGER_HEIGHT = 4; // the map is stacked, so distance alone could start a fight on another floor
const ARENA_HEIGHT = 8;
const ARENA_RADIUS = 28; // AIGEN: metres from the post, unless def.arenaRadius says otherwise
const LEAVE_TIME = 3; // seconds outside the arena before the fight resets
const INTERMISSION = 3; // seconds between two forms, unless def.intermission.duration says otherwise
const FORM_CLEARANCE = 1.8; // metres a new form keeps from a player standing where the last one fell
const CUTSCENE_GRACE = 1.5; // AIGEN: seconds before a boss may attack after a cutscene; the screen is still fading in
export const VICTORY_SHOWN = 5; // AIGEN: seconds the victory text stays
const REWARD_DELAY = VICTORY_SHOWN + 0.2; // after the victory text; the item popup pauses input and would cover the victory banner

export default class BossEncounter {
    constructor(scene, def, { position, yaw = 0, coordinator = null, screenBanner = null } = {}) {
        this.scene = scene;
        this.def = def;
        this.id = def.id;
        this.post = position.clone();
        this.yaw = yaw;
        this.coordinator = coordinator;
        this.screenBanner = screenBanner;
        this.state = "dormant";
        this.forms = [];
        this.formIndex = 0;
        this._outsideTime = 0;
        this._player = null;
        this._pendingDrops = null;
        this._rewardTimer = 0;
        this._victoryWaits = false; // AIGEN: true from the killing blow until the victory text
        this._intermission = null; // { time, spot, wasLocked } between two forms
        this._prepared = false; // AIGEN: files of the cutscenes requested, boss in its waiting pose
        this._cameIn = false; // AIGEN: the player pushed through the fog gate, see holds()
        this._lockedOn = false; // the player was locked onto the boss last tick; a death clears the lock before the encounter sees it
    }

    static async spawn(scene, def, options) {
        const encounter = new BossEncounter(scene, def, options);
        if (!Array.isArray(scene.bossEncounters)) scene.bossEncounters = [];
        scene.bossEncounters.push(encounter);

        if (isBossDefeated(def.id)) {
            encounter.state = "defeated";
            encounter._fogGate()?.destroy();
            return encounter;
        }

        for (const [i, config] of def.forms.entries()) {
            const form = await Enemy.spawn(scene, encounter.post, config, { yaw: encounter.yaw });
            form.encounter = encounter;
            encounter.forms.push(form);
            if (i === 0) {
                form.dormant = true;
                encounter.coordinator?.register(form);
            } else {
                form.setPresent(false); // not registered either, or its separation push would move the first form
            }
            if (i < def.forms.length - 1 && (form.config.memoriesReward > 0 || form.config.drops?.length)) {
                console.warn(`[BossEncounter] ${def.id}, form ${i + 1}: only the last form should have a memoriesReward or drops`);
            }
        }
        return encounter;
    }

    static find(scene, id) {
        return scene?.bossEncounters?.find((encounter) => encounter.id === id) ?? null;
    }

    /** True from the intro until defeat or reset. */
    get active() {
        return this.state !== "dormant" && this.state !== "defeated";
    }

    /** AIGEN
     * prompt: enemies that chased the player back off and forget him when he enters a boss arena
     * True from the push through this fight's fog gate until the boss is beaten or the player is out of the arena again. The fight itself starts a few steps later.
     */
    holds(player) {
        if (this.active) return true;
        const gate = this._fogGate();
        if (this.state !== "dormant" || !gate || !player?.model || player.state === STATES.DEAD) this._cameIn = false;
        else if (player.controls?.fogTraverse?.gate === gate) this._cameIn = true;
        else if (this._cameIn) this._cameIn = !gate.canEnterFrom(player.model.getPosition()) && this._isWithin(player, this.def.arenaRadius ?? ARENA_RADIUS, ARENA_HEIGHT);
        return this._cameIn;
    }

    get currentForm() {
        return this.forms[this.formIndex] ?? null;
    }

    /** AIGEN
     * prompt: tell a form whether another one follows it, so only then it stops at its changeAt line
     */
    hasNextForm(form) {
        const i = this.forms.indexOf(form);
        return i !== -1 && i < this.forms.length - 1;
    }

    /** AIGEN
     * prompt: a form at its changeAt line changes at once, except during a riposte and the get-up after it, which finish first
     */
    _readyToChange() {
        const form = this.currentForm;
        const share = form.config.changeAt;
        if (!share || !this.hasNextForm(form) || form.health > form.healthFloor) return false;
        return form.health <= Math.ceil(share * form.stats.maxHealth) && form.ai.aiState !== "critical_victim" && form.ai.aiState !== "get_up";
    }

    // Looked up each time: gates belong to the scene builder, and a boss without one is fine
    _fogGate() {
        const gate = this.def.fogGate ? this.scene.fogGates?.[this.def.fogGate] : null;
        return gate && !gate.removed ? gate : null;
    }

    _fire(event, extra = {}) {
        game.Event?.fire(event, { id: this.id, encounter: this, ...extra });
    }

    start({ skipIntro = false } = {}) {
        const form = this.currentForm;
        if (this.state !== "dormant" || !form) return false;

        form.dormant = false;
        this._outsideTime = 0;
        this._fogGate()?.setLocked(true);

        const intro = this.def.intro;
        // AIGEN: untouchable without a clip until the cutscene is over; its last frame is where the fight starts
        if (!skipIntro && this._playCutscene(intro, (marks) => {
            this._release(form);
            this._takeMarks(marks);
            form.ai.endScripted();
            this._fire("boss:started");
        })) {
            this._playIntro(form, { duration: Infinity });
            return true;
        }
        this._release(form); // AIGEN
        if (skipIntro || !intro) {
            this.state = "fighting";
            form.ai._engage(true);
        } else {
            this._playIntro(form, intro); // AIMOD: shared with later forms
        }
        this._fire("boss:started");
        return true;
    }

    /** AIGEN
     * prompt 1: play a cutscene of this fight if this scene has its shots and nobody has seen it yet
     * prompt 2: one with everyTime always plays, and can be skipped once it has been seen
     * It counts as seen when it starts.
     * @param {{ cutscene?: string, everyTime?: boolean }} part def.intro or def.intermission
     * @returns false if it doesn't play: use the short version
     */
    _playCutscene(part, onEnd) {
        const { cutscenes } = this.scene;
        if (!this._willPlay(part)) return false;
        const id = part.cutscene;
        if (!cutscenes.play(id, { skippable: hasSeen(id), onComplete: ({ marks }) => onEnd(marks) })) return false;
        markSeen(id);
        return true;
    }

    // AIGEN
    _willPlay(part) {
        const id = part?.cutscene;
        return Boolean(id && (part.everyTime || !hasSeen(id)) && this.scene.cutscenes?.hasShots(id));
    }

    _release(form) {
        if (form.posed) this.scene.cutscenes?.release(form);
    }

    /** AIGEN
     * prompt: the fight goes on where the cutscene left everyone, with the camera behind the player
     */
    _takeMarks(marks) {
        for (const { who, position, yaw } of marks) {
            if (who === "player") {
                placeOnMark(this._player, position, yaw);
                this._player.controls.cameraController?.snapBehindTarget();
            } else if (who.boss === this.id && this.forms[who.form] === this.currentForm) {
                placeOnMark(this.currentForm, position, yaw);
                this.currentForm.ai.attackCooldownTimer = CUTSCENE_GRACE;
            }
        }
    }

    /** AIGEN
     * prompt: load the cutscenes of the fight before they are needed, and let the boss wait in the first pose of its intro
     * Not in spawn(): the scene's CutsceneDirector doesn't exist yet when a boss is placed.
     */
    _prepare() {
        const { cutscenes } = this.scene;
        if (this._prepared || !cutscenes) return;
        this._prepared = true;
        const { intro, intermission } = this.def;
        for (const part of [intro, intermission]) if (this._willPlay(part)) cutscenes.preload(part.cutscene);
        if (this._willPlay(intro)) cutscenes.hold(this.def.intro.cutscene, this.currentForm);
    }

    /** AIGEN
     * prompt: tell listeners (music, VFX, dialogue) that the boss entered a new health phase; called by EnemyAI
     */
    notePhase(index) {
        this._fire("boss:phase", { phase: index + 1 });
        if (this.def.id === "geron") {
            playSfx("geronPhase", { at: this.currentForm });
            playSfx("geronRoar", { at: this.currentForm, delay: 0.25 }); // AIGEN: prompt: his new roar; it swells up to full strength as he throws his chest open (0.73 s into GeronPhase)
        }
        // AIGEN: the First Remnant's desperate phase
        if (index > 0 && this.currentForm?.config?.id === "first_remnant") {
            playSfx("remnantPhase", { at: this.currentForm });
            playSfx("bossRoar", { at: this.currentForm, delay: 0.85 }); // AIGEN: prompt: his new roar, with the roar in FirstRemnantDesperate (0.9 to 1.77 s)
        }
    }

    update(dt, player) {
        this._player = player;
        const playerAlive = Boolean(player?.model) && player.state !== STATES.DEAD;

        if (this.state === "defeated") {
            if (this._victoryWaits) { // AIGEN
                this._waitForVictory(playerAlive);
                return;
            }
            // never open the item popup over "YOU DIED"; AIMOD: nor while he rests or gets up from resting after it
            if (!this._pendingDrops || !playerAlive || player.state === PLAYER_STATES.BONFIRE_REST) return;
            this._rewardTimer -= dt;
            if (this._rewardTimer <= 0) this._grantDrops();
            return;
        }

        if (this.state === "dormant") {
            this._prepare(); // AIGEN
            // AIGEN: an intro with shots here starts by its own distance, also when something else would start the fight (autoStart: false)
            const { intro } = this.def;
            const staged = Boolean(intro?.cutscene && this.scene.cutscenes?.hasShots(intro.cutscene));
            const radius = (staged && intro.triggerRadius) || (this.def.triggerRadius ?? 12);
            const busy = this.scene.bossEncounters.some((other) => other !== this && other.active); // one boss fight at a time
            const pastGate = intro?.startAtGate && playerAlive ? this._isPastGate(player) : null; // AIGEN: null: no gate, so the distance decides
            // AIMOD: a boss that starts at his gate doesn't wait for the player to come closer
            if (!busy && (staged || this.def.autoStart !== false) && playerAlive && (pastGate ?? this._isWithin(player, radius, TRIGGER_HEIGHT))) this.start();
            return;
        }

        if (this.state === "intermission") {
            this._intermission.time -= dt;
            if (this._intermission.time <= 0 && playerAlive) this._nextForm(player);
            return;
        }

        if (this.currentForm.isDead) {
            if (this.forms[this.formIndex + 1]) this._beginIntermission();
            else this._finish(playerAlive);
            return;
        }

        // AIGEN: a living form that reached its line
        if (playerAlive && this._readyToChange()) {
            this._beginIntermission();
            return;
        }

        this._lockedOn = player?.controls?.cameraController?.lockTarget === this.currentForm.model;
        if (this.state !== "fighting" || !playerAlive) return;
        if (this._isWithin(player, this.def.arenaRadius ?? ARENA_RADIUS, ARENA_HEIGHT)) {
            this._outsideTime = 0;
            return;
        }
        this._outsideTime += dt;
        if (this._outsideTime >= LEAVE_TIME) this.reset();
    }

    /** AIGEN
     * prompt: the King's fight starts as soon as the player is through the fog gate, not only when he walks up to him
     * Goes by position, because pushing through can also end by dying. The gate is one way, so whoever is inside came through it.
     * @returns null without a fog gate
     */
    _isPastGate(player) {
        const gate = this._fogGate();
        if (!gate) return null;
        return player.state !== PLAYER_STATES.FOG_TRAVERSE
            && !gate.canEnterFrom(player.model.getPosition())
            && this._isWithin(player, this.def.arenaRadius ?? ARENA_RADIUS, TRIGGER_HEIGHT);
    }

    _isWithin(player, radius, height) {
        const pos = player.model.getPosition();
        return Math.hypot(pos.x - this.post.x, pos.z - this.post.z) <= radius && Math.abs(pos.y - this.post.y) <= height;
    }

    /** AIGEN
     * prompt: when a form dies and another follows, wait a moment, then bring the next one in where it fell, facing the player, with its own intro and the lock-on back
     */
    _beginIntermission() {
        const form = this.currentForm;
        const next = this.forms[this.formIndex + 1];
        this.state = "intermission";
        if (form.config?.id === "king") playSfx("kingFall", { at: form }); // AIGEN: the King falls before his transformation
        let duration = this.def.intermission?.duration ?? INTERMISSION;
        if (!form.isDead) form.ai.dropGrab(); // first, or the player would still get up from it after the cutscene
        // AIGEN: the change can be a cutscene, and its end brings in the next form
        const { clip } = this.def.intermission ?? {};
        const watching = !form.isDead && this._playCutscene(this.def.intermission, (marks) => this._nextForm(this._player, marks));
        if (watching) duration = Infinity;
        // AIGEN: a living form lets go of the player and plays its change, untouchable until the next form hides it
        if (!form.isDead) form.ai.playScripted({ clip: watching ? null : clip, duration: duration + 5 });
        Shockwave.clearAll(this.scene);
        this.coordinator?.unregister(form);

        // a form that fell off the arena is followed at the post instead
        const pos = form.model.getPosition();
        const fellOff = Math.abs(pos.y - this.post.y) > ARENA_HEIGHT / 2;
        const spot = fellOff ? this.post.clone() : pos.clone();
        next.model.setPosition(spot.x, spot.y, spot.z); // still hidden; moved now so it doesn't slide into view later
        this._intermission = {
            time: duration,
            spot,
            wasLocked: this._lockedOn,
        };
        this._fire("boss:intermission", { duration: watching ? null : duration }); // AIMOD: null while a cutscene decides; cutscene:started has its length
    }

    /** @param {object[] | null} marks AIGEN: from a cutscene that already showed it rising: everyone starts there, without its intro */
    _nextForm(player, marks = null) {
        const { spot, wasLocked } = this._intermission;
        this._intermission = null;
        const last = this.currentForm; // AIGEN
        if (!last.isDead) last.setPresent(false); // AIGEN: a dead one fades out by itself
        this.formIndex += 1;
        this._outsideTime = 0;

        const form = this.currentForm;
        const model = form.model;
        form.setPresent(true);
        form.resetToSpawn();
        model.setPosition(spot.x, spot.y, spot.z);

        const target = player.model.getPosition();
        const dx = target.x - spot.x;
        const dz = target.z - spot.z;
        const dist = Math.hypot(dx, dz);
        const yaw = dist > 0.01 ? Math.atan2(dx, dz) : this.yaw;
        form.ai.facingYaw = yaw;
        model.setRotation(0, yaw, 0);
        const back = FORM_CLEARANCE - dist;
        if (back > 0) slideCharacter(form, -Math.sin(yaw) * back, -Math.cos(yaw) * back, player.model);

        if (marks) this._takeMarks(marks); // AIGEN
        this.coordinator?.register(form);
        const intro = marks?.length ? null : form.config.intro; // AIMOD
        if (intro) this._playIntro(form, intro);
        else {
            this.state = "fighting";
            form.ai._engage(true);
        }

        const camera = player.controls?.cameraController;
        // AIMOD: after a change alive the camera is still locked onto the old form
        if (camera && (camera.lockTarget === last.model || (wasLocked && !camera.lockTarget))) camera.setLockTarget(model);
        // AIMOD: no roar after the cutscene, which ends on a quiet line; the short change keeps it
        if (!marks && /remnant/i.test(form.config?.id ?? "")) playSfx("bossRoar", { at: form });
        this._fire("boss:formChanged", { form: this.formIndex + 1 });
    }

    _playIntro(form, intro) {
        this.state = "intro";
        form.ai.playScripted({
            clip: intro.clip,
            duration: intro.duration,
            onEnd: () => {
                if (this.state === "intro") this.state = "fighting";
            },
        });
    }

    _finish(playerAlive) {
        const form = this.currentForm;
        this.state = "defeated";
        noteEchoesAtWin(this.id, this._player); // AIGEN: prompt: the Verdant ending asks how many echoes were released when he was beaten; Geron's own comes later
        markBossDefeated(this.id);
        for (const each of this.forms) each.defeated = true;
        Shockwave.clearAll(this.scene);

        // same chance rule as Enemy.die()
        this._pendingDrops = (form.config.drops ?? [])
            .filter((drop) => Math.random() <= (drop.chance ?? 1.0))
            .map((drop) => ({ itemId: drop.itemId, qty: drop.qty ?? 1 }));
        this._rewardTimer = this.def.rewardDelay ?? REWARD_DELAY; // AIMOD: a boss with last words pays after them

        // AIMOD: both can fall at once: "YOU DIED" keeps the screen, but the win still counts
        this._victoryWaits = playerAlive;
        if (form.config?.id === "first_remnant") playSfx("remnantDefeat", { at: form }); // AIGEN
        this._fogGate()?.dissolve();
        this._openTheWay(); // AIGEN
        this._fire("boss:defeated");
    }

    /** AIGEN
     * prompt 1: a boss does his death animation first, then a delay, and only then the victory text appears
     * prompt 2: the text appears as he starts to fade away, and stays longer
     * prompt 3: a boss with last words gets the text first (victoryAt in his data) and speaks after it
 * prompt 4: he fades away first and his last words follow, instead of fading only after them
     * A player who dies meanwhile gets "YOU DIED" instead, and the reward after respawning.
     */
    _waitForVictory(playerAlive) {
        if (!playerAlive) {
            this._victoryWaits = false;
            return;
        }
        const death = this.currentForm._death;
        if (death && death.time < (this.def.victoryAt ?? death.fadeStart)) return; // AIMOD: + victoryAt
        this._victoryWaits = false;
        this.screenBanner?.showBanner(this.def.victoryText ?? "RUMINATION VANQUISHED", "bonfire", VICTORY_SHOWN);
        playSfx("bossVictory");
    }

    /** AIGEN
     * prompt: once Geron is defeated, the fog wall to the undercroft disappears and the Memory Echo in his court appears
     */
    _openTheWay() {
        for (const gate of Object.values(this.scene.fogGates ?? {})) {
            if (gate.opensAfter === this.id && !gate.removed) gate.dissolve(2.5);
        }
        for (const echo of this.scene.memoryEchoes ?? []) {
            if (echo.appearsAfter === this.id) echo.appear();
        }
    }

    /** AIGEN
     * prompt: a save made right after the win must already contain the boss's reward
     */
    get unpaidDrops() {
        return this._pendingDrops ?? [];
    }

    _grantDrops() {
        const drops = this._pendingDrops;
        this._pendingDrops = null;
        if (drops?.length && this._player?.inventory) LootOrb.grant(this._player, drops);
    }

    /** Back to the post at full health, waiting for the next attempt. */
    reset() {
        if (!this.active) return;
        this.state = "dormant";
        this._outsideTime = 0;
        this._prepared = false; // AIGEN
        Shockwave.clearAll(this.scene);
        this._intermission = null;
        // later forms go back into hiding, then the first one returns to its post
        for (const form of this.forms.slice(1)) {
            if (form.present) form.resetToSpawn();
            form.setPresent(false);
            this.coordinator?.unregister(form);
        }
        this.formIndex = 0;
        const first = this.currentForm;
        first.setPresent(true);
        this.coordinator?.register(first);
        first.resetToSpawn();
        first.dormant = true;
        this._fogGate()?.setLocked(false);
        this._fire("boss:reset");
    }

    /** Leaving the scene: unpaid drops are granted now. Call it before the player's inventory is copied for fast travel. */
    destroy() {
        this._grantDrops();
        const list = this.scene.bossEncounters;
        const i = list?.indexOf(this) ?? -1;
        if (i !== -1) list.splice(i, 1);
    }
}
