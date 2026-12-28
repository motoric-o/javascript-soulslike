/** AIGEN
 * prompt 1: wire the First Remnant's greatsword clips into the game from the timing sheet in ANIMATIONS_PLAN.md (its own clips, its sword, the four combos and the turning sweep)
 * prompt 2: speed up every swing; the rolling leap really leaves the ground, so the camera looks up, and hangs longer
 * prompt 3: play the near leap unless the player really is far away, and make the sweeps faster still
 * prompt 4: its special moves: dark burst, grab, roll slash, punch, backstep out of heavy attacks, plain rolls, and stronger combos when it is nearly beaten
 * prompt 5: space out the two rings so both can be rolled, and make it roll often: out of attacks and at any distance
 * prompt 6: he rolls too much now, so about half as often
 * prompt 7: the grab leaps higher than combo 1's rolling leap; the same moves and dodging at any health
 * prompt 8: two waves only below 40% health, longer pauses, a grab that aims down at the player and throws them, and a far slam that can open an attack
 * prompt 9: his effects are red instead of purple, like his sword
 * prompt 10: fixed combos of his own, one with two hits so close that one roll avoids both; the King keeps the old moves
 * prompt 11: match the grab's timings, leap and hold to its reworked clips: a 1.5 s stance in the air, then the lean and the thrust; a slower lift and dark blast before he throws the player
 * prompt 12: all of his clips are new: rewire and retime every move to its animation, without speeding up, slowing down or holding a clip in code. If a move is too fast or too slow, change the clip
 * prompt 13: add the leap slam without the hang, the charged pair, and his signature combo
 * prompt 14: mark which moves knock the player down: the rising slashes after the lunging thrust and after the roll throw them up. A hit that a combo goes on after never does, so not the thrust itself
 * - Clips come from Orin.glb (FirstRemnant<Name>). at(frame) turns a clip's frame into seconds
 * - It opens with the player's own greatsword swing, then follows it with something the player doesn't know
 * - The second hit of combo 1 leads to two slams; their ranges don't overlap, so the player's distance picks one
 * - Every follow-up starts on the frame its clip was animated from. Where two clips don't share a pose, fadeIn is 0.2 s
 * - Weapon numbers are in the hand bone's space, where Orin is 1.8 tall; the game scales him to 3 m, so 1 unit is 1.67 m
 */

import { at } from "./geron.js"; // AIGEN: a clip's frame in seconds

const span = (from, to) => (to - from) / 30; // AIGEN

/** AIGEN
 * prompt: hold the greatsword exactly as in FirstRemnant.blend: 3.5 m from the grip to the tip at his 3 m height
 */
const GRIP_Y = 0.167; // the middle of the palm
export const REMNANT_GREATSWORD = {
    bone: "RightHand",
    weight: 11, // AIGEN: pitch of the sound when it hits the ground
    modelUrl: "/models/Items/RemnantWeapon/RemnantGreatsword.glb",
    attachConfig: {
        bone: "RightHand",
        position: [0, GRIP_Y, 0.462],
        rotation: [-Math.PI / 2, -Math.PI / 2, 0],
        scale: 0.402,
    },
    bladeBase: [0, GRIP_Y, -0.25], // just past the fist
    bladeTip: [0, GRIP_Y, -2.11],
    radius: 0.2,
};

// the blade plus the hands, for a chop that comes down past a player who hugs it
const FROM_THE_HANDS = { bone: "RightHand", bladeBase: [0, GRIP_Y, 0.25], bladeTip: REMNANT_GREATSWORD.bladeTip, radius: 0.25 };

// the near part of the blade only: the clip needs the player 2.5 m away, so one caught at the tip would slide along it
const GRAB_BLADE = { bone: "RightHand", bladeBase: [0, GRIP_Y, 0], bladeTip: [0, GRIP_Y, -1.03], radius: 0.2 };

