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
 * prompt 15: remove the far leap slam; the other two cover its distance
 * prompt 16: in every leap he first rises and hangs on the spot, and only flies at the player as he comes down to slam or thrust
 * prompt 17: every spin faster, only for the spinning attacks: they play clips of their own (FirstRemnant<Name>Fast) with the same poses in less time
 * prompt 18: faster lunges out of the air in every leap, and a lot faster in the grab
 * prompt 19: the charged pair goes back to normal, with the turning sweep after it
 * prompt 20: a longer wind-up for the stance, and a dash instead of the leap
 * prompt 21: the return sweep turns the sword over first and cuts with the palm down
 * prompt 22: the signature combo gets the right swing after the rising slash, then a slow wind-up before a faster double spin that comes at the player
 * prompt 23: just before the grab strikes he moves forward slowly, then faster, and then goes full speed
 * prompt 24: the first two hits of the signature combo flow into each other as one movement, with fades and clip speeds only
 * prompt 25: his sword makes a sound when it slams the ground at the end of the grab
 * prompt 26: the second swing of the signature comes sooner, and every other combo blends its hits into each other the same way
 * prompt 27: a slight delay before the third hit of the signature, still blended
 * prompt 28: remove the charged pair; in its place a stepping thrust, a leap slam, a delay and a second leap slam
 * prompt 29: one leap slam only, the quick one without the hang, never picked at random; its "Swing" version when the sword is on his right
 * prompt 30: the thrust and the rising slash become one flow; the overhead combo is replaced by left swing, right swing, spin and leap slam; delay the slash after the roll, and the signature's third hit a little more
 * prompt 31: combo A spins with the turning sweep, goes into the leap slam halfway through, and creeps before it strikes (creep: starts at a crawl and gets faster until the hit); a delay between the two swings of C and D
 * prompt 32: no delay any more on the slash after the roll; the thrust stands alone and knocks the player down backwards
 * prompt 33: combo A creeps in the air instead of before the jump, and gets the same delay between its two swings as combo C
 * prompt 34: combo E gets that delay too
 * prompt 35: combo A spins once instead of the turning sweep, which turns twice; combo D is the one-handed overhead chop again, slower than before, into the same spin
 * prompt 36: combo A's spin flows into the leap as one movement, with a delay before the spin; combo D is two separate moves, a delayed chop and then a full spin; every leap slam is 10% slower
 * prompt 37: combo D's chop comes sooner, with only a slight delay; combo A spins on to three quarters before the leap; more blending between combo B's two leap slams
 * prompt 38: a slower turn in combo A; a small part of the same turn joins combo B's two slams; combo D ends in the double spin, after a small delay
 * prompt 39: combo A's leap starts to blend in at half the spin, which plays on to three quarters inside the blend; the grab's strike shakes the camera, as if it were so fast that it makes a huge wind; the signature starts from 0 to 10 m away and in any direction
 * prompt 40: the far leap slam is back as a single move that punishes a player who circles far away or heals
 * - Clips come from Orin.glb (FirstRemnant<Name>). at(frame) turns a clip's frame into seconds
 * - It opens with the player's own greatsword swing, then follows it with something the player doesn't know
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
    trail: { color: 0x6e0f0c, alpha: 0.42 }, // AIGEN: prompt: a dark red trail for the First Remnant
};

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
        id: "combo1_seq2", // spins once to its left, the sword trailing late
        clip: "FirstRemnantCombo1Seq2Fast",
        isOpener: false,
        minRange: 0,
        maxRange: 4.4,
        chainRange: 7, // a player who backs off still meets the slam
        weight: 1.0,
        nextMoves: ["combo1_seq3"],
        comboChance: 0.7,
        parryable: true,
        damage: 36,
        poiseDamage: 40,
        staminaCost: 24,
        stateDuration: at(38),
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: at(9), // across his front at 0.38 s
        activeEnd: at(12.5),
        comboWindowStart: at(16), // frame 0 of both slams
        hitboxDelay: 0,
        recovery: 1.0,
        fadeIn: 0.12,
        severity: 0.4, // a light push: a player hit up close stays close enough for the rolling leap
    },
    {
        id: "combo1_seq3", // AIMOD: dragging spin and jump straight into a flip that slams the sword down; no hang in the air any more
        clip: "FirstRemnantCombo1Seq3QuickFast",
        isOpener: false,
        minRange: 0,
        maxRange: 5.5,
        chainRange: 9, // AIMOD: was 5.5, with the far slam beyond it
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: false,
        freeTurn: true,
        damage: 52,
        poiseDamage: 65,
        staminaCost: 32,
        stateDuration: 2.033,
        leap: { from: at(10), peak: at(17), fall: at(18), land: at(25), height: 2.2 }, // on top of the clip's own jump
        lungeStart: at(18), // he rises on the spot and only flies at the player on the way down
        lungeDuration: span(18, 25),
        lungeSpeed: 0, // lungeHome does it all, so it never flies over a close player
        lungeHome: { standoff: 2.6, max: 28 },
        activeStart: 0.87, // the blade is just above the player's head. AIMOD: was 0.917, when it was already on the floor for a player 2.7 m away, between their legs, and hit nothing
        activeEnd: at(29),
        hitboxDelay: 0,
        recovery: 1.2,
        aimOffset: -0.14, // the blade lands 0.14 m to his left
        fadeIn: 0.12,
        severity: 1.6,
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
        id: "combo3_seq2", // return sweep, left to right: he turns the sword over at his left first, then cuts with the palm down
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
        clip: "FirstRemnantTurnSweep", // the King's; the First Remnant plays TURN_FAST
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
        clip: "FirstRemnantGrabFast",
        isOpener: true,
        minRange: 2.5,
        maxRange: 6,
        weight: 0.9,
        cooldown: 14,
        telegraph: true,
        staminaCost: 30,
        stateDuration: 3.9, // the end of his last recovery step
        // no hold: the 1.5 s stance in the air is part of the clip (0.7 to 2.2)
        leap: { from: 0.35, peak: 0.77, fall: 2.367, land: 2.5, height: 3.4, aim: true, aimUntil: 0.9 }, // on top of the clip's own jump; AIMOD: he tilts at the player as he rises and keeps facing them, up and down too, for the whole hold (was upright until 2.2); back down when the blade can catch
        turnLimit: 290, // he turns with the player for the whole hang, about twice as long as before
        lungeStart: 2.367, // AIMOD: he stays in place for the stance, creeps forward at its end and shoots in with the thrust
        lungeDuration: 0.15,
        lungeSpeed: 0,
        lungeCreep: { from: at(59), speed: 5 }, // AIGEN: prompt: a slow forward move that gets faster shows that the strike is coming
        lungeHome: { standoff: 2.5, max: 40 },
        activeStart: 2.517,
        activeEnd: 2.633,
        hitboxDelay: 0,
        recovery: 1.5,
        aimOffset: 0,
        fadeIn: 0.16,
        hitbox: GRAB_BLADE,
        strikeShake: { time: 2.4, strength: 0.9, duration: 0.7 }, // AIGEN: prompt: the strike is so fast that its wind shakes the camera, hit or miss; it starts as he shoots in
        grab: {
            hitClip: "FirstRemnantGrabHit",
            victimClip: "FirstRemnantGrabVictim",
            keepShield: true, // AIGEN: only Geron's grab needs both of the player's hands
            distance: 2.5, // the distance the two clips were animated at
            hits: [{ time: 0, damage: 17 }, { time: 2.2, damage: 17, fx: "darkBlast" }, { time: 3.533, damage: 31, throw: { distance: 7, time: 0.7, lift: 7 } }], // thrust, dark blast, and thrown off the blade as it swings down
            bladeDown: { from: 3.4, until: 3.6, force: 4 }, // AIGEN: prompt: the sword is heard as it slams the ground (at 3.5), over the player's hurt and throw sounds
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
 * prompt 4: his signature combo: a dashing sweep out of a low stance, rising slash, right swing, a delayed double spin and leap slam. It can kill, but only if everything hits
 * - A: left swing, delay, right swing, three quarters of a spin, and out of it a leap slam with a long creep in the air
 * - B: stepping thrust, leap slam, a slow part of a turn, and a second leap slam (it replaced the charged pair and its turning sweep)
 * - C: left swing, delay, right swing
 * - D: one-handed overhead chop with a delay, a small delay, then the double spin of the signature
 * - E: left swing, delay, right swing, then the chop
 * - A, C and E start with the same swing
 * - A fast pair costs the stamina of one swing
 * - The right swing and the slams or the chop don't share a pose, so those follow-ups fade in over 0.2 s
 */
const REPLACED = ["combo2_seq2", "combo1_seq2", "combo1_seq3", "combo3_seq1", "combo3_seq2"];
const PAID = { isOpener: false, comboChance: 1, staminaCost: 0 }; // a follow-up of a fixed combo
/** AIGEN
 * prompt: every spin faster, only for the spinning attacks: his own turning sweep; the King keeps the slower clip
 */
const TURN_FAST = {
    clip: "FirstRemnantTurnSweepFast",
    stateDuration: at(51),
    activeStart: at(14.5), // passes his front at 0.55 and 0.87 s; it hits once
    activeEnd: at(26.5),
};

/** AIGEN
 * prompt: blend the hits of all his combos into each other like the first two of the signature, so the sword never stops in between
 * The move before ends right after its hit (comboWindowStart), while the sword still moves. The next one skips the start of its wind-up (clipStart)
 * and fades in slowly, so the fade itself carries the sword around. windupSpeed slows what is left of the wind-up until the swing starts.
 * The leaps only take a short fade: with a longer one the sword goes through the ground or snaps around.
 * Only for the First Remnant; the King keeps the moves above.
 */
const AFTER_SWEEP = at(30); // the left swing hands over here
const FLOW_RETURN = { clipStart: at(9), fadeIn: 0.45, windupSpeed: 0.8, swing: { at: at(16), speed: 1 } }; // left swing -> right swing, 0.55 s apart (was 0.97)
const SLOW_RETURN = { ...FLOW_RETURN, fadeIn: 0.65, windupSpeed: 0.4 }; // AIGEN: prompt: a delay between the left and the right swing, 0.85 s apart
const FLOW_CHOP = { clipStart: at(6), fadeIn: 0.4 }; // right swing -> chop, 0.9 s apart (was 1.42)
/** AIGEN
 * prompt 1: a delay between the right swing and the spin (A), 0.83 s apart
 * prompt 2: spin on until three quarters of the turn, because at half it looks like he stops there and then jumps
 * The single spin's clip brakes right after the half (frame 12), so playing more of it only makes the stop longer. The turning sweep is the same cut
 * and passes that pose at full speed. It is left long before its second turn.
 * prompt 4: the leap starts to blend in at the half (frame 17.5). The spin plays on while it fades out, so its next quarter is the blend.
 */
const DELAYED_SPIN = {
    clip: TURN_FAST.clip,
    stateDuration: TURN_FAST.stateDuration,
    activeStart: TURN_FAST.activeStart,
    activeEnd: at(17.5),
    clipStart: at(4),
    fadeIn: 0.5,
    windupSpeed: 0.4,
    swing: { at: at(10), speed: 0.7 }, // prompt 3: a slower turn (was 1)
    comboWindowStart: at(17.5),
};
const LEAP_SPEED = 0.9; // AIGEN: prompt: every leap slam 10% slower; the creep in the air keeps its own seconds
const AFTER_RETURN = at(24.5); // the right swing hands over here

const KEPT_CHANGES = {
    combo2_seq1: { nextMoves: [], comboChance: 0, staminaCost: 30, knockdown: "thrust" }, // AIMOD: alone now, without the rising slash; throws the player onto their back
    roll_in: { staminaCost: 34 }, // roll into rising slash: 14 + 20
    roll_slash: { staminaCost: 0, clipStart: at(11), fadeIn: 0.3, swing: { at: at(21), speed: 1 } }, // AIMOD: + the blend; swing only keeps the floor silent until the hit
    turn_sweep: TURN_FAST, // AIGEN
    combo4_seq1: { weight: 0.4 }, // the chop alone is rarer now that it also ends a combo (was 0.7)
};
const slowLeap = (windup = 1) => ({ windupSpeed: windup * LEAP_SPEED, swing: { at: at(9), speed: LEAP_SPEED } }); // AIGEN: windup is the speed before the 10%
const copy = (id, changes) => ({ ...FIRST_REMNANT_ATTACKS.find((move) => move.id === id), ...changes });

/** AIGEN
 * prompt 1: out of the right swing he skips the dragging spin and jumps
 * prompt 2: the right swing now ends with the palm down, and blending into the leap pulled the sword through his body, so the leap got its own first 9 frames
 * prompt 3: this version also follows the thrust
 * From frame 9 on it is the normal leap, so the times stay the same.
 */
const FROM_RIGHT = { clip: "FirstRemnantCombo1Seq3QuickSwing" };

/** AIGEN
 * prompt 1: delay the double spin with a slowed wind-up, then make the spins faster and move toward the player while he spins
 * prompt 2: combo D ends in it too
 */
const DOUBLE_SPIN = {
    clip: "FirstRemnantDoubleSpinLate",
    ...PAID,
    minRange: 0,
    maxRange: 4.4,
    chainRange: 9,
    parryable: true,
    damage: 18, // per sweep
    poiseDamage: 40,
    stateDuration: at(65),
    lungeStart: at(21), // his right foot drives off after the coil
    lungeDuration: span(21, 37), // and he lands after both spins
    lungeSpeed: 3.5, // comes closer even when he is near
    lungeHome: { standoff: 2.4, max: 12 },
    trackUntil: at(33), // keeps turning toward the player between the spins
    hitWindows: [
        { start: at(28.8), end: at(31.8) }, // across his front at 1.05 s
        { start: at(34.8), end: at(37.8) }, // and at 1.24 s
    ],
    hitboxDelay: 0,
    comboWindowStart: at(39), // AIMOD: was 42
    recovery: 1.0,
    aimOffset: 0,
    clipStart: at(1), // AIGEN: + the blend out of the right swing
    fadeIn: 0.12, // AIMOD: was 0.06
    severity: 0.4,
};

export const FIGHT_ATTACKS = [ // AIMOD: exported, because the King uses some of these combos too
    ...FIRST_REMNANT_ATTACKS.filter((move) => !REPLACED.includes(move.id)).map((move) => ({ ...move, ...KEPT_CHANGES[move.id] })),

    /** AIGEN
     * prompt: replace overhead, spin and leap slam with combo C into (spin -> quick swing leap); the two in brackets blend into one move
     * prompt 2: spin with the turning sweep instead, and halfway through it go straight into the leap slam, which creeps for a long time before he strikes
     * prompt 3: spin once, not twice, and leave the spin right after the cut
     * prompt 4: spin on to three quarters (see DELAYED_SPIN)
     * Four hits, so each is a little weaker: together they still don't kill from full health.
     * The spin ends with the sword on his left, where the normal leap starts, so that one is used here and not the "Swing" version.
     */
    copy("combo3_seq1", { id: "a_sweep", nextMoves: ["a_return"], comboChance: 1, staminaCost: 104, damage: 24, weight: 1.0, comboWindowStart: AFTER_SWEEP, turnLimit: 270 }), // 24 + 24 + 24 + 32. AIGEN: turnLimit: with two delays the usual 150° ran out before the spin, which then missed a circling player
    copy("combo3_seq2", { ...PAID, id: "a_return", nextMoves: ["a_spin"], damage: 26, ...SLOW_RETURN, comboWindowStart: AFTER_RETURN, severity: 0.4 }),
    copy("combo1_seq2", { ...PAID, ...DELAYED_SPIN, id: "a_spin", nextMoves: ["a_leap"], damage: 28 }),
    /** AIGEN
     * prompt 1: the creep happens while he is airborne instead of before he jumps
     * prompt 2: blend the spin and the leap into one smooth movement: the clip starts at frame 7, where he is turned a little further than the spin has brought him and is about to push off
     * He shoots up, keeps drifting higher while the clip crawls, tips over faster and faster, and dives. A longer fade drags the sword through the floor.
     */
    copy("combo1_seq3", {
        ...PAID,
        id: "a_leap",
        damage: 44,
        clipStart: at(7),
        fadeIn: 0.25,
        ...slowLeap(0.85),
        creep: { from: at(14), to: at(24), seconds: 1.2, ease: 0.15 },
        leap: { from: at(9), peak: at(20), fall: at(21), land: at(25), height: 2.6 },
        lungeStart: at(20), // early enough to reach a player who walks away during the creep
        lungeDuration: span(20, 25),
        lungeCreep: { from: at(14), speed: 4 }, // comes closer faster and faster, like the grab
    }),

    /** AIGEN
     * prompt 1: remove the charged pair and add a new combo: stepping thrust, leap slam, delay, leap slam
     * It starts like the thrust into the rising slash, so the player can't tell which one comes.
     * After the first slam he kneels with the sword in the ground, then pulls it out and jumps again.
     * prompt 2: more blending between the two slams
     * prompt 3: a very small part of combo A's turn joins them (b_turn, frames 15 to 19 of the turning sweep). It can't hit: it is only the way
     * from the kneel to the pose the leap starts from, and slow, so it is the delay too.
     */
    copy("combo2_seq1", { id: "b_thrust", nextMoves: ["b_slam"], comboChance: 1, staminaCost: 90, damage: 26, minRange: 2.5, weight: 1.0, comboWindowStart: at(31.5) }), // 26 + 32 + 32
    copy("combo1_seq3", { ...PAID, id: "b_slam", ...FROM_RIGHT, ...slowLeap(), clipStart: at(4), fadeIn: 0.3, nextMoves: ["b_turn"], damage: 38, severity: 0.4, comboWindowStart: at(34) }), // a light push, so the second slam still reaches
    copy("combo1_seq2", {
        ...PAID,
        ...DELAYED_SPIN,
        id: "b_turn",
        chainRange: 9,
        nextMoves: ["b_slam_late"],
        activeStart: DELAYED_SPIN.stateDuration, // never hits
        activeEnd: DELAYED_SPIN.stateDuration,
        comboWindowStart: at(19),
        trackUntil: at(18),
        clipStart: at(15.5),
        fadeIn: 0.45,
        windupSpeed: 0.25,
        swing: { at: at(17), speed: 0.4 },
    }),
    copy("combo1_seq3", { ...PAID, id: "b_slam_late", ...slowLeap(), windupSpeed: 0.6, clipStart: at(7), fadeIn: 0.3 }), // like a_leap, without the creep

    copy("combo3_seq1", { id: "c_sweep", nextMoves: ["c_return"], comboChance: 1, staminaCost: 48, weight: 0.8, comboWindowStart: AFTER_SWEEP }), // 24 + 24
    copy("combo3_seq2", { ...PAID, id: "c_return", ...SLOW_RETURN }), // AIMOD: + the blend and the delay

    /** AIGEN
     * prompt 1: remove the old combo D and bring back the one-handed overhead chop into one spin, the same spin as in combo A; the chop gets a slight delay, because it was too fast
     * prompt 2: not one blended movement: the chop ends first, then the spin starts
     * windupSpeed is the delay: the chop lands 0.52 s after he starts (0.42 without it; 0.67 was too long).
     */
    {
        id: "d_chop", // the player's own first swing
        clip: "GreatswordSeq1",
        isOpener: true,
        minRange: 0,
        maxRange: 3.6,
        weight: 0.8,
        nextMoves: ["d_spin"],
        comboChance: 1,
        parryable: true,
        damage: 36,
        poiseDamage: 40,
        staminaCost: 56, // 24 + 32
        stateDuration: 1.4,
        lungeStart: 0.2,
        lungeDuration: 0.2,
        lungeSpeed: 0,
        lungeHome: { standoff: 2.5, max: 6 }, // steps in only for a player further away, or the blade would pass over a close one
        activeStart: 0.36, // with this long sword it only comes down in front from here
        activeEnd: 0.483,
        hitboxDelay: 0,
        comboWindowStart: 0.6, // he has just come to rest
        recovery: 0.9,
        aimOffset: 0,
        fadeIn: 0.16,
        windupSpeed: 0.75,
        swing: { at: 0.3, speed: 1 },
        hitbox: { bone: "RightHand", bladeBase: [0, GRIP_Y, 0.25], bladeTip: REMNANT_GREATSWORD.bladeTip, radius: 0.25 }, // the blade plus the hand, so a close player isn't missed
        severity: 0.45, // a light push, so the spin still reaches
    },
    /** AIGEN
     * prompt: after the chop a small delay, then the double spin
     * It starts at frame 14 of the clip's wind-up. The long fade winds him back slowly, which is the delay: the first spin comes 0.85 s after the chop.
     */
    { ...DOUBLE_SPIN, id: "d_spin", nextMoves: [], damage: 24, clipStart: at(14), fadeIn: 0.5, windupSpeed: 0.6, swing: { at: at(20), speed: 1 }, recovery: 1.2, severity: 0.8 },

    copy("combo3_seq1", { id: "e_sweep", nextMoves: ["e_return"], comboChance: 1, staminaCost: 76, damage: 32, weight: 0.8, comboWindowStart: AFTER_SWEEP }), // 24 + 24 + 28
    copy("combo3_seq2", { ...PAID, id: "e_return", nextMoves: ["e_chop"], damage: 34, ...SLOW_RETURN, comboWindowStart: AFTER_RETURN, severity: 0.4 }), // AIMOD: + the delay
    copy("combo4_seq1", { ...PAID, id: "e_chop", ...FLOW_CHOP }), // AIMOD: + the blend

    /** AIGEN
     * prompt: the far leap slam as a move of its own, to punish players who strafe too far away or heal
     * prompt 2: smooth its start: the clip begins far from how he stands, so it gets a longer blend and a slightly slower wind-up
     * prompt 3: only this leap doesn't rise on the spot before he strikes: he moves forward through the whole jump
     * It is quick on purpose, so it isn't slowed down like the leap slams in the combos.
     */
    {
        id: "far_leap",
        clip: "FirstRemnantCombo1Seq3Far",
        isOpener: true,
        minRange: 5.5,
        maxRange: 9,
        weight: 1.0,
        farChance: 0.35, // per second while the player is that far away
        healChance: 0.8, // per drink
        healRange: [3, 9],
        cooldown: 8,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        freeTurn: true,
        damage: 44,
        poiseDamage: 55,
        staminaCost: 28,
        stateDuration: at(53),
        lungeStart: at(8), // prompt 3: he flies at the player from the moment he takes off
        lungeDuration: span(8, 20),
        lungeSpeed: 0,
        lungeHome: { standoff: 2.8, max: 20 },
        activeStart: 0.683, // reaches the player 0.78 s after he starts
        activeEnd: at(23),
        hitboxDelay: 0,
        recovery: 1.0,
        aimOffset: -0.1, // hits a player who circles either way from 5.5 m on
        fadeIn: 0.4, // prompt 2: was 0.16
        windupSpeed: 0.85,
        swing: { at: at(8), speed: 1 },
        severity: 1.4,
    },

    {
        id: "sig_leap", // a long low stance with the sword drawn back behind him, then a dash into a cut to his right
        clip: "FirstRemnantStanceLeap",
        isOpener: true,
        minRange: 0, // AIMOD: was 3
        maxRange: 10,
        anyDirection: true, // AIGEN: he turns to the player during the long stance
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
        stateDuration: at(70),
        lungeStart: at(28), // AIMOD: off the right leg
        lungeDuration: span(28, 35), // his left foot lands
        lungeSpeed: 3.0,
        lungeHome: { standoff: 2.8, max: 24 },
        activeStart: at(36), // across his front at 1.31 s
        activeEnd: at(41),
        hitboxDelay: 0,
        comboWindowStart: at(41), // AIMOD: right after the cut, while the sword still moves (was 48, where it had stopped)
        recovery: 1.2,
        aimOffset: -0.25, // it lands to his right
        fadeIn: 0.16,
        severity: 0.4,
    },
    /** AIGEN
     * prompt 1: make the first and the second hit of the signature blend smoothly, like one flow of movement
 * prompt 2: he swings sooner there
     * The long fade carries the sword from the end of the first cut around behind him. The clip starts late, where he already drives forward,
     * and runs slowly until the fade is nearly over, so the blade never stops: it slows down in one line and speeds up into the second cut.
     * The hits are 0.45 s apart (was 0.68).
     */
    copy("roll_slash", {
        ...PAID,
        id: "sig_rise",
        clipStart: at(16),
        fadeIn: 0.5,
        windupSpeed: 0.35,
        swing: { at: at(18), speed: 1 },
        nextMoves: ["sig_return"],
        comboWindowStart: at(28),
        damage: 34,
        severity: 0.4,
        knockdown: null, // the combo goes on
    }),
    /** AIGEN
     * prompt 1: add the right swing after the second swing of the signature move
     * prompt 2: blend it like the other swings: it takes over while the rising slash still moves
     * prompt 3: slower at the beginning, for a slight delay (about 0.75 s between the hits, was 0.55)
     * prompt 4: slightly more delay (about 0.87 s)
     */
    copy("combo3_seq2", {
        ...PAID,
        id: "sig_return",
        clipStart: at(9), // AIMOD: was 8
        windupSpeed: 0.4, // AIGEN
        swing: { at: at(16), speed: 1 }, // AIGEN
        chainRange: 9,
        nextMoves: ["sig_spin"],
        damage: 28,
        lungeHome: { standoff: 2.8, max: 9 },
        comboWindowStart: AFTER_RETURN, // AIMOD: was 27
        fadeIn: 0.6, // AIMOD: was 0.15, then 0.35 and 0.5; as long as the slow part, so the sword never stops
        severity: 0.4,
    }),
    { ...DOUBLE_SPIN, id: "sig_spin", nextMoves: ["sig_leap_slam"] },
    copy("combo1_seq3", { ...PAID, id: "sig_leap_slam", chainRange: 9, recovery: 1.75, ...slowLeap(), clipStart: at(0), fadeIn: 0.15 }),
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
