/** AIGEN
 * One-shot sound effects for combat, footsteps and menus, played through the engine's AudioListener:
 * - SOUND_BANK maps a sound name to its files in public/sounds, volume, pitch range and start offset
 * - playSfx() picks a random file (never the same one twice in a row), varies the pitch, and plays it
 *   positionally at an object or a point when one is given
 * - Each play makes its own THREE.Audio, so sounds can overlap; it is removed when it ends
 * - Respects the master and SFX volume settings; plays nothing until the browser has unlocked audio
 * - Sprint 4: shield block variations, landing, backstep, item pickup, menu, level up, enemy steps/hurt/aggro,
 *   boss roar, plus world sounds (door, lever, gate, lift) ready for playSfx(name, { at: object })
 */
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { STATES } from "../entities/Character.js";

const ROOT = "/sounds/";
const MAX_VOICES = 32;

export const SOUND_BANK = {
    swingSword: {
        files: [
            "Combat/Swings/Sword/eminyildirim_menu_open_01.ogg",
            "Combat/Swings/General/fast_whoosh_03.ogg",
            "Combat/Swings/General/rest_whoosh_air_01.ogg",
            "Combat/Swings/General/eminyildirim_menu_open_02.ogg",
        ],
        volume: 0.75,
        pitch: [0.92, 1.1],
    },
    swingHeavy: {
        files: ["Combat/Swings/Greatsword/eminyildirim_swing_heavy_3.ogg"],
        volume: 1.4,
        pitch: [0.82, 1.0],
    },
    swingPunch: {
        files: [
            "Combat/Swings/Punch/punch_whoosh.ogg",
            "Combat/Swings/Punch/artninja_fist_whoosh.ogg",
        ],
        volume: 0.8,
        pitch: [0.95, 1.12],
    },
    hit: {
        files: [
            "Combat/Hits/Flesh/heavy_chop_01.ogg",
            "Combat/Hits/Flesh/impale_armor_thrust_01.ogg",
            "Combat/Hits/Flesh/impale_armor_thrust_02.ogg",
            "Combat/Hits/Flesh/qubodup_slash_impact.ogg",
        ],
        volume: 0.9,
        pitch: [0.9, 1.08],
        layer: "hitThud",
    },
    hitThud: {
        files: [
            "Combat/Hits/Thud/eminyildirim_enemy_hurt_01.ogg",
            "Combat/Hits/Thud/eminyildirim_enemy_hurt_02.ogg",
            "Combat/Hits/Thud/eminyildirim_enemy_hurt_03.ogg",
        ],
        volume: 0.6,
        pitch: [0.9, 1.05],
    },
    block: {
        files: [
            "Combat/Shield/Block Hit/eminyildirim_block_heavy_2.ogg",
            "Combat/Shield/Block Hit/shield_block_01.ogg",
            "Combat/Shield/Block Hit/shield_block_02.ogg",
            "Combat/Shield/Block Hit/shield_block_03.ogg",
            "Combat/Shield/Block Hit/shield_block_04.ogg",
        ],
        volume: 1.0,
        pitch: [0.92, 1.08],
    },
    guardBreak: {
        files: [
            "Combat/Shield/Guard Break/guard_break.ogg",
            "Combat/Shield/Guard Break/shield_clank_04.ogg",
        ],
        volume: 1.0,
        pitch: [0.95, 1.05],
    },
    parry: {
        files: [
            "Combat/Parry/parry_ring_01.ogg",
            "Combat/Parry/parry_ring_02.ogg",
            "Combat/Parry/parry_ring_03.ogg",
            "Combat/Parry/parry_high_steel_01.ogg",
            "Combat/Parry/parry_high_steel_02.ogg",
        ],
        volume: 1.0,
        pitch: [0.96, 1.04],
    },
    stepStone: {
        files: [
            "Player/Footsteps/Stone/minetest_greave_step_01.ogg",
            "Player/Footsteps/Stone/minetest_greave_step_02.ogg",
            "Player/Footsteps/Stone/minetest_greave_step_03.ogg",
        ],
        volume: 0.55,
        pitch: [0.9, 1.1],
    },
    stepGrass: {
        files: [
            "Player/Footsteps/Grass/minetest_dirt_step_01.ogg",
            "Player/Footsteps/Grass/minetest_dirt_step_02.ogg",
        ],
        volume: 0.9,
        pitch: [0.88, 1.12],
    },
    uiTick: { files: ["UI/Tick/ui_tick_ceramic_01.ogg"], volume: 0.35, pitch: [0.97, 1.03] },
    uiConfirm: { files: ["UI/Confirm/ui_equip_click_01.ogg"], volume: 0.8, pitch: [1, 1] },
    uiBack: { files: ["UI/Back/eminyildirim_cancel_back_01.ogg"], volume: 0.45, pitch: [1, 1] },
    uiOpen: { files: ["UI/Open/ui_menu_open_01.ogg"], volume: 0.6, pitch: [1, 1] },
    uiClose: { files: ["UI/Close/ui_menu_close_01.ogg"], volume: 0.6, pitch: [1, 1] },
    uiError: { files: ["UI/Error/ui_error_01.ogg"], volume: 0.6, pitch: [1, 1] },
    uiStartGame: { files: ["UI/Start Game/ui_start_game_01.ogg"], volume: 0.8, pitch: [1, 1] },
    levelUp: { files: ["UI/Level Up/level_up_01.ogg"], volume: 0.8, pitch: [1, 1] },
    itemAcquired: { files: ["UI/Item Acquired/item_acquired_01.ogg"], volume: 0.7, pitch: [1, 1] },
    itemPickup: {
        files: ["Player/Item Pickup/item_pickup_01.ogg", "Player/Item Pickup/item_pickup_02.ogg"],
        volume: 0.9,
        pitch: [0.95, 1.05],
    },
    land: {
        files: ["Player/Landing/land_01.ogg", "Player/Landing/land_02.ogg", "Player/Landing/land_03.ogg"],
        volume: 0.9,
        pitch: [0.9, 1.05],
    },
    backstep: {
        files: [
            "Player/Backstep/backstep_cloth_01.ogg",
            "Player/Backstep/backstep_cloth_02.ogg",
            "Player/Backstep/backstep_cloth_03.ogg",
        ],
        volume: 0.8,
        pitch: [0.92, 1.08],
    },
    armorRattle: { files: ["Player/Armor Rattle/armor_rattle_01.ogg"], volume: 0.45, pitch: [0.9, 1.1] },
    playerAttackVoice: {
        files: ["Player/Attack Voice/player_attack_voice_01.ogg", "Player/Attack Voice/player_attack_voice_02.ogg"],
        volume: 0.6,
        pitch: [0.95, 1.05],
    },
    enemyStep: {
        files: [
            "Enemies/Footsteps/enemy_step_armor_01.ogg",
            "Enemies/Footsteps/enemy_step_armor_02.ogg",
            "Enemies/Footsteps/enemy_step_armor_03.ogg",
            "Enemies/Footsteps/enemy_step_armor_04.ogg",
        ],
        volume: 0.7,
        pitch: [0.9, 1.1],
    },
    enemyHurt: {
        files: ["Enemies/Hurt/enemy_hurt_01.ogg", "Enemies/Hurt/enemy_hurt_02.ogg", "Enemies/Hurt/enemy_hurt_03.ogg"],
        volume: 0.8,
        pitch: [0.9, 1.1],
    },
    enemyAggro: {
        files: ["Enemies/Aggro/enemy_aggro_01.ogg", "Enemies/Aggro/enemy_aggro_02.ogg", "Enemies/Aggro/enemy_aggro_03.ogg"],
        volume: 0.9,
        pitch: [0.9, 1.05],
    },
    bossRoar: {
        files: ["Bosses/First Remnant/Roar/remnant_roar_01.ogg", "Bosses/First Remnant/Roar/remnant_roar_02.ogg"],
        volume: 1.2,
        pitch: [0.95, 1.05],
    },
    doorOpen: { files: ["World/Door/Open/door_open_01.ogg", "World/Door/Open/door_open_02.ogg"], volume: 1, pitch: [0.95, 1.05] },
    doorClose: { files: ["World/Door/Close/door_close_01.ogg", "World/Door/Close/door_close_02.ogg"], volume: 1, pitch: [0.95, 1.05] },
    doorLocked: { files: ["World/Door/Locked/door_locked_01.ogg"], volume: 0.9, pitch: [1, 1] },
    doorUnlock: { files: ["World/Door/Unlock/door_unlock_01.ogg"], volume: 0.9, pitch: [1, 1] },
    leverPull: { files: ["World/Lever/lever_pull_01.ogg", "World/Lever/lever_pull_02.ogg"], volume: 1, pitch: [0.95, 1.05] },
    gateOpen: { files: ["World/Gate/Open/gate_open_01.ogg"], volume: 1, pitch: [1, 1] },
    gateSlam: { files: ["World/Gate/Slam/gate_slam_01.ogg", "World/Gate/Slam/gate_slam_02.ogg"], volume: 1.1, pitch: [0.95, 1.05] },
    liftStart: { files: ["World/Lift/Start/lift_start_01.ogg"], volume: 1, pitch: [1, 1] },
    liftLoop: { files: ["World/Lift/Loop/lift_loop_01.ogg"], volume: 0.8, pitch: [1, 1] },
    liftStop: { files: ["World/Lift/Stop/lift_stop_01.ogg"], volume: 1, pitch: [1, 1] },
    shieldBash: { files: ["Player/Shield Bash/shield_bash_01.ogg", "Player/Shield Bash/shield_bash_02.ogg", "Player/Shield Bash/shield_bash_03.ogg"], volume: 1, pitch: [0.94, 1.06] },
    enemyAttackVoice: { files: ["Enemies/Attack Voice/enemy_attack_voice_01.ogg", "Enemies/Attack Voice/enemy_attack_voice_02.ogg", "Enemies/Attack Voice/enemy_attack_voice_03.ogg", "Enemies/Attack Voice/enemy_attack_voice_04.ogg", "Enemies/Attack Voice/enemy_attack_voice_05.ogg"], volume: 0.75, pitch: [0.92, 1.08] },
    remnantGrowl: { files: ["Enemies/Remnant Growl/remnant_growl_01.ogg", "Enemies/Remnant Growl/remnant_growl_02.ogg", "Enemies/Remnant Growl/remnant_growl_03.ogg", "Enemies/Remnant Growl/remnant_growl_04.ogg", "Enemies/Remnant Growl/remnant_growl_05.ogg", "Enemies/Remnant Growl/remnant_growl_06.ogg"], volume: 0.85, pitch: [0.9, 1.08] },
    remnantClaw: { files: ["Enemies/Remnant Claw/remnant_claw_swipe_01.ogg", "Enemies/Remnant Claw/remnant_claw_swipe_02.ogg", "Enemies/Remnant Claw/remnant_claw_swipe_03.ogg"], volume: 0.9, pitch: [0.92, 1.08] },
    geronAttack: { files: ["Bosses/Geron/Attack Voice/geron_attack_voice_01.ogg", "Bosses/Geron/Attack Voice/geron_attack_voice_02.ogg", "Bosses/Geron/Attack Voice/geron_attack_voice_03.ogg", "Bosses/Geron/Attack Voice/geron_attack_voice_04.ogg"], volume: 1, pitch: [0.96, 1.04] },
    geronHurt: { files: ["Bosses/Geron/Hurt/geron_hurt_01.ogg", "Bosses/Geron/Hurt/geron_hurt_02.ogg", "Bosses/Geron/Hurt/geron_hurt_03.ogg"], volume: 0.95, pitch: [0.95, 1.05] },
    geronGrab: { files: ["Bosses/Geron/Grab/geron_grab_01.ogg"], volume: 1, pitch: [1, 1] },
    geronPhase: { files: ["Bosses/Geron/Phase Transition/geron_phase_change_01.ogg"], volume: 1.1, pitch: [1, 1] },
    geronDefeat: { files: ["Bosses/Geron/Defeat/geron_defeat_01.ogg"], volume: 1.1, pitch: [1, 1] },
    kingAttack: { files: ["Bosses/The King/Attack Voice/king_attack_voice_01.ogg", "Bosses/The King/Attack Voice/king_attack_voice_02.ogg", "Bosses/The King/Attack Voice/king_attack_voice_03.ogg", "Bosses/The King/Attack Voice/king_attack_voice_04.ogg"], volume: 1, pitch: [0.96, 1.04] },
    kingHurt: { files: ["Bosses/The King/Hurt/king_hurt_01.ogg", "Bosses/The King/Hurt/king_hurt_02.ogg", "Bosses/The King/Hurt/king_hurt_03.ogg"], volume: 0.95, pitch: [0.95, 1.05] },
    kingGrab: { files: ["Bosses/The King/Grab/king_grab_01.ogg"], volume: 1, pitch: [1, 1] },
    firstRemnantGrab: { files: ["Bosses/First Remnant/Grab/first_remnant_grab_01.ogg"], volume: 1.1, pitch: [1, 1] },
    echoRestSit: { files: ["World/Memory Echo/Rest Sit/echo_rest_sit_01.ogg"], volume: 0.9, pitch: [1, 1] },
    echoRestKindle: { files: ["World/Memory Echo/Rest Kindle/echo_rest_kindle_01.ogg"], volume: 0.8, pitch: [1, 1] },
    echoRestLoop: { files: ["World/Memory Echo/Rest Loop/echo_rest_loop_01.ogg"], volume: 0.55, pitch: [1, 1] },
    echoRestStand: { files: ["World/Memory Echo/Rest Stand/echo_rest_stand_01.ogg"], volume: 0.9, pitch: [1, 1] },
    echoRelease: { files: ["World/Reminiscence Echo/Release/echo_release_01.ogg"], volume: 0.9, pitch: [1, 1] },
};

