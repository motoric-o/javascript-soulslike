# Architecture Invariants & Hard-Won Gotchas

Read this before modifying rendering, animations, camera collision, input contexts, or scene transitions.

---

## 1. Animation & 240Hz Post-Mixer Transforms
- `renderCallbacks` run every display frame (up to 240Hz), while `AnimationMixer` may update at fixed physics/step intervals.
- Any post-mixer bone override (e.g., `PlayerControls.updateHeadLookAt()`, `EnemyAI.updateHeadLookAt()`, `MemoryEcho.updateHeadLookAt()`, `BlacksmithNPC.updateHeadLookAt()`) **must** cache `_lastBaseQuat` and `_lastOutputQuat` and restore `_lastBaseQuat` when `bone.quaternion.equals(_lastOutputQuat)` — otherwise rotations compound exponentially every render frame!
- **Masked clips:** Full-body clips like `ShieldBlock` and `WeaponBlock` are masked in code (`Player.js`). Guards and carried weapons only hold the arms: `*_Arms` plays over `*_NoArms`. `Heal` and `PickUp` hold everything from the torso up: `*_Upper` plays over `*_Lower`. Keep baked Blender clip names clean without `_Upper`. Switching between masked copies, or between Walk, Jog and Sprint, keeps the stride going (`getStride()` / `keepStride()` in `locomotionRate.js`). That works because all three clips lead with the same foot at the same share of their length, so keep it that way in new clips. A shield guard in a sprint uses `Block_Sprint`, a copy of `Block_Upper` lifted by `SPRINT_LIFT` in `shieldClips.js`, because the sprint leans the body forward.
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
- **Skyboxes (`Game/vfx/SkyDome.js`):** `SkyDome.load(SKIES.night, { toward, fog, ... })` puts a photo of the sky (`public/textures/sky`, upper half only) behind everything. The horizon fades into the scene's own fog colour. The true ending's photo is only the part its fixed camera sees (`wide`, `high`), cut from a 16K one to stay sharp. In the world it is `scene.sky`; the atmosphere controller sets its `amount` and `tint` every frame (none underground), so anything that wants another sky sets them after the world does, like `AshenWorld`.
- **Forest ambience:** the recording has crackles and gaps, so only its clean parts are joined into a loop (`FOREST_LOOP` in `AreaAmbience.js`, also used by the true ending). It also has birds in it, but the sky is a night sky, so `below` in `AREA_AMBIENCE` filters out everything above its wind.
- **Camera shakes (`Game/scripts/camera/CameraShake.js`):** call `shakeCamera(strength, { at, range, duration })` from anywhere. Strength 1 is the biggest slam, 0.2 is barely felt. Leave `at` out for the player's own actions; with it the shake fades with distance. The strongest running shake wins, so they never add up. Cutscenes have their own shake (`CutsceneEffects`).
  - Shaking now: heavy blades (weight 8 or more, `HEAVY_BLADE`) on a hit or on the ground, other weapons' strong attacks on a hit, both beats of a critical, every `Shockwave`, hits taken, blocks, guard breaks, parries, grab hits, and the lift and shortcut gates coming to a stop.
- **Attacks after the player dies:** `EnemyAI._finishAttack()` lets a running attack play its whole clip (also the tail that `stateDuration` normally cuts), without follow-ups, then the usual recovery, and only then `RETURN_HOME`.
- **View of ripostes and backstabs from the back right:** `CameraController.startSideView()`, called by `PlayerCombat.startCritical()`. It drops the lock-on, ignores the look input, and picks the back right unless a wall is closer there or the camera is already on the left. It ends by itself when the critical does, then eases back behind the player over `returnTime` seconds; looking around only stops the turning. Tune it in `SIDE_VIEW`.
- **TargetDummy vs Enemy Shape:**
  - `TargetDummy` lives in `scene.lockableTargets` (not `scene.enemies`) and is itself a `ModelObject` (no `.model` wrapper). Any targeting/critical-strike helper scanning both must use `const model = target.model ?? target`.

---

## 4. Input Contexts & Scene Fast Travel
- **Input Listener Cleanup (`Engine/Core/InputManager.js`):**
  - Any UI/controller created per scene that registers `game.Input.onActionPressed(...)` **must** call `game.Input.offActionPressed(...)` in `destroy()` (e.g., `SystemMenu.destroy()`). Otherwise fast travel leaks duplicate listeners and double-pushes `INPUT_CONTEXTS.MENU`, locking gameplay inputs when closing menus.
