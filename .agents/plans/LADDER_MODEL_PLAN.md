# Ladder Model Plan

**Status:** IN PROGRESS (December 31, 2026)
**Branch:** the user creates it. It must contain `development` from commit `15fd624` on, because `public/models/map_v2/` doesn't exist before that. Suggested name: `feat/ladder-models`.
**Written against:** `873b446` plus the uncommitted iron look in `Game/entities/Ladder.js`. Commit that first, or the two changes mix.

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Map tool: check ladder models and export them to a file of their own | No | DONE |
| 2 | Game: a ladder can wear a model, tested in the greybox | No | DONE |
| 3 | Game: the world finds the models by marker, plus the written guides | No | TODO |

**Order:** 1 → 2 → 3. Phase 3 needs `Game/maps/v2.js` from Phase 1 of `MAP_LOADER_PLAN.md`. If that file doesn't exist yet, stop after Phase 2.

---

## Goal

- The iron ladder modelled in Blender for the forest cliff is what the player sees and climbs in the game.
- Any other area can do the same: model a ladder, name its marker, export. No code change.
- A ladder without a model, or with a model that doesn't fit, still works. The game draws its own, as today.

## Non-goals

- Climbing, prompts, colliders, sounds, enemies on ladders, the kick and the fall of a folded ladder. All of it stays exactly as it is.
- Ladders of another width, or with another distance between the rungs. The climbing clips are made for 0.375 m.
- Removing the ladder that the game draws. It is the fallback.
- The MVP map. It has no ladder markers.
- Exporting the forest again. `forest_visual.glb`, `forest_collider.glb`, `forest_far.glb` and `forest_markers.json` must not change in any phase: `Forest.blend` holds samples that the user hasn't approved yet.

---

## Context

**Read first, for every phase:**

- `Game/entities/Ladder.js`: constructor, `_buildModel()`, `_beginDrop()`, `_updateDrop()`, `destroy()`
- `Game/scenes/WorldLadders.js` (the whole file, 40 lines)
- `tools/blender/map_area.py`: `objects_in()`, `check()`, `export()` and the inner `write()`

**How it works today**

- `createWorldLadders(scene)` goes through the `LADDERS` table, takes `position` and `yaw` from the marker of that name, and makes a `Ladder`. It is called once, in `createWorldScene()` (`Game/scenes/WorldScene.js`, ~1213).
- `Ladder._buildModel()` makes three groups: `model` (at the marker, turned by `yaw`), in it `ladderGroup` (**its origin is at the top**, `y = height`), and `bundleGroup` (the raised bundle of a folded ladder). The drop only scales and moves `ladderGroup`, so whatever hangs in it is animated for free.
- The collider is a separate invisible box. It has nothing to do with the looks.

**Existing APIs to reuse**

