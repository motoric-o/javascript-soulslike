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
 * prompt 6: clipSpeeds() measures how fast the feet of each movement clip push back, for the table in locomotionRate.js
 * - It measures the locked-on enemy, or Orin without a target
 */
import * as THREE from "three";
import { game } from "../Game.js";
import { playCutscene } from "../../cutscenes/playCutscene.js";
import { CUTSCENES } from "../../data/cutscenes/index.js";
import { setSeenCutscenes } from "./SeenCutscenes.js";
import { CLIP_GROUND_SPEEDS } from "../../entities/locomotionRate.js";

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

    window.clipSpeeds = async () => {
        const player = getPlayer();
        if (!player?.model) return "clipSpeeds: the game hasn't loaded yet";
        const enemy = player.controls?.cameraController?.lockTarget?.ownerEnemy;
        const url = enemy ? enemy.config.modelUrl : player.controls.config.model.url;
        const height = enemy ? enemy.config.height : (player.controls.config.model.height ?? 1.8);
        const scale = (enemy ?? player).model.root.scale;
        const rows = await measureClipSpeeds(url, scale, height);
        console.table(rows);
        return `clipSpeeds: ${enemy?.config.name ?? "Orin"}, in m/s per metre of height (${height} m)`;
    };
}

/** AIGEN
 * prompt: measure each movement clip's ground speed from its foot bones, on a separate copy of the model so the live character's pose isn't touched
 * A foot counts as planted within 2% of the character's height above its lowest point. The clip's speed is the median backwards speed of the planted feet.
 */
async function measureClipSpeeds(url, scale, height) {
    const SAMPLES = 60;
    const root = await game.Assets.instantiate(url);
    const clips = await game.Assets.getAnimations(url);
    root.scale.copy(scale);
    const feet = ["LeftFoot", "RightFoot"].map((name) => root.getObjectByName(name)).filter(Boolean);
    const mixer = new THREE.AnimationMixer(root);
    const position = new THREE.Vector3();
    const rows = {};

    for (const [name, tableValue] of Object.entries(CLIP_GROUND_SPEEDS)) {
        const clip = clips.find((c) => c.name === name);
        if (!clip) continue;
        const action = mixer.clipAction(clip).play();
        const step = clip.duration / SAMPLES;
        const tracks = feet.map(() => []);
        for (let i = 0; i < SAMPLES; i++) {
            mixer.setTime(i * step);
            root.updateMatrixWorld(true);
            feet.forEach((foot, f) => {
                position.setFromMatrixPosition(foot.matrixWorld);
                tracks[f].push({ y: position.y, z: position.z });
            });
        }
        action.stop();

        const speeds = [];
        for (const track of tracks) {
            const lowest = Math.min(...track.map((p) => p.y));
            track.forEach((p, i) => {
                if (p.y > lowest + height * 0.02) return;
                // the model faces +z, and the loop's last sample is followed by its first
                const before = track[(i + SAMPLES - 1) % SAMPLES];
                const after = track[(i + 1) % SAMPLES];
                speeds.push((before.z - after.z) / (2 * step));
            });
        }
        speeds.sort((a, b) => a - b);
        const median = speeds[Math.floor(speeds.length / 2)] ?? 0;
        rows[name] = { measured: Number((median / height).toFixed(2)), table: tableValue, "m/s": Number(median.toFixed(2)) };
    }
    mixer.uncacheRoot(root);
    return rows;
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
