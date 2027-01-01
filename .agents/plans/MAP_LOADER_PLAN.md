# Map Loader Plan

**Status:** IN PROGRESS (December 31, 2026)
**Who:** GavMS, who also builds the castle.
**Branch:** a new branch from `development`, suggested name `feat/map-loader`. GavMS creates it.
**Written:** December 30, 2026, against `4a4687a`.

| Phase | Content | Ready by | Status |
| :--- | :--- | :--- | :--- |
| 1 | Choose between two maps, load the new one, walk through it | Fri, Jan 1 | DONE |
| 2 | Enemies, items, Memory Echoes, people, levers, gates, ladders, lift | Sun, Jan 3 | DONE |
| 3 | Bosses, fog gates, lamps, moods, cutscenes | Mon, Jan 4 | DONE |
| 4 | Paths for the enemies | Tue, Jan 5 | DONE |
| 5 | View distance, slopes, tutorials, making the new map the default | Thu, Jan 7 | DONE (map loader part); 5.4 to 5.6 open |

**Dates of the map:** first hand-in Sun, Jan 3 (plain blocks). Second hand-in Wed, Jan 6 (finished). Full playthrough Fri, Jan 8. Feature freeze Sat, Jan 9.
**You don't have to wait for the builders.** Task 1.1 makes stand-in files with every floor, stair and marker.
**If time runs short:** Phases 1 to 4 are needed to play the new map. In Phase 5 only 5.2 and 5.6 are.

---

## Goal

- The game can load the four new areas from `public/models/map_v2/` as one connected world, with everything standing at its marker.
- The current map (called **MVP map** here) keeps working exactly as today. It is what we ship if the new one isn't ready.
- One line decides which map a player gets.

## Non-goals

- Changing the MVP map, its files or how it plays.
- `Engine/`. Nothing here needs it.
- Building or repairing map models. Report map mistakes to the lead.
- New gate, door or lever models. The existing ones are scaled for now (2.6).
- Remaking cutscenes for the larger final arena. They are only moved there (3.6). The lead adjusts them later.
- Balancing. The lead does that.
- Things marked **Later** at the end.

---

## Context

**Read first, for every phase:**

- `Game/scenes/WorldScene.js`: `addMapBundle()`, `createShadowFollower()`, `createAtmosphereController()`, `populateWorldAtmosphereVFX()`, `createWorldScene()`
- `Game/scripts/core/MainLoop.js`: `MEMORY_ECHO_DESTINATIONS`, `resetProgress()`, `startMainLoop()`
- `Game/scenes/`: `WorldEnemies.js`, `WorldItems.js`, `WorldMechanisms.js`, `WorldLadders.js`, `WorldNavigation.js`
- `.agents/skills/soulslike-dev-handoff/references/architecture_and_gotchas.md`
- For what is where: the four area sheets in `.agents/skills/soulslike-map-builder/references/`

**How the new files look.** The builders export these for each of `forest`, `town`, `castle`, `lower`:

| File | Content |
| :--- | :--- |
| `<area>_visual.glb` | What the player sees |
| `<area>_collider.glb` | Plain shapes for physics, names start with `COL_` |
| `<area>_far.glb` | Very simple version for far away |
| `<area>_markers.json` | `{ markers: { "<code>": [ { name, category, position, rotationY, yaw, properties } ] } }` |

- Models and marker positions are **already in game coordinates**. Load them at 0, 0, 0.
- The area sheets use Blender coordinates. To convert: game `[x - 19.31, z - 39.4, 56.12 - y]`.
- `rotationY` works like yaw in the game: 0 is +z, a quarter turn is +x.
- `properties` holds what the sheet lists: `type`, `pack`, `owner`, `width`, `height`, `target`, `opens_from`, `color`, `stays_dead` and so on.

**Gotchas:**

- **A missing file doesn't give a 404 on the dev server.** Vite answers with `index.html`, so a loader sees broken data. Never test for a file by requesting it; use the `ready` list (1.2).
- **Town and castle both use the code `A2`** in their marker files. Merging the four files by that key loses one of them. Use the area's name as the key.
- `CONNECTION_2` and `CONNECTION_3` exist in two files each. They are only reference points; ignore them.
- **Bodies register when the scene is entered.** Create every collider, gate, lever, ladder and the lift before `enterScene()`, as today.
- The new Lower Kingdom lies at y -72 and the forest runs from y 24 down to -39. **Every fixed height in the code is wrong for the new map.** 1.4 solves this in one place.
- Many places ask `sceneName === "world"`, and every cutscene has `scene: "world"`. **Keep the scene's name `world` for both maps.**
- `AshenWorld` and `TutorialMessages` use `scene.surfaceVisualRoot`. Everything above ground must stay under that one group.
- `makeFoliageCutout()`, merging and shadows in `addMapBundle()` work for any file. Don't write a second loader.
- Geron and his fountain stand at the same world position on both maps. His arena is bigger now.

---

## Engine changes

None. If a phase turns out to need one, stop and ask, as `.claude/CLAUDE.md` describes.

---

# Phase 1: Two maps, one loader

**Status:** DONE
**Also read:** `tools/blender/map_area.py` (its docstring), `Game/scripts/core/SaveGame.js`, `Game/audio/AreaReverb.js`, `Game/audio/AreaAmbience.js`, `Game/ui/hud/AreaBanner.js`

- [x] **1.1 Stand-in files.** For each area that hasn't been handed in, run `start` and then `export` (commands in the docstring) with a `.blend` in `../map_work/standin/`.
  - Tested: it gives all floors, stairs, planned blocks and markers, but **no visual and no far file**, and the forest's hills are missing because they are made by hand.
  - These files have the same names as the builders' files. **Never commit them,** and let the builders' versions replace them.
