/** AIGEN
 * prompt: a crossbow for either hand or both, that shoots bolts, is charged after every shot and is reinforced like the swords
 */
import EquipableItem from "../../../items/EquipableItem.js";

export default () => new EquipableItem({
    id: "crossbow",
    name: "Crossbow",
    category: "weapon",
    shortLabel: "XBW",
    weight: 2.0,
    description: "A guard's crossbow of steel and oak. It needs a moment to charge after every shot, and its bolts have to be found.",
    slot: "rightHand",
    slots: ["rightHand", "leftHand"],
    baseAttack: 40,
    basePoiseDamage: 12,
    maxLevel: 5,
    upgradeStep: 0.15,
    scaling: { strength: 0, dexterity: 1 },
    modelUrl: "/models/Items/Crossbow/Crossbow.glb",
    // the rotation takes out the tilt the model comes with; the muzzle then points along the fingers
    attachConfig: { position: [-0.01, 0.313, -0.115], rotation: [-1.735, 0.147, -0.267], scale: 0.5 },
    leftAttachConfig: { position: [0.01, 0.313, -0.115], rotation: [-1.735, 0.147, -0.267], scale: 0.5 },
    // flat on the back, muzzle up
    stowConfig: { bone: "UpperTorso", position: [0, 0.2, 0.3], rotation: [-1.4066, -0.147, 2.8746] },
    idleClip: "CrossbowIdle",
    twoHandIdleClip: "CrossbowIdle_2H",
    leftIdleClip: "CrossbowIdle_L",
    carry: { walk: "rightArm", jog: "rightArm", sprint: "rightArm", block: "rightArm", heal: "rightArm" },
    twoHandCarry: { walk: "bothArms", jog: "bothArms", sprint: "bothArms", heal: "rightArm" },
    leftCarry: { idle: "leftArm", walk: "leftArm", jog: "leftArm", sprint: "leftArm" }, // the left hand holds the flask while drinking
    ranged: {
        ammoId: "bolt",
        speed: 34, // m/s
        range: 20, // m
        radius: 0.08,
        reloadTime: 1.8,
        twoHandReloadTime: 1.35,
        headshotMultiplier: 1.75,
        bossHeadshotMultiplier: 1.3,
        // where the bolt leaves, in the hand bone's space
        muzzle: [-0.01, 0.58, -0.13],
        leftMuzzle: [0.01, 0.58, -0.13],
        clips: { rightHand: "CrossbowShoot", leftHand: "CrossbowShoot_L", bothHands: "CrossbowShoot_2H" },
        // light and heavy attack are the same shot. From moveCancelStart on he only lowers the crossbow, so anything may cut it short
        shot: {
            staminaCost: 10,
            activeStart: 0.30, // the string lets go on frame 9
            stateDuration: 1.30,
            moveCancelStart: 0.60,
            cancelWindowStart: 0.60,
            fadeIn: 0.1,
            aimedStart: 0.27, // a shot while aiming skips the raise, because the arms are already up
        },
    },
});
