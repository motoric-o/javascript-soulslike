// USER
import { AnimationMixer, LoopOnce, LoopRepeat } from "three";
import PhysicalObject from "./PhysicalObject.js";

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
        this.actions = new Map();
        this.currentAction = null;
        this.currentAnimation = null;
        this.onceCallback = null;
    }

    // Create the mixer and one action per clip. Pass the clips from game.Assets.getAnimations(url).
    setAnimations(clips) {
        if (this.static) {
            console.error("ERROR: Animations are not supported for static objects!");
            return this;
        }

        this.mixer = new AnimationMixer(this.root);
        this.actions.clear();

        for (const clip of clips) {
            this.actions.set(clip.name, this.mixer.clipAction(clip));
        }

        // Fires when a LoopOnce action ends (used by playOnce)
        this.mixer.addEventListener("finished", (event) => {
            if (event.action === this.currentAction && this.onceCallback) {
                const callback = this.onceCallback;
                this.onceCallback = null;
                callback(this);
            }
        });

        this.bindToStepped((self, dt) => self.mixer.update(dt));

        return this;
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
    // Find a bone (or any node) by name. Mixamo names work with or without the ":" (three.js strips it on load).
    getBone(name) {
        return this.root.getObjectByName(name) ?? this.root.getObjectByName(name.replace(/[:\[\]./]/g, ""));
    }

    // Parent `object` (e.g. game.Assets.instantiate("/models/sword.glb")) to a bone, offset in the bone's local space.
    // position: [x, y, z] metres, rotation: [x, y, z] radians (Euler XYZ), scale: number or [x, y, z].
    attachToBone(boneName, object, { position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 } = {}) {
        const bone = this.getBone(boneName);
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
        this.currentAction = null;
        this.currentAnimation = null;
        this.onceCallback = null;
        return this;
    }
}
