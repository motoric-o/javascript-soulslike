/** AIGEN
 * prompt 1: wire Geron's halberd clips into the game from the timing sheet in ANIMATIONS_PLAN.md (his own clips, his halberd, phase 1 and phase 2 moves)
 * Geron moveset:
 * prompt 2: give phase 2 his throat grab, and let the slam send out a shockwave
 * prompt 3: raise his grip on the halberd to match the cutscene; the swings reach 0.61 m less, so their ranges and standoffs are 0.6 m shorter
 * prompt 4: make his combos fixed, so chance only picks how one starts: a slow drill, a quick drill, and two sweeps
 * prompt 5: bring his flurry and the old sweep endings back next to the new combos, so he has a lot more variance
 * prompt 6: all of his clips are new: rewire and retime every move to its animation, without speeding up, slowing down or holding a clip in code. If a move is too fast or too slow, change the clip
 * prompt 7: add the spinning sweep, the slam that he rips into a thrust, and his signature combo
 * prompt 8: mark which moves knock the player down: the charge and only the third thrust of the flurry throw them backwards, a slam and its broken ground throw them up. A hit that a combo goes on after never does, or the player would lie safely through the rest
 * prompt 9: the slam's wave doesn't ignore i-frames far away any more; its hitbox gets bigger instead
 * prompt 10: blend the hits of his combos into each other like the First Remnant's, but keep the time between the hits. This replaces prompt 6 for follow-ups only: their wind-ups are slowed in code, never the swings (FLOW)
 * - Clips come from Geron.glb (Geron<Name>). at(frame) turns a clip's frame into seconds
 * - GERON_PHASE1_ATTACKS is what he starts with, GERON_PHASE2_ATTACKS adds the slams, flurry, spin, grab and signature. data/bosses/geron.js switches between them by health
 * - A move hands over to its follow-up right after its hit (comboWindowStart), and FLOW says how the follow-up blends in
 * - Weapon numbers are metres at his 3 m height (his rig is 4.86 units tall, so 1 unit is 0.617 m)
 */

/** AIGEN
 * prompt 1: hold the halberd exactly as in Geron.blend: 5 m long, right hand 0.74 m from the butt, axe edge along the hand's +X
 * prompt 2: hold it higher, as in his intro cutscene (06_GeronIntro.blend): right hand 1.35 m from the butt
 * prompt 3: move it to the Weapon bone in his left palm, his main hand, because the new clips move the halberd on that bone
 * The model runs along its local Y in glTF space, from the butt at -0.76 to the spike at 1.96.
 * All positions below are in the Weapon bone's space: -Z runs to the spike, +Z to the butt.
 */
const HALBERD_SCALE = 1.838; // 2.72 m as authored, 5 m in his hands
const GRIP_Y = 0.278; // the middle of the palm, in the hand's space
const HANDS_APART = 0.469; // the right hand holds the shaft this much closer to the butt than the left
const BUTT_Z = 1.35 + HANDS_APART; // from the left palm to the butt end
export const GERON_HALBERD = {
    bone: "Weapon",
    weight: 12, // AIGEN: pitch of the sound when it hits the ground
    modelUrl: "/models/Items/GeronWeapon/GeronHalberd.glb",
    attachConfig: {
        bone: "Weapon",
        position: [0, 0, BUTT_Z - 0.76 * HALBERD_SCALE],
        rotation: [-Math.PI / 2, -Math.PI / 2, 0],
        scale: HALBERD_SCALE,
    },
    // from just past his front hand to the spike, so the shaft never passes through a player without hitting
    bladeBase: [0, 0, -0.9 + HANDS_APART],
    bladeTip: [0, 0, -3.651 + HANDS_APART],
    groundPoint: [0.72, 0, -2.12], // AIGEN: the axe's edge. It lands in his chops, while the spike stays 0.3 m or more above the floor (BladeGround)
    radius: 0.24,
    cutsceneGrip: { bone: "RightHand", position: [0, GRIP_Y, -HANDS_APART] }, // his intro was animated without the Weapon bone (Enemy.holdWeaponAsInCutscene)
    floorEnd: [0, 0, BUTT_Z], // slides up through his hand instead of sinking into the floor (Enemy.keepWeaponOffFloor)
};

