# Forest: building sheet

Part of the [soulslike-map-builder](../SKILL.md) skill. Read [map_building_guide.md](./map_building_guide.md) first. It explains the tools, the work order, colliders, markers, limits and handing in. This sheet only holds what is special about this area.

- **Name in the commands:** `forest`
- **Drawing:** [images/map_forest.png](./images/map_forest.png), or [in Figma](https://www.figma.com/design/E3LtJbvByf4pu1b5JGH2DZ/?node-id=274-2) if you have access
- **The plain blocks are built (December 31, 2026), and the layout changed while building.** This sheet and `map_areas.json` describe the built version. The drawing still shows the first design. Where they differ, the sheet wins.
- All numbers are metres. x = east, y = north. Heights count from the bridge (0 m).

One way down, from the hilltop at 63 m to the castle gate at 0 m. No shortcuts. 24 enemies, 5 Smith Shards (2 of them dropped by the Shield Knight), 2 Memory Echoes, 1 Reminiscence Echo.

**How it should feel:** Quiet, abandoned and a little sad, not scary. Late light on the hilltop, thick mist among the tall trees below, then the open field with the castle in full view. The forest is the only area without a grid and without right angles.

---

## 1. Where it touches other areas

**Connection 1, the castle gate, at 0, 0, 0.** Your bridge deck ends at x = 0, at height 0, 12 m wide. The gate, its towers and the castle wall are built in the town file. Don't build anything at x > 0.

---

## 2. The way through

1. **Hilltop trail (63 m).** Orin wakes beside an old boundary stone. A 6 m wide path leads east past three bandits. A fallen trunk narrows it to 3 m.
2. **Elite clearing (63 m).** Round, 36 × 30 m, two old gate pillars at the entrance. The Shield Knight is the first small boss. A fog gate closes the exit.
3. **Ruined camp (63 m).** 50 × 40 m, safe. Memory Echo, Spirit and blacksmith. From its east edge the player sees the whole journey: hillside, forest, bridge and castle.
4. **Hillside (56 to 9 m).** Broad meadows joined by three short, straight slopes, and an open hillside beside them that also leads down. One ladder down, then the last slope.
5. **Deep forest (9 to 0 m).** A loop around a wooded ridge, with tall trees and mist. The river always leads to the bridge.
6. **Field (0 m).** Open grass, first full view of the castle wall.
7. **Bridge start (0 m).** Second Memory Echo, no enemies within 25 m.
8. **Bridge (0 m).** 120 × 12 m, broken in the middle, over a ravine 40 m deep.

---

## 3. Place by place

### Ground: how to make it

1. The coloured guide shows the height everywhere, also on the slopes. Make the ground as one or a few meshes with squares of about 2 m on the paths and 4 to 6 m away from them.
2. **Shortcut:** copy the guide's slope and floor meshes into `Visual`, join them, and extend the edges outwards. They already have the right height.
3. Stay within **0.5 m** of the guide height on every path, and within 0.2 m around markers. Add small bumps (0.1 to 0.3 m), never holes.
4. The ground between the zones is yours: let the hillside fall naturally from one meadow to the next.
5. Make a lighter copy of the ground (4 m squares, **under 8,000 triangles**) as the collider. Name it exactly `COL_TERRAIN_F05`. It must not differ from the visible ground by more than 0.1 m on the paths.
6. Colour the ground with **one** material. The current map uses vertex colours (`M_Terrain_VertexColor`): grass, packed earth on the path, stone on the rock face.

### Closing the edges

**Changed on December 31: the finished forest has no invisible walls and no lighter ground.** Its ground, stones and trunks are their own colliders, so Orin touches exactly what he sees. Steep ledges (at least 72°), stacked rock blocks and deep drops close the edges instead of `COL_BANK_…` boxes. Most ledges are one plain, steep rock face with a soft, rounded edge. Big worn rock blocks (objects ending in `blocks`) stand mainly at the ravine beside the bridge and in a few short groups elsewhere, and some ledges have none. The forest's own water (`Forest water`) must stay slightly see-through as a whole (0.98): the game treats a fully solid material with a see-through picture as leaves and cuts holes in it. Only the forest does this, with its own limit of 140,000 collider triangles. The other areas keep simple shapes and 15,000. The rest of this section is the older plan.

Ground over 50° is slippery: Orin can't climb it, and he slides down with the full fall damage. The river in the ravine kills on touch, the shallow stream doesn't.

- Along both sides of every path: dense trees, rocks and fallen logs, at least 2.5 m high, so that it looks closed.
- Behind them: a row of plain invisible boxes, `COL_BANK_01` and so on, 1 m thick and 8 m high, following the outline of the guide floors, 0 to 2 m outside of it.
- **Three places stay open on purpose:**
  - the rock face east of the lower meadow and slope C (x −320 to −296, y −31 to 17), where a jump down to the last slope costs health,
  - the ladder ledge, only at the ladder,
  - from the ladder foot down to the wagon ledge, 4.5 m, which costs nothing.
- The check warns about an "open edge" at the rock face. Write "planned jump" in your note.

### 1. Hilltop trail

- The path is 6 m wide, packed earth, with forest on both sides. The boundary stone is 1.8 m high, old and leaning, with worn letters nobody can read.
- The fallen trunk blocks half of the path. The gap beside it stays 3 m wide.
- The large rock (4 m) hides a gap with a Smith Shard. The player must see a small path leading behind it.

### 2. Elite clearing

- Flat grass. **Keep the middle 28 × 22 m completely free.** Broken walls and the collapsed watch hut stand only at the edge.
- The exit bend starts in the southeast. The fog gate stands at −516, 8 and is 5 m wide: close the space on both sides of it with rocks or walls of at least 5 m height.

### 3. Ruined camp

- It was a stone building once, but **nobody can tell any more what it was**. No complete walls, no readable floor plan, no roof.
- All pieces are at most 1.5 m high. Only the broken arch (4 m) and the leaning wall (3.5 m) are taller.
- Spread 12 to 18 low stones and wall pieces. Keep a free circle of 6 m around the Memory Echo, the Spirit and the blacksmith.
- The blacksmith works in the shelter of the leaning wall: an anvil, a small forge, a tool rack.
- **The view:** from the low wall on the east side the player must see the hillside, the bridge and the castle. Trees below the camp stay **under 5 m** high there.
- **Broken steps** (`F1` in the drawing) from −463, 18.5 to −451, 24: 4 m wide, going down 7 m, from 63 to 56 m. Four or five crooked stone steps, with a smooth ramp in the ground collider.

### 4. Hillside

- This is a real hill, not a staircase of ledges. Meadows are 16 to 26 m wide and slope gently (7 to 9°). The three straight slopes are 10 m wide and 12° steep. All of them may be gentler where you find room for a longer way, but never steeper.
- Every meadow has bumps, rocks, logs and high grass, but a free fighting space of about 10 m.
- The straight slopes are packed earth with roots across the path.
- **Open hillside:** the hill between the broad meadow and the lower meadow can be walked everywhere, so players can go around three bandits (F_05 to F_07).
- **Meadow ledge:** a rock ledge of up to 8.8 m between the upper meadows and the hillside. Players can jump down without fall damage (it starts at 9 m) but not climb up. The way around is at its south end.
- **Bank south of the path:** 5.5 to 7 m of steep rock, lower at its east end. Players can't climb it.
- **Rock face:** a steep stone wall between the lower meadow and the last slope, 9 to 24 m high. Bare rock, clearly dangerous.
- **Ladder:** three square timber platforms stand in front of the natural rock, with their floor at 27 m and their feet at 18 m. Behind the ladder is a flat wall of boards at **x = −306**. The railing is open for about 2 m (y 22.9 to 25). The forest's forged iron ladder is already modelled in the `Ladders` collection (`marker` = `LADDER_FOREST_CLIFF`).
- **Wagon ledge** (13.5 m): a small shelf of rock with a refugee wagon, 4.5 m below the ladder foot. The wagon should be visible from the ladder foot. From the ledge the player gets back to the last slope: leave an easy drop or a slope on its south side.

### 5. Deep forest

- The thickest trees of the area, tall, with high trunks. Free paths of at least 4 m between them on the main route.
- **River:** about 7 m wide. It comes from a waterfall in the northwest and runs through the forest to the ravine at −120, −31. Its bed is cut, and its middle line is `GUIDE_STREAM` in the Guide collection.
- **Echo ledge (25 m):** beside the top of the waterfall, with the Echo of the Departed. Players see it from the ladder foot and reach it by a hidden climb that starts at the north end of the bandit camp.
- **Bandit camp** at −255, −20: camp fire, two bedrolls, crates. The crossbow bandit stands **on** the watch rock: its top is flat, 3 × 3 m, 3 m above the ground, and has a collider.
- The Kite Shield lies behind the camp fire.
- **Fallen giant tree:** lies across the eastern arm of the loop. The path and the river go under it. A Smith Shard lies under its roots.

### 6. Field

- Flat, open, knee-high grass, a few single trees at the edge. No cover except the overturned cart.
- The castle wall must be visible from the whole field.

### 7. Bridge start

- Calm place. The Memory Echo stands on the north side. Low, broken stone walls, some flowers.
- The stream falls into the ravine at −120, −31.

### 8. Bridge and ravine

- Deck 12 m wide, 1.5 m thick, old stone. Side walls 1.1 m high with their inner faces at y ±5.5 (with colliders), broken in a few places but **never open** except at the hole.
- **Broken middle:** on the north side the deck is missing from x −70 to −52, from the edge to y −1. **5 m remain on the south side.** The guide and the floor colliders already have this hole. Orin can fall through it, and that is planned.
- The barricade at x −45.5 leaves a gap of 2.5 m in the middle.
- Three pillars, 10 × 18 m, at x −90, −60 and −30, down to the river, with round arches between them.
- The ravine is only scenery: steep rock walls, bottom at −40 m, river 70 m wide. Falling in is deadly: the wall is sheer and the river has no collider.

---

## 4. Pieces to make

Make each piece once and copy it with `Alt+D`.

| Piece | Notes |
| :--- | :--- |
| 3 trees and 2 dead trees, under 1,500 triangles each | Make lighter versions of the trees we have. Copy them with `Alt+D`, turn each one, and scale them evenly between 80 and 120% |
| 3 rocks, 2 bushes, 1 fern, 1 grass tuft | From the current map |
| Ruin set: 4 stones, 2 wall ends, 1 pillar, 1 broken arch | New, at most 500 triangles each |
| Fallen log, giant tree with roots | New |
| Boundary stone, collapsed hut, leaning wall | New |
| Bridge: 1 deck piece (30 m), 1 side wall piece (6 m), 1 pillar, 1 arch | New, copied 3 to 4 times |
| Wagon, overturned cart, tents, crates | From the current map |
| Anvil, small forge, tool rack | New, or CC0 models |

---

## 5. All positions

You don't have to type any of this: the `start` command puts everything into your file. Use the tables to look things up. They come from `tools/blender/map_areas.json`.

### Floors

| Place | x | y | Size | Floor height | Free height *(outside: at least this high in the walls or open sky)* |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Start clearing * | -638 to -622 | -21 to -7 | 16 × 14 m | 63 m | 12 m |
| Hilltop trail * | -628.5 to -549 | -18.5 to 14.5 | 79.5 × 33 m | 63 m | 12 m |
| Shard pocket * | -582 to -570 | -13 to 1 | 12 × 14 m | 63 m | 12 m |
| Elite clearing * | -551 to -514.4 | -1 to 29 | 36.6 × 30 m | 63 m | 15 m |
| Exit bend * | -519.5 to -503.5 | -3 to 11 | 16 × 14 m | 63 m | 12 m |
| Ruined camp * | -509 to -457.5 | -20.5 to 20.5 | 51.5 × 41 m | 63 m | 15 m |
| Foot of the steps * | -452.5 to -443 | 17.5 to 24 | 9.5 × 6.5 m | 56 m | 12 m |
| Ladder ledge * | -327.5 to -306 | 15.4 to 36.4 | 21.5 × 21 m | 27 m | 12 m |
| Ladder foot * | -310.4 to -289.5 | 13 to 35.8 | 20.9 × 22.8 m | 18 m | 12 m |
| Wagon ledge | -289.5 to -281 | 15.5 to 29 | 8.5 × 13.5 m | 13.5 m | 12 m |
| Echo ledge * | -289 to -262 | 27.5 to 50.5 | 27 × 23 m | 25 m | 12 m |
| Field * | -199 to -119 | -36.5 to 28 | 80 × 64.5 m | 0 m | 15 m |
| Bridge deck, west | -120 to -70 | -6 to 6 | 50 × 12 m | 0 m | 15 m |
| Bridge deck, broken middle | -70 to -52 | -6 to -1 | 18 × 5 m | 0 m | 15 m |
| Bridge deck, east | -52 to 0 | -6 to 6 | 52 × 12 m | 0 m | 15 m |

\* Not a rectangle. The numbers are its outer limits; the exact outline is in the Blender guide.

### Slopes

| Place | x | y | From | To |
| :--- | :--- | :--- | :--- | :--- |
| Upper meadow | -453.5 to -421.5 | -23 to 21 | 56 m | 52 m |
| Straight slope A | -425.5 to -395 | -23 to -11 | 52 m | 48 m |
| Broad meadow | -448.5 to -365.7 | -17.6 to 40.5 | 56 m | 46.3 m |
| Open hillside | -401 to -322.5 | -9.8 to 42.7 | 42.3 m | 27 m |
| Lower hillside | -359.2 to -327.4 | -27 to -9 | 36.8 m | 33.1 m |
| Hillside bank | -353.7 to -328.6 | -40.5 to -25.5 | 40 m | 35.7 m |
| Middle meadow | -397 to -356.1 | -42 to -1 | 48 m | 44 m |
| Straight slope B | -367 to -336 | -47 to -31 | 44 m | 39 m |
| Lower meadow | -336 to -310 | -48.5 to -8 | 39 m | 33 m |
| Straight slope C | -328 to -315 | -8 to 21 | 33 m | 27 m |
| Last slope | -305.5 to -272.5 | -32.5 to 20.5 | 18 m | 9 m |
| Deep forest | -286 to -237 | -63 to 21 | 9 m | 6.6 m |
| Deep forest bend | -283 to -188.2 | -101 to -54 | 6.6 m | 3.4 m |
| Deep forest mouth | -218 to -188.5 | -62 to 20 | 3.4 m | 0 m |
| Echo climb | -266.6 to -240.7 | 5.2 to 47.9 | 8.3 m | 25 m |

### Openings, doors and gates

Leave these spaces free, exactly this size.

| Opening | x | y | Floor height | Height of the opening |
| :--- | :--- | :--- | :--- | :--- |
| Elite clearing exit (fog gate) | -517.5 to -514.5 | 5.5 to 10.5 | 63 m | 5 m |
| Castle gate (town file) | 0 to 18 | -4.5 to 4.5 | 0 m | 14 m |

### Big pieces

Their position and rough size. Shown as wire boxes in the guide.

| Piece | Centre x, y | Size | Stands on | Height |
| :--- | :--- | :--- | :--- | :--- |
| Boundary stone | -636, -13.8 | 1.2 × 0.5 m | 63 m | 1.8 m |
| Fallen trunk | -594.5, 5.2 | 4.5 × 1.4 m | 63 m | 1.4 m |
| Large rock | -578, -4.2 | 5 × 4.5 m | 63 m | 4 m |
| Gate pillar north | -551.5, 18 | 2 × 2 m | 63 m | 5 m |
| Gate pillar south | -550, 10 | 2 × 2 m | 63 m | 5 m |
| Watch hut wall | -535, 25.3 | 8 × 1.5 m | 63 m | 2 m |
| Watch hut corner | -538.5, 24 | 1 × 4 m | 63 m | 2.5 m |
| Broken arch, north leg | -506.5, 3.5 | 2 × 2 m | 63 m | 4 m |
| Broken arch, south leg | -506.5, -3.5 | 2 × 2 m | 63 m | 4 m |
| Leaning wall | -481, -15.3 | 10 × 1.5 m | 63 m | 3.5 m |
| Low cracked wall 1 | -458.5, 11.5 | 1 × 7 m | 63 m | 1 m |
| Low cracked wall 2 | -458.5, 0.5 | 1 × 9 m | 63 m | 1 m |
| Tent 1 | -490, 14 | 6 × 5 m | 63 m | 2.8 m |
| Tent 2 | -481.5, 15 | 6 × 5 m | 63 m | 2.8 m |
| Refugee wagon | -285.4, 21.8 | 4.5 × 3 m | 13.5 m | 2.6 m |
| Camp fire | -255, -20 | 2.5 × 2.5 m | 8.5 m | 0.5 m |
| Watch rock | -245, -18.7 | 6.5 × 6.5 m | 8.3 m | 3 m |
| Overturned cart | -161.5, -6 | 5 × 3 m | 0 m | 1.6 m |
| Barricade north | -45.5, 3 | 1 × 4 m | 0 m | 1.6 m |
| Barricade south | -45.5, -3.3 | 1 × 3.5 m | 0 m | 1.6 m |

### Enemies (24)

| Marker | Who | x, y, z | Looks | Notes |
| :--- | :--- | :--- | :--- | :--- |
| `ENEMY_STD_F_01` | Bandit, knife | -604.5, -5.5, 63 | east | Back turned to Orin: teaches the backstab |
| `ENEMY_STD_F_02` | Bandit, knife | -588.4, 5.2, 63 | west | Behind the fallen trunk, which narrows the path to 3 m |
| `ENEMY_STD_F_03` | Bandit, knife | -574.8, 1.2, 63 | west | Guards the gap |
| `ENEMY_ELITE_F_01` | Shield Knight | -524, 12, 63 | west | First small boss, with a health bar. Never comes back |
| `ENEMY_STD_F_04` | Bandit, knife | -438, -1.5, 54 | north | Upper meadow |
| `ENEMY_STD_F_05` | Bandit, knife | -381, -13, 46.7 | west | Middle meadow |
| `ENEMY_STD_F_06` | Bandit, knife | -371.5, -31.5, 44.8 | north | Hides behind the rock in the middle meadow |
| `ENEMY_STD_F_07` | Bandit, crossbow | -327, -37, 37.5 | west | Lower meadow, shoots along slope B |
| `ENEMY_STD_F_08` | Bandit, knife | -295, 20, 18 | west | Near the foot of the ladder |
| `ENEMY_STD_F_09` | Bandit, knife | -298, 2, 15 | north | Last slope |
| `ENEMY_STD_F_10` | Bandit, knife | -292, -14, 12.2 | north | Last slope |
| `ENEMY_STD_F_11` | Bandit, crossbow | -280, -24.5, 9.7 | north | Bottom of the last slope |
| `ENEMY_STD_F_12` | Bandit, knife | -259, -17, 8.6 | west | Bandit camp |
| `ENEMY_STD_F_13` | Bandit, knife | -251.4, -24, 8.4 | north | Bandit camp |
| `ENEMY_STD_F_14` | Bandit, crossbow | -245, -19, 11.3 | west | ON TOP of the 3 m watch rock |
| `ENEMY_STD_F_15` | Guard Knight | -225.7, -76.5, 4.7 | west | Carries a lantern. Walks a patrol |
| `ENEMY_STD_F_16` | Guard Knight | -212.2, -73.5, 4.1 | west | Walks with him. Walks a patrol |
| `ENEMY_STD_F_17` | Guard Knight | -175, 9.5, 0 | west | Patrols the north side of the field. Walks a patrol |
| `ENEMY_STD_F_18` | Guard Knight | -173.5, -10, 0 | west | Patrols the south side of the field. Walks a patrol |
| `ENEMY_STD_F_19` | Guard, crossbow | -156, -8, 0 | west | Behind the overturned cart |
| `ENEMY_STD_F_20` | Guard Knight | -96, 2.8, 0 | west | Side by side |
| `ENEMY_STD_F_21` | Guard Knight | -96, -2.8, 0 | west | Side by side |
| `ENEMY_STD_F_22` | Guard, crossbow | -42, 0, 0 | west | Behind the barricade |
| `ENEMY_ELITE_F_02` | Greatsword Knight | -14, 0, 0 | west | Guards the gate. Comes back after resting |

### Items, places, gates and levers

| Marker | x, y, z | Looks | What |
| :--- | :--- | :--- | :--- |
| `SPAWN_PLAYER` | -631, -14, 63 | east | Orin wakes here |
| `ITEM_F_01` | -576.5, -9.5, 63 |  | Smith Shard x1. In the gap behind the large rock |
| `FOG_GATE_F_ELITE` | -516, 8, 63 | west | 5 × 5 m. Closes the exit until the Shield Knight dies |
| `REST_MEMORY_ECHO_F05` | -485, 1, 63 | west | Memory Echo of the ruined camp |
| `NPC_SPIRIT_LEVELUP` | -481.5, 4.6, 63 | west | Spirit, 5 m from the Echo |
| `INTERACT_UPGRADE_BOOTH` | -481, -12, 63 | north | Blacksmith, under the leaning wall |
| `ITEM_F_02` | -481, -18, 63 |  | Smith Shard x1. Behind the leaning wall |
| `LADDER_FOREST_CLIFF` | -305.7, 24, 18 | west | 9 m ladder. The marker is on the LOWER floor, 0.30 m in front of the rock |
| `ECHO_DEPARTED` | -285.6, 34.6, 25 |  | Echo of the Departed. On the ledge beside the top of the waterfall |
| `ITEM_F_03` | -257, -27.5, 8.5 |  | Kite Shield (Bash). Behind the camp fire |
| `ITEM_F_04` | -216, -42.5, 2.2 |  | Smith Shard x1. Under the roots of the fallen giant tree |
| `MEMORY_1` | -130, -11, 0 | west | Readable: A Traveller's Memory |
| `REST_BRIDGE` | -127, 10, 0 | west | Memory Echo at the bridge. No enemies within 25 m |
| `CONNECTION_1` | 0, 0, 0 | east | Forest / Kingdom Town |

### Planned lamps

The light markers are in your file already. Build a lamp model at each. Add more where Section 11 of the guide asks for them.

| Marker | x, y, z | Colour | Notes |
| :--- | :--- | :--- | :--- |
| `LIGHT_F_CAMPFIRE` | -255, -20, 9.3 | fire | Bandit camp fire |

---

## 6. Self-check for this area

- [ ] From the camp's east edge I can see the bridge and the place of the castle gate.
- [ ] I tried to leave the path at 20 different places. The banks stop me everywhere.
- [ ] The straight way from the start to the gate is always wider than 3 m.
- [ ] The ladder wall is flat and nothing grows in front of it.
- [ ] No tree in the camp's view is taller than 5 m.
- [ ] The ground collider is one object named `COL_TERRAIN_F05`.

**Messages of the check that are planned here** (explain them in your note, don't fix them): "Open edge" at the rock face, around the ladder and the wagon ledge, and around the hole in the bridge deck.