const buffers = new Map();
const lastPick = new Map();
const voices = new Set();
let preloadStarted = false;

function loadFile(file) {
    if (buffers.has(file) || !game?.Audio) return;
    buffers.set(file, null);
    game.Audio.loadBuffer(ROOT + file)
        .then((buffer) => buffers.set(file, buffer))
        .catch((err) => {
            buffers.delete(file);
            console.warn(`[SoundFX] Could not load ${ROOT + file}`, err);
        });
}

export function preloadSounds() {
    if (preloadStarted) return;
    preloadStarted = true;
    for (const entry of Object.values(SOUND_BANK)) {
        for (const file of entry.files) loadFile(file);
    }
}

function pickFile(name, files) {
    if (files.length === 1) return files[0];
    const last = lastPick.get(name);
    let file = files[Math.floor(Math.random() * files.length)];
    if (file === last) file = files[(files.indexOf(file) + 1) % files.length];
    lastPick.set(name, file);
    return file;
}

function worldPosition(at) {
    if (!at) return null;
    if (at.isVector3) return at;
    if (Array.isArray(at)) return new THREE.Vector3(at[0], at[1], at[2]);
    const pos = at.model?.getPosition?.() ?? at.getPosition?.() ?? at.position;
    if (!pos) return null;
    return new THREE.Vector3(pos.x, pos.y + (at.model ? 1.2 : 0), pos.z);
}

