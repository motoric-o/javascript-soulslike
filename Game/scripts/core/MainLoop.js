/** AIGEN
 * prompt: create MainLoop.js to orchestrate scene creation, player spawning, camera controller, and per-frame updates
 */
import playerConfig from "../../config/player/config.json";
import Player from "../../entities/Player/Player.js";
import { STATES } from "../../entities/Character.js";
import MemoryEcho from "../../entities/MemoryEcho.js";
import BlacksmithNPC from "../../entities/BlacksmithNPC.js";
import SpiritNPC from "../../entities/SpiritNPC.js"; // AIGEN
import Enemy from "../../entities/Enemy.js";
import LootOrb from "../../entities/LootOrb.js";
import EnemyGroupCoordinator from "../../entities/EnemyGroupCoordinator.js";
import EnemyNavigator from "../../entities/EnemyNavigator.js"; // AIGEN: shared path-search budget
import hollowKnightConfig from "../../data/enemies/hollow_knight.js";
import remnantKnightConfig from "../../data/enemies/remnant_knight.js"; // AIGEN
import { ENEMY_CONFIGS } from "../../data/enemies/index.js"; // AIGEN: enemy types by id
import geronBoss from "../../data/bosses/geron.js"; // AIGEN: greybox boss fight
import finalBoss from "../../data/bosses/final_boss.js"; // AIGEN: greybox final boss
import BossEncounter from "../../entities/BossEncounter.js"; // AIGEN
import { createTargetDummy } from "../../entities/TargetDummy.js";
import { HurtboxRegistry } from "../../combat/HurtboxRig.js";
import Bolt from "../../combat/Bolt.js"; // AIGEN
import PlayerHUD from "../../ui/hud/PlayerHUD.js";
import EnemyHPBar from "../../ui/hud/EnemyHPBar.js";
import BossHPBar from "../../ui/hud/BossHPBar.js"; // AIGEN
import EndingChoiceUI from "../../ui/menu/EndingChoiceUI.js"; // AIGEN
import FinalEcho from "../../entities/FinalEcho.js"; // AIGEN: the First Remnant's echo
import { applyProgress, collectProgress, playerSnapshot, writeProgress } from "./SaveGame.js"; // AIGEN
import { preloadEndings, startEnding } from "./Endings.js"; // AIGEN
import NpcDialogue from "../../ui/hud/NpcDialogue.js"; // AIGEN: what the camp's NPCs say before their menu
import SpokenLines from "../../ui/hud/SpokenLines.js"; // AIGEN: last words of the bosses
import ScreenBanner from "../../ui/hud/ScreenBanner.js";
import SystemMenu from "../../ui/menu/SystemMenu.js";
import WeaponReinforceUI from "../../ui/menu/WeaponReinforceUI.js";
import LevelUpUI from "../../ui/menu/LevelUpUI.js"; // AIGEN
import { BOSS_PLATFORMS, createGreyboxScene } from "../../scenes/GreyboxScene.js";
import { createWorldScene } from "../../scenes/WorldScene.js";
import { MAP, getMapPreloadUrls } from "../../maps/index.js"; // AIMOD: select active map (mvp or v2) and preload its bundles
import { createEpilogueScene, EPILOGUE_ASSETS } from "../../scenes/EpilogueScene.js"; // #AI GEN - Prompt: Verdant ending E01 epilogue diorama scene
import { spawnWorldItems } from "../../scenes/WorldItems.js";
import { spawnWorldEnemies, WORLD_ENEMY_MODELS } from "../../scenes/WorldEnemies.js"; // AIGEN
import { loadWorldNavigation } from "../../scenes/WorldNavigation.js"; // AIGEN: navmesh loading for enemy pathfinding
import { Vector3 } from "../../../Engine/Util/Math.js";
import CameraController from "../camera/CameraController.js";
import { game, INPUT_CONTEXTS, setInputContext, settings } from "../Game.js";
import { warmUpShaders } from "./ShaderWarmup.js"; // AIGEN
import { hideLoadingScreen, loadAssets, showLoadingScreen } from "./Loading.js";
import { isTitleOpen } from "./MainMenu.js"; // AIGEN
import { areCreditsOpen } from "./Endings.js"; // AIGEN
import { disposeExitedScene } from "./SceneCleanup.js"; // AIGEN
import { findNearestInteractable } from "./InteractionTarget.js"; // AIGEN
import { SafeSpotTracker, clearLostMemories, loseMemories, placeLostMemories } from "./LostMemories.js"; // AIGEN
import { setCollectedPickups, spawnWorldPickup } from "./WorldPickups.js"; // AIGEN: Reminiscence Echoes placed in the world
import { setAllEchoesAtWins, setDefeatedBosses } from "./BossProgress.js"; // AIGEN
import { updateSeeThrough } from "../../vfx/SeeThrough.js"; // AIGEN
import { setSeenCutscenes } from "./SeenCutscenes.js"; // AIGEN
import { setOpened } from "./Mechanisms.js"; // AIGEN: opened shortcut gates and doors
import { DEBUG_SPOTS } from "../../data/debugSpots.js"; // AIGEN: goTo()
import { installDebugCommands, isNoAggro } from "./DebugCommands.js"; // AIGEN: kill(), damage(), god(), and noAggro() in the browser console
import { installPerfProbe } from "./PerfProbe.js"; // AIGEN: perf() frame and render counter probe in the browser console
import { watchFights } from "./FightReport.js"; // AIGEN: a report in the console after each boss fight
import { installBossMusic, stopBossMusic } from "../../audio/BossMusic.js"; // AIGEN: boss fight music
import { stepRuntimeEmitters } from "../../vfx/ParticlePresets.js"; // AIGEN: blood, sparks and death dust made mid-game
import ArenaMemories from "../../vfx/ArenaMemories.js"; // AIGEN: the Memories floating around the final arena
import ArenaPool from "../../vfx/ArenaPool.js"; // AIGEN: the water in the final arena
import CutsceneDirector from "../../cutscenes/CutsceneDirector.js"; // AIGEN
import { BOSS_ARENAS, besideGate } from "./BossArenas.js"; // AIGEN: finalArena() and geronCourt()
import RestFog, { keepClear } from "../../vfx/RestFog.js"; // AIGEN
import { stopHums, updateHums } from "../../audio/HumLoops.js"; // AIGEN
import { playSfx, preloadSounds, resetFootsteps, stopAllSfx, updateEnemySounds, updateFootsteps } from "../../audio/SoundFX.js"; // AIGEN: combat and footstep sounds

/** AIGEN
 * prompt: the river in the ravine is deadly, the shallow streams on the walkable ground are not
 * @returns {{ min: number[], max: number[] } | null} the map's deadly water this position is in
 */
const DROWNED_DEPTH = 0.6; // metres a drowned character sinks below the surface
function deadlyWaterAt({ x, y, z }) {
    return MAP.deadlyWater?.find(({ min, max }) => y < max[1] && y > min[1] && x > min[0] && x < max[0] && z > min[2] && z < max[2]) ?? null;
}