// his free hand, for the punch
const LEFT_FIST = { bone: "LeftHand", bladeBase: [0, 0, 0], bladeTip: [0, 0.2, 0], radius: 0.25 };

const ROLL_IFRAMES = { from: 0.03, to: 0.45 }; // like the player's roll

/** AIMOD
 * prompt: the King stays as he is while the First Remnant gets new combos, so this list only holds the moves they start from
 * The King copies his moves from here by id (king.js). What the First Remnant really uses is FIGHT_ATTACKS, further down
 */
export const FIRST_REMNANT_ATTACKS = [
    {
        id: "combo1_seq1", // the player's own first swing, with a longer wind-up
        clip: "GreatswordSeq1",
        isOpener: true,
        minRange: 0,
        maxRange: 3.6,
        weight: 1.0,
        nextMoves: ["combo1_seq2"],
        comboChance: 0.9,
        parryable: true,
        damage: 28,
        poiseDamage: 32,
        staminaCost: 20,
        stateDuration: 1.4,
        lungeStart: 0.2,
        lungeDuration: 0.2,
        lungeSpeed: 0,
        lungeHome: { standoff: 2.5, max: 6 }, // steps in only for a player further away, or the blade would pass over a close one
        activeStart: 0.36, // an overhead chop: with this long sword it only comes down in front from here
        activeEnd: 0.483,
        hitboxDelay: 0,
        comboWindowStart: 0.75,
        recovery: 0.9,
        aimOffset: 0,
        fadeIn: 0.16,
        hitbox: FROM_THE_HANDS,
        severity: 0.45, // a light push, so the next hit still reaches
    },
    {
        id: "combo1_seq2", // spins once to its left, the sword trailing late
        clip: "FirstRemnantCombo1Seq2",
        isOpener: false,
        minRange: 0,
        maxRange: 4.4,
        chainRange: 7, // a player who backs off still meets the far slam
        weight: 1.0,
        nextMoves: ["combo1_seq3", "combo1_seq3_far"],
        comboChance: 0.7,
        parryable: true,
        damage: 36,
        poiseDamage: 40,
        staminaCost: 24,
        stateDuration: at(44),
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: at(13), // across his front at 0.52 s
        activeEnd: at(17),
        comboWindowStart: at(22), // frame 0 of all three slams
        hitboxDelay: 0,
        recovery: 1.0,
        fadeIn: 0.12,
        severity: 0.4, // a light push: a player hit up close stays close enough for the rolling leap
    },
    {
        id: "combo1_seq3", // near: dragging spin into a leap slam: he hangs lying on the air, then flips over
        clip: "FirstRemnantCombo1Seq3",
        isOpener: false,
        minRange: 0,
        maxRange: 5.5,
        chainRange: 5.5, // after the second hit a player who stood still is about 4 m away, so only a real retreat gets the far slam
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: false,
        freeTurn: true,
        damage: 52,
        poiseDamage: 65,
        staminaCost: 32,
        stateDuration: 2.6, // his left foot steps back to the front here
        leap: { from: at(13), peak: at(25), fall: at(30), land: at(41), height: 2.2 }, // on top of the clip's own jump; he hangs from frame 25 to 30
        lungeStart: at(13),
        lungeDuration: span(13, 40),
        lungeSpeed: 0, // lungeHome does it all, so it never drifts over a close player while it hangs
        lungeHome: { standoff: 2.6, max: 6 },
        activeStart: 1.433, // reaches the player's chest at 1.46 s
        activeEnd: at(46),
        hitboxDelay: 0,
        recovery: 1.2,
        aimOffset: -0.14, // the blade lands 0.14 m to his left
        fadeIn: 0.12,
        severity: 1.6,
    },
    {
        id: "combo1_seq3_far", // far: a quick leaping slam that catches a retreat, or opens an attack on a player far away
        clip: "FirstRemnantCombo1Seq3Far",
        isOpener: true,
        minRange: 5.5,
        maxRange: 9,
        chainRange: 9,
        weight: 1.0,
        farChance: 0.35,
        cooldown: 6, // only for opening; a combo ignores it
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        freeTurn: true,
        damage: 44,
        poiseDamage: 55,
        staminaCost: 28,
        stateDuration: at(53),
        lungeStart: at(8),
        lungeDuration: span(8, 20),
        lungeSpeed: 3.0,
        lungeHome: { standoff: 2.8, max: 14 },
        activeStart: 0.683, // reaches the player's chest at 0.72 s
        activeEnd: at(23),
        hitboxDelay: 0,
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.1,
        severity: 1.4,
    },
    {
        id: "combo2_seq1", // lunging thrust that closes the gap
        clip: "FirstRemnantCombo2Seq1",
        isOpener: true,
        minRange: 5,
        maxRange: 8,
        weight: 2.0,
        nextMoves: ["combo2_seq2"],
        comboChance: 0.6,
        parryable: true,
        damage: 38,
        poiseDamage: 42,
        staminaCost: 26,
        stateDuration: at(56),
        lungeStart: at(6),
        lungeDuration: span(6, 25),
        lungeSpeed: 3.0,
        lungeHome: { standoff: 3.0, max: 9 },
        activeStart: 0.883, // the point arrives at 0.91 s
        activeEnd: at(31),
        comboWindowStart: at(37), // frame 0 of the rising slash
        hitboxDelay: 0,
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.14,
        severity: 0.35, // a light push, so the next hit still reaches
    },
    {
        id: "combo2_seq2", // wrenches the blade up into a rising slash
        clip: "FirstRemnantCombo2Seq2",
        isOpener: false,
        minRange: 0,
        maxRange: 4.2,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        damage: 34,
        poiseDamage: 40,
        staminaCost: 24,
        stateDuration: at(46),
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: 0.45,
        activeEnd: at(19),
        hitboxDelay: 0, // it only passes the player at the start of the rise
        recovery: 1.0,
        aimOffset: 0.5, // the blade rises half a metre to his right
        fadeIn: 0.12,
        severity: 1.2,
        knockdown: "launch", // AIGEN: the blade comes up from the floor
    },
    {
        id: "combo3_seq1", // wide sweep, right to left
        clip: "FirstRemnantCombo3Seq1",
        isOpener: true,
        minRange: 0,
        maxRange: 4.2,
        weight: 1.0,
        nextMoves: ["combo3_seq2"],
        comboChance: 0.75,
        parryable: true,
        damage: 36,
        poiseDamage: 40,
        staminaCost: 24,
        stateDuration: at(53),
        lungeStart: at(16),
        lungeDuration: span(16, 25),
        lungeSpeed: 2.5,
        activeStart: at(23), // across his front at 0.86 s
        activeEnd: at(28),
        comboWindowStart: at(34), // frame 0 of the return sweep
        hitboxDelay: 0,
        recovery: 1.0,
        fadeIn: 0.14,
        severity: 0.5, // a light push, so the next hit still reaches
    },
    {
        id: "combo3_seq2", // return sweep, left to right
        clip: "FirstRemnantCombo3Seq2",
        isOpener: false,
        minRange: 0,
        maxRange: 4.2,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        damage: 38,
        poiseDamage: 42,
        staminaCost: 24,
        stateDuration: at(46),
        lungeStart: at(13),
        lungeDuration: span(13, 19),
        lungeSpeed: 3.0,
        activeStart: 0.65, // across his front at 0.7 s
        activeEnd: at(24),
        hitboxDelay: 0,
        recovery: 1.0,
        aimOffset: -0.25, // it lands to its right, the opposite of the first sweep
        fadeIn: 0.12,
        severity: 1.2,
    },
    {
        id: "combo4_seq1", // two-handed overhead chop; the wait at the top is part of the clip
        clip: "FirstRemnantCombo4Seq1",
        isOpener: true,
        minRange: 0,
        maxRange: 4.0,
        weight: 0.7,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        freeTurn: true,
        damage: 48,
        poiseDamage: 60,
        staminaCost: 28,
        stateDuration: at(71),
        lungeStart: at(23),
        lungeDuration: span(23, 28),
        lungeSpeed: 3.0,
        activeStart: 0.95, // reaches the player's chest at 0.98 s
        activeEnd: at(32),
        hitboxDelay: 0,
        recovery: 1.2,
        aimOffset: 0,
        fadeIn: 0.16,
        severity: 1.5,
    },
    {
        id: "turn_sweep", // turns once to its left, for a player beside or behind it
        clip: "FirstRemnantTurnSweep",
        isOpener: true,
        rearAngle: 60,
        rearChance: 0.6,
        minRange: 0,
        maxRange: 4.2,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        damage: 38,
        poiseDamage: 42,
        staminaCost: 26,
        stateDuration: at(58),
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: 0.567, // passes his front at 0.62 and 1.06 s; it hits once
        activeEnd: at(33),
        hitboxDelay: 0,
        recovery: 1.0,
        fadeIn: 0.14,
        severity: 1.2,
    },
    {
        id: "burst", // drives the sword into the floor: a black ring to roll through
        clip: "FirstRemnantBurst",
        isOpener: true,
        minRange: 0,
        maxRange: 6,
        weight: 0.9,
        cooldown: 10,
        telegraph: true,
        parryable: false,
        freeTurn: true,
        damage: 40, // the blade itself, for a player who stands under it
        poiseDamage: 50,
        staminaCost: 30,
        stateDuration: at(81), // the clip is 3.7 s: cut before he steps back
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: at(34),
        activeEnd: at(38),
        hitboxDelay: 0,
        shockwave: { time: at(36), radius: 8, speed: 10, forward: 1, damage: 30, poiseDamage: 40, look: "cloud", color: 0x0a0405, glow: 0xff1f1a },
        recovery: 1.5,
        aimOffset: 0,
        fadeIn: 0.16,
        severity: 1.2,
    },
    {
        id: "grab", // leaps, hangs with the tip aimed at the player, then runs them through
        clip: "FirstRemnantGrab",
        isOpener: true,
        minRange: 2.5,
        maxRange: 6,
        weight: 0.9,
        cooldown: 14,
        telegraph: true,
        staminaCost: 30,
        stateDuration: 4.133, // the end of his last recovery step
        // no hold: the 1.5 s stance in the air is part of the clip (0.7 to 2.2)
        leap: { from: 0.35, peak: 0.77, fall: 2.5, land: 2.7, height: 3.4, aim: true, aimFrom: 2.2 }, // on top of the clip's own jump; upright in the stance, tilts down at the player as he leans; back down when the blade can catch
        turnLimit: 290, // he turns with the player for the whole hang, about twice as long as before
        lungeStart: 0.333,
        lungeDuration: 2.333, // glides in over the whole hang
        lungeSpeed: 0,
        lungeHome: { standoff: 2.5, max: 9 },
        activeStart: 2.733,
        activeEnd: 2.867,
        hitboxDelay: 0,
        recovery: 1.5,
        aimOffset: 0,
        fadeIn: 0.16,
        hitbox: GRAB_BLADE,
        grab: {
            hitClip: "FirstRemnantGrabHit",
            victimClip: "FirstRemnantGrabVictim",
            keepShield: true, // AIGEN: only Geron's grab needs both of the player's hands
            distance: 2.5, // the distance the two clips were animated at
            hits: [{ time: 0, damage: 17 }, { time: 2.2, damage: 17, fx: "darkBlast" }, { time: 3.533, damage: 31, throw: { distance: 7, time: 0.7, lift: 7 } }], // thrust, dark blast, and thrown off the blade as it swings down
        },
    },
    {
        id: "roll_in", // the player's own roll, always followed by a rising slash
        clip: "Roll",
        isOpener: true,
        minRange: 4,
        maxRange: 7,
        weight: 1.0,
        nextMoves: ["roll_slash"],
        comboChance: 1,
        cooldown: 6,
        harmless: true,
        iFrames: ROLL_IFRAMES,
        staminaCost: 14,
        stateDuration: 1.0,
        lungeStart: 0.05,
        lungeDuration: 0.5,
        lungeSpeed: 7.0,
        activeStart: 0.1, // stops steering here
        activeEnd: 1.0,
        comboWindowStart: 0.6,
        fadeIn: 0.08,
    },
    {
        id: "roll_slash",
        clip: "FirstRemnantRollSlash",
        isOpener: false,
        minRange: 0,
        maxRange: 5,
        chainRange: 9,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        damage: 36,
        poiseDamage: 42,
        staminaCost: 20,
        stateDuration: at(47),
        lungeStart: at(14), // he drags the tip along the floor first
        lungeDuration: span(14, 23),
        lungeSpeed: 2.0,
        lungeHome: { standoff: 2.6, max: 12 },
        activeStart: at(21),
        activeEnd: at(27), // it comes round to the front at 0.8
        hitboxDelay: 0,
        comboWindowStart: at(30), // frame 0 of the double spin
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.14,
        severity: 1.2,
        knockdown: "launch", // AIGEN: the blade comes up from the floor
    },
    {
        id: "punch", // the player's own punch, for a player who hugs it
        clip: "Punch_Left",
        isOpener: true,
        closeOnly: true,
        closeChance: 0.5,
        minRange: 0,
        maxRange: 1.5,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        cooldown: 3,
        parryable: true,
        damage: 14,
        poiseDamage: 60,
        staminaCost: 10,
        stateDuration: 0.45,
        lungeStart: 0.05,
        lungeDuration: 0.1,
        lungeSpeed: 3.0,
        activeStart: 0.07,
        activeEnd: 0.22,
        hitboxDelay: 0,
        recovery: 0.6,
        aimOffset: 0,
        fadeIn: 0.12,
        severity: 1.5, // pushes the player out
        hitbox: LEFT_FIST,
    },
    {
        id: "mirror_dodge", // the player's own backstep, out of a heavy attack
        clip: "Backstep",
        isOpener: false,
        reactsTo: "heavy",
        reactChance: 0.35, // with roll_dodge after it, about half of all heavy attacks
        minRange: 0,
        maxRange: 4,
        cooldown: 6,
        harmless: true,
        staminaCost: 12,
        stateDuration: 0.65,
        lungeStart: 0.03,
        lungeDuration: 0.35,
        lungeAngle: 180,
        lungeSpeed: 9.5,
        activeStart: 0.1,
        activeEnd: 0.65,
        nextDelay: 0.3, // it answers the whiff
        fadeIn: 0.06,
    },
    {
        id: "roll_dodge", // the player's own roll, away or to the side, out of any attack
        clip: "Roll",
        isOpener: false,
        reactsTo: "attack",
        reactChance: 0.3,
        reactsAfter: 0.7, // one quick hit after his attack is safe, a second one may be dodged
        minRange: 0,
        maxRange: 4,
        cooldown: 4,
        harmless: true,
        iFrames: ROLL_IFRAMES,
        faceAngle: [95, 145],
        staminaCost: 8,
        stateDuration: 0.95,
        lungeStart: 0.03,
        lungeDuration: 0.5,
        lungeSpeed: 9.0,
        activeStart: 0.1,
        activeEnd: 0.95,
        nextDelay: 0.4,
        fadeIn: 0.06,
    },
    {
        id: "roll_close", // the same roll, just to get closer: nothing follows it
        clip: "Roll",
        isOpener: true,
        minRange: 4.5,
        maxRange: 9,
        weight: 0.6,
        nextMoves: [],
        comboChance: 0,
        cooldown: 10,
        harmless: true,
        iFrames: ROLL_IFRAMES,
        staminaCost: 8,
        stateDuration: 0.95,
        lungeStart: 0.03,
        lungeDuration: 0.5,
        lungeSpeed: 9.0,
        activeStart: 0.1,
        activeEnd: 0.95,
        nextDelay: 0.4,
        fadeIn: 0.08,
    },
    {
        id: "roll_side", // the same roll past the player, from any distance, so he is hard to pin down
        clip: "Roll",
        isOpener: true,
        minRange: 0,
        maxRange: 9,
        weight: 0.6,
        nextMoves: [],
        comboChance: 0,
        cooldown: 10,
        harmless: true,
        iFrames: ROLL_IFRAMES,
        faceAngle: [55, 100],
        staminaCost: 8,
        stateDuration: 0.95,
        lungeStart: 0.03,
        lungeDuration: 0.5,
        lungeSpeed: 9.0,
        activeStart: 0.1,
        activeEnd: 0.95,
        nextDelay: 0.25,
        fadeIn: 0.08,
    },
];

