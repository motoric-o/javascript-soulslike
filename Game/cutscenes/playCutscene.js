/** AIGEN
 * prompt 1: one function that plays a cutscene by name, for the whole team, like playCutscene("ending_verdant", { onComplete })
 * - Works for every name in data/cutscenes/index.js. One without shots plays as a short fade with its lines as text
 * - onComplete({ skipped, marks }) runs once, while the screen is black: the moment to move characters or open an ending screen
 * - marks: where the last frame left everyone, [{ who, position, yaw }]; empty without shots. placeOnMark() moves someone there
 * prompt 2: the end credits follow every ending by themselves, also after a skip
 * - An ending's onComplete may return a promise, for example for an ending screen; the credits wait for it
 * prompt 3: no sound of the arena leaks into the epilogue; the scene is muted at once, before its torches and hum can start again
 * - skippable: true lets the player skip it by holding a key; without it he can't
 * - Returns false if nothing was started: another cutscene is playing, the player is dead, or no scene is loaded
 */
import { setSceneMuted } from "../audio/SoundFX.js";
import { game } from "../scripts/Game.js";
import { hasCredits, rollCredits } from "../scripts/core/Endings.js";

export function playCutscene(id, options = {}) {
    const cutscenes = game.Scene?.currentScene?.cutscenes;
    if (!cutscenes) return false;
    if (!hasCredits(id)) return cutscenes.play(id, options);
    return cutscenes.play(id, {
        ...options,
        onComplete: (result) => {
            setSceneMuted(true); // until New Game, like in rollCredits()
            Promise.resolve()
                .then(() => options.onComplete?.(result))
                .catch((err) => console.error(`[Cutscene] onComplete of "${id}" failed:`, err))
                .then(() => rollCredits(id));
        },
    });
}
