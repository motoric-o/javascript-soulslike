/** AIGEN
 * prompt: one function that plays a cutscene by name, for the whole team, like playCutscene("ending_verdant", { onComplete })
 * - Works for every name in data/cutscenes/index.js. One without shots plays as a short fade with its lines as text
 * - onComplete({ skipped }) runs once, while the screen is black: the moment to move characters or open an ending screen
 * - Returns false if nothing was started: another cutscene is playing, the player is dead, or no scene is loaded
 */
import { game } from "../scripts/Game.js";

export function playCutscene(id, options = {}) {
    return game.Scene?.currentScene?.cutscenes?.play(id, options) ?? false;
}