// USER
export let player = null;
export let playerHUD = null;
export let enemyHPBar = null;
export let bossHPBar = null; // AIGEN
let spokenLines = null; // AIGEN
let npcDialogue = null; // AIGEN
let endingChoiceUI = null; // AIGEN
let finalEcho = null; // AIGEN
export let screenBanner = null;
export let systemMenu = null;
export let reinforceUI = null;
export let levelUpUI = null; // AIGEN
export let cameraController = null;
export let activeScene = null;
export let enemyCoordinator = null;

let _activeRenderCallback = null;
let _canvasClickBound = false;
let _canSave = false; // AIGEN: only while a scene is fully loaded
let _loopGeneration = 0;

// AIMOD: prompt: fast travel names without the codes of the map; the echoes below take their names from here
export const MEMORY_ECHO_DESTINATIONS = [
    { id: "greybox_echo", name: "Training Grounds (Greybox)", sceneName: "greybox", activated: false },
    // AIGEN: the greybox boss platforms, open from the start on the dev server
    { id: "greybox_geron", name: "Boss Test: Geron", sceneName: "greybox", activated: import.meta.env.DEV },
    { id: "greybox_final_boss", name: "Boss Test: The King", sceneName: "greybox", activated: import.meta.env.DEV },
    { id: "rest_f05", name: "Forest Camp", sceneName: "world", markerName: "REST_MEMORY_ECHO_F05", activated: true },
    // AIGEN: prompt: a checkpoint beside the ravine bridge of the new map; open from the start on the dev server
    ...(MAP.id === "v2" ? [{ id: "rest_bridge", name: "Ravine Bridge", sceneName: "world", markerName: "REST_BRIDGE", activated: import.meta.env.DEV }] : []),
    { id: "rest_s2", name: "Castle Postern", sceneName: "world", activated: false }, // AIGEN: outside the shortcut door from the forest to the town
    { id: "rest_c05", name: "Geron's Court", sceneName: "world", markerName: "REST_MEMORY_ECHO_C05", activated: false },
    { id: "rest_l05", name: "Guard Hall", sceneName: "world", markerName: "REST_MEMORY_ECHO_L05", activated: import.meta.env.DEV }, // AIMOD: already active on the dev server so the Lower Kingdom and final arena lighting can be checked; still dormant in builds
    { id: "rest_t02", name: "Main Chamber", sceneName: "world", activated: false }, // AIGEN: in the final arena
];

/** AIGEN
 * prompt: another Memory Echo outside the shortcut door between the forest and the town (GATE_S2)
 * The map has no marker for it. This is the flat ground west of the door, clear of its wings when they swing open.
 */
const POSTERN_ECHO_POSITION = Vector3(148, -14, 60);

/** AIGEN
 * prompt 1: the level-up Spirit stands close to the camp's echo
 * prompt 2: to the right of the echo and a bit farther, so they don't overlap
 */
const CAMP_SPIRIT_POSITION = Vector3(5.9, 0.07, -7.9);

// AIGEN: in view from the door, past its pillars and outside the pool where the First Remnant's echo waits. The map has no marker for it
const ARENA_ECHO_POSITION = Vector3(215.5, -52, -121);

// AIGEN: the echoes a new game starts with
const FIRST_ECHOES = new Set(MEMORY_ECHO_DESTINATIONS.filter((e) => e.activated).map((e) => e.id));

/** AIGEN
 * prompt: after returning to the title, New Game starts from nothing
 * Everything that outlives a scene has to be reset here.
 */
function resetProgress() {
    setDefeatedBosses([]);
    setAllEchoesAtWins({}); // AIGEN
    setSeenCutscenes([]);
    setOpened([]); // AIGEN: a new game closes every shortcut
    setCollectedPickups([]);
    clearLostMemories();
    for (const echo of MEMORY_ECHO_DESTINATIONS) echo.activated = FIRST_ECHOES.has(echo.id);
}

// AIGEN: each boss with the echo on its platform (BOSS_PLATFORMS in GreyboxScene.js)
const GREYBOX_BOSSES = [
    { boss: geronBoss, echoId: "greybox_geron" },
    { boss: finalBoss, echoId: "greybox_final_boss" },
];

MemoryEcho.travelRegistry = MEMORY_ECHO_DESTINATIONS;
MemoryEcho.onSceneTravel = (targetSceneName, targetEchoId) => {
    startMainLoop(targetSceneName, { targetEchoId });
};

if (import.meta.env.DEV) {
    installDebugCommands(() => player, startMainLoop); // AIGEN: dev server only
    installPerfProbe(() => player); // AIGEN: dev server only
}

/** AIGEN
 * prompt: save by itself every few seconds, and when the page closes or the player returns to the title
 */
const SAVE_INTERVAL = 3; // seconds

export function saveGame() {
    if (!_canSave || isTitleOpen()) return false;
    const activated = MEMORY_ECHO_DESTINATIONS.filter((echo) => echo.activated).map((echo) => echo.id);
    return writeProgress(collectProgress(player, activeScene, activated));
}

window.addEventListener("pagehide", saveGame);

/** AIGEN
 * prompt: Continue on the title screen goes on from the saved progress
 */
export function continueGame(progress) {
    return startMainLoop(progress.scene, { progress, targetEchoId: progress.echoId, loadingScreen: false }); // AIMOD: the title already shows it
}

function cleanupActiveLoop() {
    _canSave = false; // AIGEN
    _loopGeneration += 1;
    if (_activeRenderCallback) {
        const idx = game.renderCallbacks.indexOf(_activeRenderCallback);
        if (idx !== -1) game.renderCallbacks.splice(idx, 1);
        _activeRenderCallback = null;
    }
    Bolt.clearAll(activeScene); // AIGEN
    if (player?.hurtboxRig) HurtboxRegistry.unregister(player.hurtboxRig);
    if (activeScene?.targetDummy?.hurtboxRig) HurtboxRegistry.unregister(activeScene.targetDummy.hurtboxRig);
    for (const enemy of activeScene?.enemies ?? []) {
        if (enemy?.hurtboxRig) HurtboxRegistry.unregister(enemy.hurtboxRig);
    }
    activeScene?.cutscenes?.destroy(); // AIGEN: first, so it gives the characters and the camera back
    enemyCoordinator?.clear?.();
    enemyCoordinator = null;
    playerHUD?.destroy?.();
    enemyHPBar?.destroy?.();
    bossHPBar?.destroy(); // AIGEN
    spokenLines?.destroy(); // AIGEN
    spokenLines = null;
    npcDialogue?.destroy(); // AIGEN
    npcDialogue = null;
    endingChoiceUI?.destroy();
    endingChoiceUI = null;
    finalEcho?.destroy();
    finalEcho = null;
    screenBanner?.destroy?.();
    systemMenu?.destroy?.();
    reinforceUI?.destroy?.();
    levelUpUI?.destroy?.(); // AIGEN
    playerHUD = null;
    enemyHPBar = null;
    bossHPBar = null; // AIGEN
    screenBanner = null;
    systemMenu = null;
    reinforceUI = null;
    levelUpUI = null;
}

