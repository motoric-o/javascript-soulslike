# Scripting the areas of the new map

- **Status:** APPROVED (January 1, 2027)
- **For:** Hans-Maulana (Kingdom Town and Geron's arena), GavMS (Castle), FerdinandBrian (Lower Kingdom). The lead has done the Forest, which is the example
- **Written:** December 31, 2026

## Goal and non-goals

Every area feels alive before its light is baked: real fire instead of solid flames, sounds that belong to a place, and every lever, gate, door, ladder and lift working.

**Why before the bake:** baked light is fixed. Anything that moves, burns or opens has to be known by then, and is left out of the bake.

Not part of this plan:
- New gate, lever or lift models. Scale the ones in `public/models/props/`.
- Enemies, items, bosses, fog gates and Memory Echoes. They stay in `MAP_LOADER_PLAN.md`.
- The old map (`?map=mvp`). It must look and work exactly as before.
- Baking. The lead bakes each area once it is scripted. The Forest is first.

## Who does what

| Who | What | By |
| :--- | :--- | :--- |
| GavMS | Phase 1: the shared code, once for everybody | Sunday, January 3 |
| Each builder | Phase 2: their own area | Wednesday, January 6 |
| Everybody | Phase 3: one check of the whole map | Thursday, January 7 |

This changes one thing in `MAP_LOADER_PLAN.md`: GavMS still writes the code of tasks 2.6 to 2.8, but **each builder fills in and tests the levers, gates and doors of their own area**. Its Task 3.3 (lamps) is already done, see below.

## Context

**Read first:** `Game/scenes/WorldMechanisms.js`, `Game/entities/Lever.js`, `ShortcutGate.js`, `OneWayDoor.js`, `Lift.js`, `Game/maps/v2.js`, `Game/vfx/MapFires.js`, `Game/audio/PlaceSounds.js`, and Section 13 of the handoff's `architecture_and_gotchas.md`.

### What already works by itself

You write no code for these. They come from your Blender file and markers.

| What | How to get it |
| :--- | :--- |
| Fire with embers, glow, flickering light and crackling | A `LIGHT_` marker with `color: fire`. Campfires and fireplaces also smoke |
| The right place and size of a fire | Model a simple solid flame whose material name ends in `fire` (the forest uses `Grey fire`), within 3 m of the marker. The game hides it and burns there instead |
| A big fire or a small one | The height of that solid flame. From 0.4 m it is a campfire or fireplace, below that a lantern or torch |
| Lamps without a flame | A marker with the colour `warm`, `blue`, `violet` or `moon` |
| Moving water, splashes and water footsteps | A transparent material with a texture and `water` in its name. The object's name decides the kind: `River…`, `Waterfall…`, `…foam…`, anything else is still water |
| Sound of rivers and waterfalls | The same names. **In `surface` areas only**, see Risks |
| Glowing coals, sparks and light in a forge | An object whose name starts with `Forge`, with a separate bed of coals lower than 0.3 m |
| Steam over a pot | `kettle` or `cooking pot` in the object's name, and `iron` or `metal` in the name of the pot's material |
| Falling leaves | An object whose name starts with `Tree`, unless the name has `dead`, `fir` or `pine` in it |
| Props that get see-through far away | Any object up to 8 m long, gone at 60 m plus 12 m for every metre of its length. Larger ones stay, and so does anything with `lamp`, `fire` or `forge` in its name. So don't join small props into one large object |
| Other things that get see-through far away | Floating memories and item orbs (gone at 42 m), Memory Echoes, NPCs and levers (gone at 65 m) |
| Enemies that get see-through far away | Every enemy except bosses: from 34 m, gone at 50 m from the camera |

### What to use for the rest

| Need | Use |
| :--- | :--- |
| A sound that belongs to a place | One entry in `KINDS` in `PlaceSounds.js`, and its spots in the `createPlaceSounds()` call in `WorldScene.js` |
| Particles that aren't fire | `createEmitter(scene, preset, position, overrides)` with a preset from `ParticlePresets.js`; add it to `scene.vfxEmitters` so it is cleaned up |
| Sounds of levers, gates, doors and the lift | Built into the classes. Their files are in `public/sounds/World/` |
| A one-time sound | An entry in `SOUND_BANK` in `SoundFX.js`, then `playSfx(name, { at })` |

## Engine changes

None.

---

# Phase 1: Shared code (GavMS)

**Status:** TODO

- [ ] **1.1 One file per area.** Add `Game/maps/areas/town.js`, `castle.js` and `lower.js`. Each exports one object with the lists `gates`, `levers`, `doors` and, for the castle, `lift`. `v2.js` joins them. This way three people never edit the same file.
  - A row has the same fields as the tables in `WorldMechanisms.js` today (`id`, `marker`, `kind`, `url`, `yaw`, `width`, `height`; levers also `type`, `opens`, `notice`), except that `opens` may be a list.
- [ ] **1.2 `createWorldMechanisms(scene, lists)`** builds what the lists say, including several one-way doors, and runs on the new map. The old map passes its own tables and must not change. Details: `MAP_LOADER_PLAN.md` Tasks 2.6 and 2.8.
- [ ] **1.3 Scaled gates.** `ShortcutGate` gets the optional `modelSize`, and `PORTCULLIS_RISE` grows with the height (Task 2.6).
- [ ] **1.4 A missing area is skipped.** Rows whose area isn't in `ready` are left out without an error, because the areas arrive on different days.
- [ ] **1.5 `goTo()` spots** beside every lever, gate and door (Task 2.9).

**Checks:** build passes. Old map: pull one lever, ride the lift, open the door between L08 and L07. New map: it loads with only the forest in `ready`.

**Stop here for the lead's review.**

---

# Phase 2: Your area (each builder)

**Status:** TODO
**Also read:** the marker table in your area's sheet, and `MAP_LOADER_PLAN.md` Task 2.6 for sizes and yaws. Use the yaws of the doors from there, not the markers' `rotationY`.

Do these for your area, in order:

- [ ] **2.1 Fires and lamps.** Give every lamp and fire a solid flame or lamp glass and a `LIGHT_` marker. Look at each one in the game.
- [ ] **2.2 Levers, gates, doors, lift.** Fill in your file from 1.1.
- [ ] **2.3 Keep moving things out of the map file.** Gates, doors, levers, ladders and the lift platform are never part of your exported visual or collider. An open gate would still have a wall in it, and the bake would paint its shadow on the floor.
- [ ] **2.4 Place sounds and other effects.** At least the ones in your list below. Prefer sounds the game already has.
- [ ] **2.5 Credits.** See the rule below. This counts for the second hand-in.

### Kingdom Town and Geron's arena (Hans-Maulana)

| Thing | What it does |
| :--- | :--- |
| `LEVER_T` → `GATE_T` | Portcullis, 12 × 12 m. Notice "A gate has opened somewhere" |
| `DOOR_T3` | Shortcut 2. Opens only from the north |
| `DOOR_SET_TABLE` | Opens only from the north |
| `LADDER_TOWN_T1` | Shortcut 1. Folded until kicked down from above. Works already, only test it |
| `GATE_CASTLE_WEST` | Never opens. Part of the walls, no code |
| Fountain | Its water and sound follow `WATER_C05_FOUNTAIN` already |
| Suggested effects | Torches at the gates, a fire in the tavern, chimney smoke, dust in the market |

### Castle (GavMS)

| Thing | What it does |
| :--- | :--- |
| `LEVER_C_LIFT` → `GATE_C_LOWER` and `GATE_C_UPPER` | Portcullises, 6 × 6 m, both at once |
| `LIFT_L03_L04` | 60 m down to `LIFT_ARRIVAL_L04`. Entrance on the west side |
| `LIGHT_C_FIREPLACE` | A large fire. Model a solid flame of about 1 m |
| `GATE_CASTLE_EAST` | Never opens. Part of the walls, no code |
| Suggested effects | Candles, dust in the great hall, a low wind in the lift shaft |

### Lower Kingdom (FerdinandBrian)

| Thing | What it does |
| :--- | :--- |
| `LEVER_L_1` → `GATE_L_WEST` | Portcullis, 6 × 5 m |
| `LEVER_L_2` → `GATE_L_ARCHIVE` and `GATE_L_BARS` | Portcullises, 6 × 6 m and 4 × 4 m, both at once |
| `LEVER_L_3` → `GATE_L_GREAT` | Great door, two halves, 9 × 18 m. In sight of the lever, so no notice |
| `LEVER_LIFT_CALL` | Calls the lift down. GavMS adds the lift, you test the lever |
| `DOOR_L_HALL` | Shortcut 1, from the West Hall to the gallery. Opens only from the east |
| `LADDER_HALL` | Shortcut 2. 24 rungs, folded until kicked down from above |
| `DOOR_L_SHORTCUT` | Shortcut 3, from the Echo Room to the gallery. Opens only from the north. If it opened from the gallery, lever 3 could be skipped |
| `DOOR_CELL` | Opens only from the north, from inside the cell |
| `LADDER_RAFTERS` | 20 rungs, always there. The only way up to the rafters |
| `MEMORIES_L_…` | Many floating Memories in seven places, see below |
| `LIGHT_L_DOOR_1` to `3` | Dark until their lever is pulled. Leave them always on for now, unless there is time |
| Suggested effects | Cool dust (`0xb8cde8`) through the whole height of the gallery, the Alcoves and the Archive. Dripping water in the prison, dust falling from the Archive's broken roof, a low hum near the void. No fire anywhere |

The mood is in the sheet, Section 1: dark and bluish like Raya Lucaria, with the stone, iron and darkness of the castle's inside.

- [ ] **Floating Memories.** The player should see small blue lights drifting in almost every room.
  - **New file:** `Game/vfx/FloatingMemories.js`, one class. It is made in `createWorldScene()` in `WorldScene.js`, updated and disposed like `scene.worldMemories`.
  - **Data:** every marker whose name starts with `MEMORIES_`. `memories` is how many, `inner` and `outer` are the distances from the marker to the sides in metres, `low` and `high` the heights above it. The marker stands in the middle of the room, on its lowest floor. No such marker means nothing is made, so the old map doesn't change.
  - **Look:** like the floating ones in `ArenaMemories.js`: a small glowing fragment with a few motes, slowly drifting around and up and down. Copy only that part of its shader. That class itself belongs to the King's fight and changes with him, so don't reuse or change it.
  - **In `MEMORIES_L_LONG_STAIR`** they drift slowly toward the King (north) and begin again, and get see-through at both ends.
  - **Cost:** one draw call for all groups together, moved in the vertex shader. No lights, no shadows, no collision. They fade out with the distance from the camera (gone at 60 m) and aren't drawn while the player is above ground.
  - **Don't** place any in the final arena. `ArenaMemories.js` already does that.
  - **Check:** stand in the gallery on floor 1 and look up; stand on the void bridge and look up and down. They never fly through a wall, and the frame rate is the same as without them.

### Credits: write down everything you add

This counts for every **3D model, texture and sound** that isn't your own, free ones too.

1. Use only CC0 or CC BY. Nothing "non-commercial", nothing taken from other games.
2. When you download it, write down its name, author, link and licence. Later it is hard to find again.
3. Add it to `Game/data/credits.js`: models and textures under "3D Models & Environments", sounds under "Sound Effects" (CC BY) or "Additional Sounds (CC0)". One line per author: `by`, `title`, `note` with the website and licence.
4. CC BY **must** be in the credits, or we may not use it. If you can't find the author, replace the file.

**Still missing, please add:**
- **Hans-Maulana:** the author of `World/Fountain/fountain_loop_01.ogg`. It is CC BY 4.0, and the forest's river uses it too. Also the source of `World/Torch/torch_loop_01.ogg`.
- **FerdinandBrian:** the sources of the sounds you added: the ambience of the forest trail, Castle Town and Geron's arena, the voices of enemies and bosses, shield bash, Memory Echo rest and echo release.

**Checks:** build passes. In the game with `?map=v2`:

1. Every fire burns at its lamp, not beside it. No solid flame is visible.
2. Every lever opens its gates, high enough to walk through. After a reload they are still open.
3. Every one-way door opens from the right side only.
4. A gate or door that is open has no invisible wall. A closed one can't be walked through.
5. Sounds get louder as you walk up to them and end when you leave. Nothing is heard on the title screen.
6. Open Credits in the main menu: your entries are there.

**Stop here for the lead's review.**

---

# Phase 3: The whole map

**Status:** TODO

- [ ] **3.1** Walk from the forest to the final arena and use every shortcut once.
- [ ] **3.2** Tell the lead which objects move or burn, so the bake leaves them out: every row of the area files, all solid flames, all water.
- [ ] **3.3** The lead bakes the three other areas. The Forest is baked before that.

**Checks:** the old map still loads and works.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| A fire burns beside its lamp | The marker is more than 3 m from the solid flame, or the material name doesn't end in `fire` |
| A fire is far too large or small | The height of the solid flame. 0.4 m is the border |
| Water in the Lower Kingdom doesn't move or sound | The water code looks only at `scene.surfaceVisualRoot` in `WorldScene.js`. Ask the lead before changing it |
| Two people change `WorldScene.js` at once | Tell each other first. Your own area file needs no agreement |
| Lamps too bright or dark | `MAP_LIGHTS` in `MapFires.js`. It counts for all areas, so the lead changes it |

## Assumptions to verify

- Lamps without a flame (warm, blue, violet, moon) and a fireplace have only been written, not seen: the forest has campfires and lanterns only.

## Clarifications

None yet.

## Deviations

None yet.
