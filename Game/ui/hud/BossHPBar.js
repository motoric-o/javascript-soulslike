/** AIGEN
 * prompt: a wide boss HP bar with the boss's name at the bottom of the screen during the fight: delayed damage trail, thin posture bar and the recent damage number
 * prompt 3: a form that changes alive leaves the bar where it was, and it fills up from there for the next form
 * prompt 2: when the boss comes back as another form, show its name and refill the bar
 * - Follows the first active encounter in scene.bossEncounters
 * - Hidden while the player is dead, because the boss walks home and heals behind "YOU DIED"
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { STATES } from "../../entities/Character.js";
import { game } from "../../scripts/Game.js";
import "../styles/ui.css";

const REFILL_SPEED = 90; // percent per second when a new form appears
const LIVING_REFILL_TIME = 1.5; // AIGEN: seconds to fill the rest of the bar when a form changed alive
const TRAIL_SPEED = 34; // percent per second, as in EnemyHPBar

export default class BossHPBar {
    constructor(player) {
        this.player = player;
        this.form = null; // the Enemy being shown, kept while the bar fades out
        this.trailPct = 100;
        this.refillPct = 100; // below 100 while the bar fills up for a new form
        this.refillSpeed = REFILL_SPEED; // AIGEN
        this.visible = false;

        this.rootEl = new UIElement("boss-hp-bar", { tag: "div", interactive: false, visible: true });
        this.rootEl.addClass("ds-root").addClass("ds-boss-hp");
        this.rootEl.setHTML(`
            <div class="ds-boss-hp-header">
                <span class="ds-boss-name" data-ref="name"></span>
                <span class="ds-enemy-dmg-text" data-ref="dmg"></span>
            </div>
            <div class="ds-enemy-hp-track ds-boss-hp-track">
                <div class="ds-enemy-hp-trail" data-ref="trail"></div>
                <div class="ds-enemy-hp-fill" data-ref="fill"></div>
            </div>
            <div class="ds-enemy-posture-track">
                <div class="ds-enemy-posture-fill" data-ref="posture"></div>
            </div>
        `);
        const el = this.rootEl.getElement();
        this.refs = {};
        for (const node of el.querySelectorAll("[data-ref]")) this.refs[node.dataset.ref] = node;
        game.UIManager?.addElement(this.rootEl);
    }

    update(dt) {
        const encounter = game.Scene?.currentScene?.bossEncounters?.find((e) => e.active) ?? null;
        const show = Boolean(encounter?.currentForm) && this.player?.state !== STATES.DEAD;

        if (show !== this.visible) {
            this.visible = show;
            this.rootEl.getElement().classList.toggle("ds-visible", show);
        }
        if (show && encounter.currentForm !== this.form) {
            const refill = encounter.formIndex > 0;
            const from = refill && this.form && !this.form.isDead ? percent(this.form.health, this.form.stats.maxHealth) : 0; // AIGEN
            this.form = encounter.currentForm;
            this.trailPct = refill ? from : 100; // AIMOD
            this.refillPct = refill ? from : 100; // AIMOD
            this.refillSpeed = from > 0 ? (100 - from) / LIVING_REFILL_TIME : REFILL_SPEED; // AIGEN
            this.refs.name.textContent = this.form.config.name ?? encounter.def.name;
        }
        // while fading out only a beaten boss keeps updating; a reset one would flash back to full
        if (show || this.form?.isDead) this._draw(dt);
    }

    _draw(dt) {
        const form = this.form;
        this.refillPct = Math.min(100, this.refillPct + this.refillSpeed * dt);
        const hpPct = Math.min(this.refillPct, percent(form.health, form.stats.maxHealth));
        this.trailPct = Math.max(hpPct, this.trailPct - TRAIL_SPEED * dt);
        this.refs.fill.style.width = `${hpPct.toFixed(1)}%`;
        this.refs.trail.style.width = `${this.trailPct.toFixed(1)}%`;
        this.refs.posture.style.width = `${percent(form.posture, form.stats.maxPosture).toFixed(1)}%`;
        this.refs.posture.classList.toggle("ds-stunned", form.state === STATES.STUNNED);
        this.refs.dmg.textContent = form.recentDamage > 0 ? `-${form.recentDamage}` : "";
    }

    destroy() {
        game.UIManager?.removeElement(this.rootEl);
        this.form = null;
    }
}

function percent(value, max) {
    return Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
}
