/** AIGEN
 * prompt 2: DS2-style top left: a rhombus crest with the released-echo count, and a dark limiter covering the
 *           max HP lost to released echoes (the bar keeps its length), its edge marked by a slit of light
 * prompt 3: two pips per hand show which of its two slots is in use, and the slot lights up when its item changes
 * prompt 4: a crosshair in the middle while aiming the crossbow: four lines without a dot, dim while the crossbow isn't loaded, and gold for a moment on a headshot. It never moves or changes its shape
 * prompt: create Dark Souls 1-inspired PlayerHUD (Released Souls crest, Health/Stamina bars with delayed trails, and Bottom-Left 3-slot quick preview)
 */
import * as THREE from "three";
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game } from "../../scripts/Game.js";
import "../styles/ui.css";

export default class PlayerHUD {
    constructor(player) {
        this.player = player;

        this.hpPct = 100;
        this.hpTrailPct = 100;
        this.staminaPct = 100;
        this.staminaTrailPct = 100;

        this._lastHpWidth = "";
        this._lastHpTrailWidth = "";
        this._lastStaminaWidth = "";
        this._lastStaminaTrailWidth = "";
        this._lastExhausted = false;
        this._lastSouls = -1;
        this._lastMemories = player?.memories ?? 0;
        this._displayedMemories = this._lastMemories;
        this._memoriesDelta = 0;
        this._memoriesDeltaPeak = 0;
        this._memoriesRollDelay = 0;
        this._pulseTimer = 0;
        this._memPulseTimer = 0;
        this._slotPulse = { rh: 0, lh: 0 }; // AIGEN: seconds left
        this._shownInHand = {}; // AIGEN
        this._lockPos = new THREE.Vector3();
        this._lockVisible = false;

        this.rootEl = new UIElement("player-hud", {
            tag: "div",
            interactive: false,
            visible: true,
        });
        this.rootEl.addClass("ds-root").addClass("ds-hud");

        this.rootEl.setHTML(`
            <div class="ds-hud-top-left">
                <div class="ds-medallion" data-ref="soulsCrest">
                    <span class="ds-souls-count" data-ref="soulsCount">0</span>
                </div>
                <div class="ds-bars">
                    <div class="ds-bar-track ds-hp-track" data-ref="hpTrack">
                        <div class="ds-bar-area">
                            <div class="ds-bar-inner">
                                <div class="ds-bar-trail" data-ref="hpTrail" style="width: 100%"></div>
                                <div class="ds-bar-fill ds-hp-fill" data-ref="hpFill" style="width: 100%"></div>
                            </div>
                            <div class="ds-hp-limiter" data-ref="hpLimiter" style="width: 0%"></div>
                        </div>
                    </div>
                    <div class="ds-bar-track ds-stamina-track" data-ref="staminaTrack">
                        <div class="ds-bar-area">
                            <div class="ds-bar-inner">
                                <div class="ds-bar-trail" data-ref="staminaTrail" style="width: 100%"></div>
                                <div class="ds-bar-fill ds-stamina-fill" data-ref="staminaFill" style="width: 100%"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="ds-hud-bottom-left">
                <div class="ds-diamond-grid">
                    <div class="ds-diamond-spacer"></div>
                    <div class="ds-diamond-slot" data-ref="rhSlot">
                        <div class="ds-diamond-inner">
                            <span class="ds-slot-code" data-ref="rhCode"></span>
                            <span class="ds-slot-sub" data-ref="rhName">Empty</span>
                            <span class="ds-slot-count" data-ref="rhCount" hidden></span>
                            <span class="ds-slot-pips" data-ref="rhPips" hidden><i></i><i></i></span>
                        </div>
                    </div>
                    <div class="ds-diamond-slot" data-ref="lhSlot">
                        <div class="ds-diamond-inner">
                            <span class="ds-slot-code" data-ref="lhCode"></span>
                            <span class="ds-slot-sub" data-ref="lhName">Empty</span>
                            <span class="ds-slot-count" data-ref="lhCount" hidden></span>
                            <span class="ds-slot-pips" data-ref="lhPips" hidden><i></i><i></i></span>
                        </div>
                    </div>
                    <div class="ds-diamond-slot">
                        <div class="ds-diamond-inner">
                            <span class="ds-slot-code" data-ref="flaskCode"></span>
                            <span class="ds-slot-sub" data-ref="flaskName">Flask</span>
                            <span class="ds-slot-count" data-ref="flaskCount">0</span>
                        </div>
                    </div>
                </div>
            </div>
            <div class="ds-hud-bottom-right">
                <div class="ds-memories-delta" data-ref="memoriesDelta"></div>
                <div class="ds-memories-box" data-ref="memoriesBox">
                    <span class="ds-memories-count" data-ref="memoriesCount">0</span>
                </div>
            </div>
            <div class="ds-lock-reticle" data-ref="lockReticle" style="display: none;">
                <div class="ds-lock-dot"></div>
            </div>
            <div class="ds-crosshair" data-ref="crosshair" hidden><i></i><i></i><i></i><i></i></div>
        `);

        const el = this.rootEl.getElement();
        this.refs = {
            soulsCrest: el.querySelector('[data-ref="soulsCrest"]'),
            soulsCount: el.querySelector('[data-ref="soulsCount"]'),
            hpTrack: el.querySelector('[data-ref="hpTrack"]'),
            hpTrail: el.querySelector('[data-ref="hpTrail"]'),
            hpFill: el.querySelector('[data-ref="hpFill"]'),
            hpLimiter: el.querySelector('[data-ref="hpLimiter"]'), // AIGEN
            staminaTrack: el.querySelector('[data-ref="staminaTrack"]'),
            staminaTrail: el.querySelector('[data-ref="staminaTrail"]'),
            staminaFill: el.querySelector('[data-ref="staminaFill"]'),
            lhCode: el.querySelector('[data-ref="lhCode"]'),
            lhName: el.querySelector('[data-ref="lhName"]'),
            lhSlot: el.querySelector('[data-ref="lhSlot"]'), // AIGEN
            lhPips: el.querySelector('[data-ref="lhPips"]'), // AIGEN
            lhCount: el.querySelector('[data-ref="lhCount"]'), // AIGEN: for a weapon with ammunition
            rhCode: el.querySelector('[data-ref="rhCode"]'),
            rhName: el.querySelector('[data-ref="rhName"]'),
            rhSlot: el.querySelector('[data-ref="rhSlot"]'), // AIGEN
            rhPips: el.querySelector('[data-ref="rhPips"]'), // AIGEN
            rhCount: el.querySelector('[data-ref="rhCount"]'), // AIGEN: for a weapon with ammunition
            crosshair: el.querySelector('[data-ref="crosshair"]'), // AIGEN
            lockReticle: el.querySelector('[data-ref="lockReticle"]'),
            flaskCode: el.querySelector('[data-ref="flaskCode"]'),
            flaskName: el.querySelector('[data-ref="flaskName"]'),
            flaskCount: el.querySelector('[data-ref="flaskCount"]'),
            memoriesBox: el.querySelector('[data-ref="memoriesBox"]'),
            memoriesCount: el.querySelector('[data-ref="memoriesCount"]'),
            memoriesDelta: el.querySelector('[data-ref="memoriesDelta"]'),
        };

        game.UIManager?.addElement(this.rootEl);

        this._onGearOrInvChanged = () => this.refreshQuickSlots();
        this._onSoulsChanged = () => {
            this._pulseTimer = 0.7;
            this.refs.soulsCrest.classList.add("ds-souls-pulse");
        };
        this._onMemoriesChanged = () => {
            this._memPulseTimer = 0.6;
            this.refs.memoriesBox?.classList.add("ds-souls-pulse");
        };

        // AIGEN
        this._crosshairFlash = 0;
        this._onBoltHit = ({ headshot }) => {
            if (!headshot) return;
            this._crosshairFlash = 0.45;
            this.refs.crosshair.classList.add("ds-crosshair-head");
        };
        game.Event?.on("player:boltHit", this._onBoltHit);

        game.Event?.on("inventory:equipmentChanged", this._onGearOrInvChanged);
        game.Event?.on("inventory:changed", this._onGearOrInvChanged);
        game.Event?.on("player:echoesChanged", this._onSoulsChanged); // AIMOD: released echoes replace souls
        game.Event?.on("player:memoriesChanged", this._onMemoriesChanged);

        this.refreshQuickSlots();
        this.update(0);
    }

