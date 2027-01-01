# Lower Kingdom: building sheet

Part of the [soulslike-map-builder](../SKILL.md) skill. Read [map_building_guide.md](./map_building_guide.md) first. It explains the tools, the work order, colliders, markers, limits and handing in. This sheet only holds what is special about this area.

- **Name in the commands:** `lower`
- **Drawings:** [whole area, every floor and the route](./images/map_lower_kingdom.png), [Alcoves](./images/map_lower_kingdom_alcoves.png), [Sealed Wing](./images/map_lower_kingdom_prison.png), [Broken Archive and stairs L7](./images/map_lower_kingdom_archive.png), or [in Figma](https://www.figma.com/design/E3LtJbvByf4pu1b5JGH2DZ/?node-id=372-660) if you have access
- All numbers are metres. x = east, y = north. Heights count from the bridge (0 m).

A drowned library of Memories, 60 m below the castle. Three levers open the way to the King. 18 enemies and the King, 9 Smith Shards, 2 Memory Echoes, 1 Reminiscence Echo, 3 shortcuts.

> **New layout since January 1, 2027.** This sheet replaces the one from December 30 (Guard Hall, 48 × 72 m gallery, arena at −33 m). Only the lift is where it was. If you already built the old one:
>
> 1. Get the newest `development`.
> 2. Run `start lower` with a **new file name**, for example `../map_work/lower_v2.blend`. The command never overwrites a file, and the old guide and markers don't fit any more.
> 3. Append your finished models and materials from the old file (`File > Append`): walls, pillars, lamps, shelves, the arena. Don't copy old colliders or markers.

---

## 1. How it should feel

**Dark, cold and blue, like the Academy of Raya Lucaria in Elden Ring.** A huge old school of bookcases, arches, iron chandeliers and crystal light, abandoned and full of Memories. Use it for the mood only and never copy its models, textures or symbols.

It is still the same kingdom: the stone, the iron and the oversized rooms are those of the **castle's inside** above. What changes is the light.

| | Like the castle's inside | Only here |
| :--- | :--- | :--- |
| **Stone** | Old, worn, muted, a little damp. Dark enough that it nearly disappears away from a lamp | Cooler: blue-grey slate instead of warm grey |
| **Shapes** | Pointed arches, ribbed vaults, heavy columns. Everything 1.2 to 1.4 times larger than people need | Bookcases up to the balconies, domes, a hanging astrolabe |
| **Metal** | Matte, dark wrought iron: lamps, chandeliers, railings, bars | Crystals in the lamps instead of flames |
| **Light** | Strong pools of light with real darkness between them | The pools are pale blue. Ceilings stay black |
| **Air** | Dust in the light, echo, silence | Cold blue haze, dripping water, Memories drifting everywhere |

**Rules for light**

1. **Blue leads.** Every lamp on the player's way is a pale blue crystal (`blue`).
2. **Warm is rare.** Orange lanterns (`warm`) hang at the lift landing. After that there are only a few candles: at the two Memory Echoes, on two reading desks, in two study booths of the Archive and beside Lever 3. They show where somebody was, or where it is safe.
3. **Violet only in the Sealed Wing** and its Warden's rooms. It is the sick, wrong place.
4. **No fire, no torches, no moon, no windows to the outside.** You are 60 m underground. The pale opening in the final dome is a glow, not a sky.
5. Put light where Orin should go, and leave the rest dark. Dark doesn't mean invisible: Orin must always see the next step and the edge of a drop.

**Many floating Memories.** Small pale blue lights drift through the whole area, most of all in the Alcoves and the gallery. **You don't model them.** The `MEMORIES_L_…` markers say where the game puts them, how many and how high (Section 6). Keep those places open, so that nothing large hangs in them.

- They get rarer where it gets sadder: many in the gallery and the Alcoves, almost none in the prison, and along the long stair they drift down toward the King.
- You do build the places that hold Memories: shelves with faint glowing books and glass vessels, empty cradles under the rotunda's dome. Use a weak blue Emission for them, not extra lamps.

**From order to ruin.** The rotunda is clean and solemn, the gallery rich, the Alcoves beautiful, the Sealed Wing cruel, the Archive destroyed. The last hall is empty.

---

## 2. Where it touches other areas

**Connection 3, the lift, at 363, 60, −33.** Exactly 60 m under the castle's lift. You build the shaft from the ceiling of the landing (3 m) down to it: a hole of 5.2 × 5.2 m in the ceiling, x 360.4 to 365.6, y 57.4 to 62.6. The castle builds the shaft above 3 m. Nothing else touches another area.

The highest rooms (the Archive at −19.5 m, its rafters at −12 m) lie north of the castle, so nothing is above them.

---

## 3. The way through

The numbers are the ones in the drawing.

**To lever 1 (east)**

1. Lift landing (−33 m), down the entrance stairs to −37.5 m.
2. **Rotunda** with the first Memory Echo.
3. **Gallery**, floor 1. The great door with three dark lamps stands in the north, the West gate is out of reach on the balcony above. East door.
4. **West Hall**, floor 1, and the **Alcoves**, floor 1. Three Smith Shards in the north. Through the annex up to the balcony at −33 m.
5. Along the balcony, up the north stair to −28.5 m.
6. West Hall, floor 2. Orin opens `DOOR_L_HALL`, the **first shortcut**, back to the gallery.
7. Up the hall stairs to −24 m.
8. Over the **void bridge**, then up the tower to −19.5 m.
9. Around the top ring to West Hall, floor 3: **lever 1** opens the West gate.

**To lever 2 (west, below)**

10. Kick down `LADDER_HALL`, the **second shortcut**, through the shortcut door, and around the balcony to the West gate. Optional (C): down stairs L2 to rest.
11. **Sealed Wing**, upper tier. Lever 2 is in sight behind bars. South, over bridge 1, north along the west walkway.
12. Down to the middle tier, over bridge 2 back to the east, and around the broken walkway through two cells with a hole in the wall between them.
13. Down into the **pit**. Three Smith Shards lie in a cage.
14. Up the **Warden's stairs** to **lever 2**. It opens the Archive gate and the bars beside it. Optional (A): drop through the broken grate to the Echo of the Unforgiven. The cell's door opens from inside, back to the middle tier.

**To lever 3 (west, above)**

15. Out through the bars and the West gate, up stairs L1b to floor 3, through the **Archive gate**.
16. Zigzag around the two fallen shelves, through the sunken lane.
17. Past the Shield Knight, up stairs L6 to **lever 3**. It opens the great door. Optional (B): up `LADDER_RAFTERS`, over the **rafters** and the narrow beam to the doorway high above the entrance, and down stairs L7 to the **Echo Room** with the second Memory Echo. Its door opens only from inside, into the gallery beside the great door: the **third shortcut**.

**To the King**

18. Back out of the Archive, down L1b and L1 to floor 1, or by B.
19. Through the **great door**, down the long stair to −46.5 m. Two elites.
20. Fog gate, **final arena**.

**Three rules the building must keep**

- Nobody reaches the Echo Room without the rafters, and its door never opens from the gallery. Otherwise lever 3 can be skipped.
- Nobody steps from the rafters onto lever 3's ledge. They hang 3 m above it and end 4 m before it.
- Nobody reaches the far side of the void at −24 m except over the bridge.

---

## 4. Place by place

### In general

- Nobody sees this area from outside, so build **only the insides**. The space between two rooms on the plan is the thickness of the wall. In a few places it is only 0.5 m, for example around the Warden's Chamber.
- **Slabs** between two floors are at most 0.5 m thick, 1 m where nobody walks below.
- **Ceilings** need a collider only where the room is lower than 10 m.
- **Railings** (1.1 m, with collider) at every edge above 6 m, except where this sheet plans a jump. Thin iron, so that the player can look down.
- **Collider floors with holes** (balconies, rings, walkways) are already made of several plain pieces by the `start` command. Leave them like that.

### Lift landing and entrance stairs

- Landing: 18 × 18 m, 36 m high. Four old orange lanterns in the corners. The lift stops in the middle, **on** the floor, so the floor has no hole here.
- It narrows to 6 m, then 18 steps lead down under a barrel vault 9 m high. The light changes from orange to blue along the way.
- **Cross-fork** at the foot: a small octagon with a barred side hall on both sides. They can't be entered. A little blue light far inside is enough.

### Rotunda

- Round, 34 m wide, with a dome 34 m high. The first Memory Echo stands in the southwest. Safe.
- **The middle 26 m are flat and completely empty.** A low rim or a darker ring of floor, at most 0.15 m high, marks the edge. Columns and benches stand only outside of it.
- An inlaid pattern in the floor. Empty iron cradles for Memories hang from the dome, high above.
- The openings in the south and north are exactly 6 × 6 m.

### Gallery, the centre

- 48 × 56 m, 36 m high, three floors: −37.5, −28.5 and −19.5 m. The largest room, and the one that should look most like a great old library.
- **Floors 2 and 3** are balconies around an open middle. Both have a **gap of 12 m in front of the great door** (x 357 to 369), because the door is 18 m high.
- **Sunken floor** in the middle, 18 × 27 m, 0.75 m lower, with three steps in the south and north. Its east and west edges are 0.75 m high, too high to step up, so leave them plain. A Mother's Memory floats here.
- **Astrolabe:** a large iron and brass model of the sky, 8.6 m wide, hanging over the sunken floor at the height of floor 3 on four chains. Centre 363, 164. It may turn very slowly later, so make it one separate object with its origin in its centre.
- **Eight bookcases** on floor 1, 4 × 9 m and 8 m high, with books on all sides. Copy one model.
- **Stairs:** L1 and L2 climb south from floor 1 to floor 2, L1b and L2b climb north from floor 2 to floor 3. All 4.5 m wide, one model.
- **Great door** in the north wall, 9 × 18 m, two halves, not built by you. You build its frame and three large lamps above it, in one row.
- **West gate** (floor 2) and **Archive gate** (floor 3) in the west wall, **East door** (floor 1, an open arch) and the **shortcut door** (floor 2) in the east wall.
- **Door of the Echo Room** in the north wall at x 350, on floor 1. It should look firmly closed from here.

### West Hall (between gallery and Alcoves)

- 14 × 22 m, three floors of 9 m each. Reading room: desks, chairs, maps, a few candles.
- **Floor 2:** stairs along the north wall up to the Alcoves' bridge level. The door to the gallery opens from this side.
- **Floor 3:** a collapsed bookcase (3 × 10 m, 2.5 m high) hides lever 1 behind it. Its collider is as high as the model. Keep a path of at least 2 m on both sides.
- **Kick-down ladder:** it hangs on a **pier** on floor 2, x 394 to 397, y 150 to 152, 9 m high, which carries floor 3 above it. In front of it floor 3 has a hole of 3 × 2.5 m (y 152 to 154.5). Railing on the three other sides of the hole, none on the south side, where Orin kicks the ladder down.

### Alcoves (east)

- An octagon, 24 m wide, around an **open void** 10 m wide from −37.5 m to above floor 3. The most beautiful place of the area: a column of floating Memories fills the void.
- Small niches in the outer walls with shelves, glass vessels and faint blue light. They are at most 1 m deep, so they don't change the walkways.
- **Floors 1, 2 and 3** (−37.5, −28.5, −19.5 m): a full ring, about 7 m wide. Each ring is **blocked at one place** by a fallen shelf or rubble, at least 4 m high with collider, so the way around is clear: floor 1 in the east, floor 2 in the east, floor 3 in the north.
- **Balcony at −33 m:** 4 m wide, only along the east and north wall.
- **Bridge level at −24 m:** two landings, west and east. They are joined **only** by the void bridge, 3.6 m wide, with a railing. On floors 2 and 3 you see it from below and above.
- **Annex** in the southeast: a small store room with stairs up to the balcony.
- **North stair hall:** stairs from the balcony (−33 m) to floor 2.
- **Tower** in the northeast: stairs from the bridge level to floor 3.
- Headroom under the balcony and bridge level is 4 m. Keep lamps and beams out of it.

### Sealed Wing, the prison (west)

- Inspired by the Irithyll Dungeon of Dark Souls 3: three tiers of cells around one open shaft, 16 m wide. Wet stone, bars, violet light from below. Only a few dim Memories.
- **One cell model**, about 5 × 5 m, 4 m high, used for all tiers: most are closed, some have bent or open bars. Closed cells need no inside, only a dark back wall.
- **Upper tier (−28.5 m):** walkways 4 m wide, **bridge 1** in the south. The west walkway ends at y 163 in stairs 1. In the north, behind bars, lever 2 is in sight.
- **Middle tier (−33 m):** **bridge 2** in the north. The east walkway has fallen down between y 157 and 162. Two cells beside it stand open and have a hole of 2.4 m in the wall between them. That is the way. Remnant 8 waits inside.
- **Pit (−37.5 m):** two large cages, open in the north. Smith Shards in cage 2, a Remnant that lies still in cage 1. In the northwest an opening leads to the Warden's stairs.
- **The ceiling stays at −22.5 m or lower.** The Archive's sunken lane is right above it.
- From every tier the next one must be in sight.

### Warden's rooms (behind the prison's north wall)

- **Stairs** in two flights from the pit to −28.5 m.
- **Warden's Chamber:** lever 2 in the middle, a barred window to the prison beside it, and the **bars** (`GATE_L_BARS`, 4 m wide) that open together with the Archive gate.
- **Broken grate** in the floor, x 331 to 334.3, y 178 to 182, a planned drop of 4.5 m with no railing. The glow of the Echo below should be visible from the chamber.
- **Solitary cell** under it (−33 m): the Echo of the Unforgiven. Closed on all sides. `DOOR_CELL` opens only from inside, onto the middle tier.

### Broken Archive (above, northwest)

- 33 × 33 m, −19.5 m. A ruin: shelves thrown over, books everywhere, a broken roof frame. The air is full of Memories that lost their place.
- **Two fallen shelves**, 4 m thick like the bookcases of the gallery, 2.4 m high, 25 and 24 m long. They make the zigzag. Orin can't climb them: no books or boards lean against them like steps. Their collider is exactly as high as the model. Don't make it higher, because the rafters hang above and someone who falls would stand in the air.
- **Sunken lane** between them, 1.5 m deep, with six steps in the south and north.
- Six **study booths** in the north and south walls, each with a desk. Two have a candle.
- **Six metres of free floor** in front of stairs L6, where the Shield Knight fights.
- **Reading apse** in the west at −15 m with lever 3 and three Smith Shards, half a dome above it, its ceiling at −8 m. Railing at its edge.

### Rafters (−12 m)

- Real roof beams, 1.6 m wide and 0.4 m thick, 7.5 m above the floor. The way is a part of the broken frame, not a path of its own.
- **Ladder** on the north wall at x 309.8, 20 rungs, always there. At its top Orin steps off into a small **landing in the wall**, 5.5 × 2 m and 4 m high. From there he walks left onto beam A.
- **Main way**, a little lighter than the rest: beam A north, beam 2, the **narrow beam** (0.8 m wide, the only way across), the end of beam D, the ledge, the doorway. Colliders exactly as wide as the beams, no railings.
- All other beams can be walked on too, but end in the air. The short stumps in the walls are decoration.
- A fall costs nothing (7.5 m), only into the sunken lane about 17% health.
- The doorway is in sight from the Archive gate, high above it. A weak blue light in it makes players ask how to get there.

### Stairs L7 and Echo Room

- L7: two lanes side by side, four flights of 6.4 m each, 25.5 m down. Bare shaft, one lamp on each landing.
- **Echo Room:** 18 × 21 m, 7.5 m high, −37.5 m. **Copy the vaults and columns of the castle's undercroft**, three columns. Only the Memory Echo, its candles and a few Memories give light.
- A short passage leads to `DOOR_L_SHORTCUT`, which opens only from the Echo Room.

### Long stair

- 12 m wide and 36 m long between the walls, 36 steps down from −37.5 to −46.5 m, under a dark vault. Nearly empty: this is the quiet before the end.
- Buttresses at the walls, at most 1 m deep. The two elites wait on the lower landing, which stays empty.

### Final arena

- The same octagon as Geron's arena: 54 m from wall to wall, walls 18 m high, centre at **363, 258**, floor **−46.5 m**. Same wall and pillar models, in the stone of this area.
- **Dome** from the top of the walls (18 m) to 36 m, with stone ribs and a pale opening in the middle.
- **Round pool**, 18 m wide, centre 363, 258. **It must not change how anyone walks:** the collider floor stays flat at −46.5 m across the whole pool. In `Visual`, make the basin 0.15 m deep with a flat rim. The game draws the water.
- Four glowing memory shelves on the **diagonal** walls, flat against them, at most 1 m deep.
- Nothing else. The fight needs the whole floor, and the ending is filmed here.

---

## 5. Pieces to make

Make each piece once and copy it with `Alt+D`.

| Piece | Notes |
| :--- | :--- |
| Wall (6 × 9 m) with a pointed arch, and a plain one, stacked for all heights | For the whole area |
| Opening frame (6 × 6 m) | 9 m, 5 m and 4 m openings are scaled copies |
| Stair, 4.5 m wide, 9 m high, 36 steps | L1, L2, L1b and L2b |
| Stair, 4 to 6 m wide, 4.5 m high, 18 steps | Entrance, annex, north, hall, tower, prison, Warden and L6 |
| Stair, 4.5 m wide, 6.375 m high, 25 steps | L7, 4 times |
| Bookcase (4 × 9 × 8 m), and a fallen one | Gallery, Archive. From `VIS_L06_ArchiveShelves` |
| Iron railing (3 m), broken railing | |
| Balcony edge with brackets | Gallery, Alcoves, prison |
| Crystal lamp for walls, crystal chandelier, large door lamp, old orange lantern, candle group | |
| Cell front with bars, closed and bent open; cage | Prison, side halls, Warden's window |
| Roof beam (6 m), broken end, brace | Archive |
| Niche with shelf and glass vessels | Alcoves |
| Reading desk, chair, loose books in heaps | One model of a heap, turned differently |
| Astrolabe, empty cradle | New |
| Dome with ribs | Once for the rotunda, scaled for the arena |
| Vault and column | From the castle's undercroft. If they aren't ready, use plain blocks |
| Arena wall and pillar | From the town. If they aren't ready, use plain blocks |

**Materials:** blue-grey cut stone, rough broken stone, slate floor, dark timber, wrought iron, brass, faded blue cloth, books, blue crystal, glass. Use realistic textures, for example from Poly Haven, and the same stone as the castle in a cooler tone. 15 materials are enough for the whole area.

**Thin puddles** make the stone look wet and mirror the blue light: flat, transparent, in a neutral colour, with `puddle` in the name. Put them in the prison, the West Hall's floor 1 and on the lower landing, not in the arena.

---

## 6. All positions

You don't have to type any of this: the `start` command puts everything into your file. Use the tables to look things up. They come from `tools/blender/map_areas.json`.

### Floors

| Place | x | y | Floor height | Free height up to the ceiling |
| :--- | :--- | :--- | :--- | :--- |
| Lift landing | 354 to 372 | 51 to 69 | -33 m | 36 m |
| Vestibule * | 357 to 369 | 69 to 75 | -33 m | 12 m |
| Cross-fork * | 357 to 369 | 84 to 93 | -37.5 m | 12 m |
| South opening | 360 to 366 | 93 to 97 | -37.5 m | 6 m |
| Rotunda * | 346.15 to 379.85 | 96.15 to 129.85 | -37.5 m | 34 m |
| North opening | 360 to 366 | 129 to 133 | -37.5 m | 6 m |
| Gallery F1, west | 339 to 354 | 133 to 189 | -37.5 m | 36 m |
| Gallery F1, east | 372 to 387 | 133 to 189 | -37.5 m | 36 m |
| Gallery F1, south | 354 to 372 | 133 to 151 | -37.5 m | 36 m |
| Gallery F1, north | 354 to 372 | 178 to 189 | -37.5 m | 36 m |
| Gallery pit | 354 to 372 | 151 to 178 | -38.25 m | 36.75 m |
| Gallery F2, south * | 339 to 387 | 133 to 139 | -28.5 m | 8 m |
| Gallery F2, west | 339 to 345 | 139 to 183 | -28.5 m | 8 m |
| Gallery F2, east | 381 to 387 | 139 to 183 | -28.5 m | 8 m |
| Gallery F2, west bay | 345 to 347.5 | 158 to 166 | -28.5 m | 8 m |
| Gallery F2, east bay | 378.5 to 381 | 158 to 166 | -28.5 m | 8 m |
| Foot of L1b | 345 to 349.5 | 166 to 169 | -28.5 m | 8 m |
| Foot of L2b | 376.5 to 381 | 166 to 169 | -28.5 m | 8 m |
| Gallery F2, north-west | 339 to 357 | 183 to 189 | -28.5 m | 8 m |
| Gallery F2, north-east | 369 to 387 | 183 to 189 | -28.5 m | 8 m |
| Gallery F3, south | 339 to 387 | 133 to 137.5 | -19.5 m | 18 m |
| Gallery F3, west | 339 to 343.5 | 137.5 to 184.5 | -19.5 m | 18 m |
| Gallery F3, east | 382.5 to 387 | 137.5 to 184.5 | -19.5 m | 18 m |
| Top of L1b | 345 to 349.5 | 182 to 184.5 | -19.5 m | 18 m |
| Top of L2b | 376.5 to 381 | 182 to 184.5 | -19.5 m | 18 m |
| Gallery F3, north-west | 339 to 357 | 184.5 to 189 | -19.5 m | 18 m |
| Gallery F3, north-east | 369 to 387 | 184.5 to 189 | -19.5 m | 18 m |
| East corridor F1 | 387 to 393 | 158 to 164 | -37.5 m | 6 m |
| East corridor F2 | 387 to 393 | 158 to 164 | -28.5 m | 6 m |
| West Hall F1 | 393 to 407 | 150 to 172 | -37.5 m | 8 m |
| West Hall F2 | 393 to 407 | 150 to 172 | -28.5 m | 8 m |
| West Hall F3, south | 393 to 407 | 150 to 152 | -19.5 m | 8 m |
| West Hall F3, beside the ladder, west | 393 to 394 | 152 to 154.5 | -19.5 m | 8 m |
| West Hall F3, beside the ladder, east | 397 to 407 | 152 to 154.5 | -19.5 m | 8 m |
| West Hall F3 | 393 to 407 | 154.5 to 172 | -19.5 m | 8 m |
| Hall opening F1 | 407 to 408 | 156.5 to 165.5 | -37.5 m | 6 m |
| Hall opening F2 | 407 to 408 | 156.5 to 165.5 | -28.5 m | 4 m |
| Hall opening F3 | 407 to 408 | 156.5 to 165.5 | -19.5 m | 6 m |
| Alcoves F1 * | 408 to 432 | 149 to 173 | -37.5 m | 8 m |
| Alcoves ring F2, west * | 408 to 420 | 149 to 173 | -28.5 m | 8 m |
| Alcoves ring F2, east * | 420 to 432 | 149 to 173 | -28.5 m | 8 m |
| Alcoves ring F3, west * | 408 to 420 | 149 to 173 | -19.5 m | 12 m |
| Alcoves ring F3, east * | 420 to 432 | 149 to 173 | -19.5 m | 12 m |
| Annex F1 * | 427 to 440 | 140 to 156 | -37.5 m | 8.5 m |
| Annex door * | 426.57 to 430.46 | 149.54 to 153.42 | -37.5 m | 4 m |
| Annex landing * | 430.1 to 440 | 152 to 156 | -33 m | 4 m |
| Balcony passage * | 429.2 to 433.06 | 152.14 to 156.03 | -33 m | 3.5 m |
| Balcony * | 415.03 to 432 | 152.83 to 173 | -33 m | 4 m |
| North stair opening, lower | 415.3 to 418.8 | 173 to 174 | -33 m | 4 m |
| North stair hall | 412.5 to 428 | 174 to 183 | -33 m | 4 m |
| North stair hall, top * | 421.3 to 428 | 174 to 183 | -28.5 m | 4 m |
| North stair opening, upper | 421.3 to 425 | 173 to 174 | -28.5 m | 4 m |
| West landing, hall part | 404 to 407 | 156 to 171.5 | -24 m | 4 m |
| West landing, opening | 407 to 408 | 156.5 to 165.5 | -24 m | 4 m |
| West landing * | 408 to 415 | 156.03 to 165.97 | -24 m | 4 m |
| Void bridge | 415 to 425 | 159.2 to 162.8 | -24 m | 4 m |
| East landing * | 425 to 432 | 158.5 to 169.1 | -24 m | 4 m |
| Tower opening, lower * | 428.87 to 432.76 | 166.28 to 170.16 | -24 m | 3.5 m |
| Tower * | 429 to 440 | 164.5 to 178 | -24 m | 4 m |
| Tower top * | 429 to 440 | 165.6 to 178 | -19.5 m | 6 m |
| Tower opening, upper * | 428.87 to 432.76 | 166.28 to 170.16 | -19.5 m | 4 m |
| West gate opening | 335 to 339 | 160 to 166 | -28.5 m | 5 m |
| Prison upper, entrance | 330 to 335 | 160 to 166 | -28.5 m | 6 m |
| Prison upper, east walkway | 326 to 330 | 142 to 176 | -28.5 m | 6 m |
| Prison upper, west walkway | 306 to 310 | 142 to 163 | -28.5 m | 6 m |
| Prison bridge 1 | 310 to 326 | 143 to 147 | -28.5 m | 6 m |
| Prison upper, west cells | 301 to 306 | 142 to 163 | -28.5 m | 4 m |
| Prison upper, east cells, south | 330 to 335 | 142 to 160 | -28.5 m | 4 m |
| Prison upper, east cells, north | 330 to 335 | 166 to 176 | -28.5 m | 4 m |
| Foot of prison stairs 1 | 306 to 310 | 172 to 176 | -33 m | 4 m |
| Prison bridge 2 | 310 to 326 | 172 to 176 | -33 m | 4 m |
| Prison middle, east walkway, north | 326 to 330 | 162 to 176 | -33 m | 4 m |
| Prison middle, east walkway, south | 326 to 330 | 154 to 157 | -33 m | 4 m |
| Prison middle, two broken cells | 330 to 335 | 154 to 166 | -33 m | 4 m |
| Prison pit | 306 to 330 | 142 to 176 | -37.5 m | 15 m |
| Pit cells, west | 301 to 306 | 142 to 176 | -37.5 m | 4 m |
| Pit cells, east | 330 to 335 | 142 to 176 | -37.5 m | 4 m |
| Stairwell opening | 310.8 to 313.8 | 176 to 176.3 | -37.5 m | 3.5 m |
| Warden's stairwell, foot | 311 to 314 | 176.3 to 180 | -37.5 m | 8 m |
| Warden's stairwell, landing | 301 to 303.5 | 176.3 to 184 | -33 m | 9 m |
| Warden's stairwell, top | 311 to 314 | 180 to 184 | -28.5 m | 6 m |
| Warden's Chamber | 314 to 331 | 176 to 184 | -28.5 m | 6 m |
| Warden's Chamber, south of the grate | 331 to 334.3 | 176 to 178 | -28.5 m | 6 m |
| Warden's Chamber, north of the grate | 331 to 334.3 | 182 to 184 | -28.5 m | 6 m |
| Warden's Chamber, east of the grate | 334.3 to 335 | 176 to 184 | -28.5 m | 6 m |
| Solitary cell | 326 to 335 | 176.5 to 183.5 | -33 m | 4 m |
| Door of the solitary cell | 326.6 to 329.4 | 176 to 176.5 | -33 m | 3.5 m |
| Archive gate opening | 335 to 339 | 182 to 188 | -19.5 m | 6 m |
| Broken Archive, west | 302 to 319.5 | 161 to 194 | -19.5 m | 11.5 m |
| Broken Archive, east | 325.5 to 335 | 161 to 194 | -19.5 m | 11.5 m |
| Broken Archive, south | 319.5 to 325.5 | 161 to 166 | -19.5 m | 11.5 m |
| Broken Archive, north | 319.5 to 325.5 | 189 to 194 | -19.5 m | 11.5 m |
| Sunken lane | 319.5 to 325.5 | 166 to 189 | -21 m | 13 m |
| Study booth 1 | 311.3 to 315.8 | 194 to 196 | -19.5 m | 4 m |
| Study booth 2 | 320.3 to 324.8 | 194 to 196 | -19.5 m | 4 m |
| Study booth 3 | 328.3 to 332.8 | 194 to 196 | -19.5 m | 4 m |
| Study booth 4 | 311.3 to 315.8 | 159 to 161 | -19.5 m | 4 m |
| Study booth 5 | 320.3 to 324.8 | 159 to 161 | -19.5 m | 4 m |
| Study booth 6 | 328.3 to 332.8 | 159 to 161 | -19.5 m | 4 m |
| Reading apse * | 292 to 302 | 161 to 194 | -15 m | 7 m |
| Ladder niche | 305.5 to 311 | 194 to 196 | -12 m | 4 m |
| Beam A north | 306 to 307.6 | 182.7 to 194 | -12 m | 4 m |
| Beam 2 | 306 to 322.8 | 182.7 to 184.3 | -12 m | 4 m |
| Narrow beam * | 321.72 to 328.28 | 183.51 to 189.99 | -12 m | 4 m |
| Beam D north | 327.7 to 329.3 | 187.2 to 191 | -12 m | 4 m |
| Beam 1, west | 306 to 316.2 | 189.2 to 190.8 | -12 m | 4 m |
| Beam 1, east | 325.5 to 335 | 189.2 to 190.8 | -12 m | 4 m |
| Beam 3 | 312.7 to 321.8 | 176.2 to 177.8 | -12 m | 4 m |
| Beam 4 | 306 to 329.3 | 169.7 to 171.3 | -12 m | 4 m |
| Beam 5, west | 306 to 315 | 163.2 to 164.8 | -12 m | 4 m |
| Beam 5, east | 319 to 335 | 163.2 to 164.8 | -12 m | 4 m |
| Beam A south | 306 to 307.6 | 161 to 182.7 | -12 m | 4 m |
| Beam B, south | 312.7 to 314.3 | 161 to 171.3 | -12 m | 4 m |
| Beam B, north | 312.7 to 314.3 | 176.2 to 190.8 | -12 m | 4 m |
| Beam C | 320.2 to 321.8 | 163.2 to 176.2 | -12 m | 4 m |
| Beam D south | 327.7 to 329.3 | 169.7 to 176.5 | -12 m | 4 m |
| Ledge | 328 to 335 | 191 to 194 | -12 m | 4 m |
| Doorway to L7 | 333 to 335.7 | 194 to 197 | -12 m | 3.5 m |
| L7, top landing | 331 to 336 | 197 to 207 | -12 m | 6 m |
| L7, landing at -18.375 m | 307 to 312.4 | 197 to 207 | -18.375 m | 6 m |
| L7, landing at -24.75 m | 331 to 336 | 197 to 207 | -24.75 m | 6 m |
| L7, landing at -31.125 m | 307 to 312.4 | 197 to 207 | -31.125 m | 6 m |
| L7, foot | 331 to 336 | 197 to 201.5 | -37.5 m | 6 m |
| Echo Room | 336 to 354 | 194 to 215 | -37.5 m | 7.5 m |
| Echo Room door passage | 347.5 to 352.5 | 189 to 194 | -37.5 m | 5 m |
| Great door opening | 358.5 to 367.5 | 189 to 192 | -37.5 m | 18 m |
| Upper landing | 357 to 369 | 192 to 204 | -37.5 m | 27 m |
| Lower landing | 357 to 369 | 222 to 228 | -46.5 m | 36 m |
| Arena opening | 360 to 366 | 228 to 231 | -46.5 m | 6 m |
| Final arena * | 336 to 390 | 231 to 285 | -46.5 m | 18 m |

\* Not a plain rectangle. The numbers are its outer limits; the exact outline is in your Blender file.

### Stairs

| Stairs | x | y | Heights | Climbs towards | Steps |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Entrance stairs | 360 to 366 | 75 to 84 | -37.5 to -33 m | south | 18 |
| Pit steps, south | 357 to 369 | 151 to 153 | -38.25 to -37.5 m | south | 3 |
| Pit steps, north | 357 to 369 | 176 to 178 | -38.25 to -37.5 m | north | 3 |
| L1 | 345 to 349.5 | 138 to 152 | -37.5 to -28.5 m | south | 36 |
| L2 | 376.5 to 381 | 138 to 152 | -37.5 to -28.5 m | south | 36 |
| L1b | 345 to 349.5 | 169 to 182 | -28.5 to -19.5 m | north | 36 |
| L2b | 376.5 to 381 | 169 to 182 | -28.5 to -19.5 m | north | 36 |
| Annex stairs | 434 to 439 | 142 to 152 | -37.5 to -33 m | north | 18 |
| North stair | 416 to 424 | 176 to 181 | -33 to -28.5 m | east | 18 |
| Hall stairs | 395.5 to 404 | 168 to 171.5 | -28.5 to -24 m | east | 18 |
| Tower stairs | 434.5 to 439 | 167.5 to 175 | -24 to -19.5 m | north | 18 |
| Prison stairs 1 | 306 to 310 | 163 to 172 | -33 to -28.5 m | south | 18 |
| Prison stairs 2 | 326 to 330 | 145 to 154 | -37.5 to -33 m | north | 18 |
| Warden's stairs, lower | 303.5 to 311 | 176.3 to 179.8 | -37.5 to -33 m | west | 18 |
| Warden's stairs, upper | 303.5 to 311 | 180.2 to 183.7 | -33 to -28.5 m | east | 18 |
| Sunken lane steps, south | 319.5 to 325.5 | 166 to 169 | -21 to -19.5 m | south | 6 |
| Sunken lane steps, north | 319.5 to 325.5 | 186 to 189 | -21 to -19.5 m | north | 6 |
| L6 | 302 to 309.5 | 175.5 to 181 | -19.5 to -15 m | west | 18 |
| L7, flight 1 | 312.4 to 331 | 202.5 to 207 | -18.375 to -12 m | east | 25 |
| L7, flight 2 | 312.4 to 331 | 197 to 201.5 | -24.75 to -18.375 m | west | 25 |
| L7, flight 3 | 312.4 to 331 | 202.5 to 207 | -31.125 to -24.75 m | east | 25 |
| L7, flight 4 | 312.4 to 331 | 197 to 201.5 | -37.5 to -31.125 m | west | 25 |
| Long stair | 357 to 369 | 204 to 222 | -46.5 to -37.5 m | south | 36 |

### Openings, doors and gates

Leave these spaces free, exactly this size.

| Opening | x | y | Floor height | Height of the opening |
| :--- | :--- | :--- | :--- | :--- |
| Rotunda, south | 360 to 366 | 93 to 97 | -37.5 m | 6 m |
| Rotunda, north | 360 to 366 | 129 to 133 | -37.5 m | 6 m |
| East door, Floor 1 | 387 to 393 | 158 to 164 | -37.5 m | 6 m |
| Shortcut corridor, Floor 2 | 387 to 393 | 158 to 164 | -28.5 m | 6 m |
| West gate | 335 to 339 | 160 to 166 | -28.5 m | 5 m |
| Warden's bars | 326 to 330 | 175.7 to 176.3 | -28.5 m | 4 m |
| Door of the solitary cell | 326.6 to 329.4 | 176 to 176.5 | -33 m | 3.5 m |
| Broken grate | 331 to 334.3 | 178 to 182 | -29 m | 0.5 m |
| Archive gate | 335 to 339 | 182 to 188 | -19.5 m | 6 m |
| Doorway to L7 | 333 to 335.7 | 194 to 197 | -12 m | 3.5 m |
| Echo Room door | 347.5 to 352.5 | 189 to 194 | -37.5 m | 5 m |
| Great door | 358.5 to 367.5 | 189 to 192 | -37.5 m | 18 m |
| Fog gate | 360 to 366 | 228 to 231 | -46.5 m | 6 m |
| Barred side hall, west (only for looks) | 342 to 357 | 85.5 to 90.5 | -37.5 m | 5 m |
| Barred side hall, east (only for looks) | 369 to 384 | 85.5 to 90.5 | -37.5 m | 5 m |

### Big pieces

Their position and rough size. Shown as wire boxes in the guide.

| Piece | x | y | Stands on | Height |
| :--- | :--- | :--- | :--- | :--- |
| Bookcase 1 | 348 to 352 | 166 to 175 | -37.5 m | 8 m |
| Bookcase 2 | 348 to 352 | 177 to 186 | -37.5 m | 8 m |
| Bookcase 3 | 340.5 to 344.5 | 168 to 177 | -37.5 m | 8 m |
| Bookcase 4 | 340.5 to 344.5 | 179 to 188 | -37.5 m | 8 m |
| Bookcase 5 | 374 to 378 | 166 to 175 | -37.5 m | 8 m |
| Bookcase 6 | 374 to 378 | 177 to 186 | -37.5 m | 8 m |
| Bookcase 7 | 381.5 to 385.5 | 168 to 177 | -37.5 m | 8 m |
| Bookcase 8 | 381.5 to 385.5 | 179 to 188 | -37.5 m | 8 m |
| Ladder pier, West Hall F2 | 394 to 397 | 150 to 152 | -28.5 m | 9 m |
| Collapsed bookcase | 399 to 402 | 158 to 168 | -19.5 m | 2.5 m |
| Blocked ring F1 | 425 to 432 | 155.5 to 156.5 | -37.5 m | 4 m |
| Blocked ring F2 | 425 to 432 | 158 to 159 | -28.5 m | 4 m |
| Blocked ring F3 | 419.5 to 420.5 | 166 to 173 | -19.5 m | 4 m |
| Reading desk F1, 1 | 396 to 399 | 153 to 154.6 | -37.5 m | 1 m |
| Reading desk F1, 2 | 401 to 404 | 153 to 154.6 | -37.5 m | 1 m |
| Reading desk F1, 3 | 396 to 399 | 167.5 to 169.1 | -37.5 m | 1 m |
| Reading desk F1, 4 | 401 to 404 | 167.5 to 169.1 | -37.5 m | 1 m |
| Reading desk F2, 1 | 398 to 401 | 152 to 153.6 | -28.5 m | 1 m |
| Reading desk F2, 2 | 402 to 405 | 152 to 153.6 | -28.5 m | 1 m |
| Reading desk F2, 3 | 397 to 400 | 160.5 to 162.1 | -28.5 m | 1 m |
| Cell wall, pit west, y 148 | 301 to 306 | 147.85 to 148.15 | -37.5 m | 4 m |
| Cell wall, upper west, y 148 | 301 to 306 | 147.85 to 148.15 | -28.5 m | 4 m |
| Cell wall, pit west, y 154 | 301 to 306 | 153.85 to 154.15 | -37.5 m | 4 m |
| Cell wall, upper west, y 154 | 301 to 306 | 153.85 to 154.15 | -28.5 m | 4 m |
| Cell wall, pit west, y 160 | 301 to 306 | 159.85 to 160.15 | -37.5 m | 4 m |
| Cell wall, upper west, y 160 | 301 to 306 | 159.85 to 160.15 | -28.5 m | 4 m |
| Cell wall, pit west, y 166 | 301 to 306 | 165.85 to 166.15 | -37.5 m | 4 m |
| Cell wall, pit west, y 171 | 301 to 306 | 170.85 to 171.15 | -37.5 m | 4 m |
| Cell wall, pit east, y 148 | 330 to 335 | 147.85 to 148.15 | -37.5 m | 4 m |
| Cell wall, upper east, y 148 | 330 to 335 | 147.85 to 148.15 | -28.5 m | 4 m |
| Cell wall, pit east, y 154 | 330 to 335 | 153.85 to 154.15 | -37.5 m | 4 m |
| Cell wall, middle east, y 154 | 330 to 335 | 153.85 to 154.15 | -33 m | 4 m |
| Cell wall, upper east, y 154 | 330 to 335 | 153.85 to 154.15 | -28.5 m | 4 m |
| Cell wall, pit east, y 160 | 330 to 335 | 159.85 to 160.15 | -37.5 m | 4 m |
| Broken cell wall, west part | 330 to 331.3 | 159.85 to 160.15 | -33 m | 4 m |
| Broken cell wall, east part | 333.7 to 335 | 159.85 to 160.15 | -33 m | 4 m |
| Cell wall, upper east, y 160 | 330 to 335 | 159.85 to 160.15 | -28.5 m | 4 m |
| Cell wall, pit east, y 166 | 330 to 335 | 165.85 to 166.15 | -37.5 m | 4 m |
| Cell wall, middle east, y 166 | 330 to 335 | 165.85 to 166.15 | -33 m | 4 m |
| Cell wall, upper east, y 166 | 330 to 335 | 165.85 to 166.15 | -28.5 m | 4 m |
| Cell wall, pit east, y 171 | 330 to 335 | 170.85 to 171.15 | -37.5 m | 4 m |
| Cell wall, upper east, y 171 | 330 to 335 | 170.85 to 171.15 | -28.5 m | 4 m |
| Cage 1 (bars, open to the north) | 310 to 315 | 149 to 154 | -37.5 m | 3.5 m |
| Cage 2 (bars, open to the north) | 320 to 325 | 156 to 161 | -37.5 m | 3.5 m |
| Fallen shelf 1 | 325.5 to 329.5 | 161 to 186 | -19.5 m | 2.4 m |
| Fallen shelf 2 | 315.5 to 319.5 | 170 to 194 | -19.5 m | 2.4 m |
| Echo Room column 1 | 344.2 to 345.8 | 198.2 to 199.8 | -37.5 m | 7.5 m |
| Echo Room column 2 | 344.2 to 345.8 | 203.7 to 205.3 | -37.5 m | 7.5 m |
| Echo Room column 3 | 344.2 to 345.8 | 209.2 to 210.8 | -37.5 m | 7.5 m |
| Pool (flat, no collision wall) | 354 to 372 | 249 to 267 | -46.5 m | 0.2 m |

### Enemies (18 and the boss)

| Marker | Who | x, y, z | Looks | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ENEMY_STD_L_01` | Remnant | 351, 158, -37.5 | north | Gallery, beside the pit |
| `ENEMY_STD_L_02` | Remnant | 379.7, 171, -37.5 | south | Gallery, between the bookcases |
| `ENEMY_STD_L_03` | Remnant | 342, 157, -28.5 | south | West balcony, Floor 2 |
| `ENEMY_STD_L_04` | Remnant | 384.2, 148, -28.5 | north | East balcony, Floor 2 |
| `ENEMY_STD_L_05` | Remnant | 399, 157, -37.5 | west | West Hall, Floor 1. Fights together with the others of `l_hall_1` |
| `ENEMY_STD_L_06` | Remnant | 431.5, 172.5, -24 | west | Tower |
| `ENEMY_STD_L_07` | Remnant | 308, 155, -28.5 | south | Prison, upper tier |
| `ENEMY_STD_L_08` | Remnant | 333.6, 157.6, -33 | north | Hides in the broken cell |
| `ENEMY_STD_L_09` | Remnant | 312.5, 151.5, -37.5 | north | Cage 1. Lies still and gets up when Orin comes close |
| `ENEMY_STD_L_10` | Remnant | 332.3, 176, -19.5 | north | Archive, beside the entrance |
| `ENEMY_STD_L_11` | Remnant | 324, 174, -21 | north | In the sunken lane |
| `ENEMY_STD_L_12` | Remnant | 403.5, 165, -37.5 | west | West Hall, Floor 1. Fights together with the others of `l_hall_1` |
| `ENEMY_STD_L_13` | Remnant | 399.5, 157, -28.5 | east | West Hall, Floor 2. Fights together with the others of `l_hall_2` |
| `ENEMY_STD_L_14` | Remnant | 404, 155.5, -28.5 | east | West Hall, Floor 2. Fights together with the others of `l_hall_2` |
| `ENEMY_STD_L_15` | Remnant | 322, 167, -37.5 | south | Prison pit |
| `ENEMY_ELITE_L_01` | Shield Knight | 309.5, 186, -19.5 | east | Guards stairs L6 and the ladder |
| `ENEMY_ELITE_L_02` | Shield Knight | 360.3, 225, -46.5 | south | Guards the fog gate. Fights together with the others of `l_threshold`. Stays dead |
| `ENEMY_ELITE_L_03` | Greatsword Knight | 365.7, 225, -46.5 | south | Guards the fog gate. Fights together with the others of `l_threshold`. Stays dead |
| `BOSS_KING` | The King | 363, 273, -46.5 | south |  |

### Items, places, gates, levers and ladders

| Marker | x, y, z | Looks | What |
| :--- | :--- | :--- | :--- |
| `CONNECTION_3` | 363, 60, -33 | north | Castle / Lower Kingdom |
| `LIFT_ARRIVAL_L04` | 363, 60, -33 | north | Exactly 60 m under LIFT_L03_L04 |
| `LEVER_LIFT_CALL` | 368.6, 60, -33 | west | For `LIFT_L03_L04`. Calls the lift down |
| `REST_MEMORY_ECHO_L05` | 356, 121, -37.5 | south | First Memory Echo, Rotunda |
| `REST_ECHO_ROOM` | 349.5, 206.5, -37.5 | west | Second Memory Echo |
| `MEMORY_ECHO_L06` | 365.5, 164.5, -38.25 | south | Readable: A Mother's Memory. In the gallery's pit |
| `MEMORY_SEALED_WING` | 328, 172.5, -28.5 | south | Readable: A Widower's Memory. In front of the bars |
| `ECHO_UNFORGIVEN` | 332.4, 181.2, -33 |  | Echo of the Unforgiven. Solitary cell, under the broken grate |
| `LEVER_L_1` | 396.5, 166, -19.5 | west | Opens: `GATE_L_WEST`. Behind the collapsed bookcase |
| `GATE_L_WEST` | 337, 163, -28.5 | east | 6 × 5 m |
| `LEVER_L_2` | 322, 181.5, -28.5 | north | Opens: `GATE_L_ARCHIVE` and `GATE_L_BARS`. Opens both at once |
| `GATE_L_BARS` | 328, 176, -28.5 | south | 4 × 4 m. The Warden's bars. The way out after Lever 2 |
| `GATE_L_ARCHIVE` | 337, 185, -19.5 | east | 6 × 6 m |
| `LEVER_L_3` | 296.3, 178.6, -15 | west | Opens: `GATE_L_GREAT` |
| `GATE_L_GREAT` | 363, 190.5, -37.5 | south | 9 × 18 m. Great door, two halves |
| `DOOR_L_HALL` | 388.5, 161, -28.5 | east | 6 × 6 m. Opens only from: West Hall (east). Shortcut to the gallery |
| `DOOR_L_SHORTCUT` | 350, 191.5, -37.5 | north | 5 × 5 m. Opens only from: Echo Room (north). Leads into the gallery beside the great door |
| `DOOR_CELL` | 328, 176.25, -33 | north | 2.8 × 3.5 m. Opens only from: inside (north) |
| `LADDER_HALL` | 395.5, 152.3, -28.5 | south | 24 rungs, folded. 9 m ladder, kicked down from Floor 3. The marker is on the LOWER floor, 0.30 m in front of the pier |
| `LADDER_RAFTERS` | 309.8, 193.7, -19.5 | north | 20 rungs. 7.5 m ladder, always there. The marker is on the LOWER floor, 0.30 m in front of the wall. Orin gets off into the niche at -12 m |
| `ITEM_L_01` | 420, 171, -37.5 |  | Smith Shard x3. Alcoves, north side |
| `ITEM_L_02` | 322.5, 158.5, -37.5 |  | Smith Shard x3. Cage 2 |
| `ITEM_L_03` | 297, 186, -15 |  | Smith Shard x3. Reading apse |
| `FOG_GATE_G4` | 363, 229.5, -46.5 | south | 6 × 6 m |
| `ARENA_CENTRE` | 363, 258, -46.5 | south | Middle of the pool. Cutscenes are measured from here |
| `INTERACT_T03_FINAL_CHOICE` | 363, 258, -46.5 | east | Final choice, in the middle of the pool |
| `WATER_FINAL_POOL` | 363, 258, -46.4 |  | Radius 9 m |

### Floating Memories

Already in your file. Don't model them, see Section 1.

| Marker | Centre x, y, floor | How many | Distance from the centre | Height above that floor | What |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `MEMORIES_L_ROTUNDA` | 363, 113, -37.5 | 24 | 6 to 13 m | 4 to 14 m | Floating Memories, high under the dome |
| `MEMORIES_L_GALLERY` | 363, 161, -37.5 | 60 | 4 to 15 m | 4 to 26 m | Floating Memories, around the astrolabe on all three floors |
| `MEMORIES_L_ALCOVES` | 420, 161, -37.5 | 50 | 0.8 to 4.2 m | 2 to 23 m | Floating Memories, the densest column of the area |
| `MEMORIES_L_PRISON` | 318, 159, -37.5 | 8 | 2 to 6 m | 3 to 13 m | Only a few, dim and far apart |
| `MEMORIES_L_ARCHIVE` | 318.5, 177.5, -19.5 | 36 | 5 to 13 m | 3 to 10.5 m | Floating Memories, between the rafters too |
| `MEMORIES_L_ECHO_ROOM` | 345, 204.5, -37.5 | 10 | 3 to 7 m | 2 to 5.5 m | Floating Memories, near the Memory Echo |
| `MEMORIES_L_LONG_STAIR` | 363, 213, -46.5 | 16 | 1 to 5 m | 11 to 20 m | They drift toward the King |

### Planned lamps

The light markers are in your file already. Build a lamp model at each. You may move them by up to 1.5 m onto your wall or bracket.

| Marker | x, y, z | Colour | Notes |
| :--- | :--- | :--- | :--- |
| `LIGHT_L_WARM_1` | 355.4, 52.4, -30.6 | warm | Last orange lantern |
| `LIGHT_L_WARM_2` | 370.6, 52.4, -30.6 | warm | Last orange lantern |
| `LIGHT_L_WARM_3` | 355.4, 67.6, -30.6 | warm | Last orange lantern |
| `LIGHT_L_WARM_4` | 370.6, 67.6, -30.6 | warm | Last orange lantern |
| `LIGHT_L_WARM_5` | 353.8, 123.5, -35.8 | warm | Candles beside the first Memory Echo |
| `LIGHT_L_WARM_6` | 351.2, 209, -35.8 | warm | Candles beside the second Memory Echo |
| `LIGHT_L_WARM_7` | 397.5, 153.8, -36.2 | warm | Candles on a reading desk |
| `LIGHT_L_WARM_8` | 398.5, 161.3, -27.2 | warm | Candles on a reading desk |
| `LIGHT_L_WARM_9` | 294, 174, -13.6 | warm | Candles beside Lever 3 |
| `LIGHT_L_WARM_10` | 313.5, 195.3, -18 | warm | Candles in a study booth |
| `LIGHT_L_WARM_11` | 322.5, 159.7, -18 | warm | Candles in a study booth |
| `LIGHT_L_BLUE_1` | 360.6, 79.5, -31.5 | blue |  |
| `LIGHT_L_BLUE_2` | 365.4, 79.5, -31.5 | blue |  |
| `LIGHT_L_BLUE_3` | 357.6, 88, -34 | blue |  |
| `LIGHT_L_BLUE_4` | 368.4, 88, -34 | blue |  |
| `LIGHT_L_BLUE_5` | 347.5, 107, -33.5 | blue |  |
| `LIGHT_L_BLUE_6` | 378.5, 107, -33.5 | blue |  |
| `LIGHT_L_BLUE_7` | 347.5, 119, -33.5 | blue |  |
| `LIGHT_L_BLUE_8` | 378.5, 119, -33.5 | blue |  |
| `LIGHT_L_BLUE_9` | 356.5, 128, -33.5 | blue |  |
| `LIGHT_L_BLUE_10` | 369.5, 128, -33.5 | blue |  |
| `LIGHT_L_BLUE_11` | 340, 136, -34 | blue |  |
| `LIGHT_L_BLUE_12` | 386, 136, -34 | blue |  |
| `LIGHT_L_BLUE_13` | 340, 156, -34 | blue |  |
| `LIGHT_L_BLUE_14` | 386, 156, -34 | blue |  |
| `LIGHT_L_BLUE_15` | 353, 176.5, -34 | blue |  |
| `LIGHT_L_BLUE_16` | 373, 176.5, -34 | blue |  |
| `LIGHT_L_BLUE_17` | 356, 188.2, -34 | blue |  |
| `LIGHT_L_BLUE_18` | 370, 188.2, -34 | blue |  |
| `LIGHT_L_BLUE_19` | 340, 134, -25 | blue |  |
| `LIGHT_L_BLUE_20` | 386, 134, -25 | blue |  |
| `LIGHT_L_BLUE_21` | 340, 160, -25 | blue |  |
| `LIGHT_L_BLUE_22` | 386, 166, -25 | blue |  |
| `LIGHT_L_BLUE_23` | 346, 188, -25 | blue |  |
| `LIGHT_L_BLUE_24` | 380, 188, -25 | blue |  |
| `LIGHT_L_BLUE_25` | 340, 150, -16 | blue |  |
| `LIGHT_L_BLUE_26` | 386, 150, -16 | blue |  |
| `LIGHT_L_BLUE_27` | 346, 188.2, -16 | blue |  |
| `LIGHT_L_BLUE_28` | 380, 188.2, -16 | blue |  |
| `LIGHT_L_BLUE_29` | 390, 158.6, -34 | blue |  |
| `LIGHT_L_BLUE_30` | 394, 171, -34 | blue |  |
| `LIGHT_L_BLUE_31` | 406, 151, -34 | blue |  |
| `LIGHT_L_BLUE_32` | 394, 160, -25 | blue |  |
| `LIGHT_L_BLUE_33` | 406, 171, -25.5 | blue |  |
| `LIGHT_L_BLUE_34` | 406, 151, -16 | blue |  |
| `LIGHT_L_BLUE_35` | 394, 171, -16 | blue |  |
| `LIGHT_L_BLUE_36` | 410, 166, -34 | blue |  |
| `LIGHT_L_BLUE_37` | 424, 150.5, -34 | blue |  |
| `LIGHT_L_BLUE_38` | 410, 156, -25 | blue |  |
| `LIGHT_L_BLUE_39` | 424, 171.5, -25 | blue |  |
| `LIGHT_L_BLUE_40` | 430.8, 160, -30 | blue |  |
| `LIGHT_L_BLUE_41` | 418, 172, -30 | blue |  |
| `LIGHT_L_BLUE_42` | 410, 166, -16 | blue |  |
| `LIGHT_L_BLUE_43` | 430.8, 158, -16 | blue |  |
| `LIGHT_L_BLUE_44` | 417, 150.2, -16 | blue |  |
| `LIGHT_L_BLUE_45` | 439, 141, -34 | blue |  |
| `LIGHT_L_BLUE_46` | 439.2, 154, -30 | blue |  |
| `LIGHT_L_BLUE_47` | 414, 182, -30 | blue |  |
| `LIGHT_L_BLUE_48` | 427, 182, -25.5 | blue |  |
| `LIGHT_L_BLUE_49` | 439.2, 166, -21 | blue |  |
| `LIGHT_L_BLUE_50` | 430, 177, -16.5 | blue |  |
| `LIGHT_L_BLUE_51` | 334.5, 163, -24.5 | blue |  |
| `LIGHT_L_BLUE_52` | 315, 183.3, -25.5 | blue |  |
| `LIGHT_L_BLUE_53` | 303, 193, -16.5 | blue |  |
| `LIGHT_L_BLUE_54` | 334, 184.5, -16.5 | blue |  |
| `LIGHT_L_BLUE_55` | 334, 163, -16.5 | blue |  |
| `LIGHT_L_BLUE_56` | 303.5, 163, -16.5 | blue |  |
| `LIGHT_L_BLUE_57` | 317.5, 163, -16.5 | blue |  |
| `LIGHT_L_BLUE_58` | 295.5, 187.5, -12 | blue |  |
| `LIGHT_L_BLUE_59` | 334.3, 195.8, -9.5 | blue |  |
| `LIGHT_L_BLUE_60` | 335.3, 205, -9 | blue |  |
| `LIGHT_L_BLUE_61` | 307.6, 205, -15.5 | blue |  |
| `LIGHT_L_BLUE_62` | 335.3, 205, -21.8 | blue |  |
| `LIGHT_L_BLUE_63` | 307.6, 199, -28.2 | blue |  |
| `LIGHT_L_BLUE_64` | 335.3, 199.3, -34.6 | blue |  |
| `LIGHT_L_BLUE_65` | 337, 213, -34.5 | blue |  |
| `LIGHT_L_BLUE_66` | 357.8, 194, -34 | blue |  |
| `LIGHT_L_BLUE_67` | 368.2, 194, -34 | blue |  |
| `LIGHT_L_BLUE_68` | 357.8, 213, -38 | blue |  |
| `LIGHT_L_BLUE_69` | 368.2, 213, -38 | blue |  |
| `LIGHT_L_BLUE_70` | 357.8, 226, -43 | blue |  |
| `LIGHT_L_BLUE_71` | 368.2, 226, -43 | blue |  |
| `LIGHT_L_VIOLET_1` | 307, 144, -25.2 | violet |  |
| `LIGHT_L_VIOLET_2` | 327, 170, -25.2 | violet |  |
| `LIGHT_L_VIOLET_3` | 308, 174.5, -29.8 | violet |  |
| `LIGHT_L_VIOLET_4` | 329, 164, -29.8 | violet |  |
| `LIGHT_L_VIOLET_5` | 334, 156, -30 | violet |  |
| `LIGHT_L_VIOLET_6` | 307, 145, -34.3 | violet |  |
| `LIGHT_L_VIOLET_7` | 329, 172, -34.3 | violet |  |
| `LIGHT_L_VIOLET_8` | 307, 170, -34.3 | violet |  |
| `LIGHT_L_VIOLET_9` | 318, 159, -34.3 | violet |  |
| `LIGHT_L_VIOLET_10` | 302, 183, -29.6 | violet |  |
| `LIGHT_L_VIOLET_11` | 334, 179, -30 | violet |  |
| `LIGHT_L_DOOR_1` | 360, 188.2, -17.5 | blue | Lamp above the great door. Dark until lever 1 is pulled |
| `LIGHT_L_DOOR_2` | 363, 188.2, -17.5 | blue | Lamp above the great door. Dark until lever 2 is pulled |
| `LIGHT_L_DOOR_3` | 366, 188.2, -17.5 | blue | Lamp above the great door. Dark until lever 3 is pulled |

---

## 7. Self-check for this area

- [ ] The great door and its three lamps are visible from the south entrance of the gallery, past the astrolabe.
- [ ] The middle 26 m of the rotunda are flat and empty.
- [ ] At −24 m the void can only be crossed on the bridge.
- [ ] Lever 2 is visible from the prison's upper tier, but can only be reached from the pit.
- [ ] The prison's ceiling is at −22.5 m or lower.
- [ ] The solitary cell can only be entered through the grate above it.
- [ ] The fallen shelves can't be climbed, and the way around them is at least 5 m wide.
- [ ] I can walk the rafters from the ladder to the doorway, and can't jump from any beam onto lever 3's ledge.
- [ ] The Echo Room's door can't be opened from the gallery.
- [ ] The pool's collider is flat. I can walk straight through it.
- [ ] The arena's centre is at 363, 258, its floor is at −46.5 m and empty.
- [ ] Everything after the landing is blue. Warm light only at the planned candles, violet only in the Sealed Wing.
- [ ] Nothing large hangs where the `MEMORIES_L_…` markers put floating Memories.

**Messages of the check that are planned here** (explain them in your note, don't fix them): "Open edge" at a planned drop: the rafters and the ledge, the broken grate, the south side of the ladder hole.
