# Performance Plan

**Status:** IN PROGRESS (December 30, 2026)
**Branch:** a new branch from `development`, suggested name `feat/performance`. The user creates it.
**Written:** December 30, 2026, against `d79ec5b`. Feature freeze is Saturday, January 9, 2027.

| Phase | Content | Edits `Engine/`? | New packages? | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Measuring tool, quick wins, graphics settings | No | No | DONE |
| 2 | Map optimizer script and lighter trees | No | Yes, development only | DONE |
| 3 | Instanced props with three levels of detail (LOD) | No | No | DONE |
| 4 | Areas: hide what can't be seen, show simple versions of what is far away | No | No | DONE |
| 5 | Compressed textures and smaller files (optional) | No | A separate program | TODO |

**Order:** 1 → 2 → 3 → 4. Phase 3 needs the files Phase 2 makes. Phase 4 can be built before Phase 3 if the redesigned map needs it sooner; only its trees will then pop in and out.
**If time runs short,** stop after any phase: each one leaves a complete game. Phases 1 and 2 give the most for the least risk. Phase 5 is only worth it if Phase 1 shows a memory or loading problem.

**New map:** areas and fixed heights on the redesigned map (4.4 to 4.7) are done in `MAP_LOADER_PLAN.md`. Don't do them twice.

**Before starting:** on December 30 another session had uncommitted changes in `SettingsPanel.js`, `MainLoop.js`, `DebugCommands.js` and `ShaderWarmup.js`. Wait until that work is merged, or the two will collide.

---

## Goal

- The game runs smoothly on the weakest team laptop, on the current (MVP) map and on the larger redesigned map.
- From the ruined camp, the cliff and the bridge, the player sees the whole journey ahead: the forest below, the bridge and the castle about 400 m away.
- Players can lower the resolution, shadows and detail distance in the settings.
- Teammates get clear limits for what they build (see **Rules for map builders**).

## Non-goals

- WebGPU, a different renderer, or any change to `Engine/`.
- Loading areas while playing. Every area still loads behind the loading screen; Phase 4 only decides what is drawn.
- Physics, navmeshes, enemy AI and animation cost. Don't start on them unless Phase 1 shows the graphics card isn't the limit.
- Changing the look of anything close to the player.
- The greybox and the epilogue scene, apart from the resolution setting.

---

## What was found

Read from the code and the map files. **No frame rate was measured**, so Phase 1 comes first and may change the order of the rest.

| Finding | Numbers |
| :--- | :--- |
| Triangles in `surface_visual.glb` | 1.11 million, all in one file for the forest and the town |
| Trees | About half of them. Most is **bark, not leaves**: dead trees have 109k bark triangles in one bark material alone |
| Triangles per tree | Dead tree 4,137, common tree 3,756, pine 3,504, margin tree 537 |
| Repeated models | 23 meshes are used 3 or more times, 541 copies in total. `buildOptimizedVisualGroup()` copies the geometry of every one when it merges |
| Memory for the surface geometry | 20.7 MB in the file, 72.6 MB once every copy is merged, and more in practice because `prepareWorldGeometry()` also removes the index |
| Textures | About 230 MB on the graphics card for the surface (38 at 1024 × 1024). An estimate: size × 4 bytes × 1.33 |
| Antialiasing | Runs twice. `WebGLRenderer` has it on (`Engine/Game.js` default), but the scene is drawn through the post-processing composer, which uses SMAA. The first only affects a full-screen rectangle |
| Graphics settings | Bloom, vignette and debug overlay only |

**Already good, keep it:** 50 m merged chunks, foliage as cutouts, a pool of 8 lights, no shadows from objects under 2.5 m, no shadow pass underground, surface hidden below -30 m.

---

## Context

**Read first, for every phase:**

- `Game/scenes/WorldScene.js`: `prepareWorldGeometry()`, `makeFoliageCutout()`, `buildOptimizedVisualGroup()`, `addMapBundle()`, `createShadowFollower()`, `createAtmosphereController()`, `createWorldScene()`
- `Game/scripts/Game.js`: `applySettings()`, `startGame()`
- `.agents/skills/soulslike-dev-handoff/references/architecture_and_gotchas.md`, Section 2