- [x] **1.2 Map definitions.** New folder `Game/maps/`:
  - `mvp.js` and `v2.js`: one frozen object each, with everything that differs between the maps. Move today's values into `mvp.js` as they are needed, without changing them.
  - `index.js`: `DEFAULT_MAP = "mvp"`, and `export const MAP`. It is chosen **once, when the page loads**: `?map=v2` or `?map=mvp` in the address, otherwise `DEFAULT_MAP`. Unknown names fall back to the default with a warning.
  - Start with these fields; later phases add more:

  | Field | MVP map | New map |
  | :--- | :--- | :--- |
  | `id` | `mvp` | `v2` |
  | `ready` | – | The areas whose files exist, e.g. `["forest", "town"]`. Changed by hand when an area arrives |
  | `bundles` | `surface`, `lower` | The four areas, each with `group: "surface"` or `"lower"` (only `lower` is lower) |
  | `markers` | `/models/map/markers.json` | Four files, merged into `{ markers: { forest: [...], town: [...], ... } }` |
  | `killPlaneY` | -70 | -110 |
  | `cameraFar` | From the markers (500) | 900 |
  | `areas` | `AREAS` from `data/areas.js` | See 1.5 |
  | `depthY(position)` | `position.y` | See 1.4 |

- [x] **1.3 Load it.** In `createWorldScene()`:
  - Load the marker files, then every bundle in `MAP.bundles` that is ready, with `addMapBundle()`.
  - `scene.surfaceVisualRoot` becomes one group that holds forest, town and castle. `scene.lowerVisualRoot` is the Lower Kingdom.
  - Let `addMapBundle()` accept a missing visual: the `v2` bundle has `visual: null` as long as an area is a stand-in.
  - The prop templates and `LOWER_HIDDEN_MAP_NODES` belong to the MVP map only. `populateWorldAtmosphereVFX()` already skips templates that don't exist.
  - `isOnSoil` finds `COL_TERRAIN_F05`, which the new forest has too.
  - The preload list in `startMainLoop()` comes from `MAP.bundles`.
  - With `?colliders=1` in the address, draw the colliders in plain grey. Stand-ins can't be seen otherwise, and it helps with every audit. Give them their own material; the soil check replaces materials.
- [x] **1.4 One place for heights.** `MAP.depthY(position)` answers "how deep does this feel?" in the heights of the MVP map, so all existing limits keep working:

  ```js
  // new map: only the lift shaft and the Lower Kingdom count as underground
  if (x < 270 || y > -25) return Math.max(y, -12);
  return -12 - (-25 - y) * 1.3; // grows evenly during the lift ride
  ```

  Use it instead of `position.y` in: `updateLevelCulling` (pass the whole position; it has callers in `MainLoop.js` and `CutsceneDirector._watchFrom()`), `createShadowFollower()`, `createAtmosphereController()`, `createAreaAmbience()` (`UNDERGROUND_Y`) and `updateAreaReverb()`.
  - Keep real heights for the kill plane, falling, enemies and the lift.
  - `createAreaAmbience()` also splits forest and town at x 108. On the new map that line is x **-19.3**, so make it `MAP.forestTownX`.
- [x] **1.5 Areas.** `MAP.areaAt(position)` returns `forest`, `town`, `castle` or `lower`. First match wins:

  | Area | Rule (game coordinates) |
  | :--- | :--- |
  | `lower` | x > 270 and y < -30 |
  | `forest` | x < -19.31 |
  | `castle` | x > 263, or x > 225 with z > 23.1 |
  | `town` | Everything else |

  - `AreaBanner` gets `MAP.areas`. Names for the new map: Forest, Kingdom Town, Castle, Lower Kingdom. Write them as boxes in the same order, and end the Lower Kingdom's box at y -55, so its name shows on arrival.
  - **Changed on January 1:** the new Lower Kingdom is higher than that in two places. Lever 3's ledge is at y -54.4 and the rafters at y -51.4, and would show "Castle". Raise the top of the `lower_kingdom` box in `Game/maps/v2.js` from -55 to **-48**. The name then shows a moment earlier in the lift, which is fine. `areaAt()` and the kill plane stay as they are.
- [x] **1.6 Separate saves.** The save slot is `progress` for the MVP map and `progress_v2` for the new one. Positions and gates of one map mean nothing on the other. `readProgress()` and `writeProgress()` both use it.
- [x] **1.7 Missing things don't crash.** `placeOf()` in `WorldMechanisms.js` throws when a marker is missing. On the new map, skip mechanisms, enemies and bosses until their phase, so the player can already walk.

**Checks:** `npx vite build` passes. In the game:

1. Without anything in the address, play the MVP map from the forest to the lift: nothing has changed. Enemies, lamps, footsteps, area names, Continue.
2. Open `?map=v2&colliders=1`. Orin wakes at the west end of the forest and can walk where there is ground.
3. Console `goTo` spots are still those of the MVP map; use a temporary spot at `[-10, -39.2, 56]` for the castle gate and walk into the town.
4. No lamp, fog or shadow change while walking from the town up to Geron's arena.
5. Fall off the town's edge: Orin dies.
6. Save on one map, switch to the other: Continue shows that map's own progress.

---

# Phase 2: Everything at its marker

