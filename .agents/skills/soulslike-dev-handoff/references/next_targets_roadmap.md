# Next Development Targets & Roadmap

Prioritized roadmap derived from unimplemented markers in `public/models/map/markers.json`, unused `Engine/` subsystems, and remaining placeholder assets/animations.

---

## Milestone 1 — Bugfix & Stability Pass (COMPLETE)
Done: dead enemy colliders, ThreeHelpers fixes, kill plane (`-70` world, `-15` greybox), `RETURN_HOME` leash behaviour, rest i-frames, enemy death animation, loot orbs and pick-up popup, forest foliage cutouts, player-following shadows with underground dimming, scene GPU disposal and bundle splitting. See [known_issues_and_fixes.md](./known_issues_and_fixes.md) for what is still open.

---

## Milestone 2 — Level-Up System & Spirit NPC (`NPC_SPIRIT_LEVELUP`) (COMPLETE)
- **Map Marker:** `NPC_SPIRIT_LEVELUP` (Area A1 — Forest).
- **Scope:**
  - Spawn a Spirit NPC (similar to `BlacksmithNPC.js` / Echo NPC) at `NPC_SPIRIT_LEVELUP`.
  - Build `LevelUpUI.js` allowing the player to spend `memories` to increment `stats.levels` (`vigor`, `endurance`, `vitality`, `strength`, `dexterity`), with escalating memory cost per level.
  - Recalculate `maxHealth`, `maxStamina`, and weapon scaling via `Character.getCalculatedStats()` and `Inventory.getCombatStats()`, and refresh `PlayerHUD` / `StatusPanel`.

---

## Milestone 3 — World Population, Enemy Archetypes & Horde Zones (COMPLETE except the horde zones)
- **Done:** greatsword and shield elites, pack alerts, guard facing, patrols, area scaling (`data/enemies/index.js`), placement in all three areas (`scenes/WorldEnemies.js`) and the balance of health and posture (December 30, 2026).
- **Open, owned by teammates:** the horde zones below.
- **Placement limits:** keep enemies with a collider taller than 2.2 m out of the L07 to L08 passage (near x 260, z -39); its doorways are 2.33 m high. A taller enemy can pass with `colliderHeight: 2.2` in its config, as the 2.5 m Remnant does.
- **Markers used in A2 (City / Market) and A3 (Lower Castle):**
  - A2: `ENEMY_STD_C02_01..10`, `ENEMY_ELITE_C02_01..02`.
  - A3: `ENEMY_STD_L06_01..02`, `ENEMY_STD_L06_L08_01..02`, `ENEMY_STD_L08_01..02`, `ENEMY_STD_L09_01..02`, `ENEMY_ELITE_L09_01`.
  - Distance-based sleeping and cheaper hit checks are on hold. Don't start them unless the user finds that FPS needs them.
- **Horde Zones:**
  - `HORDE_ZONE_1..3` (A1) and `HORDE_ZONE_C02_1..3` (A2) were exported without a usable size, so they can't be trigger areas yet. Groups work through the `pack` spawn option instead.

---

## Milestone 4 — Boss Encounters & Boss UI (framework and both fights COMPLETE, placement open)
- **Done:** the boss framework (`BOSS_FRAMEWORK_PLAN.md`): encounters, boss HP bar, health phases, shockwaves, grabs, several forms and fog gate hooks. Geron is a full fight in the greybox. See [architecture_and_gotchas.md](./architecture_and_gotchas.md) Section 11.
- **Done:** the movesets, balance and clips of all three boss forms, closed by the user on December 29, 2026 (`BOSS_COMBOS_PLAN.md`). What they do now is in `.agents/docs/boss_movesets.md`. Combat effects and sound timing are done too (`COMBAT_AND_ANIMATION_POLISH_PLAN.md`, closed December 30, 2026).
- **Open for Geron:** place him at `BOSS_GERON` with his fog gate (his intro cutscene then works by itself; see Section 12 there), and gate the C05 Memory Echo behind his defeat.
- **Done:** the final boss (`FINAL_BOSS_PLAN.md`), one fight with two forms, playable in the greybox.
- **Open for the final boss:** place him at `BOSS_KING` with his fog gate and check that the arena is big enough (leaps cover up to 9 m). Both cutscenes and the effects of the change are done. For music and other effects, listen to `boss:intermission` and `boss:formChanged`. `KingIntro` and `KingTransform` replace stand-ins by changing one name each. His death is done (`FirstRemnantDeath`, 2026-12-29): he is gone after about 5 s and his last words follow.
- **Map Markers:**
  - **Mid-Boss (A2):** `BOSS_GERON`, `FOG_GATE_C05`, `SENSOR_C05_GERON`.
  - **Final Boss (A3):** `BOSS_KING`, `FOG_GATE_G4`, `SENSOR_L10_01`, `INTERACT_T03_FINAL_CHOICE`.
