# Lower Kingdom: building sheet

Part of the [soulslike-map-builder](../SKILL.md) skill. Read [map_building_guide.md](./map_building_guide.md) first. It explains the tools, the work order, colliders, markers, limits and handing in. This sheet only holds what is special about this area.

- **Name in the commands:** `lower`
- **Drawing:** [images/map_lower_kingdom.png](./images/map_lower_kingdom.png), or [in Figma](https://www.figma.com/design/E3LtJbvByf4pu1b5JGH2DZ/?node-id=310-299) if you have access
- All numbers are metres. x = east, y = north. Heights count from the bridge (0 m).

A buried kingdom of Memories, 60 m below the castle. Three levers open the way to the King. 14 enemies and the King, 9 Smith Shards, 2 Memory Echoes, 1 Reminiscence Echo, 1 shortcut.

**How it should feel:** Silent, strict and enormous. Straight lines, right angles only, walls so high that the light doesn't reach the ceiling. Cool grey stone and **blue light, no torches**. Each wing looks worse than the last: the alcoves are orderly, the Sealed Wing is broken, the archive is a ruin.

---

## 1. Where it touches other areas

**Connection 3, the lift, at 363, 60, −33.** Exactly 60 m under the castle's lift. You build the shaft from the ceiling of the landing (3 m) down to it: a hole of 5.2 × 5.2 m in the ceiling, x 360.4 to 365.6, y 57.4 to 62.6. The castle builds the shaft above 3 m. Nothing else touches another area.

---

## 2. The way through

1. **Lift landing**, then the corridor to the **Guard Hall** with the first Memory Echo.
2. The **Gallery of Remembrance** is the centre. Three closed ways: west gate, archive gate, great door. Three lamps above the great door are dark.
3. East door, **Memory Alcoves**, up stairs L3 to **lever 1**. It opens the west gate.
4. **Sealed Wing**, down L4, over the sunken floor, up L5 to **lever 2**. It opens the archive gate.
5. Up L1 to the balcony, through the archive gate, around the fallen shelves of the **Broken Archive**, up L6 to **lever 3**. It opens the great door.
6. **Threshold**, two elites, fog gate, **final arena**.

**Optional:** from the archive down L7 to the **Echo room** with the second Memory Echo. Its door opens only from the threshold, and is the shortcut for new attempts.

---

## 3. Place by place

### In general

- Walls 3 m thick, cool grey stone, with large simple blocks and thin trims. Nobody sees this area from outside, so build **only the insides**.
- Ceilings are simple dark slabs or flat vaults. They need a collider only where the room is lower than 10 m.
- All openings are 6 × 6 m, except the great door. One frame model fits everywhere.
- Lamps are pale blue crystals in iron holders.

### Lift landing and corridor

- Landing: 24 × 24 m, 36 m high. Four old orange lanterns in the corners, the last warm light. The lift stops in the middle, **on** the floor, so the floor has no hole here.
- Corridor: 12 × 36 m, 18 m high. Empty, with four blue lamps. The light changes from orange to blue along the way.

### Guard Hall

- 48 × 48 m, 27 m high, safe. **The middle stays completely empty:** it may become a boss arena later. Ten pillars (3 × 3 m) stand at the walls.
- Between the pillars: empty weapon stands and stone benches against the wall, at most 1.5 m deep.
- The openings in the south and north are exactly 6 × 6 m, so that a fog gate fits.

### Gallery of Remembrance

- 48 × 72 m, 36 m high. The largest room.
- **Balcony** at −24 m, 6 m wide, all around, with a railing of 1.1 m. The slab is at most 1 m thick, so 8 m remain below. It has a **gap of 12 m in front of the great door** (x 357 to 369), because the door is 18 m high. The railing is broken at the ends of the gap: here Orin can jump down.
- **Eight memory shelves** (2 × 11 m, 8 m high) on the floor in four rows. Each is filled with books, tablets and faint blue lights. Copy one model.
- **Stairs L1 and L2** in the south corners, 6 m wide, climbing **south** to the balcony. Same model.
- **Great door** in the north wall: 9 × 18 m, two halves, not built by you. You build its frame and three large lamps above it, in one row.
- West gate in the west wall, east opening in the east wall, both at floor height, y 189 to 195.
- The archive gate is on the **balcony**, in the northwest, x 339 to 345.

### Memory Alcoves (east)

- 24 × 60 m, 18 m high. Orderly and beautiful. The west part is an open hall.
- **Five bays** along the east wall under the upper floor: 6 m deep, between thin walls. In the first four a glowing Memory floats above a pedestal at the back. In the last one, in the north, are three Smith Shards. The bays are 8 m high.
- **Upper floor** (−24 m): 6 × 48 m, above the bays, with a railing at x 408.
- **Stairs L3** in the southeast, 3 m wide: first flight south (x 408 to 411), a landing, second flight north (x 411 to 414). Keep the space above the first flight open.
- **Collapsed shelf** at 410, 232: it hides lever 1. Leave a path of 1.5 m on its east side.

### Sealed Wing (west)

- 36 × 48 m, 27 m high. The whole middle (y 195 to 225) has sunk by 4.5 m, to −37.5 m. Cracked floor, leaning blocks, violet light, darkest at the bottom.
- **Entrance ledge** in the south, **far platform** with lever 2 in the north, both at −33 m. A broken railing at their edges.
- **Stairs L4** (down, from the entrance ledge) and **L5** (up, to the platform): 6 m wide, 9 m long. Same model.
- **Cells** along the west and east side: 6 × 6 m, 4 m high walls, open or with bent bars. Under the entrance ledge and the platform is solid stone.
- **Sealed cell** in the northwest (x 300 to 306, y 213 to 219) with the Echo of the Unforgiven:
  - Its walls are closed on all sides. The door in the east wall opens only from inside.
  - The **broken ledge** above it belongs to the platform and ends at about y 219. Orin walks to its edge and drops 4.5 m into the cell.
  - Under the ledge (y 219 to 225) is solid rubble, so nobody gets in from there.
  - The walls of this cell reach up to −33 m, so nobody can climb in from the sunken floor.
  - The glow of the echo should be visible from the ledge.
- One Remnant lies on the floor at 322, 220 as if dead. Keep 3 m free around it.

### Broken Archive (above, northwest)

- 48 × 36 m, 27 m high, at −24 m. A ruin: shelves thrown over, books everywhere, flickering blue light.
- **Two rows of fallen shelves**, 2 m wide, 24 m long, 2.5 m high, make a winding path: first north around the end of row 1 (gap y 261 to 273), then south around the end of row 2 (gap y 237 to 249). They must not be climbable: put a collider of 5 m height on them.
- Five heaps of rubble, 1.2 m high, as cover.
- **Terrace** in the west at −19.5 m with lever 3, up stairs L6. Railing at its edge.
- **Doorway** in the north wall (x 312 to 318), behind the Shield Knight, to stairs L7.

### Echo room (below the archive)

- 18 × 24 m, 7.5 m high, at −33 m. **Copy the vaults and columns of the castle's undercroft**: 8 vaults, 3 columns. Only the Memory Echo gives light.
- L7 comes down from the west, 6 m wide. The shortcut door is in the east wall.

### Threshold

- 12 × 48 m, 27 m high, nearly dark. Empty, so the two elites have room. A door like the shortcut door stands opposite, in the east wall, as decoration.

### Final arena

- The same octagon as Geron's arena: 54 m from wall to wall, walls 18 m high, centre at **363, 315**. Same wall and pillar models, in the stone of this area.
- **Dome** from the top of the walls (18 m) to 36 m, with stone ribs. An opening or a pale light in the middle.
- **Round pool**, 18 m wide, centre 363, 315. **It must not change how anyone walks:** the collider floor stays flat at −33 m across the whole pool. In `Visual`, make the basin 0.15 m deep with a flat rim. The game draws the water.
- Four glowing memory shelves on the **diagonal** walls, flat against them, at most 1 m deep.
- Nothing else. The fight needs the whole floor, and the ending is filmed here.

---

## 4. Pieces to make

Make each piece once and copy it with `Alt+D`.

| Piece | Notes |
| :--- | :--- |
| Wall (6 × 9 m), stacked for all heights | One model for the whole area |
| Opening frame (6 × 6 m) | 9 copies |
| Pillar (3 × 3 m), trims | |
| Stair, 6 m wide, 36 steps | L1, L2 and L7. Same as in the castle |
| Stair, 6 m wide, 18 steps | L4, L5 and L6 |
| Stair, 3 m wide, 18 steps | L3 |
| Memory shelf (2 × 11 × 8 m), and the same tipped over | From `VIS_L06_ArchiveShelves`. Also for the archive and the arena |
| Balcony slab (6 × 6 m), railing, broken railing | |
| Crystal lamp, large door lamp, old orange lantern | |
| Bay with pedestal, cell wall with bars, rubble | From the current map |
| Vault and column | From the castle. If they aren't ready, use plain blocks |
| Arena wall and pillar | From the town. If they aren't ready, use plain blocks |
| Dome with ribs, pool rim | New |

---

## 5. All positions

You don't have to type any of this: the `start` command puts everything into your file. Use the tables to look things up. They come from `tools/blender/map_areas.json`.

### Floors

| Place | x | y | Size | Floor height | Free height up to the ceiling |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Lift landing | 351 to 375 | 48 to 72 | 24 × 24 m | -33 m | 36 m |
| Corridor | 357 to 369 | 72 to 108 | 12 × 36 m | -33 m | 18 m |
| South opening | 360 to 366 | 108 to 111 | 6 × 3 m | -33 m | 6 m |
| Guard Hall | 339 to 387 | 111 to 159 | 48 × 48 m | -33 m | 27 m |
| North opening | 360 to 366 | 159 to 162 | 6 × 3 m | -33 m | 6 m |
| Gallery of Remembrance | 339 to 387 | 162 to 234 | 48 × 72 m | -33 m | 36 m |
| Balcony, south | 339 to 387 | 162 to 168 | 48 × 6 m | -24 m | 27 m |
| Balcony, west | 339 to 345 | 168 to 228 | 6 × 60 m | -24 m | 27 m |
| Balcony, east | 381 to 387 | 168 to 228 | 6 × 60 m | -24 m | 27 m |
| Balcony, north-west | 339 to 357 | 228 to 234 | 18 × 6 m | -24 m | 27 m |
| Balcony, north-east | 369 to 387 | 228 to 234 | 18 × 6 m | -24 m | 27 m |
| West gate opening | 336 to 339 | 189 to 195 | 3 × 6 m | -33 m | 6 m |
| Sealed Wing, entrance ledge | 300 to 336 | 186 to 195 | 36 × 9 m | -33 m | 27 m |
| Sealed Wing, sunken floor | 300 to 336 | 195 to 225 | 36 × 30 m | -37.5 m | 31.5 m |
| Sealed Wing, far platform | 300 to 336 | 225 to 234 | 36 × 9 m | -33 m | 27 m |
| Sealed Wing, broken ledge * | 300 to 306 | 218.4 to 225 | 6 × 6.6 m | -33 m | 27 m |
| East door opening | 387 to 390 | 189 to 195 | 3 × 6 m | -33 m | 6 m |
| Memory Alcoves | 390 to 414 | 180 to 240 | 24 × 60 m | -33 m | 18 m |
| Landing of L3 | 408 to 414 | 180 to 183 | 6 × 3 m | -28.5 m | 12 m |
| Alcoves, upper floor | 408 to 414 | 192 to 240 | 6 × 48 m | -24 m | 9 m |
| Great door opening | 358.5 to 367.5 | 234 to 237 | 9 × 3 m | -33 m | 18 m |
| Threshold | 357 to 369 | 237 to 285 | 12 × 48 m | -33 m | 27 m |
| Arena opening | 360 to 366 | 285 to 288 | 6 × 3 m | -33 m | 6 m |
| Archive gate opening | 339 to 345 | 234 to 237 | 6 × 3 m | -24 m | 6 m |
| Broken Archive | 312 to 351 | 237 to 273 | 39 × 36 m | -24 m | 27 m |
| Archive terrace | 303 to 312 | 237 to 273 | 9 × 36 m | -19.5 m | 22.5 m |
| Doorway down | 312 to 318 | 273 to 276 | 6 × 3 m | -24 m | 4.5 m |
| Landing of L7 | 312 to 318 | 276 to 282 | 6 × 6 m | -24 m | 6 m |
| Echo room | 336 to 354 | 258 to 282 | 18 × 24 m | -33 m | 7.5 m |
| Shortcut opening | 354 to 357 | 258 to 264 | 3 × 6 m | -33 m | 6 m |
| Final arena * | 336 to 390 | 288 to 342 | 54 × 54 m | -33 m | 18 m |

\* Not a rectangle. The numbers are its outer limits; the exact outline is in the Blender guide.

### Stairs

| Stairs | x | y | Heights | Climbs towards | Steps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| L1 | 345 to 351 | 168 to 186 | -33 to -24 m | south | 36 |
| L2 | 375 to 381 | 168 to 186 | -33 to -24 m | south | 36 |
| L3, first flight | 408 to 411 | 183 to 192 | -33 to -28.5 m | south | 18 |
| L3, second flight | 411 to 414 | 183 to 192 | -28.5 to -24 m | north | 18 |
| L4 | 315 to 321 | 195 to 204 | -37.5 to -33 m | south | 18 |
| L5 | 324 to 330 | 216 to 225 | -37.5 to -33 m | north | 18 |
| L6 | 312 to 321 | 252 to 258 | -24 to -19.5 m | west | 18 |
| L7 | 318 to 336 | 276 to 282 | -33 to -24 m | west | 36 |

### Openings, doors and gates

Leave these spaces free, exactly this size.

| Opening | x | y | Floor height | Height of the opening |
| :--- | :--- | :--- | :--- | :--- |
| Guard Hall, south | 360 to 366 | 108 to 111 | -33 m | 6 m |
| Guard Hall, north | 360 to 366 | 159 to 162 | -33 m | 6 m |
| West gate | 336 to 339 | 189 to 195 | -33 m | 6 m |
| East door | 387 to 390 | 189 to 195 | -33 m | 6 m |
| Great door | 358.5 to 367.5 | 234 to 237 | -33 m | 18 m |
| Archive gate | 339 to 345 | 234 to 237 | -24 m | 6 m |
| Doorway down | 312 to 318 | 273 to 276 | -24 m | 4.5 m |
| Shortcut door | 354 to 357 | 258 to 264 | -33 m | 6 m |
| Side door, decoration | 369 to 370.5 | 258 to 264 | -33 m | 6 m |
| Fog gate | 360 to 366 | 285 to 288 | -33 m | 6 m |

### Big pieces

Their position and rough size. Shown as wire boxes in the guide.

| Piece | Centre x, y | Size | Stands on | Height |
| :--- | :--- | :--- | :--- | :--- |
| Guard Hall pillar 1 | 340.5, 120 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 2 | 385.5, 120 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 3 | 340.5, 135 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 4 | 385.5, 135 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 5 | 340.5, 150 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 6 | 385.5, 150 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 7 | 348, 112.5 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 8 | 378, 112.5 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 9 | 348, 157.5 | 3 × 3 m | -33 m | 27 m |
| Guard Hall pillar 10 | 378, 157.5 | 3 × 3 m | -33 m | 27 m |
| Memory shelf 1 | 348, 201.5 | 2 × 11 m | -33 m | 8 m |
| Memory shelf 2 | 348, 217.5 | 2 × 11 m | -33 m | 8 m |
| Memory shelf 3 | 354, 201.5 | 2 × 11 m | -33 m | 8 m |
| Memory shelf 4 | 354, 217.5 | 2 × 11 m | -33 m | 8 m |
| Memory shelf 5 | 372, 201.5 | 2 × 11 m | -33 m | 8 m |
| Memory shelf 6 | 372, 217.5 | 2 × 11 m | -33 m | 8 m |
| Memory shelf 7 | 378, 201.5 | 2 × 11 m | -33 m | 8 m |
| Memory shelf 8 | 378, 217.5 | 2 × 11 m | -33 m | 8 m |
| Collapsed shelf | 410.4, 232 | 4.1 × 3.2 m | -24 m | 2.5 m |
| Fallen shelf row 1 | 337, 249 | 2 × 24 m | -24 m | 2.5 m |
| Fallen shelf row 2 | 329.5, 261 | 2 × 24 m | -24 m | 2.5 m |
| Cell wall, west 1 | 303, 201 | 6 × 0.3 m | -37.5 m | 4 m |
| Cell wall, west 2 | 303, 207 | 6 × 0.3 m | -37.5 m | 4 m |
| Cell wall, west 3 | 303, 213 | 6 × 0.3 m | -37.5 m | 4 m |
| Cell wall, west 4 | 303, 219 | 6 × 0.3 m | -37.5 m | 4 m |
| Cell wall, east 1 | 333, 201 | 6 × 0.3 m | -37.5 m | 4 m |
| Cell wall, east 2 | 333, 207 | 6 × 0.3 m | -37.5 m | 4 m |
| Bay wall 1 | 411, 195 | 6 × 0.8 m | -33 m | 8 m |
| Bay wall 2 | 411, 204 | 6 × 0.8 m | -33 m | 8 m |
| Bay wall 3 | 411, 213 | 6 × 0.8 m | -33 m | 8 m |
| Bay wall 4 | 411, 222 | 6 × 0.8 m | -33 m | 8 m |
| Bay wall 5 | 411, 231 | 6 × 0.8 m | -33 m | 8 m |
| Echo room column 1 | 345, 264 | 1.5 × 1.5 m | -33 m | 7.5 m |
| Echo room column 2 | 345, 270 | 1.5 × 1.5 m | -33 m | 7.5 m |
| Echo room column 3 | 345, 276 | 1.5 × 1.5 m | -33 m | 7.5 m |
| Archive rubble 1 | 340.6, 262.6 | 3 × 1 m | -24 m | 1.2 m |
| Archive rubble 2 | 326, 250.6 | 1.6 × 1.6 m | -24 m | 1.2 m |
| Archive rubble 3 | 327, 268 | 1.2 × 2 m | -24 m | 1.2 m |
| Archive rubble 4 | 347, 270.6 | 2 × 2 m | -24 m | 1.2 m |
| Archive rubble 5 | 334.4, 239 | 1.4 × 1.4 m | -24 m | 1.2 m |
| Pool (flat, no collision wall) | 363, 315 | 18 × 18 m | -33 m | 0.2 m |

### Enemies (14 and the boss)

| Marker | Who | x, y, z | Looks | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ENEMY_STD_L_01` | Remnant | 351, 201, -33 | south | Gallery, between the shelves |
| `ENEMY_STD_L_02` | Remnant | 375, 217, -33 | south | Gallery, between the shelves |
| `ENEMY_STD_L_03` | Remnant | 341.4, 206, -24 | south | West balcony |
| `ENEMY_STD_L_04` | Remnant | 384, 208, -24 | south | East balcony |
| `ENEMY_STD_L_05` | Remnant | 400, 214, -33 | south | In front of the bays |
| `ENEMY_STD_L_06` | Remnant | 411, 220, -24 | south | Upper floor, before the lever |
| `ENEMY_STD_L_07` | Remnant | 311, 209, -37.5 | north | Sunken floor |
| `ENEMY_STD_L_08` | Remnant | 333, 212, -37.5 | west | Sunken floor |
| `ENEMY_STD_L_09` | Remnant | 322, 220, -37.5 | south | Lies still and gets up when Orin comes close |
| `ENEMY_STD_L_10` | Remnant | 347, 256, -24 | south | First lane of the archive |
| `ENEMY_STD_L_11` | Remnant | 335, 254, -24 | north | Second lane of the archive |
| `ENEMY_ELITE_L_01` | Shield Knight | 319, 264, -24 | east | In front of stairs L6 |
| `ENEMY_ELITE_L_02` | Shield Knight | 360.3, 282, -33 | south | Guards the fog gate |
| `ENEMY_ELITE_L_03` | Greatsword Knight | 365.7, 282, -33 | south | Guards the fog gate |
| `BOSS_KING` | The King | 363, 330, -33 | south |  |

### Items, places, gates and levers

| Marker | x, y, z | Looks | What |
| :--- | :--- | :--- | :--- |
| `CONNECTION_3` | 363, 60, -33 | north | Castle / Lower Kingdom |
| `LIFT_ARRIVAL_L04` | 363, 60, -33 | north | Exactly 60 m under LIFT_L03_L04 |
| `LEVER_LIFT_CALL` | 368.6, 60, -33 | west | Opens: `LIFT_L03_L04`. Calls the lift down |
| `REST_MEMORY_ECHO_L05` | 356, 154, -33 | south | First Memory Echo |
| `MEMORY_ECHO_L06` | 361, 208, -33 | south | Readable: A Mother's Memory |
| `ITEM_L_01` | 411, 235.4, -33 |  | Smith Shard x3. Last bay, under the upper floor |
| `LEVER_L_1` | 411, 237, -24 | north | Opens: `GATE_L_WEST` |
| `GATE_L_WEST` | 337.5, 192, -33 | east | 6 × 6 m |
| `MEMORY_SEALED_WING` | 309.4, 190.4, -33 | east | Readable: A Widower's Memory |
| `ITEM_L_02` | 303, 198, -37.5 |  | Smith Shard x3. Southern cell |
| `ECHO_UNFORGIVEN` | 303, 215.6, -37.5 |  | Echo of the Unforgiven. Sealed cell |
| `DOOR_CELL` | 306, 216, -37.5 | east | 2.8 × 3.5 m. Opens only from inside (west) |
| `LEVER_L_2` | 318, 231, -33 | north | Opens: `GATE_L_ARCHIVE` |
| `GATE_L_ARCHIVE` | 342, 235.5, -24 | south | 6 × 6 m |
| `ITEM_L_03` | 307, 266.6, -19.5 |  | Smith Shard x3. Archive terrace |
| `LEVER_L_3` | 306, 255.4, -19.5 | west | Opens: `GATE_L_GREAT` |
| `GATE_L_GREAT` | 363, 235.5, -33 | south | 9 × 18 m. Great door, two halves |
| `REST_ECHO_ROOM` | 349.5, 267, -33 | west | Second Memory Echo |
| `DOOR_L_SHORTCUT` | 355.5, 261, -33 | east | 6 × 6 m. Opens only from threshold (east) |
| `DOOR_L_DECORATION` | 370, 261, -33 | west | 6 × 6 m. Never opens |
| `FOG_GATE_G4` | 363, 286.6, -33 | south | 6 × 6 m |
| `ARENA_CENTRE` | 363, 315, -33 | south | Middle of the pool. Cutscenes are measured from here |
| `INTERACT_T03_FINAL_CHOICE` | 363, 315, -33 | east | Final choice, in the middle of the pool |
| `WATER_FINAL_POOL` | 363, 315, -32.9 |  |  |

### Planned lamps

The light markers are in your file already. Build a lamp model at each. Add more where Section 11 of the guide asks for them.

| Marker | x, y, z | Colour | Notes |
| :--- | :--- | :--- | :--- |
| `LIGHT_L_WARM_1` | 352.6, 49.6, -30.6 | warm | Last orange lantern |
| `LIGHT_L_WARM_2` | 373.4, 49.6, -30.6 | warm | Last orange lantern |
| `LIGHT_L_WARM_3` | 352.6, 70.4, -30.6 | warm | Last orange lantern |
| `LIGHT_L_WARM_4` | 373.4, 70.4, -30.6 | warm | Last orange lantern |
| `LIGHT_L_BLUE_1` | 357.8, 82, -30 | blue |  |
| `LIGHT_L_BLUE_2` | 368.2, 82, -30 | blue |  |
| `LIGHT_L_BLUE_3` | 357.8, 98, -30 | blue |  |
| `LIGHT_L_BLUE_4` | 368.2, 98, -30 | blue |  |
| `LIGHT_L_BLUE_5` | 340, 127.5, -30 | blue |  |
| `LIGHT_L_BLUE_6` | 386, 127.5, -30 | blue |  |
| `LIGHT_L_BLUE_7` | 340, 142.5, -30 | blue |  |
| `LIGHT_L_BLUE_8` | 386, 142.5, -30 | blue |  |
| `LIGHT_L_BLUE_9` | 340, 231, -30 | blue |  |
| `LIGHT_L_BLUE_10` | 386, 231, -30 | blue |  |
| `LIGHT_L_BLUE_11` | 357.8, 243, -30 | blue |  |
| `LIGHT_L_BLUE_12` | 368.2, 243, -30 | blue |  |
| `LIGHT_L_BLUE_13` | 357.8, 281, -30 | blue |  |
| `LIGHT_L_BLUE_14` | 368.2, 281, -30 | blue |  |
| `LIGHT_L_BLUE_15` | 391, 238, -30 | blue |  |
| `LIGHT_L_BLUE_16` | 391, 182, -30 | blue |  |
| `LIGHT_L_BLUE_17` | 335, 187.2, -30 | blue |  |
| `LIGHT_L_BLUE_18` | 350, 238, -21 | blue |  |
| `LIGHT_L_BLUE_19` | 350, 272, -21 | blue |  |
| `LIGHT_L_BLUE_20` | 304, 272, -16.5 | blue |  |
| `LIGHT_L_BLUE_21` | 304, 238, -16.5 | blue |  |
| `LIGHT_L_BLUE_22` | 340, 163, -21 | blue |  |
| `LIGHT_L_BLUE_23` | 386, 163, -21 | blue |  |
| `LIGHT_L_BLUE_24` | 386, 233, -21 | blue |  |
| `LIGHT_L_BLUE_25` | 413, 193, -21 | blue |  |
| `LIGHT_L_MEMORY_1` | 412.4, 199.5, -31.5 | blue | Glowing Memory at the back of the bay |
| `LIGHT_L_MEMORY_2` | 412.4, 208.5, -31.5 | blue | Glowing Memory at the back of the bay |
| `LIGHT_L_MEMORY_3` | 412.4, 217.5, -31.5 | blue | Glowing Memory at the back of the bay |
| `LIGHT_L_MEMORY_4` | 412.4, 226.5, -31.5 | blue | Glowing Memory at the back of the bay |
| `LIGHT_L_DOOR_1` | 360, 233.6, -14 | blue | Lamp above the great door. Dark until lever 1 is pulled |
| `LIGHT_L_DOOR_2` | 363, 233.6, -14 | blue | Lamp above the great door. Dark until lever 2 is pulled |
| `LIGHT_L_DOOR_3` | 366, 233.6, -14 | blue | Lamp above the great door. Dark until lever 3 is pulled |

---

## 6. Self-check for this area

- [ ] The great door, its lamps and the balcony gap are visible from the gallery's south entrance.
- [ ] The middle of the Guard Hall is empty.
- [ ] The sealed cell can only be entered from the ledge above.
- [ ] The archive's shelves can't be climbed, and the path around them is at least 4 m wide.
- [ ] The pool's collider is flat. I can walk straight through it.
- [ ] The arena's centre is at 363, 315 and its floor is empty.
- [ ] No orange light after the landing.

**Messages of the check that are planned here** (explain them in your note, don't fix them): "Open edge" at a planned drop, for example the broken ledge above the sealed cell.
