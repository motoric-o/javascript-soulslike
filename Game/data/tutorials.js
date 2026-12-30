/** AIGEN
 * prompt: short tutorial messages along the forest, shown like the ground messages of a souls-like
 * - position is [x, y, z] in the world (the floor height comes from the map below it)
 * - {action} in the text becomes that action's key or button, such as {lightAttack} -> [Left Click] or [RB]
 * - {move} becomes W A S D on the keyboard, or Left Stick on a controller
 */
export const TUTORIAL_MESSAGES = [
    { id: "move", position: [1.5, 0, 3.5], text: "Use {move} to move.\nHold {sprint} to run. Tap it to roll." },
    { id: "rest", position: [2.6, 0, -5.6], text: "A Memory Echo.\nPress {interact} to rest. Resting restores your health and flasks, but the fallen rise again." },
    { id: "spirit", position: [9.5, 0, -11], text: "Spend Memories with the Spirit to grow stronger,\nand reinforce your weapon at the booth." },
    { id: "attack", position: [24, -2.4, -2.5], text: "{lightAttack} Light attack   {heavyAttack} Heavy attack\nHold {block} to guard. {parry} to parry." },
    { id: "lockon", position: [30.5, -3.4, -3], text: "Press {lockOn} to lock on to a foe.\nRoll with {roll} to slip through its attacks." },
    { id: "heal", position: [55, -6.2, -11], text: "Press {heal} to drink from your flask.\nIt refills when you rest at a Memory Echo." },
    { id: "elite", position: [86, -10.6, -6.5], text: "A stronger foe lies ahead.\nWatch its attacks, roll, and strike while it recovers." },
    // AIGEN: prompt: by the crossbow in Castle Town: switching hands, aiming, and that bolts are limited
    { id: "crossbow", position: [147.7, -13.6, 21.6], text: "{cycleRightHand} and {cycleLeftHand} switch what each hand holds.\nHold {parry} to aim a crossbow, {lightAttack} to shoot. Bolts are found on fallen foes. Resting doesn't refill them." },
];