- **Scope still open:**
  - Place both bosses and their fog gates in the world.
  - Dialogue, and `INTERACT_T03_FINAL_CHOICE` for the ending.

---

## Milestone 5 — Interactive World Mechanics (`markers.json`)
- **Levers, Shortcut Gates & Lift:** done for levers A, B, C, D and F, gates S2, S3, G3 and S4, the L08 to L07 door and the L03 to L04 lift. `MARKER_GATE_G1` and `MARKER_GATE_G4` weren't part of that work.
- **World Pickups, Narrative Memories & Area Banners:**
  - Item pickup: `ITEM_C02_01`.
  - Lore/Narrative Memories: `MEMORY_1` (A1), `MEMORY_C02_01` (A2), `MEMORY_ECHO_L06` (A3).
  - Area/seam transition banners: `SEAM_F05_C01`, `SEAM_S2_F05`, `SENSOR_SEAM_C01`, `SENSOR_SEAM_C02`, `SENSOR_S2_RETURN_ARRIVAL`, `SENSOR_C06`, `SENSOR_L08_01`, `SEAM_L04`.
  - Fountain water visual at `WATER_C05_FOUNTAIN`.

---

## Milestone 6 — NavMesh Pathfinding (enemy part COMPLETE)
Enemies path on both navmeshes through `EnemyNavigator.js`. Still open: enemy spawns in the castle and Lower Kingdom (Milestone 3), and doors or gates that the navmesh doesn't know about.

---

## Milestone 7 — Full Game Loop, Save/Load, Audio & Art Polish
- **Title Screen / Main Menu:** done, except Continue, which waits for saving, and Credits.
- **Save / Load System:** Wire `Engine/Core/SaveManager.js` to persist full player progress (levels, `memories`, `releasedEchoes`, `consumedEchoes`, `inventory.toJSON()`, `getCollectedPickups()`, activated `MEMORY_ECHO_DESTINATIONS`, defeated bosses, opened gates/levers through `getOpened()` / `setOpened()` in `scripts/core/Mechanisms.js`, collected pickups).
- **Audio (SFX & BGM):** combat, movement, menu and Memory Echo sounds are done. Left: music, area ambience, dying, resting, Reminiscence Echoes, fog gates and bosses.
- **Remaining Blender Animations (`public/models/Orin/character.json`):**
  - Currently baked: `Idle`, `Walk`, `Jog`, `Sprint`, `Fall`, `Land`, `SprintPivot`, `Roll`, `Backstep`, `Stagger`, `GuardBreak`, `Death`, `Heal`, `CriticalVictim`, `BackstabVictim`, `SwordSeq1`, `SwordSeq2`, `SwordSeq1_2H`, `SwordSeq2_2H`, `WeaponBlock`, `SwordHeavy`, `SwordHeavy_2H`, `SwordIdle`, `SwordIdle_2H`, `Riposte`, `GreatswordSeq1`, `GreatswordSeq2`, `GreatswordSeq1_2H`, `GreatswordSeq2_2H`, `GreatswordHeavy`, `GreatswordHeavy_2H`, `GreatswordIdle`, `GreatswordIdle_2H`, `ShieldBlock`, `ShieldBash`, `Parry`.
  - Still using procedural fallbacks or shared clips in `Player.js`: `Punch_Right`, `Punch_Left`, optional `Backstab` if distinct from `Riposte`. Temporary stand-ins that a clip with the exact name replaces: `Roll_Heavy` (plays `Roll` at 0.85 speed, config `rollHeavy.clip`), `GetUp_Back` and `GetUp_Front` (built in code by `combat/getUpClips.js` from the victim clips). `Greatsword.fbx` also has `WeaponBlock` and `Riposte` clips that aren't wired: those names are hardcoded in `PlayerControls`, `PlayerCombat` and `Player`, so per-weapon versions need a code change. The greatsword elite enemy still uses the straight sword clips. `GetUp_*` are needed in every enemy model (`Orin.glb`, `Remnant.glb`).
  - Note: `Pray` and `Rest_Down`/`Rest_Loop`/`Rest_Up` procedural clips were already approved by the user.
- **3D Models:** The player's items, the Hollow Knight and both elites use real models. Still open: the Remnant Knight's box blade (`Items/RemnantWeapon/Sword138.glb` isn't fitted), and the bronze `Orin.glb` placeholder for `BlacksmithNPC` / `NPC_SPIRIT_LEVELUP`.
