/** AIGEN
 * prompt: create the level-up menu the Spirit opens, with a preview of level, cost, HP, stamina and attack
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../../scripts/Game.js";
import { getMaxEquipLoad } from "../../data/equipLoad.js"; // AIGEN
import { ATTRIBUTES, MAX_ATTRIBUTE, formatAbsorption, getLevelCost, getPlayerLevel, getTotalCost } from "../../data/progression.js";
import { actionPrompt } from "../inputLabels.js"; // AIGEN
import { fadeIn } from "./fadeIn.js"; // AIGEN
import MenuNavigator from "./MenuNavigator.js";
import { playSfx } from "../../audio/SoundFX.js";
import { showConfirm } from "./ConfirmPrompt.js";
import "../styles/ui.css";

const MENU_FADE = 0.45; // AIGEN: seconds

export default class LevelUpUI {
    constructor() {
        this.isOpen = false;
        this.player = null;
        this.pending = null; // attributes as they would be after confirming
        this._prevCursorLocked = false;
        this._dismissConfirm = null;

        this.rootEl = new UIElement("level-up-ui", { tag: "div", interactive: true, visible: false });
        this.rootEl.addClass("ds-root").addClass("ds-reinforce-overlay");
        this.rootEl.setHTML(`
            <div class="ds-panel ds-reinforce-panel">
                <div class="ds-rest-menu-title">Strengthen</div>
                <div class="ds-reinforce-grid">
                    <div class="ds-reinforce-list" data-ref="list"></div>
                    <div class="ds-reinforce-detail" data-ref="detail"></div>
                </div>
                <div class="ds-rest-menu-status" data-ref="status"></div>
                <div class="ds-level-actions" data-ref="actions"></div>
                <div class="ds-level-back" data-ref="back"></div>
            </div>
        `);
        const el = this.rootEl.getElement();
        this.refs = {
            panel: el.querySelector(".ds-panel"),
            actions: el.querySelector('[data-ref="actions"]'),
            back: el.querySelector('[data-ref="back"]'),
            list: el.querySelector('[data-ref="list"]'),
            detail: el.querySelector('[data-ref="detail"]'),
            status: el.querySelector('[data-ref="status"]'),
        };
        this.navigator = new MenuNavigator({
            cols: 1,
            wrap: true,
            onBack: () => {
                this.close();
                return null; // AIGEN: close() plays uiClose
            },
        });
        game.UIManager?.addElement(this.rootEl);
    }

    open(player) {
        if (this.isOpen || !player) return;
        this.isOpen = true;
        playSfx("uiOpen"); // AIGEN
        this.player = player;
        this.pending = { ...player.stats.levels };
        this._prevCursorLocked = game.Input.cursorLocked;
        this.rootEl.show();
        fadeIn(this.rootEl.getElement(), MENU_FADE); // AIGEN
        pushInputContext(INPUT_CONTEXTS.MENU);
        const kbm = game.Input.getInputMode() === "kbm";
        if (kbm) game.Input.setCursorLocked(false);
        game.UIManager.setCursorVisible(kbm);
        this.refs.back.textContent = `${actionPrompt("uiBack")} Back`; // AIGEN: follows the key binding
        this.render(0);
    }

    close() {
        if (!this.isOpen) return;
        this.isOpen = false;
        playSfx("uiClose"); // AIGEN
        this.player = null;
        this.pending = null;
        this._dismissConfirm?.();
        this._dismissConfirm = null;
        this.navigator.clearListeners();
        this.rootEl.hide();
        popInputContext();
        const kbm = game.Input.getInputMode() === "kbm";
        if (kbm) game.Input.setCursorLocked(this._prevCursorLocked);
        game.UIManager.setCursorVisible(kbm && !this._prevCursorLocked);
    }

    // AIGEN: returns the sound for the navigator: a tick when the value changed, false when refused
    _change(attribute, amount, index) {
        const next = { ...this.pending, [attribute.key]: this.pending[attribute.key] + amount };
        if (next[attribute.key] < this.player.stats.levels[attribute.key]) return false; // can't go below the current value
        if (next[attribute.key] > MAX_ATTRIBUTE) {
            this.refs.status.textContent = `${attribute.label} is at its maximum.`;
            return false;
        }
        if (getTotalCost(this.player.stats.levels, next) > this.player.memories) {
            this.refs.status.textContent = "Not enough Memories.";
            return false;
        }
        this.pending = next;
        this.render(index);
        return "uiTick";
    }

    _confirm() {
        if (getTotalCost(this.player.stats.levels, this.pending) === 0) {
            this.refs.status.textContent = "Raise an attribute first.";
            return false; // AIGEN: refused sound
        }
        const level = getPlayerLevel(this.pending);
        const cost = getTotalCost(this.player.stats.levels, this.pending);
        this._dismissConfirm = showConfirm(
            this.refs.panel,
            this.navigator,
            `Reach level ${level} for ${cost} Memories?`,
            () => {
                // AIMOD: levelUp() was called twice, so the screen never showed the new level
                if (!this.player.levelUp(this.pending)) return false;
                this.pending = { ...this.player.stats.levels };
                this.render(0, `Reached level ${level}.`);
                return "levelUp"; // AIGEN: played by the navigator
            },
            () => this.render(ATTRIBUTES.length) // back to the Confirm button
        );
    }

    render(focusIndex = 0, status = null) {
        const { levels } = this.player.stats;
        this.refs.list.innerHTML = "";

        const items = ATTRIBUTES.map((attribute, index) => {
            const value = this.pending[attribute.key];
            const row = document.createElement("button");
            row.type = "button";
            row.className = "ds-rest-option ds-level-row";
            row.innerHTML = `
                <span>${attribute.label}</span>
                <span class="ds-level-value">
                    <span class="ds-level-step ui" data-step="-1">&minus;</span>
                    <span class="${value > levels[attribute.key] ? "ds-stat-up" : ""}">${value}</span>
                    <span class="ds-level-step ui" data-step="1">+</span>
                </span>
            `;
            for (const step of row.querySelectorAll("[data-step]")) {
                step.addEventListener("click", (e) => {
                    e.stopPropagation(); // the row's own click would raise the attribute too
                    // AIGEN: these buttons skip the navigator
                    this.navigator.playFeedback(this._change(attribute, Number(step.dataset.step), index), "uiTick");
                });
            }
            this.refs.list.appendChild(row);
            return {
                el: row,
                onFocus: () => { this.refs.status.textContent = attribute.hint; },
                onLeft: () => this._change(attribute, -1, index),
                onRight: () => this._change(attribute, 1, index),
                onConfirm: () => this._change(attribute, 1, index),
            };
        });

        const confirmButton = document.createElement("button");
        confirmButton.type = "button";
        confirmButton.className = "ds-rest-option";
        confirmButton.textContent = "Confirm";
        this.refs.actions.replaceChildren(confirmButton);
        items.push({
            el: confirmButton,
            onFocus: () => { this.refs.status.textContent = ""; },
            onConfirm: () => this._confirm(),
        });

        this._renderDetail();
        this.navigator.setItems(items, focusIndex);
        this.refs.status.textContent = status ?? ATTRIBUTES[focusIndex]?.hint ?? "";
    }

    _renderDetail() {
        const { player, pending } = this;
        const now = player.stats.levels;
        const level = getPlayerLevel(now);
        const nextLevel = getPlayerLevel(pending);
        const cost = getTotalCost(now, pending);
        const before = player.getCalculatedStats(now);
        const after = player.getCalculatedStats(pending);
        const attack = player.inventory.getCombatStats(now).attackPower;
        const nextAttack = player.inventory.getCombatStats(pending).attackPower;

        const row = (label, from, to = from) => `
            <div class="ds-stat-row">
                <span class="ds-stat-label">${label}</span>
                <span class="ds-stat-val">${from}${to !== from ? ` &rarr; <span class="ds-stat-up">${to}</span>` : ""}</span>
            </div>`;
        const tooExpensive = getLevelCost(nextLevel) > player.memories - cost;
        this.refs.detail.innerHTML = `
            ${row("Level", level, nextLevel)}
            ${row("Memories", player.memories)}
            ${row("Cost", cost)}
            <div class="ds-stat-row">
                <span class="ds-stat-label">Next level costs</span>
                <span class="ds-stat-val ${tooExpensive ? "ds-cost-insufficient" : ""}">${getLevelCost(nextLevel)}</span>
            </div>
            ${row("Max HP", before.maxHealth, after.maxHealth)}
            ${row("Max Stamina", before.maxStamina, after.maxStamina)}
            ${row("Equip Load", getMaxEquipLoad(now), getMaxEquipLoad(pending))}
            ${row("Absorption", formatAbsorption(before.damageAbsorption), formatAbsorption(after.damageAbsorption))}
            ${row("R-Hand Attack", attack, nextAttack)}
        `;
    }

    update() {
        if (this.isOpen) this.navigator.update();
    }

    destroy() {
        this.close();
        this.navigator.destroy();
        game?.UIManager?.removeElement(this.rootEl);
    }
}