/** AIGEN
 * prompt: the burst sends out two waves below 40% health; made from the single one so every number is written once
 */
const BURST = FIRST_REMNANT_ATTACKS.find((move) => move.id === "burst");
FIRST_REMNANT_ATTACKS.push({
    ...BURST,
    id: "burst_double",
    shockwave: { ...BURST.shockwave, count: 2, interval: 1.2 }, // the player's roll takes 0.64 s, so both waves can be rolled
    recovery: 2.2,
});

/** AIGEN
 * prompt 1: two fixed combos with a fast pair in each: chance only picks which one starts, the opener pays the stamina for the whole combo, and no regular combo can kill from full health
 * prompt 2: the overhead combo goes back to overhead, spin and leap slam. His left and right swing exist at their normal pace again, with variants: alone, into a leap slam, into a slightly delayed chop, or as the fast pair, so the fast one isn't always the one that comes
 * prompt 3: the charged pair has its own clip now, and the leap slam has a second version without the hang. Everything plays at its clip's speed
 * prompt 4: his signature combo: a leaping sweep out of a low stance, rising slash, double spin and leap slam. It can kill, but only if everything hits
 * - A: overhead, spin, leap slam, with or without the hang. More than 5.5 m away it is the far slam instead
 * - B: charged left and right swing 0.39 s apart, close enough for one well-timed roll, then the turning sweep
 * - C: left and right swing
 * - D: left and right swing, then the same slams as A
 * - E: left and right swing, then the chop
 * - C, D and E start with the same swing
 * - A fast pair costs the stamina of one swing
 * - The right swing and the slams or the chop don't share a pose, so those follow-ups fade in over 0.2 s
 */
