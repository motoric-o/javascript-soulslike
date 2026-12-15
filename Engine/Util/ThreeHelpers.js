import * as THREE from "three";

export function Group() {
    return new THREE.Group();
}

export function disposeObject(obj) {
    THREE.disposeObject(obj);
}

export function getGameObjectFromObject3DChild(obj) {
    let current = obj;

    while (current) {
        if (current.userData.gameObject) {
            return current.userData.gameObject;
        }

        current = current.parent;
    }

    return null;
}

export function getGameObjectFromChild(obj) {
    let current = obj;

    while (current) {
        if (current.parent == null) {
            return current;
        }

        current = current.parent;
    }

    return null;
}

export function worldToScreen(worldPos, camera, width, height) {
    return THREE.worldToScreen(worldPos, camera, width, height);
}

export function screenToWorld(screenPos, camera, width, height) {
    return THREE.screenToWorld(screenPos, camera, width, height);
}
/** AIGEN
 * Shift a model's visual mesh vertically without moving its root (physics/collider stay put).
 * offset is in world metres: + raises the model, - lowers it. Call after scaling the root.
 */
export function applyGroundOffset(root, offset = 0) {
    if (!offset) return;
    const local = offset / (root.scale.y || 1);
    for (const child of root.children) child.position.y += local;
    root.updateMatrixWorld(true);
}
