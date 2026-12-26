/** AIGEN
 * prompt: the First Remnant leaves an echo in the pool after his last words; reaching for it opens the choice that decides the ending
 * - Stays until the choice is made: after dying, fast travel or stepping away it is still there
 * - Not an item: it can't be lost, costs nothing and isn't one of the five Reminiscence Echoes
 */
import * as THREE from "three";
import { isBossDefeated } from "../scripts/core/BossProgress.js";
import { game, INPUT_CONTEXTS } from "../scripts/Game.js";
import { actionPrompt } from "../ui/inputLabels.js";
import EchoOrb from "../vfx/EchoOrb.js";
import { STATES } from "./Character.js";

const BOSS = "final_boss";
const FAR_AWAY = 1e6;
const HOVER = 1.1; // metres above the floor
const GROW_TIME = 1.5; // seconds
const REACH_HEIGHT = 2.5; // the map is stacked

export default class FinalEcho {
    /** @param {{ position: THREE.Vector3, onReach: (echo: FinalEcho) => void }} options position is on the floor */
    constructor(scene, { position, onReach }) {
        this.base = position.clone();
        this.onReach = onReach;
        this.interactRadius = 2;
        this.position = new THREE.Vector3(FAR_AWAY, 0, FAR_AWAY); // for findNearestInteractable()
        this.shown = isBossDefeated(BOSS);
        this._size = this.shown ? 1 : 0;
        this._time = 0;
        this._spot = new THREE.Vector3();
        this._showingPrompt = false;
        this.orb = new EchoOrb(scene, { radius: 0.13, halo: 0.55 });
        this.orb.group.visible = false;
        this._offWords = game.Event.on("boss:lastWordsEnded", ({ id }) => {
            if (id === BOSS) this.setShown(true);
        });
    }

    setShown(on) {
        this.shown = on;
        this._size = 0;
        this.orb.group.visible = false; // update() shows it again; none runs during a cutscene
    }

    refreshNearest(playerPos) {
        const near = this.shown && Math.abs(playerPos.y - this.base.y) <= REACH_HEIGHT;
        if (near) this.position.copy(this.base);
        else this.position.set(FAR_AWAY, 0, FAR_AWAY);
    }

    update(dt, player, screenBanner, isTarget) {
        if (this.shown) {
            this._time += dt;
            this._size = Math.min(1, this._size + dt / GROW_TIME);
            this._spot.copy(this.base);
            this._spot.y += HOVER + Math.sin(this._time * 1.3) * 0.07;
            this.orb.update(dt, this._spot, { size: this._size }); // without light it borrows no lamp
        }

        const canInteract = this.shown
            && isTarget
            && player.state !== STATES.DEAD
            && player.canAct()
            && !screenBanner?.isLootPopupOpen
            && game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY);
        if (!canInteract) {
            this._hidePrompt(screenBanner);
            return;
        }
        this._showingPrompt = true;
        screenBanner?.showInteractionPrompt(`${actionPrompt("interact")} Reach for the echo`);
        if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY)) {
            this._hidePrompt(screenBanner);
            this.onReach(this);
        }
    }

    _hidePrompt(screenBanner) {
        if (!this._showingPrompt) return;
        this._showingPrompt = false;
        screenBanner?.hideInteractionPrompt();
    }

    destroy() {
        this._offWords();
        this.orb.destroy();
    }
}