export async function startMainLoop(sceneName = "greybox", options = {}) {
    if (import.meta.env.DEV) watchFights(() => player); // AIGEN: here because game doesn't exist yet when this file loads

    // AIGEN: before the snapshot, so boss drops still waiting for their popup travel with the player
    for (const encounter of [...(activeScene?.bossEncounters ?? [])]) encounter.destroy();

    // AIMOD: options.fresh starts a new game, so nothing travels with the player
    // AIMOD: options.progress is a saved game, which brings its own player
    const prevSnapshot = options.progress?.player ?? (player && !options.fresh ? playerSnapshot(player) : null);

    cleanupActiveLoop();
    if (options.fresh || options.progress) resetProgress(); // AIMOD: + progress
    // AIGEN
    if (options.progress) {
        applyProgress(options.progress);
        for (const echo of MEMORY_ECHO_DESTINATIONS) if (options.progress.activatedEchoes.includes(echo.id)) echo.activated = true;
    }
    if (options.loadingScreen !== false) showLoadingScreen("Loading..."); // AIMOD: the end credits cover the loading with their own black
    preloadSounds(); // AIGEN
    stopAllSfx({ keepUi: Boolean(options.progress) }); // AIMOD: no sounds carried over from the last scene, except the start sound of Continue
    stopBossMusic(); // AIGEN
    installBossMusic(); // AIGEN: once; listens to the boss events from here on
    resetFootsteps(); // AIGEN
    stopHums(); // AIGEN
    if (sceneName === "epilogue") {
        await loadAssets([
            EPILOGUE_ASSETS.visualUrl,
            EPILOGUE_ASSETS.treesUrl,
            EPILOGUE_ASSETS.orinUrl,
            EPILOGUE_ASSETS.swordUrl,
            EPILOGUE_ASSETS.shieldUrl,
        ]);
        const scene = await createEpilogueScene();
        const previousScene = activeScene;
        activeScene = scene;
        game.Scene.addScene(scene);
        setInputContext(INPUT_CONTEXTS.CUTSCENE);
        game.Input.setCursorLocked(false);
        game.UIManager.setCursorVisible(true);
        game.Scene.enterScene(scene.name, game);
        disposeExitedScene(previousScene).catch((err) => console.warn("[SceneCleanup] failed:", err));
        hideLoadingScreen();
        return scene;
    }

    const preloadUrls = [playerConfig.model.url];
    if (sceneName === "world") {
        preloadUrls.push(...getMapPreloadUrls(MAP)); // AIMOD: preload bundles for active map
        if (!MAP.isV2) preloadUrls.push(...WORLD_ENEMY_MODELS); // AIMOD: v2 enemies arrive in Phase 2
    }
    await loadAssets(preloadUrls);

    const scene = sceneName === "greybox" ? createGreyboxScene() : await createWorldScene(MAP);
    if (sceneName === "world" && !MAP.isV2) scene.nav = await loadWorldNavigation(); // AIMOD: v2 navmeshes arrive in Phase 4
    const previousScene = activeScene; // AIGEN: disposed after the new scene is entered (see SceneCleanup)
    activeScene = scene;
    game.Scene.addScene(scene);

    const markerPos = (name, fallback, yOffset = 0) => {
        const m = scene.getMarker?.(name);
        if (m?.position) {
            return Vector3(m.position[0], m.position[1] + yOffset, m.position[2]);
        }
        return fallback;
    };

    const echoEntry = (id) => MEMORY_ECHO_DESTINATIONS.find((e) => e.id === id);

    playerHUD = null;
    screenBanner = new ScreenBanner();
    reinforceUI = new WeaponReinforceUI();
    levelUpUI = new LevelUpUI(); // AIGEN
    spokenLines = new SpokenLines(); // AIGEN
    npcDialogue = new NpcDialogue(spokenLines); // AIGEN
    let spiritNpc = null;
    let blacksmithNpc = null;

    scene.restFog = new RestFog(scene); // AIGEN
    if (sceneName === "world") {
        await MemoryEcho.spawn(
            scene,
            markerPos("REST_MEMORY_ECHO_F05", Vector3(3.125, 0.0759, -8.75)),
            screenBanner,
            { id: "rest_f05", name: echoEntry("rest_f05").name, interactRadius: 1.9, activated: Boolean(echoEntry("rest_f05")?.activated), modelUrl: null } // AIMOD: smaller so it doesn't overlap the Spirit's prompt; nobody else stands here, because the level-up Spirit is this echo's person
        );
        // AIGEN: prompt: a checkpoint beside the ravine bridge of the new map
        if (echoEntry("rest_bridge")) {
            await MemoryEcho.spawn(
                scene,
                markerPos("REST_BRIDGE", Vector3(-146.31, -39.4, 46.12)),
                screenBanner,
                { id: "rest_bridge", name: echoEntry("rest_bridge").name, interactRadius: 2.5, activated: Boolean(echoEntry("rest_bridge").activated), modelUrl: "./models/Ghost1/Ghost1.glb" }
            );
        }
        // AIGEN: outside the shortcut door
        await MemoryEcho.spawn(
            scene,
            POSTERN_ECHO_POSITION,
            screenBanner,
            { id: "rest_s2", name: echoEntry("rest_s2").name, interactRadius: 2.5, activated: Boolean(echoEntry("rest_s2")?.activated), modelUrl: "./models/Ghost1/Ghost1.glb" }
        );
        await MemoryEcho.spawn(
            scene,
            markerPos("REST_MEMORY_ECHO_C05", Vector3(240.39, -12.42, -9.48)),
            screenBanner,
            { id: "rest_c05", name: echoEntry("rest_c05").name, interactRadius: 2.5, activated: Boolean(echoEntry("rest_c05")?.activated), modelUrl: "./models/Geron/Geron.glb", modelHeight: 3, appearsAfter: "geron", leavesAfter: "reminiscence_geron" } // AIMOD: only there once Geron is beaten; Geron stands here, as tall as in his fight, until his echo is released
        );
        await MemoryEcho.spawn(
            scene,
            markerPos("REST_MEMORY_ECHO_L05", Vector3(235.69, -52.005, 8.17)),
            screenBanner,
            { id: "rest_l05", name: echoEntry("rest_l05").name, interactRadius: 2.5, activated: Boolean(echoEntry("rest_l05")?.activated), modelUrl: "./models/Ghost1/Ghost1.glb" }
        );
        // AIGEN: prompt: a Memory Echo without a person in the final arena, once the First Remnant is dead
        await MemoryEcho.spawn(
            scene,
            ARENA_ECHO_POSITION,
            screenBanner,
            { id: "rest_t02", name: echoEntry("rest_t02").name, interactRadius: 2.5, activated: Boolean(echoEntry("rest_t02")?.activated), modelUrl: null, appearsAfter: "final_boss" }
        );
        blacksmithNpc = await BlacksmithNPC.spawn(
            scene,
            markerPos("INTERACT_UPGRADE_BOOTH", Vector3(8.375, 0, -16.5)),
            screenBanner,
            reinforceUI,
            { interactRadius: 2.6, yaw: -Math.PI * 0.25, dialogueUI: npcDialogue } // AIMOD: + dialogueUI
        );
        // AIGEN: the level-up Spirit in the forest camp
        spiritNpc = await SpiritNPC.spawn(
            scene,
            CAMP_SPIRIT_POSITION, // AIMOD: was the marker NPC_SPIRIT_LEVELUP
            screenBanner,
            levelUpUI,
            { yaw: -0.4, dialogueUI: npcDialogue } // AIMOD: + dialogueUI; turned a little towards the echo
        );
    } else {
        await MemoryEcho.spawn(
            scene,
            Vector3(0, 0, 5.5),
            screenBanner,
            { id: "greybox_echo", name: "Training Grounds (Greybox)", activated: Boolean(echoEntry("greybox_echo")?.activated) }
        );
        // AIGEN: one echo per boss platform, outside the boss's trigger radius
        for (const { boss, echoId } of GREYBOX_BOSSES) {
            const { x, z } = BOSS_PLATFORMS[boss.id];
            const entry = echoEntry(echoId);
            await MemoryEcho.spawn(scene, Vector3(x, 0, z + 14), screenBanner, { id: echoId, name: entry.name, activated: Boolean(entry.activated) });
        }
        // AIGEN: a Spirit for testing in the greybox
        spiritNpc = await SpiritNPC.spawn(scene, Vector3(-5, 0, 5.5), screenBanner, levelUpUI, { yaw: Math.PI * 0.75, dialogueUI: npcDialogue }); // AIMOD: + dialogueUI
    }

    const arrivalEcho = options.targetEchoId
        ? (scene.memoryEchoes ?? []).find((e) => e.id === options.targetEchoId)
        : null;
    const defaultSpawn = sceneName === "world"
        ? markerPos("SPAWN_PLAYER", Vector3(0, 0.35, 0), 0.35)
        : Vector3(0, 0.2, 2.5);
    const arena = sceneName === "world" ? BOSS_ARENAS[options.bossArena] : null; // AIGEN: finalArena() and geronCourt()
    const gate = arena ? markerPos(arena.gate, null) : null;
    const spot = sceneName === "world"
        ? (typeof options.goTo === "object" ? options.goTo : DEBUG_SPOTS[options.goTo])
        : null; // AIMOD: goTo() accepts either a spot name or { position, yaw }
    const spawnPos = gate
        ? besideGate(arena, gate)
        : spot // AIMOD: goTo() starts at its spot
            ? Vector3(...spot.position).add(Vector3(0, 0.25, 0))
            : arrivalEcho
                ? arrivalEcho.restPoint.clone().add(Vector3(0, 0.25, 0))
                : defaultSpawn;

    player = await Player.spawn(scene, spawnPos);
    keepClear(player.model.root); // AIGEN: now, so the first rest has no hitch
    scene.updateLevelCulling?.(spawnPos); // AIMOD: pass full position for MAP.depthY
    scene.updateShadowTarget?.(spawnPos); // AIGEN: correct shadow area on the very first frame
    if (prevSnapshot) {
        if (prevSnapshot.inventory) player.inventory.fromJSON(prevSnapshot.inventory);
        // AIMOD: echo lists go back before applyLevels() so max HP includes the released ones
        player.releasedEchoes = [...prevSnapshot.releasedEchoes];
        player.consumedEchoes = [...prevSnapshot.consumedEchoes];
        player.memories = prevSnapshot.memories;
        player.applyLevels(prevSnapshot.levels); // AIGEN
        player.health = player.stats.maxHealth; // AIGEN: fast travel still arrives at full HP
        if (prevSnapshot.isTwoHanding) player.setTwoHanding(true);
    } else if (sceneName === "greybox") player.grantTestKit(); // AIGEN: a new player only // AIMOD: New Game starts in the world, so only a game started in the greybox gets it
    const primaryEcho = arrivalEcho ?? scene.memoryEchoes?.[0] ?? null;
    player.respawnPoint = primaryEcho ? primaryEcho.restPoint.clone() : spawnPos.clone();

    // AIMOD: prompt: no training dummy in the forest camp, only in the greybox
    const targetDummy = sceneName !== "world" ? await createTargetDummy(scene, Vector3(-2.8, 0.2, -4.5)) : null;
    // AIGEN: Guard Knight ("Remnant") dummy, same model/height/groundOffset as the Remnant Knight enemy, for testing
    let remnantDummy = null;
    if (sceneName !== "world") {
        remnantDummy = await createTargetDummy(scene, Vector3(-5.6, 0.2, -6.5), {
            name: "RemnantDummy",
            url: remnantKnightConfig.modelUrl,
            height: remnantKnightConfig.height,
            colliderRadius: remnantKnightConfig.colliderRadius,
            groundOffset: remnantKnightConfig.groundOffset,
            tint: null,
        });
    }
    // AIGEN
    // prompt: place the new Bandit character in the greybox scene standing idle like the other dummies
    let banditDummy = null;
    if (sceneName !== "world") {
        banditDummy = await createTargetDummy(scene, Vector3(-8.4, 0.2, -6.5), {
            name: "BanditDummy",
            url: "./models/Bandit/Bandit.glb",
            height: 1.8,
            colliderRadius: 0.45,
            tint: null,
        });
    }
    // AIGEN
    // prompt: add Geron and Guard idle dummies to the greybox scene next to the Bandit
    const extraDummies = [];
    if (sceneName !== "world") {
        for (const [name, x, height] of [["GeronDummy", -11.2, 2.8], ["GuardDummy", -14.0, 1.8]]) {
            extraDummies.push(await createTargetDummy(scene, Vector3(x, 0.2, -6.5), {
                name,
                url: `./models/${name.replace("Dummy", "")}/${name.replace("Dummy", "")}.glb`,
                height, // AIMOD: per-model height (Geron 2.8m)
                colliderRadius: height > 2 ? 0.6 : 0.45,
                tint: null,
            }));
        }
    }
    // AIGEN
    // prompt: add a translucent white textureless dummy for each Ghost model (Ghost1-3), like the Spirit NPC look
    if (sceneName !== "world") {
        for (const [i, x] of [[1, -8.4], [2, -11.2], [3, -14.0]]) {
            extraDummies.push(await createTargetDummy(scene, Vector3(x, 0.2, -9.5), {
                name: `Ghost${i}Dummy`,
                url: `./models/Ghost${i}/Ghost${i}.glb`,
                height: 1.8,
                colliderRadius: 0.45,
                ghost: true,
            }));
        }
    }
    // AIGEN
    // prompt: add a Blacksmith dummy (Orin rig with the Blacksmith's bronze tint) to the greybox scene
    if (sceneName !== "world") {
        extraDummies.push(await createTargetDummy(scene, Vector3(-16.8, 0.2, -6.5), {
            name: "BlacksmithDummy",
            url: "./models/Blacksmith/Blacksmith.glb", // AIMOD: its own model instead of the tinted Orin rig
            height: 1.85,
            colliderRadius: 0.45,
            tint: null,
        }));
    }
    // AIGEN
    // prompt: add an idle King dummy to the greybox scene next to the Blacksmith dummy
    if (sceneName !== "world") {
        extraDummies.push(await createTargetDummy(scene, Vector3(-19.6, 0.2, -6.5), {
            name: "KingDummy",
            url: "./models/King/King.glb",
            height: 2.0,
            colliderRadius: 0.5,
            tint: null,
        }));
    }
    enemyCoordinator = new EnemyGroupCoordinator({ maxActiveAttackers: 2 });

    if (sceneName === "world") {
        if (!MAP.isV2) { // AIMOD: skip MVP enemies, items, and bosses on v2 until Phase 2-3
            await spawnWorldEnemies(scene, enemyCoordinator);
            spawnWorldItems(scene);
            /** AIGEN
             * prompt 1: finalArena() in the console opens the final arena with the King in it, to watch his cutscenes before he is placed in the world for good
             * prompt 2: geronCourt() does the same for Geron
             * prompt 3: place Geron and the King in the world for good, each with his fog gate; their intro cutscenes start the fights
             */
            for (const { def, marker, gate: fogGate, yaw } of Object.values(BOSS_ARENAS)) {
                await BossEncounter.spawn(scene, { ...def, fogGate, autoStart: false }, {
                    position: markerPos(marker, null),
                    yaw, // toward the entrance
                    coordinator: enemyCoordinator,
                    screenBanner,
                });
            }
        }
    } else {
        // AIMOD: greybox knights moved far from the Memory Echo so resting there never draws aggro
        /** AIMOD
         * prompt: put both greybox knights in one pack, and let the Remnant patrol 6 m from its post
         */
        const hollowKnight = await Enemy.spawn(scene, Vector3(2.8, 0.2, -24), hollowKnightConfig, { yaw: 0, pack: "greybox" });
        enemyCoordinator.register(hollowKnight);
        // AIGEN: second greybox enemy using the Remnant model
        // AIMOD: prompt: the Remnant stands alone on the far right, in no pack and with no patrol, so it can be tested without beating the Hollow Knight first
        const remnantKnight = await Enemy.spawn(scene, Vector3(24, 0.2, -12), remnantKnightConfig, { yaw: 0 });
        enemyCoordinator.register(remnantKnight);
        // AIGEN: greatsword elite for testing, alone (no pack) on the far left
        // AIMOD: drops Geron's echo for testing directDrop loot; a copy, so the shared config is never changed
        const geronTestConfig = {
            ...ENEMY_CONFIGS.elite_greatsword,
            drops: [...(ENEMY_CONFIGS.elite_greatsword.drops ?? []), { itemId: "reminiscence_geron" }],
        };
        const greatswordElite = await Enemy.spawn(scene, Vector3(-12, 0.2, -12), geronTestConfig, { yaw: Math.PI }); // AIMOD: back to the player's spawn so a backstab can be tested
        enemyCoordinator.register(greatswordElite);
        // AIGEN: shield elite for testing, alone (no pack) on the far right
        const shieldElite = await Enemy.spawn(scene, Vector3(12, 0.2, -12), ENEMY_CONFIGS.elite_shield);
        enemyCoordinator.register(shieldElite);
        /** AIGEN
         * prompt: spawn one Guard Knight and one Veteran Guard in the greybox for testing, each alone and out of the others' aggro range
         */
        const guardKnight = await Enemy.spawn(scene, Vector3(-26, 0.2, -26), ENEMY_CONFIGS.guard_knight, { yaw: 0 });
        enemyCoordinator.register(guardKnight);
        const guardVeteran = await Enemy.spawn(scene, Vector3(24, 0.2, -26), ENEMY_CONFIGS.guard_veteran, { yaw: 0 });
        enemyCoordinator.register(guardVeteran);
        /** AIGEN
         * prompt: spawn one Bandit in the greybox for testing, alone and out of the others' aggro range
         */
        const bandit = await Enemy.spawn(scene, Vector3(-26, 0.2, -4), ENEMY_CONFIGS.bandit, { yaw: 0 });
        enemyCoordinator.register(bandit);
        /** AIGEN
         * prompt: one guard and one bandit with a crossbow in the greybox, each alone, with a wall to hide behind
         */
        const guardCrossbow = await Enemy.spawn(scene, Vector3(25, 0.2, 23), ENEMY_CONFIGS.guard_crossbow, { yaw: -2.3 });
        enemyCoordinator.register(guardCrossbow);
        const banditCrossbow = await Enemy.spawn(scene, Vector3(-25, 0.2, 23), ENEMY_CONFIGS.bandit_crossbow, { yaw: 2.3 });
        enemyCoordinator.register(banditCrossbow);
        /** AIGEN
         * prompt: one bandit and one Guard Knight near the foot of the tall test ladder (26, 0, 6.3), 20 m from other enemies
         */
        const ladderBandit = await Enemy.spawn(scene, Vector3(22.5, 0.2, 8.0), ENEMY_CONFIGS.bandit, { yaw: 0 });
        enemyCoordinator.register(ladderBandit);
        const ladderGuard = await Enemy.spawn(scene, Vector3(29.5, 0.2, 8.0), ENEMY_CONFIGS.guard_knight, { yaw: 0 });
        enemyCoordinator.register(ladderGuard);
        /** AIGEN
         * prompt 1: spawn Geron and the final boss in the greybox for testing; training_boss.js stays in the project, not spawned
         * prompt 2: give each boss its own walled platform with a Memory Echo, so testing one never wakes or resets another
         */
        for (const { boss } of GREYBOX_BOSSES) {
            const { x, z } = BOSS_PLATFORMS[boss.id];
            // the walls keep the fight inside, so arenaRadius only has to be larger than the platform
            await BossEncounter.spawn(scene, { ...boss, triggerRadius: 11, arenaRadius: 40 }, {
                position: Vector3(x, 0.2, z - 6),
                yaw: 0, // toward the echo
                coordinator: enemyCoordinator,
                screenBanner,
            });
        }
        // AIGEN: a scattered echo on the ground for testing; once picked up it doesn't come back
        spawnWorldPickup(scene, { id: "GREYBOX_ECHO_TEST", position: [8, 0.2, 10], drops: [{ itemId: "reminiscence_departed" }] });
    }

    /** AIGEN
     * prompt: float the remaining Memories around the final arena, and around the greybox platform to test the King's change
     */
    const { x: kingX, z: kingZ } = BOSS_PLATFORMS.final_boss;
    const arenaMemories = new ArenaMemories(scene, sceneName === "world"
        ? markerPos("INTERACT_T03_FINAL_CHOICE", Vector3(222.06, -52.4, -127.49)) // the middle of the pool
        : Vector3(kingX, 0, kingZ - 6));
    // AIGEN
    // prompt: put the water back into the final arena's pool, and let any part of the game play a cutscene in this scene
    const arenaPool = sceneName === "world" ? new ArenaPool(scene, markerPos("INTERACT_T03_FINAL_CHOICE", Vector3(222.06, -52.4, -127.49))) : null;
    scene.isInPool = (pos) => Boolean(arenaPool?.isStandingIn(pos) || scene.waterSplashes?.isStandingIn(pos)); // AIGEN: for the footstep sounds // AIMOD: + the river and the ponds
    scene.arenaPool = arenaPool; // AIGEN: blades and leaps splash in it
    const cutscenes = new CutsceneDirector(scene, { player, arenaMemories, arenaPool });
    scene.cutscenes = cutscenes;

    /** AIGEN
     * prompt: the First Remnant's echo waits in the pool, and what the player does with it starts one of the endings
     */
    if (sceneName === "world") {
        endingChoiceUI = new EndingChoiceUI();
        finalEcho = new FinalEcho(scene, {
            position: markerPos("INTERACT_T03_FINAL_CHOICE", Vector3(222.06, -52.4, -127.49)),
            onReach: (echo) => {
                preloadEndings(scene);
                endingChoiceUI.open((choice) => startEnding(choice, player, echo));
            },
        });
    }

    // AIGEN: bring back unrecovered memories and track where the player last stood safely
    placeLostMemories(scene, screenBanner);
    const safeSpots = new SafeSpotTracker();

    playerHUD = new PlayerHUD(player);
    enemyHPBar = new EnemyHPBar(player);
    bossHPBar = new BossHPBar(player); // AIGEN

    cameraController = new CameraController(scene.camera, player.model);
    player.setCameraController(cameraController);
    systemMenu = new SystemMenu(player, cameraController);
    // AIGEN: finalArena() and geronCourt() face the boss
    if (gate) {
        player.controls.facingYaw = arena.yaw + Math.PI;
        player.model.setRotation(0, arena.yaw + Math.PI, 0);
        cameraController.resetBehindTarget();
    }
    // AIGEN: goTo() faces the lever, gate or lift
    if (spot) {
        player.controls.facingYaw = spot.yaw;
        player.model.setRotation(0, spot.yaw, 0);
        cameraController.snapBehindTarget();
    }

    const gen = _loopGeneration;
    let deathFlowActive = false;
    /** AIGEN
     * prompt 1: the player does the death animation first, and only then "YOU DIED" appears
     * prompt 2: the text appears as soon as his body has dissolved, before the fade to black
     * prompt 3: the body fades for longer, so the text appears in the middle of it
     * Seconds after the death. The body dissolves from 1.3 to 4.1 (DeathDissolve in Player._enterDeath) and the curtain takes 0.9 to close.
     */
    const DEATH_FLOW = { text: 2.7, textShown: 3.2, fade: 4.9, end: 6.4 };
    let deathTime = 0; // AIMOD: counts up now
    let deathTextShown = false;

    let saveTimer = SAVE_INTERVAL; // AIGEN
    let warming = true; // AIGEN: nothing happens in the scene until its shaders are ready

    scene.bindToUpdate((dt) => {
        if (gen !== _loopGeneration || warming) return; // AIMOD
        if (game.Input.isKeyPressed("]", "any")) {
            game.Debug.toggle();
            settings.graphics.debug = game.Debug.enabled;
        }
        if (game.Input.isKeyPressed("[", "any")) {
            game.Debug.toggleWireframe?.();
            settings.graphics.debugWireframe = Boolean(game.Debug.showWireframe);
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

        /** AIGEN
         * prompt: normal controls during dialogue, the item popup and the system menu's tabs
         * They leave the player his controls, so their keys are shared out here, one press for one thing: menu, popup, dialogue, then the world.
         * As it was at the start of the tick, so the press that closes one doesn't reach the next.
         * prompt 2: left and right on the menu's tabs must not also switch the item in a hand
         */
        const menuWasOpen = Boolean(systemMenu?.isOpen);
        const popupWasOpen = Boolean(screenBanner?.isLootPopupOpen);
        const interactWasTaken = menuWasOpen || popupWasOpen || Boolean(npcDialogue?.isOpen);
        player.controls.menuTookPress = menuWasOpen && ["uiBack", "uiConfirm", "uiLeft", "uiRight"].some((action) => game.Input.isActionPressed(action, INPUT_CONTEXTS.GAMEPLAY));

        player.controls.aimBlocked = menuWasOpen || Boolean(npcDialogue?.isOpen); // AIGEN: no aiming with the crossbow then

        screenBanner?.update(dt, { canClosePopup: !menuWasOpen }); // AIMOD
        systemMenu?.update(dt);
        reinforceUI?.update(dt);
        levelUpUI?.update(dt); // AIGEN
        endingChoiceUI?.update(); // AIGEN
        npcDialogue?.update(dt, player, { waits: menuWasOpen || popupWasOpen }); // AIMOD: after the menus, so the press that ends it doesn't also reach the menu it opens
        /** AIGEN
         * prompt: freeze the game while a cutscene plays: enemies, the boss fight and the player wait, only the surroundings go on
         */
        if (cutscenes.active) {
            scene.tutorialMessages?.hide(screenBanner); // AIMOD
            scene.areaBanner?.dismiss(dt); // AIGEN: its update() is paused here, so a visible area name would stay on screen
            cutscenes.update(dt);
            const focus = cutscenes.focus ?? player.model.getPosition();
            stepRuntimeEmitters(dt);
            scene.updateLevelCulling?.(focus); // AIMOD: pass full position for MAP.depthY
            scene.updateShadowTarget?.(focus); // also picks the lamps that are lit
            arenaMemories.update(dt, focus);
            arenaPool?.update(dt, focus);
            updateHums({}, focus, dt); // AIGEN: prompt: the hum of the fog wall leaked between an ending and its credits; hums fade out in every cutscene
            return;
        }
        /** AIGEN
         * prompt: freeze the game behind the title screen, so nothing happens to the hidden player; only the surroundings go on
         */
        if (isTitleOpen() || areCreditsOpen()) { // AIMOD: the end credits too
            const focus = player.model.getPosition();
            stepRuntimeEmitters(dt);
            scene.updateLevelCulling?.(focus); // AIMOD: pass full position for MAP.depthY
            scene.updateShadowTarget?.(focus);
            updateHums({}, focus, dt); // AIGEN: the scene is muted, so they stop
            return;
        }
        if (game.hitstopTimer > 0) {
            game.hitstopTimer = Math.max(0, game.hitstopTimer - dt);
            return;
        }
        stepRuntimeEmitters(dt); // AIGEN: the engine only steps objects that existed when the scene was entered
        player.controls.update(dt);
        scene.mechanisms?.updateLift(dt, player); // AIGEN: directly after the controls, so the lift carries him in the same tick
        updateFootsteps(player, dt); // AIGEN
        safeSpots.update(dt, player, player.state === STATES.CLIMB || Boolean(scene.mechanisms?.lift.holds(player.model.getPosition()))); // AIMOD: the lift and ladders are no safe spot
        if (scene.updateLevelCulling && player?.model) {
            scene.updateLevelCulling(player.model.getPosition()); // AIMOD: pass full position for MAP.depthY
        }
        scene.updateShadowTarget?.(player.model.getPosition()); // AIGEN: keep the sun's shadow area on the player
        scene.restFog?.update(dt); // AIGEN
        scene.areaBanner?.update(player.model.getPosition(), dt); // AIGEN: area name banner
        // AIGEN
        // prompt: kill the player and enemies that fall below the scene's kill plane
        const killPlaneY = scene.killPlaneY ?? -70;
        if (player.state !== STATES.DEAD && player.model.getPosition().y < killPlaneY) {
            player.kill();
        }
        // AIGEN: prompt: the river in the ravine is deadly, the shallow streams on the walkable ground are not
        const river = player.state !== STATES.DEAD ? deadlyWaterAt(player.model.getPosition()) : null;
        if (river) {
            playSfx("splash", { volume: 1 });
            player.kill();
            player.controls.waterline = river.max[1] - DROWNED_DEPTH; // nothing solid lies under the water
        }
        enemyCoordinator?.update(dt, player);
        EnemyNavigator.budget = 1; // AIGEN: one path search per tick, shared by all enemies
        updateEnemySounds(scene.enemies, player, dt);
        /** AIGEN
         * prompt: enemies that chased the player back off and forget him when he enters a boss arena, or they would still be after him when the fog gate fades
         */
        const inBossArena = Boolean(scene.bossEncounters?.some((encounter) => encounter.holds(player)));
        const peaceful = isNoAggro(); // AIGEN: dev-only noAggro() toggle
        for (const enemy of scene.enemies ?? []) {
            enemy.ignoresPlayer = peaceful || (inBossArena && !enemy.encounter);
            enemy.update(dt, player);
            if (!enemy.isDead && (enemy.model.getPosition().y < killPlaneY || deadlyWaterAt(enemy.model.getPosition()))) { // AIMOD: + deadly water
                // no attacker: no reward; returns at next rest or player death
                enemy.die(enemy.config.isBoss ? player : null); // AIMOD: a boss never returns, so a fall still pays its reward
            }
        }
        scene.mechanisms?.carryEnemies(dt); // AIGEN: after the enemies moved, so those on the lift ride along
        for (const wave of [...(scene.shockwaves ?? [])]) wave.update(dt, player); // AIGEN: rings from ground slams
        for (const bolt of [...(scene.bolts ?? [])]) bolt.update(dt, player); // AIGEN
        // AIGEN: boss fights, after the enemies so a boss that just died ends its fight in the same tick
        for (const encounter of scene.bossEncounters ?? []) encounter.update(dt, player);
        spokenLines?.update(dt, player); // AIGEN
        arenaMemories.update(dt, player.model.getPosition()); // AIGEN: after the fights, whose state it follows
        arenaPool?.update(dt, player.model.getPosition()); // AIGEN
        const bossActive = Boolean(scene.bossEncounters?.some((encounter) => encounter.active));
        // AIMOD: one interact press must reach only one thing; an orb in reach wins, else the nearest Echo or NPC
        const playerPos = player.model.getPosition();
        // AIGEN: nothing in the world can be used while the interact key belongs to a menu, popup or dialogue
        const interactTaken = interactWasTaken || Boolean(systemMenu?.isOpen || screenBanner?.isLootPopupOpen || npcDialogue?.isOpen);
        const nearestOrb = !interactTaken && scene.lootOrbs?.length ? LootOrb.findNearest(scene.lootOrbs, playerPos) : null;
        // AIGEN: fog gates join the one-target-per-tick choice at the point of the gate closest to the player
        const fogGates = Object.values(scene.fogGates ?? {});
        for (const gate of fogGates) gate.refreshNearest(playerPos);
        // AIGEN: levers join the same choice
        const mechanisms = scene.mechanisms;
        for (const item of mechanisms?.interactables ?? []) item.refreshNearest(playerPos);
        const ladders = scene.ladders ?? []; // AIGEN
        for (const ladder of ladders) ladder.refreshNearest(playerPos); // AIGEN
        finalEcho?.refreshNearest(playerPos); // AIGEN
        const target = nearestOrb
            ?? (bossActive || interactTaken ? null : findNearestInteractable([...(scene.memoryEchoes ?? []), blacksmithNpc, spiritNpc, finalEcho, ...fogGates, ...(mechanisms?.interactables ?? []), ...ladders], playerPos)); // AIMOD: no Echoes, NPCs, gates, levers or ladders during a boss fight
        // AIMOD: prompt: tutorial messages open with the interact key; they come last, so they never take the press from anything else
        const canRead = !target && !bossActive && !interactTaken && player.canAct() && game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY);
        scene.tutorialMessages?.update(player.state === STATES.DEAD || systemMenu?.isOpen ? null : playerPos, dt, screenBanner, canRead);
        for (const gate of fogGates) gate.update(dt, player, screenBanner, gate === target); // AIGEN
        mechanisms?.update(dt, player, screenBanner, target); // AIGEN: levers and shortcut gates
        for (const ladder of ladders) ladder.update(dt, player, screenBanner, ladder === target); // AIGEN
        // AIGEN: prompt: quiet loops for fog walls, Memory Echoes and the Spirit
        updateHums({ fog: fogGates, echo: (scene.memoryEchoes ?? []).filter((echo) => echo.present), spirit: spiritNpc ? [spiritNpc] : [] }, playerPos, dt);
        for (const echo of scene.memoryEchoes ?? []) {
            echo.update(dt, player, echo === target);
        }
        // AIGEN
        // prompt: update loot orbs; only the nearest in-range orb shows a prompt and can be picked up
        if (scene.lootOrbs?.length) {
            for (const orb of [...scene.lootOrbs]) {
                orb.update(dt, player, screenBanner, orb === nearestOrb);
            }
        }
        finalEcho?.update(dt, player, screenBanner, finalEcho === target); // AIGEN
        blacksmithNpc?.update(dt, player, blacksmithNpc === target);
        spiritNpc?.update(dt, player, spiritNpc === target); // AIGEN

        // Death animation -> "YOU DIED" -> fade to black -> loading screen -> getting up at the Memory Echo & full enemy reset
        if (player.state === STATES.DEAD) {
            if (!deathFlowActive) {
                deathFlowActive = true;
                deathTime = 0;
                deathTextShown = false;
                cameraController.setLockTarget(null);
                screenBanner.hideInteractionPrompt();
                screenBanner.closeLootPopup(); // AIGEN
                systemMenu?.close(); // AIGEN: he can fight, and so die, with it open
                reinforceUI?.close(); // AIGEN: no menu stays open over a dead player
                levelUpUI?.close();
                endingChoiceUI?.close(); // AIGEN
                npcDialogue?.close(); // AIGEN
                loseMemories(scene, player, safeSpots); // AIGEN: drop carried memories
            } else {
                deathTime += dt;
                player.updateDeath?.(dt); // AIGEN: dissolve and dust
                if (deathTime >= DEATH_FLOW.fade) screenBanner.setFadeBlack(true);
                // AIMOD: with its sound
                if (deathTime >= DEATH_FLOW.text && !deathTextShown) {
                    deathTextShown = true;
                    screenBanner.showBanner("YOU DIED", "death", DEATH_FLOW.textShown);
                    playSfx("youDied");
                }
                if (deathTime >= DEATH_FLOW.end) {
                    deathFlowActive = false;
                    /** AIGEN
                     * prompt: after death, show the loading screen, then get up from resting while it fades in from black
                     */
                    const respawnEcho = (scene.memoryEchoes ?? []).find((echo) => echo.restPoint.distanceTo(player.respawnPoint) < 0.5);
                    if (respawnEcho) showLoadingScreen();
                    player.respawn();
                    Bolt.clearAll(scene); // AIGEN
                    placeLostMemories(scene, screenBanner); // AIGEN
                    if (Array.isArray(scene.enemies)) {
                        for (const enemy of scene.enemies) {
                            enemy.resetToSpawn?.();
                        }
                    }
                    for (const encounter of scene.bossEncounters ?? []) encounter.reset(); // AIGEN
                    if (respawnEcho) {
                        respawnEcho.arrive(player); // AIGEN
                    } else {
                        cameraController.smoothedPivot = null;
                        cameraController.resetBehindTarget();
                    }
                    screenBanner.setFadeBlack(false);
                }
            }
        }
        // AIGEN: last, so a save never holds half a tick
        saveTimer -= dt;
        if (saveTimer <= 0) {
            saveTimer = SAVE_INTERVAL;
            saveGame();
        }
    });

    // AIGEN: the dark clouds around the final boss and his shining eyes, also while a cutscene poses him
    const updateAuras = (dt) => {
        for (const enemy of scene.enemies ?? []) enemy.updateAura(dt);
    };

    _activeRenderCallback = (dt) => {
        if (cutscenes.active) { // AIGEN: a cutscene poses the characters and the camera itself
            if (player.seeThrough) player.seeThrough.value = 1;
            cutscenes.render(dt);
            updateAuras(dt);
            return;
        }
        player.controls.climb?.applyPose(); // AIGEN: first, so everything below sees him where he is drawn
        player.controls.undoAimPose(); // AIGEN: before the flinch and the head, which turn the same bones
        player.hurtAnimator?.update(dt);
        targetDummy?.hurtAnimator?.update(dt);
        remnantDummy?.hurtAnimator?.update(dt);
        for (const d of extraDummies) d.hurtAnimator?.update(dt); // AIGEN
        banditDummy?.hurtAnimator?.update(dt); // AIGEN: keep the Bandit dummy hit recoil running
        for (const enemy of scene.enemies ?? []) {
            if (enemy.posed || enemy.sleeping || !enemy.present) continue; // AIGEN: a cutscene pose holds it, or it is far away or hidden
            enemy.ai?.climb?.applyPose(); // AIGEN: keep climbing enemy hands and feet locked to rungs every render frame
            enemy.ai?.undoHeadLookAt(); // AIGEN: before the flinch, which turns the same bone
            enemy.hurtAnimator?.update(dt);
            enemy.ai?.updateLegTurn(dt); // AIGEN: his legs walk where he goes when he strafes
            enemy.ai?.updateHeadLookAt(dt, player);
            enemy.keepWeaponOffFloor?.(); // AIGEN: a planted halberd slides through the hand instead of sinking into the floor
        }
        cutscenes.renderHeld(); // AIGEN: the King kneels while he waits
        updateAuras(dt); // AIGEN
        for (const echo of scene.memoryEchoes ?? []) {
            echo.updateHeadLookAt(dt, player);
        }
        blacksmithNpc?.updateHeadLookAt(dt, player);
        spiritNpc?.updateHeadLookAt(dt, player); // AIGEN
        player.controls.updateHeadLookAt(dt);
        player.controls.updateAimPose(dt); // AIGEN
        player.updateFlaskPose(); // AIGEN
        player.updateEchoRelease(dt); // AIGEN
        HurtboxRegistry.updateDebug(dt);
        if (game.Debug.enabled) {
            const parryActive = Boolean(player.controls?.combat?.isParryActive?.());
            const status = parryActive
                ? `PARRY: ACTIVE | State: ${player.state}`
                : `I-FRAMES: ${player.invulnerable ? "ACTIVE" : "off"} | State: ${player.state}`;
            game.Debug.setStatus(status, Boolean(player.invulnerable || parryActive));
        }
        arenaPool?.follow([player.model, ...(BossEncounter.find(scene, finalBoss.id)?.forms ?? []).filter((form) => form.present).map((form) => form.model)]); // AIGEN: ripples under their feet
        scene.waterSplashes?.update(player, scene.enemies, dt); // AIGEN: prompt: steps in the shallow river and the ponds splash
        cameraController.update(dt);
        if (player.seeThrough) updateSeeThrough(player, scene.camera, dt); // AIGEN: prompt: the player gets see-through when he is close to a wall
        playerHUD?.update(dt);
        enemyHPBar?.update(dt);
        bossHPBar?.update(dt); // AIGEN
    };
    game.renderCallbacks.push(_activeRenderCallback);

    setInputContext(INPUT_CONTEXTS.GAMEPLAY);
    game.Scene.enterScene(scene.name, game);
    // AIGEN: free the old scene's GPU resources only now; before enterScene() it is still being drawn behind the loading screen
    disposeExitedScene(previousScene).catch((err) => console.warn("[SceneCleanup] failed:", err));
    await warmUpShaders(scene, player); // AIGEN: before the loading screen goes, or the game stutters at everything that comes into view
    warming = false;
    if (gen !== _loopGeneration) return; // AIGEN: another scene was loaded meanwhile
    _canSave = true; // AIGEN
    if (arrivalEcho) arrivalEcho.arrive(player); // AIGEN: fast travel ends resting at the echo
    else hideLoadingScreen();

    // Lock cursor on canvas click during gameplay so mouse-look works without holding any button
    if (!_canvasClickBound) {
        _canvasClickBound = true;
        game.renderer.domElement.addEventListener("click", () => {
            if (game.Input.isActiveContext(INPUT_CONTEXTS.GAMEPLAY) && !game.Input.cursorLocked && !systemMenu?.isOpen) { // AIMOD: the menu needs its cursor
                game.Input.setCursorLocked(true);
                game.UIManager.setCursorVisible(false);
            }
        });
    }
}