**Existing APIs to reuse:**

| Need | Use |
| :--- | :--- |
| Something called with the player's position each tick, also in cutscenes and behind the title screen | `scene.updateShadowTarget(playerPos)`. All callers already pass a position, so new per-tick work goes inside it and no caller changes |
| Something before every drawn frame | `game.renderCallbacks` (runs right before `game.Render.render()`) |
| Add a decoder to the model loader | `game.Assets.loader` is public, so `setMeshoptDecoder()` and `setKTX2Loader()` can be called from `Game/` |
| Free things when the scene is left | `scene.onExit.push(...)`, as the sky dome does |
| Resize the post-processing | `game.Render.setSize(game.settings.width, game.settings.height)` |

**Gotchas:**

- **Never toggle `castShadow`** at runtime. It recompiles every lit material. Use `light.shadow.intensity`, `autoUpdate` and `needsUpdate`.
- **Never strip attributes** (`color`, `color_1`, `uv1`, `tangent`) from map geometry. It turns textures black.
- The map has two attribute layouts: with vertex colours (427 meshes) and without (307). They can't share a merged mesh or a batch.
- `renderer.info.render` resets on every internal render call. With post-processing on, it only shows the last pass unless `renderer.info.autoReset` is off.
- `renderer.setPixelRatio()` doesn't resize the composer. Call `game.Render.setSize()` right after it.
- `disposeObject()` frees geometry and materials, but not the textures inside a `BatchedMesh`. Call its own `dispose()`.
- The lower map's `LOWER_HIDDEN_MAP_NODES` and `extractTemplates` find nodes **by name**. The optimizer must not rename, join or remove nodes in `lower_visual.glb`.
- `AshenWorld` walks through `scene.surfaceVisualRoot` to find glowing materials. Everything drawn on the surface must stay under that root.
- Colliders and navmeshes aren't touched by any phase. Footstep sounds depend on the name `COL_TERRAIN_F05`.

---

## Approaches considered

| Topic | Chosen | Why not the others |
| :--- | :--- | :--- |
| Repeated props | `THREE.BatchedMesh` | `InstancedMesh` needs one object per model per detail level and can't skip single copies that are out of view. `THREE.LOD` puts every tree back into its own draw call. `BatchedMesh` holds all levels, skips copies out of view by itself, and switches level with `setGeometryIdAt()` |
| Lighter models | A script with glTF-Transform and meshoptimizer | Blender's Decimate by hand is slow and has to be redone after every export |
| Far-away areas | One simple mesh per area | Keeping full areas visible to 400 m costs too much, and trees-only LOD does nothing for the castle |
| Hiding areas | A written table of what is visible from where | Automatic occlusion culling costs more work than it saves on a one-way map |

---

## Engine changes

| File, function | Change | Reason | Status |
| :--- | :--- | :--- | :--- |
| `Engine/Game.js`, `tick()` | At the start, a frame that comes earlier than `1000 / settings.maxFps` ms after the last one is skipped and asks for the next one. Without `maxFps`, or with 0, nothing changes | FPS limiter in the Graphics settings (asked for on December 31, 2026) | APPLIED, copy to the engine repository |

Nothing else needs one. If a phase turns out to, stop and ask, as `.claude/CLAUDE.md` describes.

---

# Phase 1: Measure, quick wins, settings

**Status:** DONE
**Also read:** `Game/ui/menu/SettingsPanel.js` (`render()`), `Game/config/game/game_settings.json`, `Game/scripts/core/DebugCommands.js`, `Game/scenes/EpilogueScene.js` (~1376 and ~1501), `Engine/Core/RenderManager.js`

- [x] **1.1 `perf()` console command.** New file `Game/scripts/core/PerfProbe.js`, installed where `DebugCommands.js` is installed, dev server only.
  - `perf(seconds = 5)` prints one table: average FPS, average and 95th percentile frame time in ms, draw calls, triangles, geometries, textures, pixel ratio, player position.
  - While it runs: set `renderer.info.autoReset = false`, and use one render callback that reads the counters of the previous frame and then calls `renderer.info.reset()`. Restore `autoReset` and remove the callback afterwards, also when the scene changes midway.
  - Reason: every later phase is judged with it.