- **Async Scene Switching (`Game/scripts/core/MainLoop.js`):**
  - `startMainLoop()` increments `_loopGeneration` in `cleanupActiveLoop()`, and `scene.bindToUpdate` exits immediately if `gen !== _loopGeneration` so the old scene cannot tick against nulled UI during `await loadAssets()`.
  - Persistent player state across scene travel is passed via `prevSnapshot` (`inventory`, `releasedEchoes`, `consumedEchoes`, `memories`, `isTwoHanding`). Add any new persistent fields (e.g., `levels`, `openedGates`, `defeatedBosses`) to `prevSnapshot`!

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
- **Death order:** the player dies and dissolves (1.3 to 4.1 s), "YOU DIED" appears in the middle of it (2.7 s), then the fade to black and the loading screen; the times are `DEATH_FLOW` in `MainLoop.js`. A boss's victory text comes when his body starts to dissolve (`BossEncounter._waitForVictory()`), stays for `VICTORY_SHOWN`, and his drops follow it. `deathLinger` in a boss config is the wait before the dissolve and `deathFade` its length. `boss:defeated`, the fog gate and the music fade still happen at the moment he falls.
- **Reverb:** a `SOUND_BANK` entry can have `reverb: { seconds, wet }`; `audio/reverb.js` renders it into the buffer once, when the file loads. The source must stay as long as the whole render (padded with silence), or the browser cuts the tail off.
- **Lower Kingdom reverb:** `audio/AreaReverb.js` is one live reverb shared by all world sounds (`playSfx()` and the torches). It fades in with the player's depth, from y -20 to y -45 (the lift ride), so the undercroft has none. Left out: names starting with `ui`, the names in `INTERFACE_SOUNDS` (`SoundFX.js`), music and the area ambience. Add a new menu or screen-text sound to one of the first two; a world sound that doesn't use `playSfx()` needs `sendToAreaReverb(sound)`. Loudness and length are in `AREA_REVERB`.
- **Loading screens mute all audio:** `showLoadingScreen()` and `hideLoadingScreen()` / `revealFromLoading()` in `Loading.js` fade a gain behind the audio listener (`listener.setFilter`), separate from the volume settings. Any new loading sequence that uses them is silent by itself. The end credits load the epilogue without a loading screen, so their music keeps playing.
- **Arriving at a Memory Echo** (fast travel in a scene or between scenes, and death): the black curtain closes, fast travel stays black for `TRAVEL_BLACK_HOLD` (1.2 s in `MemoryEcho.js`, because a new scene calls `stopAllSfx()` and the travel sound lasts 2 s), `showLoadingScreen()`, then `MemoryEcho.arrive(player)` holds the rest pose and gets up while `revealFromLoading()` fades in from black. Input stays blocked (`CUTSCENE` context) until he starts to get up, and he is invulnerable until he stands. The timings are constants at the top of `Loading.js`; the loading screen shows for at least 2.2 s.
- `Enemy` needs `_setColliderEnabled()` on death (off) and on `resetToSpawn()` (on). `enemy.isDead` is true while the body is still visible during the 1.6s death animation.
- Enemy drops are spawned as a `LootOrb` (`scene.lootOrbs`), removed in `resetToSpawn()`. The orb fires `loot:acquired` on pick-up. `ScreenBanner` shows the popup, and `ScreenBanner.destroy()` must unsubscribe from the event.
- **Controls stay on** during the item popup, NPC dialogue and the system menu's tab strip: none of them pushes an input context. `MainLoop.js` shares out their keys instead: `interactTaken` keeps the world from reacting to interact, the order is menu, popup, dialogue, and `controls.menuTookPress` keeps the B that closes the menu from also rolling. A panel (equipment, inventory...), the level-up and upgrade menus and the rest menu push `MENU`, which leaves only walking.
- Dispose an exited scene only **after** `enterScene()`, and skip resources owned by the asset cache (`SceneCleanup.js`), since cloned models share geometry and materials with it.
- **Shaders are compiled behind the loading screen:** `warmUpShaders(scene)` (`Game/scripts/core/ShaderWarmup.js`) runs in `startMainLoop()` after `enterScene()`. Without it, everything that first came into view froze the game for up to a second. The scene's update waits meanwhile (`warming`). A material made later, or a change in the number of lights, still compiles when first drawn. It also compiles the dissolve material for enemies, their weapons and shields, and the player (`prepareCombatMaterial()` in `ShaderPresets.js`), because switching to it at the first death of each kind froze the game. It waits for `enemy.gearLoaded`, so load any new gear for an enemy through that promise.

---

## 7. Attacks, Ledges & Menus
- Attack steps and enemy moves can take a `windup` (`{ clipTime, duration }`); active windows are timed against the visible swing.
- `Game/combat/closeRange.js` adds a point-blank hit volume so attacks don't pass through a target that is touching the attacker.
- Ledge checks live in `Game/entities/groundChecks.js`: `getLedgePush` slides the player off an edge, `limitToGround` stops enemies walking off. The player climbs up to 65 degrees and slides above 60.
- Walking while a menu is open is intentional. Menus only block actions.
- Two-handing uses dedicated baked Blender clips in `Straightsword.fbx`: `SwordIdle` (1H idle), `SwordIdle_2H` (2H idle), `WeaponBlock` (`WeaponBlock_Arms` on the move), and `SwordSeq1_2H` / `SwordSeq2_2H` / `SwordHeavy_2H` selected via `EquipableItem.getCombo(isTwoHanding)` / `getHeavyAttack(isTwoHanding)` / `getIdleClip(isTwoHanding)`. Walk, jog and sprint move the arms freely one-handed. The greatsword and two-handed weapons hold their arms, declared in `carry` / `twoHandCarry`.

