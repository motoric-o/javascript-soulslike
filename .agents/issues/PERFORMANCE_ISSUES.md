# Performance Plan Issues

## ISSUE-1: Far proxy models (`town_far.glb` / `forest_far.glb`) look deformed from the forest trail
- **Status:** FIXED (confirmed by the user in the game, December 30, 2026)
- **Plan task:** 4.3 Far models (MVP map)
- **Expected / actual:**
  - *Expected:* From the forest trail (`x < 65`), `town_far.glb` should have the right architectural silhouette and size of the town gatehouse and castle towers, matching the full version's colour when it switches.
  - *Actual:* `town_far.glb` looks noticeably deformed/blobby (e.g. gatehouse arch and roofline/dome behind it collapse into distorted low-poly shapes) when viewed from the forest trail before crossing into the `gate` transition zone (`x = 55..150`).
- **Steps to reproduce:**
  1. Load `world` scene at Forest Camp (`REST_MEMORY_ECHO_F05`).
  2. Walk east along the forest trail (staying at `x < 65`) and look toward the town gatehouse (`x ≈ 114`) and castle towers behind it.
  3. Happens every time while `forest` is the active area and `town` is drawn via `town_far.glb`.
- **Evidence:**
  - `npm run optimize:map` output: `town.glb` has 260 meshes / 168,299 tris → `town_far.glb` decimated to 6,041 tris (102.0 KB) via `MeshoptSimplifier.simplifySloppy` across all combined town geometry welded at `quantize = 200` (5 mm).
  - User visual review confirmed that darkening the vertex colors did not fix the geometric deformation of the gatehouse and buildings in `town_far.glb`.
- **Suspect code:**
  - `tools/optimize-map.js`, `buildFarProxyDocument()` (around lines 165–265) — combines all 260 town meshes (including small interior props/clutter + large architectural facades) into a single buffer and runs a single `MeshoptSimplifier.simplifySloppy(..., 8000 * 3, 1.0)` pass, which collapses architectural edges (arches, parapets, towers) unevenly.
  - `Game/data/maps/mvp.js`, `MVP_MAP.areas` — `town_far.glb` is visible at ~50–100 m from the forest trail (`x < 65` looking at `x = 114`), where `simplifySloppy` distortion is still clearly visible through the trees.
- **Attempts:**
  1. *Theory:* `town_far.glb` was visible too close to the gate (`x < 100`) and looked too bright/flat.
     *Change:* Added a `gate` transition zone (`x = 55..150`) keeping both `forest` and `town` full around the gate, and darkened `estimateMaterialLinearColor()` (~0.45×) in `tools/optimize-map.js`.
     *Result:* Near-gate loading works cleanly, but from the forest trail (`x < 65`) the distant `town_far.glb` geometry itself still looks visibly deformed.
     *Ruled out:* Pure brightness mismatch and close-range switch distance as the sole cause; the geometry produced by `simplifySloppy` on the combined 260-mesh town is too distorted at ~60–100 m.
- **Current code state:**
  - `gate` transition zone in `Game/data/maps/mvp.js`, darkened `estimateMaterialLinearColor()` in `tools/optimize-map.js`, and regenerated `opt/town_far.glb` / `opt/forest_far.glb` are currently applied.
  - Note: On the redesigned map (per 4.3), far models will use hand-built plain-block versions from Blender rather than `simplifySloppy`, so this deformation is specific to the auto-generated MVP far proxies.
- **Unknowns:**
  - Whether filtering out small interior/clutter meshes (e.g. props < 2–3 m) before `simplifySloppy` or using `simplify()` with higher error instead of `simplifySloppy()` on large buildings would preserve the gatehouse/tower silhouette cleanly for the MVP map, or whether the MVP map should simply keep `town` full / use a Blender plain-block proxy.
- **Resolution:**
  - *Cause:* `simplifySloppy` had to squeeze all 168,299 town triangles into 8,000, so it merged corners metres apart. Most of those triangles can't be seen from the forest: only about 8,500 ever cover 2 or more pixels from the trail.
  - *Fix:* `buildFarProxyDocument()` in `tools/optimize-map.js` no longer simplifies. The new `tools/far-visibility.js` draws the area into a depth buffer from about 150 viewpoints (`areas.farViews` in `tools/optimize-map.config.json`), with the base walls and terrain in front. The original triangles that cover at least 2 pixels are kept unchanged, up to the 8,000 limit, smallest dropped first.
  - *Colours:* `averageMaterialColor()` measures the real average colour of each texture. It replaces the guessed colours and the 0.45 darkening from attempt 1.
  - *Result:* `town_far.glb` has 8,000 triangles (659 KB) and `forest_far.glb` 3,624 (207 KB). From 30 random positions off the viewpoint grid, 0.45% of the town's pixels are at a wrong depth (more than 0.5 m), against 46.6% before. The forest has 0.87%.
  - *Limits:* the far model has no brick texture, so the two gate towers look plain beside the textured walls. It is only correct from the places in `farViews`: if an area's `box` in `mvp.js` changes, change the viewpoints too and run `npm run optimize:map`.
