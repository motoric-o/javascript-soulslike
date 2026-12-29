/** AIGEN
 * prompt: the First Remnant's left hand goes missing in the middle of his death animation
 * three.js works out the bounds of a skinned mesh once, from the pose it first sees, and every body part is a mesh of its own.
 * A hand that moved away from there was dropped as soon as its old place left the screen.
 * So every part gets one sphere around the whole body, wide enough for any pose. It moves with the model, so enemies behind the camera are still skipped.
 */
import * as THREE from "three";

const REACH = 2.3; // times the height, from the middle of the body; the widest clip, being thrown out of the First Remnant's grab, needs 2.25

/** Call once the model has its final scale. */
export function setSkinnedBounds(root, height) {
    root.updateMatrixWorld(true);
    const center = root.getWorldPosition(new THREE.Vector3());
    center.y += height / 2;
    root.traverse((mesh) => {
        if (!mesh.isSkinnedMesh) return;
        const scale = mesh.matrixWorld.getMaxScaleOnAxis() || 1;
        mesh.boundingSphere = new THREE.Sphere(mesh.worldToLocal(center.clone()), (height * REACH) / scale);
    });
}
