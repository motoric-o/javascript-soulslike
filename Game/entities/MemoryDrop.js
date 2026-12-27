/** AIGEN
 * prompt: dropped memories lie in the world as a larger blue orb that can be recovered once
 */
import { actionPrompt } from "../ui/inputLabels.js"; // AIGEN
import LootOrb from "./LootOrb.js";
import { playSfx } from "../audio/SoundFX.js";

export default class MemoryDrop extends LootOrb {
    constructor(scene, position, amount, onRecovered) {
        super(scene, position, []); // no items: pickUp() is replaced below
        this.amount = amount;
        this.onRecovered = onRecovered;
        this._coreMat.color.set(0x9cc4ff);
        this._haloMat.color.set(0x5b8cff);
        this.group.scale.setScalar(1.5);
    }

    _promptText() {
        const key = actionPrompt("interact"); // AIGEN: follows the key binding
        return `${key} Recover lost Memories`;
    }

    /** AIGEN
     * prompt: the pick-up animation is only for items; lost Memories are recovered at once
     */
    _interact(player) {
        this.pickUp(player);
        return true;
    }

    pickUp(player) {
        player.addMemories(this.amount);
        playSfx("itemAcquired");
        this.remove();
        this.onRecovered?.();
    }
}
