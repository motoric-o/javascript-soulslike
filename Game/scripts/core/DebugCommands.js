/** AIGEN
 * prompt 1: add a kill command to the browser console to make debugging easier; it deals more damage than the target has health
 * prompt 2: add a damage command to test second phases, and a god mode to watch them without dying
 * - damage(100) deals 100, damage("50%") deals half of the target's max health, kill() deals its health + 1
 * - The target is the locked-on enemy, else the boss being fought, else the nearest living enemy
 * - Damage goes through takeDamage() with the player as the attacker, so rewards, drops, phases and the next boss form work as in a real fight
 * - god() switches god mode on or off: health stays full, but hits still stagger, push and grab. Falling out of the world still kills
 * - Only installed on the dev server (see MainLoop.js)
 * prompt 3: play any cutscene by name, stop it early, and open the final arena with the King in it to watch his
 * - playCutscene("king_intro"), skipCutscene(), finalArena()
 * prompt 4: forgetCutscenes() lets the boss cutscenes play again in the next fight
 * prompt 5: geronCourt() is finalArena() for Geron, whose intro needs him in the scene
 */
import { game } from "../Game.js";
import { playCutscene } from "../../cutscenes/playCutscene.js";
import { CUTSCENES } from "../../data/cutscenes/index.js";
import { setSeenCutscenes } from "./SeenCutscenes.js";

export function installDebugCommands(getPlayer, travel) {
    // AIGEN
    window.playCutscene = (id) => {
        if (!CUTSCENES[id]) return `playCutscene: use one of ${Object.keys(CUTSCENES).join(", ")}`;
        return playCutscene(id) ? `playCutscene: ${id}` : "playCutscene: not now (one is playing, or the player is dead)";
    };
    window.skipCutscene = () => {
        game.Scene?.currentScene?.cutscenes?.skip();
        return "skipCutscene: ok";
    };
    window.forgetCutscenes = () => {
        setSeenCutscenes([]);
        return "forgetCutscenes: ok. Run finalArena() or geronCourt() again to see them in the fight";
    };
    window.finalArena = () => {
        travel("world", { bossArena: "final_boss" });
        return 'finalArena: loading. Walk forward to start the fight, and damage("40%") for the change';
    };
    window.geronCourt = () => {
        travel("world", { bossArena: "geron" });
        return 'geronCourt: loading. Walk forward to start the fight, or playCutscene("geron_intro")';
    };
    window.epilogue = () => {
        travel("epilogue");
        return "epilogue: loading E01 Verdant epilogue diorama";
    };

    const hit = (command, getAmount) => {
        const player = getPlayer();
        const scene = game.Scene?.currentScene;
        if (!player?.model || !scene) return `${command}: the game hasn't loaded yet`;

        const target = findTarget(player, scene);
        if (!target) return `${command}: no living enemy to hit`;

        const readHealth = () => target.health ?? target.hp;
        const maxHealth = target.stats?.maxHealth ?? target.maxHp;
        const before = readHealth();
        const name = target.config?.name ?? "Target dummy";
        target.ai?._setGuardUp(false); // a raised shield would block it
        target.takeDamage(getAmount(before, maxHealth), player, {});
        return `${command}: ${name} ${before} -> ${readHealth()} / ${maxHealth} HP`;
    };

    window.kill = () => hit("kill", (health) => health + 1);

    window.damage = (amount) => {
        const isPercent = typeof amount === "string" && amount.trim().endsWith("%");
        const value = parseFloat(amount);
        if (!(value > 0)) return 'damage: give a number or a percentage of max health, for example damage(100) or damage("50%")';
        return hit("damage", (health, maxHealth) => (isPercent ? Math.ceil((maxHealth * value) / 100) : value));
    };

    window.god = () => {
        const player = getPlayer();
        if (!player) return "god: the game hasn't loaded yet";
        const isOn = Boolean(Object.getOwnPropertyDescriptor(player, "health")?.get);
        const maxHealth = player.stats.maxHealth;
        Object.defineProperty(player, "health", isOn
            ? { value: maxHealth, writable: true, configurable: true, enumerable: true }
            : { get: () => player.stats.maxHealth, set: () => {}, configurable: true, enumerable: true });
        return isOn ? "god: off" : "god: on (fast travel turns it off)";
    };
}

function findTarget(player, scene) {
    const locked = player.controls?.cameraController?.lockTarget;
    if (locked && !locked.isDead) return locked.ownerEnemy ?? locked;

    const encounter = scene.bossEncounters?.find((e) => e.active);
    if (encounter?.state === "intermission") return null; // AIGEN: a form that changes alive can't be hit
    if (encounter) return encounter.currentForm.isDead ? null : encounter.currentForm; // null between two forms

    const from = player.model.getPosition();
    let nearest = null;
    let nearestDist = Infinity;
    for (const enemy of scene.enemies ?? []) {
        if (enemy.isDead || !enemy.present) continue;
        const dist = enemy.model.getPosition().distanceTo(from);
        if (dist < nearestDist) {
            nearest = enemy;
            nearestDist = dist;
        }
    }
    return nearest;
}
