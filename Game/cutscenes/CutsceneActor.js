/** AIGEN
 * prompt 1: let a cutscene pose a character of the game, and give the character back exactly as it was
 * prompt 2: also for holding one pose while nothing plays, like the King kneeling before the fight
 * prompt 3: a weapon with a bone of its own (Geron's halberd) stays in the hand that holds it when the cutscene doesn't move that bone
 * Only the picture moves: the body in the physics world stays where it is.
 */
import * as THREE from "three";

export default class CutsceneActor {
    /**
     * @param {ModelObject} model
     * @param {THREE.AnimationClip} source The clip exported from Blender
     * @param {string} clipName Unique name for the clip on this model
     * @param {{ root: number[], clipScale: number }} track From shots.json
     */
    constructor(model, source, clipName, track) {
        this.model = model;
        this.clipName = clipName;
        this.track = track;
        this._bones = new Map();
        if (!model.hasAnimation(clipName)) model.addAnimation(prepareClip(source, clipName, track.clipScale, model));
    }

    takeOver() {
        const { model } = this;
        const { root } = model;
        const action = model.currentAction;
        this._before = {
            position: root.position.clone(),
            quaternion: root.quaternion.clone(),
            visible: root.visible,
            animation: model.currentAnimation,
            loops: action?.loop === THREE.LoopRepeat,
            culled: [],
            weapon: null,
        };
        // three.js keeps the bounds of an older pose, and would drop the crown or the head in a close-up
        root.traverse((child) => {
            if (!child.isMesh || !child.frustumCulled) return;
            child.frustumCulled = false;
            this._before.culled.push(child);
        });
        this._useClip();
        this._before.weapon = this._findUnmovedWeapon();
    }

    /** AIGEN
     * prompt: Geron's halberd hangs on its own bone, which his intro cutscene doesn't move; find that bone, and where it rests, so it can be given back
     */
    _findUnmovedWeapon() {
        const { model } = this;
        const weapon = model.ownerEnemy?.config.weapon;
        const bone = weapon?.cutsceneGrip && model.getBone(weapon.bone);
        if (!bone || model.currentAction.getClip().tracks.some((track) => track.name.startsWith(`${bone.name}.`))) return null;
        return { bone, position: bone.position.clone(), quaternion: bone.quaternion.clone() };
    }

    get posing() {
        return Boolean(this._before);
    }

    _useClip() {
        const { model } = this;
        model.stopAnimations();
        model.playOnce(this.clipName, 0);
        model.currentAction.paused = true; // the engine advances every mixer by itself
    }

    /** The pose of a moment while the game goes on around it, where something else may start a clip of its own. */
    hold(shots, moment) {
        if (this.model.currentAnimation !== this.clipName) this._useClip();
        this.pose(shots, moment, true);
    }

    pose(shots, shotMoment, visible) {
        const moment = shots.forTrack(this.track.root, shotMoment);
        const { root, currentAction, mixer } = this.model;
        shots.sample(this.track.root, moment, root.position, root.quaternion);
        root.visible = visible;
        if (!currentAction) return;
        currentAction.time = Math.min(moment.clipTime, currentAction.getClip().duration);
        mixer.update(0);
        root.updateMatrixWorld(true);
        if (this._before?.weapon) this.model.ownerEnemy.holdWeaponAsInCutscene();
        this.model.ownerEnemy?.keepWeaponOffFloor?.(); // AIGEN: Geron's halberd, as in the game
    }

    boneAt(name, out) {
        if (!this._bones.has(name)) this._bones.set(name, this.model.getBone(name) ?? null);
        const bone = this._bones.get(name);
        bone?.updateWorldMatrix(true, false); // AIGEN: this frame's pose, so what he carries doesn't trail behind
        return bone ? out.setFromMatrixPosition(bone.matrixWorld) : out.copy(this.model.root.position);
    }

    release() {
        const before = this._before;
        if (!before) return;
        this._before = null;
        const { model } = this;
        model.stopAnimations();
        if (before.weapon) {
            before.weapon.bone.position.copy(before.weapon.position);
            before.weapon.bone.quaternion.copy(before.weapon.quaternion);
        }
        model.root.position.copy(before.position);
        model.root.quaternion.copy(before.quaternion);
        model.root.visible = before.visible;
        for (const mesh of before.culled) mesh.frustumCulled = true;
        if (before.animation && model.hasAnimation(before.animation)) {
            if (before.loops) model.play(before.animation, 0);
            else model.playOnce(before.animation, 0);
        }
    }
}

/** Keep only the bones' rotations and scaled positions: the body's path and size come from the shot file and the model. */
function prepareClip(source, name, scale, model) {
    const clip = source.clone();
    clip.name = name;
    clip.tracks = clip.tracks.filter((track) => {
        const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(track.name);
        return propertyName !== "scale" && Boolean(model.getBone(nodeName));
    });
    for (const track of clip.tracks) {
        if (track.name.endsWith(".position")) track.values = track.values.map((value) => value * scale);
    }
    return clip;
}