- [ ] **1.2 Baseline.** Run `perf()` at the five spots under **Measurements** below, before changing anything else. Write the results there. Ask the user to run it on the weakest laptop too.
  - Run it again at half the window size. **If the FPS rises a lot, the graphics card's pixel work is the limit** (1.4 to 1.6 help most). If it hardly changes, the number of objects and triangles or the processor is the limit (Phases 2 to 4).
- [x] **1.3 Keep the index when merging.** `prepareWorldGeometry()` in `WorldScene.js`: clone instead of `toNonIndexed()` when the geometry has an index. Add "indexed or not" to the bucket key in `buildOptimizedVisualGroup()`, because `mergeGeometries()` fails on a mix.
  - Reason: a corner shared by six triangles is stored and calculated once instead of six times. Nothing changes visually.
  - Check that `extractCenteredPropTemplate()`, which uses the same function, still gives correct lamps, chandeliers and arches.
- [x] **1.4 One antialiasing.** Pass `antialias: false` to `new EngineGame({...})` in `startGame()`. SMAA stays on.
- [x] **1.5 `Game/scripts/core/GraphicsQuality.js`.** The one place that turns settings into renderer values.
  - `setPixelRatioCap(cap)`: replaces the direct `setPixelRatio()` calls in `WorldScene.js` (cap 1.5) and `EpilogueScene.js` (cap 1.5, then back to the default).
  - `applyGraphicsQuality(graphics)`: pixel ratio = `min(devicePixelRatio, cap) × resolution`, then resize the composer. Called from `applySettings()`.
  - `getShadowQuality()` and `getDetailScale()`, read by `WorldScene.js`.
- [x] **1.6 New settings.** Add to `graphics` in `game_settings.json` and as rows in the Graphics category. Saved games without them get the defaults, because `applySettings()` merges with `defaultSettings`.

  | Row | Key | Values | Default |
  | :--- | :--- | :--- | :--- |
  | Resolution | `resolution` | 50% to 100%, in steps of 10 | 100% |
  | Shadows | `shadows` | High, Medium, Low, Off | High |
  | Detail Distance | `detail` | High, Medium, Low | High |

  Detail Distance does nothing until Phase 3. **Hide its row until then.**
- [x] **1.7 Shadow levels.** `createShadowFollower()` in `WorldScene.js`:

  | Level | Map size | Area around the player | Redrawn |
  | :--- | :--- | :--- | :--- |
  | High | 2048 | 70 m (as today) | Every game tick, at most 60 times a second |
  | Medium | 2048 | 50 m | Every second tick |
  | Low | 1024 | 35 m | Every second tick |
  | Off | – | – | Never, `shadow.intensity = 0` |

  - Use `autoUpdate = false` and set `needsUpdate = true` on the ticks that redraw. This is safe while the player moves, because the sun's direction never changes.
  - `texel` has to be worked out again when the area or the size changes, or the shadow edges shimmer. After changing the area, call `updateProjectionMatrix()` on the shadow camera. After changing the size, dispose `shadow.map` and set it to `null`.

**Checks:** `npx vite build` passes. In the game:

1. Open the forest and compare with before: same trees, same colours, no black textures. Look closely at lamps and arches in the Lower Kingdom.
2. Edges of the bridge and roofs are as smooth as before (1.4).
3. Set Resolution to 50%: the picture gets softer at once, menus and HUD stay sharp. Back to 100%: sharp again.
4. Resize the window at 50%. The picture still fills it.
5. Go through all four shadow levels while walking. No flicker, no long freeze when switching.
6. Save the settings and reload the page. They are kept.
7. Play one ending with the epilogue, then return to the title. The resolution is still the chosen one.
8. Run `perf()` at the five spots and fill in the "After 1" column.

---

# Phase 2: Map optimizer and lighter trees

**Status:** DONE
**Also read:** `tools/build-character.js` (the style of the existing tool), `public/models/map/markers.json` (top part), `MAP_ASSETS` in `WorldScene.js`

