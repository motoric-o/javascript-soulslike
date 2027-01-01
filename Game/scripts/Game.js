// USER
import defaultKeybinds from "../config/game/game_keybinds.json";
/** AIGEN
 * prompt: import default game_settings.json for Game holder
 */
import defaultSettings from "../config/game/game_settings.json";
import gameConfig from "../config/game/config.json";
import EngineGame from "../../Engine/Game.js";
import { configurePostProcessing, syncPostProcessingSettings } from "../config/atmosphere/presets.js"; // #AI GEN - Prompt: wire Phase 2 RenderManager presets
import { saveGame, startMainLoop } from "./core/MainLoop.js";
import { startMainMenu } from "./core/MainMenu.js";
import { setSceneMuted } from "../audio/SoundFX.js"; // AIGEN
import { setOutputDevice } from "../audio/outputDevice.js"; // AIGEN
import { applyGraphicsQuality } from "./core/GraphicsQuality.js"; // AIGEN: resolution, pixel ratio cap, shadows and detail quality

// USER
export let game = null;

/** AIGEN
 * prompt: hold active merged game settings and keybinds
 */
export let settings = structuredClone(defaultSettings);
export let keybinds = structuredClone(defaultKeybinds);

/** AIGEN
 * prompt: add INPUT_CONTEXTS enum and input context stack helpers to block/switch inputs cleanly
 */
export const INPUT_CONTEXTS = Object.freeze({
    GAMEPLAY: "gameplay",
    MENU: "menu",
    BONFIRE: "bonfire",
    CUTSCENE: "cutscene",
    DEAD: "dead",
});

/** AIGEN: wrap DebugManager from Game/ so physics wireframe rendering can be toggled independently of the FPS overlay (without touching Engine/). */
function enhanceDebugManager(debug) {
    if (!debug || debug._wireframeToggleInstalled) return;
    debug._wireframeToggleInstalled = true;
    debug.showWireframe = false;
    if (debug.statusDiv) debug.statusDiv.style.top = "78px";

    const origSetEnabled = debug.setEnabled.bind(debug);
    const syncWireframeVisibility = () => {
        const show = Boolean(debug.enabled && debug.showWireframe);
        if (debug.colliderLines) debug.colliderLines.visible = show;
        for (const help of debug.helpers ?? []) help.visible = show;
    };
    const refreshWireLine = () => {
        if (!debug.overlayDiv?.textContent) return;
        const lines = debug.overlayDiv.textContent.split("\n").filter((l) => !l.startsWith("Wireframe:"));
        lines.push(`Wireframe: ${debug.showWireframe ? "ON" : "OFF"} ( [ )`);
        debug.overlayDiv.textContent = lines.join("\n");
    };

    debug.setEnabled = (value) => {
        origSetEnabled(value);
        syncWireframeVisibility();
        if (value) refreshWireLine();
    };
    debug.setWireframeEnabled = (value) => {
        debug.showWireframe = Boolean(value);
        syncWireframeVisibility();
        refreshWireLine();
    };
    debug.toggleWireframe = () => {
        debug.setWireframeEnabled(!debug.showWireframe);
    };

    const origUpdate = debug.update.bind(debug);
    debug.update = (dt, g) => {
        if (!debug.enabled) return;
        if (debug.showWireframe) {
            origUpdate(dt, g);
            refreshWireLine();
            return;
        }
        // Skip Rapier world.debugRender() completely when wireframe is OFF so FPS stays accurate
        debug.frameCount += 1;
        debug.fpsTimer += dt;
        if (debug.fpsTimer >= 0.5) {
            debug.fps = Math.round(debug.frameCount / debug.fpsTimer);
            const ms = ((debug.fpsTimer / debug.frameCount) * 1000).toFixed(1);
            debug.frameCount = 0;
            debug.fpsTimer = 0;
            debug.overlayDiv.textContent =
                `FPS: ${debug.fps} (${ms} ms)\n` +
                `Dyn: ${g.dynamicObjects.length} | Stat: ${g.staticObjects.length}\n` +
                `Wireframe: OFF ( [ )`;
        }
    };
}

/** AIMOD
 * prompt: load saved game_settings and game_keybinds and apply them when setting the Game instance
 */
export function setGame(instance) {
    game = instance;
    enhanceDebugManager(game.Debug);
    const saved = game.Saves?.loadSettings(null);
    const initialSettings = saved?.settings ?? defaultSettings;
    configurePostProcessing(game.Render, initialSettings?.graphics ?? defaultSettings.graphics); // #AI GEN - Prompt: enable souls post-processing pipeline on boot
    applySettings(initialSettings);
    bindKeybinds(saved?.keybinds ?? defaultKeybinds);
    // AIGEN: auto-switch to controller mode if a gamepad is connected (including Steam Input)
    if (navigator.getGamepads?.().some(Boolean)) {
        game.Input.setInputMode("controller");
    }
    game.Input.bindGamepadConnected(() => game.Input.setInputMode("controller"));
    return game;
}