// AIGEN: his free hand, for the grab: a loose volume around the open palm
const GRAB_HAND = { bone: "LeftHand", bladeBase: [0, 0.05, 0], bladeTip: [0, 0.45, 0], radius: 0.3 };

// the butt end, for the jab: from just behind his right hand to the spike
const HALBERD_BUTT = { bone: "Weapon", bladeBase: [0, 0, 0.1 + HANDS_APART], bladeTip: [0, 0, 1.389 + HANDS_APART], radius: 0.2 }; // AIMOD: on the Weapon bone, like the halberd

/** AIGEN
 * prompt: time every boss move from its animation alone, without changing the speed of a clip in code
 * Clip frame to seconds. The build puts frame 0 at 0.033 s, so frame f plays at (f + 1) / 30.
 */
export const at = (frame) => (frame + 1) / 30;
const span = (from, to) => (to - from) / 30;

const FOLLOWUP = { isOpener: false, comboChance: 1, staminaCost: 0 }; // the opener pays for the whole combo
const CHOP_AIM = { aimOffset: 0, aimSkew: { distance: 3.2, slope: 0.22 } }; // the axe comes down 0.3 m to his right up close, and in front of him at 3.2 m
const THRUST_AIM = { aimOffset: 0, aimSkew: { distance: 2.2, slope: 0.25 } }; // the drill's shaft points about 14 degrees to his left

/** AIGEN
 * prompt: rewire and retime all of his moves for the renewed clips: hits, steps and chains are the clips' own frames, and no hold, wind-up speed or swing speed
 * One entry per clip. The combos further down are copies of these with their own order, damage and stamina.
 */
