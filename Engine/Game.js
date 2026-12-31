// USER
import * as THREE from "three";
import Physics from "./Core/Physics.js";
import Debris from "./GameObjects/3D/Debris.js";
import SceneManager from "./Core/SceneManager.js";
import InputManager from "./Core/InputManager.js";
import EventManager from "./Core/EventManager.js";
import DebugManager from "./Core/DebugManager.js";
import UIManager from "./Core/UIManager.js";
import SaveManager from "./Core/SaveManager.js";
// AIMOD: register AssetManager
import AssetManager from "./Core/AssetManager.js";
import AudioManager from "./Core/AudioManager.js";
import CutsceneManager from "./Core/CutSceneManager.js"; // AIMOD: the file's real spelling, so it also builds on Linux
/** AIMOD
 * prompt: wire RenderManager into Game.js
 */
import RenderManager from "./Core/RenderManager.js";

export default class Game {
    constructor(params) {
        this.defaultSettings = {
            container: document.body,
            width: window.innerWidth,
            height: window.innerHeight,

            audioShorcuts: true,
            antialias: true,
            pixelRatio: Math.min(window.devicePixelRatio, 2),
            shadowMap: true,
            shadowMapType: THREE.PCFShadowMap,
            clearColor: 0x000000,

            tickRate: 1/60,
            maxDt: 0.25,

            startScene: null,

            savePrefix: "game_",

            /** AIMOD
             * prompt: add inputMode setting ('kbm' | 'controller')
             */
            inputMode: "kbm",

            debug: false
        }

        this.settings = { ...this.defaultSettings, ...params };

        this.renderer = new THREE.WebGLRenderer({ antialias: this.settings.antialias });
        this.renderer.setSize(this.settings.width, this.settings.height);
        this.renderer.setPixelRatio(this.settings.pixelRatio);
        this.renderer.setClearColor(this.settings.clearColor);
        this.renderer.shadowMap.enabled = this.settings.shadowMap;
        this.renderer.shadowMap.type = this.settings.shadowMapType;
        this.settings.container.appendChild(this.renderer.domElement);

        this.Scene = new SceneManager();
        /** AIMOD
         * prompt: pass inputMode setting to InputManager
         */
        this.Input = new InputManager(this.renderer.domElement, this.settings.inputMode);
        this.Physics = new Physics();
        this.Event = new EventManager();
        this.Debug = new DebugManager(this.settings.debug);
        this.Saves = new SaveManager(this.settings.savePrefix);
        this.UIManager = new UIManager();
        this.Assets = new AssetManager(); // AIMOD: register AssetManager
        this.Audio = new AudioManager();
        this.Cutscene = new CutsceneManager(this);
        /** AIMOD
         * prompt: wire RenderManager into Game.js
         */
        this.Render = new RenderManager(this.renderer, this.settings);
        this.camera = null;
        
        this.clock = 0;
        this.previous = 0;
        this.accumulated = 0;
        
        this.state = "";
        this.isRunning = false;
        this.animationFrameId = null;
        
        this.dynamicObjects = [];
        this.staticObjects = [];
        
        this.stepped = [];
        this.renderCallbacks = [];

        if (this.settings.audioShortcuts) {
            this.Audio.bindShortcuts(typeof this.settings.audioShortcuts === "object" ? this.settings.audioShortcuts : {});
        }
        
        window.addEventListener("resize", () => this.onResize());
    }

    async init() {
        await this.Physics.init();
    }

    start() {
        if (!this.Physics.isReady) {
            console.error("ERROR: Physics engine is not initialized. Call await game.init() before calling game.start().");
            return;
        }

        if (this.settings.startScene != null && this.Scene.currentScene == null) {
            this.Scene.enterScene(this.settings.startScene, this);
        }

        if (this.Scene.currentScene == null) {
            console.error("ERROR: No scenes are set to start.");
            return;
        }

        if (this.isRunning) {
            return;
        }

        this.isRunning = true;
        this.clock = 0;
        this.previous = performance.now();
        this.accumulated = 0;
        
        this.tick(this.previous);
    }

    stop() {
        this.isRunning = false;
        cancelAnimationFrame(this.animationFrameId);
    }