const REPLACED = ["combo1_seq1", "combo1_seq2", "combo1_seq3", "combo3_seq1", "combo3_seq2"];
const PAID = { isOpener: false, comboChance: 1, staminaCost: 0 }; // a follow-up of a fixed combo
const FAR = { ...PAID, farChance: 0, cooldown: 0 }; // the far slam as a follow-up
const KEPT_CHANGES = {
    combo2_seq1: { comboChance: 1, staminaCost: 50 }, // thrust into rising slash: 26 + 24
    combo2_seq2: { staminaCost: 0 },
    roll_in: { staminaCost: 34 }, // roll into rising slash: 14 + 20
    roll_slash: { staminaCost: 0 },
    combo4_seq1: { weight: 0.4 }, // the chop alone is rarer now that it also ends a combo (was 0.7)
};
const copy = (id, changes) => ({ ...FIRST_REMNANT_ATTACKS.find((move) => move.id === id), ...changes });

// the leap slam without the hang: the same clip up to the jump, then straight into the flip
const QUICK_LEAP = {
    clip: "FirstRemnantCombo1Seq3Quick",
    weight: 0.6, // the one with the hang stays the more common one
    stateDuration: 2.3,
    leap: { from: at(13), peak: at(21), fall: at(22), land: at(32), height: 2.2 },
    lungeDuration: span(13, 31),
    activeStart: 1.133, // reaches the player's chest at 1.16 s
    activeEnd: at(37),
};
// out of the right swing he skips the dragging spin and jumps
const FROM_SWING = { clipStart: at(12), fadeIn: 0.2 };