export function playSfx(name, { at = null, volume = 1, pitch = null, loop = false } = {}) {
    const entry = SOUND_BANK[name];
    const audio = game?.Audio;
    if (!entry || !audio) return null;
    if (!preloadStarted) preloadSounds();
    if (audio.listener.context.state !== "running" || audio.muted) return null;
    if (voices.size >= MAX_VOICES) return null;

    const file = pickFile(name, entry.files);
    const buffer = buffers.get(file);
    if (!buffer) {
        loadFile(file);
        return null;
    }

    const position = worldPosition(at);
    const scene = game.Scene?.currentScene?.root;
    const sound = position && scene
        ? new THREE.PositionalAudio(audio.listener)
        : new THREE.Audio(audio.listener);

    sound.setBuffer(buffer);
    const [lo, hi] = pitch ?? entry.pitch ?? [1, 1];
    sound.setPlaybackRate(lo + Math.random() * (hi - lo));
    sound.setVolume((entry.volume ?? 1) * volume * audio.getChannelVolume("sfx"));
    if (entry.offset) sound.offset = entry.offset;
    if (loop) sound.setLoop(true);

    if (sound.isPositionalAudio) {
        sound.setRefDistance(3);
        sound.setMaxDistance(45);
        sound.setRolloffFactor(1.2);
        sound.position.copy(position);
        scene.add(sound);
    }

    sound.onEnded = function onEnded() {
        this.isPlaying = false;
        voices.delete(this);
        this.removeFromParent();
        try { this.disconnect(); } catch { }
    };
    voices.add(sound);
    sound.play();

    if (entry.layer) playSfx(entry.layer, { at, volume });
    return sound;
}

