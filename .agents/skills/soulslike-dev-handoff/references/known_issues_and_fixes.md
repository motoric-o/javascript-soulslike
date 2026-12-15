# Known Issues & Needed Fixes

All items below were verified directly against the codebase. Address **P0** items first before expanding world content.

---

## P0 — Gameplay Bugs & Physics Defects

### 1. Dead Enemies Leave Solid Invisible Colliders
- **Where:** `Game/entities/Enemy.js` (`die()` lines ~156–181, `resetToSpawn()` lines ~183–203)
- **Root Cause:** `die()` hides `this.model.root.visible = false` and disables `this.hurtboxRig.enabled = false`, but never disables the Rapier physics collider/rigidBody. Dead enemies remain invisible capsule walls that block the player and other enemies.
- **Fix:** Call `this.model?.collider?.setEnabled?.(false)` in `die()` and `this.model?.collider?.setEnabled?.(true)` in `resetToSpawn()`.

### 2. Broken Three.js Helper Imports (Vite Build Warnings)
- **Where:** `Engine/Util/ThreeHelpers.js` (lines 7–9, 39–45)
- **Root Cause:** `disposeObject`, `worldToScreen`, and `screenToWorld` delegate to `THREE.disposeObject`, `THREE.worldToScreen`, and `THREE.screenToWorld`, which do not exist in Three.js. Every `npx vite build` emits 3 `[IMPORT_IS_UNDEFINED]` warnings and calling them at runtime throws `TypeError`.
- **Fix:** Implement real Three.js disposal traversal (geometry + material/textures) and `Vector3.project(camera)` / `unproject(camera)` helpers directly in `Engine/Util/ThreeHelpers.js`.

### 3. No Out-of-Bounds / Void Kill Plane
- **Where:** `Game/scripts/core/MainLoop.js` (update loop, lines ~187–241) and `Game/scenes/WorldScene.js`
- **Root Cause:** No minimum-Y check exists for the player. Falling off a cliff or ledge in `WorldScene` causes infinite freefall without triggering death/respawn.
- **Fix:** Add a kill-plane check in `MainLoop.js` (e.g., `if (player.state !== STATES.DEAD && player.model.getPosition().y < -95) player.takeDamage(99999)` or force `STATES.DEAD`) tuned below Area A3's lowest playable floor (`L05` is around `y ≈ -52`).

---

## P1 — Combat, World & Rendering Issues

### 4. Directional Shadow Frustum Fixed at World Origin (`extent: 90`)
- **Where:** `Game/scenes/WorldScene.js` (lines 191–195)
- **Root Cause:** `env.addDirectionalLight(..., { castShadow: true, mapSize: 2048, extent: 90 })` centers the shadow orthographic camera at `(0, 0, 0)`. Area A2 (`x ≈ 240`) and Area A3 (`x ≈ 235`) are outside `[-90, +90]`, so dynamic shadows disappear once the player leaves the Forest.
- **Fix:** Add a per-frame `scene.updateShadowTarget(playerPos)` helper that snaps the directional light & target to texel-aligned steps around the player (e.g., `extent: 45–60`, snapped to `texelSize = (extent * 2) / mapSize` to prevent shadow shimmering).

### 5. Leashed Enemies Stop in Place Instead of Returning to Spawn
- **Where:** `Game/entities/EnemyAI.js` (lines ~325–333)
- **Root Cause:** When `dist > this.aiCfg.leashRange`, the enemy immediately switches to `AI_STATES.IDLE` at its current world coordinates rather than walking back to `this.enemy.spawnPos`.
- **Fix:** Add an `AI_STATES.RETURN_HOME` state that walks back toward `this.enemy.spawnPos` (ignoring player until back or re-aggro'd) and resets HP/posture once home, or teleport-resets when out of sight.

### 6. Resting at Memory Echo Lacks `player.invulnerable = true`
- **Where:** `Game/entities/MemoryEcho.js` (`_playRestAnimation()` lines ~291–320, and stand-up callback)
- **Root Cause:** `_playPrayAnimation()` sets `player.invulnerable = true` during activation, but `_playRestAnimation()` does not. Although resting resets enemies to spawn, any nearby aggro or transition hit could interrupt the rest menu.
- **Fix:** Set `player.invulnerable = true` in `_playRestAnimation()` and restore `player.invulnerable = false` when `Rest_Up` completes (or on scene travel).

### 7. GPU Resource & Debug Mesh Leaks Across Scene Fast Travel
- **Where:** `Game/scripts/core/MainLoop.js` (`cleanupActiveLoop()` lines 52–76), `Game/entities/EnemyAI.js` (`_debugBladeMesh`), `Game/scenes/WorldScene.js`
- **Root Cause:** Fast-traveling (`greybox <-> world`) unregisters Rapier bodies and hurtboxes, but never disposes exiting scene geometries (50m merged world chunks), cloned enemy/NPC materials, `ParticleEmitter` buffers, or enemy `_debugBladeMesh` meshes.
- **Fix:** Implement `disposeObject()` in `ThreeHelpers.js`, add `Enemy.destroy()` (cleaning `_debugBladeMesh`), and dispose exiting scenes in `cleanupActiveLoop()` / `SceneManager.enterScene()`.

---

## P2 — Polish & Feedback Gaps

### 8. Instant Enemy Vanish on Death & Silent Loot Drops
- **Where:** `Game/entities/Enemy.js` (`die()` lines 156–181)
- **Root Cause:** Killed enemies immediately set `model.root.visible = false` with no death animation or dissolve, and `drops` (e.g., `Memory Shard`) are silently added to `player.inventory` without notifying the player.
- **Fix:** Support `config.animations.death` (or a brief fade/collapse timer) before hiding, and add a reusable HUD item-pickup toast in `ScreenBanner.js` or `PlayerHUD.js`.

### 9. Large Single JS Bundle (~5.5 MB)
- **Where:** Vite build output (`dist/assets/index-*.js`)
- **Root Cause:** Three.js, Rapier3D, and all scenes/data are bundled into one chunk.
- **Fix:** Add `vite.config.js` `build.rollupOptions.output.manualChunks` (splitting `three` and `@dimforge/rapier3d-compat`) and optionally dynamic-import `WorldScene.js`.