const FIGHT_ATTACKS = [
    ...FIRST_REMNANT_ATTACKS.filter((move) => !REPLACED.includes(move.id)).map((move) => ({ ...move, ...KEPT_CHANGES[move.id] })),

    copy("combo1_seq1", { id: "a_overhead", nextMoves: ["a_spin"], comboChance: 1, staminaCost: 76, weight: 1.2 }), // 20 + 24 + 32
    copy("combo1_seq2", { ...PAID, id: "a_spin", nextMoves: ["a_leap", "a_leap_quick", "a_far"], fadeIn: 0.16 }),
    copy("combo1_seq3", { ...PAID, id: "a_leap" }),
    copy("combo1_seq3", { ...PAID, id: "a_leap_quick", ...QUICK_LEAP }),
    copy("combo1_seq3_far", { ...FAR, id: "a_far" }),

    {
        id: "b_pair", // winds up low, then cuts across and back up
        clip: "FirstRemnantChargedPair",
        isOpener: true,
        minRange: 0,
        maxRange: 4.2,
        weight: 0.8,
        nextMoves: ["b_turn"],
        comboChance: 1,
        parryable: true,
        damage: 18, // per swing
        poiseDamage: 40,
        staminaCost: 50, // 24 + 26
        stateDuration: at(73),
        lungeStart: at(24),
        lungeDuration: span(24, 28),
        lungeSpeed: 3.5,
        lungeHome: { standoff: 3.0, max: 7 },
        hitWindows: [
            { start: at(29), end: at(32) }, // across his front at 1.03 s
            { start: at(40), end: at(44) }, // and at 1.42 s
        ],
        hitboxDelay: 0,
        comboWindowStart: at(54), // frame 10 of the turning sweep
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.14,
        severity: 0.15, // barely pushes, so the second swing and the turning sweep still reach
    },
    copy("turn_sweep", { ...PAID, id: "b_turn", rearAngle: null, clipStart: at(10), fadeIn: 0.1 }), // a rear move doesn't aim

    copy("combo3_seq1", { id: "c_sweep", nextMoves: ["c_return"], comboChance: 1, staminaCost: 48, weight: 0.8 }), // 24 + 24
    copy("combo3_seq2", { ...PAID, id: "c_return" }),

    copy("combo3_seq1", { id: "d_sweep", nextMoves: ["d_return"], comboChance: 1, staminaCost: 80, damage: 32, weight: 0.8 }), // 24 + 24 + 32
    copy("combo3_seq2", { ...PAID, id: "d_return", nextMoves: ["d_leap", "d_leap_quick", "d_far"], damage: 34, comboWindowStart: at(33), severity: 0.4 }),
    copy("combo1_seq3", { ...PAID, id: "d_leap", ...FROM_SWING }),
    copy("combo1_seq3", { ...PAID, id: "d_leap_quick", ...QUICK_LEAP, ...FROM_SWING }),
    copy("combo1_seq3_far", { ...FAR, id: "d_far", clipStart: at(5), fadeIn: 0.2 }),

    copy("combo3_seq1", { id: "e_sweep", nextMoves: ["e_return"], comboChance: 1, staminaCost: 76, damage: 32, weight: 0.8 }), // 24 + 24 + 28
    copy("combo3_seq2", { ...PAID, id: "e_return", nextMoves: ["e_chop"], damage: 34, comboWindowStart: at(33), severity: 0.4 }),
    copy("combo4_seq1", { ...PAID, id: "e_chop", fadeIn: 0.2 }),

    {
        id: "sig_leap", // hides the sword at his left side in a low stance, then leaps into a sweep
        clip: "FirstRemnantStanceLeap",
        isOpener: true,
        minRange: 3,
        maxRange: 10,
        weight: 1.5,
        cooldown: 45,
        startCooldown: 12,
        turnLimit: 400, // for the whole combo
        nextMoves: ["sig_rise"],
        comboChance: 1,
        parryable: true,
        damage: 36,
        poiseDamage: 42,
        staminaCost: 100,
        stateDuration: at(62),
        lungeStart: at(16),
        lungeDuration: span(16, 27),
        lungeSpeed: 3.0,
        lungeHome: { standoff: 2.8, max: 16 },
        activeStart: at(28), // across his front at 1.02 s
        activeEnd: at(32),
        hitboxDelay: 0,
        comboWindowStart: at(40), // frame 8 of the rising slash
        recovery: 1.2,
        aimOffset: -0.25, // it lands to his right
        fadeIn: 0.16,
        severity: 0.4,
    },
    copy("roll_slash", { ...PAID, id: "sig_rise", clipStart: at(8), nextMoves: ["sig_spin"], damage: 34, severity: 0.4, knockdown: null }), // AIMOD: no knockdown, the combo goes on
    {
        id: "sig_spin", // starts like the single spin, but doesn't stop
        clip: "FirstRemnantDoubleSpin",
        ...PAID,
        minRange: 0,
        maxRange: 4.4,
        chainRange: 9,
        nextMoves: ["sig_leap_slam"],
        parryable: true,
        damage: 18, // per sweep
        poiseDamage: 40,
        stateDuration: at(57),
        lungeStart: at(4),
        lungeDuration: span(4, 12),
        lungeSpeed: 1.0,
        lungeHome: { standoff: 2.8, max: 9 },
        hitWindows: [
            { start: at(13), end: at(17) }, // across his front at 0.53 s
            { start: at(24), end: at(28) }, // and at 0.9 s
        ],
        hitboxDelay: 0,
        comboWindowStart: at(34), // frame 0 of the leap slam
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.1,
        severity: 0.4,
    },
    copy("combo1_seq3", { ...PAID, id: "sig_leap_slam", chainRange: 9, recovery: 1.75 }),
];

