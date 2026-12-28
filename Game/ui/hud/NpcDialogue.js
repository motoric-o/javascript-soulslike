/** AIGEN
 * prompt 1: the level-up and upgrade NPCs speak before their menu opens
 * prompt 2: only the text, through the subtitles of SpokenLines.js, without a name or key hints; it can't be cancelled, and the menu follows a moment after the last line
 * prompt 3: the player keeps all his controls meanwhile
 * - A line stays as long as it takes to read; Confirm goes on sooner
 * - Interact belongs to the dialogue until it is over (interactTaken in MainLoop.js)
 * - The menu waits until he can act, and doesn't open if he walked away
 * prompt 4: pressing interact during the farewell must not start the conversation again
 */
import { game, INPUT_CONTEXTS } from "../../scripts/Game.js";

const MENU_DELAY = 0.4; // seconds between the last line and the menu, or the NPC's prompt after a farewell

export default class NpcDialogue {
    /** @param {import("./SpokenLines.js").default} spokenLines */
    constructor(spokenLines) {
        this.spokenLines = spokenLines;
        this.isOpen = false;
        this._talk = null;
        this._wait = null; // seconds until the menu, once the last line is over
    }

    /** @param {{ lines: string[], isNear: () => boolean, onHeard: () => void, onEnd: () => void }} talk onHeard runs after the last line, onEnd opens the menu; neither if he dies */
    open(talk) {
        if (this.isOpen) return;
        this.isOpen = true;
        this._talk = talk;
        this._wait = null;
        // only for this talk: a farewell that he walked away from ends when the next talk replaces it
        this.spokenLines.say(talk.lines, { onEnd: () => { if (this._talk === talk) this._wait = MENU_DELAY; } });
    }

    /** @param {{ waits?: boolean }} options waits: a menu or popup is open, which gets the presses first */
    update(dt, player, { waits = false } = {}) {
        if (!this.isOpen || waits || !game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY)) return;
        if (this._talk.isFarewell && !this._talk.isNear()) { // it goes on, but interact is free for what he walked to
            this.isOpen = false;
            this._talk = null;
            return;
        }
        if (this._wait === null) {
            if (game.Input.isActionPressed("uiConfirm", INPUT_CONTEXTS.GAMEPLAY)) this.spokenLines.next();
            return;
        }
        this._wait -= dt;
        if (this._talk.isFarewell) {
            if (this._wait <= 0) this.close();
            return;
        }
        const { isNear, onHeard, onEnd } = this._talk;
        if (!isNear()) {
            this.close();
            onHeard();
            return;
        }
        if (this._wait > 0 || !player.canAct()) return;
        this.close();
        onHeard();
        onEnd();
    }

    /** AIGEN
     * prompt 1: the NPC says goodbye when the player leaves the menu
     * prompt 2: interact belongs to it like to the rest of the dialogue, so it is skipped instead of opening the menu again
     * @param {() => boolean} isNear false once he is out of the NPC's reach
     */
    farewell(line, isNear) {
        if (line) this.open({ lines: [line], isNear, isFarewell: true });
    }

    /** The player died or the scene ends. */
    close() {
        if (!this.isOpen) return;
        this.isOpen = false;
        this._talk = null;
        this.spokenLines.clear();
    }

    destroy() {
        this.close();
    }
}