**New development packages:** `@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions` (4.5) and `meshoptimizer` (1.3). All are MIT licensed, run only on our computers and add nothing to the game. Ask the user before installing.

- [x] **2.1 `tools/optimize-map.js`** with the script name `optimize:map`. The project is CommonJS and the packages are ES modules, so load them with `import()`.
  - **Input:** a map folder and a small config beside the script that lists its files. **Output:** `<map folder>/opt/`. **It never overwrites or deletes a source file.**
  - Register `ALL_EXTENSIONS`, or the WebP textures and glow strengths are lost.
  - It prints a table of triangles, copies and file size, before and after, and warns about anything over the limits in **Rules for map builders**.
- [x] **2.2 Split off the repeated props.** Every mesh used 3 or more times leaves the visual file and goes into:
  - `instances.glb`: each model once per detail level, named `<name>__LOD0`, `__LOD1`, `__LOD2`.
  - `instances.json`: the copies, as `{ "model": "DeadTree_3", "matrix": [16 numbers] }` in world space.
  - Skip copies with a negative scale (none today): mirrored copies draw inside out in a batch. They stay in the visual file.
  - Surface only. The lower map keeps its nodes, because the game finds them by name.
- [x] **2.3 Detail levels.** Triangle targets for the whole model:

  | Kind | LOD0 (near) | LOD1 (middle) | LOD2 (far) |
  | :--- | :--- | :--- | :--- |
  | Trees | 1,500 | 400 | 60 |
  | Bushes, ferns | 500 | 120 | None, hidden |
  | Rocks | As now | 150 | 40 |

  - **Bark, rocks and other solid parts:** `simplify()` from glTF-Transform with `MeshoptSimplifier`. It stops early when the shape would change too much, so check the numbers it reaches and raise `error` where needed.
  - **Leaves:** they are loose flat cards, which `simplify()` can't reduce well. Keep an evenly spread share of the cards and enlarge each about its own centre by `1 / √share`, so the crown looks as full as before.
  - **LOD2 trees:** a thin trunk and a few large leaf cards. Dead trees keep only the trunk and the main branches.
- [x] **2.4 Preview.** The script also writes `opt/preview.glb`: every model in a row with its three levels side by side. The user judges it **before** 2.5.
- [x] **2.5 Use the new files.** Add an optional `surfaceInstances` pair to `MAP_ASSETS`. When it's there, load `opt/` and put the LOD0 copies through the merging that exists today, so this phase already works without Phase 3. Add the new files to the preload list in `MainLoop.js`.

**Checks:** build passes. In the game:

1. The user approves the preview: near trees look nearly like the old ones from 3 m away.
2. Walk the whole forest and town: nothing is missing or moved. Tree trunks still stand where their colliders are.
3. Footsteps still sound like soil on the path and stone on the paving.
4. Run `perf()`. Expect surface triangles to drop from about 1.1 million to about 750,000. Fill in "After 2".

---

# Phase 3: Instancing with LOD

**Status:** DONE
**Also read:** `node_modules/three/src/objects/BatchedMesh.js`, `Game/scripts/core/ShaderWarmup.js`, `Game/scripts/core/SceneCleanup.js`, `Game/vfx/AshenWorld.js`

- [x] **3.1 `Game/scenes/PropBatches.js`.** `createPropBatches(library, copies, parent)` returns `{ update(cameraPos), dispose() }`.
  - One `BatchedMesh` per material, attribute layout and "casts shadows or not". A tree with bark and leaves is therefore one instance in two batches, and both must switch level together.
  - Run `makeFoliageCutout()` on the materials first (export it from `WorldScene.js`, or move it to its own file).
  - Same shadow rules as today: `castShadow` when the copy is at least 2.5 m tall, `receiveShadow` only when `alphaTest` is 0.
  - `perObjectFrustumCulled` stays on. `sortObjects` stays on: drawing near trees first saves work behind them.
  - Add it under `scene.surfaceVisualRoot`.
