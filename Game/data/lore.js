/** AIGEN
 * prompt: the text of the discoverable Memories and the inscriptions, written from the narration (.agents/docs/narration.md)
 * - Readable version with notes: .agents/docs/memories_and_inscriptions.md
 * - marker is the map marker the text belongs to; area says where to place the optional ones (no marker yet)
 * - prompt is the word shown next to the interact key: "Remember" for a Memory, "Read" for an inscription
 */

export const MEMORIES = [
    {
        id: "memory_traveller", marker: "MEMORY_1", area: "Forest Trail",
        title: "A Traveller's Memory",
        text: "We left before dawn, so the children would not see the town behind us. I told them we would come back for the harvest. I did not say which one.",
    },
    {
        id: "memory_merchant", marker: "MEMORY_C02_01", area: "Castle Town",
        title: "A Merchant's Memory",
        text: "The baker always kept the last loaf for the guard at the corner. One morning the guard did not come, and the baker kept it anyway. It went stale on the sill.",
    },
    {
        id: "memory_mother", marker: "MEMORY_ECHO_L06", area: "Gallery of Remembrance",
        title: "A Mother's Memory",
        text: "Her first word was not \"mother.\" It was the name of the bird on the windowsill. I laughed so hard I kept this. I wanted to laugh like that again.",
    },
    {
        id: "memory_guard", marker: null, area: "Outer Gate", optional: true,
        title: "A Guard's Memory",
        text: "Geron clapped my shoulder at the gate and said I would make a fine guard one day. I was so proud I did not ask what a fine guard was.",
    },
    {
        id: "memory_civilian", marker: null, area: "Geron's Approach", optional: true,
        title: "A Civilian's Memory",
        text: "The guard raised his hand and the street went silent. Then the other one stepped between us. I never learned his name. I only remember that he did not look away.",
    },
    {
        id: "memory_widower", marker: "MEMORY_SEALED_WING", area: "Sealed Wing", // AIMOD: the new map has a marker for it
        title: "A Widower's Memory",
        text: "I gave the Keepers this one so I would stop seeing it at night. Now I come here to see it every day.",
    },
    {
        id: "memory_keeper", marker: null, area: "Broken Archive", optional: true,
        title: "A Keeper's Memory",
        text: "We stopped asking people why they wanted to keep a memory. There were too many. The shelves grew heavier, and the King grew quieter.",
    },
].map((m) => ({ prompt: "Remember", ...m }));

export const INSCRIPTIONS = [
    { id: "inscription_outer_gate", area: "Outer Gate", text: "Enter Mnelum, where nothing dear is ever lost." },
    { id: "inscription_castle_town", area: "Castle Town", text: "By decree of the Crown: every household may entrust its Memories to the Keepers beneath the castle." },
    { id: "inscription_courtyard", area: "Castle Courtyard", text: "The Royal Guard stands so the Crown need not." },
    { id: "inscription_lift", area: "Upper Lift Room", text: "Descend in silence. Below are the Memories of the kingdom." },
    { id: "inscription_guard_hall", area: "Guard Hall", text: "Rest, keeper. The Memories are watched." },
    {
        id: "inscription_gallery", area: "Gallery of Remembrance", fromNarration: true,
        text: "Here, the people entrusted their most cherished moments, believing that no happiness should ever be lost to time.",
    },
    { id: "inscription_alcoves", area: "Memory Alcoves", text: "Each alcove keeps one life. Touch nothing that is not yours to remember." },
    {
        id: "inscription_sealed_wing", area: "Sealed Wing", fromNarration: true,
        text: "Not all that was kept was cherished. Some memories were preserved not out of love, but because their owners could not bear to let them go.",
    },
    { id: "inscription_archive", area: "Broken Archive", text: "Kept for the King. Kept by the King. Kept from the King." },
    { id: "inscription_threshold", area: "Main Chamber Threshold", text: "From these Memories the first King was born. To these Memories every King returns." },
].map((i) => ({ prompt: "Read", title: "Inscription", ...i }));