**Status:** DONE
**Also read:** `Game/entities/`: `Lift.js`, `ShortcutGate.js`, `OneWayDoor.js`, `Lever.js`, `Ladder.js`; `Game/scripts/core/Mechanisms.js`, `Game/data/enemies/index.js`, `Game/data/debugSpots.js`

- [x] **2.1 Enemies from the markers.** On the new map there is no list to write. `v2` builds the placements from every marker of the categories `enemy_standard` and `enemy_elite`: `properties.type` is the config, `properties.pack` the pack, `rotationY` the yaw, the marker file the area.
  - `buildPatrolMap()` already reads the patrol markers. Check that it does with the merged markers.
  - `WORLD_ENEMY_MODELS` is needed before the markers are loaded. Write the types down in `v2.js`: `bandit`, `bandit_crossbow`, `guard_knight`, `guard_crossbow`, `guard_veteran`, `elite_shield`, `elite_greatsword`, `remnant_knight`.
  - Add `castle` to `AREA_SCALING`: health 1.3, damage 1.2, memories 1.5 (between town and Lower Kingdom; the lead tunes it).
  - The fallback bandit at `(39.25, -3.85, -2.125)` is only for the MVP map.
- [x] **2.2 Enemies that stay dead.** Markers with `stays_dead`: `ENEMY_ELITE_F_01`, `ENEMY_ELITE_L_02`, `ENEMY_ELITE_L_03`.
  - When one dies, call `markOpened("<marker name>")`. That is already saved and reset by New Game. When it is already marked, don't spawn it.
  - It must also not come back when the player rests or dies: set `enemy.defeated = true`, which `resetToSpawn()` in `Enemy.js` respects.
- [x] **2.3 Items.** The `gives` text on a marker is for people. Write a table in `v2.js`:

  | Marker | Drops |
  | :--- | :--- |
  | `ITEM_F_01`, `ITEM_F_02`, `ITEM_F_04` | `memory_shard` × 1 |
  | `ITEM_F_03` | `kite_shield_bash` |
  | `ITEM_T_01` | `crossbow`, `bolt` × 6 |
  | `ITEM_T_02` | `memory_shard` × 2 |
  | `ITEM_T_03` | `memory_shard` × 2, `bolt` × 6 |
  | `ITEM_T_04` | `knight_greatsword` |
  | `ITEM_T_05` | `tower_shield` |
  | `ITEM_L_01` | `memory_shard` × 3, `bolt` × 8 |
  | `ITEM_L_02`, `ITEM_L_03` | `memory_shard` × 3 |
  | `ECHO_DEPARTED` | `reminiscence_departed` |
  | `ECHO_ABANDONED` | `reminiscence_abandoned` |
  | `ECHO_CHAPEL` | `reminiscence_fourth` |
  | `ECHO_UNFORGIVEN` | `reminiscence_unforgiven` |

  Smith Shard is the item `memory_shard`. The extra bolts are the same as on the MVP map.
- [x] **2.4 Memory Echoes.** Move the world's echoes out of `MEMORY_ECHO_DESTINATIONS` and `startMainLoop()` into the map definition, so one loop spawns them. The greybox's stay where they are.

  | id | Marker | Name | Figure |
  | :--- | :--- | :--- | :--- |
  | `rest_f05` | `REST_MEMORY_ECHO_F05` | Ruined Camp | None |
  | `rest_bridge` | `REST_BRIDGE` | Great Bridge | `Ghost1` |
  | `rest_square` | `REST_ECHO_SQUARE` | Echo Square | `Ghost1` |
  | `rest_c05` | `REST_MEMORY_ECHO_C05` | Geron's Court | Geron, same options as today |
  | `rest_undercroft` | `REST_UNDERCROFT` | Undercroft | `Ghost1` |
  | `rest_l05` | `REST_MEMORY_ECHO_L05` | Rotunda | `Ghost1` |
  | `rest_echo_room` | `REST_ECHO_ROOM` | Echo Room | `Ghost1` |
  | `rest_t02` | None: `[334.7, -85.9, -192.9]` | Main Chamber | None, appears after `final_boss` |

  - **No echo is active from the start on the new map.** Orin wakes 146 m before the first one.
  - `player.respawnPoint` falls back to the first Memory Echo today. On the new map it must fall back to `SPAWN_PLAYER`, or dying early would skip the first zone. Also check Continue with a save that has no echo yet.
  - The Spirit stands at `NPC_SPIRIT_LEVELUP`, the Blacksmith at `INTERACT_UPGRADE_BOOTH`, both turned by `rotationY`.
