/** AIGEN
 * prompt 1: all numbers of fighting on a ladder in one place: punch up, kick down, what a hit takes and how stamina comes back
 * prompt 2: enemies fall after 3 hits, whatever hits them, and strike more often
 * prompt 3: minor damage, 4 for a punch and 7 for a kick, because the danger is the fall
 * Only the player pays with stamina, for his attacks and for being hit.
 */

/**
 * clip: from LadderIdle_R to LadderIdle_R; "<clip>_L" is its mirror
 * bone: what hits in that clip, in the mirror the other one
 * way: 1 up, -1 down
 * from, to: clip time in seconds in which it hits
 * damage: the same for the player and the enemies, without bonuses from Strength
 * poiseDamage: only for somebody hit on the floor
 * cost: stamina of the player
 * takes: share of the player's maximum stamina when he is hit
 */
export const LADDER_ATTACKS = Object.freeze({
    punch: Object.freeze({ clip: "LadderPunchAbove", bone: "RightHand", way: 1, from: 0.333, to: 0.467, cost: 18, takes: 0.3, damage: 4, poiseDamage: 8 }),
    kick: Object.freeze({ clip: "LadderKickBelow", bone: "LeftFoot", way: -1, from: 0.367, to: 0.5, cost: 24, takes: 0.45, damage: 7, poiseDamage: 8 }),
});
export const LADDER_HITBOX = { radius: 0.22, length: 0.3 }; // AIMOD: metres, a capsule from the wrist or ankle outward; with 0.1 a punch missed whenever the two climbers rested on opposite feet
export const LADDER_END_REACH = 1.2; // metres from an end within which somebody on the floor can be hit

export const OTHER_HIT_TAKES = 0.25; // sword, bolt, shockwave: share of the player's maximum stamina
export const ENEMY_HITS_TO_FALL = 3; // of any kind, during one climb
export const ENEMY_WAIT = { first: 0.25, min: 0.3, max: 0.7 }; // seconds before the first strike in reach, and between strikes
export const HIT_GRACE = 0.35; // seconds after a hit in which another one takes no stamina and doesn't count
export const REGEN_ON_LADDER = 0.5; // of the normal rate, holding still or climbing, but not during an attack