    tick(timestamp) {
        if (!this.isRunning || !this.Scene.currentScene || !this.camera) {
            return;
        }

        /** AIGEN
         * prompt: an FPS limiter: frames that come too early are skipped, so the frame rate stays steady at settings.maxFps (none or 0: no limit)
         */
        if (this.settings.maxFps > 0) {
            const due = this.nextFrameAt ?? timestamp;
            if (timestamp < due - 1 && due - timestamp < 1000) { // 1 ms of tolerance, or a 60 Hz screen would drop frames at 60
                this.animationFrameId = requestAnimationFrame((next) => this.tick(next));
                return;
            }
            this.nextFrameAt = Math.max(due + 1000 / this.settings.maxFps, timestamp);
        }

        // USER
        let delta = Math.max(0, Math.min((timestamp - this.previous) / 1000, this.settings.maxDt));
        this.previous = timestamp;

        this.accumulated += delta;

        while (this.accumulated >= this.settings.tickRate) {
            /** AIGEN
             * prompt: restore un-interpolated physics transform and snapshot previous transform before fixed tick
             */
            for (let object of this.dynamicObjects) {
                if (object.root?.isObject3D && object.rigidBody) {
                    if (object._currPos) {
                        object.root.position.copy(object._currPos);
                        object.root.quaternion.copy(object._currQuat);
                    }
                    if (!object._prevPos) {
                        object._prevPos = object.root.position.clone();
                        object._currPos = object.root.position.clone();
                        object._prevQuat = object.root.quaternion.clone();
                        object._currQuat = object.root.quaternion.clone();
                    } else {
                        object._prevPos.copy(object.root.position);
                        object._prevQuat.copy(object.root.quaternion);
                    }
                }
            }

            // Check if object is destroyed and update objects
            for (let i = this.dynamicObjects.length - 1; i >= 0; i--) {
                const object = this.dynamicObjects[i];

                if (object instanceof Debris) {
                    if (object.accumulated >= object.timeout && !object.destroyed) {
                        object.destroy();
                    } else {
                        object.accumulated += this.settings.tickRate;
                    }
                }

                if (object.destroyed) {
                    this.Physics.unregisterBody(object);
                    this.dynamicObjects.splice(i, 1);
                    this.Scene.currentScene.root.remove(object.root);
                }

                // AIMOD: removed the per-object stepped loop here; stepObjectTree() below already runs it,
                // so top-level objects were being stepped twice per tick (double-speed animations/particles)
            }

            for (let i = this.staticObjects.length - 1; i >= 0; i--) {
                const object = this.staticObjects[i];

                if (object instanceof Debris) {
                    if (object.accumulated >= object.timeout && !object.destroyed) {
                        object.destroy();
                    } else {
                        object.accumulated += this.settings.tickRate;
                    }
                }

                if (object.destroyed) {
                    this.Physics.unregisterBody(object);
                    this.staticObjects.splice(i, 1);
                    this.Scene.currentScene.root.remove(object.root);
                }
            }

            /** AIMOD
             * prompt: dispatch synthetic UI hover/click events from cursor before stepped gameplay callbacks
             */
            this.UIManager.updateCursorInteraction(this.Input);

            // USER
            /** AIMOD
             * prompt: poll gamepads and dispatch action events at the start of each fixed tick
             */
            this.Input.pollGamepads();
            this.Input.dispatchActionEvents();

            for (let bind of this.stepped) {
                bind(this.settings.tickRate, this.clock);
            }

            this.Physics.update(this.settings.tickRate, this.dynamicObjects, this.staticObjects);

            /** AIMOD
             * prompt: lets modify the recursive children for game class first before committing, don't forget the AIMOD tag
             */
            for (let object of this.dynamicObjects) {
                this.stepObjectTree(object, this.settings.tickRate);
            }

            /** AIGEN
             * prompt: snapshot current physics transform after fixed tick for render interpolation
             */
            for (let object of this.dynamicObjects) {
                if (object.root?.isObject3D && object.rigidBody && object._currPos) {
                    object._currPos.copy(object.root.position);
                    object._currQuat.copy(object.root.quaternion);
                }
            }

            // USER
            this.Input.update();

            this.accumulated -= this.settings.tickRate;
            this.clock += this.settings.tickRate;
        }

        this.Debug.update(delta, this);

        /** AIMOD
         * prompt: sync cursor UIElement with InputManager every render frame
         */
        this.UIManager.updateCursor(this.Input);

        /** AIGEN
         * prompt: interpolate dynamic physics transforms by fixed-step alpha and update AnimationMixers at full display refresh rate
         */
        const alpha = Math.max(0, Math.min(1, this.accumulated / this.settings.tickRate));
        for (let object of this.dynamicObjects) {
            if (object.root?.isObject3D && object.rigidBody && object._prevPos && object._currPos) {
                object.root.position.lerpVectors(object._prevPos, object._currPos, alpha);
                object.root.quaternion.slerpQuaternions(object._prevQuat, object._currQuat, alpha);
            }
            this.updateVisualTree(object, delta);
        }

        /** AIGEN
         * prompt: run per-render-frame callbacks (e.g. camera smoothing) at display refresh rate
         */
        for (let bind of this.renderCallbacks) {
            bind(delta, this.clock);
        }
        this.Input.endFrame();

        // USER
        /** AIMOD
         * prompt: render via RenderManager
         */
        this.Render.render(this.Scene.currentScene.root, this.camera.root, delta);

        this.animationFrameId = requestAnimationFrame((timestamp) => this.tick(timestamp));

    }