- **Menu sounds:** a `MenuNavigator` handler's return value picks the sound: nothing = the normal one, `false` = `uiError`, a string = that sound, `null` = silent. Don't also call `playSfx()`, or two play at once. A handler like `() => something()` passes on what `something()` returns.
- **Prompts:** write on-screen keys with `actionPrompt()` or `actionKey()` from `Game/ui/inputLabels.js`, never as `[E]`, so they follow the key bindings and the input mode.
- **New Game:** progress that outlives a scene, such as quest or tutorial state, must also be cleared in `resetProgress()` in `MainLoop.js`.
- **Sounds (`Game/audio/SoundFX.js`):**
  - `SOUND_BANK` entries have `files`, `volume`, `pitch`, and optionally `offset`, `layer` and `cooldown`. An item in `files` can be `{ file, offset, volume, pitch }` to change one file only. `playSfx()` takes a `delay` to match a later moment of an animation.
  - **A file with two sounds:** use `part: [start, end]` (seconds) on the item. It is cut out before `helmet`, `double` and `reverb` are applied, so the echo of one half never runs into the other.
  - **Voices of Orin, Geron and the First Remnant** are in `Combat/Hurt/` (user's recordings, 2026-12-29). Bosses are silent on normal hits (user's decision): `playCriticalCry()` plays one cry per beat of a backstab or riposte, set by `critical` in `BOSS_VOICES`. `heavy` there is the shout for heavy blows (`isHeavyBlow()`). Death cries are in `deathSounds`; roars are in `BossEncounter.notePhase()`, timed to the roar pose. Orin uses `playPlayerHurt(strong)`: one of three recordings, never the same twice in a row; `STRONG_HIT` in `Player.js` is the share of max health from which it is louder.
  - **Voices of the other enemies** are in `ENEMY_VOICES` by enemy id: Orin's old grunts for the guards and the Hollow Knight, Geron's old voice for the two elites, the First Remnant's old roars when a Remnant notices the player. What an entry leaves out is the common sound.
  - `at` places a sound in the world. `POSITIONAL_LEVEL` lowers all placed sounds together. Three.js has no `isPositionalAudio`; check `sound.panner`. A new sound must be placed before it starts (`placePanner()`), or its first frame plays from the middle of the map.
  - An enemy's `hitSound` in its config picks flesh (`hit`) or armor (`hitMetal`).
  - Footsteps play when a foot comes down (`FOOT_DOWN`, `FOOT_LIFTED`), so a new movement clip needs feet that lift above 0.18 m. Enemy steps work the same way, as shares of their height: a model whose planted ankle isn't at 6.3% of it needs `ankleHeight` in its config, and a foot has to lift 2.2% above that. Both use the same sounds: `stepThud` with a quiet `stepStone` on stone, `stepGrass` on grass, and `armorRattle` for whoever wears armor (`hitSound: "hitMetal"`, or `wearsArmor` in the config). `scene.isOnSoil(pos)` in `WorldScene.js` chooses grass or stone and depends on the collider name `COL_TERRAIN_F05`.
  - Blades hitting the ground: `combat/BladeGround.js` watches the weapon's real tip (`bladeTip`), or the weapon's `groundPoint` if something else lands first, like the axe of Geron's halberd, around the damage window and plays `playBladeGround()` once (with the camera shake for heavy blades), when it comes down fast. Where the ground drops up to `DIP` (0.8 m) in front of the attacker, reaching the height of his feet counts as landing. New clips need no timing. The pitch comes from `weight`: the item's own for the player, the `weight` in the moveset's weapon for enemies (3.5 without one).
  - Fog wall: `fogVeil` as the push starts, `fogPass` when his body is `FOG_PASS_LEAD` from the wall (`_updateFogTraverse()`), `fogFade` from `FogGate.dissolve()`.
  - Idle loops: `audio/HumLoops.js` has one placed loop per kind (fog wall, Memory Echo, Spirit) at the nearest one; add a kind to `HUMS` and to the `updateHums()` call in `MainLoop.js`. Areas are in `AreaAmbience.js`; `rate` and `seamless` make a short file usable as a loop.
  - A harmless enemy move with the clip `Roll` or `Backstep` plays `playEnemyDodge()` instead of a swing.
  - Running out of stamina and locking on stay silent on purpose (user, 2026-12-27).
  - A new outside sound gets its credit in `Game/data/credits.js` at once. `kenney_*` files are from Kenney's 50 RPG Sound Effects (CC0, opengameart.org).
  - `playWeaponHit()` plays a hit lower and longer for blades from weight 8 (`HEAVY_BLADE`), and `playBladeGround()` has `...Heavy` entries for them. Both add `heavyThud`, which shares its thud and breaking stone with `haftSlam`, the slam in Geron's intro. `rate` in `playSfx()` lowers a sound together with its layers.
  - New Game shows the loading screen over the already loaded scene. The title stays open meanwhile, which freezes the game; `revealFromLoading(onVisible, onReveal)` closes it. It uses `showLoadingScreen(undefined, { mute: false })`, so the start sound can finish. Continue does the same, but loads a new scene: `stopAllSfx({ keepUi: true })` spares the menu sounds, and the scene stays muted until `whenLoadingEnds()` runs.
  - `itemAcquired` plays when the item popup opens (`ScreenBanner._openNextLoot`), once for a group of items, so boss rewards have it too. `LootOrb` plays no sound itself.
  - The title asks for a click on the page once per page load, then for any key: sound, the cursor lock and controllers need that click.
  - `seamless: true` in a `SOUND_BANK` entry turns a file that fades in and out into a gapless loop; `fadeIn` is in seconds.
  - Resting: `Game/vfx/RestFog.js` adds a circular fog to three.js's fog shader chunks, so it reaches every material that takes fog. It must be imported before materials are made. Domes hide what takes no fog, and mist puffs soften the edge. The player and the echo have `fog = false` (`keepClear()`). Enemies reset at its peak (1.2 s) and the rest menu opens at 1.7 s. Resting is refused while a living enemy is within 15 m on the same floor (`ENEMY_NEAR` in `MemoryEcho.js`), so keep new enemies' places farther than that from echoes.
  - Some file names in `public/sounds/` don't describe their sound at all. Choose by folder and by ear.

---

## 8. Enemy Navigation, Progression & Interaction
- `scene.nav` is set in `MainLoop.js` for the world scene only; without it enemies walk straight. One path search per tick is shared through `EnemyNavigator.budget`. Don't use `NavAgent`.
- Enemy AI tuning lives in `DEFAULT_ENEMY_CONFIG.ai` (`EnemyConfigSchema.js`), not in the per-enemy files.
- Enemy configs are shared objects, so never edit one in place. `createEnemyConfig()` copies attack fields one by one: a new attack field must be added to that mapping or it is dropped. Top-level fields survive.
- `game.Assets.instantiate()` shares materials between copies. Clone them before changing one (as `Enemy._prepareWeaponGlow()` does). Enemies' materials are also replaced on death, so read `mesh.material` each time.
- The telegraph glow and the shield guard must be turned off by anything that interrupts an attack. `EnemyAI._cancelAttack()` does both, so always go through it.
- A guarding enemy absorbs frontal hits in `Enemy._blockHit()`: only posture drops, and 0 posture opens the riposte. Don't start an attack from inside `takeDamage()`; set a flag for the next `update()`, like `bashPending`.
- `playOnce()` does not reset an action's `timeScale`. Any code that changes it must set it back to 1, because clips are shared between moves.
- `levels` travels in `prevSnapshot`; `applyLevels()` never heals. Replace `player.stats.levels`, never edit it in place.
- Lost memories are module state in `scripts/core/LostMemories.js`, so they survive scene travel.
- One interaction target is picked per tick in `MainLoop.js` (orb first, else nearest Echo/NPC). New interactables must take `isTarget` and join that selection.
- Tutorial messages (`TutorialMessages`) open with the interact key and are not in that selection: `MainLoop.js` only lets them take the press when there is no other target.
- Fog gates (`FogGate`) also join that selection through `refreshNearest()`; a gate's `position` is the closest point on its base line.
- While the pointer is locked, the software cursor (`UIManager`) only clicks elements with the `ui` class.

