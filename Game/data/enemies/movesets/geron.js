/** AIGEN
 * prompt: wire Geron's halberd clips into the game from the timing sheet in ANIMATIONS_PLAN.md (his own clips, his halberd, phase 1 and phase 2 moves)
 * Geron moveset:
 * - Clips come from Geron.glb (Geron<Name>); times are the sheet's frames divided by 30
 * prompt 2: give phase 2 his throat grab, and let the slam send out a shockwave
 * prompt 3: raise his grip on the halberd to match the cutscene; the swings reach 0.61 m less, so their ranges and standoffs are 0.6 m shorter
 * - GERON_PHASE1_ATTACKS is the drill, GERON_PHASE2_ATTACKS adds the slam, flurry, spin and grab. data/bosses/geron.js switches between them by health
 * - The hit check sees the pose about 0.05 s after the sheet's frame (the bake starts one frame late, plus one tick), so a fast
 *   swing's activeEnd is a little later than the sheet's last hit frame
 * - Weapon numbers are metres at his 3 m height (his rig is 4.86 units tall, so 1 unit is 0.617 m)
 */

/** AIGEN
 * prompt 1: hold the halberd exactly as in Geron.blend: 5 m long, right hand 0.74 m from the butt, axe edge along the hand's +X
 * prompt 2: hold it higher, as in his intro cutscene (06_GeronIntro.blend): right hand 1.35 m from the butt
 * The model runs along its local Y in glTF space, from the butt at -0.76 to the spike at 1.96.
 */
const HALBERD_SCALE = 1.838; // 2.72 m as authored, 5 m in his hands
const GRIP_Y = 0.278; // the middle of the palm
const GRIP_RAISE = 0.609; // how far his hands sit above the grip the clips were animated with
const BUTT_Z = 0.741 + GRIP_RAISE; // from his hand to the butt end
export const GERON_HALBERD = {
    bone: "RightHand",
    modelUrl: "/models/Items/GeronWeapon/GeronHalberd.glb",
    attachConfig: {
        bone: "RightHand",
        position: [0, GRIP_Y, -0.357 * HALBERD_SCALE + GRIP_RAISE],
        rotation: [-Math.PI / 2, -Math.PI / 2, 0],
        scale: HALBERD_SCALE,
    },
    // from just past his front hand to the spike, so the shaft never passes through a player without hitting
    bladeBase: [0, GRIP_Y, -0.9],
    bladeTip: [0, GRIP_Y, -4.26 + GRIP_RAISE],
    radius: 0.24,
    floorEnd: [0, GRIP_Y, BUTT_Z], // slides up through his hand instead of sinking into the floor (Enemy.keepWeaponOffFloor)
};

// AIGEN: his free hand, for the grab: a loose volume around the open palm
const GRAB_HAND = { bone: "LeftHand", bladeBase: [0, 0.05, 0], bladeTip: [0, 0.45, 0], radius: 0.3 };

// the butt end, for the jab: from just behind his right hand to the spike
const HALBERD_BUTT = { bone: "RightHand", bladeBase: [0, GRIP_Y, 0.1], bladeTip: [0, GRIP_Y, 0.78 + GRIP_RAISE], radius: 0.2 };

