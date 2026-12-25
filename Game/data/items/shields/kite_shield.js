/** AIMOD
 * prompt 1: split the kite shield in two, one that parries and one that bashes
 * prompt 2: give the bash i-frames during the thrust, and seat the shield's hand grip in the fist
 * Both share a model and guard stats. The C / LT ability is the only difference.
 */
import EquipableItem from "../../../items/EquipableItem.js";

const kiteShield = (ability) => new EquipableItem({
    category: "shield",
    weight: 4.5,
    slot: "leftHand",
    baseAttack: 12,
    baseDefense: 52,
    damageReduction: 0.8, // AIMOD: kite shields block 80% of damage, not all of it
    stability: 55,
    maxLevel: 5,
    upgradeStep: 0.12,
    modelUrl: "/models/Items/Shield/Kite Shield.glb",
    // In the hand bone's space the shield's top is -Z and its face is +X. The fist is centred at
    // about [0.01, 0.18, 0]; the position puts the model's hand grip there, with the planks clear of it.
    attachConfig: {
        bone: "LeftHand",
        position: [0.14, 0.084, 0.105],
        rotation: [-Math.PI / 2, Math.PI / 2, 0],
        scale: 0.3,
    },
    // AIGEN: flat on the back, face outward
    stowConfig: { bone: "UpperTorso", position: [0, 0.12, 0.43], rotation: [0, 0, 0] }, // AIMOD: over a stowed greatsword
    ...ability,
});

export const kite_shield_parry = () => kiteShield({
    id: "kite_shield_parry",
    name: "Kite Shield (Parry)",
    shortLabel: "KTP",
    description: "A sturdy kite shield that blocks most physical damage and can turn a blow aside with a well-timed parry.",
    parry: {
        activeStart: 0.133,
        activeEnd: 0.266, // AIMOD: 0.467, then 0.355, 0.3 and now 0.266, so the window lasts 0.13 s; it ends just as the shield starts to swing out
        bufferWindowStart: 0.55,
        moveCancelStart: 0.72,
        stateDuration: 1.15,
        staminaCost: 16,
    },
});

export const kite_shield_bash = () => kiteShield({
    id: "kite_shield_bash",
    name: "Kite Shield (Bash)",
    shortLabel: "KTB",
    description: "A sturdy kite shield carried to be driven into the enemy, breaking their footing and their posture.",
    // An attack step, run by PlayerCombat like a sword swing. Times are seconds.
    bash: {
        bash: true, // never continues a sword combo
        clip: "ShieldBash",
        stateDuration: 1.15,
        endsAtDuration: true, // the clip holds its last pose far longer than the move needs
        lungeStart: 0.28,
        lungeDuration: 0.2,
        lungeSpeed: 6.0,
        activeStart: 0.32, // the arm thrusts forward between 0.3 and 0.5 s
        activeEnd: 0.52,
        iFrameStart: 0.3, // invulnerable only while the shield is being driven forward
        iFrameEnd: 0.55,
        bufferWindowStart: 0.6,
        comboWindowStart: 0.85,
        moveCancelStart: 0.9,
        cancelWindowStart: 0.75,
        staminaCost: 28,
        baseDamage: 14,
        flatDamage: true, // Strength / Dexterity don't raise it
        basePoiseDamage: 40,
        damageMultiplier: 1.0,
        poiseDamageMultiplier: 1.0,
        fadeIn: 0.1,
        hitbox: {
            bone: "LeftHand",
            bladeBase: [0.15, 0.1, 0.42],
            bladeTip: [0.15, 0.1, -0.2],
            radius: 0.25,
        },
    },
});
