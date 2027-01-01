---
name: soulslike-dev-handoff
description: >-
  Development handoff and project continuity guide for the javascript-soulslike
  project (Three.js + Rapier3D + Vite). Use whenever starting a new session,
  resuming work after compaction, planning the next milestone, fixing known
  bugs/tech debt, or onboarding onto the Game/ and Engine/ architecture.
---

# Soulslike Development Handoff

Use this skill to resume development quickly without re-discovering completed systems, known bugs, map markers, or engine gotchas.

---

## 1. Current Project Snapshot

- **Stack:** Vanilla ES Modules, Three.js, Rapier3D physics (`Engine/Core/Physics.js`), Vite (`npx vite build`).
- **Environment:** Windows PowerShell 5.1 (`;` instead of `&&`; `Select-String` instead of `rg`).
- **Art style:** semi-realistic dark fantasy, about the level of Dark Souls 3: realistic, worn textures, muted colours and believable proportions. Not cartoony or flat-coloured low-poly, and not photo-realistic. Counts for new models, textures and effects. Details for the map: Section 8 of `.agents/skills/soulslike-map-builder/references/map_building_guide.md`.
- **Entrypoint:** `index.js` → `Game/scripts/core/MainMenu.js` (title screen) → `Game/scripts/core/MainLoop.js`.
- **Completed Core Systems:**
  - **Core Mechanics Polish:** ledge and steep-slope handling, swing-timed hits with a close-range hitbox, full-body blocking, empty-hand punches (no i-frames), enemies walking home when the player dies.
  - **Combat (Phases 1–2):** 1H shield blocking (kite `80%` / tower `90%` negation, stamina drain, guard break, `0.5s` block-stun, tighter normal-shield parry vs buckler, parry input buffer), Two-Handing (`T` / `Y`, `50%` weapon guard, dedicated `SwordSeq1_2H` / `SwordSeq2_2H` / `SwordHeavy_2H` moveset, `SwordIdle` & `SwordIdle_2H` stances), unarmed punches, Riposte & Backstab critical strikes (i-frames, 2-beat impale/rip-out, shield stow), directional knockback on stagger/stun, swept blade hitboxes (`HurtboxRig`), procedural hurt recoil (`ProceduralHurtAnimator`).
  - **Item Models & Shields:** straight sword, greatsword and flask models wired in (`public/models/Items/`); kite shield (parry), kite shield (bash) and tower shield replace the buckler and heater shield. `parry` or `bash` on a shield decides what C / LT does; `Player.syncHandProps()` owns hand visibility. Draco models load through `public/draco/`. The Geron and Remnant swords are not wired (boss weapons).
  - **Progression & Economy (Phase 3):** Weapon-only reinforcement (`EquipableItem`, `Inventory`, `WeaponReinforceUI`), `Smith Shard` upgrade material (renamed on 2026-12-28; its id is still `memory_shard`), separate `memories` currency + bottom-right animated HUD counter, placeholder bronze `Orin.glb` `BlacksmithNPC` at `INTERACT_UPGRADE_BOOTH`.
  - **World & Checkpoints:** `WorldScene.js` loading `surface`/`lower` visual + trimesh collider bundles and `markers.json`, `50m` chunk-merged static geometry, height-based surface/lower visibility culling, `MemoryEcho` checkpoints (pray activation with i-frames, kneel rest menu, cross-scene fast travel `greybox <-> world`, Echo NPC head look-at).
  - **Enemy AI & Group Combat (Phases 4–5):** Data-driven `EnemyConfigSchema.js` + reusable `movesets/sword_knight.js` + refactored `hollow_knight.js`; `EnemyGroupCoordinator.js` (`maxActiveAttackers = 2`, outer-ring `CIRCLE_WAIT` slots, fair token rotation, separation steering) wired to Forest F05 enemies (`ENEMY_STD_F05_1..5` + `ENEMY_ELITE_F05_1`, all still spawned as Hollow Knights).
  - **Enemy Variety:** enemy types by id in `data/enemies/index.js` (`ENEMY_CONFIGS`): `hollow_knight`, `remnant_knight`, `elite_greatsword` (telegraph glow, unparryable overhead), `elite_shield` (frontal guard, shield bash), `guard_knight`, `guard_veteran`, `bandit` (dagger; combos 1 and 2 stun-lock through `chainOnHit`, so keep their hit gaps at 0.40 s or less), `guard_crossbow` and `bandit_crossbow` (the same two with a crossbow as well; they change to the blade up close). `AREA_SCALING` + `scaleEnemyConfig()` make tougher copies per area (town and lower, used by `scenes/WorldEnemies.js`). Both elites spawn in the greybox for testing.
  - **Groups, Guards & Patrols:** `Enemy.spawn(scene, pos, config, { yaw, pack, patrol })`. A pack member that notices the player alerts the rest, guards face `yaw`, patrols walk `[post, ...points]` back and forth.
  - **Enemy Pathfinding & Behaviour:** navmesh chasing and walking home (`EnemyNavigator.js`, `scenes/WorldNavigation.js`); charge on first sight, press-or-hold-back decisions, winded back-off, weighted long/short openers, shared swing gap between grouped enemies.
  - **Levelling & Death:** `SpiritNPC` + `LevelUpUI` (`data/progression.js`, per-weapon Strength/Dexterity scaling), confirmation prompt for levelling and reinforcing (`ConfirmPrompt.js`); death drops all memories as a recoverable orb (`scripts/core/LostMemories.js`).
  - **Stability & Polish (Bugfix plan):** `player.kill()` kill plane (`killPlaneY` per scene), `RETURN_HOME` enemy leash return with healing, enemy death animation (fall, fade, hide over 1.6s), `LootOrb` pick-up orbs plus closable "Item acquired" popup (input paused, camera still free), forest foliage cutout materials (about 515 surface draw calls), sun shadows that follow the player with underground ambient/sun dimming (`createShadowFollower`, `createUndergroundDimmer`), `SceneCleanup.disposeExitedScene()` after fast travel, and `vite.config.mjs` splitting rapier/three/game chunks.

  - **Stealth, Equip Load & Get-up:** idle enemies hear the player outside their view by how loud they are and react after a delay, so a walking backstab works; enemies turn at a capped rate and stand still in a short `PIVOT` state to turn around; equip load above half of 20 gives a slow, short, tiring heavy roll; an enemy that survives a riposte or backstab lies down and gets up (`GET_UP`). The player has no posture break (guard break stays). Values and gotchas: `references/architecture_and_gotchas.md` Section 9.
  - **Greatsword clips:** `Greatsword.fbx` is baked into `Orin.glb` (`GreatswordSeq1/2`, `_2H`, `GreatswordHeavy(_2H)`, `GreatswordIdle(_2H)`, plus `GreatswordBlock` ← `WeaponBlock` and `GreatswordRiposte` ← `Riposte`) and wired in `knight_greatsword.js`. Weapons choose their two-handed guard and critical clips with `blockClip` / `riposteClip` (defaults `WeaponBlock` / `Riposte`). The greatsword elite's sweeps and overhead use the same clips; its timings were kept from the straight sword.

  - **Core Completion (`CORE_COMPLETION_PLAN.md`, DONE):**
    - *Flask:* the charge is spent on the press; HP flows in between `healStart` / `healEnd` of the drink and a hit stops the rest (`PlayerControls.startDrink`, `_updateDrink`).
    - *Input buffer:* `Player/InputBuffer.js` holds the newest early press (attack, roll, skill, heal) for `combat.inputBufferTime` (0.4 s) and runs it as soon as the state allows.
    - *Carry poses:* weapons declare `carry` / `twoHandCarry` per walk/jog/sprint (`EquipableItem.getCarryOverlay()`); the greatsword holds its arm(s) while moving, and the straight sword only two-handed.
    - *Stowed gear:* items have a `stowConfig`; `Item.setStowed()` puts the shield on the back (pray, fog, two-handing) and the weapon at the hip or on the back (pray, fog). `Player.syncHandProps()` decides.
    - *Reminiscence Echoes:* five items (`data/items/echoes/`), four scattered (-5% max HP) and Geron's (-10%, `directDrop` straight into the inventory). Consume = +2,000 memories, Release = counter +1 and lower max HP (`Player.releaseEcho`, floor 40%). The HUD shows a rhombus counter and a light-slit limiter over the lost HP. Place scattered ones with `spawnWorldPickup()` (`scripts/core/WorldPickups.js`). Releasing plays a clip and locks him in place (`entities/Player/EchoRelease.js`): always the prayer, turned to a Reminiscence within 5 m; the echo is only spent when it starts to fade. Consuming plays the crush on his arms only, sends its dust around him and into his chest and slows him like healing (`ACT_STATES.CONSUMING`); a hit before the crush keeps the echo.
    - *VFX:* blood spurts toward the attacker instead of hit flashes; deaths (enemies and player) dissolve with a white edge and blown dust (`vfx/DeathDissolve.js`).
    - *Arena Memories:* `vfx/ArenaMemories.js` floats the remaining Memories around the final arena. They stream into the King during his change, stay gone, and return on a reset. It reads the `final_boss` encounter by itself, and its length follows `intermission.duration`.
    - *Lights:* the Lower Kingdom light pool picks by distance only and fades a light out before its slot is reused, so turning the camera changes nothing.
    - *Fog gates:* `entities/FogGate.js`, opaque, solid, one-way (`entrySide`), lockable (`setLocked`). Interact pushes through with `PushThrough` and i-frames (`FOG_TRAVERSE` state, timing in `config.json` `fogGate`).

  - **Bosses (`BOSS_FRAMEWORK_PLAN.md`, DONE):**
    - *Encounters:* `entities/BossEncounter.js` starts, resets and ends a fight, locks its fog gate, pays the rewards and shows the banner. Boss HP bar in `ui/hud/BossHPBar.js`. A beaten boss stays gone (`scripts/core/BossProgress.js`).
    - *Configs:* `createBossConfig()` in `data/bosses/BossConfigSchema.js`: health phases, shockwaves, move cooldowns, a posture-based parry rule, grabs, several forms, and last words after the body has faded.
    - *Fights:* Geron (`data/bosses/geron.js`) has two phases and a grab. He dies with his own clip, `GeronDeath` (one knee, then he falls forwards), with timed `deathSounds`. `training_boss.js` tests two forms with stand-in clips and isn't spawned.
    - *Final boss (`FINAL_BOSS_PLAN.md`, DONE):* `data/bosses/final_boss.js`. The King changes at 50% health into Orin, The First Remnant, at full health. The First Remnant has a last phase below 40%. He dies with his own clip, `FirstRemnantDeath` (falls backwards, then one shaking arm reaches up and sinks while he fades), with timed `deathSounds`. `KingIntro` and `KingTransform` use stand-in clips, and serve as the short versions of the cutscenes on retries.
    - *Testing:* each boss has its own walled platform in the greybox, reached by fast travel from any Memory Echo (`BOSS_PLATFORMS`, `GREYBOX_BOSSES`).
    - *In the world (DONE):* both bosses stand in their arenas with their fog gates (`scripts/core/BossArenas.js`), and beating Geron opens the way to the undercroft. The First Remnant leaves an echo in the pool, and the player's choice there leads to one of three endings.
    - *How to use it:* `references/architecture_and_gotchas.md` Section 11.
  - **Cutscenes (DONE):** `playCutscene(id, { onComplete })` plays shots exported from Blender. All of them work with their effects, except the prologue, which is still text. The King's, the Remnant's and Geron's play in their boss fights the first time; retries use short clips, except the Remnant's, which plays in every attempt and can be skipped (hold Back) once seen. The final choice starts the endings; the end credits with their music follow by themselves, over the epilogue scenery for `ending_verdant`. Teammates' notes and how to add one: `references/architecture_and_gotchas.md` Section 12.
  - **Console commands (dev server only):** `finalArena()`, `geronCourt()`, `playCutscene("king_intro")`, `skipCutscene()` and `forgetCutscenes()` for cutscenes. `kill()`, `damage(100)`, `damage("50%")` and `god()` for fights (`scripts/core/DebugCommands.js`). These hit the locked-on enemy, else the active boss, else the nearest enemy.
  - **Menus & Sound (DONE):** the title screen (New Game, Settings, Clear Data), settings in categories, rebindable keys with prompts that follow them, and one set of menu sounds. Combat, movement, healing and Memory Echo sounds play from `Game/audio/SoundFX.js`. Music plays in the main menu, the boss fights and the end credits. How to add one: `references/architecture_and_gotchas.md` Section 7.
  - **Lift, levers and shortcuts (DONE):** the lift between L03 and L04 with its call lever A, levers F, B, C and D for the gates S2, S3, G3 and S4, and the one-way door from L08 to L07. Opened shortcuts stay open until a New Game. Test with `goTo()` (lists the spots), `goTo("liftTop")`, `openAll()`, `closeAll()` and `mechanisms()`. How it works: `references/architecture_and_gotchas.md` Section 13.

  - **Combat and animation polish (`COMBAT_AND_ANIMATION_POLISH_PLAN.md`, DONE):** boss tuning, hit timing, new clips, weapon trails and hit effects, and the balance of the regular enemies and the starting kit (`references/architecture_and_gotchas.md` Section 8).