export const GERON_PHASE1_ATTACKS = [
    {
        id: "combo1_seq1", // the drill: straight thrust
        clip: "GeronCombo1Seq1",
        isOpener: true,
        minRange: 0,
        maxRange: 4.0,
        weight: 1.0,
        nextMoves: ["combo1_seq2"],
        comboChance: 0.85,
        parryable: true,
        damage: 34,
        poiseDamage: 34,
        staminaCost: 20,
        stateDuration: 1.8,
        lungeStart: 0.5,
        lungeDuration: 0.133,
        lungeSpeed: 5.0,
        activeStart: 0.667,
        activeEnd: 0.8,
        comboWindowStart: 0.967,
        recovery: 1.0,
        aimOffset: 0,
        fadeIn: 0.14,
        severity: 0.9,
    },
    {
        id: "combo1_seq2", // very wide sweep, right to left
        clip: "GeronCombo1Seq2",
        isOpener: false,
        minRange: 0,
        maxRange: 4.0,
        weight: 1.0,
        nextMoves: ["combo1_seq3"],
        comboChance: 0.7,
        parryable: true,
        damage: 40,
        poiseDamage: 42,
        staminaCost: 24,
        stateDuration: 1.9,
        lungeStart: 0.5,
        lungeDuration: 0.233,
        lungeSpeed: 4.5,
        activeStart: 0.667,
        activeEnd: 0.867,
        comboWindowStart: 1.067,
        recovery: 1.0,
        fadeIn: 0.1,
        severity: 1.1,
    },
    {
        id: "combo1_seq3", // overhead chop
        clip: "GeronCombo1Seq3",
        hold: { at: 0.533, lengths: [0.7] }, // always waits at the top for the same time, to catch an early roll
        isOpener: false,
        minRange: 0,
        maxRange: 4.4,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        damage: 48,
        poiseDamage: 55,
        staminaCost: 28,
        stateDuration: 2.2, // clip is 2.667 s: cut once he has pulled the axe free
        lungeStart: 0.7,
        lungeDuration: 0.133,
        lungeSpeed: 3.0,
        activeStart: 0.833,
        activeEnd: 0.95,
        recovery: 1.3,
        aimOffset: 0,
        fadeIn: 0.1,
        severity: 1.5,
    },
    {
        id: "combo2_seq1", // two strides and a lunging thrust that closes the gap
        clip: "GeronCombo2Seq1",
        isOpener: true,
        minRange: 4.4,
        maxRange: 9,
        weight: 3.0, // his main answer to a far player: he is slow on foot
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        damage: 44,
        poiseDamage: 48,
        staminaCost: 30,
        stateDuration: 2.3,
        lungeStart: 0.133,
        lungeDuration: 0.8,
        lungeSpeed: 2.2, // the least he travels; lungeHome speeds him up for a far player
        lungeHome: { standoff: 3.0, max: 7.5 }, // ends with the player on the point, not past it
        activeStart: 0.967,
        activeEnd: 1.1,
        recovery: 1.2,
        aimOffset: 0,
        fadeIn: 0.14,
        severity: 1.4,
    },
    {
        id: "combo3_seq1", // very wide low sweep, left to right
        clip: "GeronCombo3Seq1",
        isOpener: true,
        minRange: 1.5,
        maxRange: 3.7,
        weight: 0.7,
        nextMoves: ["combo3_seq2"], // left to right, then right to left
        comboChance: 0.7,
        parryable: true,
        damage: 38,
        poiseDamage: 40,
        staminaCost: 24,
        stateDuration: 1.7,
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0, // both feet stay planted in the clip
        activeStart: 0.667,
        activeEnd: 0.9,
        comboWindowStart: 1.15,
        recovery: 0.9,
        aimOffset: -0.25, // it lands to his right, the opposite of the other sweep
        fadeIn: 0.14,
        severity: 1.1,
    },
    {
        id: "combo4_seq1", // lunging jab with the butt end, for a player who stays glued to him
        clip: "GeronCombo4Seq1",
        isOpener: true,
        minRange: 0,
        maxRange: 2.0,
        closeOnly: true,
        closeChance: 0.6,
        weight: 0.5,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        hitboxes: [HALBERD_BUTT],
        damage: 22,
        poiseDamage: 30,
        staminaCost: 16,
        stateDuration: 1.45,
        lungeStart: 0.567,
        lungeDuration: 0.167,
        lungeSpeed: 3.0,
        activeStart: 0.7,
        activeEnd: 0.833,
        recovery: 0.7,
        aimOffset: 0,
        fadeIn: 0.12,
        severity: 1.2,
    },
];

/** AIGEN
 * prompt: chain combo 3 into combo 1's second hit, because they are a left and a right swing
 * The same sweep, started where the axe is already out to his right, which is where the low sweep ends. It goes on like combo 1.
 */
const drillSweep = GERON_PHASE1_ATTACKS.find((move) => move.id === "combo1_seq2");
GERON_PHASE1_ATTACKS.push({ ...drillSweep, id: "combo3_seq2", clipStart: 0.233, fadeIn: 0.2 });

