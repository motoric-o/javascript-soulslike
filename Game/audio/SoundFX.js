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
import { addReverb } from "./reverb.js"; // AIGEN
import { addHelmet, addVoices, makeSwell, pressVoice } from "./voiceEffects.js"; // AIGEN
import { makeSeamlessLoop } from "./seamlessLoop.js"; // AIGEN
import { sendToAreaReverb, setAreaReverbMuted } from "./AreaReverb.js"; // AIGEN
import * as THREE from "three";
import { game } from "../scripts/Game.js";
import { STATES } from "../entities/Character.js";

const ROOT = "/sounds/";
const MAX_VOICES = 32;
const POSITIONAL_LEVEL = 0.45; // AIGEN: sounds placed in the world come out about twice as loud as the others

/** AIGEN
 * prompt 1: the First Remnant's lines get a small stone hall around them and the King faintly inside them: a deeper copy, `under` dB next to the line
 * prompt 2: so he doesn't sound human, also many voices at once and a whisper following his words; `fade` dB less of both, for his last words
 * prompt 3: two more voices, far higher and lower; the whisper is off, because it sounded like a distortion
 * prompt 4: extreme differences in pitch, towards an ancient being of many voices: an octave below and a fifth above, in a bigger hall
 * prompt 5: further apart still (the pitches are in voiceWorker.js), and small echoes
 * prompt 6: the King's own lines get it too, without the deeper copy, which stands for him
 */
const REMNANT_HALL = { seconds: 3.5, wet: 0.45, preDelay: 0.04 };
const remnantVoice = (under, fade = 0) => ({ double: { level: under, crowd: -11 - fade, deep: -6 - fade, high: -14 - fade, echo: -13 - fade }, reverb: REMNANT_HALL });
/** AIGEN
 * prompt: make the level-up lady sound like a spirit
 * Her own voice twice more, barely apart, a faint one an octave above like a breath of light, a soft echo and a long, soft hall
 */