- [x] **3.2 Choosing the level.** By distance from the camera, multiplied by Detail Distance (High 1, Medium 0.75, Low 0.5):

  | Level | From | Shadow |
  | :--- | :--- | :--- |
  | LOD0 | 0 m | Yes |
  | LOD1 | 40 m | Yes, inside the shadow area |
  | LOD2 | 120 m | No need, outside it |
  | Hidden | 60 m for bushes and ferns, 600 m for trees and rocks | – |

  - A copy only switches back when it is 10% closer than the distance it switched at, so nothing flickers at the border.
  - Update 4 times a second, not every frame. Switch at once when the camera jumps more than 20 m (fast travel, cutscene cuts).
  - Call it from `scene.updateShadowTarget()` with the position of `game.camera`, not the player, so cutscenes with a far camera look right.
- [x] **3.3 Leaving the scene.** `scene.onExit.push(() => batches.dispose())`, which calls `dispose()` on every `BatchedMesh`.
- [x] **3.4 Show the Detail Distance row** hidden in 1.6.

**Checks:** build passes. In the game:

1. Walk toward a tree from 150 m. The changes at 120 m and 40 m are hard to notice. If they aren't, raise the distance before raising the triangles.
2. Turn the camera quickly in the dense forest: no trees popping in at the edges of the screen, and none of their shadows vanish.
3. Stand still at exactly 40 m from a tree and move the camera slightly: no flicker.
4. Fast travel between the camp and the courtyard five times. The `[SceneCleanup]` counts in the console don't keep growing.
5. Play the Ashen and Verdant endings: the forest and its glow look as before.
6. Try Firefox as well. It may not support drawing many copies in one call, and then only gets slower, not wrong.
7. Run `perf()`. Expect far fewer triangles and less geometry memory. Fill in "After 3".

---

# Phase 4: Areas and the far view

**Status:** DONE
**Also read:** `Game/config/atmosphere/presets.js` (`WORLD_ATMOSPHERE_ZONES`), `Game/cutscenes/CutsceneDirector.js` (~343), `Game/vfx/SkyDome.js`

This is what lets the player see the journey ahead. An area is drawn in one of three ways: **full**, **far** (one simple mesh) or **hidden**.

- [x] **4.1 Map definition.** New `Game/data/maps/mvp.js` that holds what `MAP_ASSETS` holds now, plus a list of areas. The redesigned map gets its own file with the same shape:

  ```js
  { id: "forest", visual: "...glb", farModel: "...glb", box: { min: [x, y, z], max: [x, y, z] },
    full: ["town"], far: ["castle"], fogDensity: 0.0045 }
  ```

  - `full` and `far` list the **other** areas drawn that way while the player is in this one. Everything not listed is hidden.
  - An optional `base` file is always drawn on the surface: large terrain, mountains and anything longer than 100 m.
  - Every area name in `full` and `far` must exist: throw a clear error on a typo.
- [x] **4.2 Split the MVP map.** The optimizer sorts meshes by their centre: x below 114 is the forest, the rest is the town, anything longer than 100 m is `base`. This gives a real test before the new map exists.
- [x] **4.3 Far models.**
  - **Redesigned map:** use the **plain-block version** of each area from the first building stage. It already has the right shape and size, so keep it when the art goes in.
  - **MVP map:** the optimizer makes one with `simplifySloppy` from meshoptimizer.
  - Either way: at most 8,000 triangles, one material with vertex colours and no textures, no shadows, no collider.
  - Paint the colours to match the average colour of the full version, or the switch will be visible.
- [x] **4.4 Switching.** Replace the visibility part of `scene.updateLevelCulling`:
  - The current area changes only when the player is inside another area's `box` **and** outside his own. Boxes may overlap at gates, so nothing flickers there.
  - Do it inside `scene.updateShadowTarget(focus)`, which has the full position. `updateLevelCulling(y)` stays as an empty function if removing it means editing its callers.
  - Prop batches (Phase 3) aren't hidden by area; their own distance rule handles them. Hide them only underground.
  - Keep the underground rule as it is now for the MVP map: surface hidden below -30, lower map shown below -18. The two overlap on purpose, for the lift.
