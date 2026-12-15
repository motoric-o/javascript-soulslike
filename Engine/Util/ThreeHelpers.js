import * as THREE from "three";

export function Group() {
    return new THREE.Group();
}

/** AIMOD
 * prompt: fix disposeObject(), which called the non-existent THREE.disposeObject; free GPU resources under an Object3D
 * Free GPU resources under an Object3D (or a GameObject with a root).
 * - skip: Set of geometries/materials to keep, e.g. ones shared with the asset cache
 * - textures: also dispose material textures (off by default, since textures are usually shared)
 */
export function disposeObject(obj, { skip = null, textures = false } = {}) {
    const root = obj?.isObject3D ? obj : obj?.root;
    if (!root?.isObject3D) return;

    const canDispose = (resource) => resource && typeof resource.dispose === "function" && !skip?.has(resource);

    root.traverse((child) => {
        if (canDispose(child.geometry)) child.geometry.dispose();
        if (child.isSkinnedMesh) child.skeleton?.dispose();

        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
            if (!canDispose(material)) continue;
            if (textures) {
                for (const value of Object.values(material)) {
                    if (value?.isTexture && canDispose(value)) value.dispose();
                }
            }
            material.dispose();
        }
    });
}

// USER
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

/** AIMOD
 * prompt: fix worldToScreen(), which called the non-existent THREE.worldToScreen
 * World position -> pixels from the top-left. `visible` is false behind the camera or off screen.
 */
export function worldToScreen(worldPos, camera, width, height) {
    const p = worldPos.clone().project(camera);
    return {
        x: (p.x * 0.5 + 0.5) * width,
        y: (-p.y * 0.5 + 0.5) * height,
        visible: p.z >= -1 && p.z <= 1 && Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1,
    };
}

/** AIMOD
 * prompt: fix screenToWorld(), which called the non-existent THREE.screenToWorld
 * Pixels from the top-left -> world position. screenPos.z is NDC depth from -1 (near) to 1 (far).
 */
export function screenToWorld(screenPos, camera, width, height) {
    return new THREE.Vector3(
        (screenPos.x / width) * 2 - 1,
        -(screenPos.y / height) * 2 + 1,
        screenPos.z ?? 0.5
    ).unproject(camera);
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