export function stopAllSfx() {
    for (const sound of voices) {
        try { sound.stop(); } catch { }
        sound.onEnded();
    }
}

const HEAVY_WEAPON = /great|halberd|hammer|axe|claymore/i;

export function playPlayerSwing(step, weapon, isHeavy = false, isTwoHanding = false) {
    if (step?.punch) return playSfx("swingPunch");
    if (step?.bash) return playSfx("shieldBash");
    const heavyWeapon = HEAVY_WEAPON.test(weapon?.id ?? weapon?.name ?? "");
    if (isHeavy && Math.random() < 0.5) playSfx("playerAttackVoice");
    if (heavyWeapon || (isHeavy && isTwoHanding)) return playSfx("swingHeavy");
    return playSfx("swingSword", { pitch: isHeavy ? [0.84, 0.94] : null });
}

const BOSS_VOICES = {
    geron: { attack: "geronAttack", hurt: "geronHurt", grab: "geronGrab" },
    king: { attack: "kingAttack", hurt: "kingHurt", grab: "kingGrab" },
    first_remnant: { attack: "remnantGrowl", hurt: null, grab: "firstRemnantGrab" },
};
const REMNANT = /remnant/i;
const voiceCooldown = new WeakMap();

function voiceReady(enemy, cooldown) {
    const now = performance.now() / 1000;
    if ((voiceCooldown.get(enemy) ?? 0) > now) return false;
    voiceCooldown.set(enemy, now + cooldown);
    return true;
}

