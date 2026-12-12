/** AIGEN
 * prompt: create MainLoop.js to orchestrate scene creation, player spawning, camera controller, and per-frame updates
 */
import playerConfig from "../../config/player/config.json";
import Player from "../../entities/Player/Player.js";
import { createTargetDummy } from "../../entities/TargetDummy.js";
import { HurtboxRegistry } from "../../combat/HurtboxRig.js";
import PlayerHUD from "../../ui/hud/PlayerHUD.js";
import SystemMenu from "../../ui/menu/SystemMenu.js";
import { createGreyboxScene } from "../../scenes/GreyboxScene.js";
import { Vector3 } from "../../../Engine/Util/Math.js";
import CameraController from "../camera/CameraController.js";
import { game, INPUT_CONTEXTS, setInputContext } from "../Game.js";
import { hideLoadingScreen, loadAssets, showLoadingScreen } from "./Loading.js";

export let player = null;
export let playerHUD = null;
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
    const targetDummies = [
        await createTargetDummy(scene, Vector3(-2.4, 0.2, -4.5)),
        await createTargetDummy(scene, Vector3(2.8, 0.2, -5.5)),
    ];
    playerHUD = new PlayerHUD(player);
    cameraController = new CameraController(scene.camera, player.model);
    player.setCameraController(cameraController);
    systemMenu = new SystemMenu(player, cameraController);

    scene.bindToUpdate((dt) => {
        if (game.Input.isKeyPressed("]", "any")) {
            game.Debug.toggle();
        }
        if (game.Input.isKeyPressed("l", "any")) {
            game.Input.setCursorLocked(!game.Input.cursorLocked);
            game.UIManager.setCursorVisible(!game.UIManager.cursorVisible);
        }

        systemMenu.update(dt);
        player.controls.update(dt);
    });

    game.renderCallbacks.push((dt) => {
        player.hurtAnimator?.update(dt);
        for (const d of targetDummies) {
            d.hurtAnimator?.update(dt);
        }
        player.controls.updateHeadLookAt(dt);
        HurtboxRegistry.updateDebug(dt);
        cameraController.update(dt);
        playerHUD?.update(dt);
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
