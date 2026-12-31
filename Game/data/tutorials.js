/** AIGEN
 * prompt 1: short tutorial messages along the forest, shown like the ground messages of a souls-like
 * prompt 2: less clutter in the camp: only movement is there, the rest is on the dirt path of the forest
 * - Enemies notice the player from 13 m away, so a message stands farther than that from the next group and its patrol
 * - The Spirit and the blacksmith explain themselves, so they have no message
 * - position is [x, y, z] in the world (the floor height comes from the map below it)
 * - {action} in the text becomes that action's key or button, such as {lightAttack} -> [Left Click] or [RB]
 * - {move} becomes W A S D on the keyboard, or Left Stick on a controller
 * prompt 3: the new map shows the same texts at its own places (tutorials in Game/maps/v2Placements.js)
 */
export const TUTORIAL_MESSAGES = [
    { id: "move", position: [1.5, 0, 3.5], text: "Use {move} to move.\nHold {sprint} to run. Tap it to roll." },
    { id: "attack", position: [15, 0, -10], text: "{lightAttack} Light attack   {heavyAttack} Heavy attack\nHold {block} to guard. {parry} to parry." },
    { id: "lockon", position: [22, -0.9, -9.8], text: "Press {lockOn} to lock on to a foe.\nRoll with {roll} to slip through its attacks." },
    { id: "heal", position: [55, -6.2, -5], text: "Press {heal} to drink from your flask.\nResting at a Memory Echo refills it, but the fallen rise again." },
    { id: "elite", position: [80, -9.6, -16.2], text: "A stronger foe lies ahead.\nWatch its attacks, roll, and strike while it recovers." },
    // AIGEN: prompt: by the crossbow in Castle Town: switching hands, aiming, and that bolts are limited
    { id: "crossbow", position: [147.7, -13.6, 21.6], text: "{cycleRightHand} and {cycleLeftHand} switch what each hand holds.\nHold {parry} to aim a crossbow, {lightAttack} to shoot. Bolts are found on fallen foes. Resting doesn't refill them." },
];

/** AIGEN
 * prompt: reuse the text of a message on another map
 */
export function tutorialText(id) {
    return TUTORIAL_MESSAGES.find((msg) => msg.id === id).text;
}