- [x] **2.5 Readable Memories.** `WorldMemories` gets `MEMORY_1`, `MEMORY_C02_01`, `MEMORY_ECHO_L06` and `MEMORY_SEALED_WING`. In `data/lore.js` the text `memory_widower` has no marker yet: it belongs to `MEMORY_SEALED_WING`.
- **Since December 31:** `MAP_SCRIPTING_PLAN.md` splits 2.6 to 2.8. You write the shared code, each builder fills in and tests their own area.
- [x] **2.6 Levers, gates and doors.** `GATES`, `ONE_WAY_DOOR` and `LEVERS` become lists in the map definition. `createWorldMechanisms()` places what the list says; several one-way doors must be possible, and one lever may open two gates.

  | Gate | Kind | Size (m) | Opened by |
  | :--- | :--- | :--- | :--- |
  | `GATE_T` | Portcullis | 12 × 12 | `LEVER_T` |
  | `GATE_C_LOWER`, `GATE_C_UPPER` | Portcullis | 6 × 6 | `LEVER_C_LIFT`, both at once |
  | `GATE_L_WEST` | Portcullis | 6 × 5 | `LEVER_L_1` |
  | `GATE_L_ARCHIVE` | Portcullis | 6 × 6 | `LEVER_L_2`, both at once |
  | `GATE_L_BARS` | Portcullis | 4 × 4 | `LEVER_L_2`, both at once |
  | `GATE_L_GREAT` | Doors | 9 × 18 | `LEVER_L_3` |

  | One-way door | Size | Opens from | yaw |
  | :--- | :--- | :--- | :--- |
  | `DOOR_SET_TABLE` | 3 × 4 | North | 0 |
  | `DOOR_T3` | 3 × 4.5 | North | 0 |
  | `DOOR_CELL` | 2.8 × 3.5 | North | 0 |
  | `DOOR_L_SHORTCUT` | 5 × 5 | North | 0 |
  | `DOOR_L_HALL` | 6 × 6 | East | -π / 2 |

  - **Use these yaws, not the markers' `rotationY`.** A door swings toward its local +z and opens from the other side, while the markers of `DOOR_T3` and all three doors of the Lower Kingdom point toward the opener.
  - For gates and levers `rotationY` is right. A lever's is the way Orin looks while pulling. All levers are of the type `floor`.
  - `GATE_CASTLE_WEST` and `GATE_CASTLE_EAST` never open. They are part of the map's own walls; the loader does nothing with them.
  - **Models:** portcullises use `gate_s3.glb` (3.08 × 4.5), doors `door_sealed.glb` (3.24 × 4). Give `ShortcutGate` an optional `modelSize` and scale width and height to fit. `PORTCULLIS_RISE` (3.9) must grow with the height, or large gates stay half closed.
  - Every lever whose gate is out of sight shows the notice "A gate has opened somewhere": all except `LEVER_L_3`.
  - Add all new ids to `MECHANISM_IDS`, so `openAll()` and `closeAll()` know them.
- [x] **2.7 Ladders.** `LADDERS` already has both entries with the right marker names (`LADDER_FOREST_CLIFF`, `LADDER_TOWN_T1`), and the markers have `yaw`. Only check that they appear and can be climbed. `LADDER_TOWN_T1` starts folded.
  - **New on January 1,** two in the Lower Kingdom. Not done yet, see 2.10. Add them to `LADDERS`: `LADDER_HALL` (24 rungs, folded) and `LADDER_RAFTERS` (20 rungs, not folded). Without an entry they only appear if the builder models them.
- [x] **2.8 Lift.** Top `LIFT_L03_L04`, bottom `LIFT_ARRIVAL_L04`, call lever `LEVER_LIFT_CALL`. It travels 60 m, about 17 seconds. Give `Lift.create()` two options, whose defaults are today's values:
  - `entry`: the open side at the top. Today it is north `[0, -1]`; on the new map **west `[-1, 0]`**. The other three sides get the curbs.
  - `cableTop`: today -11.5; on the new map **5.6**, the ceiling of the lift room.
  - The lift needs no lock, because `GATE_C_LOWER` closes the way to it.
- [x] **2.9 `goTo()` spots.** `DEBUG_SPOTS` comes from the map definition. One next to every Memory Echo, lever, gate, ladder and connection. Everyone will use these for testing.
- [ ] **2.10 The Lower Kingdom's new layout.** Its layout was replaced on January 1, after 2.4 to 2.9 and Phase 3 were done, so the code still holds the old values. Nothing shows yet, because `lower` isn't in `ready`. Do this before it is added:
  - `v2.js`: the top of the `lower_kingdom` box, -55 to -48 (1.5).
  - `v2Placements.js`: the name and the place of `rest_l05` and `rest_t02` (2.4), the gates, doors and `LEVER_L_2` (2.6), and the `goTo()` spots of the Lower Kingdom, including `arenaEcho`.
  - `Mechanisms.js`: + `GATE_L_BARS`, `DOOR_L_HALL` and `LADDER_HALL`, the folded one. `WorldLadders.js`: + `LADDER_HALL`, `LADDER_RAFTERS` (2.7).
  - `v2Atmosphere.js`: the final arena moved 13.5 m down and 57 m south. `cutsceneShift` is now `[121.63, -33.5, -74.39]`, `cutsceneFloorY` is -85.9 (3.6).

**Checks:** build passes. The MVP map still works: pull one lever, ride the lift, open the door between L08 and L07, rest. On the new map:

1. Start a new game. Die before the camp: Orin wakes at the start again.
2. Kill `ENEMY_ELITE_F_01` in the first zone, rest, reload the page: it stays dead. Other enemies return.
3. Every lever opens its gate, and the gate opens high enough to walk through. After reloading they are still open.
4. Every one-way door opens from the right side only.
5. Ride the lift down and up, also by calling it. The side toward the corridor is open at the top, and nobody falls into the shaft.
6. Kick the town's ladder down from above; from below it can't be used before that. Climb both ladders up and down, with and without an enemy following, and die once on each. After reloading, the town's ladder is still down.
7. Pick up all four echoes. They don't come back.
8. `goTo()` each spot: Orin stands on the floor.

---

# Phase 3: Bosses, lamps, moods, cutscenes

**Status:** DONE
**Also read:** `Game/scripts/core/BossArenas.js`, `Game/entities/BossEncounter.js` (`ARENA_RADIUS`), `Game/entities/FogGate.js`, `Game/config/atmosphere/presets.js`, `Game/vfx/ArenaPool.js`, `Game/cutscenes/Shots.js`, `Game/cutscenes/CutsceneDirector.js`

