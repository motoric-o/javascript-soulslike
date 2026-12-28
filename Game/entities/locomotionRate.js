/** AIGEN
 * prompt 1: play the walk, jog and sprint clips at the speed the character really moves, up to 1.5x, so the feet stop skating over the floor
 * prompt 2: 1.5x looks way too fast, so never play them faster than normal until the clips with longer strides exist
 * prompt 3: set Walk, Jog and Sprint to the ground speeds of the reworked clips (made for 1.1, 4.3 and 6.7 m/s at 1.8 m)
 * Used by Orin (PlayerControls.syncAnimation) and by every enemy (EnemyAI._playWalk and _playJog).
 */

/** Ground speed of each clip at normal speed, in m/s per metre of character height. clipSpeeds() in the console measures them again. */
export const CLIP_GROUND_SPEEDS = Object.freeze({
    Walk: 0.61,
    Jog: 2.39,
    Sprint: 3.72,
    RemnantRun: 1.11,
    GeronWalk: 0.31,
    FirstRemnantWalk: 0.36,
});

const MIN_RATE = 0.8;
const MAX_RATE = 1.0; // raise to about 1.25 once the clips have longer strides; 1.5 looked rushed
const EASE = 10; // per second

/** The masked copies of a clip have the same legs. */
const MASK_ENDING = /_(Lower|NoLeftArm|NoRightArm|NoArms)$/;

/**
 * @param {number} height Character height in metres
 * @param {number} speed How fast the character moves, in m/s
 * @returns {number|null} The clip's timeScale, negative when walking backwards, or null for a clip that isn't in the table
 */
export function getLocomotionRate(clipName, height, speed, backwards = false) {
    const groundSpeed = CLIP_GROUND_SPEEDS[clipName?.replace(MASK_ENDING, "")];
    if (!groundSpeed) return null;
    const rate = Math.min(MAX_RATE, Math.max(MIN_RATE, speed / (groundSpeed * height)));
    return backwards ? -rate : rate;
}

/** The rate of the movement clip that is playing, or null during any other clip. Read it before switching clips. */
export function getCurrentRate(model) {
    const isMoving = getLocomotionRate(model?.currentAnimation, 1, 0) !== null;
    return isMoving && model.currentAction ? model.currentAction.timeScale : null;
}

/** AIGEN
 * prompt: the walk restarted whenever the player started guarding or switched between one and two hands
 * Each arm setup has its own masked copy of a movement clip, and a new clip starts at its first frame. Walk, Jog and Sprint also
 * lead with the same foot at the same share of their length, so the stride can go on through any switch between them.
 * Read it before switching clips.
 * @returns {{ action: object, phase: number }|null} null during any other clip
 */
export function getStride(model) {
    const action = model?.currentAction;
    if (!action || getLocomotionRate(model.currentAnimation, 1, 0) === null) return null;
    return { action, phase: action.time / action.getClip().duration };
}

/** AIGEN: continue the stride from getStride() in the movement clip that plays now. */
export function keepStride(model, stride) {
    const action = model?.currentAction;
    if (!stride || !action || action === stride.action || getLocomotionRate(model.currentAnimation, 1, 0) === null) return;
    action.time = stride.phase * action.getClip().duration;
}

/**
 * Ease the playing movement clip toward its rate. Other clips are left alone, because attacks set their own timeScale.
 * @param {number|null} previousRate From getCurrentRate(). null starts at the right rate, so an old timeScale is never inherited
 */
export function applyLocomotionRate(model, previousRate, { height, speed, backwards = false, dt }) {
    const target = getLocomotionRate(model?.currentAnimation, height, speed, backwards);
    if (target === null || !model.currentAction) return;
    model.currentAction.timeScale = previousRate === null ? target : target + (previousRate - target) * Math.exp(-EASE * dt);
}
