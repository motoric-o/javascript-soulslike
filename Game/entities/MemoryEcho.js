/** AIGEN
 * Procedural 3D Memory Echo checkpoint with dormant/activated states & spectral blue Echo NPC:
 * - Dormant until first interaction ("[E]/[A] Activate Memory Echo"), then awakens with bright blue
 *   emissive glow, rising motes, and a translucent glowing blue Orin-rig Echo NPC beside it
 * prompt 2: an echo that only appears once a boss is defeated (options.appearsAfter is the boss's id)
 * - Until then nothing of it can be seen, touched or used. Its light stays in the scene at zero, because adding a light later makes three.js rebuild every material
 * prompt 3: Geron stands at his court's echo until his Reminiscence Echo is released (options.leavesAfter is the item's id); then he fades away for good
 * prompt 4: an echo without a person beside it (options.modelUrl: null)
 * - Resting restores HP/Stamina/Posture, refills Eucalyptus Flasks, resets all enemies, and saves respawnPoint
 */
import { MAP } from "../maps/index.js"; // AIGEN
import { NPC_FADE, fadeWithDistance, solidAt } from "../vfx/DistanceFade.js"; // AIGEN
import * as THREE from "three";
import ModelObject from "../../Engine/GameObjects/3D/ModelObject.js";
import PhysicalObject from "../../Engine/GameObjects/3D/PhysicalObject.js";
import { memoryEchoEmbers } from "../vfx/ParticlePresets.js"; // #AI GEN - Prompt: use soft-dot memoryEchoEmbers preset for checkpoints
import { game, INPUT_CONTEXTS, popInputContext, pushInputContext } from "../scripts/Game.js"; // AIMOD: + push and pop
import { revealFromLoading, showLoadingScreen } from "../scripts/core/Loading.js"; // AIGEN
import { actionPrompt } from "../ui/inputLabels.js"; // AIGEN
import { ACT_STATES, STATES } from "./Character.js";
import Bolt from "../combat/Bolt.js"; // AIGEN
import { PLAYER_STATES } from "./Player/Player.js";
import { isBossDefeated } from "../scripts/core/BossProgress.js"; // AIGEN
import { fadeOutSfx, fadeSfx, playRestStand, playSfx, stopSfx } from "../audio/SoundFX.js"; // AIGEN: activation, rest and fast travel sounds

const DEFAULT_ECHO_GHOST_URL = "./models/Ghost2/Ghost2.glb";
const APPEAR_TIME = 1.5; // AIGEN: seconds
const LEAVE_TIME = 4; // AIGEN: seconds the person takes to fade away once released
const TRAVEL_FADE = 1.0; // AIGEN: seconds; the black curtain takes 0.9 s to close
// AIGEN: seconds of black before the loading screen, so the 2 s travel sound ends before the next scene stops all sounds
const TRAVEL_BLACK_HOLD = 1.2;
/** AIGEN
 * prompt: no resting while an enemy is too close to the echo
 * The nearest one to any echo in the world lives 28 m away, and in the greybox 20 m, so none blocks it from its own place.
 */
const ENEMY_NEAR = 15; // metres
const ENEMY_NEAR_HEIGHT = 5; // an enemy on another floor doesn't count
const REST_MENU_AT = 1.7; // AIGEN: seconds after sitting down starts; the fog is just past its thickest
const APPEAR_CLEARANCE = 1.6; // AIGEN: metres; it waits until nobody stands where its stone will be