- [x] **3.1 Bosses.** `BOSS_ARENAS` gets its marker, yaw and radius from the map definition:

  | Boss | Stands at | `arenaRadius` | yaw |
  | :--- | :--- | :--- | :--- |
  | `geron` | `BOSS_GERON` | 38 | -π / 2 (west, as today) |
  | `final_boss` | **`ARENA_CENTRE`**, not `BOSS_KING` | 32 | 0 (as today) |

  - With today's radius of 28, a fight would reset while the player stands at the edge of the larger arenas.
  - The King's cutscene shows him near the middle of the pool. `BOSS_KING`, 15 m further back, is for when the lead remakes it.
- [x] **3.2 Fog gates.** `WORLD_FOG_GATES` per map. On the new map: `FOG_GATE_C05` and `FOG_GATE_G4` (6 × 6), `FOG_GATE_F_ELITE` (5 × 5), and a fog wall at `GATE_UNDERCROFT` (6 × 6) with `opensAfter: "geron"`, like `MARKER_GATE_G1` today.
  - Use the marker's `rotationY` without a `yawOffset`. The markers of the two boss gates point toward the arriving player, so `entrySide` is 1. Test that they open from the right side only.
  - `FOG_GATE_F_ELITE` is a wall until `ENEMY_ELITE_F_01` is dead: spawn it locked, dissolve it when he dies (2.2), and don't spawn it if he is already marked. The MVP code only knows `opensAfter` for bosses.
- [x] **3.3 Lamps.** Done by the lead on December 31 for all areas: `Game/vfx/MapFires.js` and `lightMapFromMarkers()` in `WorldScene.js`. The text below is only for reference. The markers of the category `light` replace the lists of torches, sconces and chandeliers. `properties.color` is one of three:

  | `color` | Light | Flame |
  | :--- | :--- | :--- |
  | `fire` | 0xff7722, intensity 11, 18 m, flickers | `torchFlame()`, glow, fire sound |
  | `warm` | 0xffab5e, intensity 10, 16 m, flickers | Glow only |
  | `blue` | 0x7fa8ff, intensity 14, 26 m, steady | Glow only, in the same blue |

  - The numbers are a first guess. The lead judges them in the game.
  - The glow's colour is fixed to orange in `addFlameGlow()`; give it a parameter.
  - The pool still lights the 8 closest lamps only.
- [x] **3.4 Moods.** `WORLD_ATMOSPHERE_ZONES` per map. On the new map:
  - `bossGeron`: inner radius 28, outer 42. `bossKing`: marker `ARENA_CENTRE`, inner 28, outer 44.
  - `underground` is cold and blue: fog 0x0b1424, sky 0x5f86c4, ground 0x1a2233. Everything else as today. Also a first guess.
  - Ambience around Geron and the final arena: `createAreaAmbience()` uses fixed radii (16/30 and 24/40). Use 28/42 and 28/44.
- [x] **3.5 Water.** The fountain works through its marker. `ArenaPool` has a fixed `RADIUS` of 6.05; make it a constructor option and pass **8.9** on the new map (`WATER_FINAL_POOL` has radius 9). The splash and "is he in the water" code uses it too.
- [x] **3.6 Move the final arena's cutscenes.** Cameras, characters and effects of the King's intro, the First Remnant's intro and the endings have fixed world positions around the old pool. Don't edit those files. Add `MAP.cutsceneShift`: none for the MVP map, **`[121.63, -20, -131.39]`** for the new map (new pool centre minus old one). Since January 1 it is `[121.63, -33.5, -74.39]`, see 2.10.
  - **Rule: every world position with y below -30 is moved, everything else stays.** Checked in all six cutscenes: positions in the arena are below y -39, and Geron's court, which `ending_ashen` cuts to, is above -13. His court has not moved.
  - **Tracks:** in `Shots.load()`, once after loading: `camera` and every `actors[name].root`, 7 numbers per frame, the first three are x, y, z.
  - **Data:** a new function in `Game/cutscenes/` that returns a moved copy of a definition, used where `CutsceneDirector.play()` reads `CUTSCENES[id]`. These hold world positions: `focus` (one place, or a list with frames), `gear.*.position`, and in `effects`: `lights[].place`, `orbs[].place` (rows, or only `stays` when it is `carriedBy`), `dust.path`, `dust.into` if it has rows, `stones`, `puffs.hits`, `hits[].at`, `sounds.steps[].on`.
  - A row of `stones` is `[start, landing, x, z, falls from, lies at, w, h, d, start x, start z]`; the last two are optional. It has no y of its own, so move all of them.
  - **Don't move:** `orbs[].place.offset` and `fill.offset`. They are measured from a hand and the camera.
  - Search for any other fixed position of the arena: `222.06` in `Game/`. `MainLoop.js` uses it only as a fallback for a missing marker.
- [x] **3.7 The first loaded look.** `finalArena()` and `geronCourt()` in the console work on both maps.

**Checks:** build passes. **On the MVP map** play all six cutscenes with `playCutscene()`: unchanged. On the new map:

1. `geronCourt()`: push through the fog, his intro plays with him at the fountain, the fight starts. Run to every edge of the arena and stay there 5 seconds: the fight goes on.
2. Beat him: the fog at the undercroft disappears and the Memory Echo appears.
3. `finalArena()`: both intros show the pool in the middle of the picture, and the fight goes on where the picture left off.
4. All three endings: Orin kneels in the pool, not in the air or in the ground. The stones land on the floor.
5. The forest and town look as on the MVP map. The Lower Kingdom is blue, with orange only at the lift and at a few candles.
6. The first zone's exit is closed by fog until the Shield Knight is dead.

