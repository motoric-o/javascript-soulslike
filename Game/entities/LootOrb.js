/** AIGEN
 * prompt: dropped enemy loot becomes a glowing white orb on the ground; walking near it shows an interact prompt and pressing interact picks the items up
 * - Visual is a bright core plus a soft additive halo (no real light, so no shader recompiles)
 * - Picking up adds the items to the player inventory and fires "loot:acquired" per item (ScreenBanner shows the popup)
 * - The player bends down first; the items are taken when the hand reaches the orb, so a hit before that interrupts it
 * - Removed by its owner enemy when it respawns, so unclaimed loot disappears
 */
import { MAP } from "../maps/index.js"; // AIGEN
import { ORB_FADE, fadeWithDistance } from "../vfx/DistanceFade.js"; // AIGEN
import * as THREE from "three";
import { game, INPUT_CONTEXTS } from "../scripts/Game.js";
import { actionPrompt } from "../ui/inputLabels.js"; // AIGEN
import { createItem } from "../items/ItemFactory.js";
import { STATES, ACT_STATES } from "./Character.js";

const PICKUP_RADIUS = 1.8;
const HOVER_HEIGHT = 0.55;

export default class LootOrb {
    /** AIMOD
     * prompt: echoes placed in the world use a tinted orb and report when they're picked up
     * @param drops array of { itemId, qty } already rolled
     * @param options { color, onPickedUp(player) }
     */
    constructor(scene, position, drops, owner = null, { color = 0xffffff, onPickedUp = null } = {}) {
        this.scene = scene;
        this.owner = owner;
        this.onPickedUp = onPickedUp;
        this.position = position.clone();
        this.drops = drops.map((d) => ({
            itemId: d.itemId,
            qty: d.qty ?? 1,
            name: createItem(d.itemId)?.name ?? d.itemId,
        }));
        this.removed = false;
        this._time = Math.random() * 6;
        this._showingPrompt = false;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        this._coreMat = new THREE.MeshBasicMaterial({ color }); // AIMOD: tint
        this._haloMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.28,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), this._coreMat);
        this.halo = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), this._haloMat);
        this.core.position.y = HOVER_HEIGHT;
        this.halo.position.y = HOVER_HEIGHT;
        this.group.add(this.core, this.halo);
        if (MAP.isV2) fadeWithDistance(this.group, ORB_FADE, true); // AIGEN: prompt: objects get see-through far away
        scene.root.add(this.group);

        if (!Array.isArray(scene.lootOrbs)) scene.lootOrbs = [];
        scene.lootOrbs.push(this);
    }

    static spawn(scene, position, drops, owner = null, options = {}) {
        if (!scene?.root || !drops?.length) return null;
        return new LootOrb(scene, position, drops, owner, options); // AIMOD: options
    }

    /** AIGEN
     * prompt: give items straight to the player (directDrop loot such as Geron's echo), with the same popup as an orb
     */
    static grant(player, drops) {
        for (const drop of drops ?? []) {
            const before = player.inventory.getQuantity(drop.itemId);
            player.inventory.addItem(drop.itemId, drop.qty ?? 1);
            const gained = player.inventory.getQuantity(drop.itemId) - before;
            if (gained > 0) {
                game.Event?.fire("loot:acquired", {
                    itemId: drop.itemId,
                    name: player.inventory.getItem(drop.itemId)?.name ?? drop.name ?? drop.itemId,
                    qty: gained,
                });
            }
        }
    }

    /** Closest orb within pick-up range of the player, or null. */
    static findNearest(orbs, playerPos) {
        let best = null;
        let bestD = PICKUP_RADIUS * PICKUP_RADIUS;
        for (const orb of orbs ?? []) {
            const dx = playerPos.x - orb.position.x;
            const dz = playerPos.z - orb.position.z;
            const dy = playerPos.y - orb.position.y;
            if (Math.abs(dy) > 2.2) continue;
            const d = dx * dx + dz * dz;
            if (d <= bestD) {
                bestD = d;
                best = orb;
            }
        }
        return best;
    }

    _promptText() {
        const key = actionPrompt("interact"); // AIGEN: follows the key binding
        const names = this.drops.map((d) => d.name).join(", ");
        return `${key} Pick up ${names}`;
    }

    _hidePrompt(screenBanner) {
        if (this._showingPrompt) {
            this._showingPrompt = false;
            screenBanner?.hideInteractionPrompt();
        }
    }

    /** @param isTarget true when this is the nearest in-range orb (only it prompts) */
    update(dt, player, screenBanner, isTarget) {
        if (this.removed) return;
        this._banner = screenBanner;
        this._time += dt;
        this.core.position.y = HOVER_HEIGHT + Math.sin(this._time * 2.2) * 0.06;
        this.halo.position.y = this.core.position.y;
        this.halo.scale.setScalar(1 + Math.sin(this._time * 3.1) * 0.12);

        const canInteract =
            isTarget &&
            player?.model &&
            player.state !== STATES.DEAD &&
            player.actState !== ACT_STATES.PICKING_UP &&
            !screenBanner?.isLootPopupOpen &&
            game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY);

        if (!canInteract) {
            this._hidePrompt(screenBanner);
            return;
        }

        this._showingPrompt = true;
        screenBanner?.showInteractionPrompt(this._promptText());
        if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY)) {
            if (this._interact(player)) this._hidePrompt(screenBanner); // AIMOD: items play an animation first
        }
    }

    /** AIGEN
     * prompt: play the pick-up animation and take the items when the hand closes
     * @returns false if the player is busy
     */
    _interact(player) {
        return player.controls.tryPickUp(() => {
            if (!this.removed) this.pickUp(player);
        });
    }

    pickUp(player) {
        LootOrb.grant(player, this.drops); // AIMOD: shared with directDrop loot
        this.onPickedUp?.(player); // AIGEN: world pickups remember they were taken
        this.remove();
    }

    /** Detach, free GPU resources and unregister; hides its prompt if it was showing. */
    remove() {
        if (this.removed) return;
        this.removed = true;
        this._hidePrompt(this._banner);
        this.group.removeFromParent();
        this.core.geometry.dispose();
        this.halo.geometry.dispose();
        this._coreMat.dispose();
        this._haloMat.dispose();
        const list = this.scene.lootOrbs;
        const i = list ? list.indexOf(this) : -1;
        if (i >= 0) list.splice(i, 1);
        if (this.owner?._lootOrb === this) this.owner._lootOrb = null;
    }
}
