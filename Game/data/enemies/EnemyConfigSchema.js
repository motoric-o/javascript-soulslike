/** AIGEN
 * Data-driven Enemy Config Schema & normalizer:
 * - Allows defining new enemies purely by importing a moveset + stats/data
 * - Deep-merges defaults for stats, ai, behavior, animations, weapon, hurtboxes, rewards, and attacks
 */

export const DEFAULT_ENEMY_CONFIG = Object.freeze({
    id: "enemy_default",
    name: "Enemy",
    modelUrl: "./models/Orin/Orin.glb",
    height: 2.2,
    colliderRadius: 0.48,
    tint: {
        multiply: 0.55,
        hueShift: 0.02,
        saturationShift: -0.1,
        lightnessShift: -0.05,
    },

    stats: {
        maxHealth: 300,
        maxStamina: 140, // AIGEN: longer stamina pool for more aggressive fights
        maxPoise: 30,
        maxPosture: 90,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    isBoss: false,
    soulsReward: 0,
    memoriesReward: 150,
    drops: [],
    respawnDelay: 0,

    /** AIMOD
     * prompt: make enemies more aggressive with charge, hold-back, stamina and back-off tuning values
     */
    ai: {
        aggroRange: 13,
        /** AIGEN
         * prompt: idle enemies hear a player outside their view by how loud the player is, and react after a delay instead of at once
         */
        viewAngle: 80, // degrees to each side of its facing that an idle enemy can see
        rearQuietRange: 3, // AIMOD: outside the view, a player who stands still or walks is heard only this close, and only after rearQuietReaction
        rearQuietReaction: 3.0, // AIMOD: seconds a player can stand still or walk behind it before it notices
        rearJogRange: 8, // AIMOD: outside the view, a jogging player (was 2.6, then 5, which still let a jogger get too close before being heard)
        rearLoudRange: 10, // outside the view, while the player sprints, rolls, backsteps, attacks or lands
        rearReaction: 1.0, // seconds between hearing a jogging player and reacting
        rearLoudReaction: 0.45, // the same, for a loud player
        aggroHeight: 4, // AIGEN: ignores a player further above or below than this
        leashRange: 22.0,
        leashHeight: 8, // AIGEN: gives up when the player is further above or below than this
        patrolSpeed: 1.5, // AIGEN: walking speed along a patrol route
        attackRange: 2.6,
        strafeRange: 4.2,
        walkSpeed: 2.1,
        chaseSpeed: 4.4,
        chargeSpeed: 5.2,
        chargeDuration: 2.5,
        returnSpeed: 3.1,
        backOffSpeed: 2.6,
        chaseStaminaDrain: 4,
        staminaRegen: 32,
        staminaRegenDelay: 0.6,
        windedRecoverFraction: 0.7,
        pressChance: 0.75,
        groupPressPenalty: 0.18,
        passiveMin: 0.8,
        passiveMax: 1.9,
        punishHealChance: 0.6,
        attackCooldown: 0.6,
        turnSpeed: 8.5,
        /** AIGEN
         * prompt 1: don't start a swing until the enemy faces the player
         * prompt 2: an enemy that must turn around first stands in a short PIVOT state, and a chained follow-up can only turn so far
         */
        attackFacing: 60, // degrees: an opener only starts when the player is within this angle of its facing
        pivotDuration: 0.5, // seconds the PIVOT state lasts: no walking or attacking while it turns around
        pivotTurnTime: 0.3, // seconds the turn itself takes, from the start of the PIVOT state
        pivotAngle: 100, // degrees: in a fight, a player further than this from its facing makes it pivot instead of snapping round
        turnRate: 110, // degrees per second an engaged enemy can track the player, in a fight and during attack wind-ups
        chainTurnLimit: 60, // degrees a combo follow-up can turn toward the player in total, so circling behind dodges it
        strafeSwitchInterval: 2.2,
    },

    behavior: {
        staggerDuration: 0.45,
        stunnedDuration: 2.3,
        parriedStunDuration: 2.4,
        counterDamageMultiplier: 1.35,
        recoverDuration: 0.35,
        getUpIFrames: 2.0, // AIGEN: seconds into the get-up during which it can't be hit; it can be hit for the rest
        strafeMinDist: 2.1,
        aggressiveness: 1.0,
        comboChance: 0.72,
        canBeParried: true,
        canBeStaggered: true,
        canBeBackstabbed: true,
        canBeRiposted: true,
        knockbackResistance: 0.0,
        enableBodyLean: true,
        enableHeadLookAt: true,
        headBone: "Head",
    },

    animations: {
        idle: "Idle",
        walk: "Walk",
        jog: "Jog",
        stagger: null,
        stunned: null,
        death: null,
        criticalVictim: null, // AIGEN: riposte victim reaction clip
        backstabVictim: null, // AIGEN: backstab victim reaction clip
        getUpBack: "GetUp_Back", // AIGEN: rising after a riposte (lying on its back)
        getUpFront: "GetUp_Front", // AIGEN: rising after a backstab (lying face down)
    },

    weapon: null,
    hurtboxes: null,
    attacks: [],
});

/**
 * Create a normalized enemy configuration by merging defaults, an optional reusable moveset,
 * and enemy-specific data overrides.
 *
 * @param {object} data Enemy-specific data (id, name, stats, ai, behavior, etc.)
 * @param {object|null} [moveset=null] Optional reusable moveset (animations, weapon, attacks, etc.)
 * @returns {object} Normalized enemy config ready for Enemy.spawn()
 */
export function createEnemyConfig(data = {}, moveset = null) {
    if (data?.__normalized && !moveset) {
        return data;
    }

    const ms = moveset ?? {};

    const stats = {
        ...DEFAULT_ENEMY_CONFIG.stats,
        ...(ms.stats ?? {}),
        ...(data.stats ?? {}),
    };

    const ai = {
        ...DEFAULT_ENEMY_CONFIG.ai,
        ...(ms.ai ?? {}),
        ...(data.ai ?? {}),
    };

    const behavior = {
        ...DEFAULT_ENEMY_CONFIG.behavior,
        ...(ms.behavior ?? {}),
        ...(data.behavior ?? {}),
    };

    const animations = {
        ...DEFAULT_ENEMY_CONFIG.animations,
        ...(ms.animations ?? {}),
        ...(data.animations ?? {}),
    };

    const tint = data.tint === null
        ? null
        : {
            ...DEFAULT_ENEMY_CONFIG.tint,
            ...(ms.tint ?? {}),
            ...(data.tint ?? {}),
        };

    // Weapon can be explicitly null (unarmed), a moveset default, or overridden by data
    let weapon = DEFAULT_ENEMY_CONFIG.weapon;
    if (data.weapon !== undefined) {
        weapon = data.weapon === null ? null : { ...(ms.weapon ?? {}), ...data.weapon };
    } else if (ms.weapon !== undefined) {
        weapon = ms.weapon === null ? null : { ...ms.weapon };
    }

    const rawAttacks = Array.isArray(data.attacks)
        ? data.attacks
        : (Array.isArray(ms.attacks) ? ms.attacks : []);

    const attacks = rawAttacks.map((move, idx) => ({
        id: move.id ?? move.clip ?? `attack_${idx}`,
        clip: move.clip ?? "SwordSeq1",
        isOpener: move.isOpener ?? (idx === 0),
        minRange: move.minRange ?? 0,
        maxRange: move.maxRange ?? ai.attackRange,
        weight: move.weight ?? 1.0,
        nextMoves: Array.isArray(move.nextMoves) ? [...move.nextMoves] : [],
        comboChance: move.comboChance ?? behavior.comboChance,
        parryable: move.parryable ?? true,
        hitbox: move.hitbox ? { ...move.hitbox } : null,
        damage: move.damage ?? 24,
        poiseDamage: move.poiseDamage ?? 20,
        staminaCost: move.staminaCost ?? 24,
        stateDuration: move.stateDuration ?? 1.0,
        lungeStart: move.lungeStart ?? 0.25,
        lungeDuration: move.lungeDuration ?? 0.28,
        lungeSpeed: move.lungeSpeed ?? 6.0,
        activeStart: move.activeStart ?? 0.34,
        activeEnd: move.activeEnd ?? 0.60,
        windup: move.windup ? { ...move.windup } : null, // AIGEN: slowed start of the clip
        telegraph: move.telegraph ?? false, // AIGEN: the weapon glows red until the active frames
        comboWindowStart: move.comboWindowStart ?? (move.stateDuration ?? 1.0) * 0.78,
        fadeIn: move.fadeIn ?? 0.14,
        severity: move.severity ?? 1.0,
        /** AIGEN
         * prompt: copy the new optional move fields (combo reactions, rear attacks, held attacks, two-handed hitboxes, side steps) so createEnemyConfig doesn't drop them
         */
        chainOnHit: move.chainOnHit ?? false, // a landed hit makes the follow-up certain
        chainRange: move.chainRange ?? null, // the follow-up's own reach, instead of maxRange + 0.5
        recovery: move.recovery ?? null, // seconds of opening counted from activeEnd
        rearAngle: move.rearAngle ?? null, // degrees: only used when the player is further than this from its facing
        rearChance: move.rearChance ?? 0.5,
        hold: move.hold ? { at: move.hold.at, lengths: [...(move.hold.lengths ?? [0, 0.35, 0.7])] } : null,
        hitboxes: Array.isArray(move.hitboxes) ? move.hitboxes.map((h) => ({ ...h })) : null,
        maxPerCombo: move.maxPerCombo ?? null,
        lungeAngle: move.lungeAngle ?? 0, // degrees, positive to its right
    }));

    return {
        ...DEFAULT_ENEMY_CONFIG,
        ...ms,
        ...data,
        stats,
        ai,
        behavior,
        animations,
        tint,
        weapon,
        hurtboxes: data.hurtboxes !== undefined ? data.hurtboxes : (ms.hurtboxes ?? null),
        drops: Array.isArray(data.drops) ? data.drops : (Array.isArray(ms.drops) ? ms.drops : []),
        attacks,
        __normalized: true,
    };
}

/** AIGEN
 * prompt: make a tougher or weaker copy of a normalized enemy config for an area, without editing the shared original
 * @param {object} config A normalized enemy config
 * @param {{health?: number, damage?: number, memories?: number}} scale Multipliers (default 1)
 */
export function scaleEnemyConfig(config, { health = 1, damage = 1, memories = 1 } = {}) {
    const normalized = createEnemyConfig(config);
    return {
        ...normalized,
        stats: { ...normalized.stats, maxHealth: Math.round(normalized.stats.maxHealth * health) },
        attacks: normalized.attacks.map((move) => ({ ...move, damage: Math.round(move.damage * damage) })),
        memoriesReward: Math.round(normalized.memoriesReward * memories),
    };
}
