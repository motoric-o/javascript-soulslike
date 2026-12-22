/** AIGEN
 * World-space screen-projected Enemy HP & Posture bar:
 * - Tracks Head bone world position (+ vertical offset) via translate3d
 * - Displays crimson HP fill + delayed damage trail + accumulating hit damage readout
 * - Displays thin posture bar underneath (flashes bright white during STATES.STUNNED)
 */
import * as THREE from "three";
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { STATES } from "../../entities/Character.js";
import { game } from "../../scripts/Game.js";
import "../styles/ui.css";

export default class EnemyHPBar {
    constructor(player) {
        this.player = player;
        this.entries = new Map();
        this._projPos = new THREE.Vector3();

        this.rootEl = new UIElement("enemy-hp-layer", {
            tag: "div",
            interactive: false,
            visible: true,
        });
        this.rootEl.addClass("ds-root").addClass("ds-enemy-hp-layer");
        game.UIManager?.addElement(this.rootEl);
    }

    _getOrCreateEntry(targetObj) {
        let entry = this.entries.get(targetObj);
        if (entry) return entry;

        const el = document.createElement("div");
        el.className = "ds-enemy-hp-wrap";
        el.style.display = "none";
        el.innerHTML = `
            <div class="ds-enemy-dmg-text" data-ref="dmg"></div>
            <div class="ds-enemy-hp-track">
                <div class="ds-enemy-hp-trail" data-ref="hpTrail" style="width: 100%"></div>
                <div class="ds-enemy-hp-fill" data-ref="hpFill" style="width: 100%"></div>
            </div>
            <div class="ds-enemy-posture-track" data-ref="postureTrack">
                <div class="ds-enemy-posture-fill" data-ref="postureFill" style="width: 100%"></div>
            </div>
        `;
        this.rootEl.getElement().appendChild(el);

        entry = {
            el,
            dmgEl: el.querySelector('[data-ref="dmg"]'),
            hpTrailEl: el.querySelector('[data-ref="hpTrail"]'),
            hpFillEl: el.querySelector('[data-ref="hpFill"]'),
            postureTrackEl: el.querySelector('[data-ref="postureTrack"]'),
            postureFillEl: el.querySelector('[data-ref="postureFill"]'),
            hpTrailPct: 100,
            visible: false,
        };
        this.entries.set(targetObj, entry);
        return entry;
    }

    update(dt) {
        const scene = game?.Scene?.currentScene;
        const camCtrl = this.player?.controls?.cameraController;
        const threeCam = camCtrl?.camera?.root;
        if (!scene || !threeCam?.isCamera) return;

        const nowSec = performance.now() * 0.001;
        const lockTarget = camCtrl.lockTarget;
        const playerPos = this.player?.model?.getPosition?.();

        const candidates = [];
        if (Array.isArray(scene.enemies)) {
            for (const e of scene.enemies) if (!e.config?.isBoss) candidates.push(e); // AIMOD: bosses use BossHPBar
        }
        if (scene.targetDummy) {
            candidates.push(scene.targetDummy);
        }

        for (const unit of candidates) {
            const entry = this._getOrCreateEntry(unit);
            const model = unit.model ?? unit;
            const isDead = Boolean(unit.isDead);

            const maxHp = unit.stats?.maxHealth ?? unit.maxHp ?? 100;
            const hp = unit.health ?? unit.hp ?? maxHp;
            const hpPct = Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100));

            // Smoothly decay delayed HP trail even when hidden
            if (entry.hpTrailPct > hpPct) {
                entry.hpTrailPct = Math.max(hpPct, entry.hpTrailPct - 34 * dt);
            } else {
                entry.hpTrailPct = hpPct;
            }

            if (isDead || !model?.root) {
                if (entry.visible) {
                    entry.el.style.display = "none";
                    entry.visible = false;
                }
                continue;
            }

            const isLocked = lockTarget === model || lockTarget === unit;
            const recentlyDamaged = (nowSec - (unit.lastDamagedTime ?? -Infinity)) <= 5.0;
            // AIMOD: returning enemies are no longer aggro, so their bar hides
            const isAggro = Boolean(unit.ai && unit.ai.aiState !== "idle" && unit.ai.aiState !== "return_home");
            let inRange = false;
            if (isAggro && playerPos) {
                const pos = model.getPosition();
                const dx = pos.x - playerPos.x;
                const dz = pos.z - playerPos.z;
                inRange = dx * dx + dz * dz <= 14 * 14;
            }

            if (!isLocked && !recentlyDamaged && !inRange) {
                if (entry.visible) {
                    entry.el.style.display = "none";
                    entry.visible = false;
                }
                continue;
            }

            const headBone = model.getBone?.("Head");
            if (headBone) {
                headBone.getWorldPosition(this._projPos);
                this._projPos.y += 0.48;
            } else {
                this._projPos.copy(model.getPosition());
                this._projPos.y += (model.lockHeightOffset ?? 1.4) + 0.7;
            }

            this._projPos.project(threeCam);
            if (this._projPos.z < -1 || this._projPos.z > 1 || Math.abs(this._projPos.x) > 1.05 || Math.abs(this._projPos.y) > 1.05) {
                if (entry.visible) {
                    entry.el.style.display = "none";
                    entry.visible = false;
                }
                continue;
            }

            const sx = (this._projPos.x * 0.5 + 0.5) * window.innerWidth;
            const sy = (-this._projPos.y * 0.5 + 0.5) * window.innerHeight;

            if (!entry.visible) {
                entry.el.style.display = "flex";
                entry.visible = true;
            }
            entry.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;

            entry.hpFillEl.style.width = `${hpPct.toFixed(1)}%`;
            entry.hpTrailEl.style.width = `${entry.hpTrailPct.toFixed(1)}%`;

            const recentDmg = unit.recentDamage ?? 0;
            entry.dmgEl.textContent = recentDmg > 0 ? `-${recentDmg}` : "";

            // Posture bar (only for units with stats.maxPosture)
            const maxPosture = unit.stats?.maxPosture ?? 0;
            if (maxPosture > 0) {
                entry.postureTrackEl.style.display = "block";
                const posturePct = Math.max(0, Math.min(100, ((unit.posture ?? maxPosture) / maxPosture) * 100));
                entry.postureFillEl.style.width = `${posturePct.toFixed(1)}%`;
                entry.postureFillEl.classList.toggle("ds-stunned", unit.state === STATES.STUNNED);
            } else {
                entry.postureTrackEl.style.display = "none";
            }
        }
    }

    destroy() {
        game?.UIManager?.removeElement(this.rootEl);
        this.entries.clear();
    }
}
