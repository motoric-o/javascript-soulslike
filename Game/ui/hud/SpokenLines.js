/** AIGEN
 * prompt 1: a beaten boss speaks his last words as subtitles while the player can still move, and other code hears when he is done
 * prompt 2: they look like the subtitles of the cutscenes, and start when the victory text is gone
 * prompt 3: play the recorded voice of each line with its subtitle
 * prompt 4: the camp's NPCs speak through it too (NpcDialogue.js), and a press goes on to the next line
 * - The words are `lastWords` on the boss's fight, in data/bosses: a text, or { text, voice, seconds } with a SOUND_BANK name and the recording's length
 * - Fires boss:lastWordsEnded with { id } after the last line; at once if the boss has none, or if the player dies meanwhile
 */
import UIElement from "../../../Engine/GameObjects/UI/UIElement.js";
import { playSfx, stopSfx } from "../../audio/SoundFX.js"; // AIGEN
import { readingTimes } from "../../cutscenes/readingTimes.js";
import { VICTORY_SHOWN } from "../../entities/BossEncounter.js";
import { STATES } from "../../entities/Character.js";
import { game } from "../../scripts/Game.js";
import "../styles/ui.css";

const AFTER_VICTORY = 0.2; // AIMOD: seconds between the victory text and the first line

export default class SpokenLines {
    constructor() {
        this._speech = null; // { lines, time, onEnd }
        this._voiced = null; // AIGEN: the line whose recording was started
        this._voice = null; // AIGEN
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
    say(words, { delay = 0, onEnd = null } = {}) {
        this.clear();
        this._speech = { lines: readingTimes(words.map((word) => (typeof word === "string" ? { text: word } : word))), time: -delay, onEnd };
        this.rootEl.getElement().classList.remove("ds-speech-over"); // AIGEN
    }

    /** AIGEN
     * prompt: go on to the next line at once; after the last one the speech ends
     */
    next() {
        const speech = this._speech;
        if (!speech) return;
        const following = speech.lines.find(({ from }) => from > speech.time);
        if (following) {
            this._hush(); // AIGEN: going on early must not leave the last recording playing
            speech.time = following.from;
        } else this.clear();
    }

    /** Ends the speech now; whoever waits for its end still hears it. */
    clear() {
        const speech = this._speech;
        this._speech = null;
        this._hush(); // AIGEN
        this.rootEl.getElement().classList.add("ds-speech-over"); // AIGEN: no other line follows, so the gradient fades at once
        this._show("");
        speech?.onEnd?.();
    }

    update(dt, player) {
        const speech = this._speech;
        if (!speech) return;
        speech.time += dt;
        const over = speech.time >= speech.lines.at(-1).to; // AIMOD
        if (player.state === STATES.DEAD || over) {
            if (player.state !== STATES.DEAD) this._voice = null; // AIGEN: said to the end, so its echo may ring out
            this.clear();
            return;
        }
        const line = speech.lines.find(({ from, to }) => speech.time >= from && speech.time < to); // AIMOD
        if (line?.voice && line !== this._voiced) {
            this._voiced = line;
            this._voice = playSfx(line.voice);
        }
        this._show(line?.text ?? "");
    }

    /** AIGEN
     * prompt: a voice line stops with its speech, when the player dies or leaves
     */
    _hush() {
        stopSfx(this._voice);
        this._voice = null;
        this._voiced = null;
    }

    _show(text) {
        const el = this.rootEl.getElement();
        if (el.textContent !== text) el.textContent = text;
    }

    destroy() {
        this._offDefeated();
        this._speech = null;
        this._hush(); // AIGEN
        game.UIManager?.removeElement(this.rootEl);
    }
}