    refreshQuickSlots() {
        if (!this.player?.inventory) return;
        const inv = this.player.inventory;
        const lh = inv.getEquipped("leftHand");
        const rh = inv.getEquipped("rightHand");
        const flask = inv.getEquipped("consumable");
        const flaskQty = flask ? inv.getQuantity(flask.id) : 0;

        const is2H = Boolean(this.player.isTwoHanding);
        // AIMOD: prompt: no "---" in the slots; an empty code is hidden (ui.css)
        const code = (item) => (item && item.shortLabel !== "---" ? item.shortLabel : "");
        this.refs.lhCode.textContent = code(lh);
        this.refs.lhName.textContent = is2H && lh ? `${lh.getDisplayName()} (Stowed)` : (lh?.getDisplayName?.() ?? "Empty");

        this.refs.rhCode.textContent = code(rh);
        this.refs.rhName.textContent = is2H && rh ? `${rh.getDisplayName()} [2H]` : (rh?.getDisplayName?.() ?? "Empty");

        /** AIGEN
         * prompt: show which slot of each hand is in use, only while the other one holds something, and light up a changed slot
         */
        for (const [key, hand] of [["rh", "rightHand"], ["lh", "leftHand"]]) {
            const { slots, active } = inv.getHandSlots(hand);
            this.refs[`${key}Pips`].hidden = !slots[1 - active];
            [...this.refs[`${key}Pips`].children].forEach((pip, i) => pip.classList.toggle("ds-pip-on", i === active));
            const id = slots[active]?.id ?? null;
            if (this._shownInHand[hand] !== undefined && this._shownInHand[hand] !== id) {
                this._slotPulse[key] = 0.35;
                this.refs[`${key}Slot`].classList.add("ds-slot-pulse");
            }
            this._shownInHand[hand] = id;
            // AIGEN: prompt: a crossbow shows its bolts, dimmed until it is charged
            const { ranged, loaded } = slots[active] ?? {};
            const count = this.refs[`${key}Count`];
            count.hidden = !ranged;
            count.textContent = ranged ? String(inv.getQuantity(ranged.ammoId)) : "";
            count.classList.toggle("ds-unloaded", Boolean(ranged) && !loaded);
        }

        this.refs.flaskCode.textContent = code(flask);
        this.refs.flaskName.textContent = flask?.getDisplayName?.() ?? "Empty";
        this.refs.flaskCount.textContent = String(flaskQty);
    }