export default class MemoryEcho {
    constructor(scene, position = new THREE.Vector3(0, 0, 5.5), screenBanner = null, options = {}) {
        this.scene = scene;
        this.id = options.id ?? `memory_echo_${Date.now()}`;
        this.name = options.name ?? "Memory Echo";
        this.position = position.clone();
        this.restPoint = position.clone().add(new THREE.Vector3(0, 0.25, 1.8));
        this.screenBanner = screenBanner;
        this.interactRadius = options.interactRadius ?? 2.5;
        this.activated = Boolean(options.activated);
        this.echoModelUrl = options.modelUrl === undefined ? DEFAULT_ECHO_GHOST_URL : options.modelUrl; // AIMOD: null: nobody stands there
        this.echoModelHeight = options.modelHeight ?? 1.8;
        // AIGEN: 0 hidden, 1 there; `present` turns true as it starts to appear
        this.appearsAfter = options.appearsAfter ?? null;
        this.present = !this.appearsAfter || isBossDefeated(this.appearsAfter);
        this._appeared = this.present ? 1 : 0;
        this._appearing = false;
        this.leavesAfter = options.leavesAfter ?? null; // AIGEN
        this._npcPresence = null; // AIGEN: 1 there, 0 gone; null until the first update knows which echoes are released
        this._activating = false;
        this._praying = false;
        this._activatingTimer = 0;
        this._activatingPlayer = null;
        this._activationBlend = this.activated ? 1.0 : 0;
        this._hoverPhase = 0;
        this._time = 0;
        this._showingPrompt = false;
        this._travelState = null;

        if (!Array.isArray(this.scene.memoryEchoes)) {
            this.scene.memoryEchoes = [];
        }
        this.scene.memoryEchoes.push(this);

        this.echoNpc = null;
        this._npcMaterials = [];
        this._npcHeadBone = null;
        this._npcHeadYaw = 0;
        this._npcHeadQuat = new THREE.Quaternion();
        this._npcLastBaseHeadQuat = new THREE.Quaternion();
        this._npcLastOutputHeadQuat = new THREE.Quaternion();
        this._npcHasHeadQuatHistory = false;
        this._npcUpAxis = new THREE.Vector3(0, 1, 0);
        this._inRange = false;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        this._buildMesh();

        this.colliderObj = new PhysicalObject(this.group);
        this.colliderObj.tags.push("memory_echo", "camera_ignore");
        this.colliderObj.collisionBlacklistTags.push("camera");
        this.colliderObj.setColliderShape("cylinder", { halfHeight: 0.55, radius: 0.55 });
        // AIMOD: a hidden echo has no collider yet
        if (this.present) {
            scene.addStaticObject(this.colliderObj);
        } else {
            scene.root.add(this.group);
            this._setPartsVisible(false);
            this.light.intensity = 0;
        }

        // #AI GEN - Prompt: wire Memory Echo checkpoint embers through ParticlePresets
        this.motes = memoryEchoEmbers(scene, this.position.clone().add(new THREE.Vector3(0, 0.65, 0)), {
            emitting: false,
        });
    }

    /** AIGEN
     * prompt: the Memory Echo in Geron's court only appears after he is defeated
     */
    appear() {
        if (!this.present) this._appearing = true;
    }

    _setPartsVisible(visible) {
        for (const child of this.group.children) if (!child.isLight) child.visible = visible;
    }

    /** False while there is nothing to use yet. */
    _updateAppearing(dt, player) {
        if (!this.present) {
            const pos = player?.model?.getPosition();
            if (!this._appearing || !pos) return false;
            if (Math.hypot(pos.x - this.position.x, pos.z - this.position.z) < APPEAR_CLEARANCE) return false;
            this.present = true;
            this._setPartsVisible(true);
            this.scene.addStaticObject(this.colliderObj);
            // the engine only registers static objects when a scene is entered
            game.staticObjects.push(this.colliderObj);
            game.Physics.registerBody(this.colliderObj);
            this.motes.burst(32);
            playSfx("echoActivate", { at: this.position });
        }
        if (this._appeared < 1) {
            this._appeared = Math.min(1, this._appeared + dt / APPEAR_TIME);
            const size = Math.max(0.001, this._appeared * (2 - this._appeared));
            for (const child of this.group.children) if (!child.isLight) child.scale.setScalar(size);
        }
        return this._appeared === 1;
    }