**Expected and fine for now, the lead changes it:** in the verdant ending the stones that close the entrance fall about 12 m in front of it. In the ashen ending Orin's last steps leave the arena over the new stairs. Orin starts the King's intro 12 m further in than the fog gate.

---

# Phase 4: Paths for the enemies

**Status:** DONE
**Also read:** `Engine/Core/Navigation.js` (read only), `Game/entities/EnemyNavigator.js`, `tools/build-character.js`
**New development package:** `recast-navigation` 0.44 (MIT). It only runs on our computers. **Ask the lead before installing it.**

Without this, enemies walk straight at the player and get stuck on walls. It is made by a script, so it can be repeated after every hand-in.

- [x] **4.1 `tools/build-navmesh.js`**, script name `build:navmesh`, takes the name of an area. Reads `<area>_collider.glb` and `<area>_markers.json`, writes `<area>_navmesh.json` with `positions` and `indices` in the same folder.
  - The project is CommonJS and the packages are ES modules, so load them with `import()`.
  - Bake each mesh's world matrix. Build **one mesh, not tiles**: tiles have borders whose corners don't match, and the pathfinder only connects triangles that share corners.
  - Start values: cell size 0.25, cell height 0.15, agent height 2.6 (the tallest enemy is 2.5), radius 0.6, climb 0.4, slope 45°. Recast wants the agent's values in cells, not in metres.
  - Set the detail mesh's sample distance to 0. Extra corners along edges break the connections too.
  - **Split long edges.** `Navigation.findPath()` looks for the closest triangle by its **centre**, so huge triangles in halls and streets pick the wrong floor. Halve every edge longer than 6 m, in both triangles that share it, until none is left.
  - **Throw away islands,** such as roofs and the tops of walls: keep only connected parts with at least one enemy or patrol marker on them.
  - Print per area: triangles, connected parts, and every enemy or patrol marker that is more than 0.7 m from the mesh.
- [x] **4.2 Load it.** `WorldNavigation.js`: the zones come from the map definition. The MVP map keeps its two GLB files and `LOWER_LEVEL_Y`. The new map has one zone per ready area, and `zoneFor(position)` is `MAP.areaAt(position)`. A missing file only means straight lines, with a warning.
- [x] **4.3 Look at it.** With `?navmesh=1` in the address, draw it as coloured lines a little above the floor.

**Checks:** build passes. MVP map: enemies still walk around houses. On the new map:

1. The script reports no far-away markers. If it does, the marker or the collider is wrong: tell the lead.
2. With the lines shown, look at each area: stairs are connected to both floors, doorways are open, nothing lies on roofs.
3. Pull a guard around a house corner in the town, up stairs T3, and between the tables of the service hall.
4. Enemies patrol their routes in the deep forest and on the avenue.

---

# Phase 5: Finish and switch

**Status:** DONE for the map loader part (5.1 to 5.3, January 1, 2027). Still open: 5.4 on the weakest laptop, 5.5 when all areas are in, 5.6 by the lead
**Also read:** `PERFORMANCE_PLAN.md`, Phase 4; `Game/entities/groundChecks.js`; `Game/data/tutorials.js`

- [x] **5.1 What is drawn.** Phase 4 of `PERFORMANCE_PLAN.md` describes this; do its tasks 4.4 to 4.6 here for the new map only, with this table. "Far" is `<area>_far.glb`, without shadows and collider.

  | Player is in | Full | Far |
  | :--- | :--- | :--- |
  | Forest | Forest, town | Castle |
  | Town | Forest, town, castle | – |
  | Castle | Town, castle | Forest |
  | Lower Kingdom | Lower Kingdom | – |

  - During the lift ride the existing rule with `depthY` decides, so castle and Lower Kingdom overlap.
  - An area never disappears while the player can see it change.
- [x] **5.2 Slopes.** `MAX_SLOPE_CLIMB_ANGLE` and `MIN_SLOPE_SLIDE_ANGLE` come from the map: MVP 65° and 60° as today, new map **48° and 43°**. The steepest stairs have 37°, and builders make closed ground 50° or steeper.
- [x] **5.3 Tutorial messages.** `TUTORIAL_MESSAGES` per map, with the same texts: `move` 3 m east of `SPAWN_PLAYER`, `attack` 8 m west of `ENEMY_STD_F_01`, `lockon` 6 m west of `ENEMY_STD_F_02`, `elite` 12 m west of `ENEMY_ELITE_F_01`, `heal` after the first group on the path, `crossbow` beside `ITEM_T_01`. Keep the camp clear except for `move`, and every message more than 13 m from the next group and its patrol, because enemies notice the player from there: move `attack` and `lockon` further west if needed. The lead moves them if needed.
- [ ] **5.4 Speed.** The new map has about 80 enemies instead of 24. They sleep beyond 65 m, but all are loaded. Compare loading time and frame rate with the MVP map in the market, the service hall and the gallery, on the weakest laptop, and report the numbers.
- [ ] **5.5 A full playthrough** from New Game to an ending, on foot, without console commands. List every problem with its position.
- [ ] **5.6 The switch.** After the playthrough on January 8 the **lead** decides. New map: `DEFAULT_MAP = "v2"`. Otherwise it stays `"mvp"`, and nothing else has to change.

**Checks:** build passes, for both maps. In the game:

