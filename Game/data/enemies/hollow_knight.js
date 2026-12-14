/** AIGEN
 * Hollow Knight enemy archetype config:
 * - Uses Orin.glb scaled to 2.2m with dark weathered armor tint
 * - Timer-based stamina reset in STRAFE state (no per-tick stamina regen)
 * - Poise (short flinch -> STAGGER) & Posture (posture break / parry -> STUNNED)
 */
export default {
    id: "hollow_knight",
    name: "Hollow Knight",
    modelUrl: "./models/Orin/Orin.glb",
    height: 2.2,
    colliderRadius: 0.48,
    tint: { multiply: 0.48, hueShift: 0.02, saturationShift: -0.15, lightnessShift: -0.06 },

    stats: {
        maxHealth: 450,
        maxStamina: 90,
        maxPoise: 32,
        maxPosture: 95,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    isBoss: false,
    soulsReward: 0,
    memoriesReward: 150,
    drops: [{ itemId: "memory_shard", qty: 1, chance: 1.0 }],
    respawnDelay: 0, // Respawns on Bonfire rest or Player death/respawn

    ai: {
        aggroRange: 10.5,
        leashRange: 22.0,
        attackRange: 2.6,
        strafeRange: 4.2,
        walkSpeed: 2.1,
        chaseSpeed: 3.9,
        chaseStaminaDrain: 8,
        staminaResetDelay: 2.5,
        attackCooldown: 1.0,
        turnSpeed: 8.5,
        strafeSwitchInterval: 2.2,
    },

    weapon: {
        bone: "RightHand",
        bladeBase: [0, 0.08, -0.05],
        bladeTip: [0, 0.08, -0.95],
        radius: 0.12,
    },

    attacks: [
        {
            clip: "SwordSeq1",
            damage: 24,
            poiseDamage: 20,
            staminaCost: 28,
            stateDuration: 1.05,
            lungeStart: 0.30,
            lungeDuration: 0.28,
            lungeSpeed: 6.5,
            activeStart: 0.36,
            activeEnd: 0.62,
            comboWindowStart: 0.80,
            fadeIn: 0.14,
            severity: 1.0,
        },
        {
            clip: "SwordSeq2",
            damage: 28,
            poiseDamage: 24,
            staminaCost: 26,
            stateDuration: 0.92,
            lungeStart: 0.20,
            lungeDuration: 0.26,
            lungeSpeed: 6.5,
            activeStart: 0.30,
            activeEnd: 0.54,
            comboWindowStart: 0.68,
            fadeIn: 0.12,
            severity: 1.15,
        },
    ],
};
