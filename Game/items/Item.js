/** AIGEN
 * prompt 1: create base Item class under Game/items/
 * prompt 2: wire the new item models into the game, including the flask held while drinking
 */
import { game } from "../scripts/Game.js";

/** AIGEN
 * prompt: make the straight sword's blade longer without lengthening its grip
 * Scales everything above `from` (model units, along +Y) by `by`. Geometry is cloned first
 * because instances of a loaded model share it.
 */
// AIMOD: exported so enemy weapons can use the same blade stretch as the player's
export function stretchAlongY(model, { from, by }) {
    model.updateMatrixWorld(true);
    model.traverse((mesh) => {
        if (!mesh.isMesh) return;
        const toModel = mesh.matrixWorld.clone().premultiply(model.matrixWorld.clone().invert());
        const geometry = mesh.geometry.clone().applyMatrix4(toModel);
        const position = geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
            const y = position.getY(i);
            if (y > from) position.setY(i, from + (y - from) * by);
        }
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        mesh.geometry = geometry.applyMatrix4(toModel.invert()); // back into the mesh's own space
    });
}

export default class Item {
    constructor(data = {}) {
        this.id = data.id ?? "unknown";
        this.name = data.name ?? "Unknown Item";
        this.category = data.category ?? "misc";
        this.shortLabel = data.shortLabel ?? "---";
        this.weight = data.weight ?? 0;
        this.description = data.description ?? "";
        this.slot = data.slot ?? null;
        this.stackable = data.stackable ?? false;
        this.maxStack = data.maxStack ?? 1;

        // AIMOD: model fields moved here from EquipableItem so consumables can have a model too
        this.modelUrl = data.modelUrl ?? null;
        this.attachConfig = data.attachConfig ?? null;
        this.stowConfig = data.stowConfig ?? null; // AIGEN: where the model rests when put away (back, hip)
        this._stowed = false;
        this._attachedObject = null;
        this._attachToken = 0;
    }

    /** AIMOD
     * prompt: attach an item's model to a hand bone, without leaving a stray model if the item is swapped while loading
     * `attachConfig` is { bone, position, rotation (radians), scale }, all in the bone's local space.
     */
    async _attachModel(owner, defaultBone, fallbackMesh = null) {
        if (!owner?.model) return;
        const token = ++this._attachToken;
        const mesh = this.modelUrl && game?.Assets
            ? await game.Assets.instantiate(this.modelUrl)
            : fallbackMesh;
        if (!mesh || token !== this._attachToken) return;

        const cfg = this.attachConfig ?? {};
        if (cfg.stretch) stretchAlongY(mesh, cfg.stretch);
        this._defaultBone = defaultBone; // AIGEN: for setStowed()
        this._stowed = false;
        this._attachedObject = owner.model.attachToBone(cfg.bone ?? defaultBone, mesh, {
            position: cfg.position ?? [0, 0, 0],
            rotation: cfg.rotation ?? [0, 0, 0],
            scale: cfg.scale ?? 1,
        });
        owner.syncHandProps?.();
    }

    /** AIGEN
     * prompt: put the shield on the back and the sword at the hip or on the back while the hands are busy
     * Moves the model between its hand bone (attachConfig) and its stow bone (stowConfig). The item stays
     * equipped; only where its model hangs changes. Items without a stowConfig are left in the hand.
     */
    setStowed(owner, stowed) {
        const object = this._attachedObject;
        if (!object || !owner?.model || !this.stowConfig || this._stowed === stowed) return;
        const hand = this.attachConfig ?? {};
        const cfg = stowed ? this.stowConfig : hand;
        const placed = owner.model.attachToBone(cfg.bone ?? this._defaultBone, object, {
            position: cfg.position ?? [0, 0, 0],
            rotation: cfg.rotation ?? [0, 0, 0],
            scale: cfg.scale ?? hand.scale ?? 1,
        });
        if (placed) this._stowed = stowed;
    }

    onUnequip(owner) {
        this._attachToken++; // cancels a model that is still loading
        if (this._attachedObject && owner?.model) {
            owner.model.detachFromBone(this._attachedObject);
            this._attachedObject = null;
        }
    }

    getDisplayName() {
        return this.name;
    }

    isEquipable() {
        return false;
    }

    canUse() {
        return false;
    }

    use() {
        return false;
    }

    getStatSummary() {
        const rows = [];
        if (this.weight > 0) {
            rows.push({ label: "Weight", value: this.weight });
        }
        return rows;
    }
}
