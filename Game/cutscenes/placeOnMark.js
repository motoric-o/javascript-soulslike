/** AIGEN
 * prompt: really move a character to where a cutscene left them, so nobody jumps when the game goes on
 * The engine restores a body from _currPos every tick and draws it between _prevPos and _currPos, so both move along.
 * @param {Player | Enemy} character
 * @param {THREE.Vector3} position Their feet
 * @param {number} yaw 0 faces +z
 */
export function placeOnMark(character, position, yaw) {
    const { model } = character;
    model.setPosition(position.x, position.y, position.z);
    model.setRotation(0, yaw, 0);
    for (const saved of [model._prevPos, model._currPos]) saved?.copy(model.root.position);
    for (const saved of [model._prevQuat, model._currQuat]) saved?.copy(model.root.quaternion);

    const mover = character.controls ?? character.ai;
    mover.facingYaw = yaw;
    mover.knockback.set(0, 0, 0);
    mover.verticalVelocity = 0;
}