const MOVES = {
    drill: { // straight thrust
        clip: "GeronCombo1Seq1",
        minRange: 0,
        maxRange: 4.0,
        parryable: true,
        damage: 34,
        poiseDamage: 34,
        stateDuration: at(50),
        lungeStart: at(15),
        lungeDuration: span(15, 19),
        lungeSpeed: 5.0,
        activeStart: 0.683, // the point is out at 0.69 s
        activeEnd: at(24),
        hitboxDelay: 0,
        comboWindowStart: at(29),
        recovery: 1.0,
        ...THRUST_AIM,
        fadeIn: 0.14,
        severity: 0.5,
    },
    sweep: { // very wide sweep, right to left, with crossed arms
        clip: "GeronCombo1Seq2",
        minRange: 0,
        maxRange: 4.0,
        parryable: true,
        damage: 40,
        poiseDamage: 42,
        stateDuration: at(58),
        lungeStart: at(15),
        lungeDuration: span(15, 22),
        lungeSpeed: 4.5,
        activeStart: at(21), // across his front at 0.82 s
        activeEnd: at(26),
        hitboxDelay: 0,
        comboWindowStart: at(32),
        recovery: 1.0,
        fadeIn: 0.1,
        severity: 0.6,
    },
    chop: { // overhead chop; the wait at the top is part of the clip
        clip: "GeronCombo1Seq3",
        minRange: 0,
        maxRange: 4.4,
        parryable: true,
        damage: 48,
        poiseDamage: 55,
        stateDuration: at(66), // cut once the axe is free and his right foot is back
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0, // both feet stay planted in the clip
        freeTurn: true, // he stands still, so only the aim follows the player
        activeStart: 0.867, // reaches the player's chest at 0.9 s
        activeEnd: at(29),
        hitboxDelay: 0,
        recovery: 1.3,
        ...CHOP_AIM,
        fadeIn: 0.1,
        severity: 1.5,
    },
    charge: { // three strides and a lunging thrust that closes the gap
        clip: "GeronCombo2Seq1",
        minRange: 4.4,
        maxRange: 9,
        parryable: true,
        damage: 44,
        poiseDamage: 48,
        stateDuration: at(69),
        lungeStart: at(4),
        lungeDuration: span(4, 28),
        lungeSpeed: 2.2, // the least he travels; lungeHome speeds him up for a far player
        lungeHome: { standoff: 3.0, max: 7.5 }, // ends with the player on the point, not past it
        activeStart: 0.967,
        activeEnd: at(33),
        hitboxDelay: 0,
        recovery: 1.2,
        aimOffset: 0,
        aimSkew: { distance: 3.9, slope: 0.18 },
        fadeIn: 0.14,
        severity: 1.4,
        knockdown: "thrust", // AIGEN
    },
    lowSweep: { // very wide low sweep, left to right
        clip: "GeronCombo3Seq1",
        minRange: 1.5,
        maxRange: 3.7,
        parryable: true,
        damage: 38,
        poiseDamage: 40,
        stateDuration: at(51),
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0, // both feet stay planted in the clip
        activeStart: at(20), // across his front at 0.77 s
        activeEnd: at(25),
        hitboxDelay: 0,
        comboWindowStart: at(26.5), // AIMOD: was 31, or 34 before a sweep
        recovery: 0.9,
        aimOffset: -0.25, // it lands to his right, the opposite of the other sweep
        fadeIn: 0.14,
        severity: 0.6,
    },
    jab: { // lunging jab with the butt end, for a player who stays glued to him
        clip: "GeronCombo4Seq1",
        minRange: 0,
        maxRange: 2.0,
        parryable: true,
        hitboxes: [HALBERD_BUTT],
        damage: 22,
        poiseDamage: 30,
        stateDuration: at(44),
        lungeStart: at(17),
        lungeDuration: span(17, 22),
        lungeSpeed: 3.0,
        activeStart: 0.7,
        activeEnd: at(25),
        hitboxDelay: 0,
        recovery: 0.7,
        aimOffset: 0.1,
        fadeIn: 0.12,
        severity: 1.2,
    },
    flurry: { // two quick thrusts 0.35 s apart, a long pull back, and a third
        clip: "GeronFlurry",
        minRange: 0,
        maxRange: 4.2,
        parryable: true,
        damage: 24, // per thrust
        poiseDamage: 24,
        stateDuration: at(74),
        lungeStart: at(39), // the first two are thrown from where he stands; he only steps into the third
        lungeDuration: span(39, 46),
        lungeSpeed: 4.0,
        lungeHome: { standoff: 3.0, max: 7 },
        hitWindows: [
            { start: 0.483, end: at(17) },
            { start: 0.817, end: at(27) },
            { start: at(47), end: at(50), damage: 1.3, knockdown: "thrust" }, // AIMOD: + knockdown, only for the third
        ],
        hitboxDelay: 0,
        recovery: 1.1,
        aimOffset: 0,
        aimSkew: { distance: 3.05, slope: 0.19 },
        fadeIn: 0.14,
        severity: 0.4,
    },
    spinSweep: { // out of the drill he turns his back on the player and lets the halberd come round
        clip: "GeronSpinSweep",
        minRange: 0,
        maxRange: 3.8,
        parryable: true,
        damage: 40,
        poiseDamage: 42,
        stateDuration: at(65),
        lungeStart: at(3),
        lungeDuration: span(3, 21),
        lungeSpeed: 1.0,
        lungeHome: { standoff: 2.8, max: 5 },
        activeStart: at(22), // across his front at 0.84 s
        activeEnd: at(27),
        hitboxDelay: 0,
        comboWindowStart: at(44), // the clip is frame 11 of the quick chop here
        recovery: 1.0,
        aimOffset: -0.25,
        fadeIn: 0.1,
        severity: 0.5,
    },
    quickChop: { // the same chop out of a low sweep, without moving his feet
        clip: "GeronQuickChop",
        minRange: 0,
        maxRange: 4.4,
        parryable: true,
        damage: 48,
        poiseDamage: 55,
        stateDuration: at(65),
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        freeTurn: true,
        activeStart: 0.833, // reaches the player's chest at 0.87 s
        activeEnd: at(28),
        hitboxDelay: 0,
        recovery: 1.3,
        ...CHOP_AIM,
        fadeIn: 0.1,
        severity: 1.5,
    },
    /** AIMOD
     * prompt 1: aim the twin cleave's second hit too, instead of once at the start
     * prompt 2: make it faster and re-aim accurately, so only an almost perfect roll dodges both and the second hit punishes a bad one
     * prompt 3: the timing is a little too narrow, make it more forgiving
     */
    twinCleave: { // a cleave there, then a low one back 0.35 s later; a roll protects for 0.43 s
        clip: "GeronTwinCleave",
        minRange: 0,
        maxRange: 3.8,
        parryable: true,
        damage: 23, // per cleave
        poiseDamage: 28,
        stateDuration: at(67),
        lungeStart: at(2), // both feet shuffle into the stance
        lungeDuration: span(2, 11),
        lungeSpeed: 0,
        lungeHome: { standoff: 2.6, max: 6 },
        hitWindows: [
            { start: at(17), end: at(21) },
            // between the cleaves he turns to the player again and lunges after a roll; this one is low, or it would go over a player who is still down
            // AIMOD: dodgeGrace makes one roll through both more forgiving; raise it for more
            { start: at(27.5), end: at(31), reAim: true, step: { standoff: 2.6, max: 7 }, dodgeGrace: 0.08 },
        ],
        hitboxDelay: 0,
        comboWindowStart: at(32.5), // AIMOD: was 45
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.14,
        severity: 0.15, // barely pushes, so the second cleave still reaches
    },
    tearThrust: { // rips the axe out of the floor into a thrust
        clip: "GeronTearThrust",
        minRange: 0,
        maxRange: 4.4,
        parryable: true,
        damage: 26,
        poiseDamage: 34,
        stateDuration: at(50),
        lungeStart: at(15),
        lungeDuration: span(15, 19),
        lungeSpeed: 3.0,
        lungeHome: { standoff: 3.0, max: 9 },
        activeStart: 0.683,
        activeEnd: at(24),
        hitboxDelay: 0,
        comboWindowStart: at(29),
        recovery: 1.0,
        ...THRUST_AIM,
        fadeIn: 0.1,
        severity: 0.5,
    },
    slam: { // axe chop into the floor, can't be parried; he holds it up for a second in the clip
        clip: "GeronSlam",
        minRange: 2,
        maxRange: 4.2,
        parryable: false,
        telegraph: true,
        freeTurn: true,
        damage: 52, // with his 10% more damage a combo that ends in the slam still leaves a level 7 player alive
        poiseDamage: 70,
        stateDuration: 3.6, // his left foot starts to step back here
        lungeStart: at(56),
        lungeDuration: span(56, 59),
        lungeSpeed: 2.0,
        lungeHome: { standoff: 2.6, max: 10 }, // steps further when the player backed off
        activeStart: 2.05,
        activeEnd: at(64),
        hitboxDelay: 0,
        recovery: 1.5,
        ...CHOP_AIM,
        fadeIn: 0.16,
        severity: 1.7,
        knockdown: "launch", // AIGEN: the floor bursts under the player
        shockwave: { time: at(63), shape: "line", radius: 16, width: 1.6, endWidth: 16, growFrom: 5, endSphere: 2.2, speed: 12, forward: 2.9, damage: 28, poiseDamage: 40, knockdown: "launch" }, // broken ground that runs straight ahead from where the axe lands and widens like a cone. AIMOD: from about 8 m in front of him the stones and their hitbox grow, up to three times as big; i-frames always work
    },
    spin: { // a sweep, a full turn and a second sweep, for a player beside or behind him
        clip: "GeronSpin",
        rearAngle: 60,
        rearChance: 0.6,
        minRange: 0,
        maxRange: 3.8,
        parryable: true,
        damage: 42,
        poiseDamage: 45,
        stateDuration: at(65),
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: at(24), // across his front at 0.89 and 1.24 s; it hits once
        activeEnd: at(39),
        hitboxDelay: 0,
        recovery: 1.2,
        fadeIn: 0.14,
        severity: 1.3,
    },
};
const move = (name, id, changes = {}) => ({ ...MOVES[name], id, ...changes });
const opener = (name, id, changes = {}) => move(name, id, { isOpener: true, nextMoves: [], comboChance: changes.nextMoves ? 1 : 0, ...changes });
const next = (name, id, changes = {}) => move(name, id, { ...FOLLOWUP, nextMoves: [], ...changes });

