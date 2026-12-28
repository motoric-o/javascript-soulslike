/** AIGEN
 * prompt: rename the Memory Shard to Smith Shard
 * Only the name players see; the id stays memory_shard, because drops and the map markers use it
 */
import Item from "../../../items/Item.js";

export default () => new Item({
    id: "memory_shard",
    name: "Smith Shard",
    category: "loot",
    shortLabel: "SHD",
    weight: 0,
    description: "A crystallized fragment of tempered resolve. Used alongside accumulated memories to reinforce weapons.",
    stackable: true,
    maxStack: 99,
});