- **Crossbow and hand slots (done December 30, 2026):** two equipment slots per hand, a crossbow for the player with aiming, headshots and limited bolts, and guards and bandits who use one. See "Crossbows and hand slots" in `references/architecture_and_gotchas.md`. Its sounds are final.
- **Fall damage and ladders (Phases 0–5 implemented December 30, 2026; `LADDER_MODEL_PLAN.md` DONE December 31, 2026):** height-based fall damage (`Game/data/fallDamage.js`: hard landing `LandHard` from 6 m, linear damage from 9 m, death at 24 m, console `drop(metres)`), climbable/slidable ladders (`entities/Ladder.js`, `entities/ladderClimb.js`, `entities/ladderClips.js`), ladder punch up / kick down (`data/ladderCombat.js`, own attacks never drop you and require stamina > 0, hit at/to 0 stamina knocks you off), climbing and ladder combat for bandits & guards (`Bandit.glb` and `Guard.glb` rebuilt with ladder + fall clips, eased body scaling to 1.8 m), kick-down folded shortcut ladders persisted in `Mechanisms.js` (`LADDER_TEST` in greybox, `WorldLadders.js` loads standalone `<area>_ladders.glb` files from `mapDef.ladderModels`, attaches models via `Ladder.useModel()`, and auto-creates ladders for unconfigured modelled markers; `map_area.py` validates `Ladders` and supports `export ladders`), ladder sounds (final) in `SoundFX.js`, and console `ladder(top)`. See "Ladders and fall damage" in `references/architecture_and_gotchas.md`.
- **New map (designed December 30, 2026, being built in Blender):** has its own skill, `../soulslike-map-builder/SKILL.md`. Open it with `?map=v2`; so far only the forest and the castle's outer walls are in `public/models/map_v2/`. The forest's markers for 24 enemies, 4 items and the Echo of the Departed are complete, but nothing spawns them until the map loader is merged. The rule that the exported map and `markers.json` are final is about the current map only.
- **Forest of the new map scripted (December 31, 2026):** fires and lamps come from the `LIGHT_` markers and the solid flames in the model (`vfx/MapFires.js`, one draw call), and place sounds from `audio/PlaceSounds.js` (campfire, forge, pot, river, waterfall, ravine). Forge coals, pot steam and falling leaves (`vfx/FallingLeaves.js`) follow the names of the objects. Props up to 8 m, enemies and NPCs get see-through with distance (`vfx/DistanceFade.js`; new map only). The player slips on ground over 50 degrees, and on any ground inside `slipZones` in `maps/v2.js` (the hole in the bridge). `MAP_SCRIPTING_PLAN.md` (APPROVED) tells the other builders how to do the same with their levers, gates and shortcuts. The forest's light is baked and final (January 1, 2027); each other area is baked after it is scripted. Any later change to the forest's ground, rocks or ruins needs `tools/blender/bake_lightmaps.py` again, because a normal map export overwrites `forest_visual.glb` without the baked light. Only the lead (git user `motoric-o`) bakes; agents of other team members never do. For the lead, how to tune and bake an area: "Baked light on the new map" in `references/architecture_and_gotchas.md`.
- **Credits rule:** every 3D model, texture and sound from outside gets its line in `Game/data/credits.js` when it is added: author, title, website and licence.
- **Open plans in `.agents/plans/`:** `MAP_LOADER_PLAN.md` is in progress on the branch `feat/map-loader` (GavMS; the plan there has the real status, and it is merged when it is done) and `PERFORMANCE_PLAN.md` has Phases 1 to 4 done. Its Phase 5 (compressed textures) is optional, and its **Deviations** say what to readjust once the new map loads.

