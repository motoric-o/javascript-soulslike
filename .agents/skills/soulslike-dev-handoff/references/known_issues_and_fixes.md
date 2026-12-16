# Known Issues & Needed Fixes

Issues 1 to 9 from the earlier list (dead colliders, ThreeHelpers, kill plane, shadow area, leash return, rest i-frames, scene GPU leaks, enemy death and loot feedback, bundle size) were fixed by the Bugfix and Stability plan. No P0 or P1 items are open.

Observations from that work, not yet fixed:

### 1. `MENU` Input Context Still Allows Movement Keys
- **Where:** `Game/entities/Player/PlayerControls.js` (movement direction code, `const ctx = (activeCtx === INPUT_CONTEXTS.MENU) ? ...`, around line 903)
- **Detail:** Movement reads the `MENU` context when it is active, so the player can still walk while a menu or the loot popup is open. The loot popup is meant to pause input. Check whether this is intended before relying on `MENU` to freeze the player.

### 2. Enemies Go `IDLE` Where They Stand When the Player Dies
- **Where:** `Game/entities/EnemyAI.js`, `update()` (the `!playerAlive` branch)
- **Detail:** An enemy that is chasing when the player dies stays `IDLE` at that spot instead of using `RETURN_HOME`. It is reset at respawn, so this only matters if enemies stop being reset on player death.

### 3. Lower Kingdom Navmesh Is Tight Around Furniture
- **Where:** `public/models/map/navmesh_lower.glb`
- **Detail:** About 1 in 8 simulated trips got stuck. Widen the navmesh margin in Blender before spawning enemies there.

### 4. Navmesh Ignores Moving Gates and Doors
- **Detail:** Enemies sidestep at a gate closed by script but won't find another route.
