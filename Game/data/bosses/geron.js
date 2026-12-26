/** AIGEN
 * prompt 1: add Geron, the Gatekeeper, as a fightable enemy with his own model, halberd and moves
 * prompt 2: make him a real boss: intro, HP bar, two health phases (the drill, then every move with the slam's shockwave and the grab) and his echo as the reward
 * prompt 3: his intro plays as a cutscene at the fountain the first time; the clip here is the short version for retries and the greybox
 * prompt 4: his last words after the fight (narration.md); his body and his reward wait for them
 * - The default export is his fight, for BossEncounter.spawn(); GERON_FORM is his enemy config
 * - Not in ENEMY_CONFIGS on purpose: he is a boss, placed once by his encounter, not a type to spawn around the map
 * - All numbers are first guesses
 */
import { createBossConfig } from "./BossConfigSchema.js";
import GERON_MOVESET, { GERON_PHASE1_ATTACKS, GERON_PHASE2_ATTACKS } from "../enemies/movesets/geron.js";

export const GERON_FORM = createBossConfig({
    id: "geron",
    name: "Geron, the Gatekeeper",
    modelUrl: "./models/Geron/Geron.glb",
    height: 3.0,
    colliderRadius: 0.6,
    groundOffset: 0,

    stats: {
        maxHealth: 1400,
        maxStamina: 340,
        maxPoise: 100,
        maxPosture: 200,
        postureRegenRate: 4,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    ai: {
        attackRange: 3.8, // AIGEN: was 4.4; he holds the halberd higher, so it reaches less far
        walkSpeed: 1.5,
        backOffSpeed: 1.6,
        chaseSpeed: 2.6,
        chargeSpeed: 3.0, // slow on foot: his reach and the lunge close the distance
        attackCooldown: 1.0,
        pressChance: 0.85,
        turnRate: 90, // he turns slowly, so circling behind him is rewarded
        staminaRegen: 48,
    },

    // the full list; a combo link to a move that a phase leaves out is skipped, so phase 1 never ends in the slam
    attacks: GERON_PHASE2_ATTACKS,
    phases: [
        { at: 1, moves: GERON_PHASE1_ATTACKS.map((move) => move.id) },
        {
            at: 0.5,
            ai: { chaseSpeed: 3.2, chargeSpeed: 3.6, attackCooldown: 0.7 },
            transition: { clip: "GeronPhase" },
        },
    ],

    deathLinger: 12, // AIGEN: his last words end about 13 s after his defeat
    memoriesReward: 1500,
    drops: [{ itemId: "reminiscence_geron", qty: 1, chance: 1.0 }],
}, GERON_MOVESET);

export default {
    id: "geron",
    name: "Geron, the Gatekeeper",
    forms: [GERON_FORM],
    intro: { clip: "GeronIntro", cutscene: "geron_intro", triggerRadius: 16 }, // starts a few steps inside the fog gate, before he can be reached
    autoStart: true,
    // AIGEN
    lastWords: [
        "So... this is what you've become.",
        "You threw away everything we had. For what? A stranger?",
        "Perhaps I was wrong to believe you would understand.",
    ],
    rewardDelay: 13.5, // AIGEN: seconds, so the item popup doesn't cover his words
    victoryText: "RUMINATION VANQUISHED",
};
