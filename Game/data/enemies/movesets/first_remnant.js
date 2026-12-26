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
 * - Clips come from Orin.glb (FirstRemnant<Name>); times are the sheet's frames divided by 30
 * - It opens with the player's own greatsword swing, then follows it with something the player doesn't know
 * - The second hit of combo 1 leads to two slams; their ranges don't overlap, so the player's distance picks one
 * - Chops and thrusts play about 1.5x faster than their clip and sweeps about 2.4x (swing), after a wind-up close to the clip's own speed
 * - Weapon numbers are in the hand bone's space, where Orin is 1.8 tall; the game scales him to 3 m, so 1 unit is 1.67 m
 */

/** AIGEN
 * prompt: hold the greatsword exactly as in FirstRemnant.blend: 3.5 m from the grip to the tip at his 3 m height
 */
const GRIP_Y = 0.167; // the middle of the palm
export const REMNANT_GREATSWORD = {
    bone: "RightHand",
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
        stateDuration: 1.05,
        windupSpeed: 0.45, // still a longer wind-up than the player's
        swing: { at: 0.2, speed: 1.5 },
        lungeStart: 0.2,
        lungeDuration: 0.2,
        lungeSpeed: 0,
        lungeHome: { standoff: 2.5, max: 6 }, // steps in only for a player further away, or the blade would pass over a close one
        activeStart: 0.38, // an overhead chop: with this long sword it only comes down in front from here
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
        stateDuration: 1.8,
        windupSpeed: 1.15,
        swing: { at: 0.5, speed: 2.4 },
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: 0.7,
        activeEnd: 0.95,
        comboWindowStart: 1.067,
        recovery: 1.0,
        fadeIn: 0.12,
        severity: 0.4, // a light push: a player hit up close stays close enough for the rolling leap
    },
    {
        id: "combo1_seq3", // near: dragging spin into a rolling leap slam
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
        stateDuration: 2.1, // the clip is 2.833 s: cut once it has pulled the sword free
        windupSpeed: 1.15,
        swing: { at: 1.033, speed: 1.4 }, // the roll and the slam
        hold: { at: 0.867, lengths: [0.6] }, // hangs lying on the air, always for the same time
        leap: { from: 0.4, peak: 0.867, fall: 1.033, land: 1.367, height: 2.2 }, // on top of the clip's own jump
        lungeStart: 0.467,
        lungeDuration: 0.867,
        lungeSpeed: 0, // lungeHome does it all, so it never drifts over a close player while it hangs
        lungeHome: { standoff: 2.6, max: 6 },
        activeStart: 1.4,
        activeEnd: 1.533,
        hitboxDelay: 0,
        recovery: 1.2,
        aimOffset: 0,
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
        stateDuration: 1.5,
        windupSpeed: 1.0,
        swing: { at: 0.5, speed: 1.5 },
        lungeStart: 0.267,
        lungeDuration: 0.3,
        lungeSpeed: 3.0,
        lungeHome: { standoff: 2.8, max: 14 },
        activeStart: 0.633,
        activeEnd: 0.75,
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
        stateDuration: 1.9,
        windupSpeed: 1.1,
        swing: { at: 0.733, speed: 1.5 },
        lungeStart: 0.2,
        lungeDuration: 0.633,
        lungeSpeed: 3.0,
        lungeHome: { standoff: 3.0, max: 9 },
        activeStart: 0.9,
        activeEnd: 1.067,
        comboWindowStart: 1.233,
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
        stateDuration: 1.45,
        windupSpeed: 0.85,
        swing: { at: 0.38, speed: 1.5 },
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: 0.433,
        activeEnd: 0.633,
        hitboxDelay: 0, // it only passes the player at the start of the rise
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.12,
        severity: 1.2,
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
        stateDuration: 1.8,
        windupSpeed: 1.15,
        swing: { at: 0.567, speed: 2.4 },
        lungeStart: 0.567,
        lungeDuration: 0.233,
        lungeSpeed: 3.5,
        activeStart: 0.767,
        activeEnd: 1.05,
        comboWindowStart: 1.133,
        recovery: 1.0,
        fadeIn: 0.14,
        severity: 0.5, // a light push, so the next hit still reaches
    },
    {
        id: "combo3_seq2", // return sweep, left to right, after a short wait
        clip: "FirstRemnantCombo3Seq2",
        hold: { at: 0.233, lengths: [0.35] }, // always the same wait, so it can be learned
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
        stateDuration: 1.6,
        windupSpeed: 1.0,
        swing: { at: 0.4, speed: 2.4 },
        lungeStart: 0.433,
        lungeDuration: 0.2,
        lungeSpeed: 3.0,
        activeStart: 0.6,
        activeEnd: 0.883,
        hitboxDelay: 0.1, // it crosses a close player early in the swing
        recovery: 1.0,
        aimOffset: -0.25, // it lands to its right, the opposite of the first sweep
        fadeIn: 0.12,
        severity: 1.2,
    },
    {
        id: "combo4_seq1", // two-handed overhead chop
        clip: "FirstRemnantCombo4Seq1",
        hold: { at: 0.6, lengths: [0.5] }, // always the same wait at the top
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
        stateDuration: 2.0,
        windupSpeed: 1.1,
        swing: { at: 0.8, speed: 1.6 },
        lungeStart: 0.8,
        lungeDuration: 0.1,
        lungeSpeed: 3.0,
        activeStart: 0.933,
        activeEnd: 1.05,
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
        stateDuration: 1.85,
        windupSpeed: 1.1,
        swing: { at: 0.45, speed: 2.2 },
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: 0.6,
        activeEnd: 1.217,
        hitboxDelay: 0.05,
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
        stateDuration: 2.6, // the clip is 3.7 s: cut while it pulls the sword free
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: 1.133,
        activeEnd: 1.25,
        hitboxDelay: 0,
        shockwave: { time: 1.2, radius: 8, speed: 10, forward: 1, damage: 30, poiseDamage: 40, look: "cloud", color: 0x0a0405, glow: 0xff1f1a },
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
        stateDuration: 1.7,
        swing: { at: 0.5, speed: 1.6 },
        lungeStart: 0.2,
        lungeDuration: 0.5,
        lungeSpeed: 1.0,
        lungeHome: { standoff: 2.6, max: 9 },
        activeStart: 0.7,
        activeEnd: 0.95, // it comes round to the front at 0.84
        hitboxDelay: 0,
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.14,
        severity: 1.2,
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
        windupSpeed: 0.18, // about 0.45 s to see it coming; the player's own lands in 0.09 s
        swing: { at: 0.08, speed: 1.0 },
        lungeStart: 0.05,
        lungeDuration: 0.1,
        lungeSpeed: 3.0,
        activeStart: 0.09,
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
 * prompt 3: slow the fast pair down to just under the roll's i-frames (0.433 s), after a slower wind-up, as if he charges it. FirstRemnantChargedPair replaces its first two moves once that clip exists
 * - A: overhead, spin, rolling leap slam. More than 5.5 m away it is the far slam instead
 * - B: fast left and right swing, then the turning sweep
 * - C: left and right swing
 * - D: left and right swing, then the rolling leap slam or the far slam
 * - E: left and right swing, then the chop, held a little shorter than when it comes alone
 * - B to E start with the same swing. In B he winds up longer and the second one follows after 0.38 s, too close to roll both on their own: one well-timed roll avoids both. In the others it follows after 0.9 s
 * - A fast pair costs the stamina of one swing
 * - They are the old clips, entered partway (clipStart) where the last pose fits. The right swing ends turned to its right with the blade behind it, which is where frame 14 of the rolling leap is
 */
const REPLACED = ["combo1_seq1", "combo1_seq2", "combo1_seq3", "combo3_seq1", "combo3_seq2"];
const PAID = { comboChance: 1, staminaCost: 0 }; // a follow-up of a fixed combo
const FAR = { ...PAID, isOpener: false, farChance: 0, cooldown: 0 }; // the far slam as a follow-up
const KEPT_CHANGES = {
    combo2_seq1: { comboChance: 1, staminaCost: 50 }, // thrust into rising slash: 26 + 24
    combo2_seq2: { staminaCost: 0 },
    roll_in: { staminaCost: 34 }, // roll into rising slash: 14 + 20
    roll_slash: { staminaCost: 0 },
    combo4_seq1: { weight: 0.4 }, // the chop alone is rarer now that it also ends a combo (was 0.7)
};
const copy = (id, changes) => ({ ...FIRST_REMNANT_ATTACKS.find((move) => move.id === id), ...changes });

const FIGHT_ATTACKS = [
    ...FIRST_REMNANT_ATTACKS.filter((move) => !REPLACED.includes(move.id)).map((move) => ({ ...move, ...KEPT_CHANGES[move.id] })),

    copy("combo1_seq1", { id: "a_overhead", nextMoves: ["a_spin"], comboChance: 1, staminaCost: 76, weight: 1.2 }), // 20 + 24 + 32
    copy("combo1_seq2", { ...PAID, id: "a_spin", nextMoves: ["a_leap", "a_far"] }),
    copy("combo1_seq3", { ...PAID, id: "a_leap" }),
    copy("combo1_seq3_far", { ...FAR, id: "a_far" }),

    copy("combo3_seq1", { id: "b_sweep", nextMoves: ["b_return"], comboChance: 1, staminaCost: 50, damage: 18, weight: 0.8, windupSpeed: 0.65, comboWindowStart: 1.0, severity: 0.35 }), // 24 + 26
    copy("combo3_seq2", { ...PAID, id: "b_return", nextMoves: ["b_turn"], damage: 18, hold: null, clipStart: 0.3, windupSpeed: 0.45, comboWindowStart: 1.033, severity: 0.4 }),
    copy("turn_sweep", { ...PAID, id: "b_turn", isOpener: false, rearAngle: null, clipStart: 0.2, windupSpeed: 0.5 }), // a rear move doesn't aim

    copy("combo3_seq1", { id: "c_sweep", nextMoves: ["c_return"], comboChance: 1, staminaCost: 48, weight: 0.8 }), // 24 + 24
    copy("combo3_seq2", { ...PAID, id: "c_return" }),

    copy("combo3_seq1", { id: "d_sweep", nextMoves: ["d_return"], comboChance: 1, staminaCost: 80, damage: 32, weight: 0.8 }), // 24 + 24 + 32
    copy("combo3_seq2", { ...PAID, id: "d_return", nextMoves: ["d_leap", "d_far"], damage: 34, comboWindowStart: 1.1, severity: 0.4 }),
    copy("combo1_seq3", { ...PAID, id: "d_leap", clipStart: 0.433, windupSpeed: 1.0, fadeIn: 0.2, leap: { from: 0.467, peak: 0.867, fall: 1.033, land: 1.367, height: 2.2 } }),
    copy("combo1_seq3_far", { ...FAR, id: "d_far", clipStart: 0.2, windupSpeed: 0.8, fadeIn: 0.2 }),

    copy("combo3_seq1", { id: "e_sweep", nextMoves: ["e_return"], comboChance: 1, staminaCost: 76, damage: 32, weight: 0.8 }), // 24 + 24 + 28
    copy("combo3_seq2", { ...PAID, id: "e_return", nextMoves: ["e_chop"], damage: 34, comboWindowStart: 1.1, severity: 0.4 }),
    copy("combo4_seq1", { ...PAID, id: "e_chop", isOpener: false, hold: { at: 0.6, lengths: [0.3] }, fadeIn: 0.2 }),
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
        death: "Death", // BossDefeat, once that clip exists
        criticalVictim: "CriticalVictim",
    },
    weapon: { ...REMNANT_GREATSWORD },
    attacks: FIGHT_ATTACKS, // AIMOD
};

export default FIRST_REMNANT_MOVESET;
