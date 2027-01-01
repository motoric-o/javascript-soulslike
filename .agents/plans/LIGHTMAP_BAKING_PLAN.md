# Lightmap Baking Plan

**Status:** IN PROGRESS: the forest and the castle walls are baked and final (January 1, 2027), Phase 4 waits for the other areas
**Prototype Target:** `Forest.blend` (ready to batch-run on `Town`, `Castle`, and `Lower Kingdom` after the January 6 map hand-in)
**Related Plans:** `PERFORMANCE_PLAN.md`, `MAP_LOADER_PLAN.md`

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Design & prototype automated Blender Cycles lightmap bake script (`UV2` + sidecar WebP atlases) on `Forest.blend` | No | DONE (`tools/blender/bake_lightmaps.py`, 24s OptiX bake) |
| 2 | Integrate baked `lightMap` loading, static `castShadow` disable, tight dynamic shadow follower, and smaller point-light pool in `WorldScene.js` | No | DONE (`Game/scenes/WorldScene.js`, `Game/maps/v2.js`) |
| 3 | Measure FPS / GPU shadow-pass savings and validate visual parity (day/dusk lighting, dynamic entity shadowing, seam margins) | No | DONE (lead check: steady 240 FPS across the forest, meshes checked, final bake January 1, 2027) |
| 4 | Batch-run the bake pipeline across `Town`, `Castle`, and `Lower Kingdom` after the January 6 final map hand-in | No | TODO |

---

## Goal

- Bake combined static lighting (static sun/moon shadows, `LIGHT_*` marker lamps with wall occlusion, indirect bounce GI, and ambient occlusion) onto `UV2` (`TEXCOORD_1`) of static `Visual` meshes.
- Eliminate static world geometry from the real-time shadow pass (`castShadow = false` on static world meshes) and shrink `createShadowFollower` to a tight dynamic-only shadow map (e.g. `1024px`, ~25–30 m around Orin).
- Shrink the active real-time point-light pool in `WorldScene.js` from 8 lights down to 2–3 (for dynamic actors and nearby props).
- Keep the baking pipeline fully automated so all four redesigned map areas (`Forest`, `Town`, `Castle`, `Lower Kingdom`) can be baked reproducibly in headless Blender without breaking `tools/blender/map_area.py` checks.

## Non-goals

- Baking unique lightmaps onto `Alt+D` instanced `Props` (trees, rocks, grass, bushes). Instanced `Props` remain in the scene as **shadow casters only during the Cycles bake** and continue using real-time directional/hemisphere/pooled lighting in-game.
- Changing `Engine/` or modifying `public/models/map/` (legacy MVP map).
- Embedding `> 1024 px` lightmap textures directly into `.blend` material slots (would break `map_area.py -- check`'s `MAX_TEXTURE = 1024` and `MAX_MATERIALS = 15` rules).

---

## Architecture & Pipeline

### 1. Automated Blender Cycles Bake Script (`tools/blender/bake_lightmaps.py`, TBD)
- Runs headless against any area `.blend` (`Forest`, `Town`, `Castle`, `Lower Kingdom`) **without mutating the source `.blend` permanently** (or writes a baked export copy).
- **Scene setup during bake:**
  - Keeps `Visual` meshes as lightmap receivers and casters.
  - Keeps `Props` (`Alt+D` instanced trees, rocks, ruins) enabled as **shadow casters during Cycles baking** so tree canopies and boulders bake natural shadows onto terrain and architecture.
  - Spawns Cycles lights matching the area's sun/moon direction and every `LIGHT_*` marker in `Markers` (respecting wall/room occlusion).
- **UV2 & Atlas Packing:**
  - Generates a clean non-overlapping `UV2` channel (`TEXCOORD_1`, exported automatically by glTF when `export_texcoords=True`) on static `Visual` meshes with generous island margin (`8–16 px` at target atlas resolution) to prevent mipmap seam bleeding.
  - Supports **multiple atlases per area** (e.g. `2–4 × 2048px` WebP sidecar images such as `<area>_lightmap_0.webp`) so large outdoor areas like `Forest` (`800 × 525 m` ground) retain crisp texel density on paths, ruins, and architecture.
  - Emits a lightweight manifest (`<area>_lightmaps.json`) mapping mesh/material/atlas group names to their sidecar lightmap texture paths and intensities.

### 2. Three.js Loader & Lighting Changes (`WorldScene.js`)
- Load the area's sidecar lightmap textures (`SRGBColorSpace` or linear matching bake output) and attach `material.lightMap` + `material.lightMapIntensity` to static world `Visual` meshes (using `UV2` / `channel = 1`).
- Set `castShadow = false` on static world meshes once lightmapped.
- Shrink the dynamic shadow map (`createShadowFollower`) to dynamic entities/objects only (`1024px`, ~25–30 m frustum centered on Orin).
- Reduce the active real-time point-light pool from `8` to `2–3` lights so Orin, enemies, and instanced `Props` still receive crisp local illumination near active lamps/campfires.

---

## Key Design Decisions to Resolve During Phase 1 Prototype

1. **Preventing double-lighting on static `Visual` meshes:**
   - Three.js `MeshStandardMaterial.lightMap` is **additive** on top of live `DirectionalLight` and `PointLight` contributions.
   - Choose one approach and lock it during the `Forest.blend` prototype:
     - **Option A (Indirect + Lamps Bake):** Bake indirect GI, AO, and static `LIGHT_*` lamps into `lightMap`, while keeping the live directional sun light for direct sun + specular.
     - **Option B (Full Combined Static Bake):** Bake full static sun/moon + lamps + GI + AO into `lightMap`, and suppress live directional/point light contribution on lightmapped static meshes (e.g. via a minimal `onBeforeCompile` hook or Three.js light layers) while dynamic actors and `Props` remain lit by live lights.
2. **Dynamic actor shadowing indoors / behind walls (`Town`, `Castle`, `Lower Kingdom`):**
   - If static `Visual` meshes have `castShadow = false`, Orin and enemies walking indoors or behind walls could still catch the live directional sun light.
   - Evaluate keeping `castShadow = true` on a low-poly proxy (e.g. `Colliders` or `Far` meshes rendered depth-only / shadow-only) vs. indoor shadow-zone attenuation on dynamic entities.
3. **Sidecar compatibility with `map_area.py`:**
   - Keep `map_area.py -- check` passing with `0 ERRORS` by storing lightmaps strictly as sidecar files in `public/models/map_v2/` rather than assigning them to `.blend` materials.

---

## Rollout Plan

1. **Prototype on `Forest.blend` first:** Validate `UV2` packing, Cycles bake speed/denoising, multi-atlas splitting (`Ground` vs. structures), sidecar WebP export, and `WorldScene.js` attachment + shadow frustum shrinkage.
2. **Stress-test indoor occlusion & `LIGHT_*` lamps:** Once `Town`, `Castle`, and `Lower Kingdom` reach final hand-in (after January 6), test interior rooms, doorways, and dense lamp clusters, then batch-bake all four areas.