/** AIGEN
 * prompt 1: below 30% health it changes
 * prompt 2: every move and the same dodging at any health; below 30% it only gets more stamina and shorter pauses between attacks
 * prompt 3: from 40% health, and only there the burst sends out two waves; the pauses are just a little shorter than before it
 * prompt 4: he is the final boss but hit softer than Geron, so all his damage, waves and grab included, is 25% higher
 * prompt 5: still too soft: 50% higher, with a lower base for the grab, so it stays at about half of the player's health
 */
const allIds = FIGHT_ATTACKS.map((move) => move.id); // AIMOD: his own list, not the one shared with the King
export const FIRST_REMNANT_PHASES = [
    { at: 1, damage: 1.5, moves: allIds.filter((id) => id !== "burst_double") }, // AIGEN: damage, see prompt 4
    {
        at: 0.4,
        damage: 1.5, // AIGEN
        moves: allIds.filter((id) => id !== "burst"),
        stamina: 1.5,
        ai: { attackCooldown: 0.75, staminaRegen: 62, pressChance: 1.0 }, // pressChance cancels out the AI's own caution at low health
        transition: { clip: "FirstRemnantDesperate" },
    },
];

export const FIRST_REMNANT_MOVESET = {
    animations: {
        idle: "FirstRemnantIdle",
        walk: "FirstRemnantWalk",
        jog: "FirstRemnantWalk", // the shared Jog would swing the sword arm
        stagger: "Stagger",
        stunned: "GuardBreak",
        death: "FirstRemnantDeath", // AIMOD: his own clip: falls backwards and reaches up with a shaking arm that slowly sinks
        criticalVictim: "CriticalVictim",
    },
    weapon: { ...REMNANT_GREATSWORD },
    attacks: FIGHT_ATTACKS, // AIMOD
};

export default FIRST_REMNANT_MOVESET;
