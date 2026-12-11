// USER
import {
    AdditiveAnimationBlendMode,
    AnimationMixer,
    LoopOnce,
    LoopRepeat,
    NormalAnimationBlendMode,
    PropertyBinding,
} from "three";
import PhysicalObject from "./PhysicalObject.js";
import { filterClipByBones } from "../../Util/AnimationBuilder.js";

export default class ModelObject extends PhysicalObject {
    constructor(root) {
        super(root);

        this.root.traverse((child) => {
            if (child.isMesh) {

                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        this.root.updateMatrixWorld(true);

        /** AIGEN
         * prompt: add an animation loader to ModelObject (AnimationMixer, play with crossfade, play-once with finished callback)
         */
        this.mixer = null;
        this._mixerBound = false;
        this.actions = new Map();
        this.overlays = new Map();
        this.currentAction = null;
        this.currentAnimation = null;
        this.onceCallback = null;
    }

    /** AIMOD
     * prompt: add _ensureMixer, addAnimation, addAnimations, createMaskedAnimation, and multi-layer overlay methods to ModelObject
     */
    _ensureMixer() {
        if (this.static) {
            console.error("ERROR: Animations are not supported for static objects!");
            return false;
        }

        if (!this.mixer) {
            this.mixer = new AnimationMixer(this.root);

            // Fires when a LoopOnce action ends (base playOnce or LoopOnce overlay)
            this.mixer.addEventListener("finished", (event) => {
                if (event.action === this.currentAction && this.onceCallback) {
                    const callback = this.onceCallback;
                    this.onceCallback = null;
                    callback(this);
                    return;
                }

                for (const [layer, entry] of this.overlays.entries()) {
                    if (event.action === entry.action) {
                        const callback = entry.onFinished;
                        entry.onFinished = null;
                        if (callback) callback(this, layer);
                        break;
                    }
                }
            });
        }

        // AIMOD: mixer.update(delta) is driven per render frame in Engine/Game.js so skeletal animations run at full monitor refresh rate (e.g. 240Hz) instead of 60Hz fixed step
        this._mixerBound = true;

        return true;
    }

    // Create the mixer and one action per clip. Pass the clips from game.Assets.getAnimations(url).
    setAnimations(clips) {
        if (!this._ensureMixer()) return this;

        this.actions.clear();
        this.overlays.clear();
        return this.addAnimations(clips);
    }

    addAnimation(clip) {
        if (!this._ensureMixer()) return this;
        this.actions.set(clip.name, this.mixer.clipAction(clip));
        return this;
    }

    addAnimations(clips) {
        if (!this._ensureMixer()) return this;
        for (const clip of clips) {
            this.actions.set(clip.name, this.mixer.clipAction(clip));
        }
        return this;
    }

    createMaskedAnimation(sourceName, newName, boneNames, options = {}) {
        const sourceAction = this.actions.get(sourceName);
        if (!sourceAction) {
            console.error(
                `ERROR: Source animation "${sourceName}" not found. Available: ${this.getAnimationNames().join(", ")}`
            );
            return this;
        }
        const maskedClip = filterClipByBones(sourceAction.getClip(), boneNames, newName, {
            ...options,
            root: options.root ?? this.root,
        });
        return this.addAnimation(maskedClip);
    }

    playOverlay(layer, name, { fadeTime = 0.15, loop = true, weight = 1, additive = false, onFinished = null } = {}) {
        const next = this.actions.get(name);
        if (!next) {
            console.error(`ERROR: Overlay animation "${name}" not found. Available: ${this.getAnimationNames().join(", ")}`);
            return this;
        }

        next.blendMode = additive ? AdditiveAnimationBlendMode : NormalAnimationBlendMode;
        next.reset();
        next.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
        next.clampWhenFinished = !loop;
        next.setEffectiveWeight(weight);
        next.play();

        const prev = this.overlays.get(layer);
        if (prev && prev.action !== next) {
            prev.action.crossFadeTo(next, fadeTime, false);
        } else if (fadeTime > 0) {
            next.fadeIn(fadeTime);
        }

        this.overlays.set(layer, { name, action: next, onFinished });
        return this;
    }

    stopOverlay(layer, fadeTime = 0.15) {
        const entry = this.overlays.get(layer);
        if (!entry) return this;

        if (fadeTime > 0) {
            entry.action.fadeOut(fadeTime);
        } else {
            entry.action.stop();
        }
        this.overlays.delete(layer);
        return this;
    }

    stopAllOverlays(fadeTime = 0.15) {
        for (const layer of [...this.overlays.keys()]) {
            this.stopOverlay(layer, fadeTime);
        }
        return this;
    }

    hasOverlay(layer) {
        return this.overlays.has(layer);
    }

    hasAnimation(name) {
        return this.actions.has(name);
    }

    getAnimationNames() {
        return [...this.actions.keys()];
    }

    // Loop an animation, crossfading from the current one. Calling it again with the same name does nothing.
    play(name, fadeTime = 0.2) {
        if (this.currentAnimation === name) {
            return this;
        }
        return this.fadeTo(name, fadeTime, LoopRepeat);
    }

    // Play an animation once, hold its last frame, then call onFinished(self).
    playOnce(name, fadeTime = 0.1, onFinished = null) {
        this.fadeTo(name, fadeTime, LoopOnce);
        this.onceCallback = onFinished;
        return this;
    }

    fadeTo(name, fadeTime, loopMode) {
        const next = this.actions.get(name);
        if (!next) {
            console.error(`ERROR: Animation "${name}" not found. Available: ${this.getAnimationNames().join(", ")}`);
            return this;
        }

        next.reset();
        next.setLoop(loopMode, loopMode === LoopOnce ? 1 : Infinity);
        next.clampWhenFinished = loopMode === LoopOnce;
        next.play();

        if (this.currentAction && this.currentAction !== next) {
            this.currentAction.enabled = true;
            this.currentAction.crossFadeTo(next, fadeTime, false);
        }

        this.currentAction = next;
        this.currentAnimation = name;
        this.onceCallback = null;

        return this;
    }

    /** AIGEN
     * prompt: add an attachToBone helper so weapons/shields can be held in a character's hand and follow its animations
     */
    // Find a bone (or any node) by its authoring name; matches GLTFLoader's sanitized names.
    getBone(name) {
        return this.root.getObjectByName(name) ?? this.root.getObjectByName(PropertyBinding.sanitizeNodeName(name));
    }

    // Return the first matching bone name from a list of candidates, or null.
    findBone(candidates) {
        const list = Array.isArray(candidates) ? candidates : [candidates];
        for (const name of list) {
            const bone = this.getBone(name);
            if (bone) return bone.name;
        }
        return null;
    }

    // Parent `object` (e.g. game.Assets.instantiate("/models/sword.glb")) to a bone, offset in the bone's local space.
    // position: [x, y, z] metres, rotation: [x, y, z] radians (Euler XYZ), scale: number or [x, y, z].
    attachToBone(boneName, object, { position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 } = {}) {
        const resolvedName = Array.isArray(boneName) ? this.findBone(boneName) : boneName;
        const bone = resolvedName ? this.getBone(resolvedName) : null;
        if (!bone) {
            const bones = [];
            this.root.traverse((child) => child.isBone && bones.push(child.name));
            console.error(`ERROR: Bone "${boneName}" not found. Available: ${bones.join(", ")}`);
            return null;
        }

        object.position.set(...position);
        object.rotation.set(...rotation);
        if (Array.isArray(scale)) {
            object.scale.set(...scale);
        } else {
            object.scale.setScalar(scale);
        }
        object.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
            }
        });

        bone.add(object);
        return object;
    }

    // Remove an attached object from its bone (e.g. to swap weapons). Returns the object so it can be re-attached.
    detachFromBone(object) {
        object.removeFromParent();
        return object;
    }

    stopAnimations() {
        this.mixer?.stopAllAction();
        this.overlays.clear();
        this.currentAction = null;
        this.currentAnimation = null;
        this.onceCallback = null;
        return this;
    }
}
