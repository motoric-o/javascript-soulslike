/** AIGEN
 * prompt 1: bolts for the crossbow; a stack that can't be used or equipped by itself
 * prompt 2: bolts are limited: resting doesn't refill them, he has to find them on enemies and in the map
 */
import Item from "../../../items/Item.js";

export default () => new Item({
    id: "bolt",
    name: "Bolt",
    category: "consumable",
    shortLabel: "BLT",
    description: "A short bolt with a steel tip. Shot with a crossbow. Fallen soldiers often still carry a few.",
    stackable: true,
    maxStack: 30,
});
