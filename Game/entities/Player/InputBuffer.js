/** AIGEN
 * prompt: input buffering, so an action pressed a little early runs as soon as the player can do it
 * Holds one queued action at a time; a newer press replaces it. It expires after `lifetime` seconds.
 * Actions: "light", "heavy", "left" (left punch), "skill" (parry or bash), "roll", "heal", "cycleRight", "cycleLeft" (switch a hand to its other slot).
 * PlayerControls pushes presses, tries the queued one every tick, and consumes it once it ran
 * (or could have run but failed for stamina or charges).
 */
export default class InputBuffer {
    constructor(lifetime = 0.4) {
        this.lifetime = lifetime;
        this.action = null;
        this.age = 0;
    }

    push(action) {
        this.action = action;
        this.age = 0;
    }

    peek() {
        return this.action;
    }

    consume() {
        const action = this.action;
        this.action = null;
        this.age = 0;
        return action;
    }

    clear() {
        this.action = null;
        this.age = 0;
    }

    update(dt) {
        if (!this.action) return;
        this.age += dt;
        if (this.age > this.lifetime) this.clear();
    }
}
