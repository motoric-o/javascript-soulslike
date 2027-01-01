# Kingdom Town: building sheet

Part of the [soulslike-map-builder](../SKILL.md) skill. Read [map_building_guide.md](./map_building_guide.md) first. It explains the tools, the work order, colliders, markers, limits and handing in. This sheet only holds what is special about this area.

- **Name in the commands:** `town`
- **Drawing:** [images/map_town.png](./images/map_town.png), or [in Figma](https://www.figma.com/design/E3LtJbvByf4pu1b5JGH2DZ/?node-id=286-88) if you have access
- All numbers are metres. x = east, y = north. Heights count from the bridge (0 m).

The town climbs in three levels: lower town 0 m, market 9 m, upper town 18 m, and Geron's arena at 27 m. 29 enemies and Geron, 4 Smith Shards, 2 Memory Echoes, 1 Reminiscence Echo, 2 shortcuts. This is the largest area.

**How it should feel:** A crowded, proud town whose people left in a hurry: washing lines, half-packed carts, doors left open. Warm lamps in a few windows. Streets are canyons between tall houses. The higher Orin climbs, the cleaner and richer the stone, until Geron's arena is only pale royal stone.

---

## 1. Where it touches other areas

- **Connection 1, the castle gate, at 0, 0, 0.** The forest's bridge ends at x = 0. The gate passage (9 m wide, 14 m high), both towers and the whole outer wall belong to your file, because the forest player sees them from far away. **They are already built**, see [Outer walls](#outer-walls).
- **Connection 2, the Undercroft door, at 255, 33, 27.** In the south wall of Geron's arena, 6 × 6 m. Your wall is 3 m thick there (y 30 to 33) and has the opening in it. The floor inside the opening belongs to the castle file.
- **The castle gate** in the arena's east wall (x 282) is a closed gate, 12 × 24 m. You build its outer side.

---

## 2. The way through

1. Through the castle gate into the gate square. Overturned carts block the main street.
2. Around through the north alley to the Echo square, with the first Memory Echo.
3. Back south through the Echo street to the main street, then stairs T1 up to the market.
4. Across the market square to stairs T4 in the east, up to the upper town.
5. The gate to Geron is closed. The lever is at the other end of the royal avenue, in the guardhouse.
6. Pull the lever, walk back, through the gate and up the grand stairs T7 to Geron.

**Side ways:** south yard (Crossbow), storehouse, the tavern stairs to the roofs, the house of the set table (Echo of the Abandoned), the back lane (Tower Shield).

**Shortcuts back to the Echo square:** the ladder from the ladder lane, and the stair tower T3 from the upper town.

---

## 3. Place by place

### Houses in general

- The dark blocks between the streets are closed houses. Fill **every** space between the streets with them, right up to the edge of the guide floors. No gaps between houses.
- Make **six house models**, 12 to 18 m high, 6, 9 or 12 m wide, and copy them with turned and changed fronts. Orin looks up, so roofs, chimneys and upper floors matter.
- **Roofs:** every house has a pitched roof without a chimney in the plain blocks, in the collection `Visual_Roofs`. Wide blocks carry several roofs side by side, so they read as a row of houses. Flat on purpose: the three roofs Orin walks on, the three small houses around the south yard, the outer walls and gate towers, and the blocks that look like walls (the alley fillers, both blocks north of the back lane, and the one south of the royal avenue at x 108 to 144).
- **Decoration doors:** the dark red doors in `Visual_Deco_Doors` show where a closed house has its front door. They never open and have no collider or marker. Give each one a proper closed door later, and keep it easy to tell apart from the real doors.
- Houses stand on the height of their street. Where the street behind is higher, the house simply continues down: no floating houses.
- Closed doors and windows are part of the house model. No collider except the house's box.
- Between a lower and a higher level (for example the Echo square at 0 m and the ladder lane at 9 m) build a retaining wall of heavy stone.

### Outer walls

**Already built, with the gate, both towers, colliders and a far version:** `soulslike assets/World/Castle_gate_walls.blend`. In your file choose **File > Append**, open that file and take the objects from `Town - Visual`, `Town - Colliders` and `Town - Far`. Move them into your `Visual`, `Colliders` and `Far`. They already stand in the right place, so don't move or scale them, and don't build these walls again. They use about 20,000 of your 150,000 triangles. The west wall runs on to the mountains on both sides (y −116 to 116).

The game shows these walls already (`castle_walls` in `Game/maps/v2.js`). Take `"castle_walls"` out of `ready` when the town and the castle are listed there, otherwise every wall stands there twice.

| Wall | x | y | Top at |
| :--- | :--- | :--- | :--- |
| West wall, north of the gate | 0 to 18 | 4.5 to 48 | 27 m |
| West wall, south of the gate | 0 to 18 | −42 to −4.5 | 27 m |
| Gate towers, north and south | −4 to 18 | 4.5 to 18 and −18 to −4.5 | 33 m |
| South wall | 18 to 174 | −42 to −36 | 27 m |
| North wall of the lower town | 18 to 48 | 42 to 48 | 27 m |
| East wall of the market | 168 to 174 | −36 to 45 | 27 m |
| Upper town, west | 60 to 66 | 48 to 96 | 36 m |
| Upper town, north | 66 to 174 | 90 to 96 | 36 m |
| Upper town, east | 168 to 174 | 69 to 90 | 36 m |
| Approach, south and north side | 168 to 228 | 45 to 51 and 69 to 75 | 36 m |

The wall seen from the forest (x = 0) needs battlements and both towers. It is the first thing the player sees of the castle.

### Lower town, 0 m

- **Gate passage:** 14 m high, round arch, the broken gate wing leans against the north wall. Dark, with light at the end.
- **Gate square:** the three overturned carts close the main street completely. Make them look like a barricade, with a box collider behind them, 5 m high, over the full width y −6 to 6.
- **North alley:** 6 m wide, tight and high. One guard hides behind its corner, so don't put a lamp there.
- **Echo square:** a quiet square with a dry well and a tree. From the Memory Echo the player should notice **both** shortcuts: the ledge with the folded ladder (east side, x 72, 9 m up) and the tower door (north side).
- **Ladder wall:** flat and vertical at **x = 72**, from 0 to 9 m, y 25 to 29 (rungs stand 0.3 m in front of it, with 2 × 2 m flat floor above and below). No windows or beams there. The town's ladder (`LADDER_TOWN_T1`) starts folded and is drawn by the game unless modelled in `Ladders` (it may optionally include a second object with `part` = `folded` for its raised state).
- **House beside the ladder ledge** (x 72 to 84, y 30 to 48, 17 m to the eaves): one house, not a retaining wall. The front (y 30 to 36) has one wide pitched roof over its full 12 m, ridge from north to south, gable to the ledge. The narrow back part (x 78 to 84) has its own lower roof.
- **Main street:** 12 m wide, the straight line to the market. The balcony (4.5 m up, y 4 to 6) hangs over the street on its north side. It has a railing of 1.1 m, so the crossbow guard can shoot over it.
- **Balcony house:** one room below, stairs T2, one room above with a door to the balcony. The upper floor covers x 73.5 to 79.5. Above the stairs it is open.
- **South yard:** a small storage yard behind the houses. The Crossbow lies in the far corner beside crates.

### Stair tower T3

The drawing shows one turn around the walls, which would be too steep. **Build two and a quarter turns instead:** nine short flights, each 3 m long and 2 m high (8 steps), with a flat 3 × 3 m landing in every corner.

- Inside measure 9 × 9 m, stairs 3 m wide along the walls, the middle 3 × 3 m is an open shaft with a railing or a solid pillar.
- The bottom door is in the south wall, at the west end. Flight 1 starts behind it and goes north. Then clockwise: north side to the east, east side to the south, south side to the west, and so on.
- The last flight ends in the northwest corner at 18 m. A flat platform leads from there to the top door in the middle of the north wall.
- Between two turns there are 8 m, so there is always enough room above Orin's head.
- Two Smith Shards lie on the ground floor under flight 2, behind the pillar, out of sight of the door. Keep that corner free.
- The top door opens only from outside (the upper town). It gets a marker, no model.

### Market, 9 m

- **Market square:** 48 × 42 m. The 9 m statue of the first king stands in the middle, on a base with steps. The readable Memory is at its south side.
- Six stalls and two wagons stand around it as cover. Keep a free ring of 6 m around the statue, and the two patrol lines (x 112 and x 152.5) free.
- **Stairs T1** (main street) and **T4** (east side) are 12 m wide and grand. Stone railings at the sides.
- **Ladder lane:** a dead end above the Echo square. South of the ledge lies an open terrace (y 18 to 24). The west edge has **no railing** on purpose: whoever steps off falls 9 m.
- **Storehouse:** one room, 5 m high, shelves, sacks and barrels.
- **Tavern:** tables, a bar, a fireplace. Stairs T5 in the west: first flight north along the west wall, a landing at 13.5 m, second flight back south to the roof. **The roof is open above the second flight** (x 113 to 116, y 37.5 to 43.5). Put a railing around the hole on the roof, open at the south end, where Orin steps out.
- **Roofs:** the three roofs at 18 m are flat terraces with low walls (1.1 m) on the street side. Planks 2 m wide join them, with a low wall (1.1 m) on both sides of each plank, because Orin can't climb back out of the lower roofs beside them. The roof passage leads north to the avenue, and east over an open terrace to the street above T4.
- **House of the set table:** the player looks down from its roof at the balcony (13.5 m, 4.5 m lower) and drops onto it. Leave a gap in the roof's low wall there (x 133 to 137). From the balcony a door leads into the upper room.
  - **Upper room:** a table set for a family dinner that nobody ate: plates, cups, candles, five chairs. The Echo of the Abandoned glows beside it. This room deserves the most love in the whole town.
  - Stairs T6 go down to the ground floor. The front door opens only from inside.
- **Corner house roof:** the Knight Greatsword lies at the far end.

### Upper town, 18 m

- Better houses: pale stone, taller windows, banners in dark red.
- **Street above T4** ends at the gate court. The **closed gate** (12 × 12 m) stands at x 168. Build 3 m of solid wall on both sides of it (y 51 to 54 and 66 to 69). The grand stairs must be visible through its bars.
- **Royal avenue:** 12 × 72 m, straight, with lamp posts and trees in pots along the sides. Keep the two patrol lines y 57 and y 63 free.
- **Guardhouse:** weapon racks, a table, beds. The lever stands at the northwest wall.
- **Tower yard:** in front of the guardhouse, with the top door of T3 in its south side.
- **Back lane:** 6 m wide, quiet. The walled garden on its north side holds the Tower Shield, on a stone bench under a dead tree.

### Approach and Geron's arena

- Two guards wait in the approach court. After the grand stairs T7 (18 × 18 m) come 24 m of nothing: no enemies, no props, only wind. High walls on both sides.
- **Arena:** a regular octagon under the open sky, 54 m from wall to wall. Eight walls, each 22.4 m wide and 18 m high. Build one wall and turn it by 45° steps. A square pillar covers every corner.

| Side | What is there |
| :--- | :--- |
| West | Opening 6 × 6 m with the fog gate |
| East | Castle gate, 12 m wide and 24 m high. The wall rises to 27 m around it. Closed for ever |
| South | Opening 6 × 6 m, the Undercroft door |
| North and the four diagonals | Plain wall with a royal guard statue in front, 9 m high |

- **Fountain:** import `C05 · Fountain of the four springs` and put its centre exactly at **255, 60**, standing on 27 m. Don't scale it. Geron's cutscene depends on it.
- The floor is flat royal paving. **Nothing else stands on it**, not even small stones with colliders.

---

## 4. Pieces to make

Make each piece once and copy it with `Alt+D`.

| Piece | Notes |
| :--- | :--- |
| 6 house models, 12 to 18 m | Start from the `C02` and `C05` houses. Under 1,200 triangles each |
| Royal wall (6 m), battlement, tower | Also for the approach |
| Retaining wall (6 × 9 m) | Between the levels |
| Large stair, 12 m wide | T1 and T4. T7 is the same, 18 m wide |
| Small stair, 3 m wide | T2, T5, T6. A second one for T3 |
| Arena wall, corner pillar, royal guard statue (one model, 5 times) | The final arena in the Lower Kingdom uses the wall and pillar too |
| Statue of the first king | Crown, no face you could recognise, hands on a sword |
| Closed castle gate, 12 × 24 m | Heavy wood and iron |
| Lamp post, wall lamp, railing, plank, balcony | |
| Stalls, wagons, crates, barrels, sacks | From the current map |
| Set table with dishes and chairs, tavern furniture, beds, weapon rack | New, or CC0 models |

---

## 5. All positions

You don't have to type any of this: the `start` command puts everything into your file. Use the tables to look things up. They come from `tools/blender/map_areas.json`.

### Floors

| Place | x | y | Size | Floor height | Free height *(outside: at least this high in the walls or open sky)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Gate passage | 0 to 18 | -4.5 to 4.5 | 18 × 9 m | 0 m | 14 m |
| Gate square | 18 to 42 | -12 to 12 | 24 × 24 m | 0 m | 27 m |
| North alley, first part | 24 to 30 | 12 to 30 | 6 × 18 m | 0 m | 27 m |
| North alley, second part | 30 to 48 | 24 to 30 | 18 × 6 m | 0 m | 27 m |
| Echo square | 48 to 72 | 18 to 36 | 24 × 18 m | 0 m | 27 m |
| Echo street | 54 to 60 | 6 to 18 | 6 × 12 m | 0 m | 27 m |
| Main street | 42 to 90 | -6 to 6 | 48 × 12 m | 0 m | 27 m |
| Yard passage | 66 to 72 | -12 to -6 | 6 × 6 m | 0 m | 27 m |
| South yard | 60 to 78 | -30 to -12 | 18 × 18 m | 0 m | 27 m |
| Balcony house, ground floor | 73.5 to 82.5 | 7.5 to 16.5 | 9 × 9 m | 0 m | 4.2 m |
| Balcony house, upper floor | 73.5 to 79.5 | 7.5 to 16.5 | 6 × 9 m | 4.5 m | 4 m |
| Balcony | 75 to 81 | 4 to 6 | 6 × 2 m | 4.5 m | 6 m |
| Stair tower, ground floor | 67.5 to 76.5 | 37.5 to 46.5 | 9 × 9 m | 0 m | 4 m |
| Ledge above the ladder | 72 to 78 | 24 to 30 | 6 × 6 m | 9 m | 18 m |
| Terrace beside the ladder ledge | 72 to 84 | 18 to 24 | 12 × 6 m | 9 m | 18 m |
| Ladder lane | 78 to 108 | 24 to 30 | 30 × 6 m | 9 m | 18 m |
| Market square | 108 to 156 | -6 to 36 | 48 × 42 m | 9 m | 27 m |
| Foot of stairs T4 | 156 to 168 | 6 to 18 | 12 × 12 m | 9 m | 27 m |
| Storehouse | 121.5 to 130.5 | -22.5 to -7.5 | 9 × 15 m | 9 m | 5 m |
| Tavern | 109.5 to 124.5 | 37.5 to 46.5 | 15 × 9 m | 9 m | 4.2 m |
| House of the set table, ground floor | 130.5 to 139.5 | 37.5 to 46.5 | 9 × 9 m | 9 m | 4.2 m |
| House of the set table, upper floor | 130.5 to 136.5 | 37.5 to 46.5 | 6 × 9 m | 13.5 m | 4.2 m |
| Balcony at 13.5 m | 132 to 138 | 33 to 36 | 6 × 3 m | 13.5 m | 10 m |
| Tavern roof, west | 108 to 113 | 36 to 48 | 5 × 12 m | 18 m | 10 m |
| Tavern roof, east | 116 to 126 | 36 to 48 | 10 × 12 m | 18 m | 10 m |
| Tavern roof, south strip | 113 to 116 | 36 to 37.5 | 3 × 1.5 m | 18 m | 10 m |
| Tavern roof, north strip | 113 to 116 | 43.5 to 48 | 3 × 4.5 m | 18 m | 10 m |
| Roof of the house of the set table | 129 to 141 | 36 to 48 | 12 × 12 m | 18 m | 10 m |
| Corner house roof | 144 to 156 | 36 to 48 | 12 × 12 m | 18 m | 10 m |
| Plank 1 | 125.5 to 129.5 | 41 to 43 | 4 × 2 m | 18 m | 10 m |
| Plank 2 | 140.5 to 144.5 | 41 to 43 | 4 × 2 m | 18 m | 10 m |
| Roof passage | 144 to 150 | 48 to 54 | 6 × 6 m | 18 m | 10 m |
| Terrace between the roofs and T4 | 150 to 156 | 48 to 54 | 6 × 6 m | 18 m | 18 m |
| Street above T4 | 156 to 168 | 36 to 54 | 12 × 18 m | 18 m | 18 m |
| Gate court | 156 to 168 | 54 to 66 | 12 × 12 m | 18 m | 18 m |
| Royal avenue | 84 to 156 | 54 to 66 | 72 × 12 m | 18 m | 18 m |
| Tower yard | 66 to 84 | 48 to 66 | 18 × 18 m | 18 m | 18 m |
| Guardhouse | 67.5 to 82.5 | 67.5 to 76.5 | 15 × 9 m | 18 m | 5 m |
| West passage | 84 to 90 | 66 to 84 | 6 × 18 m | 18 m | 18 m |
| East passage | 150 to 156 | 66 to 84 | 6 × 18 m | 18 m | 18 m |
| Back lane | 90 to 150 | 78 to 84 | 60 × 6 m | 18 m | 18 m |
| Walled garden | 114 to 126 | 84 to 90 | 12 × 6 m | 18 m | 18 m |
| Approach court | 168 to 186 | 51 to 69 | 18 × 18 m | 18 m | 18 m |
| Silent stretch | 204 to 228 | 51 to 69 | 24 × 18 m | 27 m | 18 m |
| Geron's arena * | 228 to 282 | 33 to 87 | 54 × 54 m | 27 m | 18 m |
| Stair tower, landing 1 | 67.5 to 70.5 | 43.5 to 46.5 | 3 × 3 m | 2 m | 4 m |
| Stair tower, landing 2 | 73.5 to 76.5 | 43.5 to 46.5 | 3 × 3 m | 4 m | 4 m |
| Stair tower, landing 3 | 73.5 to 76.5 | 37.5 to 40.5 | 3 × 3 m | 6 m | 4 m |
| Stair tower, landing 4 | 67.5 to 70.5 | 37.5 to 40.5 | 3 × 3 m | 8 m | 4 m |
| Stair tower, landing 5 | 67.5 to 70.5 | 43.5 to 46.5 | 3 × 3 m | 10 m | 4 m |
| Stair tower, landing 6 | 73.5 to 76.5 | 43.5 to 46.5 | 3 × 3 m | 12 m | 4 m |
| Stair tower, landing 7 | 73.5 to 76.5 | 37.5 to 40.5 | 3 × 3 m | 14 m | 4 m |
| Stair tower, landing 8 | 67.5 to 70.5 | 37.5 to 40.5 | 3 × 3 m | 16 m | 4 m |
| Stair tower, landing 9 | 67.5 to 70.5 | 43.5 to 46.5 | 3 × 3 m | 18 m | 4 m |
| Stair tower, floor behind the top door | 70.5 to 73.5 | 43.5 to 46.5 | 3 × 3 m | 18 m | 5 m |
| Balcony house door | 73.5 to 76.5 | 6 to 7.5 | 3 × 1.5 m | 0 m | 4 m |
| Door to the 4.5 m balcony | 76.5 to 79.5 | 6 to 7.5 | 3 × 1.5 m | 4.5 m | 3.5 m |
| Top of T2 | 79.5 to 82.5 | 7.5 to 9 | 3 × 1.5 m | 4.5 m | 4 m |
| Tower door, bottom | 67.5 to 70.5 | 36 to 37.5 | 3 × 1.5 m | 0 m | 4 m |
| Tower door, top | 70.5 to 73.5 | 46.5 to 48 | 3 × 1.5 m | 18 m | 4.5 m |
| Tavern door | 115.5 to 118.5 | 36 to 37.5 | 3 × 1.5 m | 9 m | 4.2 m |
| House of the set table door | 130.5 to 133.5 | 36 to 37.5 | 3 × 1.5 m | 9 m | 4 m |
| Balcony door at 13.5 m | 133.5 to 136.5 | 36 to 37.5 | 3 × 1.5 m | 13.5 m | 4 m |
| Top of T6 | 136.5 to 139.5 | 37.5 to 39 | 3 × 1.5 m | 13.5 m | 4.2 m |
| Storehouse door | 124.5 to 127.5 | -7.5 to -6 | 3 × 1.5 m | 9 m | 4.5 m |
| Guardhouse door | 73.5 to 76.5 | 66 to 67.5 | 3 × 1.5 m | 18 m | 4.5 m |
| Tavern, landing of T5 | 109.5 to 116 | 43.5 to 46.5 | 6.5 × 3 m | 13.5 m | 4.2 m |

\* Not a rectangle. The numbers are its outer limits; the exact outline is in the Blender guide.

### Stairs

| Stairs | x | y | Heights | Climbs towards | Steps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T1 | 90 to 108 | -6 to 6 | 0 to 9 m | east | 36 |
| T2 | 79.5 to 82.5 | 9 to 15 | 0 to 4.5 m | south | 18 |
| T3, flight 1 | 67.5 to 70.5 | 40.5 to 43.5 | 0 to 2 m | north | 8 |
| T3, flight 2 | 70.5 to 73.5 | 43.5 to 46.5 | 2 to 4 m | east | 8 |
| T3, flight 3 | 73.5 to 76.5 | 40.5 to 43.5 | 4 to 6 m | south | 8 |
| T3, flight 4 | 70.5 to 73.5 | 37.5 to 40.5 | 6 to 8 m | west | 8 |
| T3, flight 5 | 67.5 to 70.5 | 40.5 to 43.5 | 8 to 10 m | north | 8 |
| T3, flight 6 | 70.5 to 73.5 | 43.5 to 46.5 | 10 to 12 m | east | 8 |
| T3, flight 7 | 73.5 to 76.5 | 40.5 to 43.5 | 12 to 14 m | south | 8 |
| T3, flight 8 | 70.5 to 73.5 | 37.5 to 40.5 | 14 to 16 m | west | 8 |
| T3, flight 9 | 67.5 to 70.5 | 40.5 to 43.5 | 16 to 18 m | north | 8 |
| T4 | 156 to 168 | 18 to 36 | 9 to 18 m | north | 36 |
| T5, first flight | 109.5 to 112.5 | 37.5 to 43.5 | 9 to 13.5 m | north | 18 |
| T5, second flight | 113 to 116 | 37.5 to 43.5 | 13.5 to 18 m | south | 18 |
| T6 | 136.8 to 139.5 | 39 to 45 | 9 to 13.5 m | south | 18 |
| T7 | 186 to 204 | 51 to 69 | 18 to 27 m | east | 36 |

### Openings, doors and gates

Leave these spaces free, exactly this size.

| Opening | x | y | Floor height | Height of the opening |
| :--- | :--- | :--- | :--- | :--- |
| Connection 1, castle gate | 0 to 18 | -4.5 to 4.5 | 0 m | 14 m |
| Balcony house door | 73.5 to 76.5 | 6 to 7.5 | 0 m | 4 m |
| Door to the 4.5 m balcony | 76.5 to 79.5 | 6 to 7.5 | 4.5 m | 3.5 m |
| Tower door, bottom | 67.5 to 70.5 | 35 to 38 | 0 m | 4.5 m |
| Tower door, top (one way) | 70.5 to 73.5 | 46 to 49 | 18 m | 4.5 m |
| Tavern door | 115.5 to 118.5 | 35 to 38 | 9 m | 4.5 m |
| House of the set table door | 130.5 to 133.5 | 36 to 37.5 | 9 m | 4 m |
| Balcony door at 13.5 m | 133.5 to 136.5 | 35 to 38 | 13.5 m | 4 m |
| Storehouse door | 124.5 to 127.5 | -8 to -5 | 9 m | 4.5 m |
| Guardhouse door | 73.5 to 76.5 | 65 to 68 | 18 m | 4.5 m |
| Closed gate, 12 m | 167.5 to 168.5 | 54 to 66 | 18 m | 12 m |
| Fog gate | 225 to 228.5 | 57 to 63 | 27 m | 6 m |
| Undercroft door (Connection 2) | 252 to 258 | 30 to 33.5 | 27 m | 6 m |
| Castle gate, never opens | 282 to 285 | 54 to 66 | 27 m | 24 m |

### Big pieces

Their position and rough size. Shown as wire boxes in the guide.

| Piece | Centre x, y | Size | Stands on | Height |
| :--- | :--- | :--- | :--- | :--- |
| Overturned carts | 45.1, 0 | 5.7 × 12 m | 0 m | 2.5 m |
| Dry well | 65.3, 23.2 | 2.4 × 2.4 m | 0 m | 1.1 m |
| Statue of the first king | 132, 15 | 4.4 × 4.4 m | 9 m | 9 m |
| Market stall 1 | 142, 28 | 5 × 3 m | 9 m | 3 m |
| Market stall 2 | 149.5, 24 | 3 × 5 m | 9 m | 3 m |
| Market stall 3 | 149, 3 | 5 × 3 m | 9 m | 3 m |
| Market stall 4 | 139, -2.5 | 5 × 3 m | 9 m | 3 m |
| Market stall 5 | 120, -2.8 | 5 × 2.5 m | 9 m | 3 m |
| Market stall 6 | 113, 33.8 | 5 × 2.5 m | 9 m | 3 m |
| Wagon 1 | 126, 22.8 | 4 × 2.5 m | 9 m | 2.5 m |
| Wagon 2 | 143.5, 18 | 3 × 4 m | 9 m | 2.5 m |
| Fountain | 255, 60 | 5.2 × 5.2 m | 27 m | 2.6 m |
| Royal guard statue, north | 255, 85 | 2.8 × 2.8 m | 27 m | 9 m |
| Royal guard statue, north-east | 272.8, 77.8 | 2.8 × 2.8 m | 27 m | 9 m |
| Royal guard statue, north-west | 237.2, 77.8 | 2.8 × 2.8 m | 27 m | 9 m |
| Royal guard statue, south-east | 272.8, 42.2 | 2.8 × 2.8 m | 27 m | 9 m |
| Royal guard statue, south-west | 237.2, 42.2 | 2.8 × 2.8 m | 27 m | 9 m |
| Corner pillar 1 | 283.3, 71.8 | 2.5 × 2.5 m | 27 m | 20 m |
| Corner pillar 2 | 266.8, 88.3 | 2.5 × 2.5 m | 27 m | 20 m |
| Corner pillar 3 | 243.3, 88.3 | 2.5 × 2.5 m | 27 m | 20 m |
| Corner pillar 4 | 226.8, 71.8 | 2.5 × 2.5 m | 27 m | 20 m |
| Corner pillar 5 | 226.8, 48.3 | 2.5 × 2.5 m | 27 m | 20 m |
| Corner pillar 6 | 243.3, 31.8 | 2.5 × 2.5 m | 27 m | 20 m |
| Corner pillar 7 | 266.8, 31.8 | 2.5 × 2.5 m | 27 m | 20 m |
| Corner pillar 8 | 283.3, 48.3 | 2.5 × 2.5 m | 27 m | 20 m |
| Low wall on the street above T4 | 155.8, 42 | 0.3 × 12 m | 18 m | 1.1 m |
| Low wall on the tower yard | 81, 47.9 | 6 × 0.3 m | 18 m | 1.1 m |

### Enemies (29 and the boss)

| Marker | Who | x, y, z | Looks | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ENEMY_STD_T_01` | Guard Knight | 24, 8, 0 | east | Gate square. Walks a patrol |
| `ENEMY_STD_T_02` | Guard Knight | 36, -8.6, 0 | west | Gate square. Walks a patrol |
| `ENEMY_STD_T_03` | Guard Knight | 27, 17, 0 | north | Back turned to Orin |
| `ENEMY_STD_T_04` | Guard Knight | 33.2, 25.4, 0 | west | Hides behind the corner of the alley |
| `ENEMY_STD_T_05` | Guard Knight | 63, -2.4, 0 | west | Main street |
| `ENEMY_STD_T_06` | Guard Knight | 72.5, 2.6, 0 | west | Main street |
| `ENEMY_STD_T_07` | Guard Knight | 84.5, -2.4, 0 | west | Main street |
| `ENEMY_STD_T_08` | Guard, crossbow | 78, 5, 4.5 | west | On the balcony, 4.5 m up |
| `ENEMY_STD_T_09` | Guard Knight | 73, -18, 0 | north | South yard |
| `ENEMY_STD_T_10` | Guard Knight | 137, 12, 9 | west | Middle of the market |
| `ENEMY_STD_T_11` | Guard Knight | 139.4, 15.6, 9 | west | Middle of the market |
| `ENEMY_STD_T_12` | Guard Knight | 136.4, 19.2, 9 | west | Middle of the market |
| `ENEMY_STD_T_13` | Guard Knight | 112, 20, 9 | south | Market patrol, west side. Walks a patrol |
| `ENEMY_STD_T_14` | Guard Knight | 152.5, 14, 9 | south | Market patrol, east side. Walks a patrol |
| `ENEMY_STD_T_15` | Guard Knight | 91, 27, 9 | east | Ladder lane |
| `ENEMY_STD_T_16` | Guard Knight | 122.5, 39, 9 | south | Inside the tavern |
| `ENEMY_STD_T_17` | Guard, crossbow | 133, 45.4, 18 | west | On the roof of the house of the set table |
| `ENEMY_STD_T_18` | Guard, crossbow | 150, 39, 18 | west | On the roof of the corner house |
| `ENEMY_STD_T_19` | Guard Knight | 126, -18, 9 | north | Inside the storehouse |
| `ENEMY_STD_T_20` | Guard Knight | 159, 9, 9 | west | Foot of stairs T4 |
| `ENEMY_STD_T_21` | Guard Knight | 165, 9, 9 | west | Foot of stairs T4 |
| `ENEMY_STD_T_22` | Guard Knight | 122, 57, 18 | east | Marches along the avenue. Walks a patrol |
| `ENEMY_STD_T_23` | Guard Knight | 122, 63, 18 | east | Marches along the avenue. Walks a patrol |
| `ENEMY_STD_T_24` | Guard, crossbow | 86, 57.6, 18 | east | West end, shoots along the avenue |
| `ENEMY_ELITE_T_01` | Veteran Guard | 79.5, 74, 18 | south | Inside the guardhouse |
| `ENEMY_STD_T_25` | Guard Knight | 138, 81, 18 | east | Back lane |
| `ENEMY_ELITE_T_02` | Veteran Guard | 116.6, 82, 18 | east | Back lane, guards the Tower Shield |
| `ENEMY_STD_T_26` | Guard Knight | 178, 55.5, 18 | west | In front of the grand stairs |
| `ENEMY_STD_T_27` | Guard Knight | 178, 64.5, 18 | west | In front of the grand stairs |
| `BOSS_GERON` | Geron | 261.1, 59.6, 27 | west | Same spot as in the MVP |

### Items, places, gates and levers

| Marker | x, y, z | Looks | What |
| :--- | :--- | :--- | :--- |
| `CONNECTION_1` | 0, 0, 0 | east | Forest / Kingdom Town |
| `REST_ECHO_SQUARE` | 57, 30, 0 | south | Memory Echo. Both shortcuts end here |
| `ITEM_T_01` | 65, -27, 0 |  | Crossbow, 6 bolts. South yard |
| `ITEM_T_02` | 72.7, 45.6, 0 |  | Smith Shard x2. Hidden under the stairs of T3 |
| `LADDER_TOWN_T1` | 71.7, 27, 0 | east | 9 m ladder, shortcut 1. The marker is on the LOWER floor, 0.30 m in front of the wall |
| `MEMORY_C02_01` | 132, 10.8, 9 | south | Readable: A Merchant's Memory. At the foot of the statue |
| `ITEM_T_03` | 129, -21, 9 |  | Smith Shard x2. Inside the storehouse |
| `ITEM_T_04` | 153.6, 45.6, 18 |  | Knight Greatsword. Corner house roof, end of the roofs |
| `ECHO_ABANDONED` | 133.6, 40, 13.5 |  | Echo of the Abandoned. Upper floor of the house of the set table, beside the table |
| `DOOR_SET_TABLE` | 132, 36.8, 9 | south | 3 × 4 m. Opens only from inside (north) |
| `ITEM_T_05` | 120, 87, 18 |  | Tower Shield. Walled garden |
| `LEVER_T` | 70, 75, 18 | north | Opens: `GATE_T`. Guardhouse. The face is the way Orin looks while pulling |
| `GATE_T` | 168, 60, 18 | west | 12 × 12 m. Closed gate with bars. Opened by LEVER_T |
| `DOOR_T3` | 72, 48, 18 | north | 3 × 4.5 m. Opens only from outside (north). Shortcut 2 |
| `FOG_GATE_C05` | 227, 60, 27 | west | 6 × 6 m |
| `WATER_C05_FOUNTAIN` | 255, 60, 27.7 |  | Water surface of the old fountain, 0.67 m above the floor |
| `REST_MEMORY_ECHO_C05` | 259.7, 65.6, 27 | south | Memory Echo, appears after Geron |
| `GATE_UNDERCROFT` | 255, 32, 27 | north | 6 × 6 m. Opens when Geron falls |
| `GATE_CASTLE_WEST` | 282, 60, 27 | west | 12 × 24 m. Never opens |
| `CONNECTION_2` | 255, 33, 27 | south | Kingdom Town / Castle |

---

## 6. Self-check for this area

- [ ] From the Echo square I can see the folded ladder's ledge and the tower door.
- [ ] No gap between two houses, anywhere.
- [ ] I can walk T3 from the bottom to the top without bumping my head.
- [ ] From the roof I can see the balcony of the house of the set table, and the drop lands on it.
- [ ] The carts can't be passed or climbed.
- [ ] The grand stairs are visible through the closed gate's opening.
- [ ] The fountain's centre is at 255, 60 and nothing else stands on the arena floor.

**Messages of the check that are planned here** (explain them in your note, don't fix them): "Open edge" at the gate passage (Connection 1) and in Geron's arena at the Undercroft door (Connection 2). Everything else should be closed, except the drop at the ladder ledge, which the check doesn't mention.
