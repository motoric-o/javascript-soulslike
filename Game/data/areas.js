/** AIGEN
 * prompt 1: named areas of the world for the souls-like area name banner
 * prompt 2: only three areas instead of many small ones: the forest, the kingdom town and the lower kingdom
 * - Game x = Blender X, game y = height, game z = -Blender Y
 * - The first box that holds the player wins: the forest's box lies around the town's, because the path to the
 *   shortcut door (GATE_S2) runs along the outside of the town's south wall
 * - The town ends at the outer faces of its west wall (x 114.6) and south wall (z 57.7); it includes Geron's court and the undercroft
 * - The lower kingdom starts at the bottom of the lift, so its name shows on arrival and not on the way down
 * - Rename an area here and the banner follows
 */
export const AREAS = [
    { id: "kingdom_town", name: "Kingdom Town", min: [115, -23, -70], max: [260, 5, 57.7] },
    { id: "forest", name: "Forest", min: [-40, -23, -80], max: [260, 20, 90] },
    { id: "lower_kingdom", name: "Lower Kingdom", min: [195, -60, -155], max: [280, -45, 60] },
];
