/** AIGEN
 * prompt: Reminiscence Echoes: a key item the player either consumes for 2,000 memories or releases for a permanent max HP cost
 * - releaseCost is a share of the base max HP (0.05 for a scattered echo, 0.10 for Geron's).
 * - directDrop items skip the loot orb and go straight into the killer's inventory (see Enemy.die()).
 * - getUseActions() gives the inventory its two choices, each with a confirm message.
 * prompt 2: the release confirm only asks "Release the echo?"; players aren't told it costs max HP
 * prompt 3: both close the menu, so the animation can be seen; he stands still to release and only slows down to consume
 */
import Item from "./Item.js";

export default class ReminiscenceEcho extends Item {
    constructor(data = {}) {
        super({ category: "key", ...data });
        this.releaseCost = data.releaseCost ?? 0.05;
        this.consumeMemories = data.consumeMemories ?? 2000;
        this.directDrop = Boolean(data.directDrop);
        this.stackable = true;
        this.maxStack = 1;
    }

    isEquipable() {
        return false;
    }

    canUse(owner) {
        return Boolean(owner?.consumeEcho && owner?.releaseEcho);
    }

    getUseActions(owner) {
        return [
            {
                label: "Consume",
                confirm: `Consume the echo? You gain ${this.consumeMemories.toLocaleString("en-US")} memories.`,
                closesMenu: true,
                run: () => owner.consumeEcho(this),
            },
            {
                label: "Release",
                confirm: "Release the echo?",
                closesMenu: true,
                run: () => owner.releaseEcho(this),
            },
        ];
    }

    getStatSummary() {
        return [{ label: "Consume", value: `+${this.consumeMemories.toLocaleString("en-US")} Memories` }];
    }
}
