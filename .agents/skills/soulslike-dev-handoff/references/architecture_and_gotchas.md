# Architecture Invariants & Hard-Won Gotchas

Read this before modifying rendering, animations, camera collision, input contexts, or scene transitions.

---

## 1. Animation & 240Hz Post-Mixer Transforms
- `renderCallbacks` run every display frame (up to 240Hz), while `AnimationMixer` may update at fixed physics/step intervals.
- Any post-mixer bone override (e.g., `PlayerControls.updateHeadLookAt()`, `updateSwordCarryPose()`, `EnemyAI.updateHeadLookAt()`, `MemoryEcho.updateHeadLookAt()`, `BlacksmithNPC.updateHeadLookAt()`) **must** cache `_lastBaseQuat` and `_lastOutputQuat` and restore `_lastBaseQuat` when `bone.quaternion.equals(_lastOutputQuat)` — otherwise rotations compound exponentially every render frame!
- **Masked Upper-Body Clips:** Full-body clips like `ShieldBlock` and `WeaponBlock` are masked in code (`R15_MASKS.UPPER_BODY` / `*_NoLeftArm` in `Player.js`). Keep baked Blender clip names clean without `_Upper`.
- **Clip Duration:** Always read actual clip duration from `model.actions.get(clipName)?.getClip?.()?.duration` (e.g., `Riposte`) rather than hardcoding durations.

---

## 2. WorldScene Optimization & Map Markers
- **Chunk Merging (`Game/scenes/WorldScene.js`):**
  - Static opaque meshes are merged into `50m` spatial chunks keyed by `(chunkX, chunkZ, material.uuid, fullAttributeSignature, castShadow)`.
  - **Never strip geometry attributes** (`color`, `uv1`, `tangent`) in `prepareWorldGeometry()` — stripping them turns terrain/prop textures black.
  - **Never merge truly `material.transparent` meshes** — merging breaks depth sorting. Foliage materials exported as `BLEND` (bark, leaves, flowers, vines) are converted by `makeFoliageCutout()` (`alphaTest 0.5`, depth write on) before this check, so they are merged and cast shadows but do not receive them (`receiveShadow = alphaTest === 0`). Anything still transparent stays in `fallbacks` and is reparented via `optimizedGroup.attach(fb)`.
  - **Shadows:** `createShadowFollower()` moves the sun and its target to the player each frame (`scene.updateShadowTarget(playerPos)`, called from `MainLoop`). Fade shadows with `light.shadow.intensity`, **never** by toggling `castShadow`, which recompiles every lit material. Underground lighting (`createUndergroundDimmer`) changes light intensity only.
- **Map Markers (`public/models/map/markers.json`):**
  - Always query via `scene.getMarker(name)` and read **`m.position`** (not `m.pos`!).
  - `WorldScene` height culling: `surfaceVisualRoot.visible = playerY > -30`, `lowerVisualRoot.visible = playerY < -18`.
- **Fog API (`Engine/GameObjects/Scene/Environment.js`):**
  - Use `env.setExpFog(color, density)` for `THREE.FogExp2`. `env.setFog(color, near, far)` is linear `THREE.Fog` only.

---

## 3. Physics, Collision & Camera Raycasts
- **Camera Raycast Filtering (`Game/scripts/camera/CameraController.js`):**
  - Camera collision raycasts ignore objects by **`obj.tags`** (`["enemy", "npc", "camera_ignore"]`), **not** `collisionBlacklistTags`.
  - Any non-blocking prop/NPC/checkpoint that shouldn't snap the camera must push `"camera_ignore"` (or `"npc"`) into `tags`.
- **TargetDummy vs Enemy Shape:**
  - `TargetDummy` lives in `scene.lockableTargets` (not `scene.enemies`) and is itself a `ModelObject` (no `.model` wrapper). Any targeting/critical-strike helper scanning both must use `const model = target.model ?? target`.

---

## 4. Input Contexts & Scene Fast Travel
- **Input Listener Cleanup (`Engine/Core/InputManager.js`):**
  - Any UI/controller created per scene that registers `game.Input.onActionPressed(...)` **must** call `game.Input.offActionPressed(...)` in `destroy()` (e.g., `SystemMenu.destroy()`). Otherwise fast travel leaks duplicate listeners and double-pushes `INPUT_CONTEXTS.MENU`, locking gameplay inputs when closing menus.
