# Castle: building sheet

Part of the [soulslike-map-builder](../SKILL.md) skill. Read [map_building_guide.md](./map_building_guide.md) first. It explains the tools, the work order, colliders, markers, limits and handing in. This sheet only holds what is special about this area.

- **Name in the commands:** `castle`
- **Drawing:** [images/map_castle.png](./images/map_castle.png), or [in Figma](https://www.figma.com/design/E3LtJbvByf4pu1b5JGH2DZ/?node-id=291-220) if you have access
- All numbers are metres. x = east, y = north. Heights count from the bridge (0 m).

Short and direct: cellars, one great service hall, a second floor with the lever on the right and an echo on the left, then the lift. 12 enemies, 1 Memory Echo, 1 Reminiscence Echo. No shards and no shortcuts. This is the smallest area.

**How it should feel:** The servants' side of a palace. Nobody important ever came here: worn stone, long tables, beds, barrels. The rooms are far too high for the people who worked in them, and that should feel wrong. Warm fire and candles, dark ceilings.

---

## 1. Where it touches other areas

- **Connection 2, the Undercroft door, at 255, 33, 27.** The town file ends at y = 33. It also builds the wall around the opening. You start with the floor of the short passage (y 30 to 33), then stairs C1 go down to the south.
- **The castle gate** (x 285 to 288, y 54 to 66) is the same closed gate that Geron's arena shows from outside. Both sides are already built, see [The outside](#the-outside).
- **Connection 3, the lift, at 363, 60, 27.** The shaft goes 60 m down to the Lower Kingdom.

---

## 2. The way through

1. From Geron's arena through the Undercroft door, down stairs C1 into the **narrow cellar** (18 m), past two guards.
2. Through a 3 m door into the quiet **undercroft** with the Memory Echo.
3. Up stairs C2 and through the side entrance into the **service hall** (27 m). The fireplace is straight ahead, the castle gate on the left, the lever behind bars high up on the right.
4. Up C3 or C4 to the **second floor** (36 m).
   - **Right:** corridor, servants' room, back corridor, lever room with the Greatsword Knight.
   - **Left:** corridor to the servants' chapel with the fourth echo. Optional.
5. The lever opens both gates. Down to the hall, through the lower gate, past two Remnants to the **lift**.

---

## 3. Place by place

### Stairs C1 and the narrow cellar

- C1: 6 m wide, a sloping barrel vault above it, 6 m high. Dark.
- Narrow cellar: 6 × 21 m, rough old stone, barrels along the west wall (at 252.9, 8.4 / 6.7 / −1.6), one weak lamp. The guards should be hard to see.

### Undercroft

- 18 × 42 m, 7.5 m high. Two aisles of 9 m, with **one row of six columns** down the middle. For the look, search for pictures of "Fountains Abbey cellarium".
- **14 vaults**, each 9 × 6 m, all copies of one model. The arches start 2.6 m above the floor at the walls and columns, and reach 7.5 m in the middle.
- **South wall:** seven windows, 2 × 3 m, one in every bay. One more at the far east end (y −6 to −3), which the player sees from the entrance. Put a bright, pale blue emissive face behind each one. Nothing has to be built outside.
- **North wall:** plain, with barrels at y 8.1 (x 264, 265.7, 273, 280.4, 282.1 and 287.6), and the opening to C2.
- Moss at the foot of the columns, a few puddles as dark smooth patches. No enemies. The Memory Echo stands beside C2.
- Colliders: floor, walls, columns, and a flat ceiling box at 7.5 m. **Don't** make colliders for the arches, or the camera gets stuck.

### Service hall

- 36 × 36 m and 24 m high. The heart of the area.
- **West wall:** the closed castle gate. **North wall:** the large fireplace (5 m wide, 4 m high) with a real glow. **East wall:** the lower gate's opening (6 × 6 m at 27 m), and the upper gate's opening right above it (at 36 m).
- **8 long tables** (6.5 × 1.6 m, 1.1 m high) with two benches each, in two blocks. The middle aisle (y 57.5 to 62.5) stays free. Copy one table. Pots, plates and candles stand on them.
- **6 pillars**, 1.5 m thick, up to the ceiling.
- **Stairs C3 (north) and C4 (south)** climb east along the side walls to the landing. They are the same model.
- **Landing** at 36 m: a slab of 6 × 36 m across the east side, with a railing of 1.1 m at x 318. The lower hall continues under it, with 8 m of room.
- **Two ledges** at 36 m, 6 × 3 m, in the northwest and southwest corners, each with a door behind it. No railing in front of the crossbow guards, or a very low one (0.4 m). The south ledge is right above the side entrance.
- Three high windows (2 × 5 m) in each side wall with weak moonlight. The ceiling stays dark: wooden beams, no lamps.
- Barrels under the landing at 301, 77 / 302.7, 77 / 301, 75.3 / 323, 77 / 321.3, 77.

### Second floor, 36 m

- Everything has at least 3 m of stone between it and the rooms below.
- **Corridors:** 6 m wide, 6 m high, from one set of 6 m pieces. One warm lamp at every door, dark in between.
- **Left corridor and chapel:** the chapel door has broken boards nailed across its upper half. Orin walks through below them, so keep 3 × 3 m free. Inside: a small altar at the north wall, four short benches, candles around the echo, one narrow window above the altar. Simple and poor, built by servants for servants.
- **Right corridor and servants' room:** six narrow beds, chests at 304.8, 28.6 and 289.2, 13.2, clothes on hooks. The door in its east wall leads on. Two windows in the south wall.
- **Back corridor:** south part with three windows, then north to the lever room. One chest at 337.8, 16.2.
- **Lever room:** 12 × 18 m, 9 m high. The lever is at the east side. The opening in the west wall (y 57 to 63) shows the landing and hall: the player saw this room from the hall first. Chests at 340.8, 67.8 and 340.8, 52.2.

### Lift

- **Lift corridor:** 6 × 6 m, 24 m long. **Lift room:** 18 × 18 m, 18 m high, with the shaft in the middle.
- **Shaft:** a square hole, 5.2 × 5.2 m (x 360.4 to 365.6, y 57.4 to 62.6). The platform is 4.5 m wide and stands in the hole. The guide and the floor colliders already have it. Build stone shaft walls from 27 m down to 3 m, with colliders. The Lower Kingdom builds the rest.
- The game brings the platform and the barriers around it.
- Around the shaft: chains, a large wheel, two lamps. These are the last warm lamps of the game.

### The outside

**Already built, with the closed gate:** `soulslike assets/World/Castle_gate_walls.blend`. In your file choose **File > Append**, open that file and take the objects from `Castle - Visual`, `Castle - Colliders` and `Castle - Far`. Move them into your `Visual`, `Colliders` and `Far`. They already stand in the right place. Your rooms go inside.

From the town the castle is a huge, dark outline. It is an **empty shell** around and above your rooms:

- Main body: x 288 to 378, y 0 to 102, walls up to 63 m, roof up to 75 m. No inside.
- Two towers at the east side, 12 × 12 m, up to 90 m (x 366 to 378, y 21 to 33 and 90 to 102).
- Windows as dark or faintly glowing rectangles. Large and simple, at most 6,000 triangles for everything.
- Its west side stands behind Geron's arena, so it is the side that needs the detail.

---

## 4. Pieces to make

Make each piece once and copy it with `Alt+D`.

| Piece | Notes |
| :--- | :--- |
| Corridor set: wall (6 × 6 m), wall with door (3 × 4.5 m), ceiling, corner | Used for all corridors |
| Hall wall (6 × 24 m), the same with a high window | 6 per side |
| Stair, 6 m wide, 36 steps | C1, C2, C3 and C4 are the same model |
| Vault (9 × 6 m), column, window wall | The Echo room of the Lower Kingdom copies them |
| Pillar, railing, wall lamp, candle group | |
| Long table with two benches | 8 copies |
| Fireplace, castle gate from inside | |
| Bed, chest, barrel, chapel bench, altar | Barrels from the current map |
| Castle shell with two towers | Seen from far away |

---

## 5. All positions

You don't have to type any of this: the `start` command puts everything into your file. Use the tables to look things up. They come from `tools/blender/map_areas.json`.

### Floors

| Place | x | y | Size | Floor height | Free height up to the ceiling |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Undercroft door, passage | 252 to 258 | 30 to 33 | 6 × 3 m | 27 m | 6 m |
| Narrow cellar | 252 to 258 | -9 to 12 | 6 × 21 m | 18 m | 6 m |
| Door to the undercroft | 258 to 261 | -6 to -3 | 3 × 3 m | 18 m | 4.5 m |
| Undercroft | 261 to 303 | -9 to 9 | 42 × 18 m | 18 m | 7.5 m |
| Opening to stairs C2 | 291 to 297 | 9 to 12 | 6 × 3 m | 18 m | 6 m |
| Side entrance | 291 to 297 | 30 to 42 | 6 × 12 m | 27 m | 6 m |
| Service hall | 288 to 324 | 42 to 78 | 36 × 36 m | 27 m | 24 m |
| Lower gate opening | 324 to 330 | 57 to 63 | 6 × 6 m | 27 m | 6 m |
| Lift corridor | 330 to 354 | 57 to 63 | 24 × 6 m | 27 m | 6 m |
| Lift room, west | 354 to 360.4 | 51 to 69 | 6.4 × 18 m | 27 m | 18 m |
| Lift room, east | 365.6 to 372 | 51 to 69 | 6.4 × 18 m | 27 m | 18 m |
| Lift room, south of the shaft | 360.4 to 365.6 | 51 to 57.4 | 5.2 × 6.4 m | 27 m | 18 m |
| Lift room, north of the shaft | 360.4 to 365.6 | 62.6 to 69 | 5.2 × 6.4 m | 27 m | 18 m |
| Landing | 318 to 324 | 42 to 78 | 6 × 36 m | 36 m | 15 m |
| Left ledge | 291 to 297 | 75 to 78 | 6 × 3 m | 36 m | 15 m |
| Right ledge | 291 to 297 | 42 to 45 | 6 × 3 m | 36 m | 15 m |
| Left door | 318 to 324 | 78 to 81 | 6 × 3 m | 36 m | 4.5 m |
| Left corridor | 288 to 324 | 81 to 87 | 36 × 6 m | 36 m | 6 m |
| Door to the left ledge | 291 to 294 | 78 to 81 | 3 × 3 m | 36 m | 4.5 m |
| Chapel door | 291 to 294 | 87 to 90 | 3 × 3 m | 36 m | 4.5 m |
| Servants' chapel | 288 to 300 | 90 to 102 | 12 × 12 m | 36 m | 9 m |
| Right door | 318 to 324 | 39 to 42 | 6 × 3 m | 36 m | 4.5 m |
| Right corridor | 288 to 324 | 33 to 39 | 36 × 6 m | 36 m | 6 m |
| Door to the right ledge | 291 to 294 | 39 to 42 | 3 × 3 m | 36 m | 4.5 m |
| Door to the servants' room | 288 to 291 | 30 to 33 | 3 × 3 m | 36 m | 4.5 m |
| Servants' room | 288 to 306 | 12 to 30 | 18 × 18 m | 36 m | 9 m |
| Back door | 306 to 309 | 18 to 21 | 3 × 3 m | 36 m | 4.5 m |
| Back corridor, south | 309 to 339 | 15 to 21 | 30 × 6 m | 36 m | 6 m |
| Back corridor, east | 333 to 339 | 21 to 48 | 6 × 27 m | 36 m | 6 m |
| Door to the lever room | 333 to 336 | 48 to 51 | 3 × 3 m | 36 m | 4.5 m |
| Lever room | 330 to 342 | 51 to 69 | 12 × 18 m | 36 m | 9 m |
| Upper gate opening | 324 to 330 | 57 to 63 | 6 × 6 m | 36 m | 6 m |

### Stairs

| Stairs | x | y | Heights | Climbs towards | Steps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| C1 | 252 to 258 | 12 to 30 | 18 to 27 m | north | 36 |
| C2 | 291 to 297 | 12 to 30 | 18 to 27 m | north | 36 |
| C3 | 300 to 318 | 72 to 78 | 27 to 36 m | east | 36 |
| C4 | 300 to 318 | 42 to 48 | 27 to 36 m | east | 36 |

### Openings, doors and gates

Leave these spaces free, exactly this size.

| Opening | x | y | Floor height | Height of the opening |
| :--- | :--- | :--- | :--- | :--- |
| Undercroft door (Connection 2) | 252 to 258 | 30 to 33 | 27 m | 6 m |
| Narrow cellar to undercroft | 258 to 261 | -6 to -3 | 18 m | 4.5 m |
| Undercroft to C2 | 291 to 297 | 8.5 to 12 | 18 m | 6 m |
| Side entrance into the hall | 291 to 297 | 40 to 42.5 | 27 m | 6 m |
| Lower gate | 324 to 330 | 57 to 63 | 27 m | 6 m |
| Upper gate | 324 to 330 | 57 to 63 | 36 m | 6 m |
| Castle gate, never opens | 285 to 288.4 | 54 to 66 | 27 m | 24 m |

### Big pieces

Their position and rough size. Shown as wire boxes in the guide.

| Piece | Centre x, y | Size | Stands on | Height |
| :--- | :--- | :--- | :--- | :--- |
| Undercroft column 1 | 267, 0 | 1.5 × 1.5 m | 18 m | 7.5 m |
| Undercroft column 2 | 273, 0 | 1.5 × 1.5 m | 18 m | 7.5 m |
| Undercroft column 3 | 279, 0 | 1.5 × 1.5 m | 18 m | 7.5 m |
| Undercroft column 4 | 285, 0 | 1.5 × 1.5 m | 18 m | 7.5 m |
| Undercroft column 5 | 291, 0 | 1.5 × 1.5 m | 18 m | 7.5 m |
| Undercroft column 6 | 297, 0 | 1.5 × 1.5 m | 18 m | 7.5 m |
| Long table 1 | 304, 69 | 6.5 × 1.6 m | 27 m | 1.1 m |
| Long table 2 | 304, 64.1 | 6.5 × 1.6 m | 27 m | 1.1 m |
| Long table 3 | 304, 55.9 | 6.5 × 1.6 m | 27 m | 1.1 m |
| Long table 4 | 304, 51 | 6.5 × 1.6 m | 27 m | 1.1 m |
| Long table 5 | 312.2, 69 | 6.5 × 1.6 m | 27 m | 1.1 m |
| Long table 6 | 312.2, 64.1 | 6.5 × 1.6 m | 27 m | 1.1 m |
| Long table 7 | 312.2, 55.9 | 6.5 × 1.6 m | 27 m | 1.1 m |
| Long table 8 | 312.2, 51 | 6.5 × 1.6 m | 27 m | 1.1 m |
| Hall pillar 1 | 298, 66.5 | 1.5 × 1.5 m | 27 m | 24 m |
| Hall pillar 2 | 298, 53.5 | 1.5 × 1.5 m | 27 m | 24 m |
| Hall pillar 3 | 308.1, 66.5 | 1.5 × 1.5 m | 27 m | 24 m |
| Hall pillar 4 | 308.1, 53.5 | 1.5 × 1.5 m | 27 m | 24 m |
| Hall pillar 5 | 317.2, 66.5 | 1.5 × 1.5 m | 27 m | 24 m |
| Hall pillar 6 | 317.2, 53.5 | 1.5 × 1.5 m | 27 m | 24 m |
| Large fireplace | 294, 77.2 | 5 × 1.6 m | 27 m | 4 m |
| Railing of the landing | 318, 60 | 0.2 × 24 m | 36 m | 1.1 m |
| Altar | 294, 100.6 | 4 × 1.3 m | 36 m | 1.1 m |
| Bed 1 | 295, 28.4 | 1.3 × 2.5 m | 36 m | 0.8 m |
| Bed 2 | 298, 28.4 | 1.3 × 2.5 m | 36 m | 0.8 m |
| Bed 3 | 301, 28.4 | 1.3 × 2.5 m | 36 m | 0.8 m |
| Bed 4 | 296, 13.6 | 1.3 × 2.5 m | 36 m | 0.8 m |
| Bed 5 | 299, 13.6 | 1.3 × 2.5 m | 36 m | 0.8 m |
| Bed 6 | 302, 13.6 | 1.3 × 2.5 m | 36 m | 0.8 m |
| Chapel bench 1 | 290.6, 94.4 | 3 × 0.6 m | 36 m | 0.9 m |
| Chapel bench 2 | 290.6, 92.4 | 3 × 0.6 m | 36 m | 0.9 m |
| Chapel bench 3 | 297.4, 94.4 | 3 × 0.6 m | 36 m | 0.9 m |
| Chapel bench 4 | 297.4, 92.4 | 3 × 0.6 m | 36 m | 0.9 m |
| Lift shaft | 363, 60 | 5.2 × 5.2 m | 15 m | 12 m |

### Enemies (12)

| Marker | Who | x, y, z | Looks | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ENEMY_STD_C_01` | Guard Knight | 256.8, 3.6, 18 | north | Narrow cellar, near the stairs |
| `ENEMY_STD_C_02` | Guard Knight | 253.4, -4, 18 | north | Narrow cellar, near the door |
| `ENEMY_STD_C_03` | Guard Knight | 291, 70, 27 | south | Near the fireplace |
| `ENEMY_STD_C_04` | Guard Knight | 312, 60, 27 | west | Between the tables |
| `ENEMY_STD_C_05` | Guard, crossbow | 295.4, 76.5, 36 | south | Left ledge, 9 m up |
| `ENEMY_STD_C_06` | Guard, crossbow | 295.4, 43.5, 36 | north | Right ledge, above the side door |
| `ENEMY_STD_C_07` | Guard Knight | 301, 84, 36 | east | Left corridor |
| `ENEMY_STD_C_08` | Guard Knight | 293, 20, 36 | north | Servants' room |
| `ENEMY_STD_C_09` | Guard Knight | 336.2, 34, 36 | south | Back corridor |
| `ENEMY_ELITE_C_01` | Greatsword Knight | 336.4, 56.4, 36 | west | Lever room. Seen through the bars |
| `ENEMY_STD_C_10` | Remnant | 341, 60, 27 | west | Lift corridor |
| `ENEMY_STD_C_11` | Remnant | 356.6, 54, 27 | west | Lift room |

### Items, places, gates and levers

| Marker | x, y, z | Looks | What |
| :--- | :--- | :--- | :--- |
| `CONNECTION_2` | 255, 33, 27 | south | Kingdom Town / Castle |
| `REST_UNDERCROFT` | 299.6, 6, 18 | west | Memory Echo beside stairs C2 |
| `ECHO_CHAPEL` | 294, 97.8, 36 |  | Echo of the Faithful, the fourth Reminiscence Echo. Servants' chapel, in front of the altar |
| `LEVER_C_LIFT` | 337.4, 63.4, 36 | east | Opens: `GATE_C_LOWER`, `GATE_C_UPPER`, `LIFT_L03_L04` |
| `GATE_C_LOWER` | 325, 60, 27 | west | 6 × 6 m |
| `GATE_C_UPPER` | 325, 60, 36 | west | 6 × 6 m |
| `GATE_CASTLE_EAST` | 288, 60, 27 | east | 12 × 24 m. Never opens. Inner side of the same gate |
| `LIFT_L03_L04` | 363, 60, 27 | west | Middle of the shaft, on floor height |
| `CONNECTION_3` | 363, 60, 27 | east | Castle / Lower Kingdom |

### Planned lamps

The light markers are in your file already. Build a lamp model at each. Add more where Section 11 of the guide asks for them.

| Marker | x, y, z | Colour | Notes |
| :--- | :--- | :--- | :--- |
| `LIGHT_C_FIREPLACE` | 294, 76, 28.5 | fire | Large fireplace |

---

## 6. Self-check for this area

- [ ] From the side entrance I see the fireplace straight ahead.
- [ ] From the hall I can see into the lever room through the upper opening.
- [ ] Both crossbow ledges can be reached from the doors behind them.
- [ ] The middle aisle of the hall is free from the castle gate to the lower gate.
- [ ] The far window of the undercroft is visible from its entrance.
- [ ] The jump from the landing into the hall lands on free floor.
- [ ] The shaft is exactly around 363, 60.

**Messages of the check that are planned here** (explain them in your note, don't fix them): "Open edge" around the lift shaft.
