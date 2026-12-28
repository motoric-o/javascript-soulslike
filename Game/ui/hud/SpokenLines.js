/** AIGEN
 * prompt 1: a beaten boss speaks his last words as subtitles while the player can still move, and other code hears when he is done
 * prompt 2: they look like the subtitles of the cutscenes, and start when the victory text is gone
 * - The words are `lastWords` on the boss's fight, in data/bosses
 * - Fires boss:lastWordsEnded with { id } after the last line; at once if the boss has none, or if the player dies meanwhile
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { readingTimes } from "../../cutscenes/readingTimes.js";
import { VICTORY_SHOWN } from "../../entities/BossEncounter.js";
import { STATES } from "../../entities/Character.js";
import { game } from "../../scripts/Game.js";
import "../styles/ui.css";

const AFTER_VICTORY = 0.2; // AIMOD: seconds between the victory text and the first line

export default class SpokenLines {
    constructor() {
        this._speech = null; // { lines, time, onEnd }
        this.rootEl = new UIElement("spoken-lines", { tag: "div", interactive: false, visible: true });
        this.rootEl.addClass("ds-root").addClass("ds-spoken-lines");
        game.UIManager?.addElement(this.rootEl);

        this._offDefeated = game.Event.on("boss:defeated", ({ id, encounter }) => {
            const ended = () => game.Event.fire("boss:lastWordsEnded", { id });
            const words = encounter.def.lastWords;
            if (words?.length) this.say(words, { delay: (encounter.def.victoryAt ?? 0) + VICTORY_SHOWN + AFTER_VICTORY, onEnd: ended }); // AIMOD
            else ended();
        });
    }

    /** A new speech replaces the old one. */
    say(texts, { delay = 0, onEnd = null } = {}) {
        this.clear();
        this._speech = { lines: readingTimes(texts.map((text) => ({ text }))), time: -delay, onEnd };
    }

    /** Ends the speech now; whoever waits for its end still hears it. */
    clear() {
        const speech = this._speech;
        this._speech = null;
        this._show("");
        speech?.onEnd?.();
    }

    update(dt, player) {
        const speech = this._speech;
        if (!speech) return;
        speech.time += dt;
        if (player.state === STATES.DEAD || speech.time >= speech.lines.at(-1).to) {
            this.clear();
            return;
        }
        this._show(speech.lines.find(({ from, to }) => speech.time >= from && speech.time < to)?.text ?? "");
    }

    _show(text) {
        const el = this.rootEl.getElement();
        if (el.textContent !== text) el.textContent = text;
    }

    destroy() {
        this._offDefeated();
        this._speech = null;
        game.UIManager?.removeElement(this.rootEl);
    }
}
