/** AIGEN
 * prompt: run one boss fight from start to defeat: the boss waits at its post, plays its intro, fights to the end, resets when the player dies or leaves, and stays beaten for good
 * prompt 2: a boss can fall and come back as another form with its own HP bar, where the last one fell; only the last form ends the fight
 * prompt 3: a form can also change while alive, at a share of its health (changeAt): it stops, can't be hurt, and the next form takes its place at full health
 * - spawn() places a boss, find() gets a fight from a fog gate, sensor or dialogue script, start() begins it
 * - States: dormant | intro | fighting | intermission (between two forms) | defeated
 * - Fires boss:started, boss:phase, boss:intermission, boss:formChanged, boss:reset and boss:defeated with { id, encounter };
 *   boss:phase adds phase and boss:formChanged adds form (both count from 1), boss:intermission adds duration in seconds
 * - Every form is spawned at the start, because loading a model mid-fight can stutter; later forms stay hidden until their turn
 * - The boss's drops are granted here, never as an orb: a boss doesn't respawn, so an orb left behind would be lost
 */
import Enemy from "./Enemy.js";
import LootOrb from "./LootOrb.js";
import Shockwave from "../combat/Shockwave.js";
import { slideCharacter } from "./groundChecks.js";
import { STATES } from "./Character.js";
import { game } from "../scripts/Game.js";
import { playSfx } from "../audio/SoundFX.js";
import { isBossDefeated, markBossDefeated } from "../scripts/core/BossProgress.js";

const TRIGGER_HEIGHT = 4; // the map is stacked, so distance alone could start a fight on another floor
const ARENA_HEIGHT = 8;
const LEAVE_TIME = 3; // seconds outside the arena before the fight resets
const INTERMISSION = 3; // seconds between two forms, unless def.intermission.duration says otherwise
const FORM_CLEARANCE = 1.8; // metres a new form keeps from a player standing where the last one fell
const REWARD_DELAY = 3; // the item popup pauses input and would cover the victory banner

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
        this._intermission = null; // { time, spot, wasLocked } between two forms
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
     * prompt: tell listeners (music, VFX, dialogue) that the boss entered a new health phase; called by EnemyAI
     */
    notePhase(index) {
        this._fire("boss:phase", { phase: index + 1 });
    }

    update(dt, player) {
        this._player = player;
        const playerAlive = Boolean(player?.model) && player.state !== STATES.DEAD;

        if (this.state === "defeated") {
            if (!this._pendingDrops || !playerAlive) return; // never open the item popup over "YOU DIED"
            this._rewardTimer -= dt;
            if (this._rewardTimer <= 0) this._grantDrops();
            return;
        }

        if (this.state === "dormant") {
            const busy = this.scene.bossEncounters.some((other) => other !== this && other.active); // one boss fight at a time
            if (!busy && this.def.autoStart !== false && playerAlive && this._isWithin(player, this.def.triggerRadius ?? 12, TRIGGER_HEIGHT)) this.start();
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
        if (this._isWithin(player, this.def.arenaRadius ?? 28, ARENA_HEIGHT)) {
            this._outsideTime = 0;
            return;
        }
        this._outsideTime += dt;
        if (this._outsideTime >= LEAVE_TIME) this.reset();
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
        const duration = this.def.intermission?.duration ?? INTERMISSION;
        this.state = "intermission";
        // AIGEN: a living form lets go of the player and plays its change, untouchable until the next form hides it
        if (!form.isDead) {
            form.ai.dropGrab();
            form.ai.playScripted({ clip: this.def.intermission?.clip, duration: duration + 5 });
        }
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
        this._fire("boss:intermission", { duration });
    }

    _nextForm(player) {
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

        this.coordinator?.register(form);
        const intro = form.config.intro;
        if (intro) this._playIntro(form, intro);
        else {
            this.state = "fighting";
            form.ai._engage(true);
        }

        const camera = player.controls?.cameraController;
        // AIMOD: after a change alive the camera is still locked onto the old form
        if (camera && (camera.lockTarget === last.model || (wasLocked && !camera.lockTarget))) camera.setLockTarget(model);
        if (/remnant/i.test(form.config?.id ?? "")) playSfx("bossRoar", { at: form });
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
        markBossDefeated(this.id);
        for (const each of this.forms) each.defeated = true;
        Shockwave.clearAll(this.scene);

        // same chance rule as Enemy.die()
        this._pendingDrops = (form.config.drops ?? [])
            .filter((drop) => Math.random() <= (drop.chance ?? 1.0))
            .map((drop) => ({ itemId: drop.itemId, qty: drop.qty ?? 1 }));
        this._rewardTimer = REWARD_DELAY;

        // both can fall at once: "YOU DIED" keeps the screen, but the win still counts
        if (playerAlive) this.screenBanner?.showBanner(this.def.victoryText ?? "RUMINATION VANQUISHED", "bonfire", REWARD_DELAY - 0.2);
        this._fogGate()?.dissolve();
        this._fire("boss:defeated");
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