export const GERON_PHASE2_ATTACKS = [
    // both sweeps now end in the slam about half the time
    ...GERON_PHASE1_ATTACKS.map((move) => (move.clip === drillSweep.clip ? { ...move, nextMoves: ["combo1_seq3", "slam"] } : move)),
    {
        id: "slam", // axe chop into the floor, can't be parried
        clip: "GeronSlam",
        hold: { at: 0.733, lengths: [0.7] },
        isOpener: true,
        minRange: 2,
        maxRange: 4.2,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: false,
        telegraph: true,
        freeTurn: true,
        damage: 58,
        poiseDamage: 70,
        staminaCost: 34,
        stateDuration: 2.5, // clip is 3.333 s: cut so the opening is about 1.5 s
        swing: { at: 0.9, speed: 1.5 }, // from the step on, the chop comes down faster, so there is less time to leave the line
        lungeStart: 0.9,
        lungeDuration: 0.067,
        lungeSpeed: 2.0,
        lungeHome: { standoff: 2.6, max: 10 }, // steps further when the player backed off
        activeStart: 1.033,
        activeEnd: 1.167,
        recovery: 1.5,
        aimOffset: 0,
        aimSkew: { distance: 3.5, slope: 0.18 }, // the chop cuts across his body, about 13 degrees off his facing
        fadeIn: 0.16,
        severity: 1.7,
        cooldown: 6, // AIGEN: as an opener; combos can still end in it
        shockwave: { time: 1.167, radius: 7, speed: 12, forward: 2.9, damage: 28, poiseDamage: 40 }, // AIGEN: from where the axe lands
    },
    {
        id: "flurry", // three hard thrusts in one clip
        clip: "GeronFlurry",
        isOpener: true,
        minRange: 0,
        maxRange: 4.2,
        weight: 0.8,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        damage: 24,
        poiseDamage: 24,
        staminaCost: 32,
        stateDuration: 2.0,
        windupSpeed: 0.5, // twice as long to coil: the first thrust lands about 0.95 s in
        swing: { at: 0.433, speed: 1.0 }, // the thrusts keep their own speed
        lungeStart: 0.433,
        lungeDuration: 0.8, // one slow advance through all three stamps
        lungeSpeed: 2.2,
        hitWindows: [
            { start: 0.467, end: 0.567 },
            { start: 0.8, end: 0.9 },
            { start: 1.133, end: 1.267, damage: 1.3 },
        ],
        recovery: 1.1,
        aimOffset: 0,
        fadeIn: 0.14,
        severity: 0.6,
    },
    {
        id: "spin", // full turn with the halberd out, for a player beside or behind him
        clip: "GeronSpin",
        isOpener: true,
        rearAngle: 60,
        rearChance: 0.6,
        minRange: 0,
        maxRange: 3.8,
        weight: 1.0,
        nextMoves: [],
        comboChance: 0,
        parryable: true,
        damage: 42,
        poiseDamage: 45,
        staminaCost: 28,
        stateDuration: 2.1,
        lungeStart: 0,
        lungeDuration: 0,
        lungeSpeed: 0,
        activeStart: 0.8,
        activeEnd: 1.5, // the axe passes his front at about 1.45
        hitboxDelay: 0.05,
        recovery: 1.2,
        fadeIn: 0.14,
        severity: 1.3,
    },
    /** AIGEN
     * prompt: Geron reaches for the throat with his free hand, lifts Orin and slams him into the floor; it can't be blocked or parried, only rolled
     * The reach is GeronGrab (hand out from frame 24 to 30), and the same clip covers the miss. GeronGrabHit squeezes at frame 12 and slams at 60.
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
        stateDuration: 2.0,
        lungeStart: 0.533,
        lungeDuration: 0.2,
        lungeSpeed: 2.0,
        lungeHome: { standoff: 1.35, max: 7 },
        activeStart: 0.8,
        activeEnd: 1.0,
        hitboxDelay: 0,
        recovery: 1.4, // a long opening after a miss
        aimOffset: 0,
        fadeIn: 0.16,
        hitbox: GRAB_HAND,
        grab: {
            hitClip: "GeronGrabHit",
            victimClip: "GeronGrabVictim",
            distance: 1.35, // the distance the two clips were animated at
            hits: [{ time: 0.433, damage: 25 }, { time: 2.033, damage: 45 }],
        },
    },
];

export const GERON_MOVESET = {
    animations: {
        idle: "GeronIdle",
        walk: "GeronWalk",
        jog: "GeronWalk", // the shared Jog swings both arms, which would whip a 5 m halberd around
        stagger: "Stagger",
        stunned: "GuardBreak",
        death: "Death",
        criticalVictim: "CriticalVictim",
    },
    weapon: { ...GERON_HALBERD },
    attacks: GERON_PHASE1_ATTACKS,
};

export default GERON_MOVESET;
