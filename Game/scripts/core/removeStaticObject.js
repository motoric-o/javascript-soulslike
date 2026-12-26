/** AIGEN
 * prompt: levers and shortcut gates take their invisible blockers out of a running scene the way FogGate does
 */
import { game } from "../Game.js";

/** Removes a static object with its body and its own geometry. Safe to call with null. */
export function removeStaticObject(scene, obj) {
    if (!obj) return;
    game.Physics?.unregisterBody(obj);
    for (const list of [scene.staticObjects, game.staticObjects]) {
        const i = list?.indexOf(obj) ?? -1;
        if (i !== -1) list.splice(i, 1);
    }
    obj.root?.removeFromParent();
    obj.root?.geometry?.dispose();
    obj.root?.material?.dispose();
}