function playAttackVoice(enemy) {
    const id = enemy?.config?.id ?? "";
    const boss = BOSS_VOICES[id];
    if (boss) {
        if (Math.random() < 0.6 && voiceReady(enemy, 1.2)) playSfx(boss.attack, { at: enemy });
    } else if (REMNANT.test(id)) {
        if (Math.random() < 0.5 && voiceReady(enemy, 1.5)) playSfx("remnantGrowl", { at: enemy });
    } else if (Math.random() < 0.35 && voiceReady(enemy, 2)) {
        playSfx("enemyAttackVoice", { at: enemy });
    }
}

export function playEnemyHurt(enemy) {
    const id = enemy?.config?.id ?? "";
    const boss = BOSS_VOICES[id];
    if (boss) {
        if (boss.hurt && Math.random() < 0.5 && voiceReady(enemy, 1.5)) playSfx(boss.hurt, { at: enemy });
    } else if (REMNANT.test(id)) {
        if (Math.random() < 0.6 && voiceReady(enemy, 0.8)) playSfx("remnantGrowl", { at: enemy, pitch: [1.05, 1.2] });
    } else if (!enemy?.config?.isBoss && Math.random() < 0.6) {
        playSfx("enemyHurt", { at: enemy });
    }
}

export function playEnemyGrab(enemy) {
    const grab = BOSS_VOICES[enemy?.config?.id ?? ""]?.grab;
    if (grab) playSfx(grab, { at: enemy });
}

export function stopSfx(sound) {
    if (!sound) return;
    try { sound.stop(); } catch { }
    sound.onEnded?.();
}

export function playEnemySwing(enemy, move) {
    const weapon = enemy?.config?.weapon;
    const weaponName = `${weapon?.id ?? ""} ${weapon?.modelUrl ?? ""} ${move?.id ?? ""} ${move?.name ?? ""}`;
    playAttackVoice(enemy);
    if (REMNANT.test(enemy?.config?.id ?? "") && !weapon) return playSfx("remnantClaw", { at: enemy });
    if (move?.punch) return playSfx("swingPunch", { at: enemy });
    if (HEAVY_WEAPON.test(weaponName) || move?.heavy) return playSfx("swingHeavy", { at: enemy });
    return playSfx("swingSword", { at: enemy });
}

