/** AIGEN
 * prompt: run one boss fight from start to defeat: the boss waits at its post, plays its intro, fights to the end, resets when the player dies or leaves, and stays beaten for good
 * - spawn() places a boss, find() gets a fight from a fog gate, sensor or dialogue script, start() begins it
 * - States: dormant | intro | fighting | defeated
 * - Fires boss:started, boss:phase, boss:reset and boss:defeated with { id, encounter }; boss:phase adds phase (2 for the second phase)
 * - The boss's drops are granted here, never as an orb: a boss doesn't respawn, so an orb left behind would be lost
 */
import Enemy from "./Enemy.js";
import LootOrb from "./LootOrb.js";
import Shockwave from "../combat/Shockwave.js";
import { STATES } from "./Character.js";
import { game } from "../scripts/Game.js";
import { isBossDefeated, markBossDefeated } from "../scripts/core/BossProgress.js";

const TRIGGER_HEIGHT = 4; // the map is stacked, so distance alone could start a fight on another floor
const ARENA_HEIGHT = 8;
const LEAVE_TIME = 3; // seconds outside the arena before the fight resets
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

        const form = await Enemy.spawn(scene, encounter.post, def.forms[0], { yaw: encounter.yaw });
        form.dormant = true;
        form.encounter = encounter;
        encounter.forms.push(form);
        encounter.coordinator?.register(form);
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
            this.state = "intro";
            form.ai.playScripted({
                clip: intro.clip,
                duration: intro.duration,
                onEnd: () => {
                    if (this.state === "intro") this.state = "fighting";
                },
            });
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
            if (this.def.autoStart !== false && playerAlive && this._isWithin(player, this.def.triggerRadius ?? 12, TRIGGER_HEIGHT)) this.start();
            return;
        }

        if (this.currentForm.isDead) {
            this._finish(playerAlive);
            return;
        }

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

    _finish(playerAlive) {
        const form = this.currentForm;
        this.state = "defeated";
        markBossDefeated(this.id);
        form.defeated = true;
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
        this.currentForm.resetToSpawn();
        this.currentForm.dormant = true;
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
