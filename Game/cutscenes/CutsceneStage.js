/** AIGEN
 * prompt 1: for the endings, clear everyone else off the stage and let Orin's sword and shield stand in the pool, since both his hands hold the echo; afterwards everything is back where it was
 * prompt 2: the Memory Echo in the final arena doesn't light the endings
 * - Works with whatever the player has equipped: `gear` is where the hand would be that holds it like that, not where the sword is
 * - Lights stay in the scene, those of the Memory Echoes at zero. Hiding one changes how many there are, and three.js would rebuild every material
 */
import * as THREE from "three";

export default class CutsceneStage {
    /**
     * @param {{ alone?: boolean, gear?: Record<string, { position: number[], quaternion: number[] }> }} def From data/cutscenes; gear is by equipment slot
     */
    constructor(scene, player, actors, { alone = false, gear = null }) {
        this._hidden = [];
        this._moved = [];
        this._dimmed = []; // AIGEN: { light, intensity }
        if (alone) this._clear(scene, Object.values(actors).map((actor) => actor.model));
        for (const [slot, hand] of Object.entries(gear ?? {})) this._stand(scene, player.inventory.getEquipped(slot), hand);
    }

    _clear(scene, cast) {
        for (const { model } of scene.enemies ?? []) if (model && !cast.includes(model)) this._hide(model.root);
        for (const gate of Object.values(scene.fogGates ?? {})) this._hide(gate.mesh, gate.mist?.root);
        for (const orb of scene.lootOrbs ?? []) this._hide(...withoutLights(orb.group));
        for (const echo of scene.memoryEchoes ?? []) this._hide(...withoutLights(echo.group), echo.echoNpc?.root, echo.motes?.root);
        // AIGEN
        for (const { light } of scene.memoryEchoes ?? []) {
            this._dimmed.push({ light, intensity: light.intensity });
            light.intensity = 0;
        }
    }

    _hide(...objects) {
        for (const object of objects) {
            if (!object?.visible) continue;
            object.visible = false;
            this._hidden.push(object);
        }
    }

    _stand(scene, item, { position, quaternion }) {
        const object = item?._attachedObject;
        if (!object) return; // an empty hand
        const hand = new THREE.Group();
        hand.position.fromArray(position);
        hand.quaternion.fromArray(quaternion);
        scene.root.add(hand);
        this._moved.push({
            object, hand,
            parent: object.parent,
            position: object.position.clone(),
            quaternion: object.quaternion.clone(),
            visible: object.visible,
        });
        const { position: grip = [0, 0, 0], rotation = [0, 0, 0] } = item.attachConfig ?? {}; // from the hand, also when it hangs on his back now
        object.position.set(...grip);
        object.rotation.set(...rotation);
        object.visible = true;
        hand.add(object);
    }

    destroy() {
        for (const object of this._hidden) object.visible = true;
        for (const { light, intensity } of this._dimmed) light.intensity = intensity; // AIGEN
        for (const { object, hand, parent, position, quaternion, visible } of this._moved) {
            parent?.add(object);
            object.position.copy(position);
            object.quaternion.copy(quaternion);
            object.visible = visible;
            hand.removeFromParent();
        }
    }
}

function withoutLights(group) {
    return group ? group.children.filter((child) => !child.isLight) : [];
}