const STRIDE = {
    [STATES.WALK]: 1.0,
    [STATES.JOG]: 1.55,
    [STATES.SPRINT]: 2.1,
    [STATES.CLIMB]: 0.9,
    [STATES.DESCEND]: 0.9,
};

const stepState = { last: null, travelled: 0, wasAirborne: false, lastState: null };

function surfaceAt(pos) {
    const sceneName = game.Scene?.currentScene?.name;
    if (sceneName === "world" && pos.x < 114 && pos.y > -12) return "stepGrass";
    return "stepStone";
}

export function updateFootsteps(player, dt) {
    const model = player?.model;
    if (!model) return;
    const pos = model.getPosition();
    const grounded = player.cc?.grounded ?? true;

    if (!stepState.last) {
        stepState.last = pos.clone();
        return;
    }

    if (grounded && stepState.wasAirborne && player.state !== STATES.DEAD) {
        playSfx("land");
        playSfx(surfaceAt(pos), { volume: 1.2, pitch: [0.8, 0.9] });
        stepState.travelled = 0;
    }
    if (player.state !== stepState.lastState) {
        if (player.state === STATES.BACKSTEP) playSfx("backstep");
        stepState.lastState = player.state;
    }
    stepState.wasAirborne = !grounded && player.state === STATES.FALL;

    const dx = pos.x - stepState.last.x;
    const dz = pos.z - stepState.last.z;
    stepState.last.copy(pos);

    const stride = STRIDE[player.state];
    if (!grounded || !stride) {
        stepState.travelled = Math.min(stepState.travelled, stride ? stride * 0.5 : 0);
        return;
    }

    const moved = Math.hypot(dx, dz);
    if (moved > 3) return;
    stepState.travelled += moved;
    if (stepState.travelled >= stride) {
        stepState.travelled -= stride;
        playSfx(surfaceAt(pos), { volume: player.state === STATES.SPRINT ? 1.15 : 1 });
        if (player.state === STATES.SPRINT && Math.random() < 0.35) playSfx("armorRattle");
    }
}

export function resetFootsteps() {
    stepState.last = null;
    stepState.travelled = 0;
    stepState.wasAirborne = false;
    stepState.lastState = null;
    enemyState.clear();
}

const ENEMY_STRIDE = 1.7;
const AGGRO_COOLDOWN = 8;
const CALM_STATES = new Set(["idle", "return_home"]);
const enemyState = new Map();

export function updateEnemySounds(enemies, player, dt) {
    const playerPos = player?.model?.getPosition?.();
    for (const enemy of enemies ?? []) {
        if (!enemy?.model || enemy.isDead || enemy.dormant) {
            enemyState.delete(enemy);
            continue;
        }
        const pos = enemy.model.getPosition();
        let st = enemyState.get(enemy);
        if (!st) {
            st = { last: pos.clone(), travelled: 0, aiState: enemy.ai?.aiState, cooldown: 0 };
            enemyState.set(enemy, st);
            continue;
        }
        st.cooldown = Math.max(0, st.cooldown - dt);

        const aiState = enemy.ai?.aiState;
        if (CALM_STATES.has(st.aiState) && aiState && !CALM_STATES.has(aiState) && st.cooldown <= 0) {
            if (!enemy.config?.isBoss) playSfx("enemyAggro", { at: enemy });
            st.cooldown = AGGRO_COOLDOWN;
        }
        st.aiState = aiState;

        const moved = Math.hypot(pos.x - st.last.x, pos.z - st.last.z);
        st.last.copy(pos);
        if (moved > 3) continue;
        if (playerPos && pos.distanceTo(playerPos) > 35) {
            st.travelled = 0;
            continue;
        }
        st.travelled += moved;
        if (st.travelled >= ENEMY_STRIDE) {
            st.travelled -= ENEMY_STRIDE;
            const boss = enemy.config?.isBoss;
            playSfx("enemyStep", { at: enemy, volume: boss ? 1.3 : 1, pitch: boss ? [0.7, 0.8] : null });
        }
    }
}