- [x] **4.5 Fog per area.** `createAtmosphereController()` blends toward the current area's `fogDensity` over about 2 seconds, before the boss zones are applied. How much of an object shows through at each distance:

  | Density | Meant for | 40 m | 100 m | 400 m |
  | :--- | :--- | :--- | :--- | :--- |
  | 0.0022 | Camp, cliff, field and bridge | 99% | 95% | 46% |
  | 0.0045 | The MVP map, as today | 97% | 82% | 4% |
  | 0.035 | Deep forest | 14% | 0% | 0% |

  - Raise the camera's far plane to 900 for the redesigned map only.
- [x] **4.6 No freeze when an area first appears.** Hidden areas aren't sent to the graphics card until they are first drawn. Behind the loading screen, after `warmUpShaders()`, make every group visible once, turn off their frustum culling, render into a 1 × 1 target, then restore both. This may also fix the known freeze when entering the Forest (0.6 s) and the Castle Town (0.2 s).

- [x] **4.7 No fixed heights on the redesigned map.** With Geron's fountain kept at its current world position, the bridge is at about y = -39.4 and the Lower Kingdom floor at about y = -72.4 (its sunken room at -76.9). The rules made for the MVP map then fail: the kill plane (-70) would kill the player inside the Lower Kingdom, and the navmesh, culling, shadow and dimming limits (-16 to -30) would treat the forest and part of the town as underground.
  - Heights alone can't separate the two either, because the tall lower rooms reach up to about y = -36. Decide "underground" from the current area, and put the kill plane in the map definition.
  - Affects `WorldScene.js` (`killPlaneY`, `updateLevelCulling`, the `SHADOW_FADE_*` and `DIM_*` limits) and `WorldNavigation.js` (`LOWER_LEVEL_Y`). The MVP map keeps its current values.

**Checks:** build passes. In the game:

1. Walk from the camp to Geron's courtyard and back. Nothing disappears while it is in view.
2. Stand in the gate between two areas and step back and forth: no flicker.
3. From the forest trail, the far town has the right shape and size and matches the full town's colour when it switches.
4. Ride the lift both ways: never an empty view.
5. Play every cutscene with `playCutscene()`: no missing buildings.
6. Enter the town for the first time: no freeze.
7. Run `perf()`. Fill in "After 4".

---

# Phase 5: Compressed textures and files (optional)

**Status:** TODO
**Start only if** Phase 1 shows too much texture memory or slow loading, and the user says so.
**Also read:** `node_modules/three/examples/jsm/loaders/KTX2Loader.js`

- [ ] **5.1 Smaller geometry.** Add meshopt compression to the optimizer's output, and `game.Assets.loader.setMeshoptDecoder(MeshoptDecoder)` in `setGame()` (the decoder comes with three.js).
  - **Don't use the ready-made `meshopt()` function.** It also turns positions into whole numbers, and `prepareWorldGeometry()` writes world positions into the same array, which would break the map. Use `reorder()` and the `EXTMeshoptCompression` extension with the original number format.
- [ ] **5.2 KTX2 textures.** Needs the free KTX-Software program, 4.4 or newer, on the computer that runs the optimizer. **Ask the user before installing it.**
  - ETC1S for colour textures, UASTC for normal maps and leaves (ETC1S makes their cut-out edges ragged).
  - Copy the transcoder from `node_modules/three/examples/jsm/libs/basis/` to `public/basis/`. In `setGame()`, call `setKTX2Loader()` with a `KTX2Loader` after `detectSupport(game.renderer)`.
- [ ] **5.3 Clean up.** The original map files are no longer loaded, but still end up in the finished build because they are in `public/`. Propose where to move them and **ask the user first**.

**Checks:** build passes. Leaves, wood grain and text on props look as before from 2 m away. Loading time and the "textures" and memory numbers go down. Fill in "After 5".

---

## Measurements

Write FPS / draw calls / triangles. Same window size, full screen, 100% resolution, shadows High. A fast computer stops at its monitor's refresh rate, so compare draw calls and triangles there.

