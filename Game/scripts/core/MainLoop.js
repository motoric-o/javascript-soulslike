/** AIGEN
 * prompt: create MainLoop.js to orchestrate scene creation, player spawning, camera controller, and per-frame updates
 */
import playerConfig from "../../config/player/config.json";
import Player from "../../entities/Player/Player.js";
import { STATES } from "../../entities/Character.js";
import MemoryEcho from "../../entities/MemoryEcho.js";
import Enemy from "../../entities/Enemy.js";
import hollowKnightConfig from "../../data/enemies/hollow_knight.js";
import { createTargetDummy } from "../../entities/TargetDummy.js";
import { HurtboxRegistry } from "../../combat/HurtboxRig.js";
import PlayerHUD from "../../ui/hud/PlayerHUD.js";
import EnemyHPBar from "../../ui/hud/EnemyHPBar.js";
import ScreenBanner from "../../ui/hud/ScreenBanner.js";
import SystemMenu from "../../ui/menu/SystemMenu.js";
import { createGreyboxScene } from "../../scenes/GreyboxScene.js";
import { Vector3 } from "../../../Engine/Util/Math.js";
import CameraController from "../camera/CameraController.js";
import { game, INPUT_CONTEXTS, setInputContext } from "../Game.js";
import { hideLoadingScreen, loadAssets, showLoadingScreen } from "./Loading.js";

export let player = null;
export let playerHUD = null;
export let enemyHPBar = null;
export let screenBanner = null;
export let systemMenu = null;
export let cameraController = null;
export let activeScene = null;

export async function startMainLoop(sceneName = "greybox") {
    showLoadingScreen("Loading...");
    await loadAssets([playerConfig.model.url]);

    const scene = createGreyboxScene();
    activeScene = scene;
    game.Scene.addScene(scene);

    player = await Player.spawn(scene, Vector3(0, 0.2, 2.5));
    player.respawnPoint = Vector3(0, 0.2, 2.5);
    const targetDummy = await createTargetDummy(scene, Vector3(-2.8, 0.2, -4.5));
    const hollowKnight = await Enemy.spawn(scene, Vector3(2.8, 0.2, -9.5), hollowKnightConfig);
    // Guard Knight ("Remnant") dummy: same model/height/groundOffset as the Hollow Knight enemy, for testing
    const remnantDummy = await createTargetDummy(scene, Vector3(-5.6, 0.2, -6.5), {
        name: "RemnantDummy",
        url: hollowKnightConfig.modelUrl,
        height: hollowKnightConfig.height,
        colliderRadius: hollowKnightConfig.colliderRadius,
        groundOffset: hollowKnightConfig.groundOffset,
        tint: null,
    });
    playerHUD = new PlayerHUD(player);
    enemyHPBar = new EnemyHPBar(player);
    screenBanner = new ScreenBanner();
    const memoryEcho = await MemoryEcho.spawn(scene, Vector3(0, 0, 5.5), screenBanner);
    player.respawnPoint = memoryEcho.restPoint.clone();
    cameraController = new CameraController(scene.camera, player.model);
    player.setCameraController(cameraController);
    systemMenu = new SystemMenu(player, cameraController);

    let deathFlowActive = false;
    let deathTimer = 0;

    scene.bindToUpdate((dt) => {
        if (game.Input.isKeyPressed("]", "any")) {
            game.Debug.toggle();
        }
        // Debug: K toggles floor-clip camera (no collision, can go under the floor) + see-through ground
        if (game.Input.isKeyPressed("k", "any")) {
            const on = !cameraController.floorClip;
            cameraController.floorClip = on;
            const mat = scene.groundMesh?.material;
            if (mat) {
                mat.transparent = on;
                mat.opacity = on ? 0.3 : 1;
                mat.depthWrite = !on;
                mat.needsUpdate = true;
            }
            console.log(`[Camera] Floor clip ${on ? "ON" : "OFF"}`);
        }
        if (game.Input.isKeyPressed("l", "any")) {
            game.Input.setCursorLocked(!game.Input.cursorLocked);
            game.UIManager.setCursorVisible(!game.UIManager.cursorVisible);
        }

        screenBanner.update(dt);
        systemMenu.update(dt);
        if (game.hitstopTimer > 0) {
            game.hitstopTimer = Math.max(0, game.hitstopTimer - dt);
            return;
        }
        player.controls.update(dt);
        hollowKnight.update(dt, player);
        memoryEcho.update(dt, player);

        // Souls-like "YOU DIED" -> fade to black -> Memory Echo respawn & full enemy reset
        if (player.state === STATES.DEAD) {
            if (!deathFlowActive) {
                deathFlowActive = true;
                deathTimer = 2.8;
                cameraController.setLockTarget(null);
                screenBanner.hideInteractionPrompt();
                screenBanner.showBanner("YOU DIED", "death", 2.5);
            } else {
                deathTimer -= dt;
                if (deathTimer <= 0.95) {
                    screenBanner.setFadeBlack(true);
                }
                if (deathTimer <= 0) {
                    deathFlowActive = false;
                    player.respawn();
                    if (Array.isArray(scene.enemies)) {
                        for (const enemy of scene.enemies) {
                            enemy.resetToSpawn?.();
                        }
                    }
                    cameraController.smoothedPivot = null;
                    cameraController.resetBehindTarget();
                    screenBanner.setFadeBlack(false);
                }
            }
        }
    });

    game.renderCallbacks.push((dt) => {
        player.hurtAnimator?.update(dt);
        targetDummy?.hurtAnimator?.update(dt);
        remnantDummy?.hurtAnimator?.update(dt);
        hollowKnight?.hurtAnimator?.update(dt);
        hollowKnight?.ai?.updateHeadLookAt(dt, player);
        memoryEcho.updateHeadLookAt(dt, player);
        player.controls.updateHeadLookAt(dt);
        player.controls.updateSwordCarryPose(dt);
        HurtboxRegistry.updateDebug(dt);
        if (game.Debug.enabled) {
            const parryActive = Boolean(player.controls?.combat?.isParryActive?.());
            const status = parryActive
                ? `PARRY: ACTIVE | State: ${player.state}`
                : `I-FRAMES: ${player.invulnerable ? "ACTIVE" : "off"} | State: ${player.state}`;
            game.Debug.setStatus(status, Boolean(player.invulnerable || parryActive));
        }
        cameraController.update(dt);
        playerHUD?.update(dt);
        enemyHPBar?.update(dt);
    });

    setInputContext(INPUT_CONTEXTS.GAMEPLAY);
    game.Scene.enterScene(scene.name, game);
    hideLoadingScreen();

    // Lock cursor on canvas click during gameplay so mouse-look works without holding any button
    game.renderer.domElement.addEventListener("click", () => {
        if (game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY) && !game.Input.cursorLocked) {
            game.Input.setCursorLocked(true);
            game.UIManager.setCursorVisible(false);
        }
    });
}
