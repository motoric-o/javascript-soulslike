# Known Issues & Needed Fixes

Issues 1 to 9 from the earlier list (dead colliders, ThreeHelpers, kill plane, shadow area, leash return, rest i-frames, scene GPU leaks, enemy death and loot feedback, bundle size) were fixed by the Bugfix and Stability plan. No P0 or P1 items are open.

Observations from that work, not yet fixed:

### 1. Lower Kingdom Navmesh Is Tight Around Furniture
- **Where:** `public/models/map/navmesh_lower.glb`
- **Detail:** About 1 in 8 simulated trips got stuck. Widen the navmesh margin in Blender before spawning enemies there.

### 2. Navmesh Ignores Moving Gates and Doors
- **Detail:** Enemies sidestep at a gate closed by script but won't find another route.