| Spot | Before | After 1 | After 2 | After 3 | After 4 | After 5 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Forest Camp, looking east | | | | | | |
| Second bandit group on the trail (70, -19) | | | | | | |
| Market plaza in the town (157, -3) | | | | | | |
| Geron's courtyard, during the fight | | | | | | |
| Final arena, during the fight | | | | | | |

**Target (a first guess, correct it after 1.2):** at least 50 FPS on the weakest laptop with Medium shadows, at most 500,000 triangles and 300 draw calls in one frame, shadows included.

---

## Rules for map builders

For everyone who builds an area of the redesigned map. The optimizer warns about anything over these limits.

| Rule | Limit |
| :--- | :--- |
| Full version of one area, without trees and repeated props | 150,000 triangles |
| Far version of one area | 8,000 triangles, one material |
| A tree | 1,500 triangles |
| A normal prop (barrel, crate, lamp) | 500 triangles |
| A landmark (gate, statue, fountain) | 8,000 triangles |
| Materials in one area | 15, shared with the other areas where possible |
| Textures | 1024 × 1024, and reuse the ones we have |

1. **Copy props with Alt+D in Blender, not Shift+D.** Alt+D keeps one shared model, which is what makes instancing work.
2. **Don't mirror copies** with a negative scale. Rotate them instead.
3. **Don't join trees and props into the buildings.** Joined ones can't be instanced.
4. **Keep the plain-block version** of your area. It becomes the far version.
5. **One file per area**, with all transforms applied to the buildings.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| Black or wrong textures after merging or batching | Attribute layouts mixed in one bucket, or an attribute lost in the optimizer |
| Trees look thin or bald from far away | The share of leaf cards and their enlargement in 2.3. Small cut-out leaves also shrink in smaller texture sizes, so lower `alphaTest` slightly for LOD2 |
| Visible jump when the castle switches to its far version | Its vertex colours, then the fog density |
| Everything gets slower on one computer after Phase 3 | It may lack multi-draw support. Print `renderer.extensions.has("WEBGL_multi_draw")` |
| Frame rate doesn't improve at all | The limit isn't graphics. Go back to 1.2 and record a profile in the browser before doing more |
| The new map isn't ready in time | Nothing is lost: Phases 1 to 4 all work on the MVP map |

## Assumptions to verify

- The tree and leaf targets in 2.3 look good enough. Only the preview can show it.
- glTF-Transform's `prune()` and `dedup()` keep the node names we need. Check the output's names, and leave those steps out if they don't.
- `simplifySloppy` gives a usable far version of the MVP town.

## Clarifications

None yet.

## Deviations

- **Phase 3 (PropBatches.js):** Raised base LOD distances from `40 / 120 / 60 m` to `100 / 220 / 120 m` (LOD1 / LOD2 / bush hide) after in-game review showed noticeable tree transitions at closer range. Medium and Low Detail Distance settings still tighten them to `75 / 165 / 90 m` and `50 / 110 / 60 m`.
  - **To do once the redesigned map loads:** readjust these distances (`LOD1_DIST`, `LOD2_DIST`, `HIDE_BUSH_DIST` in `Game/scenes/PropBatches.js`). More trees will fall inside 100 m there. The deep forest can use much shorter ones, because its planned fog (0.035) hides everything by 100 m; open areas (camp, cliff, bridge) should keep the current ones. That may need distances per area. Run `perf()` before and after. On the MVP map the props around the forest trail add up to about 325,000 triangles with these distances, against 169,000 with the planned ones (before off-screen copies are skipped, without shadows). This is not part of `MAP_LOADER_PLAN.md`, which GavMS is working on.
- **Phase 4 (mvp.js):** Added a `gate` transition area (`x = 55..150`) that keeps both `forest` and `town` full around the `x = 114` gate, so neither side switches to its far proxy while the player is near it.
- **Phase 4 (4.3, far models of the MVP map):** `simplifySloppy` deformed the town (ISSUE-1). The optimizer now keeps the original triangles that can be seen from the other area (`tools/far-visibility.js`, viewpoints in `areas.farViews`) and measures the texture colours. The limits of 8,000 triangles and one textureless material still hold.