    update(dt) {
        if (!this.player) return;

        const maxHp = Math.max(1, this.player.stats?.maxHealth ?? 100);
        const maxStam = Math.max(1, this.player.stats?.maxStamina ?? 100);
        // AIGEN: the bar is sized and filled against the levelled max HP; released echoes are covered by the limiter
        const baseHp = Math.max(maxHp, this.player.stats?.baseMaxHealth ?? maxHp);

        // Scale bar widths gently with maxHealth / maxStamina (100 -> 260px, 200 -> 420px)
        // AIMOD: + 30 px for the part tucked behind the crest
        const hpWidthPx = Math.min(510, Math.round(210 + baseHp * 0.9));
        const stamWidthPx = Math.min(470, Math.round(170 + maxStam * 0.9));
        // (the fill starts 12 px in, about 25 px before the crest's right point)
        this.refs.hpTrack.style.width = `${hpWidthPx}px`;
        this.refs.staminaTrack.style.width = `${stamWidthPx}px`;
        const limiter = `${((1 - maxHp / baseHp) * 100).toFixed(2)}%`;
        if (limiter !== this._lastLimiter) {
            this.refs.hpLimiter.style.width = limiter;
            this._lastLimiter = limiter;
        }

        this.hpPct = Math.max(0, Math.min(100, (this.player.health / baseHp) * 100)); // AIMOD: against base
        this.staminaPct = Math.max(0, Math.min(100, (this.player.stamina / maxStam) * 100));

        if (this.hpTrailPct < this.hpPct) {
            this.hpTrailPct = this.hpPct;
        } else {
            this.hpTrailPct += (this.hpPct - this.hpTrailPct) * Math.min(1, dt * 4.5);
        }

        if (this.staminaTrailPct < this.staminaPct) {
            this.staminaTrailPct = this.staminaPct;
        } else {
            this.staminaTrailPct += (this.staminaPct - this.staminaTrailPct) * Math.min(1, dt * 6.5);
        }

        const hpW = `${this.hpPct.toFixed(2)}%`;
        const hpTW = `${this.hpTrailPct.toFixed(2)}%`;
        const stW = `${this.staminaPct.toFixed(2)}%`;
        const stTW = `${this.staminaTrailPct.toFixed(2)}%`;

        if (hpW !== this._lastHpWidth) {
            this.refs.hpFill.style.width = hpW;
            this._lastHpWidth = hpW;
        }
        if (hpTW !== this._lastHpTrailWidth) {
            this.refs.hpTrail.style.width = hpTW;
            this._lastHpTrailWidth = hpTW;
        }
        if (stW !== this._lastStaminaWidth) {
            this.refs.staminaFill.style.width = stW;
            this._lastStaminaWidth = stW;
        }
        if (stTW !== this._lastStaminaTrailWidth) {
            this.refs.staminaTrail.style.width = stTW;
            this._lastStaminaTrailWidth = stTW;
        }

        const exhausted = Boolean(this.player.staminaExhausted);
        if (exhausted !== this._lastExhausted) {
            this.refs.staminaFill.classList.toggle("ds-exhausted", exhausted);
            this._lastExhausted = exhausted;
        }

        const souls = this.player.releasedEchoes?.length ?? 0; // AIMOD: released Reminiscence Echoes
        if (souls !== this._lastSouls) {
            this.refs.soulsCount.textContent = String(souls);
            this._lastSouls = souls;
        }

        if (this._pulseTimer > 0) {
            this._pulseTimer -= dt;
            if (this._pulseTimer <= 0) {
                this.refs.soulsCrest.classList.remove("ds-souls-pulse");
            }
        }

        // AIGEN
        for (const key of ["rh", "lh"]) {
            if (this._slotPulse[key] <= 0) continue;
            this._slotPulse[key] -= dt;
            if (this._slotPulse[key] <= 0) this.refs[`${key}Slot`].classList.remove("ds-slot-pulse");
        }

        const memories = this.player.memories ?? 0;
        if (memories !== this._lastMemories) {
            const diff = memories - this._lastMemories;
            this._memoriesDelta += diff;
            this._memoriesDeltaPeak = Math.max(1, Math.abs(this._memoriesDelta));
            this._memoriesRollDelay = 1.0;
            if (this.refs.memoriesDelta) {
                const rounded = Math.round(this._memoriesDelta);
                const sign = rounded > 0 ? "+" : "";
                this.refs.memoriesDelta.textContent = `${sign}${rounded}`;
                this.refs.memoriesDelta.classList.toggle("ds-delta-loss", rounded < 0);
                this.refs.memoriesDelta.style.opacity = "1";
                this.refs.memoriesDelta.classList.add("ds-visible");
            }
            this._lastMemories = memories;
        }

        // Wait a 1.0s delay after showing +delta, then roll counter while draining & fading +delta toward 0
        if (this._memoriesRollDelay > 0) {
            this._memoriesRollDelay = Math.max(0, this._memoriesRollDelay - dt);
        } else if (Math.abs(this._displayedMemories - memories) > 0.5) {
            const gap = memories - this._displayedMemories;
            const stepSpeed = Math.max(85, Math.abs(gap) * 3.5);
            const step = Math.sign(gap) * Math.min(Math.abs(gap), stepSpeed * dt);
            this._displayedMemories += step;
            this._memoriesDelta = memories - this._displayedMemories;
            if (this.refs.memoriesDelta) {
                const rem = Math.round(this._memoriesDelta);
                const sign = rem > 0 ? "+" : "";
                this.refs.memoriesDelta.textContent = `${sign}${rem}`;
                this.refs.memoriesDelta.classList.toggle("ds-delta-loss", rem < 0);
                const ratio = Math.abs(this._memoriesDelta) / Math.max(1, this._memoriesDeltaPeak);
                const fade = Math.max(0, Math.min(1, ratio / 0.4));
                this.refs.memoriesDelta.style.opacity = fade.toFixed(3);
            }
        } else {
            this._displayedMemories = memories;
            this._memoriesDelta = 0;
            if (this.refs.memoriesDelta?.classList.contains("ds-visible")) {
                this.refs.memoriesDelta.style.opacity = "0";
                this.refs.memoriesDelta.classList.remove("ds-visible");
            }
        }

        const shownMem = String(Math.round(this._displayedMemories));
        if (this.refs.memoriesCount && this.refs.memoriesCount.textContent !== shownMem) {
            this.refs.memoriesCount.textContent = shownMem;
        }
        if (this._memPulseTimer > 0) {
            this._memPulseTimer -= dt;
            if (this._memPulseTimer <= 0) {
                this.refs.memoriesBox?.classList.remove("ds-souls-pulse");
            }
        }

        this._updateLockOnReticle();
        this._updateCrosshair(dt); // AIGEN
    }

