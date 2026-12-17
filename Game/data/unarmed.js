/** AIGEN
 * prompt: move the punch numbers into data and add a slower, stronger heavy punch
 */
const punch = (hand, overrides = {}) => Object.freeze({
    punch: hand,
    clip: hand === "left" ? "Punch_Left" : "Punch_Right",
    stateDuration: 0.44,
    lungeStart: 0.04,
    lungeDuration: 0.14,
    lungeSpeed: 4.2,
    activeStart: 0.09,
    activeEnd: 0.24,
    bufferWindowStart: 0.30,
    comboWindowStart: 0.38,
    moveCancelStart: 0.34,
    cancelWindowStart: 0.32,
    staminaCost: 10,
    baseDamage: 14,
    basePoiseDamage: 8,
    damageMultiplier: 1.0,
    poiseDamageMultiplier: 1.0,
    fadeIn: 0.08,
    hitbox: {
        bone: hand === "left" ? "LeftHand" : "RightHand",
        bladeBase: [0, 0, 0],
        bladeTip: [0, 0.04, -0.22],
        radius: 0.14,
    },
    ...overrides,
});

export const UNARMED_ATTACKS = Object.freeze({
    right: punch("right"),
    left: punch("left"),
    heavy: punch("right", {
        windup: { clipTime: 0.14, duration: 0.32 },
        stateDuration: 0.62,
        lungeStart: 0.22,
        activeStart: 0.27,
        activeEnd: 0.42,
        bufferWindowStart: 0.48,
        comboWindowStart: 0.56,
        moveCancelStart: 0.52,
        cancelWindowStart: 0.50,
        staminaCost: 18,
        damageMultiplier: 1.8,
        poiseDamageMultiplier: 1.8,
    }),
});