---

## 9. Stealth, Turning, Equip Load & Getting Up
- **Hearing (`EnemyAI._tryAggro`, `_hearingRange`, `_hearPlayer`, `_tickNotice`):** an idle enemy sees the player inside `viewAngle` (80 degrees each side). Outside it, the player's state decides the range and delay: standing or walking 3 m / 3 s (`rearQuietRange`, `rearQuietReaction`), jogging 8 m / 1 s (`rearJogRange`, `rearReaction`), sprint, roll, backstep, attack or land 10 m / 0.45 s (`rearLoudRange`, `rearLoudReaction`). A louder sound only shortens a running `noticeTimer`; at zero the enemy engages and alerts its pack even if the player went quiet. Returning enemies keep the full `aggroRange` all round. Tuning lives in `DEFAULT_ENEMY_CONFIG.ai`; look at the jog values first if a jogging backstab gets too hard or too easy.
- **Turning:** `_rotateToward()` caps every call that doesn't pass its own limit at `turnRate` (110 deg/s). Its sixth parameter is a per-call limit in radians and it returns the angle turned. A combo follow-up (`_startAttackMove(move, true)`) can turn only `chainTurnLimit` (60 degrees) in total, so circling behind it dodges the follow-up.
- **`PIVOT` state:** entered when an opener is ready and in reach but the player is outside `attackFacing` (60 degrees), or when the player is past `pivotAngle` (100 degrees) in `CHASE`, `STRAFE`, `CIRCLE_WAIT` or `RECOVER`. It turns at a constant speed that finishes in `pivotTurnTime` (0.3 s), stays locked for `pivotDuration` (0.5 s) without walking or attacking, keeps the attack token, then goes to `CHASE` (or `CIRCLE_WAIT` with no token).
- **Attributes (`data/progression.js`):** Vigor (HP), Endurance (stamina, called Vitality until December 29, 2026), Vitality (equip load, and 1.5% damage absorption per level), Strength, Dexterity. `Player._absorb()` applies the absorption to direct hits, grabs and what gets through a block, never to the stamina a block costs. `readProgress()` converts saves of format 1.
- **Equip load (`data/equipLoad.js`):** the maximum is 20 plus 1 per level of Vitality above 10 (the user's decision, December 29, 2026; it was fixed before); heavy above 50%, so above 10.0 at the start. `Inventory.getCombatStats()` returns `heavyLoad`. `PlayerControls.updateStates` picks `config.roll` or `config.rollHeavy` once when a roll starts and keeps it in `rollCfg` until the roll ends. `startRoll()` sets the clip's `timeScale` on every roll because `playOnce()` keeps it. The menus show `weight / maximum (share%)`, red when heavy, and nothing else says "heavy". Keep the greatsword and tower shield above 8, and anything meant to trigger a heavy roll with them above 2.
- **Getting up (`GET_UP`):** after a critical victim fall where the clip really played, `EnemyAI._beginGetUp()` plays `GetUp_Back` (riposte) or `GetUp_Front` (backstab) for its real length. Hurtboxes are off for `behavior.getUpIFrames` (2.0 s); after that hits do damage but `Enemy.takeDamage()` skips poise and posture so the rise isn't interrupted. `findCriticalTarget()` skips `get_up` enemies, and `triggerStagger` / `triggerStunned` return early in it. `combat/getUpClips.js` builds the temporary clips by sampling the victim clips backwards (never a negative `timeScale`).
- **Player posture:** the player has no posture break. `Player.applyPoiseAndPostureDamage()` only wears down poise and returns `"stagger"` or `"none"`, and `Player.updatePostureAndPoise()` only regenerates poise. Guard break (out of stamina while blocking, 2.0 s `GuardBreak` stun) is a separate mechanic and stays. `Character` still creates a `posture` field because enemies use it.
- **Forest facing:** the six Forest enemies are spawned with `yaw` values worked out from the map markers (-1.77, -1.74, -0.95, -1.52, -1.77, -1.71). Checked in-game: they face the path. The get-up rise and its remaining checks were also played and are fine.

---

## 10. Core Completion Systems
- **Input buffer:** combat requests return `"started"`, `"stored"` (handed to `comboBuffered` / `parryBufferedAction`) or `false`. A queued press is consumed on a truthy result, or when the state allowed it but resources were missing; it stays only while the state doesn't allow it yet. Stagger, stun, block stun, death and respawn clear it.
- **Drink:** every path that leaves `ACT_STATES.HEALING` ends the flow, so a new interrupt only needs to change the act-state.
- **Drops:** items with `directDrop` go straight into the inventory through `LootOrb.grant()`; the rest go into the orb. `spawnWorldPickup()` remembers collected ids across scene travel.
- **Max HP:** `Player.getCalculatedStats()` applies the released-echo costs to `baseMaxHealth`. Restore `releasedEchoes` before `applyLevels()` after fast travel.
- **Mid-game emitters:** objects added with `scene.addObject()` after entering a scene are never ticked. Blood and dust emitters are stepped through `stepRuntimeEmitters(dt)` in `ParticlePresets.js`.
- **Opened by a boss:** a fog gate with `opensAfter` (`WORLD_FOG_GATES`) and a Memory Echo with `appearsAfter` hold a boss id. `BossEncounter._openTheWay()` dissolves the gate and shows the echo on the defeat. Used for the undercroft (`MARKER_GATE_G1`), the echo in Geron's court and the one in the final arena (`rest_t02`).
- **Area names (2026-12-28):** only three, in `data/areas.js`: Forest, Kingdom Town (with Geron's court and the undercroft) and Lower Kingdom. The forest's box lies around the town's, so the town must stay first in the list.
- **Geron at the camp:** the person at `rest_f05` is Geron as a ghost. `leavesAfter: "reminiscence_geron"` in the options of `MemoryEcho.spawn()` makes him fade away once his echo is released; consuming it keeps him there.
- **Echoes without a person:** `modelUrl: null` in the options of `MemoryEcho.spawn()`. Used in Geron's court, whose person (Ghost3) is now the level-up Spirit at the camp, and in the final arena.
- **NPC dialogue:** the Spirit and the Blacksmith speak through `ui/hud/NpcDialogue.js`, which shows subtitles with `SpokenLines`. Lines go on by themselves or with Confirm and can't be cancelled. If he is still close by and can act, `MENU_DELAY` (0.4 s) after the last one the menu fades in (`ui/menu/fadeIn.js`). Closing the menu starts the `farewell` line, which holds interact until 0.4 s after it ends, or until he walks out of reach, so skipping it doesn't open the menu again. `forgetDialogues()` in the console brings the introductions back. The Spirit stands at `CAMP_SPIRIT_POSITION` in `MainLoop.js`, not at her marker. The lines are in `data/npcDialogues.js`: `introduction` the first time (remembered with the seen cutscenes, so it is saved), then one of `greetings` in turn.
- **Echo of the Departed:** lies at the dead end of the shortcut path, east of the postern door (`WorldItems.js`), not in the clearing that `narration.md` names.
- **Text when an echo is released:** `RELEASED_TEXT` in `data/items/echoes/reminiscence_echoes.js`. The player fires `player:echoReleased` with the item id, and `ScreenBanner.js` shows it.
- **Memory Echo without a map marker:** `rest_s2`, outside the postern (`GATE_S2`), is placed by `POSTERN_ECHO_POSITION` in `MainLoop.js`. It starts dormant.
- **Static objects added to a running scene** need `game.staticObjects.push(obj)` and `game.Physics.registerBody(obj)` too, as in `MemoryEcho._updateAppearing()`.
- **FogGate:** the collider is tagged `fog_gate` but not `camera_ignore`, so the camera stays on Orin's side. `destroy()` / `dissolve()` also unregister the collider. Colliders must be built in scene builders (static objects register on scene entry). During `FOG_TRAVERSE` the position is set directly; the hold freezes `PushThrough` (`timeScale` 0) and `endFogTraverse()` sets it back to 1.
- **Stow placements:** on `UpperTorso` / `LowerTorso`, +X is Orin's right, +Y up, +Z backward. `stowConfig.scale` defaults to the hand scale.
- **Light pool:** score is distance only, with a 0.5 m hysteresis; `BUDGET_FADE_BAND` fades a light to zero before it loses its slot.

---

## 11. Bosses
- **Files:** `entities/BossEncounter.js` (the fight), `data/bosses/` (configs), `combat/Shockwave.js`, `scripts/core/BossProgress.js` (who is beaten), `ui/hud/BossHPBar.js`. A boss form is a normal `Enemy`.

| Piece | Use |
| :--- | :--- |
| `BossEncounter.spawn(scene, def, { position, yaw, coordinator, screenBanner })` | Place a boss |
| `BossEncounter.find(scene, id)` | Get a fight from a fog gate, sensor or dialogue script |
| `encounter.start()` | Begin the fight. `autoStart: false` in the def turns off the distance trigger |
| `encounter.active` | `true` from the intro until defeat or reset |
| `isBossDefeated(id)` | For gates and echoes when a scene loads |
| `boss:started`, `boss:phase`, `boss:intermission`, `boss:formChanged`, `boss:reset`, `boss:defeated` | Events with `{ id, encounter }`, plus `phase` or `form` (both count from 1) or `duration` in seconds |

- **Listeners:** remove them when the scene is left, or fast travel stacks them.
- **`createBossConfig()` defaults:** `isBoss`, never respawns, `lockRange` 30, no leash, `pressChance` 0.9, `passiveMin` / `passiveMax` 0.5 / 1.2. Can't be backstabbed, staggered or pushed. A parry takes 80 posture (`parryPostureDamage`), and the riposte opens at 0 posture.
- **Phases:** `phases: [{ at, moves, damage, ai, behavior, animations, transition }]` filter one shared attack list by move id. A hit that takes the boss from above the line to 0 HP kills it, so no phase is forced. `stamina` multiplies max stamina. There is no per-phase move speed yet.
- **Configs are shared:** never edit one. `enemy.baseConfig` is the original and `enemy.config` is the current phase's copy. `createEnemyConfig()` copies attack fields one by one, so a new attack field must be added there too.
- **Forms:** `def.forms` are all spawned at the start, and later ones stay hidden (`present: false`). Only the last form may have `memoriesReward` and drops. A new form keeps 1.8 m from the player.
- **Grabs:** `grab: { hitClip, victimClip, distance, hits: [{ time, damage }] }` on a move. The player is `GRABBED`, then `GET_UP`, and safe from other damage until they stand. Interrupt an attack only through `EnemyAI._cancelAttack()`, and a grab through `dropGrab()`.
- **Knockdowns:** `knockdown: "thrust"` (thrown backwards) or `"launch"` (thrown up) on a move, on one of its `hitWindows`, or on its `shockwave`, which doesn't take over the move's. Distances and times are in `Game/combat/knockdowns.js`. `Player.beginKnockdown()` uses the `GRABBED` and `GET_UP` states, so the player is safe until they stand and bosses wait. Only an unblocked hit that the player survives knocks down, also in the middle of their own swing. Never mark a hit that a combo goes on after, and set `knockdown: null` on a copy of a marked move that does.
- **Changing alive:** `changeAt: 0.65` on a form turns it into the next one at that share of its health. No hit takes it below that line, but falling out of the world still kills it.
- **Grab hits** can also have `fx` (a name from `GRAB_FX` in `EnemyAI.js`) and `throw: { distance, time, lift }`. Clips keep playing during hitstop, so a hit that throws has none. `slam: true` on a hit breaks the ground under the player (`combat/grabSlam.js`: Geron's debris, no damage, sound `grabSlam`); a throw does the same by itself when the player lands.
- **Waves:** `shockwave` sends out overlapping sphere hitboxes, and `vfx/WaveCloud.js` draws the smoke around them. `color` and `glow` set the look (none: warm dust), `count` and `interval` send several. `]` shows the spheres.
- **Leaps:** `leap: { from, peak, fall, land, height, aim }` in clip time. Be back down before `activeStart`. `aim` tilts the body down at the player.
- **Dodges:** `reactsTo: "attack" | "heavy"` with `reactChance` and `reactsAfter` answers the player's swings; `harmless`, `iFrames` and `faceAngle` make a move a roll. Longer pauses between attacks give it more chances to dodge.
- **`farChance`:** chance per second to switch to that move while chasing a player in its range. Without it the AI follows a distant player with a close move planned.
- **`ai.windedMax`:** the longest time in seconds it stays out of breath.
- **`deathLinger`:** extra seconds before the body dissolves. A boss fades first (3.6 s, Geron 4.6 s because of his own death clip) and his last words follow after the victory text (9 s, Geron 10 s), so it doesn't depend on their length. `rewardDelay` still does; it counts from the victory text.
- **`deathSounds`:** the sounds of a boss's own death clip, `[{ at, sound, volume, inPool }]` with `at` in seconds into it. `inPool: true` plays only in the final arena's water. `playDeathSounds()` plays them on the clip's time. Without it there is one body drop; a kill by a critical hit never uses it.
- **Geron's grip:** the halberd hangs on his `Weapon` bone (under `LeftHand`), which his clips move. Since 2026-12-28 his intro cutscene moves it too, so `cutsceneGrip` (`movesets/geron.js`), `Enemy.holdWeaponAsInCutscene()` and `CutsceneActor._findUnmovedWeapon()` do nothing anymore; they only help a clip without keys for that bone and can go in the final cleanup. A weapon with `floorEnd` slides up through the hand instead of sinking into the floor (`Enemy.keepWeaponOffFloor()`, called each render frame). It moves only the model, not the hitboxes.
- **One fight at a time:** a boss doesn't start by distance while another fight is active.

---

## 12. Cutscenes
- **Files:** `cutscenes/playCutscene.js` (the only thing other code imports), `cutscenes/CutsceneDirector.js` (one per scene, `scene.cutscenes`), `data/cutscenes/` (lines, characters, effects), `public/cutscenes/<id>/` (exported shots and clips), `ui/hud/CutsceneScreen.js` (HUD, black, subtitles).
- **State:** all of them have their real shots and effects, except `prologue`, which plays as a short fade with its lines as text. `king_intro` and `remnant_intro` are connected to the final boss, `geron_intro` to Geron. Nothing starts the three endings yet, but the end credits follow each of them.

| Piece | Use |
| :--- | :--- |
| `playCutscene(id, { onComplete })` | Play one. Returns `false` if another is playing or the player is dead |
| `onComplete({ skipped, marks })` | Runs once, also after a skip, while the screen is black. Not when the scene is left. `marks` is where the last frame leaves everyone |
| `scene.cutscenes.active` | `true` while one plays. The main loop then freezes everything else |
| `scene.cutscenes.preload(id)` | Load the files early |
| `cutscene:started` `{ id, duration }`, `cutscene:ended` `{ id, skipped }` | Events, for music |
| `finalArena()`, `geronCourt()`, `playCutscene("id")`, `skipCutscene()`, `forgetCutscenes()` | Console, dev server only. The King's two need `finalArena()` first and `geron_intro` needs `geronCourt()` (`scripts/core/BossArenas.js`). The endings play anywhere in the world scene. `finalChoice(0 to 5)` goes to the final choice with that many echoes released |

- **Ids:** `prologue`, `geron_intro`, `king_intro`, `remnant_intro`, `ending_verdant`, `ending_ashen`, `ending_enduring_kingdom`.
- **It never blocks the game:** an unknown id, a missing file or a missing character gives the short text version and a console warning.
- **Endings** (`endsBlack`) stay black after `onComplete`, until the scene is left. Without an `onComplete` they fade back.
- **End credits:** `playCutscene()` calls `rollCredits()` (`scripts/core/Endings.js`) after every ending, also after a skip. `ending_verdant` loads the `epilogue` scene and rolls them on the left; the other two stay on black. Its scenery opens with only birds and wind (`audio/EpilogueAmbience.js`) for `BIRDS_TIME`, then the music fades in and they go down. Afterwards the game returns to the title screen. The roll is `ui/menu/EndCredits.js`, its text `data/credits.js`.
- **Music:** `audio/MusicPlayer.js` plays and fades one track at a time. `BossMusic.js` (tracks in `data/bossMusic.js`) and `ScreenMusic.js` (main menu, credits) each have their own player, because a scene change stops only the boss music. A track with an `intro` must end with the same music as that intro.
- **Change a shot:** edit the `.blend` in `../soulslike assets/Cutscene Shots/`, save it, and run the command in the header of `tools/blender/export_cutscene.py` again. No code changes, unless lines or effects move to other frames.
- **Last shot:** the fade to black covers its last 10 frames (`_fadeLastShot()`), so let the camera keep moving to the very end and finish the last line before that.
- **Extra fields in the data:**
  - `alone`: hides everyone else and the fog gates (`CutsceneStage.js`).
  - `gear`: stands the equipped sword and shield somewhere else. It gives the place of the hand that would hold them, so any weapon works.
  - `fades`: fades inside a shot. One in the last shot replaces the short fade at the end, if it is fully black before the end (`king_intro`, right after his last word).
  - `fadeIn`: seconds of the fade from black at the start (0.3 without it; 2.6 in `geron_intro`). `sounds.quietWorldFrom: <frame>` silences the loops of the world (ambience, fires, fountain), used by the gray world of `ending_ashen`; `on: [x, y, z]` in `steps` plays the footsteps of another floor than the one he stands on. `shadow_intro_void_wind_01.ogg` drips and is too short (3.4 s) for `seamless`, which needs about 5 s and otherwise returns the file unchanged; for wind use `Ambience/Ashen Ending/ashen_wind_01.ogg`, cut from the castle town recording. Before `play()`, silence a `THREE.Audio` with `sound.gain.gain.value = 0`, not `setVolume(0)`: that takes about 30 ms, so the start is heard at full volume. Loops that MainLoop updates (like `updateHums`) also need a call in its cutscene and credits branches, or they keep playing.
  - `effects.sounds`: `steps` (`of` a character, `boss` for heavy ones, `at` a list of `[frame, volume]`) and `cues` (`frame`, `sound` from `SOUND_BANK`, `volume`), like `haftSlam`, the slam of Geron's halberd. The game's own footsteps are off during a cutscene, so list every landing.
  - **State of the cutscene sounds (2026-12-28, the Lead adds them):** `geron_intro`, `king_intro`, `remnant_intro` and all three endings are done; the music of `remnant_intro` is a 19.5 s track that loops without a gap. The falling stones of `ending_verdant` play their own sounds in `vfx/Rockfall.js`. A looped cue can end early with `until: <frame>` and `fade: <seconds>`. A slam needs strength between 250 Hz and 5 kHz: one that is nearly all below 100 Hz measures loud but can't be heard on normal speakers (`remnantSlam` had to be rebuilt for this). Voice, music, effects and the area echo add up, so keep the sum near 1 at most; starting the parts of a slam 2–3 frames apart lowers the peak without making it quieter. Keep other sounds for the Lower Kingdom dry, because its echo is added to all of them. `sounds.onlyVoiceFrom: <frame>` in the cutscene data mutes everything except the voice lines (files in `CutsceneLines/`) from that frame until the cutscene ends or is skipped. A stone landing must not ring: recordings like `boss_slam` and `ripout_slam` sound like a metal floor when pitched down, so `stoneFall` is mixed only from `World/Castle Collapse/` (thud and crumbling rock); breaking glass is separate (`verdantGlass`). `echoRelease` (also played when releasing an echo in the game) and `verdantDustHiss` were made for this game (the Lead wants dust soft, without crackling grains). Landing after a fall has no thud, only the step. An orb with `place: { carriedBy, offset, float, leaves, stays }` is held between both hands (`tracks.js`). `lingers: <seconds>` in the cutscene data keeps the screen black after the last shot so its sounds can end; the credits mute everything at once. An ending mutes the scene inside its `onComplete` (`playCutscene.js`), because the torches and area hum would otherwise restart for one frame and play on until the old scene is disposed. In the collapse the stones only thud and crumble; `stoneBreak` follows every fifth one, and `verdantBoom` and `verdantFarCollapse` fill the background.
  - **Water sounds (2026-12-28):** `scene.isInPool(pos)` is true while someone stands in the final arena's pool. The footsteps of the player, enemies and bosses then play `stepWater`, and rolls and the player's landings add `splash`. The King's intro uses `splash` and `kingWade`. A cue with `loop: true` plays until the cutscene ends, like the drone there. Sources are in `Game/data/credits.js`.
  - **Voice lines (since 2026-12-28):** recordings are in `public/sounds/CutsceneLines/<cutscene>/`. Each line is a `SOUND_BANK` entry with its own volume (`kingIntroLine1` to `5`) and a cue; the subtitle's `from` and `to` follow when the voice starts and ends in the file. The shots are stretched in Blender to fit the recordings, and the cuts fall in their pauses. The `.blend` has the same files as sound strips. All cutscenes with recordings are done (`geron_intro`, `king_intro`, `remnant_intro`, the three endings); `prologue` has none. When `ending_verdant` changes length, update `clipTime` in `EpilogueScene.js` (the frame of his final seated pose, 1088, divided by 30): the epilogue shows that same pose. Two voices at once (line 4 of `remnant_intro`: Orin with the King quietly underneath) are two cues, not a `layer`, because skipping doesn't stop layers. `EnduringKingdom/orin_7.mp3` holds its line twice: play only the first.
  - `focus` as a list of `[from frame, place]`: the cutscene moves to another part of the map, as in `ending_ashen`.
- **What the endings share** is in `data/cutscenes/stage.js`.
- **Add a cutscene:** export it, give it its own file like `data/cutscenes/king_intro.js`, add it to `index.js`, and remove it from `unfinished.js`. All times are Blender frames at 30 fps.
- **Characters are moved only as a picture.** Their physics bodies stay where they were, and everything is restored at the end. To really move someone, call `placeOnMark(character, position, yaw)` in `onComplete`. `setPosition()` alone isn't enough: the engine restores the position from `_currPos` each tick.
- **In a boss fight:** name them in the boss data, `intro.cutscene` (with `intro.triggerRadius`) and `intermission.cutscene` (`data/bosses/final_boss.js`). They play once (`scripts/core/SeenCutscenes.js`, with a getter and setter for saving) and only in the scene their shots belong to. Otherwise the `clip` next to them plays. Until the intro has been seen, the boss is held in its first frame (`cutscenes.hold()`, `enemy.posed`).
- **Look of an enemy, from its config:** `weapon.glow` scales the light the weapon's model has by itself (0: none, as on the King's sword), `tint` darkens the body but not the weapon, and `aura: { clouds, trail, sparks }` puts thin dark clouds around it, lets it leave a trail of them and throws off a few red sparks now and then (`vfx/CloudAura.js`). They show in cutscenes too. `eyes` (`ORIN_EYES` or `KING_EYES` from `vfx/ShiningEyes.js`) gives it shining eyes: `spots` are places on the `Head` bone, whose front is -z.
- **Lamps:** only the 8 nearest to the player are lit. A cutscene passes its own `focus` to `updateShadowTarget()`.
- **Light in a cutscene:** never add a light to the scene or hide one, because three.js then rebuilds every material. `vfx/StageLight.js` borrows one of the 8 lamps, from behind the camera, and picks again at every cut.
- **Crown or head vanishing in a close-up:** three.js keeps the bounds of an older pose. `CutsceneActor` turns off `frustumCulled` while it poses someone.
- **Spawn bosses while the scene loads.** One spawned later is never ticked by the engine, and its clips don't run.
- **An error thrown in the fixed update stops the game loop for good.** The engine doesn't ask for another frame. Catch errors around callbacks that come from other code.
- **Effects:** `vfx/BlackFog.js` (smoke around any posed character, `color` and `edge` can be set; looks like the clouds behind the Memories in `ArenaMemories.js`), `vfx/ArenaPool.js` (the final arena's water: `ripple()`, `splash()`, `follow(models)`), and `ArenaMemories.stream` (a cutscene leads the Memories). For the endings: `EchoOrb.js` (the glowing echo), `MemoryDust.js` (dust along a path or into someone), `Rockfall.js`, `ShiningEyes.js` (two shining particles as eyes, with embers), `AshenWorld.js` (gray world with falling ash) and `DustPuffs.js` (dust where something heavy lands).
- **Dust and shards leave together:** `vfx/dustPath.js` has the one path and timing that `MemoryDust.js` and `ArenaMemories.js` share. A path point is `[x, y, z, width]`. `memories: { withDust: true }` in the data sends the floating Memories along, `memories: { into, from, to }` sends them into someone.
- **The dust no longer follows Blender exactly.** Only its first metres keep the timing of `EV_Dust`, because the camera follows them; in the game it flies on to the end of the hallway. If that timing changes in a `.blend`, change the numbers in `data/cutscenes` too. The same goes for the stones in `ending_verdant.js`.
- **Clips keep Blender's frame times** (frame 1 is at 1/30 s). `Shots.at()` returns `clipTime` for that. Reading a clip from 0 puts every pose one frame late, which shows as a twitch at each cut.
- **After the final boss's defeat** the Memories come back out of his body and float again (`ArenaMemories.update()`), so they are there when an ending starts. It takes about 6 seconds.

### For the team
Notes from 2026-12-24 that aren't in the sprint checklist.

- **GavMS, cutscene screen:** replace the inside of `ui/hud/CutsceneScreen.js` and keep its calls (listed at the top of the file). The stand-in only hides the HUD and shows plain text: no bars, no skip key, no hint. Two limits:
  - Black bars of at most 5.5% of the screen height each. The shots fill the whole 16:9 picture, and taller bars cut off heads.
  - Subtitles stay readable on top of black. The First Remnant's last line is spoken over a black screen.
- **GavMS, console commands:** `playCutscene("id")` exists. Only the jump to the final choice is left.
- **GavMS, endings:** `playCutscene("ending_verdant", { onComplete })` plays the real cutscene, and the other two work the same way. Open the ending screen in `onComplete`. The screen is black then and stays black. The end credits start by themselves afterwards; return a promise from `onComplete` to make them wait for your screen.
- **FerdinandBrian, credits (PR 31):** `Game/data/credits.js` was copied from that PR and has three more tracks under Music, so keep this version when merging. `CreditsScreen.js` there still plays `End Credits/True/lasercheese_sorrowful_memory_01.ogg`, which is now `Main Menu/lasercheese_sorrowful_memory_01.ogg`.
- **GavMS, placing the final boss:** do it as in the checklist, with `autoStart: false`. The intro cutscene starts by itself 15 m from him. `finalArena()` places its own King only while the world has none, so that part of `MainLoop.js` can go afterwards.
- **GavMS, placing Geron:** the same way, at `BOSS_GERON` with `yaw: -Math.PI / 2`, `autoStart: false` and `fogGate: "FOG_GATE_C05"`. His intro cutscene starts by itself 16 m from him, a few steps inside the gate, so `SENSOR_C05_GERON` isn't needed for it. Until then he leans on the fountain. The undercroft stays closed until he is beaten, so without him in the world the Lower Kingdom can't be reached on foot.
- **FerdinandBrian, the King's transformation:** play the 19.5 s track in `Music/Boss - First Remnant/Phase Transition` on `cutscene:started` when the id is `remnant_intro`, and stop it on `cutscene:ended`. No boss roar right after that cutscene, because it ends on a quiet line.
- **FerdinandBrian, fight music:** `boss:started` is sent when the King's or Geron's intro cutscene ends, so the music doesn't play over their lines.
- **FerdinandBrian and GavMS, sounds already done (2026-12-25):** rolling, backstep, healing, player hurt, posture break, attack warnings of normal enemies, lighting a Memory Echo and fast travel. Fog gate, dying, resting, Reminiscence Echo and boss sounds are still open.
- **FerdinandBrian, enemy volumes:** until 2026-12-25 every enemy sound played from the middle of the map and was almost silent. They are placed correctly now and much louder, so check any enemy volume you set by ear before that.
- **FerdinandBrian, heavy swings:** `swingHeavy` has a new file, which bosses with heavy weapons use too.
- **Hans-Maulana, footsteps:** `WorldScene.js` has a small ground check for them, `createSoilCheck()`. Keep the collider name `COL_TERRAIN_F05`.
- **Merging:** the final arena's fog gate opens only from the inside until Hans-Maulana's `feat/sprint4-fountain-and-guards` is merged. `feat/sprint4-menu-sounds` has one small conflict with this work, in the imports of `MainLoop.js`: keep both lines.

---

## 13. Levers, Gates & the Lift
- **Where things are:** `scenes/WorldMechanisms.js` holds the tables that place every lever and gate. The pieces are `entities/Lever.js`, `ShortcutGate.js`, `OneWayDoor.js` and `Lift.js`. Models are in `public/models/props/`, with their source in `mechanisms.blend`.
- **What stays open** is in `scripts/core/Mechanisms.js`. `getOpened()` and `setOpened()` are ready for saving.
- **Lift order in `MainLoop`:** `updateLift()` runs right after the player's controls, and `carryEnemies()` right after the enemies' update. Both characters are placed on the platform's surface each tick, because the character controller doesn't follow moving ground.
- **Characters stick to flat box colliders:** Rapier can't move a capsule that rests a hair closer to the floor than the controller's 0.02 offset. `Lift._keepFootGap()` keeps 0.0205, but a leaning body (locked on) still tilts into that range, and flat parts of the map do it too. `moveAcrossGround()` in `groundChecks.js` tries a lost step again with a 2 mm lift. The player and the enemies both move through it, so use it for any new character.
- **A collider exists only after its scene is entered.** Keep the wanted state and apply it in `update()`, as the lift's railings do.
- **Open door panels aren't solid:** Orin walks through the opened wings of S2 and the L08 door.
