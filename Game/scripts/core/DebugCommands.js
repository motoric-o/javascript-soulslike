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
 * prompt 7: testLoadout("geron") and testLoadout("final") give the attributes and sword level a player should have at each boss, with full health, stamina and flasks
 * - fightReport() prints the last boss fights again (FightReport.js)
 * prompt 8: bossMove("combo1_seq1", 5) makes the boss open his next attacks with that move, so a combo can be reviewed without waiting for it
 * - bossMove() lists the openers of the current health phase
 * prompt 9: jump to any lever, gate or the lift without walking there, and open or close every shortcut to test them
 * prompt 10: both bosses stand in the world now, so finalArena() and geronCourt() bring theirs back after a win
 * prompt 11: finalChoice(5) jumps to the First Remnant's echo with that many Reminiscence Echoes released, to test the endings
 * prompt 12: forgetDialogues() lets the Spirit and the Blacksmith introduce themselves again
 * - goTo() lists the spots, goTo("leverF") jumps there, from any scene
 * - openAll(), closeAll() reload the world with every shortcut open or closed; mechanisms() lists the open ones
 * prompt 13: soundLog(), sound("hit", 2) and tuneSound("hit", { volume: 0.7, pitch: [0.8, 0.95] }) find and adjust single sounds by ear
 * prompt 14: give("greatsword") puts any item in the inventory, because the greatsword can't be found in the world yet; give("shard", 10) gives several
 * prompt 15: crossbow() gives the crossbow and 12 bolts
 * - Part of the id is enough; give() lists all items
 * prompt 16: drop(9) lifts him straight up by that many metres and lets go, to test fall damage. It needs open sky above him
 * prompt 17: ladder() puts him at the foot of the tall test ladder in the greybox, ladder(true) at its top; from another scene it loads the greybox first
 * prompt 18: goTo() uses the spots of the active map, and openAll() and closeAll() leave the enemies that stay dead alone
 * prompt 19: finalArena(), geronCourt() and finalChoice() work on both maps, and say so while that part of the map isn't there yet
 */
import * as THREE from "three";
import { game } from "../Game.js";
import { playCutscene } from "../../cutscenes/playCutscene.js";
import { CUTSCENES } from "../../data/cutscenes/index.js";
import { BLACKSMITH_DIALOGUE, SPIRIT_DIALOGUE } from "../../data/npcDialogues.js"; // AIGEN
import { getSeenCutscenes, setSeenCutscenes } from "./SeenCutscenes.js";
import { printFightReports } from "./FightReport.js";
import { formatAbsorption, getPlayerLevel } from "../../data/progression.js"; // AIMOD
import { CLIP_GROUND_SPEEDS } from "../../entities/locomotionRate.js";
import { getDefeatedBosses, markBossDefeated, setAllEchoesAtWins, setDefeatedBosses } from "./BossProgress.js"; // AIGEN
import { ECHO_RELEASE_COSTS } from "../../data/items/echoes/reminiscence_echoes.js"; // AIGEN
import { ITEM_FACTORIES } from "../../data/items/index.js"; // AIGEN
import { BOSS_ARENAS, isArenaReady } from "./BossArenas.js"; // AIGEN
import { MAP } from "../../maps/index.js"; // AIMOD: goTo() spots of the active map
import { isAreaReady, placeEntry } from "../../maps/placement.js"; // AIGEN
import { STATES } from "../../entities/Character.js"; // AIGEN
import { isTitleOpen } from "./MainMenu.js"; // AIGEN
import { SOUND_BANK, playSfx, toggleSoundLog } from "../../audio/SoundFX.js"; // AIGEN
import { MECHANISM_IDS, getOpened, setOpened } from "./Mechanisms.js"; // AIGEN

/** AIGEN
 * prompt 1: what a player who skips some enemies has at each boss (COMBAT_AND_ANIMATION_POLISH_PLAN.md)
 * prompt 2: some of the levels in Vitality. The total level and Vigor stay, because the bosses' damage is tuned to that HP
 */
const LOADOUTS = {
    geron: { sword: 3, levels: { vigor: 13, endurance: 11, vitality: 12, strength: 10, dexterity: 10 } },
    final: { sword: 5, levels: { vigor: 16, endurance: 11, vitality: 12, strength: 10, dexterity: 10 } },
};

/** AIGEN
 * prompt: make the active boss open with a chosen move, a number of times
 * It only keeps the move planned; the boss still has to get into range and be ready to attack, so what follows is a normal combo.
 */
