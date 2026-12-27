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
const POSITIONAL_LEVEL = 0.45; // AIGEN: sounds placed in the world come out about twice as loud as the others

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
        files: ["Combat/Swings/Greatsword/squirrel404_greatsword_ring.ogg"], // AIMOD: eminyildirim_swing_heavy_3 sounded like the straight sword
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
    // AIGEN: hits on armor. An enemy picks it with hitSound in its config
    hitMetal: {
        files: [
            "Combat/Hits/Metal/alert_steel_draw_01.ogg",
            "Combat/Hits/Metal/alert_steel_draw_02.ogg",
            "Combat/Hits/Metal/eminyildirim_aggro_steel_01.ogg",
            "Combat/Hits/Metal/eminyildirim_aggro_steel_02.ogg",
        ],
        volume: 0.9,
        pitch: [0.9, 1.08],
        layer: "hitThud",
    },
    // AIGEN: the two beats of a riposte or backstab: the stab, then pulling the blade out
    criticalImpale: {
        files: ["Combat/Critical Hit/Impale/eminyildirim_ripout_slam_1.ogg"], // AIMOD: the slam replaces the bone crunch; it hits right at the start, so no offset
        volume: 0.8,
        pitch: [0.95, 1.05],
        layer: "hit", // AIMOD: a normal flesh hit under it, which brings its own hitThud
    },
    criticalRipOut: {
        files: ["Combat/Critical Hit/Rip Out/eminyildirim_ripout_crunch_1.ogg"], // AIMOD: the slam moved to the impale
        volume: 0.8,
        pitch: [0.95, 1.05],
        layer: "hit", // AIMOD: a normal flesh hit under it, which brings its own hitThud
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
            "Combat/Parry/parry_chime.ogg", // AIGEN
        ],
        volume: 1.0,
        pitch: [0.96, 1.04],
    },
    // AIGEN: an enemy's posture is gone and it can be riposted
    postureBreak: { files: ["Combat/Posture Break/eminyildirim_stagger_slam_2.ogg"], volume: 0.7, pitch: [0.94, 1.06] },
    // AIGEN: an enemy starts an attack that makes its weapon glow
    attackWarning: {
        files: [
            "Combat/Attack Telegraph/eminyildirim_telegraph_windup_01.ogg",
            "Combat/Attack Telegraph/eminyildirim_telegraph_windup_02.ogg",
        ],
        volume: 0.6,
        pitch: [0.95, 1.05],
    },
    stepStone: {
        files: [
            "Player/Footsteps/Stone/minetest_greave_step_01.ogg",
            "Player/Footsteps/Stone/minetest_greave_step_02.ogg",
            "Player/Footsteps/Stone/minetest_greave_step_03.ogg",
        ],
        volume: 0.08, // AIMOD: was 0.28; now the quiet layer over stepThud
        pitch: [0.9, 1.1],
    },
    stepGrass: {
        files: [
            "Player/Footsteps/Grass/minetest_dirt_step_01.ogg",
            "Player/Footsteps/Grass/minetest_dirt_step_02.ogg",
        ],
        volume: 0.45, // AIMOD: half, the steps were too loud
        pitch: [0.88, 1.12],
    },
    uiTick: { files: ["UI/Tick/ui_tick_ceramic_01.ogg"], volume: 0.25, pitch: [0.97, 1.03] },
    uiConfirm: { files: ["UI/Confirm/ui_equip_click_01.ogg"], volume: 0.8, pitch: [1, 1] },
    uiBack: { files: ["UI/Back/eminyildirim_cancel_back_01.ogg"], volume: 0.15, pitch: [1, 1] },
    uiOpen: { files: ["UI/Open/ui_menu_open_01.ogg"], volume: 1.1, pitch: [1, 1] },
    uiClose: { files: ["UI/Close/ui_menu_close_01.ogg"], volume: 1.5, pitch: [1, 1] },
    uiError: { files: ["UI/Error/ui_error_01.ogg"], volume: 0.9, pitch: [1, 1] },
    // AIGEN: sounds for equipping gear and for upgrading a weapon (its file starts with 0.1 s of silence)
    uiEquip: { files: ["UI/Equip/eminyildirim_confirm_steel_02.ogg"], volume: 0.3, pitch: [1, 1] },
    weaponUpgrade: {
        files: ["World/Weapon Upgrade/eminyildirim_aggro_cue_02.ogg"],
        volume: 0.8,
        pitch: [1, 1],
        offset: 0.1,
    },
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
    /** AIGEN
     * prompt 1: a roll is a whoosh, then a thud when the body meets the ground
     * prompt 2: always layer three sounds: the whoosh, the body drop, then the armor rustling
     * prompt 3: the whoosh comes with the landing, not at the button press
     * prompt 4: lower the whole roll; the three volumes were always scaled together
     * Played together by playRoll(). The two heavy drops start with silence, which the offset skips.
     */
    rollWhoosh: {
        files: ["Player/Roll/Whoosh/davedes_quick_chop.ogg", "Player/Roll/Whoosh/davedes_thrust_pierce.ogg"],
        volume: 0.08,
        pitch: [0.9, 1.05],
    },
    rollDrop: {
        files: [
            { file: "Player/Roll/Layer 1/impale_flesh_pierce_02.ogg", offset: 0.08, volume: 0.45 },
            { file: "Player/Roll/Layer 1/player_death_heavy_drop_01.ogg", offset: 0.62 },
            { file: "Player/Roll/Layer 1/player_death_heavy_drop_02.ogg", offset: 0.72 },
        ],
        volume: 0.145,
        pitch: [0.95, 1.08],
    },
    rollArmor: { files: ["Player/Roll/Layer 2/Dogde Roll Armor.ogg"], volume: 0.07, pitch: [0.94, 1.06] }, // AIMOD: as loud as the sprint's armorRattle
    /** AIGEN
     * prompt 1: a drink, with the healing on top
     * prompt 2: only the ember healing sound, without the herbal one
     */
    flaskDrink: {
        files: ["Player/Flask/Layer 2/Flask Drink 1.ogg"],
        volume: 0.6,
        pitch: [0.95, 1.05],
        layer: "flaskEmber",
    },
    flaskEmber: {
        files: ["Player/Flask/Layer 1/flask_heal_ember_01.ogg"],
        volume: 0.5,
        pitch: [0.97, 1.03],
    },
    // AIGEN: only the first grunt, and not on every hit of a combo. Grunt 2 is one long recording, unused for now
    playerHurt: { files: ["Player/Hurt/Grunt 1.ogg"], volume: 0.8, pitch: [0.94, 1.06], cooldown: 2 },
    /** AIMOD
     * prompt 1: heard on every sprint step, at a very low volume
     * prompt 2: a different pitch for every rustle, but not too far off
     * prompt 3: on walking and jogging steps too
     * One file at five pitches; the same one never comes twice in a row.
     */
    armorRattle: {
        files: [0.92, 0.96, 1, 1.04, 1.08].map((pitch) => ({
            file: "Player/Armor Rattle/armor_rattle_01.ogg",
            pitch: [pitch, pitch],
        })),
        volume: 0.07,
    },
    playerAttackVoice: {
        files: ["Player/Attack Voice/player_attack_voice_01.ogg", "Player/Attack Voice/player_attack_voice_02.ogg"],
        volume: 0.6,
        pitch: [0.95, 1.05],
    },
    /** AIGEN
     * prompt: play the enemies' footstep thuds at a much lower pitch, only on concrete, with the player's stone steps quietly on top; the player uses the same sounds
     */
    stepThud: {
        files: [
            "Enemies/Footsteps/enemy_step_armor_01.ogg",
            "Enemies/Footsteps/enemy_step_armor_02.ogg",
            "Enemies/Footsteps/enemy_step_armor_03.ogg",
            "Enemies/Footsteps/enemy_step_armor_04.ogg",
        ],
        volume: 0.315, // AIMOD: was 0.7, too loud
        pitch: [0.5, 0.6],
        layer: "stepStone",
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
    // AIGEN: lighting a Memory Echo, and travelling between two
    echoActivate: { files: ["World/Memory Echo/Activate/pray_chime_copper_bells_01.ogg"], volume: 0.7, pitch: [1, 1] },
    fastTravel: {
        files: ["World/Memory Echo/Fast Travel/rest_whoosh_transition_01.ogg"],
        volume: 0.5,
        pitch: [1, 1],
        layer: "fastTravelMist",
    },
    fastTravelMist: { files: ["World/Memory Echo/Fast Travel/fog_gate_mist_01.ogg"], volume: 0.9, pitch: [1, 1] },
    doorOpen: { files: ["World/Door/Open/door_open_01.ogg", "World/Door/Open/door_open_02.ogg"], volume: 1, pitch: [0.95, 1.05] },
    doorClose: { files: ["World/Door/Close/door_close_01.ogg", "World/Door/Close/door_close_02.ogg"], volume: 1, pitch: [0.95, 1.05] },
    doorLocked: { files: ["World/Door/Locked/door_locked_01.ogg"], volume: 0.9, pitch: [1, 1] },
    doorUnlock: { files: ["World/Door/Unlock/door_unlock_01.ogg"], volume: 0.9, pitch: [1, 1] },
    leverPull: { files: ["World/Lever/lever_pull_01.ogg", "World/Lever/lever_pull_02.ogg"], volume: 1, pitch: [0.95, 1.05] },
    gateOpen: { files: ["World/Gate/Open/gate_open_01.ogg"], volume: 1, pitch: [1, 1] },
    gateSlam: { files: ["World/Gate/Slam/gate_slam_01.ogg", "World/Gate/Slam/gate_slam_02.ogg"], volume: 1.1, pitch: [0.95, 1.05] },
    liftStart: { files: ["World/Lift/Start/lift_start_01.ogg"], volume: 1, pitch: [1, 1] },
    // AIMOD: ancient gears for the ride; offset skips the quiet start, and the file is much louder than the old loop
    liftLoop: { files: ["World/Lift/Loop/dragon-studio-ancient-mechanical-gears-487670.mp3"], volume: 0.3, pitch: [1, 1], offset: 0.5 },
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
    /** AIGEN
     * prompt: dying sounds: the player's death cry, the "YOU DIED" toll, enemy death voices, the body hitting the ground and the dissolve
     * The death cry is the last, longest grunt of Grunt 2.ogg (4.98 s to 6.42 s), which the sound list says to cut in code.
     */
    echoConsume: {
        files: ["World/Memory Consume/eminyildirim_soul_fade_01.ogg", "World/Memory Consume/eminyildirim_soul_fade_02.ogg"],
        volume: 0.8,
        pitch: [0.96, 1.04],
    },
    playerDeathCry: { files: [{ file: "Player/Hurt/Grunt 2.ogg", offset: 4.98, duration: 1.44 }], volume: 0.5, pitch: [0.95, 1.02] },
    youDied: { files: ["Player/You Died Text/you_died_scary_toll_01.ogg"], volume: 0.9, pitch: [1, 1] },
    enemyDeathVoice: {
        files: [
            "Enemies/Death Voice/enemy_hurt_vocal_01.ogg",
            "Enemies/Death Voice/enemy_hurt_vocal_02.ogg",
            "Enemies/Death Voice/enemy_hurt_vocal_03.ogg",
            "Enemies/Death Voice/enemy_hurt_vocal_05.ogg",
        ],
        volume: 0.85,
        pitch: [0.9, 1.05],
    },
    bodyDrop: { files: ["Combat/Body Drop/ripout_flesh_tear_01.ogg", "Combat/Body Drop/ripout_flesh_tear_02.ogg"], volume: 0.45, pitch: [0.82, 0.95] },
    deathDissolve: { files: ["Combat/Death Dissolve/dissolve_air_exhale_01.ogg"], volume: 0.6, pitch: [0.95, 1.05] },
    /** AIGEN
     * prompt: the bosses' last sounds: the First Remnant's hurt, phase change, charge cry and defeat, the shockwave,
     * the King falling before his transformation, and the victory sound under "RUMINATION VANQUISHED"
     */
    remnantHurt: {
        files: ["Bosses/First Remnant/Hurt/eminyildirim_boss_slam_01.ogg", "Bosses/First Remnant/Hurt/eminyildirim_boss_slam_02.ogg", "Bosses/First Remnant/Hurt/eminyildirim_boss_slam_deep_03.ogg", "Bosses/First Remnant/Hurt/eminyildirim_boss_slam_deep_04.ogg"],
        volume: 0.75,
        pitch: [0.94, 1.06],
    },
    remnantCharge: { files: ["Bosses/First Remnant/Aggro Charge/eminyildirim_aggro_charge_01.ogg", "Bosses/First Remnant/Aggro Charge/eminyildirim_aggro_charge_02.ogg"], volume: 0.9, pitch: [0.95, 1.03] },
    remnantPhase: {
        files: ["Bosses/First Remnant/Phase Transition/baradari_dark_swell_01.ogg", "Bosses/First Remnant/Phase Transition/blender_phase2_eruption_01.ogg", "Bosses/First Remnant/Phase Transition/blender_void_omen_01.ogg"],
        volume: 0.7,
        pitch: [1, 1],
        layer: "remnantSurge",
    },
    remnantSurge: { files: ["Bosses/First Remnant/Phase Transition/eminyildirim_phase2_surge_01.ogg", "Bosses/First Remnant/Phase Transition/eminyildirim_phase2_surge_02.ogg"], volume: 0.8, pitch: [1, 1] },
    bossShockwave: { files: ["Bosses/Shared/Shockwave/baradari_boss_shockwave_01.ogg", "Bosses/Shared/Shockwave/baradari_boss_shockwave_02.ogg"], volume: 2.4, pitch: [0.95, 1.05] }, // AIMOD: was 1.0, too quiet: the files are mostly deep bass and play some metres away
    /** AIGEN
     * prompt: Geron's shockwave needs to be a lot louder
     * His wave is met 5 to 14 m away, where a normal sound has already faded, so it stays at full volume up to 10 m (refDistance).
     * Breaking rock on top, because the shockwave files are mostly deep bass that small speakers barely play.
     */
    groundShockwave: {
        files: ["Bosses/Shared/Shockwave/baradari_boss_shockwave_01.ogg", "Bosses/Shared/Shockwave/baradari_boss_shockwave_02.ogg"],
        volume: 2.4,
        pitch: [0.95, 1.05],
        refDistance: 10,
        layer: "groundBreak",
    },
    groundBreak: { files: ["World/Castle Collapse/gregorquendel_rock_break.ogg"], volume: 2.6, pitch: [0.92, 1.05], refDistance: 10 },
    kingFall: { files: ["Bosses/Rumination Vanquished Text/boss_death_dramatic_02.ogg"], volume: 0.75, pitch: [1, 1] },
    remnantDefeat: { files: ["Bosses/Rumination Vanquished Text/boss_death_implosion_01.ogg"], volume: 1.0, pitch: [1, 1], layer: "bossCollapse" },
    bossCollapse: { files: ["Bosses/Rumination Vanquished Text/boss_death_distant_collapse_01.ogg"], volume: 0.8, pitch: [1, 1] },
    bossVictory: { files: ["Bosses/Rumination Vanquished Text/blender_boss_deathflash_01.ogg"], volume: 0.7, pitch: [1, 1] },
};

