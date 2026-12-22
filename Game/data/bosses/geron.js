/** AIGEN
 * prompt: add Geron, the Gatekeeper, as a fightable enemy with his own model, halberd and moves
 * - A normal enemy for now: no intro, boss HP bar, health phases, shockwave or grab until BOSS_FRAMEWORK_PLAN.md is built
 * - Not in ENEMY_CONFIGS on purpose: he is a boss, placed once by his encounter, not a type to spawn around the map
 * - All numbers are first guesses
 */
import { createEnemyConfig } from "../enemies/EnemyConfigSchema.js";
import GERON_MOVESET, { GERON_PHASE2_ATTACKS } from "../enemies/movesets/geron.js";

export default createEnemyConfig({
    id: "geron",
    name: "Geron, the Gatekeeper",
    modelUrl: "./models/Geron/Geron.glb",
    height: 3.0,
    colliderRadius: 0.6,
    groundOffset: 0,
    tint: null,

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
        aggroRange: 9,
        attackRange: 4.4,
        walkSpeed: 1.5,
        backOffSpeed: 1.6,
        chaseSpeed: 2.6,
        chargeSpeed: 3.0, // slow on foot: his reach and the lunge close the distance
        attackCooldown: 1.0,
        pressChance: 0.85,
        turnRate: 90, // he turns slowly, so circling behind him is rewarded
        staminaRegen: 48,
    },

    // hits never stagger him; only a parry or empty posture interrupts him
    behavior: {
        canBeStaggered: false,
        canBeBackstabbed: false,
        knockbackResistance: 1,
    },

    isBoss: false,
    memoriesReward: 0,
    drops: [],
    respawnDelay: 0,

    attacks: GERON_PHASE2_ATTACKS, // every move he can do today; GERON_PHASE1_ATTACKS once he has phases
}, GERON_MOVESET);