/** AIGEN
 * prompt 1: apply game_settings.json values to InputManager, AudioManager, and DebugManager
 * prompt 2: changing another setting must not switch a controller player to keyboard mode
 */
export function applySettings(nextSettings = defaultSettings) {
    // A connected controller switches the mode without changing the setting, so the mode is only applied when the
    // caller passes new input settings. The other changes pass the current input object along.
    const inputChanged = nextSettings?.input !== settings.input;
    settings = {
        input: { ...defaultSettings.input, ...nextSettings?.input },
        audio: { ...defaultSettings.audio, ...nextSettings?.audio },
        graphics: { ...defaultSettings.graphics, ...nextSettings?.graphics },
    };
    if (!game) return settings;

    if (inputChanged) game.Input.setInputMode(settings.input.mode);
    game.Input.setGamepadDeadzone(settings.input.gamepadDeadzone);

    game.Audio.setMasterVolume(settings.audio.master);
    game.Audio.setChannelVolume("bgm", settings.audio.bgm);
    game.Audio.setChannelVolume("sfx", settings.audio.sfx);
    game.Audio.setChannelVolume("voice", settings.audio.voice);
    game.Audio.setMuted(settings.audio.muted);
    setOutputDevice(game.Audio.listener.context, settings.audio.outputDevice); // AIGEN: prompt: a setting for the audio device

    if (game.Debug && typeof game.Debug.setEnabled === "function") {
        if (typeof game.Debug.setWireframeEnabled === "function") {
            game.Debug.setWireframeEnabled(Boolean(settings.graphics.debugWireframe));
        }
        game.Debug.setEnabled(Boolean(settings.graphics.debug));
    }
    syncPostProcessingSettings(game.Render, settings.graphics); // #AI GEN - Prompt: sync bloom and vignette settings to RenderManager
    applyGraphicsQuality(settings.graphics); // AIGEN: apply resolution scaling and graphics quality settings

    return settings;
}

/** AIMOD
 * prompt: bind keybinds using the exact InputManager.bindAction({ keys, mouseButtons, buttons }) schema
 */
export function bindKeybinds(nextKeybinds = defaultKeybinds) {
    keybinds = { ...defaultKeybinds, ...nextKeybinds };
    if (!game) return keybinds;

    for (const [action, binding] of Object.entries(keybinds)) {
        game.Input.bindAction(action, {
            keys: binding?.keys ?? [],
            mouseButtons: binding?.mouseButtons ?? [],
            buttons: binding?.buttons ?? [],
        });
    }
    return keybinds;
}

/** AIGEN
 * prompt: persist current settings and keybinds through SaveManager
 */
export function saveGameSettings() {
    if (!game?.Saves) return false;
    return game.Saves.saveSettings({ settings, keybinds });
}

/** AIGEN
 * prompt: add Clear Data on the title screen, which empties the local storage
 */
export function clearSavedData() {
    localStorage.clear();
    const mode = game.Input.getInputMode();
    applySettings();
    bindKeybinds(structuredClone(defaultKeybinds));
    game.Input.setInputMode(mode); // the player keeps the device they are holding
}

/** AIGEN
 * prompt: Quit Game returns to the title screen, without reloading the page
 * The scene is built again from nothing. The cursor is still locked, so the start screen is skipped.
 */
export async function returnToTitle() {
    saveGame(); // AIGEN: before the scene and its progress are thrown away
    setSceneMuted(true); // now, so the new scene isn't heard before the title covers it
    await startMainMenu(() => startMainLoop(gameConfig.defaultScene ?? "greybox", { fresh: true }), null, { skipStart: true });
}

export function pushInputContext(context) {
    if (!game?.Input) return;
    game.Input.pushContext(context);
}

export function popInputContext() {
    if (!game?.Input) return;
    game.Input.popContext();
}

export function setInputContext(context) {
    if (!game?.Input) return;
    game.Input.setContext(context);
}

export function getInputContext() {
    return game?.Input?.getActiveContext() ?? INPUT_CONTEXTS.GAMEPLAY;
}

/** AIGEN
 * prompt: boot EngineGame, load settings/keybinds, and dispatch to MainLoop or MainMenu based on game/config.json
 */
export async function startGame() {
    const instance = new EngineGame({
        antialias: false, // AIGEN: post-processing composer already runs SMAA, so disable redundant WebGL MSAA
        clearColor: Number(gameConfig.clearColor ?? 0x16162a),
        savePrefix: gameConfig.savePrefix ?? "soulslike_",
        inputMode: settings.input.mode,
        debug: Boolean(settings.graphics.debug),
    });

    setGame(instance);
    await game.init();

    const defaultScene = gameConfig.defaultScene ?? "greybox";
    if (gameConfig.startInMenu) {
        await startMainMenu(() => startMainLoop(defaultScene));
    } else {
        await startMainLoop(defaultScene);
    }

    game.start();
    return game;
}