let forced = null; // { boss, id, left, running }
let watchingForced = false; // bound once and never unbound, because a callback that unbinds itself makes the loop skip the next one
function keepForcedMove() {
    if (!forced) return;
    const { boss, id } = forced;
    const move = boss.ai.attackMap.get(id);
    if (!move || boss.isDead || !boss.present || forced.left <= 0) {
        forced = null;
        return;
    }
    const running = boss.ai.currentMove === move;
    if (running && !forced.running) forced.left -= 1;
    forced.running = running;
    if (running || forced.left <= 0) return;
    boss.ai._moveCooldowns.delete(id);
    boss.ai.nextOpener = move;
}

/** AIGEN
 * prompt: add a dev-only noAggro() toggle so enemies ignore the player while exploring the map
 */
let _noAggro = false;
export function isNoAggro() {
    return _noAggro;
}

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
    // AIGEN
    window.forgetDialogues = () => {
        const ids = [SPIRIT_DIALOGUE.id, BLACKSMITH_DIALOGUE.id];
        setSeenCutscenes(getSeenCutscenes().filter((id) => !ids.includes(id)));
        return "forgetDialogues: ok. Talk to the Spirit or the Blacksmith to hear their first lines again";
    };
    // AIGEN
    const bringBack = (boss) => setDefeatedBosses(getDefeatedBosses().filter((id) => id !== boss));
    // AIGEN
    const noArena = (command, boss) => (isArenaReady(BOSS_ARENAS[boss]) ? null : `${command}: the files of this part of the new map haven't arrived yet`);
    window.finalArena = () => {
        const refused = noArena("finalArena", "final_boss"); // AIGEN
        if (refused) return refused;
        bringBack("final_boss"); // AIGEN
        travel("world", { bossArena: "final_boss" });
        return 'finalArena: loading. The fight starts at once. Use damage("40%") for the change';
    };
    window.geronCourt = () => {
        const refused = noArena("geronCourt", "geron"); // AIGEN
        if (refused) return refused;
        bringBack("geron"); // AIGEN
        travel("world", { bossArena: "geron" });
        return 'geronCourt: loading. The fight starts at once';
    };
    window.epilogue = () => {
        travel("epilogue");
        return "epilogue: loading E01 Verdant epilogue diorama";
    };

    /** AIGEN
     * prompt: jump to any lever, gate or the lift from the browser console, and open or close every shortcut
     */
    const notNow = (command) => {
        const player = getPlayer();
        if (isTitleOpen()) return `${command}: start a New Game first`;
        if (!player?.model || !game.Scene?.currentScene) return `${command}: the game hasn't loaded yet`;
        if (player.state === STATES.DEAD) return `${command}: not while dead`;
        if (game.Scene.currentScene.cutscenes?.active) return `${command}: not during a cutscene`;
        return null;
    };
    /** AIGEN
     * prompt 1: jump to the final choice with a chosen number of released Reminiscence Echoes; the travel keeps the list and lowers max HP to match
     * prompt 2: they count as released when the final boss was beaten; the second number is how many of them were released when Geron was beaten
     */
    window.finalChoice = (released = 5, atGeron = Math.min(released, 2)) => {
        const ids = Object.keys(ECHO_RELEASE_COSTS);
        if (!Number.isInteger(released) || released < 0 || released > ids.length) return `finalChoice: give a whole number from 0 to ${ids.length}`;
        if (!Number.isInteger(atGeron) || atGeron < 0 || atGeron > released) return "finalChoice: the second number is how many of them were released before Geron";
        const refused = notNow("finalChoice") ?? noArena("finalChoice", "final_boss"); // AIMOD: + noArena()
        if (refused) return refused;
        getPlayer().releasedEchoes = ids.slice(0, released);
        markBossDefeated("final_boss");
        setAllEchoesAtWins({ geron: atGeron, final_boss: released });
        travel("world", { bossArena: "final_boss" });
        return `finalChoice: loading with ${released} released, ${atGeron} of them before Geron. The echo is in the middle of the pool`;
    };
    window.goTo = (target, yaw = 0) => {
        // AIMOD: accept [x, y, z] coordinates directly as well as named DEBUG_SPOTS
        const isCoords = Array.isArray(target) && target.length === 3 && target.every((n) => typeof n === "number" && Number.isFinite(n));
        const spot = isCoords
            ? { position: target, yaw }
            : (spotNames().includes(target) ? MAP.debugSpots[target] : null);
        if (!spot) return `goTo: pass [x, y, z] or one of ${spotNames().join(", ")}`;
        const refused = notNow("goTo");
        if (refused) return refused;
        const label = isCoords ? `[${target.join(", ")}]` : target;
        if (game.Scene.currentScene.name === "world") {
            const place = placeEntry(game.Scene.currentScene, MAP, spot); // AIMOD: from its marker
            if (!place) return `goTo: the map has no marker for ${label}`;
            placePlayer(getPlayer(), place);
            return `goTo: ${label}`;
        }
        travel("world", { goTo: isCoords ? spot : target });
        return `goTo: loading the world at ${label}`;
    };
    // AIGEN
    window.drop = (metres) => {
        if (!(metres > 0)) return "drop: give a height in metres, for example drop(9)";
        const refused = notNow("drop");
        if (refused) return refused;
        const player = getPlayer();
        if (!player.canMove()) return "drop: stand still first";
        const { x, y, z } = player.model.getPosition();
        moveNow(player.model, x, y + metres, z);
        player.controls.verticalVelocity = 0;
        player.controls.resetFall();
        return `drop: ${metres} m, ${Math.ceil(player.health)} / ${player.stats.maxHealth} HP before the landing`;
    };
    // AIGEN
    window.ladder = (top = false) => {
        const refused = notNow("ladder");
        if (refused) return refused;
        const { currentScene } = game.Scene;
        if (currentScene.name !== "greybox") {
            travel("greybox");
            return "ladder: loading the greybox, then type it again";
        }
        const tall = currentScene.ladders[0];
        const spot = tall.pointAt(top ? -1.6 : 1.6, top ? tall.height : 0);
        placePlayer(getPlayer(), { position: spot.toArray(), yaw: tall.yaw + (top ? Math.PI : 0) });
        return `ladder: ${top ? "top" : "bottom"}`;
    };
    const setAll = (command, ids) => {
        const refused = notNow(command);
        if (refused) return refused;
        const scene = game.Scene.currentScene;
        setOpened([...getOpened().filter((id) => !MECHANISM_IDS.includes(id)), ...ids]); // AIMOD: keep the ids of enemies that stay dead
        // AIMOD: reload greybox in place so openAll()/closeAll() also test the folded greybox ladder (LADDER_TEST)
        if (scene.name === "greybox") {
            travel("greybox");
            return `${command}: reloading greybox`;
        }
        const goTo = nearestSpot(getPlayer(), scene);
        travel("world", { goTo });
        return `${command}: loading the world at ${goTo}`;
    };
    window.openAll = () => setAll("openAll", MECHANISM_IDS);
    window.closeAll = () => setAll("closeAll", []);
    window.mechanisms = () => `mechanisms: open: ${getOpened().join(", ") || "none"}`;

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
        const maxStamina = player.stats.maxStamina; // AIMOD: god() also grants infinite stamina
        Object.defineProperty(player, "health", isOn
            ? { value: maxHealth, writable: true, configurable: true, enumerable: true }
            : { get: () => player.stats.maxHealth, set: () => {}, configurable: true, enumerable: true });
        Object.defineProperty(player, "stamina", isOn
            ? { value: maxStamina, writable: true, configurable: true, enumerable: true }
            : { get: () => player.stats.maxStamina, set: () => {}, configurable: true, enumerable: true });
        return isOn ? "god: off" : "god: on (infinite HP & stamina; fast travel turns it off)";
    };

    // AIGEN: prompt: toggle enemy aggro off so the player can walk the map unattacked
    window.noAggro = () => {
        _noAggro = !_noAggro;
        return _noAggro ? "noAggro: on (enemies will ignore you)" : "noAggro: off";
    };

    window.fightReport = printFightReports;

    /** AIGEN
     * prompt: listen to one file of a sound at a time, log what plays in a fight, and try other values until the page reloads
     */
    window.soundLog = () => `soundLog: ${toggleSoundLog() ? "on" : "off"}`;
    const nextFile = {};
    window.sound = (name, number = null) => {
        const entry = SOUND_BANK[name];
        if (!entry) return `sound: no "${name}". Known: ${Object.keys(SOUND_BANK).join(", ")}`;
        const file = number ?? (nextFile[name] ?? 0) % entry.files.length + 1;
        nextFile[name] = file;
        const item = entry.files[(file - 1) % entry.files.length];
        const played = playSfx(name, { file, at: getPlayer()?.controls?.cameraController?.lockTarget ?? null });
        return `sound: ${name} ${file} of ${entry.files.length}, ${item.file ?? item}${played ? "" : " (not loaded yet, muted or on cooldown)"}`;
    };
    window.tuneSound = (name, values = {}) => {
        const entry = SOUND_BANK[name];
        if (!entry) return `tuneSound: no "${name}"`;
        Object.assign(entry, values);
        return `tuneSound: ${name} volume ${entry.volume ?? 1}, pitch ${JSON.stringify(entry.pitch ?? [1, 1])}`;
    };

    // AIGEN
    window.give = (name, qty = 1) => {
        const ids = Object.keys(ITEM_FACTORIES);
        const inventory = getPlayer()?.inventory;
        if (!inventory) return "give: the game hasn't loaded yet";
        const matches = ids.includes(name) ? [name] : ids.filter((id) => name && id.includes(String(name).toLowerCase()));
        if (matches.length !== 1) return `give: use one of ${(matches.length ? matches : ids).join(", ")}`;
        const count = Math.max(1, Math.floor(qty) || 1);
        if (!inventory.addItem(matches[0], count)) return `give: couldn't add ${matches[0]}`;
        return `give: ${matches[0]}, you have ${inventory.getEntry(matches[0]).qty} now`;
    };

    // AIGEN
    window.crossbow = () => {
        const inventory = getPlayer()?.inventory;
        if (!inventory) return "crossbow: the game hasn't loaded yet";
        inventory.addItem("crossbow");
        inventory.addItem("bolt", 12);
        return "crossbow: a crossbow and 12 bolts are in the inventory. Equip it in either hand";
    };

    // AIGEN
    window.bossMove = (id, times = 1) => {
        const encounter = game.Scene?.currentScene?.bossEncounters?.find((e) => e.active);
        const boss = encounter?.currentForm;
        if (!boss || boss.isDead) return "bossMove: start a boss fight first";
        const openers = boss.ai.attacks.filter((move) => move.isOpener).map((move) => move.id);
        if (!id) return `bossMove: ${boss.config.name} can open with ${openers.join(", ")}`;
        if (!openers.includes(id)) return `bossMove: use one of ${openers.join(", ")}`;
        if (!watchingForced) game.bindToUpdate(keepForcedMove);
        watchingForced = true;
        forced = { boss, id, left: Math.max(1, Math.floor(times) || 1), running: false };
        const { minRange, maxRange } = boss.ai.attackMap.get(id);
        return `bossMove: ${id}, ${forced.left} time(s). Stay ${minRange} to ${maxRange} m away`;
    };

    window.testLoadout = (id) => {
        const player = getPlayer();
        const loadout = LOADOUTS[id];
        if (!loadout) return `testLoadout: use one of ${Object.keys(LOADOUTS).join(", ")}`;
        if (!player?.model) return "testLoadout: the game hasn't loaded yet";
        const weapon = player.inventory.getEquipped("rightHand");
        if (!weapon) return "testLoadout: equip a weapon first";

        weapon.level = loadout.sword;
        game.Event.fire("inventory:equipmentChanged", { slot: "rightHand", item: weapon }); // the HUD shows the level
        player.applyLevels(loadout.levels);
        player.health = player.stats.maxHealth;
        player.stamina = player.stats.maxStamina;
        player.staminaExhausted = false;
        player.inventory.refillBonfireItems();
        return `testLoadout: level ${getPlayerLevel(player.stats.levels)}, ${player.stats.maxHealth} HP, ${player.stats.maxStamina} stamina, ${formatAbsorption(player.stats.damageAbsorption)} absorption, ${weapon.getDisplayName()} (${weapon.getAttack()} attack)`;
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

/** AIGEN
 * prompt: jump to a spot at once, facing its lever, gate or lift
 */
function placePlayer(player, { position: [x, y, z], yaw }) {
    const { model, controls } = player;
    controls.endFogTraverse();
    controls.endMechanism();
    controls.endClimb(); // AIGEN
    controls.verticalVelocity = 0;
    controls.knockback.set(0, 0, 0);
    controls.facingYaw = yaw;
    model.setRotation(0, yaw, 0);
    moveNow(model, x, y + 0.25, z); // AIMOD: shared with drop()
    controls.resetFall(); // AIGEN
    for (const quat of [model._prevQuat, model._currQuat]) quat?.copy(model.root.quaternion);
    controls.cameraController?.setLockTarget(null);
    controls.cameraController?.snapBehindTarget();
}

// AIGEN
function moveNow(model, x, y, z) {
    model.setPosition(x, y, z);
    // The engine puts the last tick's transform back before each tick, which would undo a move made from the console
    for (const pos of [model._prevPos, model._currPos]) pos?.copy(model.root.position);
}

// AIGEN: the spots whose area is on the map
function spotNames() {
    return Object.keys(MAP.debugSpots).filter((name) => isAreaReady(MAP, MAP.debugSpots[name].area));
}

// AIMOD: the spot closest to the player, or the first one from another scene (the lift on the MVP map)
function nearestSpot(player, scene) {
    const names = spotNames();
    if (scene.name !== "world") return names[0];
    const p = player.model.getPosition();
    const distance = (name) => {
        return placeEntry(scene, MAP, MAP.debugSpots[name])?.position.distanceTo(p) ?? Infinity;
    };
    return names.reduce((best, name) => (distance(name) < distance(best) ? name : best));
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
