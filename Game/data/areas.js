/** AIGEN
 * prompt: named areas of the world for the souls-like area name banner
 * - Boxes come from the floor map spec (.agents/docs/floor_map_spec.md): game x = Blender X, game y = height,
 *   game z = -Blender Y; a few metres of margin are added
 * - The first box that holds the player wins, so smaller areas go before the ones around them
 * - Rename an area here and the banner follows
 */
export const AREAS = [
    { id: "forest_camp", name: "Forest Camp", min: [-14, -4, -26], max: [16, 8, 10] },
    { id: "forest_trail", name: "Forest Trail", min: [-14, -18, -44], max: [113, 8, 46] },
    { id: "castle_courtyard", name: "Castle Courtyard", min: [198, -17, -20], max: [254, -8, 13] },
    { id: "undercroft", name: "Undercroft", min: [226, -23, 11], max: [245, -8, 50] },
    { id: "castle_town", name: "Castle Town", min: [113, -18, -66], max: [198, -8, 66] },
    { id: "lower_kingdom", name: "Lower Kingdom", min: [222, -56, -6], max: [249, -45, 51] },
    { id: "gallery", name: "Gallery of Remembrance", min: [215, -56, -40], max: [249, -45, -8] },
    { id: "memory_alcoves", name: "Memory Alcoves", min: [252, -56, -40], max: [271, -45, -15] },
    { id: "sealed_wing", name: "Sealed Wing", min: [243, -56, -80], max: [263, -45, -56] },
    { id: "broken_archive", name: "Broken Archive", min: [214, -56, -80], max: [236, -45, -54] },
    { id: "memory_chamber", name: "Main Memory Chamber", min: [202, -56, -147], max: [242, -45, -90] },
];