const SPIRIT_VOICE = { double: { crowd: -10, high: -21, echo: -19 }, reverb: { seconds: 4.5, wet: 0.55, preDelay: 0.06 } };
const SWELL = 0.7; // AIGEN: seconds of the reverse swell before the first line of an ending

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
        layer: "swingHeavyWhoosh", // AIGEN
    },
    /** AIGEN
     * prompt 1: greatswords also get the straight sword's whoosh, lower and slower
     * prompt 2: the whoosh fades in
     */
    swingHeavyWhoosh: {
        files: [
            "Combat/Swings/Sword/eminyildirim_menu_open_01.ogg",
            "Combat/Swings/General/fast_whoosh_03.ogg",
            "Combat/Swings/General/rest_whoosh_air_01.ogg",
            "Combat/Swings/General/eminyildirim_menu_open_02.ogg",
        ],
        volume: 1.2, // was 0.8; the files peak within the fade, which takes some of their loudness
        pitch: [0.5, 0.6],
        fadeIn: 0.12,
    },
    /** AIGEN
     * prompt: blades hitting the ground, pitched by the blade's weight (playBladeGround)
     * There is no recording of it, so it is a short steel hit with a dull knock under it.
     */
    bladeGround: {
        files: [
            "Combat/Hits/Metal/eminyildirim_aggro_steel_01.ogg",
            "Combat/Hits/Metal/eminyildirim_aggro_steel_02.ogg",
            "Combat/Shield/Block Hit/eminyildirim_block_heavy_2.ogg",
        ],
        volume: 0.5,
    },
    bladeGroundKnock: {
        files: [
            "Combat/Shield/Block Hit/shield_block_01.ogg",
            "Combat/Shield/Block Hit/shield_block_02.ogg",
            "Combat/Shield/Block Hit/shield_block_03.ogg",
            "Combat/Shield/Block Hit/shield_block_04.ogg",
        ],
        volume: 0.6,
    },
    /** AIGEN
     * prompt: greatswords hitting the ground sound lower and last a little longer
     * The same files with a short reverb, which playing them slower stretches to about 1.2 s
     */
    bladeGroundHeavy: {
        files: [
            "Combat/Hits/Metal/eminyildirim_aggro_steel_01.ogg",
            "Combat/Hits/Metal/eminyildirim_aggro_steel_02.ogg",
            "Combat/Shield/Block Hit/eminyildirim_block_heavy_2.ogg",
        ],
        volume: 0.35, // AIMOD: was 0.5; less raw steel over the thud
        reverb: { seconds: 0.5, wet: 0.6, preDelay: 0.01 },
    },
    bladeGroundKnockHeavy: {
        files: [
            "Combat/Shield/Block Hit/shield_block_01.ogg",
            "Combat/Shield/Block Hit/shield_block_02.ogg",
            "Combat/Shield/Block Hit/shield_block_03.ogg",
            "Combat/Shield/Block Hit/shield_block_04.ogg",
        ],
        volume: 0.7,
        reverb: { seconds: 0.5, wet: 0.6, preDelay: 0.01 },
    },
    /** AIGEN
     * prompt 1: a thud under the greatsword's impact, so it doesn't sound too raw
     * prompt 2: a low thud like a boom instead, without the long tail that sounded like a reverb
     * prompt 3: mix in the thud and impact of Geron's slam in his intro (haftSlam), without its metal, for greatswords and his halberd
     * For the ground and for bodies: the slam's deep thud, a quick punch at the start, and its breaking stone, cut short so fast hits don't pile up
     */
    heavyThud: { files: ["Combat/Hits/Thud/eminyildirim_enemy_hurt_01.ogg"], volume: 0.75, pitch: [0.48, 0.53], offset: 0.01, layer: "heavyThudLow" },
    heavyThudLow: { files: ["Player/Landing/land_02.ogg", "Player/Landing/land_03.ogg"], volume: 0.4, pitch: [0.6, 0.68], layer: "heavyThudStone" },
    heavyThudStone: { files: ["Combat/Critical Hit/Impale/eminyildirim_ripout_slam_1.ogg"], volume: 0.5, pitch: [0.6, 0.66], duration: 0.45, fadeOut: 0.6 },
    /** AIGEN
     * prompt: the slam of Geron's halberd in his intro needs weight, a feeling of authority and dominance
     * Iron on stone that echoes off the castle, a deep thud, a boom that rolls on for 3 s, and breaking stone. Hardly any bright steel, which sounded thin.
     * Together they peak just below full volume, so raise one only if another gets quieter.
     */
    haftSlam: { files: ["World/Gate/Slam/gate_slam_02.ogg"], volume: 0.5, pitch: [0.7, 0.7], reverb: { seconds: 3, wet: 0.6, preDelay: 0.05 }, layer: "haftSlamThud" },
    haftSlamThud: { files: ["Combat/Hits/Thud/eminyildirim_enemy_hurt_01.ogg"], volume: 0.72, pitch: [0.5, 0.5], offset: 0.01, layer: "haftSlamBoom" },
    haftSlamBoom: { files: ["World/Castle Collapse/baradari_you_died_boom_02.ogg"], volume: 0.27, pitch: [0.8, 0.8], layer: "haftSlamStone" },
    haftSlamStone: { files: ["Combat/Critical Hit/Impale/eminyildirim_ripout_slam_1.ogg"], volume: 0.32, pitch: [0.62, 0.62] },
    // AIGEN: prompt: Geron's halberd hits the ground when he falls dead; the clank of a heavy shield, lowered to a long iron shaft
    halberdDrop: { files: ["Combat/Shield/Guard Break/shield_clank_04.ogg"], volume: 0.6, pitch: [0.74, 0.8], reverb: { seconds: 1.5, wet: 0.35, preDelay: 0.03 } },
    /** AIGEN
     * prompt: sound effects for the King's intro cutscene
     * Dry, because the Lower Kingdom's own echo is added to every sound there.
     * prompt 2: real water recordings instead of the slowed fountain
     * prompt 3: he wears no armor, so only cloth as he looks back instead of metal rustling; only one splash, softer and quieter; the low ambient sound loops
     */
    kingDread: { files: ["Ambience/Boss Arena - First Remnant/shadow_intro_void_drone_01.ogg"], volume: 0.15, pitch: [0.6, 0.6], seamless: true, fadeIn: 2.5 },
    kingOmen: { files: ["Bosses/First Remnant/Phase Transition/blender_void_omen_01.ogg"], volume: 0.25, pitch: [0.7, 0.7], fadeIn: 0.4 },
    kingCloth: { files: ["Player/Backstep/backstep_cloth_01.ogg", "Player/Backstep/backstep_cloth_03.ogg"], volume: 0.5, pitch: [0.6, 0.68] },
    kingFlip: { files: ["Combat/Swings/General/rest_whoosh_air_01.ogg"], volume: 0.8, pitch: [0.45, 0.45] },
    kingFlipDown: { files: ["Combat/Swings/General/fast_whoosh_03.ogg"], volume: 0.9, pitch: [0.5, 0.5] },
    kingSwordFree: { files: ["Combat/Swings/Greatsword/squirrel404_greatsword_ring.ogg"], volume: 0.8, pitch: [0.75, 0.75], layer: "kingSwordFreeSteel" },
    kingSwordFreeSteel: { files: ["Combat/Hits/Metal/alert_steel_draw_02.ogg"], volume: 0.25, pitch: [0.55, 0.55] },
    kingWade: { files: ["Player/Footsteps/Water/blender_water_step_l.ogg"], volume: 0.2, pitch: [0.55, 0.55], fadeIn: 0.2 },
    kingSwordDrag: { files: ["Player/Equip/kenney_drawKnife3.ogg"], volume: 2, pitch: [0.33, 0.35] },
    // AIGEN: prompt: a faded greatsword swing as he raises the sword, instead of the whoosh
    kingSwordRaise: { files: ["Combat/Swings/Greatsword/squirrel404_greatsword_ring.ogg"], volume: 0.7, pitch: [0.8, 0.8], fadeIn: 0.2, fadeOut: 0.8 },
    /** AIGEN
     * prompt: the King's recorded voice lines in his intro cutscene
     * The recordings are quiet and not equally loud, so each has its own volume. The whisper of the first line stays the quietest.
     */
    kingIntroLine1: { files: ["CutsceneLines/KingIntro/king_intro_1.mp3"], volume: 2.6, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    kingIntroLine2: { files: ["CutsceneLines/KingIntro/king_intro_2.mp3"], volume: 2.3, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    kingIntroLine3: { files: ["CutsceneLines/KingIntro/king_intro_3.mp3"], volume: 2.1, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    kingIntroLine4: { files: ["CutsceneLines/KingIntro/king_intro_4.mp3"], volume: 1.6, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    kingIntroLine5: { files: ["CutsceneLines/KingIntro/king_intro_5.mp3"], volume: 2.6, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    /** AIGEN
     * prompt: the recorded voice lines of the Remnant's intro cutscene
     * The King speaks the first three. The fourth is Orin's voice with the King's quietly underneath, and the last is only Orin's.
     */
    remnantIntroLine1: { files: ["CutsceneLines/RemnantIntro/remnant_intro_1.mp3"], volume: 3, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    remnantIntroLine2: { files: ["CutsceneLines/RemnantIntro/remnant_intro_2.mp3"], volume: 2.2, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    remnantIntroLine3: { files: ["CutsceneLines/RemnantIntro/remnant_intro_3.mp3"], volume: 1.4, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    remnantIntroLine4: { files: ["CutsceneLines/RemnantIntro/remnant_intro_4_orin.mp3"], volume: 1.15, pitch: [1, 1], ...remnantVoice(null) }, // AIMOD
    remnantIntroLine4King: { files: ["CutsceneLines/RemnantIntro/remnant_intro_4.mp3"], volume: 0.9, pitch: [1, 1], reverb: REMNANT_HALL }, // AIMOD
    remnantIntroLine5: { files: ["CutsceneLines/RemnantIntro/remnant_intro_5_orin.mp3"], volume: 1, pitch: [1, 1], ...remnantVoice(-15) }, // AIMOD
    /** AIGEN
     * prompt 1: sound effects for the Remnant's intro cutscene
     * prompt 2: a metal impact as the blade catches his fall, and one like Geron's halberd slam when he slams the sword down
     * prompt 3: the steel was a small clang without impact; copy Geron's slam (haftSlam) for both, with a lower pitch
     * prompt 4: that copy could not be heard, because it was nearly all below 100 Hz; add a deep metal clank and a slam that small speakers can play
     * Dry like the King's, except the iron of the slam, which rings like Geron's
     * prompt 5: the clang is louder than the rest, and higher (but still low) when he slams the sword down
     * Every part is a cue of its own, some a few frames later: all at once, they distort
     */
    remnantStep: { files: ["Player/Footsteps/Water/blender_water_step_l.ogg", "Player/Footsteps/Water/blender_water_step_r.ogg"], volume: 0.5, pitch: [0.68, 0.76], fadeIn: 0.03 },
    remnantSwing: { files: ["Combat/Swings/Greatsword/squirrel404_greatsword_ring.ogg"], volume: 0.5, pitch: [0.7, 0.7], fadeIn: 0.08 },
    remnantSlam: { files: ["World/Gate/Slam/gate_slam_02.ogg"], volume: 0.165, pitch: [0.65, 0.65], reverb: { seconds: 3, wet: 0.6, preDelay: 0.05 } },
    remnantFallClang: { files: ["Combat/Shield/Guard Break/shield_clank_04.ogg"], volume: 1, pitch: [0.5, 0.5], reverb: { seconds: 2, wet: 0.3, preDelay: 0.03 } },
    remnantSlamClang: { files: ["Combat/Shield/Guard Break/shield_clank_04.ogg"], volume: 1, pitch: [0.65, 0.65], reverb: { seconds: 2, wet: 0.3, preDelay: 0.03 } },
    remnantSlamDeep: { files: ["Bosses/First Remnant/Hurt/eminyildirim_boss_slam_deep_03.ogg"], volume: 0.165, pitch: [0.6, 0.6], offset: 0.01 },
    remnantSlamStone: { files: ["Combat/Critical Hit/Impale/eminyildirim_ripout_slam_1.ogg"], volume: 0.35, pitch: [0.62, 0.62], offset: 0.012 },
    remnantFogRise: { files: ["Bosses/First Remnant/Phase Transition/baradari_dark_swell_01.ogg"], volume: 0.35, pitch: [0.6, 0.6], fadeIn: 0.3, fadeOut: 1.5 },
    remnantFogClear: { files: ["Ambience/Boss Arena - First Remnant/shadow_intro_void_wind_01.ogg"], volume: 0.3, pitch: [0.75, 0.75], fadeIn: 1, fadeOut: 2 },
    /** AIGEN
     * prompt 1: the recorded voice lines and sound effects of the verdant ending: the orb's hum, the dust flying out, the kingdom falling apart
     * The Remnant's recording is much quieter than Orin's. A stone has its crack and rumble in one sound, and its splash in another.
     */
    verdantSwell: { files: ["CutsceneLines/Endings/Verdant/remnant_1.mp3"], volume: 3, pitch: [1, 1], swell: SWELL }, // AIGEN: rises into the line below
    verdantLine1: { files: ["CutsceneLines/Endings/Verdant/remnant_1.mp3"], volume: 3, pitch: [1, 1], ...remnantVoice(-20) }, // AIMOD
    verdantLine2: { files: ["CutsceneLines/Endings/Verdant/orin_2.mp3"], volume: 1.2, pitch: [1, 1], helmet: true },
    verdantLine3: { files: ["CutsceneLines/Endings/Verdant/orin_3.mp3"], volume: 1.5, pitch: [1, 1], helmet: true },
    /** AIGEN
     * prompt: the recorded last words of Geron and the First Remnant, leveled to their cutscene lines
     */
    geronLastLine1: { files: ["CutsceneLines/GeronLastWords/geron_1.mp3"], volume: 1.9, pitch: [1, 1], helmet: true },
    geronLastLine2: { files: ["CutsceneLines/GeronLastWords/geron_2.mp3"], volume: 1.9, pitch: [1, 1], helmet: true },
    remnantLastLine1: { files: ["CutsceneLines/RemnantLastWords/remnant_1.mp3"], volume: 3, pitch: [1, 1], ...remnantVoice(-16) }, // AIMOD
    remnantLastLine2: { files: ["CutsceneLines/RemnantLastWords/remnant_2.mp3"], volume: 3, pitch: [1, 1], ...remnantVoice(-19, 2) }, // AIMOD
    remnantLastLine3: { files: ["CutsceneLines/RemnantLastWords/remnant_3.mp3"], volume: 2.2, pitch: [1, 1], ...remnantVoice(-22, 4) }, // AIMOD
    remnantLastLine4: { files: ["CutsceneLines/RemnantLastWords/remnant_4.mp3"], volume: 2.3, pitch: [1, 1], ...remnantVoice(-25, 6) }, // AIMOD
    remnantLastLine5: { files: ["CutsceneLines/RemnantLastWords/remnant_5.mp3"], volume: 1.9, pitch: [1, 1], ...remnantVoice(-28, 8) }, // AIMOD
    remnantLastLine6: { files: ["CutsceneLines/RemnantLastWords/remnant_6.mp3"], volume: 2.3, pitch: [1, 1], ...remnantVoice(-34, 13) }, // AIMOD
    /** AIGEN
     * prompt: the recorded lines of the Spirit and the Blacksmith, leveled to the other voice lines
     */
    spiritIntro1: { files: ["NPCLines/Spirit/spirit_intro_1.mp3"], volume: 1.65, pitch: [1, 1], ...SPIRIT_VOICE }, // AIMOD
    spiritIntro2: { files: ["NPCLines/Spirit/spirit_intro_2.mp3"], volume: 0.95, pitch: [1, 1], ...SPIRIT_VOICE }, // AIMOD
    spiritIntro3: { files: ["NPCLines/Spirit/spirit_intro_3.mp3"], volume: 1.2, pitch: [1, 1], ...SPIRIT_VOICE }, // AIMOD
    spiritGreeting1: { files: ["NPCLines/Spirit/spirit_greeting_1.mp3"], volume: 0.7, pitch: [1, 1], ...SPIRIT_VOICE }, // AIMOD
    spiritGreeting2: { files: ["NPCLines/Spirit/spirit_greeting_2.mp3"], volume: 0.95, pitch: [1, 1], ...SPIRIT_VOICE }, // AIMOD
    spiritGreeting3: { files: ["NPCLines/Spirit/spirit_greeting_3.mp3"], volume: 0.95, pitch: [1, 1], ...SPIRIT_VOICE }, // AIMOD
    spiritFarewell: { files: ["NPCLines/Spirit/spirit_farewell.mp3"], volume: 0.9, pitch: [1, 1], ...SPIRIT_VOICE }, // AIMOD
    blacksmithIntro1: { files: ["NPCLines/Blacksmith/blacksmith_intro_1.mp3"], volume: 1.4, pitch: [1, 1] },
    blacksmithIntro2: { files: ["NPCLines/Blacksmith/blacksmith_intro_2.mp3"], volume: 1.9, pitch: [1, 1] },
    blacksmithIntro3: { files: ["NPCLines/Blacksmith/blacksmith_intro_3.mp3"], volume: 0.75, pitch: [1, 1] },
    blacksmithGreeting1: { files: ["NPCLines/Blacksmith/blacksmith_greeting_1.mp3"], volume: 1.5, pitch: [1, 1] },
    blacksmithGreeting2: { files: ["NPCLines/Blacksmith/blacksmith_greeting_2.mp3"], volume: 1.1, pitch: [1, 1] },
    blacksmithGreeting3: { files: ["NPCLines/Blacksmith/blacksmith_greeting_3.mp3"], volume: 1.1, pitch: [1, 1] },
    blacksmithFarewell: { files: ["NPCLines/Blacksmith/blacksmith_farewell.mp3"], volume: 1.35, pitch: [1, 1] },
    // AIGEN: the voice lines of geron_intro, leveled to each other
    geronLine1: { files: ["CutsceneLines/GeronIntro/geron_1.mp3"], volume: 1.7, pitch: [1, 1], helmet: true },
    geronLine2: { files: ["CutsceneLines/GeronIntro/geron_2.mp3"], volume: 1.15, pitch: [1, 1], helmet: true },
    geronLine3: { files: ["CutsceneLines/GeronIntro/orin_3.mp3"], volume: 1.55, pitch: [1, 1], helmet: true },
    geronLine4: { files: ["CutsceneLines/GeronIntro/geron_4.mp3"], volume: 2.3, pitch: [1, 1], helmet: true },
    geronLine5: { files: ["CutsceneLines/GeronIntro/geron_5.mp3"], volume: 1.28, pitch: [1, 1], helmet: true },
    geronLine6: { files: ["CutsceneLines/GeronIntro/orin_6.mp3"], volume: 2, pitch: [1, 1], helmet: true },
    geronLine7: { files: ["CutsceneLines/GeronIntro/orin_7.mp3"], volume: 1.45, pitch: [1, 1], helmet: true },
    geronLine8: { files: ["CutsceneLines/GeronIntro/geron_8.mp3"], volume: 0.85, pitch: [1, 1], helmet: true },
    // AIGEN: prompt 1: the recorded voice lines and sound effects of the ashen ending
    ashenSwell: { files: ["CutsceneLines/Endings/Ashen/remnant_1.mp3"], volume: 1.9, pitch: [1, 1], swell: SWELL }, // AIGEN: rises into the line below
    ashenLine1: { files: ["CutsceneLines/Endings/Ashen/remnant_1.mp3"], volume: 1.9, pitch: [1, 1], ...remnantVoice(-20) }, // AIMOD
    ashenLine2: { files: ["CutsceneLines/Endings/Ashen/remnant_2.mp3"], volume: 2.35, pitch: [1, 1], ...remnantVoice(-20) }, // AIMOD
    ashenLine3: { files: ["CutsceneLines/Endings/Ashen/orin_3.mp3"], volume: 1.9, pitch: [1, 1], helmet: true },
    ashenLine4: { files: ["CutsceneLines/Endings/Ashen/orin_4.mp3"], volume: 1.45, pitch: [1, 1], helmet: true },
    // prompt 2: real wind outside, without drips and with a clean loop: made from the wind of the castle town, without its whistles and clicks
    ashenWind: { files: ["Ambience/Ashen Ending/ashen_wind_01.ogg"], volume: 0.48, pitch: [0.9, 0.9], seamless: true, fadeIn: 3 },
    ashenFlake: { files: ["World/Memory Echo/Activate/pray_chime_copper_bells_01.ogg"], volume: 0.08, pitch: [1.3, 1.3], fadeIn: 0.05, reverb: { seconds: 4, wet: 0.8 } },
    // AIGEN: prompt: the recorded voice lines and sound effects of the enduring kingdom ending. The last recording has its line twice, so it stops after the first
    enduringSwell: { files: ["CutsceneLines/Endings/EnduringKingdom/remnant_1.mp3"], volume: 2, pitch: [1, 1], swell: SWELL }, // AIGEN: rises into the line below
    enduringLine1: { files: ["CutsceneLines/Endings/EnduringKingdom/remnant_1.mp3"], volume: 2, pitch: [1, 1], ...remnantVoice(-20) }, // AIMOD
    enduringLine2: { files: ["CutsceneLines/Endings/EnduringKingdom/remnant_2.mp3"], volume: 1.65, pitch: [1, 1], ...remnantVoice(-20) }, // AIMOD
    enduringLine3: { files: ["CutsceneLines/Endings/EnduringKingdom/remnant_3.mp3"], volume: 1.95, pitch: [1, 1], ...remnantVoice(-20) }, // AIMOD
    enduringLine4: { files: ["CutsceneLines/Endings/EnduringKingdom/orin_4.mp3"], volume: 1.2, pitch: [1, 1], helmet: true },
    enduringLine5: { files: ["CutsceneLines/Endings/EnduringKingdom/orin_5.mp3"], volume: 0.97, pitch: [1, 1], helmet: true },
    enduringLine6: { files: ["CutsceneLines/Endings/EnduringKingdom/remnant_6.mp3"], volume: 1.9, pitch: [1, 1], ...remnantVoice(-20) }, // AIMOD
    enduringLine7: { files: ["CutsceneLines/Endings/EnduringKingdom/orin_7.mp3"], volume: 0.95, pitch: [1, 1], helmet: true, duration: 4.6 },
    enduringDread: { files: ["Ambience/Boss Arena - First Remnant/echo_hum_shrine_02.ogg"], volume: 0.16, pitch: [0.8, 0.8], seamless: true, fadeIn: 2.5 }, // long enough to loop without a seam, unlike kingDread
    enduringDust: { files: ["World/Memory Echo/Fast Travel/fog_gate_mist_01.ogg"], volume: 0.35, pitch: [0.5, 0.5], fadeIn: 1.5 }, // a low wind around him
    echoOrbHum: { files: ["World/Memory Echo/Rest Loop/echo_rest_loop_01.ogg"], volume: 0.25, pitch: [1, 1], fadeIn: 2.5 },
    verdantDust: { files: ["World/Memory Echo/Fast Travel/fog_gate_mist_01.ogg"], volume: 0.4, pitch: [0.45, 0.45], fadeIn: 1.5 },
    verdantDustHiss: { files: ["World/Reminiscence Echo/Dust/dust_hiss_01.ogg"], volume: 0.13, pitch: [1, 1], reverb: { seconds: 5, wet: 1 } }, // a soft breath of dust, without grains that crackle; the reverb lets it last longer
    verdantTremor: { files: ["World/Castle Collapse/eminyildirim_boss_shatter_01.ogg"], volume: 0.4, pitch: [0.8, 0.8], fadeIn: 0.3 },
    verdantRumble: { files: ["World/Castle Collapse/eminyildirim_boss_shatter_01.ogg"], volume: 0.3, pitch: [0.5, 0.5], seamless: true, fadeIn: 2.5 },
    verdantCrush: { files: ["World/Castle Collapse/eminyildirim_boss_shatter_03.ogg"], volume: 0.8, pitch: [1, 1] },
    // prompt 2: the stones sounded like they fell on metal, because those recordings ring; dull thuds and breaking rock instead
    // prompt 3: mixed only from the Castle Collapse folder: a heavy thud and crumbling rock
    // prompt 4: no glass in the stones; it breaks on its own, see verdantGlass
    // prompt 5: the breaking rock only now and then, after a landing (stoneBreak); the baradari and eminyildirim sounds fill the background (verdantFarCollapse, verdantBoom)
    stoneFall: {
        files: [
            { file: "World/Castle Collapse/shield_crumble_02.ogg" },
            { file: "World/Castle Collapse/shield_crumble_01.ogg", volume: 0.8 },
        ],
        volume: 0.5,
        pitch: [0.7, 0.9],
        duration: 0.45,
        fadeOut: 0.5,
        refDistance: 7,
        layer: "stoneFallCrumble",
    },
    stoneFallCrumble: { files: ["World/Castle Collapse/herbertboland_vessel_crumble_01.ogg"], volume: 0.45, pitch: [0.55, 0.85], refDistance: 7 },
    stoneBreak: { files: ["World/Castle Collapse/gregorquendel_rock_break.ogg"], volume: 0.8, pitch: [0.7, 0.9], refDistance: 7 },
    // the rest of the castle coming down, far away
    verdantFarCollapse: {
        files: ["World/Castle Collapse/eminyildirim_you_died_shatter_01.ogg", "World/Castle Collapse/eminyildirim_boss_shatter_01.ogg"],
        volume: 0.3,
        pitch: [0.75, 0.95],
        fadeIn: 0.15,
    },
    verdantBoom: { files: ["World/Castle Collapse/baradari_you_died_boom_02.ogg"], volume: 0.3, pitch: [0.9, 1.1], fadeIn: 0.1 },
    verdantGlass: { // glass breaking somewhere in the hall, apart from the stones
        files: ["World/Castle Collapse/herbertboland_soul_glass_burst_01.ogg", "World/Castle Collapse/herbertboland_vessel_crumble_02.ogg"],
        volume: 0.12,
        pitch: [0.75, 0.95],
        reverb: { seconds: 2.5, wet: 0.6 },
    },
    stoneFallSplash: { files: ["World/Water/rubberduck_splash_02.ogg", "World/Water/rubberduck_splash_14.ogg"], volume: 0.12, pitch: [0.55, 0.65], refDistance: 7 },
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
    /** AIGEN
     * prompt: real water sounds for footsteps in the final arena's shallow pool, and splashes for rolling and landing in it
     * Steps by the Blender Foundation (Yo Frankie!, CC-BY 3.0), splashes by rubberduck (CC0), both from opengameart.org
     */
    stepWater: {
        files: ["Player/Footsteps/Water/blender_water_step_l.ogg", "Player/Footsteps/Water/blender_water_step_r.ogg"],
        volume: 0.45,
        pitch: [0.92, 1.1],
        fadeIn: 0.04,
    },
    /** AIGEN: prompt: the river's steps sounded like concrete, because stepWater fades in and its splash came after the thud */
    stepRiver: {
        files: ["Player/Footsteps/Water/blender_water_step_l.ogg", "Player/Footsteps/Water/blender_water_step_r.ogg"],
        volume: 0.45,
        pitch: [0.92, 1.1],
        softHit: 0.3, // AIGEN: prompt: the thud of a step in the water is too loud, the ripples after it are fine
    },
    splash: {
        files: ["World/Water/rubberduck_splash_02.ogg", "World/Water/rubberduck_splash_03.ogg", "World/Water/rubberduck_splash_14.ogg"],
        volume: 0.2,
        pitch: [0.8, 0.92],
        fadeIn: 0.08, // so it doesn't start suddenly
    },
    /** AIGEN: prompt: shallow puddle step — crisp impact splash without a deep watery ripple tail */
    stepPuddle: {
        files: [
            "World/Water/rubberduck_splash_02.ogg",
            "World/Water/rubberduck_splash_03.ogg",
            "World/Water/rubberduck_splash_04.ogg",
            "World/Water/rubberduck_splash_07.ogg",
            "World/Water/rubberduck_splash_14.ogg",
        ],
        volume: 0.28,
        pitch: [1.35, 1.65],
        duration: 0.22,
        fadeOut: 0.14,
    },
    uiTick: { files: ["UI/Tick/ui_tick_ceramic_01.ogg"], volume: 0.25, pitch: [0.97, 1.03] },
    uiConfirm: { files: ["UI/Confirm/ui_equip_click_01.ogg"], volume: 0.8, pitch: [1, 1] },
    uiBack: { files: ["UI/Back/eminyildirim_cancel_back_01.ogg"], volume: 0.15, pitch: [1, 1] },
    // AIMOD: prompt: no bass hit with a click for the menu: the title's boom, shorter and quieter, eased in so nothing clicks. Lower when it closes
    uiOpen: { files: ["Player/You Died Text/you_died_dramatic_01.ogg"], volume: 0.3, pitch: [1.2, 1.2], fadeIn: 0.06, reverb: { seconds: 1.2, wet: 0.35 } },
    uiClose: { files: ["Player/You Died Text/you_died_dramatic_01.ogg"], volume: 0.24, pitch: [0.95, 0.95], fadeIn: 0.06, reverb: { seconds: 0.8, wet: 0.3 } },
    // AIGEN: prompt: a low boom with reverb for the title's "press any key"
    uiTitleConfirm: { files: ["Player/You Died Text/you_died_dramatic_01.ogg"], volume: 0.45, pitch: [0.85, 0.85], reverb: { seconds: 6, wet: 2 } },
    // AIGEN: prompt: a fast low boom as the item popup closes
    uiPopupClose: { files: ["Bosses/Rumination Vanquished Text/boss_death_distant_collapse_01.ogg"], volume: 0.45, pitch: [1.45, 1.45] },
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
    // AIMOD: prompt: leveling up sounds like the title's boom (uiTitleConfirm)
    levelUp: { files: ["Player/You Died Text/you_died_dramatic_01.ogg"], volume: 0.45, pitch: [0.85, 0.85], reverb: { seconds: 6, wet: 2 } },
    // AIMOD: prompt: picking up and receiving items sounds like closing the item popup (uiPopupClose). Also for recovering lost memories
    itemAcquired: { files: ["Bosses/Rumination Vanquished Text/boss_death_distant_collapse_01.ogg"], volume: 0.45, pitch: [1.45, 1.45] },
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
    /** AIGEN
     * prompt 1: wire in the new hurt and death recordings of Orin; one file can hold two sounds, which are used separately
     * prompt 2: vary his hurt sounds and never play the same one twice in a row; playPlayerHurt() picks one of the three
     * `part` is [start, end] in seconds.
     */
    playerHurt1: { files: [{ file: "Combat/Hurt/Orin/hurt_1_2.mp3", part: [0.07, 0.5] }], volume: 0.8, pitch: [0.93, 1.06], helmet: true },
    playerHurt2: { files: [{ file: "Combat/Hurt/Orin/hurt_1_2.mp3", part: [0.76, 1.3] }], volume: 0.65, pitch: [0.93, 1.06], helmet: true },
    playerHurt3: { files: ["Combat/Hurt/Orin/hurt_strong.mp3"], volume: 0.7, pitch: [0.93, 1.06], helmet: true, offset: 0.06 },
    /** AIGEN
     * prompt: the recordings that the new voices replaced go to other enemies (ENEMY_VOICES)
     * guard: Orin's old grunts, for the armored guards. elite: Geron's old voice, for the Greatsword and Shield Knights, whose armor lands with the First Remnant's old impacts.
     * remnantAggro: the First Remnant's old roars, higher, for the ordinary Remnants.
     */
    guardHurt: {
        files: [
            "Player/Hurt/Grunt 1.ogg",
            { file: "Player/Hurt/Grunt 2.ogg", part: [0.2, 0.48], volume: 0.6 },
            { file: "Player/Hurt/Grunt 2.ogg", part: [0.94, 1.52], volume: 3 },
            { file: "Player/Hurt/Grunt 2.ogg", part: [2.08, 2.8], volume: 0.5 },
            { file: "Player/Hurt/Grunt 2.ogg", part: [3.4, 4.1], volume: 3.5 },
        ],
        volume: 0.9,
        pitch: [0.88, 1],
    },
    guardDeath: { files: [{ file: "Player/Hurt/Grunt 2.ogg", part: [4.97, 6.5] }], volume: 0.55, pitch: [0.86, 0.98] },
    eliteAttack: {
        files: [
            "Bosses/Geron/Attack Voice/geron_attack_voice_01.ogg",
            "Bosses/Geron/Attack Voice/geron_attack_voice_02.ogg",
            { file: "Bosses/Geron/Attack Voice/geron_attack_voice_03.ogg", part: [0.04, 0.9] },
            { file: "Bosses/Geron/Attack Voice/geron_attack_voice_03.ogg", part: [0.98, 1.58] },
        ],
        volume: 0.9,
        pitch: [0.96, 1.05],
    },
    eliteAttackHeavy: { files: ["Bosses/Geron/Attack Voice/geron_attack_voice_04.ogg", "Bosses/Geron/Grab/geron_grab_01.ogg"], volume: 1, pitch: [0.96, 1.03] },
    eliteHurt: { files: ["Bosses/Geron/Hurt/geron_hurt_01.ogg", "Bosses/Geron/Hurt/geron_hurt_02.ogg", "Bosses/Geron/Hurt/geron_hurt_03.ogg"], volume: 0.95, pitch: [0.95, 1.05] },
    eliteDeath: { files: [{ file: "Bosses/Geron/Defeat/geron_defeat_01.ogg", part: [0.58, 2.7] }], volume: 1, pitch: [0.97, 1.03] },
    eliteBodyDrop: {
        files: ["Bosses/First Remnant/Hurt/eminyildirim_boss_slam_01.ogg", "Bosses/First Remnant/Hurt/eminyildirim_boss_slam_02.ogg", "Bosses/First Remnant/Hurt/eminyildirim_boss_slam_deep_04.ogg"],
        volume: 0.5,
        pitch: [1, 1.1],
        layer: "bodyDrop",
    },
    remnantAggro: { files: [{ file: "Bosses/First Remnant/Roar/remnant_roar_01.ogg", offset: 0.1 }, { file: "Bosses/First Remnant/Roar/remnant_roar_02.ogg", offset: 0.3 }], volume: 0.75, pitch: [1.12, 1.28], cooldown: 0.4 }, // cooldown: a pack that wakes together doesn't roar as one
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
    /** AIGEN
     * prompt: the First Remnant's new roar; its file holds two, and the note next to it says the second one is the roar
     */
    bossRoar: { files: [{ file: "Combat/Hurt/King/roar.mp3", part: [1.86, 3.1] }], volume: 0.9, pitch: [0.97, 1.02], refDistance: 8, ...remnantVoice(-16) },
    // AIGEN: lighting a Memory Echo, and travelling between two
    echoActivate: { files: ["World/Memory Echo/Activate/pray_chime_copper_bells_01.ogg"], volume: 0.7, pitch: [1, 1] },
    fastTravel: {
        files: ["World/Memory Echo/Fast Travel/rest_whoosh_transition_01.ogg"],
        volume: 0.5,
        pitch: [1, 1],
        layer: "fastTravelMist",
    },
    /** AIGEN
     * prompt 1: pushing through a fog wall
     * prompt 2: the veil sound for the beginning, the other one as he passes through the fog
     * prompt 3: a fog wall fading away after a boss
     * prompt 4: the veil a lot quieter, below the pass sound (was 0.6)
     */
    fogVeil: { files: ["World/Fog Gate/fog_gate_veil_01.ogg"], volume: 0.18, pitch: [0.97, 1.03], reverb: { seconds: 6, wet: 2.5 } }, // AIMOD: a strong reverb, because the sound is so quiet
    fogPass: { files: ["World/Fog Gate/fog_gate_pass_01.ogg"], volume: 1.4, pitch: [0.97, 1.03], reverb: { seconds: 3.5, wet: 0.9 } }, // AIMOD: + reverb on both
    fogFade: { files: ["World/Memory Echo/Fast Travel/fog_gate_mist_01.ogg"], volume: 2, pitch: [0.75, 0.8], refDistance: 8 },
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
    /** AIGEN
     * prompt: Geron's new voice, with the files that hold two sounds split up
     * Short shouts for quick swings, the two big ones for heavy blows and the grab. The two hurt cries are one for each beat of a critical hit.
     */
    geronAttack: { files: [{ file: "Combat/Hurt/Geron/attack_2_3.mp3", part: [0.04, 0.5], volume: 1.3 }, { file: "Combat/Hurt/Geron/attack_4_5.mp3", part: [0.15, 0.56] }, { file: "Combat/Hurt/Geron/attack_4_5.mp3", part: [0.99, 1.44] }], volume: 1, pitch: [0.97, 1.03], helmet: true },
    geronAttackHeavy: { files: [{ file: "Combat/Hurt/Geron/attack_1.mp3", offset: 0.1 }, { file: "Combat/Hurt/Geron/attack_2_3.mp3", part: [1.18, 1.8], volume: 0.85 }], volume: 1.15, pitch: [0.96, 1.02], helmet: true },
    geronHurtStab: { files: [{ file: "Combat/Hurt/Geron/hurt_1_2.mp3", part: [0.1, 0.62] }], volume: 1.25, pitch: [0.97, 1.03], helmet: true },
    geronHurtRipOut: { files: [{ file: "Combat/Hurt/Geron/hurt_1_2.mp3", part: [1.05, 1.62] }], volume: 1.2, pitch: [0.97, 1.03], helmet: true },
    geronRoar: { files: ["Combat/Hurt/Geron/roar.mp3"], volume: 0.75, pitch: [1, 1], helmet: true, refDistance: 8 },
    geronDeathCry: { files: [{ file: "Combat/Hurt/Geron/death.mp3", part: [1.61, 2.9] }], volume: 2.7, pitch: [1, 1], helmet: true, pressed: true, refDistance: 10 }, // the note next to it says the second sound; a very quiet recording. AIMOD: pressed, because volume 9 without it was barely heard
    geronPhase: { files: ["Bosses/Geron/Phase Transition/geron_phase_change_01.ogg"], volume: 1.1, pitch: [1, 1] },
    kingHurt: { files: ["Bosses/The King/Hurt/king_hurt_01.ogg", "Bosses/The King/Hurt/king_hurt_02.ogg", "Bosses/The King/Hurt/king_hurt_03.ogg"], volume: 2, pitch: [0.95, 1.05] }, // AIMOD: prompt: make his hurt voice louder (was 0.95)
    /** AIMOD
     * prompt 2: the start has a reverb and lasts longer
     * prompt 1: resting without the crackles and the fire: a dark swell and mist as the fog rolls in, a low hum while he rests, and the getting up sound at the end
     */
    echoRestStart: { files: ["Ambience/Boss Arena - First Remnant/shadow_intro_void_drone_01.ogg"], volume: 0.2, pitch: [0.8, 0.8], layer: "echoRestMist", reverb: { seconds: 8, wet: 1.2 } },
    echoRestMist: { files: ["World/Memory Echo/Fast Travel/fog_gate_mist_01.ogg"], volume: 0.6, pitch: [0.8, 0.8], reverb: { seconds: 8, wet: 1.5 } },
    echoRestLoop: { files: ["Ambience/Boss Arena - First Remnant/echo_hum_shrine_02.ogg"], volume: 0.1, pitch: [0.45, 0.45], seamless: true, fadeIn: 2 },
    /** AIGEN
     * prompt 1: a more interesting and peculiar sound for releasing a memory, in the game and in the verdant ending
     * prompt 2: the whispers
     * prompt 3: a lot quieter (was 0.7)
     * Made for this game: a crowd of whispers rises, then ends in one long sigh, 1.35 s in (its low bell sounded like a piano note, so it is gone)
     */
    echoRelease: { files: ["World/Reminiscence Echo/Release/memory_release_03.ogg"], volume: 0.3, pitch: [1, 1] },
    /** AIGEN
     * prompt: dying sounds: the player's death cry, the "YOU DIED" toll, enemy death voices, the body hitting the ground and the dissolve
     */
    echoConsume: {
        files: ["World/Memory Consume/eminyildirim_soul_fade_01.ogg", "World/Memory Consume/eminyildirim_soul_fade_02.ogg"],
        volume: 0.8,
        pitch: [0.96, 1.04],
    },
    playerDeathCry: { files: ["Combat/Hurt/Orin/death.mp3"], volume: 0.6, pitch: [0.98, 1.02], helmet: true, offset: 0.08 }, // AIMOD: the new recording: the cry, then his last breath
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
     * prompt: placeholder ladder sounds using existing files in public/sounds/ (Phase 5.3)
     * - ladderRung: the greave steps heard on concrete
     * - ladderSlide: fog_gate_mist_01 pitched up into a seamless rail friction loop
     * - ladderSlip: kenney_handleSmallLeather + kenney_handleSmallLeather2 + backstep_cloth_02 for losing grip
     * - ladderKick: eminyildirim_block_heavy_2 for the boot kicking the folded bundle
     * - ladderDrop: gate_open_01 pitched up for the ladder rattling downward
     * - ladderLand: gate_slam_01..02 pitched up for hitting the lower floor
     */
    ladderRung: { // AIMOD: the files of stepStone, louder because here no thud plays with them
        files: [
            "Player/Footsteps/Stone/minetest_greave_step_01.ogg",
            "Player/Footsteps/Stone/minetest_greave_step_02.ogg",
            "Player/Footsteps/Stone/minetest_greave_step_03.ogg",
        ],
        volume: 0.2,
        pitch: [0.9, 1.1],
    },
    ladderSlide: {
        files: ["World/Memory Echo/Fast Travel/fog_gate_mist_01.ogg"],
        volume: 0.13, // AIMOD: quieter rail-slide friction
        pitch: [1.65, 1.65],
        seamless: 0.3, // AIMOD: 2.0 s clip needs a 0.3 s crossfade (default 1.5 s bailed out and left the fade-out gap)
        fadeIn: 0.08,
    },
    ladderSlip: {
        files: [
            "Player/Equip/kenney_handleSmallLeather.ogg",
            "Player/Equip/kenney_handleSmallLeather2.ogg",
        ],
        volume: 0.75,
        pitch: [0.95, 1.1],
        layer: "ladderSlipCloth",
    },
    ladderSlipCloth: {
        files: ["Player/Backstep/backstep_cloth_02.ogg"],
        volume: 0.45,
        pitch: [0.95, 1.08],
    },
    /** AIMOD
     * prompt 1: design a richer multi-layered sound for kicking down the folded ladder and for the ladder hitting and bouncing on the ground
     * prompt 2: ladders will be metal; replace wooden knocks/creaks with heavy iron clanks, metal latch and steel rings
     * Micro-delays between layers in playLadderKick() / playLadderLand() avoid peak clipping and add foley texture.
     */
    ladderKick: {
        files: [
            "Combat/Shield/Block Hit/eminyildirim_block_heavy_2.ogg",
            "Combat/Shield/Guard Break/shield_clank_04.ogg",
        ],
        volume: 0.85,
        pitch: [0.94, 1.06],
    },
    ladderKickThud: {
        files: ["Combat/Hits/Thud/eminyildirim_enemy_hurt_01.ogg", "Combat/Hits/Thud/eminyildirim_enemy_hurt_02.ogg"],
        volume: 0.72,
        pitch: [0.68, 0.76],
        offset: 0.01,
    },
    ladderKickLatch: {
        files: ["Player/Equip/kenney_metalLatch.ogg"],
        volume: 0.7,
        pitch: [0.88, 0.98],
    },
    ladderKickSteel: {
        files: [
            "Combat/Hits/Metal/eminyildirim_aggro_steel_01.ogg",
            "Combat/Hits/Metal/eminyildirim_aggro_steel_02.ogg",
        ],
        volume: 0.5,
        pitch: [0.84, 0.96],
    },
    ladderDrop: {
        files: ["World/Gate/Open/gate_open_01.ogg"],
        volume: 0.55,
        pitch: [1.3, 1.4],
        duration: 0.38,
        fadeOut: 0.12,
    },
    ladderLand: {
        files: ["World/Gate/Slam/gate_slam_01.ogg", "World/Gate/Slam/gate_slam_02.ogg"],
        volume: 0.65,
        pitch: [1.1, 1.2],
    },
    ladderLandThud: {
        files: ["Combat/Hits/Thud/eminyildirim_enemy_hurt_01.ogg", "Combat/Hits/Thud/eminyildirim_enemy_hurt_02.ogg"],
        volume: 0.75,
        pitch: [0.56, 0.64],
        offset: 0.01,
    },
    ladderLandClank: {
        files: [
            "Combat/Shield/Guard Break/shield_clank_04.ogg",
            "World/Blacksmith/kenney_metalPot1.ogg",
            "World/Blacksmith/kenney_metalPot2.ogg",
            "World/Blacksmith/kenney_metalPot3.ogg",
        ],
        volume: 0.85,
        pitch: [0.78, 0.92],
    },
    ladderLandSteel: {
        files: [
            "Combat/Hits/Metal/eminyildirim_aggro_steel_01.ogg",
            "Combat/Hits/Metal/eminyildirim_aggro_steel_02.ogg",
        ],
        volume: 0.55,
        pitch: [0.72, 0.86],
    },
    ladderLandStone: {
        files: ["World/Castle Collapse/shield_crumble_01.ogg", "World/Castle Collapse/shield_crumble_02.ogg"],
        volume: 0.35,
        pitch: [0.95, 1.1],
        duration: 0.28,
        fadeOut: 0.2,
    },
    /** AIGEN
     * prompt: the bosses' last sounds: the First Remnant's hurt, phase change, charge cry and defeat, the shockwave,
     * the King falling before his transformation, and the victory sound under "RUMINATION VANQUISHED"
     */
    /** AIGEN
     * prompt 1: the First Remnant's new hurt and death recordings, with the file that holds two split up; bosses only cry out on critical hits
     * prompt 2: make his hurt and death voices louder (about 5 dB; much more would distort)
     * The two short cries are for the stab, the two long ones for the blade coming out. Same many voices as his lines.
     */
    remnantHurtStab: { files: [{ file: "Combat/Hurt/King/hurt_3_4.mp3", part: [0.12, 1.1] }, { file: "Combat/Hurt/King/hurt_3_4.mp3", part: [1.36, 2.26], volume: 0.85 }], volume: 2, pitch: [0.96, 1.03], double: remnantVoice(-16).double },
    remnantHurtRipOut: { files: [{ file: "Combat/Hurt/King/hurt_1.mp3", offset: 0.2 }, { file: "Combat/Hurt/King/hurt_2.mp3", offset: 0.2, volume: 1.25 }], volume: 2, pitch: [0.96, 1.03], double: remnantVoice(-16).double },
    remnantDeathCry: { files: [{ file: "Combat/Hurt/King/death.mp3", offset: 0.2 }], volume: 3, pitch: [1, 1], refDistance: 6, ...remnantVoice(-16) },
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
    // AIGEN: prompt: a grab slams the player to the ground: shield_crumble_01 over Geron's debris sound
    grabSlam: { files: ["Combat/Body Drop/shield_crumble_01.ogg"], volume: 1.8, pitch: [0.95, 1.05], refDistance: 6, layer: "groundBreak" },
    /** AIGEN
     * prompt: a sound for the First Remnant's dark blast in his grab
     * The eruption of his transformation, a little higher and shorter, with the deep boom of the burst's wave under it
     */
    darkBlast: { files: ["Bosses/First Remnant/Phase Transition/blender_phase2_eruption_01.ogg"], volume: 1.6, pitch: [1.15, 1.25], refDistance: 6, layer: "darkBlastBoom" },
    darkBlastBoom: { files: ["Bosses/Shared/Shockwave/baradari_boss_shockwave_01.ogg", "Bosses/Shared/Shockwave/baradari_boss_shockwave_02.ogg"], volume: 1.8, pitch: [1.05, 1.15], refDistance: 6 },
    grabThrow: { files: ["Combat/Swings/General/rest_whoosh_air_01.ogg"], volume: 0.7, pitch: [0.7, 0.78] }, // AIGEN: the player flies out of a grab
    /** AIGEN
     * prompt: sounds for moments that had none: getting up, the guard, two-handing, sheathing and drawing, an empty flask, the area name and tutorial messages
     * Files that start with kenney_ are from Kenney's RPG pack. Its drawKnife files are very quiet, so each has its own volume.
     */
    getUp: {
        files: ["Player/Backstep/backstep_cloth_01.ogg", "Player/Backstep/backstep_cloth_02.ogg", "Player/Backstep/backstep_cloth_03.ogg"],
        volume: 0.3,
        pitch: [0.8, 0.9],
    },
    guardRaise: {
        files: ["Player/Guard/kenney_cloth1.ogg", { file: "Player/Guard/kenney_cloth2.ogg", volume: 1.4 }, { file: "Player/Guard/kenney_cloth3.ogg", volume: 1.6 }],
        volume: 0.3,
        pitch: [0.95, 1.08],
        cooldown: 0.4,
        layer: "armorRattle",
    },
    guardLower: { files: ["Player/Guard/kenney_cloth4.ogg"], volume: 0.5, pitch: [0.92, 1.05], cooldown: 0.4 },
    // AIMOD: prompt: no clutter or rustling when switching between one and two hands, only the leather of the grip
    gripSwitch: { files: ["Player/Equip/kenney_handleSmallLeather.ogg", "Player/Equip/kenney_handleSmallLeather2.ogg"], volume: 0.5, pitch: [0.9, 1] },
    /** AIGEN
     * prompt: first sounds for the crossbow, from files that are already here; to be adjusted by ear
     */
    crossbowShoot: { files: ["Combat/Swings/General/fast_whoosh_03.ogg"], volume: 1, pitch: [1.25, 1.4], layer: "crossbowLatch" },
    crossbowLatch: { files: ["Player/Equip/kenney_metalLatch.ogg"], volume: 0.9, pitch: [0.8, 0.9] },
    crossbowReload: { files: ["Player/Equip/kenney_metalLatch.ogg"], volume: 0.7, pitch: [1.05, 1.15] },
    boltHitWall: { files: ["Combat/Shield/Block Hit/shield_block_01.ogg", "Combat/Shield/Block Hit/shield_block_02.ogg"], volume: 0.5, pitch: [1.4, 1.6] },
    boltHeadshot: { files: ["Combat/Hits/Flesh/qubodup_slash_impact.ogg"], volume: 1, pitch: [1.2, 1.3] },
    flaskEmpty: { files: ["Player/Flask/Empty/kenney_beltHandle1.ogg", "Player/Flask/Empty/kenney_beltHandle2.ogg"], volume: 0.5, pitch: [1, 1.1], cooldown: 0.3 },
    // AIMOD: prompt: a low boom for the area name
    areaName: { files: ["World/Castle Collapse/baradari_you_died_boom_02.ogg"], volume: 0.45, pitch: [0.9, 0.9] },
    tutorialMessage: { files: [{ file: "UI/Tutorial/kenney_bookFlip1.ogg", offset: 0.35 }, "UI/Tutorial/kenney_bookFlip2.ogg", "UI/Tutorial/kenney_bookFlip3.ogg"], volume: 0.5, pitch: [0.95, 1.05] },
    kingFall: { files: ["Bosses/Rumination Vanquished Text/boss_death_dramatic_02.ogg"], volume: 0.75, pitch: [1, 1] },
    remnantDefeat: { files: ["Bosses/Rumination Vanquished Text/boss_death_implosion_01.ogg"], volume: 1.0, pitch: [1, 1], layer: "bossCollapse" },
    bossCollapse: { files: ["Bosses/Rumination Vanquished Text/boss_death_distant_collapse_01.ogg"], volume: 0.8, pitch: [1, 1] },
    bossVictory: { files: ["Bosses/Rumination Vanquished Text/blender_boss_deathflash_01.ogg"], volume: 0.65, pitch: [1, 1], reverb: { seconds: 9, wet: 3 } }, // AIMOD: + reverb, so it lasts about as long as the text
};

/** AIGEN
 * prompt: every sound made in the Lower Kingdom has a reverb, except UI sounds
 * Sounds of menus, popups and screen texts whose name doesn't start with `ui`
 */
const INTERFACE_SOUNDS = new Set(["levelUp", "weaponUpgrade", "itemAcquired", "youDied", "bossVictory", "areaName", "tutorialMessage"]); // AIMOD: + the last two

function isInterfaceSound(name) {
    return name.startsWith("ui") || INTERFACE_SOUNDS.has(name);
}

const buffers = new Map();

/** AIGEN
 * prompt: some sounds aren't in time with their moves
 * Seconds from the start of a sound to its loudest moment, at normal speed. Measured once per file, in steps of 10 ms over the first 0.7 s.
 */
const peaks = new WeakMap(); // buffer -> { offset: seconds }
function peakTime(buffer, offset = 0) {
    const known = peaks.get(buffer) ?? peaks.set(buffer, {}).get(buffer);
    if (known[offset] !== undefined) return known[offset];
    const samples = buffer.getChannelData(0);
    const block = Math.round(buffer.sampleRate * 0.01);
    const from = Math.round(offset * buffer.sampleRate);
    let loudest = 0;
    let at = 0;
    for (let i = 0; i < 70 && from + (i + 1) * block <= samples.length; i++) {
        let power = 0;
        for (let n = from + i * block; n < from + (i + 1) * block; n++) power += samples[n] ** 2;
        if (power > loudest) [loudest, at] = [power, i];
    }
    return (known[offset] = (at + 0.5) * 0.01);
}

const MAX_LEAD = 0.35; // seconds; a sound that builds up for longer than that is a little late
/** How long before its loudest moment a sound has to start, for the slowest of its files and layers. */
function soundLead(name, pitch = null, layered = true) {
    const entry = SOUND_BANK[name];
    let lead = 0;
    for (const item of entry.files) {
        const buffer = buffers.get(bufferKey(item, entry));
        if (buffer) lead = Math.max(lead, peakTime(buffer, item.offset ?? entry.offset ?? 0) / (pitch ?? item.pitch ?? entry.pitch ?? [1])[0]);
    }
    if (entry.layer && layered) lead = Math.max(lead, soundLead(entry.layer));
    return Math.min(MAX_LEAD, lead);
}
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
    setAreaReverbMuted(muted); // AIGEN
}

/** AIGEN
 * prompt: the gray world of the ashen ending has no fires and no town to hear; only the loops of the world stop, a cutscene's own sounds go on
 */
let worldQuiet = false;

export function setWorldQuiet(quiet) {
    worldQuiet = quiet;
}

/** For the loops of the world: ambience, torches, fountain and hums. */
export function isSceneMuted() {
    return sceneMuted || onlyVoiceLines || worldQuiet; // AIMOD: loops of the world are silent under a line spoken over black, too
}

/** AIGEN
 * prompt: when the cutscene blacks out, everything is muted except his voice
 * Fades out what plays and lets no other sound start, until it is turned off again. Voice lines keep the hall's echo.
 */
let onlyVoiceLines = false;

const isVoiceLine = (entry) => /^(CutsceneLines|NPCLines)\//.test(entry.files[0].file ?? entry.files[0]); // AIMOD: + the NPCs' lines

export function isOnlyVoiceLines() {
    return onlyVoiceLines;
}

export function setOnlyVoiceLines(on, fade = 0.15) {
    if (on && !onlyVoiceLines) {
        for (const sound of [...voices]) if (!sound.userData.isVoiceLine) fadeOutSfx(sound, fade);
    }
    onlyVoiceLines = on;
}

/** AIMOD
 * prompt: an entry can have a `reverb` (see reverb.js); the same file can be used with and without one
 * prompt 2: `seamless` makes a loop out of a file that fades in and out
 * prompt 3: `double` adds layers under a voice line (see voiceWorker.js), before the reverb
 * prompt 5: `helmet` puts the voice inside a helmet, for Orin's and Geron's lines
 * prompt 4: `swell` makes only the reverse swell into the file's first words, that many seconds long
 * prompt 7: `pressed` makes a very quiet recording loud (pressVoice)
 * prompt 6: a file can hold two sounds: an item's `part` is cut out before the effects, so the echo of one is never heard in the other
 */
function bufferKey(item, { reverb, seamless, double, swell, helmet, pressed }) {
    const file = item.part ? `${item.file} ${item.part}` : item.file ?? item; // AIMOD
    return reverb || seamless || double || swell || helmet || pressed ? `${file} ${JSON.stringify({ reverb, seamless, double, swell, helmet, pressed })}` : file; // AIMOD: + double, swell, helmet
}

/** AIGEN
 * prompt: files that combine two sounds are used as two separate ones
 * @param {number[]} part start and end in seconds; the ends fade for a few milliseconds so they don't click
 */
function cutPart(buffer, [start, end]) {
    const { sampleRate, numberOfChannels } = buffer;
    const from = Math.round(start * sampleRate);
    const length = Math.min(buffer.length, Math.round(end * sampleRate)) - from;
    const soft = Math.round(0.005 * sampleRate);
    const cut = new AudioBuffer({ length, numberOfChannels, sampleRate });
    for (let c = 0; c < numberOfChannels; c++) {
        const samples = buffer.getChannelData(c).slice(from, from + length);
        for (let i = 0; i < soft; i++) {
            samples[i] *= i / soft;
            samples[length - 1 - i] *= i / soft;
        }
        cut.copyToChannel(samples, c);
    }
    return cut;
}

function loadFile(item, entry) { // AIMOD: takes the item, for its part
    const file = item.file ?? item;
    const { reverb, seamless, double, swell, helmet, pressed } = entry; // AIMOD: + double, swell, helmet
    const key = bufferKey(item, entry);
    if (buffers.has(key) || !game?.Audio) return;
    buffers.set(key, null);
    game.Audio.loadBuffer(ROOT + file)
        .then((buffer) => (item.part ? cutPart(buffer, item.part) : buffer)) // AIGEN
        .then((buffer) => {
            if (double && !swell) buffers.set(key, buffer); // AIGEN: the clean line until its layers are ready
            return buffer;
        })
        .then((buffer) => (helmet ? addHelmet(buffer) : buffer)) // AIGEN
        .then((buffer) => (pressed ? pressVoice(buffer) : buffer)) // AIGEN
        .then((buffer) => (double ? addVoices(game.Audio.listener.context, buffer, double) : buffer)) // AIGEN
        .then((buffer) => (swell ? makeSwell(buffer, swell) : buffer)) // AIGEN
        .then((buffer) => (seamless ? makeSeamlessLoop(game.Audio.listener.context, buffer, typeof seamless === "number" ? seamless : undefined) : reverb ? addReverb(buffer, reverb) : buffer)) // AIMOD: allow numeric blend duration for short loops
        .then((buffer) => buffers.set(key, buffer))
        .catch((err) => {
            buffers.delete(key);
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
        for (const item of entry.files) loadFile(item, entry); // AIMOD: an item can be a part of a file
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
 * - An item in `files` is a path, or { file, offset, volume, pitch, part } to change the entry for that file only; `part` is [start, end] in seconds
 * - `cooldown` in an entry is the least time in seconds between two plays
 * - `delay` is in seconds, for a sound that belongs to a later moment of an animation
 * - `fadeIn` in an entry is the seconds it takes to reach its full volume
 * - `fadeOut` in an entry is the seconds until it has died away, for a file with a long tail; set `duration` too, so it doesn't play on in silence
 * - `softHit` in an entry is the share of its volume for the first moment, for a file that starts with a hard hit
 * - `peakIn` starts the sound so that it is loudest that many seconds from now, each layer on its own
 * - `file` plays that file of the entry, counted from 1, instead of a random one
 * - `rate` multiplies the pitch, of its layers too
 * - `layered: false` leaves out the entry's `layer`
 */
export function playSfx(name, { at = null, volume = 1, pitch = null, loop = false, delay = 0, layered = true, rate = 1, peakIn = null, file = null } = {}) { // AIMOD: + rate, peakIn, file
    const entry = SOUND_BANK[name];
    const audio = game?.Audio;
    if (!entry || !audio) return null;
    if (!preloadStarted) preloadSounds();
    if (audio.listener.context.state !== "running" || audio.muted) return null;
    if (sceneMuted && !name.startsWith("ui")) return null; // AIGEN: the title screen is up
    if (onlyVoiceLines && !isVoiceLine(entry) && !name.startsWith("ui")) return null; // AIGEN
    if (voices.size >= MAX_VOICES) return null;
    // AIGEN: at 0% play nothing at all, because setVolume() fades down from full and lets a short click through
    const level = (entry.volume ?? 1) * volume * audio.getChannelVolume("sfx");
    if (level <= 0) return null;

    const now = audio.listener.context.currentTime;
    if (entry.cooldown && now - (lastPlayed.get(name) ?? -Infinity) < entry.cooldown) return null;

    const item = file ? entry.files[(file - 1) % entry.files.length] : pickFile(name, entry.files); // AIMOD: + file
    const buffer = buffers.get(bufferKey(item, entry)); // AIMOD
    if (!buffer) {
        loadFile(item, entry);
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
    const speed = (lo + Math.random() * (hi - lo)) * rate; // AIMOD
    sound.setPlaybackRate(speed);
    if (peakIn !== null) delay = Math.max(0, peakIn - peakTime(buffer, item.offset ?? entry.offset ?? 0) / speed); // AIGEN
    if (soundLogOn && !UNLOGGED.test(name)) console.log(`[sound] ${name}: ${(item.file ?? item).split("/").pop()}, volume ${(level * (item.volume ?? 1)).toFixed(2)}, pitch ${speed.toFixed(2)}`); // AIGEN
    const finalLevel = level * (item.volume ?? 1) * (sound.panner ? POSITIONAL_LEVEL : 1); // AIGEN: level is worked out above
    sound.setVolume(finalLevel);
    sound.userData.sfxLevel = finalLevel / audio.getChannelVolume("sfx"); // AIGEN: so a long sound follows the SFX slider
    sound.offset = item.offset ?? entry.offset ?? 0;
    sound.duration = item.duration ?? entry.duration; // AIGEN: play only part of a file
    sound.userData.isVoiceLine = isVoiceLine(entry); // AIGEN: for setOnlyVoiceLines()
    sound.userData.isUi = name.startsWith("ui"); // AIGEN: for stopAllSfx()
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
    if (!isInterfaceSound(name)) sendToAreaReverb(sound); // AIGEN
    sound.play(delay);
    if (entry.fadeIn) { // AIGEN
        const { gain } = sound.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(0, now);
        gain.setValueAtTime(0, now + delay);
        gain.linearRampToValueAtTime(finalLevel, now + delay + entry.fadeIn);
    }
    if (entry.softHit) { // AIGEN: prompt: only the hit at the start is quieter, the rest stays as it is
        const { gain } = sound.gain;
        gain.cancelScheduledValues(now);
        gain.setValueAtTime(finalLevel * entry.softHit, now);
        gain.setValueAtTime(finalLevel * entry.softHit, now + delay + 0.035);
        gain.linearRampToValueAtTime(finalLevel, now + delay + 0.1);
    }
    if (entry.fadeOut) sound.gain.gain.setTargetAtTime(0, now + delay + Math.max(0.08, entry.fadeIn ?? 0), entry.fadeOut / 4); // AIGEN: the first hit stays at full volume

    if (entry.layer && layered) playSfx(entry.layer, { at, volume, delay, rate, peakIn }); // AIMOD: + peakIn
    return sound;
}

/** AIGEN
 * prompt: tools to find the bad files by ear, for the console commands soundLog(), sound() and tuneSound()
 */
const UNLOGGED = /^(ui|step|armorRattle)/;
let soundLogOn = false;
export const toggleSoundLog = () => (soundLogOn = !soundLogOn);

/** AIGEN
 * prompt: the start sound of Continue plays on while the saved scene loads
 * @param {{ keepUi?: boolean }} options keepUi: menu sounds finish
 */
export function stopAllSfx({ keepUi = false } = {}) {
    for (const sound of voices) {
        if (keepUi && sound.userData.isUi) continue;
        try { sound.stop(); } catch { }
        sound.onEnded();
    }
}

const HEAVY_WEAPON = /great|halberd|hammer|axe|claymore/i;

/** AIMOD
 * prompt: the swing sound has to be loudest as the blade passes, so it is chosen first and started early (playerSwingLead)
 * @returns {[string, object]} the name and options for playSfx()
 */
function playerSwingSound(step, weapon, isHeavy, isTwoHanding) {
    if (step?.punch) return ["swingPunch", {}];
    if (step?.bash) return ["shieldBash", {}];
    const heavyWeapon = HEAVY_WEAPON.test(weapon?.id ?? weapon?.name ?? "");
    // AIMOD: prompt: Orin's strong attacks have no voice, only the sounds of the weapon
    if (heavyWeapon || (isHeavy && isTwoHanding)) return ["swingHeavy", { layered: heavyWeapon }]; // AIMOD: the low whoosh is only for heavy weapons
    return ["swingSword", { pitch: isHeavy ? [0.84, 0.94] : null }];
}

// AIGEN: seconds before the blade passes at which its sound has to start
export function playerSwingLead(step, weapon, isHeavy = false, isTwoHanding = false) {
    const [name, { pitch, layered }] = playerSwingSound(step, weapon, isHeavy, isTwoHanding);
    return soundLead(name, pitch, layered);
}

export function playPlayerSwing(step, weapon, isHeavy = false, isTwoHanding = false, peakIn = 0) { // AIMOD: + peakIn
    const [name, options] = playerSwingSound(step, weapon, isHeavy, isTwoHanding);
    return playSfx(name, { ...options, peakIn });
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
    // AIMOD: critical: the cries for the two beats of a critical hit; heavy: for heavy blows
    geron: { attack: "geronAttack", heavy: "geronAttackHeavy", critical: ["geronHurtStab", "geronHurtRipOut"] }, // no grab: his heavy shout already comes with the lunge
    // AIMOD: prompt: no attack sounds for the King and the First Remnant; only their weapon is heard
    king: { critical: ["kingHurt", "kingHurt"] },
    first_remnant: { critical: ["remnantHurtStab", "remnantHurtRipOut"] },
};
const REMNANT = /remnant/i;

/** AIGEN
 * prompt: use the old recordings of Orin, Geron and the First Remnant for other enemies
 * A sound that is left out is the common one (enemyAttackVoice, enemyHurt, enemyDeathVoice, enemyAggro, bodyDrop); the Bandit has only those.
 * rate: the same voice a little higher, so the two elites aren't the same man
 */
const GUARD_VOICE = { hurt: "guardHurt", death: "guardDeath" };
const ELITE_VOICE = { attack: "eliteAttack", heavy: "eliteAttackHeavy", hurt: "eliteHurt", death: "eliteDeath", bodyDrop: "eliteBodyDrop" };
const ENEMY_VOICES = {
    guard_knight: GUARD_VOICE,
    guard_veteran: GUARD_VOICE,
    guard_crossbow: GUARD_VOICE, // AIGEN
    hollow_knight: GUARD_VOICE,
    elite_greatsword: ELITE_VOICE,
    elite_shield: { ...ELITE_VOICE, rate: 1.1 },
    remnant_knight: { aggro: "remnantAggro" },
};
const voiceOf = (enemy) => ENEMY_VOICES[enemy?.config?.id ?? ""] ?? {};
const voiceCooldown = new WeakMap();

function voiceReady(enemy, cooldown) {
    const now = performance.now() / 1000;
    if ((voiceCooldown.get(enemy) ?? 0) > now) return false;
    voiceCooldown.set(enemy, now + cooldown);
    return true;
}

const HEAVY_BLOW = 42; // AIGEN: damage from which a boss shouts louder

/** AIGEN: prompt: use the different attack recordings creatively: the big shouts belong to the big blows */
const isHeavyBlow = (move) => Boolean(move?.grab || move?.knockdown || move?.shockwave?.damage) || (move?.damage ?? 0) >= HEAVY_BLOW;

export function playAttackVoice(enemy, move) { // AIMOD: exported, because the shout doesn't start early like the whoosh
    if (isDodge(move)) return; // AIGEN
    const id = enemy?.config?.id ?? "";
    const boss = BOSS_VOICES[id];
    if (boss && !boss.attack) return; // AIGEN: prompt: remove the attack sounds of the King and the First Remnant
    if (boss?.heavy && isHeavyBlow(move)) { // AIGEN
        if (voiceReady(enemy, 1.2)) playSfx(boss.heavy, { at: enemy });
    } else if (boss) {
        if (Math.random() < 0.6 && voiceReady(enemy, 1.2)) playSfx(boss.attack, { at: enemy });
    } else if (REMNANT.test(id)) {
        if (Math.random() < 0.5 && voiceReady(enemy, 1.5)) playSfx("remnantGrowl", { at: enemy });
    } else {
        // AIMOD: + the elites' own shouts; their heavy blows always have one
        const { attack = "enemyAttackVoice", heavy, rate } = voiceOf(enemy);
        const big = heavy && isHeavyBlow(move);
        if ((big || Math.random() < 0.35) && voiceReady(enemy, 2)) playSfx(big ? heavy : attack, { at: enemy, rate });
    }
}

/** AIGEN
 * prompt 1: an enemy's death: a death voice (a growl for Remnants, nothing for bosses), the body hitting the ground, then the dissolve
 * prompt 2: a boss with his own death clip has a sound for each part that hits the ground (deathSounds in his config), played by playDeathSounds()
 * @param {object} death the enemy's _death state: useClip and fadeStart say when the body lands and when it dissolves
 */
export function playEnemyDeath(enemy, death = {}) {
    const id = enemy?.config?.id ?? "";
    const { death: cry = "enemyDeathVoice", bodyDrop = "bodyDrop", rate } = voiceOf(enemy); // AIGEN
    if (!enemy?.config?.isBoss) {
        if (REMNANT.test(id)) playSfx("remnantGrowl", { at: enemy, pitch: [0.78, 0.86] });
        else playSfx(cry, { at: enemy, rate }); // AIMOD
    }
    if (!death.keepPose && !death.sounds?.some((sound) => !sound.voice)) playSfx(bodyDrop, { at: enemy, delay: death.useClip ? 0.9 : 0.6 }); // AIMOD: + sounds, + keepPose (ladder landing already played impact)
    playSfx("deathDissolve", { at: enemy, delay: death.fadeStart ?? 1 });
}

/** AIGEN
 * prompt 1: the sounds of a boss's own death clip, on the clip's time, so the freeze on the killing blow or a pause can't pull them apart
 * prompt 2: the First Remnant falls into the pool: a sound with inPool only plays there
 * @param {object} death the enemy's _death state
 * @param {number} from its time before this frame
 */
export function playDeathSounds(enemy, death, from) {
    for (const { at, sound, volume = 1, inPool = false } of death.sounds ?? []) {
        if (at <= from || at > death.time) continue;
        if (inPool && !isInPool(enemy.model.getPosition())) continue;
        playSfx(sound, { at: enemy, volume });
    }
}

/** AIMOD
 * prompt 1: a heavy landing after a fall from 6 m or more, stronger when it costs health; only sounds that already exist
 * prompt 2: split knee crunch (LandHard f3) from fist slam peak (f4) so impact layers match the animation
 */
export function playHardLanding(hurts = false) {
    playSfx(hurts ? "heavyThud" : "heavyThudLow", { volume: hurts ? 1 : 0.8 });
    playSfx("rollArmor", { delay: 0.05 });
}

export function playHardLandingKnee(pos, hurts = false) {
    playGroundStep(pos, { volume: hurts ? 1.15 : 0.9, pitch: [0.65, 0.75] });
    playSfx("rollArmor", { volume: hurts ? 1.2 : 0.9 });
}

/** AIMOD
 * prompt: layered metallic sound for kicking a folded iron shortcut ladder loose (boot thud + heavy iron clang + metal latch + steel ring)
 */
export function playLadderKick(at) {
    playSfx("ladderKickThud", { at });
    playSfx("ladderKick", { at, delay: 0.015 });
    playSfx("ladderKickLatch", { at, delay: 0.025 });
    playSfx("ladderKickSteel", { at, delay: 0.035 });
}

/** AIMOD
 * prompt: layered metallic sound for a kicked-down iron ladder slamming onto stone and bouncing twice to a settle
 * @param {THREE.Vector3} at lower floor impact position
 * @param {number} [bounce] 0 = main slam, 1 = first bounce, 2 = final settle
 */
export function playLadderLand(at, bounce = 0) {
    if (bounce === 0) {
        playSfx("ladderLandThud", { at });
        playSfx("ladderLand", { at, delay: 0.015 });
        playSfx("ladderLandClank", { at, delay: 0.02 });
        playSfx("ladderLandSteel", { at, delay: 0.03 });
        playSfx("ladderLandStone", { at, delay: 0.035 });
        playSfx("ladderLandClank", { at, delay: 0.06, volume: 0.65, rate: 1.08 });
        return;
    }
    const scale = bounce === 1 ? 0.56 : 0.28;
    const rate = bounce === 1 ? 1.08 : 1.18;
    playSfx("ladderLandClank", { at, volume: scale, rate });
    playSfx("ladderLandSteel", { at, delay: 0.015, volume: scale * 0.75, rate });
    playSfx("ladderLandThud", { at, volume: scale * 0.6, rate });
    if (bounce === 1) playSfx("ladderLandClank", { at, delay: 0.045, volume: scale * 0.5, rate: rate * 1.06 });
}

/** AIGEN: the player's death: the cry, the body hitting the ground, then the dissolve (Player starts it 1.3 s in) */
export function playPlayerDeath() {
    playSfx("playerDeathCry");
    playSfx("bodyDrop", { delay: 0.85, volume: 1.2 });
    playSfx("deathDissolve", { delay: 1.3 });
}

/** AIGEN
 * prompt 1: Orin's hurt sounds
 * prompt 2: mostly one of them played; vary them and never play the same one twice in a row
 * Every hit picks one of the other two recordings. A strong hit (a big part of his health, a knockdown, a broken guard, the last hit of a grab) is louder.
 * After any cry he doesn't grunt for 2 s, so a combo isn't a row of grunts, but a strong hit is still heard.
 */
const PLAYER_HURTS = ["playerHurt1", "playerHurt2", "playerHurt3"];
let lastHurt = -Infinity;
let lastHurtName = null;

export function playPlayerHurt(strong = false) {
    const now = performance.now() / 1000;
    if (now - lastHurt < (strong ? 0.8 : 2)) return;
    const others = PLAYER_HURTS.filter((name) => name !== lastHurtName);
    const name = others[Math.floor(Math.random() * others.length)];
    if (!playSfx(name, { volume: strong ? 1.3 : 1 })) return;
    lastHurt = now;
    lastHurtName = name;
}

/** AIGEN
 * prompt: bosses only have hurt sounds when they take a critical hit (backstab or riposte)
 * One cry as the blade goes in, another as it comes out. A killing blow has the death cry instead.
 * @param {number} beat 1 or 2
 */
export function playCriticalCry(enemy, beat) {
    const cry = BOSS_VOICES[enemy?.config?.id ?? ""]?.critical?.[beat - 1];
    if (cry && enemy.health > 0) playSfx(cry, { at: enemy });
}

/** AIMOD: prompt: bosses stay silent on normal hits */
export function playEnemyHurt(enemy) {
    const id = enemy?.config?.id ?? "";
    if (BOSS_VOICES[id]) return;
    if (REMNANT.test(id)) {
        if (Math.random() < 0.6 && voiceReady(enemy, 0.8)) playSfx("remnantGrowl", { at: enemy, pitch: [1.05, 1.2] });
    } else if (!enemy?.config?.isBoss && Math.random() < 0.6) {
        const { hurt = "enemyHurt", rate } = voiceOf(enemy); // AIGEN
        playSfx(hurt, { at: enemy, rate });
    }
}

export function playEnemyGrab(enemy) {
    const grab = BOSS_VOICES[enemy?.config?.id ?? ""]?.grab;
    if (grab) playSfx(grab, { at: enemy });
}

/** AIGEN
 * prompt: sounds must not get cut off when fast travel loads another scene, so the rest loop fades out with the screen
 * Only fades to silence. Stop the sound afterwards with stopSfx().
 */
export function fadeSfx(sound, seconds) {
    if (!sound?.gain) return;
    const now = sound.context.currentTime;
    sound.gain.gain.cancelScheduledValues(now);
    sound.gain.gain.setValueAtTime(sound.gain.gain.value, now);
    sound.gain.gain.linearRampToValueAtTime(0, now + seconds);
}

/** AIGEN: prompt: the resting hum fades out instead of stopping at once */
export function fadeOutSfx(sound, seconds) {
    if (!sound) return;
    fadeSfx(sound, seconds);
    setTimeout(() => stopSfx(sound), seconds * 1000);
}

export function stopSfx(sound) {
    if (!sound) return;
    try { sound.stop(); } catch { }
    sound.onEnded?.();
}

export const HEAVY_BLADE = 8; // AIGEN: weight from which a blade counts as heavy: greatswords, Geron's halberd, the First Remnant's sword
const HEAVY_HIT_RATE = 0.68; // AIGEN: slower is lower, and lasts about half as long again

export function hitsWithHeavyBlade(attacker) { // AIMOD: exported for the camera shakes
    const combat = attacker?.controls?.combat; // the player
    if (combat) {
        const step = combat.currentStep;
        if (attacker.controls.climb) return false; // AIGEN: on a ladder he only punches and kicks
        if (combat.boltHits) return false; // AIGEN: a bolt, whatever his other hand holds
        return !step?.punch && !step?.bash && combat.getRightWeapon()?.weight >= HEAVY_BLADE;
    }
    const move = attacker?.ai?.currentMove;
    if (move?.punch || move?.hitbox || move?.hitboxes?.length) return false;
    return attacker?.config?.weapon?.weight >= HEAVY_BLADE;
}

/** AIGEN
 * prompt: the impact of greatswords is lower and lasts a little longer
 * @param {string} name SOUND_BANK name of the hit
 * @param {object | null} attacker a punch, a shield bash or a shockwave keeps the normal sound
 */
export function playWeaponHit(name, attacker, options = {}) {
    const heavy = hitsWithHeavyBlade(attacker);
    lastBladeHit = { by: attacker, time: game?.Audio?.listener.context.currentTime ?? 0 }; // AIGEN: for playBladeGround()
    if (heavy) playSfx("heavyThud", options); // AIGEN
    return playSfx(name, { ...options, rate: heavy ? HEAVY_HIT_RATE : 1 });
}

/** AIGEN
 * prompt 1: a blade hits the ground, with its pitch set by the blade's weight
 * prompt 2: greatswords lower and a little longer
 * 1.5 (dagger) is high and light, 3.5 (straight sword) about normal, 8.5 (greatsword) and up low and louder. Grass and soil dull the steel.
 * prompt 3: the ground impact can't be heard when the blade has just hit someone
 * The hit has the same deep thud and comes only 0.02 to 0.05 s earlier, so both sounded like one. After a hit the ground sounds a moment later, with louder steel and knock.
 * @param {THREE.Vector3} pos where the tip landed
 * prompt 4: the slam at the end of the First Remnant's grab must be heard over the player's hurt and throw sounds
 * @param {object | null} enemy null for the player, whose sounds aren't placed in the world
 * @param {number} force how much louder than a normal landing, for a big slam (1 = normal)
 */
const AFTER_BODY_HIT = { gap: 0.16, memory: 0.3, volume: 1.5, heavyVolume: 3 }; // seconds between both sounds, how long a hit counts, and how much louder; a heavy blade's hit rings longer
let lastBladeHit = { by: null, time: -Infinity };
export function playBladeGround(pos, weight = 3.5, enemy = null, force = 1) { // AIMOD: + force
    const pitch = THREE.MathUtils.clamp((3.5 / weight) ** (weight > 3.5 ? 0.95 : 0.55), 0.36, 1.35); // AIMOD: heavy blades fall off faster (8.5: 0.61 -> 0.43)
    const heavy = weight >= HEAVY_BLADE ? "Heavy" : ""; // AIGEN
    const range = [pitch * 0.95, pitch * 1.05];
    const volume = THREE.MathUtils.clamp((weight / 8.5) ** 0.4, 0.5, 1.2);
    const at = enemy ? pos : null;
    const soft = isOnGrass(pos);
    // AIGEN: his own hit just before this landing
    const since = (game?.Audio?.listener.context.currentTime ?? 0) - lastBladeHit.time;
    const afterHit = since < AFTER_BODY_HIT.memory && (enemy ? lastBladeHit.by === enemy : Boolean(lastBladeHit.by) && !lastBladeHit.by.ai);
    const delay = afterHit ? Math.max(0, AFTER_BODY_HIT.gap - since) : 0;
    const louder = Math.max(force, !afterHit ? 1 : heavy ? AFTER_BODY_HIT.heavyVolume : AFTER_BODY_HIT.volume); // AIMOD: + force
    playSfx(`bladeGround${heavy}`, { at, volume: volume * louder * (soft ? 0.3 : 1), pitch: range, delay }); // AIMOD: + louder, delay
    if (heavy) playSfx("heavyThud", { at, delay, volume: force }); // AIGEN
    playSfx(`bladeGroundKnock${heavy}`, { at, volume: volume * louder, pitch: range, delay }); // AIMOD: + louder, delay
}

/** AIGEN
 * prompt: the First Remnant's rolls and backstep use the player's roll sounds instead of a sword swing
 * He plays the player's own clips, so the moments are the same. Placed sounds are quieter, so these are raised.
 * His feet landing after the backstep already sound through updateEnemySteps().
 */
const DODGE_LEVEL = 3;

export function isDodge(move) {
    return Boolean(move?.harmless) && (move.clip === "Roll" || move.clip === "Backstep");
}

export function playEnemyDodge(enemy, move) {
    const roll = move.clip === "Roll";
    const landing = 0.25;
    playSfx("rollWhoosh", { at: enemy, delay: landing, volume: DODGE_LEVEL });
    if (roll) playSfx("rollDrop", { at: enemy, delay: landing, volume: DODGE_LEVEL, pitch: [0.82, 0.9] });
    playSfx("rollArmor", { at: enemy, delay: landing + 0.08, volume: DODGE_LEVEL });
    if (isInPool(enemy.model.getPosition())) playSfx("splash", { at: enemy, delay: landing + 0.05, volume: DODGE_LEVEL }); // AIGEN
}

/** AIGEN
 * prompt 1: getting up makes a sound, for the player and for enemies
 * prompt 2: the first sound came too early; the body lies still for the first 1.1 s of both get-up clips
 * Cloth as the back leaves the ground and again as he rises to his feet; armor only rustles on those who wear it.
 * @param {number} clipStart seconds of the clip that are skipped
 * @param {object | null} enemy null for the player
 */
const GET_UP_SOUNDS = [1.3, 1.95]; // seconds into the clip

export function playGetUp(clipStart = 0, enemy = null) {
    const at = enemy;
    const volume = enemy ? 2 : 1;
    for (const time of GET_UP_SOUNDS) {
        const delay = time - clipStart;
        playSfx("getUp", { at, delay, volume });
        if (!enemy || wearsArmor(enemy.config)) playSfx("armorRattle", { at, delay: delay + 0.1, volume });
    }
}

/** AIGEN
 * prompt: resting ends with the getting up sound
 * One beat only: Rest_Up takes 0.45 s.
 */
export function playRestStand() {
    playSfx("getUp", { delay: 0.05 });
    playSfx("armorRattle", { delay: 0.15 });
}

/** AIMOD
 * prompt: the swing sound has to be loudest as the weapon passes the player, so it is chosen first and started early (enemySwingLead)
 * @returns {[string, object]} the name and options for playSfx()
 */
function enemySwingSound(enemy, move) {
    const weapon = enemy?.config?.weapon;
    const weaponName = `${weapon?.id ?? ""} ${weapon?.modelUrl ?? ""} ${move?.id ?? ""} ${move?.name ?? ""}`;
    if (REMNANT.test(enemy?.config?.id ?? "") && !weapon) return ["remnantClaw", {}];
    if (move?.punch || isBladeless(enemy, move)) return ["swingPunch", {}]; // AIGEN
    const heavyWeapon = HEAVY_WEAPON.test(weaponName);
    if (heavyWeapon || move?.heavy) return ["swingHeavy", { layered: heavyWeapon }]; // AIMOD
    return ["swingSword", {}];
}

// AIGEN: seconds before the weapon passes at which its sound has to start
export function enemySwingLead(enemy, move) {
    const [name, { layered }] = enemySwingSound(enemy, move);
    return soundLead(name, null, layered);
}

export function playEnemySwing(enemy, move, peakIn = 0) { // AIMOD: + peakIn
    if (isDodge(move)) return null; // AIGEN: playEnemyDodge() already played as the move began
    const [name, options] = enemySwingSound(enemy, move);
    return playSfx(name, { ...options, at: enemy, peakIn });
}

/** AIGEN
 * prompt 1: rolling makes a sound: a whoosh at once, and a thud when the body meets the ground
 * prompt 2: always layer the whoosh, the body drop, then the armor rustling
 * prompt 3: the whoosh comes with the landing, not at the button press
 * The head touches the ground at about 0.32 s in Roll and 0.43 s in Roll_Heavy. The whoosh and the drop start a little earlier, because they need a moment to reach their loudest point.
 */
export function playRoll(heavy = false, pos = null) { // AIMOD: + pos, for a splash in the pool
    const landing = heavy ? 0.36 : 0.25;
    playSfx("rollWhoosh", { delay: landing });
    playSfx("rollDrop", { delay: landing, volume: heavy ? 1.25 : 1, pitch: heavy ? [0.82, 0.9] : null });
    playSfx("rollArmor", { delay: landing + 0.08 });
    if (pos && isInPool(pos)) playSfx("splash", { delay: landing + 0.05 }); // AIGEN
}

/** AIGEN
 * prompt: a backstep sounds like the roll's whoosh and rustling with a footstep, at similar volumes
 * The feet are back on the ground about 0.28 s after the button press.
 */
/** AIGEN
 * prompt: Orin's walk is only heard in the first shot of Geron's intro, so a cutscene plays its footsteps itself, on the frames where a foot lands
 * @param {THREE.Vector3} pos where the character stands
 * @param {{ boss?: boolean, volume?: number }} options A boss is heavier, and heard from where he stands
 */
export function playCutsceneStep(pos, { boss = false, volume = 1 } = {}) {
    if (!boss) {
        playGroundStep(pos, { volume });
        playSfx("armorRattle", { volume: volume * PLAYER_STEPS });
        return;
    }
    playSfx("stepThud", { at: pos, volume: volume * 1.3, pitch: [0.4, 0.46] });
    playSfx("armorRattle", { at: pos, volume: volume * ENEMY_RUSTLE });
}

function playBackstep(player) {
    const landing = 0.28;
    playSfx("rollWhoosh", { delay: landing - 0.05 }); // it needs a moment to reach its loudest point
    playGroundStep(player.model.getPosition(), { delay: landing });
    playSfx("rollArmor", { delay: landing + 0.04 });
}

const WALKING_STATES = new Set([STATES.WALK, STATES.JOG, STATES.SPRINT]); // AIMOD: footsteps stay silent on ladders (removed CLIMB, DESCEND)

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
const PLAYER_GRASS = 0.37; // AIMOD: was 0.55; his grass steps were too loud; the enemies keep the full volume
/** AIGEN
 * prompt: the player's footsteps only a tiny bit louder than the enemies', because they were very loud with the Lower Kingdom's reverb
 * For his whole step, rustle included: about 1 dB above an enemy 5 m from the camera.
 */
const PLAYER_STEPS = 0.6;

export function isOnGrass(pos) { // AIMOD: exported for the stone chips
    return Boolean(game.Scene?.currentScene?.isOnSoil?.(pos));
}

/** AIGEN: prompt: footsteps in the final arena's shallow pool sound like water */
const PLAYER_WATER = 0.2; // the hall's echo makes long sounds louder
const PLAYER_RIVER = 0.4; // AIGEN: prompt: steps in the river sound like water; no echo there

function isInPool(pos) {
    return Boolean(game.Scene?.currentScene?.isInPool?.(pos));
}

/** AIGEN: prompt: in the river and the ponds only the water is heard, no stone and no grass */
function isInRiver(pos) {
    return Boolean(game.Scene?.currentScene?.waterSplashes?.isStandingIn(pos));
}

/** AIGEN: prompt: shallow puddles on concrete/stone (undercroft) layer water splash footsteps over solid concrete thuds */
function isInPuddle(pos) {
    return Boolean(game.Scene?.currentScene?.waterSplashes?.isStandingInPuddle?.(pos));
}

function playGroundStep(pos, { volume = 1, pitch = null, delay = 0 } = {}) {
    if (isInPuddle(pos)) {
        playSfx("stepPuddle", { volume: volume * PLAYER_STEPS * 0.9, delay });
        playSfx("stepStone", { volume: volume * PLAYER_STEPS * 0.9, pitch, delay });
        return playSfx("stepThud", { volume: volume * PLAYER_THUD * PLAYER_STEPS, delay, layered: false });
    }
    if (isInRiver(pos)) return playSfx("stepRiver", { volume: volume * PLAYER_RIVER * PLAYER_STEPS, pitch, delay });
    if (isInPool(pos)) { // AIGEN: the floor under the water is stone, so a little of the thud stays
        playSfx("stepWater", { volume: volume * PLAYER_WATER * PLAYER_STEPS, pitch, delay });
        return playSfx("stepThud", { volume: volume * PLAYER_THUD * PLAYER_STEPS * 0.5, delay, layered: false });
    }
    if (isOnGrass(pos)) return playSfx("stepGrass", { volume: volume * PLAYER_GRASS * PLAYER_STEPS, pitch, delay });
    playSfx("stepStone", { volume: volume * PLAYER_STEPS, pitch, delay });
    return playSfx("stepThud", { volume: volume * PLAYER_THUD * PLAYER_STEPS, delay, layered: false });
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

    // AIGEN: footsteps and landing sounds stay silent on ladders
    if (player.state === STATES.CLIMB) {
        stepState.wasAirborne = false;
        stepState.lastState = player.state;
        return;
    }

    if (grounded && stepState.wasAirborne && player.state !== STATES.DEAD) {
        // AIMOD: prompt: no thud when he lands after a fall, only his step
        playGroundStep(model.getPosition(), { volume: 1.2, pitch: [0.8, 0.9] });
        if (isInPool(model.getPosition())) playSfx("splash"); // AIGEN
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
            if (audible) playStep(player, _step.set(foot.bone.matrixWorld.elements[12], floor, foot.bone.matrixWorld.elements[14])); // AIMOD: + the foot's place
        }
    }
}

/** AIMOD
 * prompt: the armor rustles while walking and jogging too, like in a sprint
 */
const RUSTLE = { [STATES.SPRINT]: 1, [STATES.JOG]: 0.8 }; // walking and stairs: 0.6

/** AIMOD
 * prompt: the ground under the foot that lands decides the sound, so it fits at the edge of the water
 */
const _step = new THREE.Vector3();

function playStep(player, at) {
    playGroundStep(at, { volume: player.state === STATES.SPRINT ? 1.15 : 1 });
    playSfx("armorRattle", { volume: (RUSTLE[player.state] ?? 0.6) * PLAYER_STEPS });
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
const ENEMY_RUSTLE = 2; // sounds in the world play at about half volume, so this was as loud as the player's before PLAYER_STEPS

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
const LYING_STATES = new Set(["critical_victim", "get_up", "climbing"]); // AIMOD: footsteps stay silent while climbing a ladder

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
    // AIMOD: the thud only on concrete (and concrete puddles), grass steps on grass
    if (isInPuddle(pos)) {
        playSfx("stepRiver", { at: enemy, volume: boss ? 0.55 : 0.4, pitch: boss ? [0.72, 0.82] : null });
        playSfx("stepThud", { at: enemy, volume: boss ? 1.3 : 1, pitch: boss ? [0.4, 0.46] : null });
    } else if (isInRiver(pos)) playSfx("stepRiver", { at: enemy, volume: boss ? 0.6 : 0.45, pitch: boss ? [0.72, 0.82] : null }); // AIGEN
    else if (isOnGrass(pos)) playSfx("stepGrass", { at: enemy, volume: boss ? 1.3 : 1, pitch: boss ? [0.7, 0.8] : null });
    else playSfx("stepThud", { at: enemy, volume: boss ? 1.3 : 1, pitch: boss ? [0.4, 0.46] : null });
    if (isInPool(pos) && !isInRiver(pos)) playSfx("stepWater", { at: enemy, volume: boss ? 0.35 : 0.28, pitch: boss ? [0.72, 0.82] : null }); // AIGEN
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
            if (!enemy.config?.isBoss) playSfx(voiceOf(enemy).aggro ?? "enemyAggro", { at: enemy }); // AIMOD
            st.cooldown = AGGRO_COOLDOWN;
        }
        st.aiState = aiState;

        updateEnemySteps(enemy, st, pos, dt, !playerPos || pos.distanceTo(playerPos) <= STEP_RANGE);
    }
}