- **Async Scene Switching (`Game/scripts/core/MainLoop.js`):**
  - `startMainLoop()` increments `_loopGeneration` in `cleanupActiveLoop()`, and `scene.bindToUpdate` exits immediately if `gen !== _loopGeneration` so the old scene cannot tick against nulled UI during `await loadAssets()`.
  - Persistent player state across scene travel is passed via `prevSnapshot` (`inventory`, `releasedSouls`, `memories`, `isTwoHanding`). Add any new persistent fields (e.g., `levels`, `openedGates`, `defeatedBosses`) to `prevSnapshot`!

---

## 5. Keybind & Combat Tuning Reference
- **Keybinds (`Game/config/game/game_keybinds.json`):**
  - `heal`: `R` (KBM) / `X` (Controller)
  - `toggleTwoHand`: `T` (KBM) / `Y` (Controller)
- **Block Stun (`PlayerControls.js`):** `blockStunTimer` (`0.5s`) forces `STATES.IDLE` and returns early in `updateStates()` so movement animations don't play while locked.
- **Enemy Parryability (`EnemyAI.js` & `Player.js`):** `Player.takeDamage()` checks `attacker?.ai?.isCurrentMoveParryable?.()` before granting a frontal parry.
- **Knockback Rule:** Knockback is applied **only** when a hit staggers or stuns (or on shield/weapon guard impacts with stability-scaled reduction).

---

## 6. Deaths, Resting, Enemies & Scene Cleanup
- Use `player.kill()` for deaths that must ignore i-frames and guarding (falling, scripted deaths). `takeDamage()` returns 0 during i-frames.
- `PlayerCombat.cancelAttack()` clears `player.invulnerable`, so always set i-frames **after** calling it.
- `Enemy` needs `_setColliderEnabled()` on death (off) and on `resetToSpawn()` (on). `enemy.isDead` is true while the body is still visible during the 1.6s death animation.
- Enemy drops are spawned as a `LootOrb` (`scene.lootOrbs`), removed in `resetToSpawn()`. The orb fires `loot:acquired` on pick-up. `ScreenBanner` shows the popup, pushes the `MENU` input context, and `ScreenBanner.destroy()` must unsubscribe from the event. `game.allowCameraInMenu` keeps camera look working while the popup is open.
- Dispose an exited scene only **after** `enterScene()`, and skip resources owned by the asset cache (`SceneCleanup.js`), since cloned models share geometry and materials with it.

---

## 7. Attacks, Ledges & Menus
- Attack steps and enemy moves can take a `windup` (`{ clipTime, duration }`); active windows are timed against the visible swing.
- `Game/combat/closeRange.js` adds a point-blank hit volume so attacks don't pass through a target that is touching the attacker.
- Ledge checks live in `Game/entities/groundChecks.js`: `getLedgePush` slides the player off an edge, `limitToGround` stops enemies walking off. The player climbs up to 65 degrees and slides above 60.
- Walking while a menu is open is intentional. Menus only block actions.
- Two-handing uses dedicated baked Blender clips in `Straightsword.fbx`: `SwordIdle` (1H idle), `SwordIdle_2H` (2H idle, masked to `SwordIdle_2H_Upper` in `Player.js` for 2H walk/jog over `Walk_Lower`/`Jog_Lower`), `WeaponBlock` / `WeaponBlock_Upper`, and `SwordSeq1_2H` / `SwordSeq2_2H` / `SwordHeavy_2H` selected via `EquipableItem.getCombo(isTwoHanding)` / `getHeavyAttack(isTwoHanding)` / `getIdleClip(isTwoHanding)`. `updateSwordCarryPose()` skips procedural right-arm twisting whenever an `"upper"` overlay is active so 2H carry/guard/heal hand alignment stays intact.

---

## 8. Enemy Navigation, Progression & Interaction
- `scene.nav` is set in `MainLoop.js` for the world scene only; without it enemies walk straight. One path search per tick is shared through `EnemyNavigator.budget`. Don't use `NavAgent`.
- Enemy AI tuning lives in `DEFAULT_ENEMY_CONFIG.ai` (`EnemyConfigSchema.js`), not in the per-enemy files.
- `levels` travels in `prevSnapshot`; `applyLevels()` never heals. Replace `player.stats.levels`, never edit it in place.
- Lost memories are module state in `scripts/core/LostMemories.js`, so they survive scene travel.
- One interaction target is picked per tick in `MainLoop.js` (orb first, else nearest Echo/NPC). New interactables must take `isTarget` and join that selection.
- While the pointer is locked, the software cursor (`UIManager`) only clicks elements with the `ui` class.