    // AIGEN
    _updateCrosshair(dt) {
        const { controls, inventory } = this.player;
        const { crosshair } = this.refs;
        if (this._crosshairFlash > 0) {
            this._crosshairFlash -= dt;
            if (this._crosshairFlash <= 0) crosshair.classList.remove("ds-crosshair-head");
        }
        const item = controls?.aiming ? controls.combat.getActiveCrossbow()?.item : null;
        crosshair.hidden = !item;
        if (!item) return;
        const ready = item.loaded && inventory.getQuantity(item.ranged.ammoId) > 0;
        crosshair.classList.toggle("ds-crosshair-dim", !ready);
    }

    _updateLockOnReticle() {
        const reticle = this.refs.lockReticle;
        if (!reticle) return;

        const camCtrl = this.player?.controls?.cameraController;
        const target = camCtrl?.lockTarget;
        const threeCam = camCtrl?.camera?.root;

        if (!target || target.destroyed || target.isDead || !threeCam?.isCamera) {
            if (this._lockVisible) {
                reticle.style.display = "none";
                this._lockVisible = false;
            }
            return;
        }

        const torsoBone = target.getBone?.("UpperTorso");
        if (torsoBone) {
            torsoBone.getWorldPosition(this._lockPos);
            this._lockPos.y += 0.25;
        } else {
            this._lockPos.copy(target.getPosition());
            this._lockPos.y += target.lockHeightOffset ?? 1.15;
        }

        this._lockPos.project(threeCam);
        if (this._lockPos.z < -1 || this._lockPos.z > 1) {
            if (this._lockVisible) {
                reticle.style.display = "none";
                this._lockVisible = false;
            }
            return;
        }

        const x = (this._lockPos.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-this._lockPos.y * 0.5 + 0.5) * window.innerHeight;
        if (!this._lockVisible) {
            reticle.style.display = "flex";
            this._lockVisible = true;
        }
        reticle.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }

    show() {
        this.rootEl.show();
    }

    hide() {
        this.rootEl.hide();
    }

    destroy() {
        game?.Event?.off("inventory:equipmentChanged", this._onGearOrInvChanged);
        game?.Event?.off("inventory:changed", this._onGearOrInvChanged);
        game?.Event?.off("player:boltHit", this._onBoltHit); // AIGEN
        game?.Event?.off("player:echoesChanged", this._onSoulsChanged); // AIMOD
        game?.Event?.off("player:memoriesChanged", this._onMemoriesChanged); // AIGEN: was never removed
        game?.UIManager?.removeElement(this.rootEl);
    }
}
