/** AIGEN
 * prompt: create MainLoop.js to orchestrate scene creation, player spawning, camera controller, and per-frame updates
 */
import playerConfig from "../../config/player/config.json";
import Player from "../../entities/Player/Player.js";
import { STATES } from "../../entities/Character.js";
import Enemy from "../../entities/Enemy.js";
import hollowKnightConfig from "../../data/enemies/hollow_knight.js";
import { createTargetDummy } from "../../entities/TargetDummy.js";
import { HurtboxRegistry } from "../../combat/HurtboxRig.js";
import PlayerHUD from "../../ui/hud/PlayerHUD.js";
import EnemyHPBar from "../../ui/hud/EnemyHPBar.js";
import SystemMenu from "../../ui/menu/SystemMenu.js";
import { createGreyboxScene } from "../../scenes/GreyboxScene.js";
import { Vector3 } from "../../../Engine/Util/Math.js";
import CameraController from "../camera/CameraController.js";
import { game, INPUT_CONTEXTS, setInputContext } from "../Game.js";
import { hideLoadingScreen, loadAssets, showLoadingScreen } from "./Loading.js";

export let player = null;
export let playerHUD = null;
export let enemyHPBar = null;
export let systemMenu = null;
export let cameraController = null;
export let activeScene = null;

export async function startMainLoop(sceneName = "greybox") {
    showLoadingScreen("Loading...");
    await loadAssets([playerConfig.model.url]);

    const scene = createGreyboxScene();
    activeScene = scene;
    game.Scene.addScene(scene);

    player = await Player.spawn(scene, Vector3(0, 0.2, 0));
    const targetDummy = await createTargetDummy(scene, Vector3(-2.8, 0.2, -4.5));
    const hollowKnight = await Enemy.spawn(scene, Vector3(2.8, 0.2, -5.5), hollowKnightConfig);
    playerHUD = new PlayerHUD(player);
    enemyHPBar = new EnemyHPBar(player);
    cameraController = new CameraController(scene.camera, player.model);
    player.setCameraController(cameraController);
    systemMenu = new SystemMenu(player, cameraController);

    const spawnPoint = Vector3(0, 0.2, 0);
    let playerRespawnTimer = 0;

    scene.bindToUpdate((dt) => {
        if (game.Input.isKeyPressed("]", "any")) {
            game.Debug.toggle();
        }
        if (game.Input.isKeyPressed("l", "any")) {
            game.Input.setCursorLocked(!game.Input.cursorLocked);
            game.UIManager.setCursorVisible(!game.UIManager.cursorVisible);
        }

        systemMenu.update(dt);
        if (game.hitstopTimer > 0) {
            game.hitstopTimer = Math.max(0, game.hitstopTimer - dt);
            return;
        }
        player.controls.update(dt);
        hollowKnight.update(dt, player);

        // Temporary Phase 1-3 auto-respawn when player dies (upgraded to YOU DIED + Bonfire in Phase 4)
        if (player.state === STATES.DEAD) {
            if (playerRespawnTimer <= 0) {
                playerRespawnTimer = 3.0;
            } else {
                playerRespawnTimer -= dt;
                if (playerRespawnTimer <= 0) {
                    player.respawn(spawnPoint);
                    hollowKnight.resetToSpawn();
                }
            }
        } else {
            playerRespawnTimer = 0;
        }
    });

    game.renderCallbacks.push((dt) => {
        player.hurtAnimator?.update(dt);
        targetDummy?.hurtAnimator?.update(dt);
        hollowKnight?.hurtAnimator?.update(dt);
        hollowKnight?.ai?.updateHeadLookAt(dt, player);
        player.controls.updateHeadLookAt(dt);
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