/** AIGEN
 * prompt: blend the King's and Geron's combos like the First Remnant's, but keep the timings the same as before, with delays
 * prompt 2: remove the blends from thrust to sweep and from sweep to chop
 * How each follow-up comes out of the move before it. That move hands over right after its hit, while the halberd still moves. The follow-up skips
 * the start of its clip (clipStart) and fades in slowly, so the fade carries the halberd around instead of stopping it.
 * windupSpeed slows the wind-up until swing.at to fill the time this saves, so every hit still lands when it used to. After a change to a hand-over,
 * clipStart or swing.at, work it out again: frames from clipStart to swing.at / (30 * real seconds they should take).
 */
const flow = (clipStart, swingAt, fadeIn, windupSpeed) => ({ clipStart: at(clipStart), fadeIn, windupSpeed, swing: { at: at(swingAt), speed: 1 } });
const FLOW = {
    // not for a thrust into a sweep or a sweep into a chop: the blend looked odd there, so those keep the clips' own hand-over
    // AIMOD: nor for the low sweep into the twin cleave (signature): the head is turned the opposite way in the two clips, so blending them spun it all the way around
    sweepToSlam: flow(3, 22, 0.65, 0.69), // the hold at the top is still the clip's own
    sweepToLow: flow(9, 18, 0.8, 0.41),
    lowToSweep: flow(12, 18, 0.45, 0.445),
    slamToTear: flow(3, 12, 0.55, 0.41),
    warningToCharge: flow(0, 22, 0.8, 0.68),
    cleaveToChop: flow(13, 22, 0.65, 0.4),
};