| Need | Use |
| :--- | :--- |
| Load a model | `game.Assets.instantiate(url)`: loads once, returns a clone of the scene |
| A marker by name | `scene.getMarker(name)`: `position`, `yaw`, `properties` (the new map's markers have `rungs` and `folded` in there) |
| Add a model to the greybox after it was built | `.then()`, as `GreyboxScene.js` does with `TORCH_POST_ASSET` (~133) |

**What a ladder model looks like** (the forest's one already follows this)

- One mesh object. Its origin is on the lower floor right under the rungs, the same point as the marker. Its rotation is the marker's rotation and its scale is 1.
- Custom property `marker` = the marker's name, for example `LADDER_FOREST_CLIFF`. **This property connects the two, not the object's name.** Two Blender objects can't share a name, so the marker already has it.
- Rung k is at k × 0.375 m. The top rung is level with the upper floor.
- Optional second object for a folded ladder: the same `marker`, plus custom property `part` = `folded`. Its origin is on the **upper** floor right above the rungs. It shows the raised ladder.

**Already tried** (December 31, outside the project): the forest's ladder was exported this way and loaded with the game's Three.js version. Its position and rotation matched `forest_markers.json` exactly. In its own space it goes from y -0.12 to 9.07, with the wall at +z. `userData.marker` was there. The file is 0.3 MB, with 1,612 triangles and one material.

**Gotchas**

- **Never let a ladder go through `tools/optimize-map.js` or `buildOptimizedVisualGroup()`.** Both merge meshes, and the ladder then can't be found or animated. That is why it gets a file of its own.
- **Never dispose the geometry or material of a model from `instantiate()`.** It shares them with the cached file. Only the two `InstancedMesh` objects that `Ladder` makes itself may be disposed.
- Vite answers a missing file with `index.html`, so a wrong address shows up as a strange parsing error, not as a 404. Don't guess file names; list them in the map definition.
- `map_area.py` never saves the `.blend`. Keep it that way.
- In `Forest.blend` the collection `Ladders` is inside `Guide (do not edit)`, because the current check would report it as lost anywhere else. That collection has `hide_select` on, and **objects in it can't be selected for the export**. Linking them to the scene's own collection first, in memory, solves it (tried, works).
- `ladder()` in the greybox uses `scene.ladders[0]`. Add new greybox ladders at the end of the list.
- An uncommitted change in `Ladder.js` made the drawn ladder iron and gave it brackets and feet (`bracketMesh`). The line numbers here include it.

---

## Approaches considered

| Topic | Chosen | Why not the others |
| :--- | :--- | :--- |
| Where the model lives | Its own file, `<area>_ladders.glb` | Inside `<area>_visual.glb` it is merged with everything else and drawn a second time next to the game's own. A folded ladder couldn't drop |
| How the game finds it | The property `marker` | Object names clash with the marker's name in Blender. The nearest marker by distance breaks as soon as something moves |
| How it gets into `Ladder` | `useModel()` on a finished ladder | A constructor option needs the model before the ladder exists. The greybox is built without waiting for files, and a model that doesn't fit would need a second way back to the drawn one |

---

## Engine changes

None. If a phase turns out to need one, stop and ask, as `.claude/CLAUDE.md` describes.

---

# Phase 1: The map tool

**Status:** DONE
**Also read:** the text at the top of `tools/blender/map_area.py`, `load()`, `start()`, and the end of the file (`__main__`)

- [x] **1.1 Know the collection.** `Ladders` is an optional sixth collection. Don't add it to `WORK`, because a missing one is an error there.
  - `start()`: create it, empty, next to the others.
  - `check()`: count its objects as known, so they aren't reported as "in no working collection". `objects_in()` already finds a collection by name wherever it is.
- [x] **1.2 Check the models.** In `check()`, only for objects in `Ladders`. H = the marker's `rungs` × 0.375. The size is measured in the object's own space, with modifiers applied.

  | Finding | Kind |
  | :--- | :--- |
  | Not a mesh, no `marker` property, or no marker of that name in `Markers` | Error |
  | Two objects with the same `marker` and the same `part` | Error |
  | Origin more than 5 cm from the marker, or for `part` = `folded` from the point H above it | Error |
  | Rotation differs from the marker's by more than 1°, or the scale isn't 1 | Error |
  | Ladder: lowest point not between -0.25 and +0.05, or highest not between H - 0.05 and H + 0.25 | Error |
  | More than 2,000 triangles, or more than 2 materials | Warning |

  - The texture limit (`MAX_TEXTURE`) also applies to them. Leave them out of the area's triangle and material counts and print a line of their own, for example `Ladders: 1 model, 1,612 triangles`.
  - Reason for the errors: `Ladder` puts the model exactly on the marker, so an offset in Blender would silently disappear in the game.
- [x] **1.3 Export them.** In `export()`:
  - Write `<area>_ladders.glb` with the inner `write()`. Skip it without an error if there are none.
  - They need the same move into game coordinates as the other collections, `export_extras=True` (that carries `marker` and `part` over), and the selection fix from the gotchas. Don't turn on `export_extras` for the other files, or they all change.
- [x] **1.4 A command for the ladders alone:** `export ladders`. It runs the check, then writes **only** `<area>_ladders.glb`: no markers, no other `.glb`. Split `export()` so both commands share the code. Update the text at the top of the file and the `__main__` block.
  - Reason: a ladder can then go into the game without everything else in the file.

**Checks**

1. Run `check` and `export ladders` on `../soulslike assets/World/Forest.blend`. This only reads the file, so Blender may have it open at the same time. The command is at the top of the script.
   - Expected: 0 errors, `1 model, 1,612 triangles`, and a new `public/models/map_v2/forest_ladders.glb` of about 0.3 MB.
2. `git status`: the only new file in `public/` is that one. The four other forest files are unchanged.
3. Without saving, move the ladder 20 cm in a script and run `check()`: one error that names the object and the distance. Then the same with a rotation of 180°.
4. `start` with a throwaway file outside the project: it has the empty collection `Ladders`, and `check` reports the same as before this phase for that area.

**Review gate:** stop, report, wait for the user.

---

# Phase 2: A ladder can wear a model

**Status:** DONE
**Also read:** `Game/scenes/GreyboxScene.js` (~100 to 140), `Game/scripts/core/SceneCleanup.js`, `Game/entities/ladderClimb.js` (the constants)

- [x] **2.1 `Ladder.useModel(model, foldedModel = null)`** in `Game/entities/Ladder.js`. Returns `true` if the model was taken, `false` if the drawn ladder stays.
  1. Measure the model in its own space: reset its position and rotation, then take a `Box3`. Refuse it with a `console.warn` that names the ladder and both heights if the top isn't within 0.25 m of `this.height`, or if the foot is more than 0.25 m from 0.
  2. Take the drawn parts out of `ladderGroup`. Dispose only `rungMesh` and `bracketMesh`, and set both to `null`.
  3. Hang the model in `ladderGroup` with no rotation, 1 m scale, and `y = -this.height`, because that group's origin is at the top.
  4. With a `foldedModel`: do the same in `bundleGroup`. **Its origin differs:** that group stands at `(0, height, BUNDLE_Z)`, and the folded model's origin is right above the rungs, so its position is `(0, 0, -BUNDLE_Z)`. Without one the drawn bundle stays.
  5. `castShadow` and `receiveShadow` on every mesh, as `_buildModel()` does.
  - Don't touch `visible` of the two groups. The folded state decides that, and it may have been loaded from the save.
  - Edge case: called while `_dropping` runs. Allowed, it changes nothing about the drop.
- [x] **2.2 `destroy()`** has to work without `rungMesh` and `bracketMesh`. A `useModel()` that arrives after `destroy()` (the player left the greybox while the file was loading) must do nothing and return `false`.
- [x] **2.3 Test ladders** in `createGreyboxScene()`: one block 9 m high with two ladders of 24 rungs at the **end** of `scene.ladders`. Their ids are `GREYBOX_MODEL` (on one side, unfolded) and `LADDER_TEST_MODEL` (on the opposite side, `folded: true`).
  - Use `addLadderBlock(4, 9, x, z)`. Suggested place: x 36, z 2. *Assumption: that spot is free and on the ground plate.* Move it if not.
  - Load `/models/map_v2/forest_ladders.glb` once per ladder with `game.Assets.instantiate()`, find the object whose `userData.marker` is `LADDER_FOREST_CLIFF`, and call `useModel()`. A failed load only warns.
  - Reason: the greybox tests everything without the new map.

**Checks:** `npx vite build` after each task, then in the greybox:

1. `GREYBOX_MODEL` is the forged iron ladder: arms to the wall, plates on the floor, hooks on the edge above. No second ladder shines through.
2. Climb up and down, get off at both ends, slide down. Hands and feet meet the rungs over the whole height.
3. From above, kick `LADDER_TEST_MODEL` down. Before that the drawn bundle shows. It drops, bounces twice, and the modelled ladder stands there.
4. Leave the game and come back: `LADDER_TEST_MODEL` is still down, with the model. `closeAll()` raises it again after a reload.
5. The other three greybox ladders look and work as before.
6. Change the address in the code to a file that doesn't exist: one warning, and both ladders are the drawn ones and can be climbed. Change it back.
7. Go to the world and back to the greybox twice. No errors, and `renderer.info.memory.geometries` doesn't grow from one round to the next.

**Review gate:** stop, report, wait for the user.

---

# Phase 3: The world finds them by itself

**Status:** TODO
**Needs:** `Game/maps/v2.js` and the map switch from Phase 1 of `MAP_LOADER_PLAN.md`
**Also read:** `createWorldScene()` (~1142 to 1215), `Game/maps/v2.js`, `Game/scripts/core/Mechanisms.js` (`isOpened()`)

- [ ] **3.1 Map definition.** Optional field `ladderModels`: a list of addresses. In `v2.js`: `["/models/map_v2/forest_ladders.glb"]`. Leave the MVP definition alone. Don't add the files to `getMapPreloadUrls()`: a failed preload stops the whole game from starting, and a ladder's looks aren't worth that.
- [ ] **3.2 `createWorldLadders(scene, modelUrls = [])`** in `WorldLadders.js` becomes `async`.
  1. Load all files at the same time. A file that fails gives one warning and is skipped.
  2. Collect the objects by `userData.marker` and `userData.part`.
  3. Go through `LADDERS` as today and call `useModel()` where a model exists.
  4. Then every model whose marker isn't in the table: make a ladder with the marker's name as `id`, and `rungs` and `folded` from `marker.properties`. Skip it with a warning if the marker is missing or has no `rungs`.
  - Reason for step 4: this is what lets the game find a ladder that no code mentions.
  - Keep the ids in `LADDERS` as they are. Saved games use them for ladders that were kicked down.
- [ ] **3.3 Call it.** In `createWorldScene()`: `await` it and pass `mapDef.ladderModels`. It must stay before `enterScene()`, where the colliders register.
  - GavMS's loader work also edits this function. Keep this to the one line, and tell the user so they can warn GavMS.
- [ ] **3.4 Written guides.** Describe the ladder model from **Context** in plain words for teammates who use Blender by hand:
  - `.agents/skills/soulslike-map-builder/references/map_building_guide.md`: the ladder row in the table (~55), "Ladders" (~293) and Section 7 (~304, the sixth, optional collection). An area doesn't have to model its ladder; without a model the game draws one.
  - `map_forest.md` (~83) and `map_town.md` (~71): what the wall behind the ladder needs. The forest's ladder is already modelled. The town's ladder is folded and may get a model of its raised state too.
  - `.agents/skills/soulslike-dev-handoff/references/architecture_and_gotchas.md` (~317): `useModel()`, `ladderModels`, and that such a file is never optimised.

**Checks:** `npx vite build` after each task, then on the new map:

1. `goTo()` the forest's ladder: the forged iron ladder stands against the board wall, its hooks lie on the platform, and there is only one ladder.
2. Climb it both ways, once with an enemy following.
3. The town's ladder has no model yet: it is still the drawn one, raised, and can be kicked down.
4. Take the forest's entry out of `LADDERS` for a moment: the same ladder is there and can be climbed. Put it back.
5. Rename the file in `ladderModels` for a moment: one warning, and the game starts with the drawn ladder. Put it back.
6. Start the game on the MVP map: no ladders, no new warnings.

**Review gate:** stop, report, wait for the user. After the last confirmation set the plan to `DONE` and update the handoff.

---

## Risks

| What could break | Look here first |
| :--- | :--- |
| The model stands 9 m too high or low | `ladderGroup` has its origin at the top (2.1, step 3) |
| The ladder faces away from the wall | The object's rotation in Blender isn't the marker's. The check of 1.2 should have caught it |
| `forest_ladders.glb` is empty (about 240 bytes) | The objects weren't selected, because the Guide collection has `hide_select` on |
| Hands miss the rungs | The model's rungs aren't at k × 0.375 m. The check only measures the ends, so look at the model |
| Two ladders in one place | The ladder was also in `Visual` or `Props`, or the drawn parts weren't taken out (2.1, step 2) |
| Merge conflict in `createWorldScene()` or `WorldLadders.js` | GavMS's loader work, `MAP_LOADER_PLAN.md` 1.x and 2.7 |

## Assumptions

- The greybox spot in 2.3 is free. Not checked in the game.
- `Game/maps/v2.js` will have the shape that `MAP_LOADER_PLAN.md` describes. It doesn't exist yet.

## Deviations

- **Phase 2 (Task 2.3):** Placed the 9 m modelled-ladder test block at `(26, -12)` instead of `(36, 2)`, because the greybox's `64 × 64` ground plate ends at `x = 32`.

## Clarifications

None yet.
