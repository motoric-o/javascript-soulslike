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
    colliderHeight: null, // AIGEN: metres; lower than `height` lets it through a doorway its head would touch. null: the same as `height`
    tint: {
        multiply: 0.55,
        hueShift: 0.02,
        saturationShift: -0.1,
        lightnessShift: -0.05,
    },

    stats: {
        maxHealth: 300,
        maxStamina: 280, // AIMOD: doubled (was 140) so combos aren't cut short by stamina
        maxPoise: 30,
        maxPosture: 90,
        postureRegenRate: 10,
        postureRegenDelay: 3.5,
        poiseRegenDelay: 2.5,
    },

    isBoss: false,
    climbsLadders: false, // AIGEN: bandits and guards follow the player up and down ladders
    soulsReward: 0,
    memoriesReward: 150,
    drops: [],
    respawnDelay: 0,
    hitSound: "hit", // AIGEN: SOUND_BANK name played when it is hit; "hitMetal" for armor
    ankleHeight: 0.063, // AIGEN: height of the ankle bone with the foot on the floor, as a share of `height`; for the footsteps
    wearsArmor: null, // AIGEN: true or false: does its armor rustle with every step? null: only if hitSound is "hitMetal"
    deathFade: null, // AIGEN: seconds the body takes to dissolve; null: the usual 1.4
    deathLinger: 0, // AIGEN: extra seconds the body lies there before it dissolves
    deathSounds: null, // AIGEN: [{ at, sound, volume, inPool, voice }] with `at` in seconds into its own death clip; voice: also played when a critical hit kills it; inPool: only in the final arena's water; null: one body drop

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
        windedMax: Infinity, // AIGEN: longest time in seconds it stays out of breath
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
        chainRangeMargin: 1.5, // AIMOD: metres past a follow-up's maxRange at which a combo still continues (was 0.5, which cut combos early)
        predictAngleMax: 35, // AIGEN: prompt: degrees the swing direction may differ from the player's real bearing
        predictBlendTime: 0.35, // AIGEN: seconds before the swing commits over which the aim blends from lock-on to the prediction
        chainTurnLimit: 150, // AIMOD: degrees all the follow-ups of one combo can turn toward the player in total, shared across the combo (was 60 per sequence)
        attackTurnRate: 600, // AIGEN: degrees per second an opener can steer toward the player before its swing commits (it used turnRate, 110, which let a strafing player out-walk a two-handed overhead)
        chainTurnRate: 900, // AIMOD: degrees per second a follow-up can steer (was 420, then 720)
        attackTurnSmoothing: 30, // AIGEN: how snappily attack steering closes the gap to the aim (was a fixed 10, about 0.1 s of lag)
        chainPredict: 1.0, // AIMOD: how much of the player's walking direction a follow-up aims ahead for, from 0 (none) to 1 (full lead to the swing) (was 0.6)
        openerPredict: 1.0, // AIGEN: the same for an opener
        chainPredictMax: 2.2, // AIMOD: metres the aim point may lead the player's position (was 1.0, then 1.6)
        hitboxDelay: 1 / 3, // AIMOD: was 0.25; fraction of a move's activeStart..activeEnd window that passes before its hitbox starts (0 = at once)
        aimOffset: 0.25, // AIGEN: metres the aim point shifts toward the enemy's left: a right-handed swing lands to its right of centre, so aiming dead on let a player strafing to its left slip past (a move can set its own aimOffset)
        predictLeadMax: 0.6, // AIGEN: seconds ahead of the swing the prediction looks at most (was a fixed 0.4)
        chainTrackLead: 0.04, // AIMOD: seconds before the follow-up's active frames at which it stops tracking (it used to stop when its step began)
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
        parryPostureDamage: null, // AIGEN: null: a parry stuns at once; a number: a parry only removes this much posture and staggers, and the stun comes at 0 posture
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
    ranged: null, // AIGEN: prompt: guards and bandits who switch between a crossbow and their blade; see movesets/crossbow.js. null: no second weapon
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
        parryable: move.grab ? false : (move.parryable ?? true), // AIMOD: a grab can only be rolled
        hitbox: move.hitbox ? { ...move.hitbox } : null,
        damage: move.damage ?? 24,
        poiseDamage: move.poiseDamage ?? 20,
        staminaCost: move.staminaCost ?? 24,
        stateDuration: move.stateDuration ?? 1.0,
        lungeStart: move.lungeStart ?? 0.25,
        lungeDuration: move.lungeDuration ?? 0.28,
        lungeSpeed: move.lungeSpeed ?? 6.0,
        // AIMOD: a move with hitWindows is active from its first window to its last, so the telegraph and recovery need no change
        activeStart: move.hitWindows?.length ? move.hitWindows[0].start : (move.activeStart ?? 0.34),
        activeEnd: move.hitWindows?.length ? move.hitWindows[move.hitWindows.length - 1].end : (move.activeEnd ?? 0.60),
        /** AIGEN
         * prompt: let one move hit several times (Geron's flurry): [{ start, end, damage }] in clip time, in order, where damage is a multiplier; null keeps the single activeStart..activeEnd window
         */
        hitWindows: move.hitWindows?.length ? move.hitWindows.map((w) => ({ start: w.start, end: w.end, damage: w.damage ?? 1, knockdown: w.knockdown ?? null, severity: w.severity ?? null, reAim: w.reAim ?? false, predict: w.predict, step: w.step ? { standoff: w.step.standoff ?? 2.5, max: w.step.max ?? 6, from: w.step.from ?? null, until: w.step.until ?? null, speed: w.step.speed ?? 0 } : null, dodgeGrace: w.dodgeGrace ?? 0 })) : null, // AIMOD: + knockdown, for one window only; + reAim: the enemy aims at the player again between the window before and this one, and step { standoff, max, from, until, speed }: it also closes in on them, like lungeHome (from: clip time it starts, null: right after the window before; until: clip time it ends, null: at the hit; speed: at least this many m/s); + severity: this hit's own push instead of the move's; + predict: how far the reAim leads a moving player, instead of the move's own; + dodgeGrace: seconds after the i-frames of a roll or backstep in which it still counts as dodged
        windup: move.windup ? { ...move.windup } : null, // AIGEN: slowed start of the clip
        telegraph: move.telegraph ?? false, // AIGEN: the weapon glows red until the active frames
        comboWindowStart: move.comboWindowStart ?? (move.stateDuration ?? 1.0) * 0.78,
        fadeIn: move.fadeIn ?? 0.14,
        severity: move.severity ?? 1.0,
        /** AIGEN
         * prompt: mark in the moveset data which moves knock the player down, and how
         * - "thrust": thrown backwards; "launch": thrown up, then down on the back; null: the usual stagger (Game/combat/knockdowns.js)
         * - Only an unblocked hit knocks down. The player can't be hurt until they stand again, so leave it off every hit that a combo goes on after. A combo stops when it knocks down (EnemyAI.js)
         * - A move's shockwave doesn't take it over: it has a knockdown of its own
         */
        knockdown: move.knockdown ?? null,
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
        lungeHome: move.lungeHome ? { standoff: move.lungeHome.standoff ?? 0.8, max: move.lungeHome.max ?? 9, from: move.lungeHome.from ?? null } : null, // AIGEN: a step that speeds up to be at standoff metres when the hitbox starts; from: clip time it starts closing (null: lungeStart)
        anyDirection: move.anyDirection ?? false, // AIGEN: prompt: the signature can start in any direction: the player doesn't have to be in front of him
        trail: move.trail ?? true, // AIGEN: false: the weapon leaves no trail in this move
        strikeShake: move.strikeShake ? { time: move.strikeShake.time, strength: move.strikeShake.strength ?? 0.6, duration: move.strikeShake.duration ?? 0.5 } : null, // AIGEN: prompt: the grab's strike shakes the camera, hit or miss, like a huge wind: at this clip time
        lungeCreep: move.lungeCreep ? { from: move.lungeCreep.from, speed: move.lungeCreep.speed ?? 4 } : null, // AIGEN: prompt: he moves forward slowly just before he strikes, and gets faster: from this clip time until lungeStart, up to speed in m/s
        lungeAngleEnd: move.lungeAngleEnd ?? null, // AIGEN: degrees the step has curved to by its end (null: it keeps lungeAngle)
        // AIGEN: prompt: a move can play its swing faster than its wind-up (swing {at, speed}) and its wind-up a little faster (windupSpeed)
        swing: move.swing ? { at: move.swing.at, speed: move.swing.speed } : null,
        windupSpeed: move.windupSpeed ?? 1,
        /** AIGEN
         * prompt 1: a massive delay that gradually gets faster before he strikes, like the grab; the user calls it "creep"
         * prompt 2: it can happen in the air: `ease` seconds to slow down into it first, for a creep that starts while he is already moving fast
         * The clip from `from` to `to` takes `seconds`: it starts at a crawl, never stops, keeps getting faster and is back at full speed at `to`. `seconds` has to be longer than that part of the clip
         */
        creep: move.creep ? { from: move.creep.from, to: move.creep.to, seconds: move.creep.seconds, ease: move.creep.ease ?? 0 } : null,
        /** AIGEN
         * prompt: lift the whole body off the ground during a leap, so the locked-on camera looks up: rises from `from` to `peak`, stays up until `fall`, is back down at `land` (clip time); height in metres; aim: true tilts the body down at the player while it is up there
         * prompt 2: he holds an upright stance in the air first, so the tilt can start later (aimFrom, clip time; default: from) and is complete at `fall`
         * prompt 3: he faces the player up and down during the hold as well: aimUntil (clip time; default: fall) is when the tilt is complete; from then on it follows the player
         */
        leap: move.leap ? { ...move.leap } : null,
        farChance: move.farChance ?? 0, // AIGEN: chance per second to open with this move while chasing a player who is within its range
        healChance: move.healChance ?? 0, // AIGEN: prompt: punish a player who heals: the chance, rolled once per drink, to open with this move at once if the player is within its healRange
        healRange: move.healRange ?? [move.minRange ?? 0, move.maxRange ?? 0],
        closeOnly: move.closeOnly ?? false, // AIGEN: prompt: only picked, by chance, when the player stands within maxRange
        closeChance: move.closeChance ?? null,
        freeTurn: move.freeTurn ?? false, // AIGEN: prompt: a move that always steers fully, ignoring the combo turn budget
        /** AIGEN
         * prompt: the same chop can be accurate in one combo and easier to walk out of in another
         * - trackUntil: clip time at which it stops aiming, instead of just before the active frames
         * - predict: how much of the player's walking it leads, from 0 to 1, instead of ai.chainPredict / ai.openerPredict
         */
        trackUntil: move.trackUntil ?? null,
        leadWave: move.leadWave ?? false, // AIGEN: aims where the player will be when the move's straight wave reaches them, not when the weapon lands
        predict: move.predict ?? null,
        hitboxDelay: move.hitboxDelay ?? null, // fraction of the active window before the hitbox starts, instead of ai.hitboxDelay
        aimOffset: move.aimOffset ?? null, // metres toward its left, instead of ai.aimOffset
        /** AIGEN
         * prompt 1: aim Geron's slam accurately although it cuts across his body: { distance, slope } shifts the aim point toward its left by slope metres for every metre the player is closer than distance, and to its right when further
         * prompt 2: chain Geron's low sweep into the return sweep: clipStart begins the move that many seconds into its clip
         */
        aimSkew: move.aimSkew ? { ...move.aimSkew } : null,
        clipStart: move.clipStart ?? 0,
        /** AIGEN
         * prompt: a slam can send out a ring (shockwave { time, radius, speed, forward, damage, poiseDamage }, time in the move's own seconds), and a strong move can have a cooldown in seconds before it opens an attack again
         */
        shockwave: move.shockwave ? {
            time: move.shockwave.time ?? move.activeEnd ?? 0.60,
            radius: move.shockwave.radius ?? 6,
            speed: move.shockwave.speed ?? 12,
            forward: move.shockwave.forward ?? 1,
            damage: move.shockwave.damage ?? 25,
            poiseDamage: move.shockwave.poiseDamage ?? 30,
            knockdown: move.shockwave.knockdown ?? null, // AIGEN
            // AIGEN: prompt: slams break up the ground, and Geron's sends its wave straight ahead
            look: move.shockwave.look ?? "debris", // or "cloud"
            shape: move.shockwave.shape ?? "ring", // or "line": radius metres straight ahead
            width: move.shockwave.width ?? 2.4, // of a line
            endWidth: move.shockwave.endWidth ?? null, // AIGEN: a line that widens to this at its end, like a cone
            // AIGEN: prompt: the hitbox gets bigger the farther the wave is, instead of ignoring i-frames
            growFrom: move.shockwave.growFrom ?? 0, // metres from its start
            endSphere: move.shockwave.endSphere ?? null, // radius of its spheres at its end; null: they don't grow
            // AIGEN: prompt: the First Remnant's burst sends out black rings, two of them when it is nearly beaten
            color: move.shockwave.color ?? null, // AIMOD: smoke color; null for warm dust
            glow: move.shockwave.glow ?? null, // AIGEN: color of the light and sparks in the smoke
            count: move.shockwave.count ?? 1,
            interval: move.shockwave.interval ?? 0.6, // seconds between two rings
        } : null,
        cooldown: move.cooldown ?? 0,
        /** AIGEN
         * prompt: long boss combos need more room to turn, and a signature combo must never be the first thing a boss does
         * - turnLimit: degrees all follow-ups of the combo this move opens may turn in total, instead of ai.chainTurnLimit
         * - startCooldown: seconds before the move can open an attack once it first becomes available (a new fight or a new health phase)
         */
        turnLimit: move.turnLimit ?? null,
        startCooldown: move.startCooldown ?? 0,
        /** AIGEN
         * prompt: let an enemy roll and backstep like the player, to close in or to answer the player's attacks
         * - harmless: the move never opens its hitbox; iFrames { from, to } (clip time): nothing can hit the enemy
         * - faceAngle [min, max]: degrees away from the player, to a random side, that the body turns to and moves along; it turns back after its step
         * - reactsTo "heavy" | "attack" (any) with reactChance: rolled once when the player starts such a swing within minRange..maxRange. Give the move isOpener: false
         * - reactsAfter: also react this many seconds into the enemy's own opening after an attack; null: never then, so its openings stay safe
         * - nextDelay: seconds until the next attack, instead of ai.attackCooldown
         */
        harmless: move.harmless ?? false,
        iFrames: move.iFrames ? { ...move.iFrames } : null,
        faceAngle: move.faceAngle ? [...move.faceAngle] : null,
        reactsTo: move.reactsTo ?? null,
        reactChance: move.reactChance ?? 0.4,
        reactsAfter: move.reactsAfter ?? null,
        nextDelay: move.nextDelay ?? null,
        /** AIGEN
         * prompt: guards and bandits shoot with a crossbow and switch between it and their blade; both are ordinary moves, so a stagger stops them
         * - weaponMode "melee" | "ranged": the move is only used while the enemy holds that weapon
         * - projectile { time, speed, range, radius, damage, poiseDamage, predict }: a bolt leaves at this time; predict: how much of the player's walking it leads, 0 to 1
         * - weaponSwap { time, to }: the other weapon is in the hand from this time on
         */
        weaponMode: move.weaponMode ?? "melee",
        projectile: move.projectile ? { ...move.projectile } : null,
        weaponSwap: move.weaponSwap ? { ...move.weaponSwap } : null,
        /** AIGEN
         * prompt: a move can grab the player: the move's own clip is the reach and its hitbox the grabbing hand; on a catch both play a paired clip and the hits land at set times (seconds into hitClip)
         * prompt 2: the shield vanished while the player was run through: keepShield leaves it on the arm during a grab that doesn't need both of their hands
         */
        grab: move.grab ? {
            hitClip: move.grab.hitClip ?? null,
            victimClip: move.grab.victimClip ?? null,
            keepShield: move.grab.keepShield ?? false,
            bladeDown: move.grab.bladeDown ? { ...move.grab.bladeDown } : null, // AIGEN: prompt: when the sword slams the ground in the hit clip, so it is heard
            distance: move.grab.distance ?? 1.35, // metres between the two while they play
            hits: (move.grab.hits ?? []).map((hit) => ({ time: hit.time, damage: hit.damage, fx: hit.fx ?? null, slam: hit.slam ?? false, throw: hit.throw ? { ...hit.throw } : null })), // AIMOD: fx: an effect at the player's chest, a name from GRAB_FX in EnemyAI.js; throw { distance, time, lift }: flings the player away, metres, seconds and upward m/s; slam: the player hits the ground now, which breaks it up (a throw does that by itself as it lands)
        } : null,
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
        attacks: normalized.attacks.map((move) => ({
            ...move,
            damage: Math.round(move.damage * damage),
            projectile: move.projectile ? { ...move.projectile, damage: Math.round(move.projectile.damage * damage) } : null, // AIGEN
            shockwave: move.shockwave ? { ...move.shockwave, damage: Math.round(move.shockwave.damage * damage) } : null, // AIGEN
            grab: move.grab ? { ...move.grab, hits: move.grab.hits.map((hit) => ({ ...hit, damage: Math.round(hit.damage * damage) })) } : null, // AIGEN
        })),
        memoriesReward: Math.round(normalized.memoriesReward * memories),
    };
}