1. From the ruined camp you see the bridge and the castle. Nothing pops in while walking down the hill.
2. Orin can't leave the forest path over the banks, and can walk up every stair and slope of the route.
3. Ride the lift both ways: never an empty view.
4. Start a new game without anything in the address: the chosen map loads.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| The MVP map breaks, and we lose our fallback | Check 1 of every phase. Never change a value while moving it into `mvp.js` |
| An area arrives late | The `ready` list and the stand-ins. The rest still loads |
| Enemies choose the wrong floor in the town or the archive | Triangles that are too large (4.1), then `Navigation.getGroup()` |
| A gate looks stretched | Expected with scaled models. Tell the lead which one, don't make new ones |
| Cutscene characters in the air or in the ground | `cutsceneShift`, then a position list that was forgotten in 3.6 |
| The game loads slowly or runs badly | 5.1, then `PERFORMANCE_PLAN.md` Phase 1 |

## Assumptions to verify

- `recast-navigation` was not tried yet. If it doesn't work within two hours, stop and tell the lead.
- `GLTFLoader` can read the collider files in Node, because they have no textures.
- The numbers for lamps, fog and enemy strength look right. Only the game can show it.
- The far files of the builders are good enough to look at from the camp.

## Later, not in this plan

- A health bar for the first Shield Knight (`boss_bar`)
- An enemy that lies still and gets up (`ENEMY_STD_L_09`, `lies_still`). It stands until then
- The three lamps at the great door that light up with the levers (`lamp`)
- The river under the bridge
- Better models for the large gates
- Cutscenes remade for the larger final arena

## Clarifications

- **Phase 4 (December 31, 2026):** GavMS confirmed that `recast-navigation` may be installed.

## Deviations