/** AIMOD
 * prompt 1: chance only picks how a combo starts; every variant has a fixed order, paid by its opener
 * prompt 2: two quick thrusts that one well-timed roll avoids, then the low sweep and the quick chop, which is easier to walk out of than the slow one
 * prompt 3: keep the old endings next to the new combos
 * prompt 4: add the drill that goes on into the spinning sweep, now that its clip exists
 */
export const GERON_PHASE1_ATTACKS = [
    // the drill: thrust, wide sweep, chop
    opener("drill", "combo1_seq1", { weight: 1.0, staminaCost: 72, nextMoves: ["combo1_seq2"] }), // 20 + 24 + 28
    next("sweep", "combo1_seq2", { nextMoves: ["combo1_seq3"] }),
    next("chop", "combo1_seq3"),

    // the drill again, but he spins into a sweep from the other side
    opener("drill", "spin_thrust", { weight: 0.8, staminaCost: 72, nextMoves: ["spin_sweep"] }),
    next("spinSweep", "spin_sweep", { nextMoves: ["spin_chop"] }),
    next("quickChop", "spin_chop", { clipStart: at(11) }),

    // his main answer to a far player: he is slow on foot
    opener("charge", "combo2_seq1", { weight: 3.0, staminaCost: 30 }),

    // two sweeps: left to right, then right to left. The second one starts where the halberd is already out to his right
    opener("lowSweep", "combo3_seq1", { weight: 0.7, staminaCost: 48, nextMoves: ["combo3_seq2"] }), // 24 + 24
    next("sweep", "combo3_seq2", { ...FLOW.lowToSweep, severity: 1.1 }),

    opener("jab", "combo4_seq1", { closeOnly: true, closeChance: 0.6, weight: 0.5, staminaCost: 16 }),

    // the first two thrusts of the flurry, the low sweep and the quick chop. It ends before the clip pulls back for the third
    opener("flurry", "twin_thrust", {
        weight: 1.0,
        staminaCost: 70, // 18 + 24 + 28
        nextMoves: ["twin_sweep"],
        damage: 18,
        stateDuration: 1.0,
        lungeStart: at(13),
        lungeDuration: span(13, 16),
        lungeSpeed: 2.0,
        lungeHome: { standoff: 2.8, max: 4 }, // only as much as a far player needs, or his feet slide
        hitWindows: MOVES.flurry.hitWindows.slice(0, 2),
        comboWindowStart: at(28),
        severity: 0.15, // barely pushes: he stands still for the sweep and the chop, so they have to stay in reach
    }),
    next("lowSweep", "twin_sweep", { minRange: 0, fadeIn: 0.2, comboWindowStart: at(31), nextMoves: ["twin_chop"], severity: 0.2 }),
    next("quickChop", "twin_chop", { freeTurn: false, trackUntil: 0.7, predict: 0.35 }), // commits early and barely leads a moving player

    // the two sweeps, then the chop
    opener("lowSweep", "lowchop_sweep", { weight: 0.5, staminaCost: 76, nextMoves: ["lowchop_return"], severity: 0.5 }), // 24 + 24 + 28
    next("sweep", "lowchop_return", { ...FLOW.lowToSweep, nextMoves: ["combo1_seq3"], severity: 0.4 }), // light pushes: he stands still for the chop, so it has to stay in reach
];

