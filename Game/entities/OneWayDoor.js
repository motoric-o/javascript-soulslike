/** AIGEN
 * prompt: a shortcut door that Orin can only push open from one side; from the other side it says so and stays shut
 * Handles the interaction for a ShortcutGate of kind "doors". The doors swing toward the gate's local +Z,
 * so the side that can open them is local -Z.
 */
import * as THREE from "three";
import { playSfx } from "../audio/SoundFX.js";
import { game, INPUT_CONTEXTS } from "../scripts/Game.js";
import { isOpened } from "../scripts/core/Mechanisms.js";
import { actionPrompt } from "../ui/inputLabels.js";
import { STATES } from "./Character.js";

const FAR_AWAY = 1e6;
const STAND_DISTANCE = 0.95; // the hand of PushThrough reaches 0.75, and the bar and seal stand out about 0.2 from the middle
const PUSH_TIME = 0.65;
const PUSH_LENGTH = 1.2; // the clip walks forward after this
const LOCKED_TEXT = "Does not open from this side";
const LOCKED_TIME = 2.5;

export default class OneWayDoor {
    constructor(gate, { width }) {
        this.gate = gate;
        this.id = gate.id;
        this.halfWidth = Math.max(0, width / 2 - 0.4);
        this.interactRadius = 1.6;
        this.position = new THREE.Vector3(FAR_AWAY, 0, FAR_AWAY); // the closest point of the door, see refreshNearest()
        const yaw = gate.model.rotation.y;
        this.yaw = yaw;
        this.normal = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        this.along = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        this._lockedTime = 0;
        this._showingPrompt = false;
    }

    refreshNearest(playerPos) {
        const { base } = this.gate;
        if (isOpened(this.id) || Math.abs(playerPos.y - base.y) > 2.5) {
            this.position.set(FAR_AWAY, 0, FAR_AWAY);
            return;
        }
        const t = (playerPos.x - base.x) * this.along.x + (playerPos.z - base.z) * this.along.z;
        this.position.copy(base).addScaledVector(this.along, THREE.MathUtils.clamp(t, -this.halfWidth, this.halfWidth));
    }

    _opensFrom(playerPos) {
        const { base } = this.gate;
        return (playerPos.x - base.x) * this.normal.x + (playerPos.z - base.z) * this.normal.z < 0;
    }

    update(dt, player, screenBanner, isTarget) {
        this._lockedTime = Math.max(0, this._lockedTime - dt);
        const canInteract =
            isTarget &&
            !isOpened(this.id) &&
            player?.model &&
            player.state !== STATES.DEAD &&
            player.canAct() &&
            !screenBanner?.isLootPopupOpen &&
            game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY);
        if (!canInteract) {
            if (!isTarget) this._lockedTime = 0; // walking away takes the message down
            this._hidePrompt(screenBanner);
            return;
        }

        this._showingPrompt = true;
        const isLocked = this._lockedTime > 0;
        screenBanner?.showInteractionPrompt(isLocked ? LOCKED_TEXT : `${actionPrompt("interact")} Open the door`);
        if (isLocked || !game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY)) return;

        if (!this._opensFrom(player.model.getPosition())) {
            this._lockedTime = LOCKED_TIME;
            playSfx("doorLocked", { at: this.gate.soundPos });
        } else if (this._startPush(player)) {
            this._hidePrompt(screenBanner);
        }
    }

    _startPush(player) {
        return player.controls.startMechanism({
            clip: "PushThrough",
            stand: this.position.clone().addScaledVector(this.normal, -STAND_DISTANCE),
            yaw: this.yaw,
            duration: PUSH_LENGTH,
            events: [{
                time: PUSH_TIME,
                run: () => {
                    playSfx("doorUnlock", { at: this.gate.soundPos });
                    this.gate.open();
                },
            }],
        });
    }

    _hidePrompt(screenBanner) {
        if (!this._showingPrompt) return;
        this._showingPrompt = false;
        screenBanner?.hideInteractionPrompt();
    }
}