- **Phase 1 (Task 1.1):** Generated the stand-in `.blend` files in the agent scratch folder (instead of `../map_work/standin/`) and exported their colliders and markers into `public/models/map_v2/` (never commit stand-in files).
- **Phase 1 (Task 1.2):** `Game/maps/mvp.js` wraps the existing `Game/data/maps/mvp.js` (`MVP_MAP` from `PERFORMANCE_PLAN.md` Phase 4), keeping its `areas` visibility zones under `visibilityAreas` so `MAP.areas` can hold the `AreaBanner` boxes for both `mvp` and `v2`.
- **Phase 1 (Task 1.2), reopened December 31, 2026:** `ready` listed all four areas, but only the forest's files are in the repository, so `?map=v2` stopped with an error before the title screen. `ready` is now `["forest"]`, and the forest's `visual` is set because it was handed in. Town, castle and lower are added when their files arrive. The check at the castle gate and the walk up to Geron's arena wait for the town.
- **Phase 2 (2.3 to 2.9):** the new map's tables are in `Game/maps/v2Placements.js`, which `v2.js` imports, because they are longer than the rest of the definition. `Game/maps/placement.js` (`placeEntry()`) turns an entry into a place for echoes, people, items, gates, levers, the lift and the `goTo()` spots. Entries of an area that isn't in `ready` are left out without a warning; a missing marker in a ready area gives one.
- **Phase 2 (2.2):** an elite that falls out of the world also counts as dead, and still pays its reward, like a boss. `openAll()` and `closeAll()` don't bring it back.
- **Phase 2 (2.6):** `ShortcutGate` scales each door by itself instead of the whole model, or a door that turns would be skewed.
- **Phase 2 checks:** the town, castle and Lower Kingdom were only checked on temporary floors that aren't in the repository. Repeat checks 3 to 8 there when their real files arrive.
- **Phase 3 (3.1 to 3.6):** `bossArenas` is in `Game/maps/v2Placements.js`; fog gates, lamps, moods, ambience radii, pool radius and `cutsceneShift` are in the new `Game/maps/v2Atmosphere.js`. The MVP map points at its old lists.
- **Phase 3 (3.2):** the fog wall that waits for the Shield Knight has its own field, `opensAfterEnemy`, so an enemy's marker is never mistaken for a boss id. The fog walls of the new map are square (`arched: false`), like its openings.
- **Phase 3 (3.3):** the accent lights at the fountain, over Geron, at the Guard Hall echo and over the final pool stay on the new map, because no light markers are planned in the two arenas. The one over the pool is blue and stronger, as there is no chandelier. `violet` and `moon` also work, because the builders' guide (Section 11) offers them. Any other colour stays dark with a warning.
- **Phase 3 (3.6), missing in the plan:** the floor around the old pool is 0.4 m higher than the pool, the new floor is flat. With the shift alone Orin walks 0.4 m in the air in the King's intro, and stones hover in the verdant ending. `moveToMap.js` lowers both onto `cutsceneFloorY` (-72.4).
- **Phase 3 checks:** on the new map only the forest's fog wall was checked on real files. Both arenas and the Lower Kingdom were checked on temporary floors. Repeat checks 1 to 5 when the real files arrive.
- **Phase 3, for whoever remakes the cutscenes:** in `ending_ashen`, frames 922 to 1036 look up at Orin from the old castle stairs. Geron's new court is flat there, so the camera is 0.1 to 0.5 m under the floor for about 4 seconds and Orin can't be seen.
- **Phase 4 (4.1), cell size 0.2 instead of 0.25:** Recast rounds the radius up to whole cells. With 0.25 the 0.6 m became 0.75 m, and the 3 m wide stairs of T3 disappeared.
- **Phase 4 (4.1), no detail mesh:** a sample distance of 0 crashes `recast-navigation` 0.44. The script reads the plain polygon mesh instead, which has no extra corners.
- **Phase 4 (4.1):** markers of the category `boss` count too, next to enemies and patrols. Several areas can be named at once, and `--dir=<folder>` reads and writes another folder.
- **Phase 4 (4.2):** the files are listed under `navmeshes` in `v2.js`. `navLowerY` was removed there, because only the MVP map uses it.
- **Phase 4 (4.3):** parts that aren't connected have different colours. It works on the MVP map too.
- **Phase 4 checks:** only the forest has real files, so only `forest_navmesh.json` is in the repository. Town, castle and lower were checked on temporary floors. When their files arrive: `npm run build:navmesh -- town castle lower`, then checks 1 to 3. Run it again for an area after every new hand-in.
- **Phase 4, expected:** the forest has three parts: above the ladder cliff, below it, and the rock of `ENEMY_STD_F_14`.
- **Phase 5 (5.1):** the MVP map's area switcher is shared (`createAreaSwitcher()` in `WorldScene.js`). The boxes are in `visibilityAreas` in `v2.js`. The forest has four of them, only because its fog density differs: thick mist (0.035) in the deep forest, clear air (0.0022) elsewhere. An area that should be far but has no `far` file is shown in full, so set `visual` and `far` in `bundles` when an area arrives.
- **Phase 5 (5.1):** in the `lower` box the castle stays listed as full, because `depthY` hides the whole surface during the ride anyway. Without it the lift would ride up through an empty shaft.
- **Phase 5 (5.3):** the new map's messages are `tutorials` in `v2Placements.js`. `attack` is 17 m from `ENEMY_STD_F_01`, `lockon` 15 m from `ENEMY_STD_F_02`, `elite` 29 m from the Shield Knight (in front of his gate pillars), `heal` 11 m past `ENEMY_STD_F_03`, `crossbow` 2 m west of `ITEM_T_01`. `lockon` is 5 m from `ENEMY_STD_F_01`, whom the player has already met: the two bandits stand too close together for more than 13 m from both.
- **Phase 5 (5.4), first numbers only:** one development computer, 642 x 686 window, dev server, plain stand-ins for town, castle and lower. New map: camp 43, market 54, service hall 36, gallery 52 FPS. MVP map: first Memory Echo 23, fountain 35, Guard Hall echo 26 FPS. The finished areas will be heavier. Repeat it on the weakest laptop with the real files.
- **Phase 5 (5.4), measured again on January 1, 2027** on the same computer and window, with the real plain town from `origin/map/castle-town` and stand-ins for castle and lower. New map: camp 32, market 29, service hall 33, gallery 59 FPS. MVP map: first Memory Echo 25, fountain 34, Guard Hall echo 26, bottom of the lift 36 FPS. Loading until the title, three times each on the dev server: new map 36 to 39 s, MVP map 29 to 44 s. Still to do: the weakest laptop, with all finished areas.
- **Phase 5 (5.6):** `DEFAULT_MAP` is still `"mvp"`. Changing that one line was tried on a temporary server: New Game without an address starts on the new map.
- **Phase 5 checks:** the castle in the view, the lift and the town stairs were only checked on temporary floors. Repeat checks 1 to 3 when the real files arrive.
- **Phase 5 checks, January 1, 2027:** the whole forest route was run with the real controls, from the start over the ladder to the end of the bridge, and 88 places along its edges were pushed against: only the planned drops let Orin down. All five forest messages open without an enemy ahead noticing him. New Game on the MVP map works as before.
- **Town connected, January 1, 2027:** `town` is in `ready`, with the four files of the first hand-in (identical to `origin/development`) and its own `town_navmesh.json`. Its 62 markers are where the plan expects them and its paths reach all 42 enemy and patrol markers. Checked in the game: both directions over the seam with the bridge, T1 to T6, the folding ladder, `LEVER_T` and `GATE_T`, both one-way doors, the crossbow message, a guard's chase, Geron's fight and defeat (the fog at the undercroft opens).
- **For the town's builder:** at Blender 142.5, 37 Orin can fall 9 m from the upper town to the market. The sheet doesn't list a drop there.
- **Until the castle arrives:** behind Geron's court (Connection 2) Orin falls out of the world and dies.
- **Lower Kingdom, not connected:** in `lower_markers.json` of `origin/development` (`45ee089`) all 78 markers have the same position, so nothing can be placed. The builder has to export it again. Its plain blocks also follow the old layout, while this plan's new version on `development` describes another one.
- **Merge with `development`, still to do:** it has a new forest, baked light, `castle_walls`, steep ground that makes Orin slip, its own fog and lamps, and changed values for the Lower Kingdom in this plan. It conflicts in this plan, `v2.js`, `WorldScene.js` and `MainLoop.js`. Afterwards take `castle_walls` out of the town's way if walls appear twice, run `npm run build:navmesh -- forest town` and repeat the forest checks.
- **Merge with `development` (January 1, 2027):**
  - **3.3:** the lamps come from `lightMapFromMarkers()` only. `placeMarkerLamps()` and the lamp looks in `v2Atmosphere.js` were removed, or every lamp would be there twice. The accent lights stay.
  - **Fog:** the areas in `v2.js` have no `fogDensity` of their own any more. The lead tuned the night with clear air everywhere (0.0012) and volumetric moonlight; the 0.035 in the deep forest would hide both.
  - **5.2:** the limits of 48° and 43° hold for enemies. The player slips from `slipAngle` (50°) on, and may climb 65° only where he got wedged (`WEDGED_CLIMB_ANGLE`).
  - **`ready`:** `castle_walls` stays listed beside `town` until `castle` arrives.
  - **4.1, still to do:** `forest_navmesh.json` was made from an older forest. Build it again with `npm run build:navmesh -- forest`.