const COMBO_SLAM = { minRange: 0, shockwave: { ...MOVES.slam.shockwave, shape: "ring", radius: 7, endSphere: null } }; // a slam that ends a combo sends its broken ground outward in a circle. AIMOD: the ring doesn't grow

export const GERON_PHASE2_ATTACKS = [
    ...GERON_PHASE1_ATTACKS,

    /** AIMOD
     * prompt 1: a slam on its own sends its broken ground straight ahead, and he also uses it when the player is a little further away
     * prompt 2: slam, rip the axe out into a thrust, spinning sweep, chop
     * The axe can't reach the far player, so there he stands still and faces them squarely: the wave runs along his facing
     */
    opener("slam", "slam", { weight: 1.0, staminaCost: 34, cooldown: 6 }),
    opener("slam", "slam_far", {
        weight: 1.0,
        staminaCost: 34,
        cooldown: 6,
        minRange: 4.2,
        maxRange: 8.5,
        farChance: 0.3,
        lungeSpeed: 0,
        lungeHome: null,
        aimSkew: null,
        leadWave: true, // so the cone runs over a moving player instead of starting beside them
    }),
    opener("slam", "breaker_slam", { weight: 0.8, staminaCost: 100, cooldown: 6, damage: 38, comboWindowStart: at(66), nextMoves: ["tear_thrust"], severity: 0.6, knockdown: null, shockwave: { ...MOVES.slam.shockwave, knockdown: null } }), // 34 + 18 + 22 + 26. AIMOD: no knockdown, the combo goes on
    next("tearThrust", "tear_thrust", { ...FLOW.slamToTear, chainRange: 9, nextMoves: ["breaker_sweep"] }),
    next("spinSweep", "breaker_sweep", { damage: 26, nextMoves: ["breaker_chop"] }),
    next("quickChop", "breaker_chop", { clipStart: at(11), damage: 38 }),

    /** AIMOD
     * prompt 1: the first and second thrust of the flurry don't aim perfectly, but the third one does
     * prompt 2: the first two were too inaccurate and never came close
     * He aims before each thrust, but only leads a moving player with the third. So the first two hit someone who walks. They just miss someone who jogs to his right, or either way from about 4 m.
     * A smaller trackUntil makes the first one miss by more; a negative predict does that for the second.
     */
    opener("flurry", "flurry", { // three hard thrusts; it starts like the twin thrust
        weight: 0.8,
        staminaCost: 32,
        trackUntil: 0.4,
        predict: 0,
        hitWindows: MOVES.flurry.hitWindows.map((window, i) => (i === 0 ? window : { ...window, reAim: true, predict: i === 2 ? 1 : 0 })),
    }),
    opener("spin", "spin", { weight: 1.0, staminaCost: 28 }),

    // the drill and the two sweeps, ending in the slam
    opener("drill", "drillslam_thrust", { weight: 0.8, staminaCost: 78, nextMoves: ["drillslam_sweep"] }), // 20 + 24 + 34
    next("sweep", "drillslam_sweep", { comboWindowStart: at(27.5), nextMoves: ["combo_slam"] }),
    opener("lowSweep", "lowslam_sweep", { weight: 0.5, staminaCost: 82, nextMoves: ["lowslam_return"], severity: 0.5 }), // 24 + 24 + 34
    next("sweep", "lowslam_return", { ...FLOW.lowToSweep, comboWindowStart: at(27.5), nextMoves: ["combo_slam"], severity: 0.4 }),
    next("slam", "combo_slam", { ...COMBO_SLAM, ...FLOW.sweepToSlam }),

    /** AIGEN
     * prompt 1: Geron reaches for the throat with his free hand, lifts Orin and slams him into the floor; it can't be blocked or parried, only rolled
     * prompt 2: match the renewed reach: a longer pull back, and the hand arrives at frame 30 instead of 24
     * The same clip covers the miss. GeronGrabHit squeezes at frame 12 and slams at 60.
     */
    {
        id: "grab",
        clip: "GeronGrab",
        isOpener: true,
        minRange: 0,
        maxRange: 3.0,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        telegraph: true,
        cooldown: 12,
        staminaCost: 26,
        stateDuration: 2.2,
        lungeStart: at(23),
        lungeDuration: span(23, 29),
        lungeSpeed: 2.0,
        lungeHome: { standoff: 1.15, max: 10 }, // a short, fast step, so it has to close the whole gap at once
        activeStart: at(29),
        activeEnd: at(36),
        hitboxDelay: 0,
        recovery: 1.4, // a long opening after a miss
        aimOffset: 0,
        fadeIn: 0.16,
        hitbox: GRAB_HAND,
        grab: {
            hitClip: "GeronGrabHit",
            victimClip: "GeronGrabVictim",
            distance: 1.35, // the distance the two clips were animated at
            hits: [{ time: at(12), damage: 25 }, { time: at(60), damage: 45, slam: true }],
        },
    },

    /** AIGEN
     * prompt: his signature combo below half health: the butt of his halberd hits the floor as a warning, then charge, sweep, low sweep, twin cleave and slow chop. It can kill, but only if everything hits
     * The warning's own ring is only for show.
     */
    {
        id: "sig_warning",
        clip: "GeronWarning",
        isOpener: true,
        harmless: true,
        minRange: 3,
        maxRange: 10,
        weight: 3,
        cooldown: 45,
        startCooldown: 8,
        turnLimit: 400, // for the whole combo
        nextMoves: ["sig_thrust"],
        comboChance: 1,
        staminaCost: 130,
        stateDuration: at(56),
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: 0.5, // the butt is on its way down: only the whoosh, and the end of his turning
        activeEnd: at(18),
        hitboxDelay: 0,
        comboWindowStart: at(23.5), // AIMOD: was 38
        aimOffset: 0,
        fadeIn: 0.16,
        shockwave: { time: at(18), radius: 1.6, speed: 6, forward: 0.65, damage: 0, poiseDamage: 0 },
    },
    next("charge", "sig_thrust", { ...FLOW.warningToCharge, minRange: 0, chainRange: 12, lungeHome: { standoff: 3.0, max: 10 }, comboWindowStart: at(39), nextMoves: ["sig_sweep"], severity: 0.4, knockdown: null }), // AIMOD: no knockdown, the combo goes on
    next("sweep", "sig_sweep", { chainRange: 7, fadeIn: 0.2, lungeHome: { standoff: 2.8, max: 7 }, comboWindowStart: at(26), nextMoves: ["sig_low"], severity: 0.4 }),
    next("lowSweep", "sig_low", { ...FLOW.sweepToLow, minRange: 0, chainRange: 6, comboWindowStart: at(31), nextMoves: ["sig_cleave"], severity: 0.2 }), // AIMOD: hands over later than the other low sweeps, once his head is back
    next("twinCleave", "sig_cleave", { chainRange: 6, nextMoves: ["sig_slam"] }), // AIMOD: no blend, only the clip's short fade: from about 0.2 s on, his head spins. It hits at the same time as before
    next("quickChop", "sig_slam", { ...FLOW.cleaveToChop, chainRange: 6, damage: 45, poiseDamage: 70, parryable: false, telegraph: true, recovery: 2.5, knockdown: "launch", shockwave: { ...COMBO_SLAM.shockwave, time: at(27) } }), // AIMOD: + knockdown
];

export const GERON_MOVESET = {
    animations: {
        idle: "GeronIdle",
        walk: "GeronWalk",
        jog: "GeronWalk", // the shared Jog swings both arms, which would whip a 5 m halberd around
        stagger: "Stagger",
        stunned: "GuardBreak",
        death: "GeronDeath", // AIGEN: his own; he kneels on one leg, then falls forwards
        criticalVictim: "CriticalVictim",
    },
    weapon: { ...GERON_HALBERD },
    attacks: GERON_PHASE1_ATTACKS,
};

export default GERON_MOVESET;
