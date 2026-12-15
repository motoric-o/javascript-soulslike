/** AIGEN */
import Item from "../../../items/Item.js";

export default () => new Item({
    id: "memory_shard",
    name: "Memory Shard",
    category: "loot",
    shortLabel: "SHD",
    weight: 0,
    description: "A crystallized fragment of tempered resolve. Used alongside accumulated memories to reinforce weapons.",
    stackable: true,
    maxStack: 99,
});