    _buildMesh() {
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.9, metalness: 0.12 });
        this._echoMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xf0f9ff,
            emissiveIntensity: 0.2,
            roughness: 0.2,
            metalness: 0.25,
            transparent: true,
            opacity: 0.45,
        });
        this._ringMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xffffff,
            emissiveIntensity: 0.15,
            roughness: 0.25,
            metalness: 0.3,
            transparent: true,
            opacity: 0.45,
        });

        // Weathered circular stone base
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.22, 8), stoneMat);
        base.position.y = 0.11;
        base.castShadow = true;
        base.receiveShadow = true;
        this.group.add(base);

        // Hovering Memory Echo core
        this.echoCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this._echoMat);
        this.echoCore.position.y = 1.05;
        this.group.add(this.echoCore);

        // Orbiting resonance ring
        this.echoRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 28), this._ringMat);
        this.echoRing.position.y = 1.05;
        this.echoRing.rotation.x = Math.PI * 0.38;
        this.group.add(this.echoRing);

        // Soft ethereal pale silver-blue glow (starts dim until activated)
        this.light = new THREE.PointLight(0xe0f2fe, 0.4, 10.0, 1.8);
        this.light.position.set(0, 1.05, 0);
        this.group.add(this.light);
    }

    async _spawnEchoNpc() {
        const url = this.echoModelUrl;
        const height = this.echoModelHeight;
        const root = await game.Assets.instantiate(url);

        root.updateMatrixWorld(true);
        const box = new THREE.Box3();
        root.traverse((child) => {
            if (child.isSkinnedMesh) {
                child.geometry.computeBoundingBox();
                box.union(child.geometry.boundingBox.clone().applyMatrix4(child.matrixWorld));
            }
        });
        if (box.isEmpty()) box.setFromObject(root);
        const rawHeight = box.getSize(new THREE.Vector3()).y || 1;
        root.scale.setScalar(height / rawHeight);

        // Recolor with bright emissive blue & transparent spectral material
        this._npcMaterials = [];
        root.traverse((child) => {
            if (child.isMesh) {
                const ghostMat = new THREE.MeshStandardMaterial({
                    color: 0xeef6ff,
                    emissive: 0xdbeafe,
                    emissiveIntensity: 1.2,
                    roughness: 0.25,
                    metalness: 0.15,
                    transparent: true,
                    opacity: 0.0,
                    depthWrite: false,
                });
                child.material = ghostMat;
                child.castShadow = false;
                child.receiveShadow = false;
                this._npcMaterials.push(ghostMat);
            }
        });

        const npc = new ModelObject(root);
        npc.canCollide = false;
        npc.tags.push("npc");
        npc.collisionBlacklistTags.push("camera", "player", "enemy");
        npc.bodyType = "kinematicPosition";
        npc.setAnimations(await game.Assets.getAnimations(url));

        const npcPos = this.position.clone().add(new THREE.Vector3(1.15, 0, -0.35));
        this._npcPos = npcPos;
        this._npcBaseYaw = -Math.PI * 0.68;
        this._npcCurrentYaw = this._npcBaseYaw;
        npc.setPosition(npcPos.x, npcPos.y, npcPos.z);
        // Face slightly inward toward the Memory Echo & player approach
        npc.setRotation(0, this._npcBaseYaw, 0);

        this.scene.addObject(npc);
        npc.play("Idle");
        root.visible = this.present && this.activated; // AIMOD: hidden until the echo is there
        this.echoNpc = npc;
    }

    static async spawn(scene, position = new THREE.Vector3(0, 0, 5.5), screenBanner = null, options = {}) {
        const echo = new MemoryEcho(scene, position, screenBanner, options);
        if (echo.echoModelUrl) await echo._spawnEchoNpc(); // AIMOD
        // AIGEN: no fog on the echo (see RestFog.js). Its materials are its own, and update() changes them, so no copies
        for (const root of echo._clearParts()) root.traverse((part) => { if (part.material) part.material.fog = false; });
        if (MAP.isV2) for (const root of echo._clearParts()) fadeWithDistance(root, NPC_FADE, true); // AIGEN: prompt: objects get see-through far away
        if (echo.present && echo.activated && echo.motes) { // AIMOD: + present
            echo.motes.emitting = true;
        }
        return echo;
    }

    getFastTravelDestinations() {
        if (Array.isArray(MemoryEcho.travelRegistry)) {
            return MemoryEcho.travelRegistry.filter((entry) => entry && entry.id !== this.id && entry.activated);
        }
        const all = this.scene?.memoryEchoes ?? [];
        return all.filter((e) => e && e !== this && e.activated);
    }

    activate(player) {
        if (this.activated || this._activating) return;
        this._activating = true;
        this._activatingTimer = 1.6;
        this._activatingPlayer = player;
        this.screenBanner?.hideInteractionPrompt();
        this._playPrayAnimation(player);
    }

    _completeActivation() {
        this._activating = false;
        this.activated = true;
        if (Array.isArray(MemoryEcho.travelRegistry)) {
            const entry = MemoryEcho.travelRegistry.find((e) => e.id === this.id);
            if (entry) entry.activated = true;
        }
        this.motes.emitting = true;
        this.motes.burst(32);
        playSfx("echoActivate", { at: this.position }); // AIGEN: as the echo lights up
        if (this.echoNpc?.root) {
            this.echoNpc.root.visible = true;
        }
        if (this._activatingPlayer) {
            // Save checkpoint without resting/resetting enemies or vitals
            this._activatingPlayer.respawnPoint = this.restPoint.clone();
            this._activatingPlayer = null;
        }
    }

    _setEquippedHandMeshesVisible(player, visible) {
        const eq = player?.inventory?.equipment;
        if (!eq) return;
        for (const slot of ["rightHand", "leftHand"]) {
            const attached = eq[slot]?._attachedObject;
            if (attached) {
                attached.visible = visible && !(slot === "leftHand" && player?.isTwoHanding);
            }
        }
    }

    _playPrayAnimation(player) {
        if (!player?.model || !player.model.hasAnimation?.("Pray")) return;
        this._praying = true;
        const pPos = player.model.getPosition();
        const yaw = Math.atan2(this.position.x - pPos.x, this.position.z - pPos.z);
        if (player.controls) {
            player.controls.facingYaw = yaw;
            player.controls.combat?.cancelAttack();
        }
        player.model.setRotation(0, yaw, 0);
        player.model.stopAllOverlays(0.08);
        player.invulnerable = true;
        player.setActState(ACT_STATES.IDLE);
        player.setState(PLAYER_STATES.BONFIRE_REST);
        this._setEquippedHandMeshesVisible(player, false);
        player.model.playOnce("Pray", 0.18, () => {
            this._praying = false;
            player.invulnerable = false;
            this._setEquippedHandMeshesVisible(player, true);
            if (player.state === PLAYER_STATES.BONFIRE_REST) {
                player.setState(STATES.IDLE);
            }
        });
    }

    rest(player) {
        if (!player || player.state === STATES.DEAD || this._resting || this._activating || this._isEnemyNear()) return; // AIMOD

        player.health = player.stats.maxHealth;
        player.stamina = player.stats.maxStamina;
        player.staminaExhausted = false;
        player.staminaRegenDelay = 0;
        player.poise = player.stats.maxPoise ?? 30;
        player.actState = ACT_STATES.IDLE;
        player.respawnPoint = this.restPoint.clone();
        player.inventory?.refillBonfireItems?.();
        Bolt.clearAll(this.scene); // AIGEN

        // AIMOD: prompt: fog covers the map as he starts resting; the enemies come back while it is thickest
        const resetEnemies = () => {
            for (const enemy of this.scene.enemies ?? []) enemy.resetToSpawn?.();
        };
        if (this.scene.restFog) {
            this.scene.restFog.start({ player: player.model.root, echo: this.position, clear: this._clearParts(), onPeak: resetEnemies }); // AIMOD
        }
        else resetEnemies();

        this.motes.burst(24);
        this.screenBanner?.hideInteractionPrompt();
        this._playRestAnimation(player);
        playSfx("echoRestStart"); // AIMOD
        playSfx("getUp", { delay: 0.1 }); // AIGEN: his clothes as he sits down
    }

    // AIGEN: prompt: only the player and the echo can be seen in the resting fog
    _clearParts() {
        return [this.group, this.echoNpc?.root, this.motes?.root].filter(Boolean);
    }

    // AIGEN
    _isEnemyNear() {
        return (this.scene.enemies ?? []).some((enemy) => {
            if (enemy.isDead || enemy.present === false || enemy.dormant || !enemy.model) return false;
            const pos = enemy.model.getPosition();
            return Math.abs(pos.y - this.position.y) < ENEMY_NEAR_HEIGHT
                && Math.hypot(pos.x - this.position.x, pos.z - this.position.z) < ENEMY_NEAR;
        });
    }

    _playRestAnimation(player) {
        if (!player?.model || !player.model.hasAnimation?.("Rest_Down")) return;
        this._resting = true;
        const pPos = player.model.getPosition();
        stopSfx(this._restLoop); 
        this._restLoop = playSfx("echoRestLoop", { loop: true }); 
        const yaw = Math.atan2(this.position.x - pPos.x, this.position.z - pPos.z);
        if (player.controls) {
            player.controls.facingYaw = yaw;
            player.controls.combat?.cancelAttack();
        }
        player.model.setRotation(0, yaw, 0);
        player.model.stopAllOverlays(0.08);
        player.invulnerable = true; // AIMOD: i-frames while resting; must come after cancelAttack(), which clears them
        player.setActState(ACT_STATES.IDLE);
        player.setState(PLAYER_STATES.BONFIRE_REST);
        this._setEquippedHandMeshesVisible(player, false);
        player.model.playOnce("Rest_Down", 0.18, () => {
            if (!this._resting) return;
            player.model.play("Rest_Loop", 0.08);
        });
        // AIMOD: the menu waits for the fog. No input and no system menu until then
        pushInputContext(INPUT_CONTEXTS.CUTSCENE);
        this._menuTimer = REST_MENU_AT;
        this._openRestMenu = () => {
            popInputContext();
            if (!this._resting) return;
            if (this.screenBanner?.showRestMenu) {
                this.screenBanner.showRestMenu({
                    title: this.name,
                    destinations: this.getFastTravelDestinations(),
                    onTravel: (targetEcho) => this.fastTravelTo(targetEcho, player),
                    onLeave: () => this._standUpFromRest(player),
                });
            } else {
                this._standUpFromRest(player);
            }
        };
    }

    fastTravelTo(targetEcho, player) {
        if (!targetEcho || !player?.model) {
            this._standUpFromRest(player);
            return;
        }
        this._travelState = {
            targetEcho,
            player,
            timer: TRAVEL_FADE + TRAVEL_BLACK_HOLD, // AIMOD: was 0.45; the screen is fully black and the sound over before the loading screen
        };
        playSfx("fastTravel"); // AIGEN: rises while the screen fades to black
        fadeSfx(this._restLoop, TRAVEL_FADE); // AIGEN: no sudden cut when it stops
        this.screenBanner?.setFadeBlack(true);
    }

    _completeFastTravel() {
        const state = this._travelState;
        this._travelState = null;
        if (!state) return;
        const { targetEcho: targetDest, player } = state;
        stopSfx(this._restLoop);
        this._restLoop = null;

        // Cross-scene fast travel (e.g. Greybox -> World F05 or World -> Greybox)
        if (targetDest?.sceneName && targetDest.sceneName !== this.scene?.name && typeof MemoryEcho.onSceneTravel === "function") {
            this._resting = false;
            MemoryEcho.onSceneTravel(targetDest.sceneName, targetDest.id);
            return;
        }

        const targetEcho = (targetDest instanceof MemoryEcho)
            ? targetDest
            : (this.scene?.memoryEchoes ?? []).find((e) => e.id === targetDest?.id);
        if (!targetEcho) {
            this._standUpFromRest(player);
            this.screenBanner?.setFadeBlack(false);
            return;
        }

        showLoadingScreen(); // AIGEN
        const dest = targetEcho.restPoint.clone();
        player.model.setPosition(dest.x, dest.y + 0.35, dest.z);
        player.respawnPoint = dest.clone();
        player.health = player.stats.maxHealth;
        player.stamina = player.stats.maxStamina;
        player.staminaExhausted = false;
        player.staminaRegenDelay = 0;
        player.poise = player.stats.maxPoise ?? 30;
        player.inventory?.refillBonfireItems?.();
        Bolt.clearAll(this.scene); // AIGEN

        if (Array.isArray(this.scene.enemies)) {
            for (const enemy of this.scene.enemies) {
                enemy.resetToSpawn?.();
            }
        }

        this._resting = false;
        targetEcho.arrive(player); // AIMOD: rests there behind the loading screen, then gets up
        targetEcho.motes?.burst(24);
        this.screenBanner?.setFadeBlack(false);
    }

    /** AIGEN
     * prompt: after fast travel and death, the loading screen gives way to a fade in from black while the player gets up from resting
     * The caller has shown the loading screen and put the player at restPoint. He can't act or be hurt until he stands.
     */
    arrive(player) {
        if (!player?.model) return;
        const controls = player.controls;
        controls?.combat?.cancelAttack(); // before the i-frames, which it clears
        if (player.model.hasAnimation?.("Rest_Loop")) {
            const yaw = Math.atan2(this.position.x - this.restPoint.x, this.position.z - this.restPoint.z);
            if (controls) controls.facingYaw = yaw;
            player.model.setRotation(0, yaw, 0);
            player.model.stopAllOverlays(0);
            this._resting = true;
            player.invulnerable = true;
            player.setActState(ACT_STATES.IDLE);
            player.setState(PLAYER_STATES.BONFIRE_REST);
            this._setEquippedHandMeshesVisible(player, false);
            player.model.play("Rest_Loop", 0.05);
        }
        controls?.cameraController?.setLockTarget?.(null);
        controls?.cameraController?.snapBehindTarget?.();

        pushInputContext(INPUT_CONTEXTS.CUTSCENE); // no input and no system menu behind the loading screen
        revealFromLoading(() => {
            popInputContext();
            if (this._resting) this._standUpFromRest(player);
        });
    }

    _standUpFromRest(player) {
        fadeOutSfx(this._restLoop, 0.8); // AIMOD
        this._restLoop = null;
        playRestStand(); // AIMOD
        if (!player?.model || !player.model.hasAnimation?.("Rest_Up")) {
            this._resting = false;
            if (player) player.invulnerable = false; // AIMOD: end rest i-frames (no Rest_Up clip)
            this._setEquippedHandMeshesVisible(player, true);
            if (player?.state === PLAYER_STATES.BONFIRE_REST) {
                player.setState(STATES.IDLE);
            }
            return;
        }
        player.model.playOnce("Rest_Up", 0.12, () => {
            this._resting = false;
            player.invulnerable = false; // AIMOD: end rest i-frames once standing
            this._setEquippedHandMeshesVisible(player, true);
            if (player.state === PLAYER_STATES.BONFIRE_REST) {
                player.setState(STATES.IDLE);
            }
        });
    }

    update(dt, player, isTarget = true) {
        this._time += dt;
        const usable = this._updateAppearing(dt, player); // AIGEN
        if (!this.present) return;
        if (this._activating) {
            this._activatingTimer -= dt;
            if (this._activatingTimer <= 0) {
                this._completeActivation();
            }
        }
        const targetBlend = this.activated ? 1.0 : 0.0;
        this._activationBlend += (targetBlend - this._activationBlend) * Math.min(1, dt * 3.5);
        const b = this._activationBlend;

        this._hoverPhase += dt * (1.2 + b * 1.4);
        const hoverY = 1.05 + Math.sin(this._hoverPhase) * (0.03 + b * 0.06);
        if (this.echoCore) {
            this.echoCore.position.y = hoverY;
            this.echoCore.rotation.y += dt * (0.25 + b * 0.8);
        }
        if (this.echoRing) {
            this.echoRing.position.y = hoverY;
            this.echoRing.rotation.z -= dt * (0.2 + b * 0.6);
        }
        if (this._echoMat) {
            this._echoMat.emissiveIntensity = 0.2 + b * 1.5;
            this._echoMat.opacity = 0.4 + b * 0.52;
        }
        if (this._ringMat) {
            this._ringMat.emissiveIntensity = 0.15 + b * 0.85;
            this._ringMat.opacity = 0.35 + b * 0.55;
        }
        if (this.light) {
            const flicker = Math.sin(this._time * 4.5) * 0.3 * b;
            this.light.intensity = (0.35 + b * 2.45 + flicker) * this._appeared; // AIMOD
            if (MAP.isV2) this.light.intensity *= solidAt(this.position); // AIGEN: its light fades with it
        }

        // Smoothly fade in the spectral blue Echo NPC when activated
        if (this._npcMaterials.length > 0) {
            const npcOpacity = b * (0.42 + Math.sin(this._time * 3.0) * 0.04) * this._updateNpcPresence(dt, player); // AIMOD
            for (const mat of this._npcMaterials) {
                mat.opacity = npcOpacity;
                mat.emissiveIntensity = 1.3 + Math.sin(this._time * 3.0) * 0.25;
            }
        }

        const pPos = player?.model ? player.model.getPosition() : null;
        const dx = pPos ? pPos.x - this.position.x : 0;
        const dz = pPos ? pPos.z - this.position.z : 0;
        const inRange = Boolean(pPos) && (dx * dx + dz * dz <= this.interactRadius * this.interactRadius);
        this._inRange = inRange;

        // AIGEN
        if (this._openRestMenu) {
            this._menuTimer -= dt;
            if (this._menuTimer <= 0) {
                const open = this._openRestMenu;
                this._openRestMenu = null;
                open();
            }
            return;
        }

        if (this._travelState) {
            this._travelState.timer -= dt;
            if (this._travelState.timer <= 0) {
                this._completeFastTravel();
            }
            return;
        }

        if (this._activating || this._praying || this._resting || !pPos || player.state === STATES.DEAD || !game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY)) {
            if (this._showingPrompt) {
                this._showingPrompt = false;
                this.screenBanner?.hideInteractionPrompt();
            }
            return;
        }

        if (usable && inRange && isTarget) { // AIMOD: only the chosen interactable prompts and reacts
            const key = actionPrompt("interact"); // AIGEN: follows the key binding
            const action = this.activated ? "Rest at Memory Echo" : "Activate Memory Echo";
            const blocked = this.activated && this._isEnemyNear(); // AIGEN
            this._showingPrompt = true;
            this.screenBanner?.showInteractionPrompt(blocked ? "Cannot rest while an enemy is near" : `${key} ${action}`); // AIMOD
            if (game.Input.isActionPressed("interact", INPUT_CONTEXTS.GAMEPLAY)) {
                if (!this.activated) {
                    this.activate(player);
                } else if (blocked) { // AIGEN
                    playSfx("uiError");
                } else {
                    this.rest(player);
                }
            }
        } else if (this._showingPrompt) {
            this._showingPrompt = false;
            this.screenBanner?.hideInteractionPrompt();
        }
    }

    /** AIGEN
     * prompt: Geron disappears from his echo after his Reminiscence Echo is released
     * Already gone when the scene loads after the release.
     */
    _updateNpcPresence(dt, player) {
        if (!this.leavesAfter) return 1;
        const released = Boolean(player?.releasedEchoes?.includes(this.leavesAfter));
        if (this._npcPresence === null) this._npcPresence = released ? 0 : 1;
        else if (released) this._npcPresence = Math.max(0, this._npcPresence - dt / LEAVE_TIME);
        if (this._npcPresence === 0 && this.echoNpc?.root) this.echoNpc.root.visible = false;
        return this._npcPresence;
    }

    /** AIGEN: smoothly turn only the Echo NPC's Head bone toward the player when in range (post-mixer) */
    updateHeadLookAt(dt, player) {
        const npc = this.echoNpc;
        if (!npc?.root || !this.activated) return;

        if (!this._npcHeadBone) {
            this._npcHeadBone = npc.root.getObjectByName("Head") ?? null;
            if (!this._npcHeadBone) {
                npc.root.traverse((obj) => {
                    if (!this._npcHeadBone && obj.isBone && obj.name.toLowerCase().includes("head")) {
                        this._npcHeadBone = obj;
                    }
                });
            }
        }
        if (!this._npcHeadBone) return;

        if (this._npcHasHeadQuatHistory && this._npcHeadBone.quaternion.equals(this._npcLastOutputHeadQuat)) {
            this._npcHeadBone.quaternion.copy(this._npcLastBaseHeadQuat);
        } else {
            this._npcLastBaseHeadQuat.copy(this._npcHeadBone.quaternion);
        }

        let desiredYaw = 0;
        if (this._inRange && player?.model && player.state !== STATES.DEAD && this._npcPos) {
            const pPos = player.model.getPosition();
            const lookYaw = Math.atan2(pPos.x - this._npcPos.x, pPos.z - this._npcPos.z);
            const rel = Math.atan2(Math.sin(lookYaw - this._npcBaseYaw), Math.cos(lookYaw - this._npcBaseYaw));
            const maxTurn = Math.PI * 0.45;
            desiredYaw = Math.max(-maxTurn, Math.min(maxTurn, rel));
        }

        this._npcHeadYaw += (desiredYaw - this._npcHeadYaw) * (1 - Math.exp(-10 * dt));
        if (Math.abs(this._npcHeadYaw) > 0.001) {
            this._npcHeadQuat.setFromAxisAngle(this._npcUpAxis, this._npcHeadYaw);
            this._npcHeadBone.quaternion.premultiply(this._npcHeadQuat);
        }

        this._npcLastOutputHeadQuat.copy(this._npcHeadBone.quaternion);
        this._npcHasHeadQuatHistory = true;
    }
}