---

## 2. Where to Read Next (Progressive Disclosure)

Load only the reference file relevant to the current task:

| Task | Reference File |
| :--- | :--- |
| Fixing bugs, physics defects, build warnings, or performance leaks | [references/known_issues_and_fixes.md](./references/known_issues_and_fixes.md) |
| Choosing or planning the next feature, NPC, boss, map mechanic, or animation | [references/next_targets_roadmap.md](./references/next_targets_roadmap.md) |
| Touching animations, cutscenes, WorldScene merging, camera raycasts, inputs, or scene travel | [references/architecture_and_gotchas.md](./references/architecture_and_gotchas.md) |
| Hit frames of any enemy or boss clip, or making a new clip | [references/animation_timing_sheet.md](./references/animation_timing_sheet.md) |
| What moves and combos each boss has now, with damage and timing | [boss_movesets.md](../../docs/boss_movesets.md) |
| Building or auditing an area of the new map in Blender | Use the sibling [soulslike-map-builder](../soulslike-map-builder/SKILL.md) skill. Nothing else here is needed |
| Authoring or debugging Blender animations on `__Orin_Armature` | Use the sibling `blender-soulslike-animation` skill |

---

## 3. Working Conventions & Guardrails

- **Plan Approval:** Whenever proposing a plan or multi-step implementation, wait for the user's explicit `"proceed"` before editing files.
- **Verification:** Always run `npx vite build` after code changes and confirm exit code `0`.
- **Ownership:** the user does core mechanics (movement, combat, enemy AI). Teammates do the map, spawn placement, pickups, map scripting, audio, models, VFX and menus. Don't plan teammates' work without asking.
- **Attribution Comments:** Keep existing tags and tag all new or changed code. `AIGEN` (fully the AI's idea and code) and `AIMOD` (the user's idea or code, modified by the AI) both need a ` * prompt: <request>` line. `// USER` (fully the user's) has none. See "Attribution tags" in `.claude/CLAUDE.md`.
- **Git & Commits:**
  - Use **Conventional Commits** (`feat(scope): ...`, `fix(scope): ...`, `refactor(scope): ...`, `perf(scope): ...`).
  - The user stages and commits. Write a commit message only when asked (see "Git" in `.claude/CLAUDE.md`).
  - `.agents/` is tracked, so describe its changes in commit messages like any others.

---

## 4. Keeping This Handoff Current

When a session resolves bugs from `known_issues_and_fixes.md`, completes a milestone from `next_targets_roadmap.md`, or uncovers a new engine gotcha, update the corresponding file under `references/` and the snapshot in Section 1 so the next session stays accurate.