    /** AIMOD
     * prompt: lets modify the recursive children for game class first before committing, don't forget the AIMOD tag
     */
    stepObjectTree(obj, dt) {
        if (!obj || obj.destroyed || !obj.enabled) {
            return;
        }

        if (obj.stepped?.length > 0) {
            for (let bind of obj.stepped) {
                bind(obj, dt);
            }
        }

        if (obj.children?.length > 0) {
            for (let child of obj.children) {
                this.stepObjectTree(child, dt);
            }
        }
    }

    /** AIGEN
     * prompt: update purely visual components (AnimationMixer) once per render frame for smooth high-refresh-rate playback
     */
    updateVisualTree(obj, delta) {
        if (!obj || obj.destroyed || !obj.enabled) {
            return;
        }

        if (obj.mixer) {
            obj.mixer.update(delta);
        }

        if (obj.children?.length > 0) {
            for (let child of obj.children) {
                this.updateVisualTree(child, delta);
            }
        }
    }

    // USER
    setState(state) {
        this.state = state;
    }

    /** AIMOD
     * prompt: migrate physics engine to Rapier3D (register bodies on addObject / addStaticObject)
     */
    addObject(obj) {
        obj.setStatic(false);
        this.dynamicObjects.push(obj);

        if (this.Scene.currentScene != null && obj.root?.isObject3D) {
            this.Scene.currentScene.root.add(obj.root);
        }

        if (this.Physics.isReady) {
            this.Physics.registerBody(obj);
        }

        for (let bind of obj.onSpawn) {
            bind(obj);
        }
    }

    addStaticObject(obj) {
        obj.setStatic(true);
        this.staticObjects.push(obj);

        if (this.Scene.currentScene != null && obj.root?.isObject3D) {
            this.Scene.currentScene.root.add(obj.root);
        }

        if (this.Physics.isReady) {
            this.Physics.registerBody(obj);
        }

        for (let bind of obj.onSpawn) {
            bind(obj);
        }
    }

    // USER

    bindToUpdate(func) {
        this.stepped.push(func);
    }

    unbindFromUpdate(func) {
        const idx = this.stepped.indexOf(func);
        if (idx != -1) {
            this.stepped.splice(idx, 1);
        }
    }

    onResize() {
        let width = this.settings.container.clientWidth;
        let height = this.settings.container.clientHeight;

        if (this.settings.container == document.body) {
            width = window.innerWidth;
            height = window.innerHeight;
        }

        this.settings.width = width;
        this.settings.height = height;

        this.renderer.setSize(this.settings.width, this.settings.height);
        /** AIMOD
         * prompt: resize RenderManager composer and resolution uniforms
         */
        this.Render.setSize(this.settings.width, this.settings.height);
        this.camera?.onResize(width, height);
    }
}