const buffers = new Map();
const lastPick = new Map();
const lastPlayed = new Map(); // AIGEN: for cooldowns
const voices = new Set();
let preloadStarted = false;

/** AIGEN
 * prompt: mute the scene's audio while the main menu is up
 * Only menu sounds (the `ui` names) play then; WorldAmbientAudio pauses its loops.
 */
let sceneMuted = false;

export function setSceneMuted(muted) {
    if (muted && !sceneMuted) stopAllSfx();
    sceneMuted = muted;
}

export function isSceneMuted() {
    return sceneMuted;
}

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

/** AIGEN: sounds still playing (a loop, a long one) follow the SFX volume when it changes in Settings */
let lastSfxChannel = null;
function followSfxVolume() {
    const channel = game?.Audio?.getChannelVolume("sfx");
    if (channel === undefined || channel === lastSfxChannel) return;
    lastSfxChannel = channel;
    for (const sound of voices) {
        if (sound.userData.sfxLevel !== undefined) sound.setVolume(sound.userData.sfxLevel * channel);
    }
}

export function preloadSounds() {
    if (preloadStarted) return;
    preloadStarted = true;
    game?.bindToUpdate?.(followSfxVolume); // AIGEN
    for (const entry of Object.values(SOUND_BANK)) {
        for (const item of entry.files) loadFile(item.file ?? item); // AIMOD: an item can be a part of a file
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

/** AIGEN
 * prompt: enemy hits and ripostes are barely hearable
 * Three.js only moves a new sound to its place on the next frame. Until then it would play from the middle of the map, and a hit is loudest in that first moment.
 */
function placePanner(sound) {
    const { x, y, z } = sound.getWorldPosition(new THREE.Vector3());
    const { panner } = sound;
    if (!panner.positionX) return panner.setPosition(x, y, z);
    const now = sound.context.currentTime;
    panner.positionX.setValueAtTime(x, now);
    panner.positionY.setValueAtTime(y, now);
    panner.positionZ.setValueAtTime(z, now);
}

/** AIMOD
 * prompt 1: skip the silence at the start of a file, and start a sound a moment later, for the silent moments that already have files
 * prompt 2: a cooldown, so the player doesn't grunt on every hit
 * - An item in `files` is a path, or { file, offset, volume, pitch } to change the entry for that file only
 * - `cooldown` in an entry is the least time in seconds between two plays
 * - `delay` is in seconds, for a sound that belongs to a later moment of an animation
 * - `layered: false` leaves out the entry's `layer`
 */
export function playSfx(name, { at = null, volume = 1, pitch = null, loop = false, delay = 0, layered = true } = {}) {
    const entry = SOUND_BANK[name];
    const audio = game?.Audio;
    if (!entry || !audio) return null;
    if (!preloadStarted) preloadSounds();
    if (audio.listener.context.state !== "running" || audio.muted) return null;
    if (sceneMuted && !name.startsWith("ui")) return null; // AIGEN: the title screen is up
    if (voices.size >= MAX_VOICES) return null;
    // AIGEN: at 0% play nothing at all, because setVolume() fades down from full and lets a short click through
    const level = (entry.volume ?? 1) * volume * audio.getChannelVolume("sfx");
    if (level <= 0) return null;

    const now = audio.listener.context.currentTime;
    if (entry.cooldown && now - (lastPlayed.get(name) ?? -Infinity) < entry.cooldown) return null;

    const item = pickFile(name, entry.files);
    const file = item.file ?? item;
    const buffer = buffers.get(file);
    if (!buffer) {
        loadFile(file);
        return null;
    }

    lastPlayed.set(name, now);

    const position = worldPosition(at);
    const scene = game.Scene?.currentScene?.root;
    const sound = position && scene
        ? new THREE.PositionalAudio(audio.listener)
        : new THREE.Audio(audio.listener);

    sound.setBuffer(buffer);
    const [lo, hi] = pitch ?? item.pitch ?? entry.pitch ?? [1, 1];
    sound.setPlaybackRate(lo + Math.random() * (hi - lo));
    const finalLevel = level * (item.volume ?? 1) * (sound.panner ? POSITIONAL_LEVEL : 1); // AIGEN: level is worked out above
    sound.setVolume(finalLevel);
    sound.userData.sfxLevel = finalLevel / audio.getChannelVolume("sfx"); // AIGEN: so a long sound follows the SFX slider
    sound.offset = item.offset ?? entry.offset ?? 0;
    sound.duration = item.duration ?? entry.duration; // AIGEN: play only part of a file
    if (loop) sound.setLoop(true);

    if (sound.panner) { // AIMOD: was isPositionalAudio, which Three.js doesn't have, so every enemy sound stayed in the middle of the map
        sound.setRefDistance(entry.refDistance ?? 3); // AIMOD: an entry can carry farther before it fades
        sound.setMaxDistance(45);
        sound.setRolloffFactor(1.2);
        sound.position.copy(position);
        scene.add(sound);
        placePanner(sound); // AIGEN
    }

    sound.onEnded = function onEnded() {
        this.isPlaying = false;
        voices.delete(this);
        this.removeFromParent();
        try { this.disconnect(); } catch { }
    };
    voices.add(sound);
    sound.play(delay);

    if (entry.layer && layered) playSfx(entry.layer, { at, volume, delay });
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

/** AIGEN
 * prompt: claws, shoves, hilt strikes and shield bashes must not sound like a blade
 * A move with its own hitbox doesn't hit with the weapon. Bosses are left out: they get their own attack sounds.
 */
function isBladeless(enemy, move) {
    if (enemy?.config?.isBoss) return false;
    return !enemy?.config?.weapon || Boolean(move?.hitbox || move?.hitboxes?.length);
}

const BOSS_VOICES = {
    geron: { attack: "geronAttack", hurt: "geronHurt", grab: "geronGrab" },
    king: { attack: "kingAttack", hurt: "kingHurt", grab: "kingGrab" },
    first_remnant: { attack: "remnantGrowl", hurt: "remnantHurt", grab: "firstRemnantGrab" },
};
const REMNANT = /remnant/i;
const voiceCooldown = new WeakMap();

function voiceReady(enemy, cooldown) {
    const now = performance.now() / 1000;
    if ((voiceCooldown.get(enemy) ?? 0) > now) return false;
    voiceCooldown.set(enemy, now + cooldown);
    return true;
}

const CHARGE_MOVES = /^(burst|grab)/; // AIGEN: the First Remnant's big moves get its charge cry

function playAttackVoice(enemy, move) {
    const id = enemy?.config?.id ?? "";
    const boss = BOSS_VOICES[id];
    if (id === "first_remnant" && CHARGE_MOVES.test(move?.id ?? "")) {
        if (voiceReady(enemy, 1.2)) playSfx("remnantCharge", { at: enemy });
    } else if (boss) {
        if (Math.random() < 0.6 && voiceReady(enemy, 1.2)) playSfx(boss.attack, { at: enemy });
    } else if (REMNANT.test(id)) {
        if (Math.random() < 0.5 && voiceReady(enemy, 1.5)) playSfx("remnantGrowl", { at: enemy });
    } else if (Math.random() < 0.35 && voiceReady(enemy, 2)) {
        playSfx("enemyAttackVoice", { at: enemy });
    }
}

/** AIGEN
 * prompt: an enemy's death: a death voice (a growl for Remnants, nothing for bosses), the body hitting the ground, then the dissolve
 * @param {object} death the enemy's _death state: useClip and fadeStart say when the body lands and when it dissolves
 */
export function playEnemyDeath(enemy, death = {}) {
    const id = enemy?.config?.id ?? "";
    if (!enemy?.config?.isBoss) {
        if (REMNANT.test(id)) playSfx("remnantGrowl", { at: enemy, pitch: [0.78, 0.86] });
        else playSfx("enemyDeathVoice", { at: enemy });
    }
    playSfx("bodyDrop", { at: enemy, delay: death.useClip ? 0.9 : 0.6 });
    playSfx("deathDissolve", { at: enemy, delay: death.fadeStart ?? 1 });
}

/** AIGEN: the player's death: the cry, the body hitting the ground, then the dissolve (Player starts it 1.3 s in) */
export function playPlayerDeath() {
    playSfx("playerDeathCry");
    playSfx("bodyDrop", { delay: 0.85, volume: 1.2 });
    playSfx("deathDissolve", { delay: 1.3 });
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
    playAttackVoice(enemy, move);
    if (REMNANT.test(enemy?.config?.id ?? "") && !weapon) return playSfx("remnantClaw", { at: enemy });
    if (move?.punch || isBladeless(enemy, move)) return playSfx("swingPunch", { at: enemy }); // AIGEN
    if (HEAVY_WEAPON.test(weaponName) || move?.heavy) return playSfx("swingHeavy", { at: enemy });
    return playSfx("swingSword", { at: enemy });
}

/** AIGEN
 * prompt 1: rolling makes a sound: a whoosh at once, and a thud when the body meets the ground
 * prompt 2: always layer the whoosh, the body drop, then the armor rustling
 * prompt 3: the whoosh comes with the landing, not at the button press
 * The head touches the ground at about 0.32 s in Roll and 0.43 s in Roll_Heavy. The whoosh and the drop start a little earlier, because they need a moment to reach their loudest point.
 */
export function playRoll(heavy = false) {
    const landing = heavy ? 0.36 : 0.25;
    playSfx("rollWhoosh", { delay: landing });
    playSfx("rollDrop", { delay: landing, volume: heavy ? 1.25 : 1, pitch: heavy ? [0.82, 0.9] : null });
    playSfx("rollArmor", { delay: landing + 0.08 });
}

/** AIGEN
 * prompt: a backstep sounds like the roll's whoosh and rustling with a footstep, at similar volumes
 * The feet are back on the ground about 0.28 s after the button press.
 */
function playBackstep(player) {
    const landing = 0.28;
    playSfx("rollWhoosh", { delay: landing - 0.05 }); // it needs a moment to reach its loudest point
    playGroundStep(player.model.getPosition(), { delay: landing });
    playSfx("rollArmor", { delay: landing + 0.04 });
}

const WALKING_STATES = new Set([STATES.WALK, STATES.JOG, STATES.SPRINT, STATES.CLIMB, STATES.DESCEND]);

/** AIMOD
 * prompt 1: play each footstep when a foot really touches the ground, not after a distance walked
 * prompt 2: grass or stone comes from the ground under the player, not from the height
 * Ankle height above the player's origin, in metres. A planted foot is at 0.11 in every movement clip, and a lifted one goes well above 0.2.
 */
const FOOT_DOWN = 0.135;
const FOOT_LIFTED = 0.18;
const stepState = { model: null, feet: [], wasAirborne: false, lastState: null };

/** AIMOD
 * prompt: the player and the enemies share their footsteps: a thud with a quiet stone step on concrete, the grass step on grass
 */
const PLAYER_THUD = 0.4; // the player's steps don't get quieter with distance, so his thud is softer
const PLAYER_GRASS = 0.55; // AIGEN: his grass steps were too loud; the enemies keep the full volume

function isOnGrass(pos) {
    return Boolean(game.Scene?.currentScene?.isOnSoil?.(pos));
}

function playGroundStep(pos, { volume = 1, pitch = null, delay = 0 } = {}) {
    if (isOnGrass(pos)) return playSfx("stepGrass", { volume: volume * PLAYER_GRASS, pitch, delay });
    playSfx("stepStone", { volume, pitch, delay });
    return playSfx("stepThud", { volume: volume * PLAYER_THUD, delay, layered: false });
}

function findFeet(model) {
    return ["LeftFoot", "RightFoot"]
        .map((name) => ({ bone: model.root?.getObjectByName(name), lifted: false }))
        .filter((foot) => foot.bone);
}

export function updateFootsteps(player, dt) {
    const model = player?.model;
    if (!model) return;
    const grounded = player.cc?.grounded ?? true;

    if (stepState.model !== model) {
        stepState.model = model;
        stepState.feet = findFeet(model);
        return;
    }

    if (grounded && stepState.wasAirborne && player.state !== STATES.DEAD) {
        playSfx("land");
        playGroundStep(model.getPosition(), { volume: 1.2, pitch: [0.8, 0.9] });
    }
    if (player.state !== stepState.lastState) {
        if (player.state === STATES.BACKSTEP) playBackstep(player); // AIMOD
        stepState.lastState = player.state;
    }
    stepState.wasAirborne = !grounded && player.state === STATES.FALL;

    const audible = grounded && WALKING_STATES.has(player.state);
    const floor = model.root.matrixWorld.elements[13];
    for (const foot of stepState.feet) {
        const height = foot.bone.matrixWorld.elements[13] - floor;
        if (height > FOOT_LIFTED) {
            foot.lifted = true;
        } else if (foot.lifted && height < FOOT_DOWN) {
            foot.lifted = false;
            if (audible) playStep(player);
        }
    }
}

/** AIMOD
 * prompt: the armor rustles while walking and jogging too, like in a sprint
 */
const RUSTLE = { [STATES.SPRINT]: 1, [STATES.JOG]: 0.8 }; // walking and stairs: 0.6

function playStep(player) {
    playGroundStep(player.model.getPosition(), { volume: player.state === STATES.SPRINT ? 1.15 : 1 });
    playSfx("armorRattle", { volume: RUSTLE[player.state] ?? 0.6 });
}

export function resetFootsteps() {
    stepState.model = null;
    stepState.feet = [];
    stepState.wasAirborne = false;
    stepState.lastState = null;
    enemyState.clear();
}

/** AIGEN
 * prompt: enemies that wear armor rustle with every step too, like the player
 * An enemy hit with a metal sound wears armor; `wearsArmor` in a config says it for the others.
 */
const ENEMY_RUSTLE = 2; // sounds in the world play at about half volume, so this is as loud as the player's

function wearsArmor(config) {
    return config?.wearsArmor ?? config?.hitSound === "hitMetal";
}

/** AIGEN
 * prompt: enemy and boss footsteps don't sync with their feet; play each one when a foot lands, like the player's
 * - Shares of the enemy's height above its planted ankle (ankleHeight in its config), so one rule fits every size
 * - Measured along the body's own up axis, because enemies lean while they strafe and chase
 * - Any clip counts, so a step inside an attack is heard too, but not the feet of an enemy lying on the floor
 */
const ENEMY_FOOT_DOWN = 0.006;
const ENEMY_FOOT_LIFTED = 0.022;
const STEP_GAP = 0.1; // seconds; a jump lands on both feet but sounds once
const STEP_RANGE = 35; // metres from the player
const LYING_STATES = new Set(["critical_victim", "get_up"]);

function updateEnemySteps(enemy, st, pos, dt, audible) {
    st.sinceStep += dt;
    const height = enemy.config?.height ?? 2.2;
    const ankle = enemy.config?.ankleHeight ?? 0.063;
    const root = enemy.model.root.matrixWorld.elements;
    const upLength = Math.hypot(root[4], root[5], root[6]);
    const silent = !audible || LYING_STATES.has(st.aiState);
    for (const foot of st.feet) {
        const at = foot.bone.matrixWorld.elements;
        const above = ((at[12] - root[12]) * root[4] + (at[13] - root[13]) * root[5] + (at[14] - root[14]) * root[6]) / upLength / height - ankle;
        if (above > ENEMY_FOOT_LIFTED) {
            foot.lifted = true;
        } else if (foot.lifted && above < ENEMY_FOOT_DOWN) {
            foot.lifted = false;
            if (silent || st.sinceStep < STEP_GAP) continue;
            st.sinceStep = 0;
            playEnemyStep(enemy, pos);
        }
    }
}

function playEnemyStep(enemy, pos) {
    const boss = enemy.config?.isBoss;
    // AIMOD: the thud only on concrete, grass steps on grass
    if (isOnGrass(pos)) playSfx("stepGrass", { at: enemy, volume: boss ? 1.3 : 1, pitch: boss ? [0.7, 0.8] : null });
    else playSfx("stepThud", { at: enemy, volume: boss ? 1.3 : 1, pitch: boss ? [0.4, 0.46] : null });
    if (wearsArmor(enemy.config)) playSfx("armorRattle", { at: enemy, volume: ENEMY_RUSTLE });
}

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
            st = { feet: findFeet(enemy.model), sinceStep: 0, aiState: enemy.ai?.aiState, cooldown: 0 };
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

        updateEnemySteps(enemy, st, pos, dt, !playerPos || pos.distanceTo(playerPos) <= STEP_RANGE);
    }
}