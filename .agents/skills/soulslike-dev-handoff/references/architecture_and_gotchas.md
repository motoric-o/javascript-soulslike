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
  - **Never merge `material.transparent` meshes** (e.g., tree leaves) — merging breaks per-tree depth sorting and causes leaves to flicker see-through near screen edges. Keep them in `fallbacks` and reparent via `optimizedGroup.attach(fb)`.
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
