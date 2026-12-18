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
  - Build `LevelUpUI.js` allowing the player to spend `memories` to increment `stats.levels` (`vigor`, `vitality`, `strength`, etc.), with escalating memory cost per level.
  - Recalculate `maxHealth`, `maxStamina`, and weapon scaling via `Character.getCalculatedStats()` and `Inventory.getCombatStats()`, and refresh `PlayerHUD` / `StatusPanel`.

---

## Milestone 3 — World Population, Enemy Archetypes & Horde Zones
Leverage Phase 4 (`createEnemyConfig()`) and Phase 5 (`EnemyGroupCoordinator`):
- **New Enemy Configs & Movesets:**
  - Differentiate **Standard** vs **Elite** enemies (`ENEMY_ELITE_F05_1`, `ENEMY_ELITE_C02_01..02`, `ENEMY_ELITE_L09_01` — higher poise/HP, heavier movesets, different tint/scale/weapon).
- **Area A2 (City / Market) & Area A3 (Lower Castle) Spawning:**
  - A2: `ENEMY_STD_C02_01..10`, `ENEMY_ELITE_C02_01..02`.
  - A3: `ENEMY_STD_L06_01..02`, `ENEMY_STD_L06_L08_01..02`, `ENEMY_STD_L08_01..02`, `ENEMY_STD_L09_01..02`, `ENEMY_ELITE_L09_01`.
  - Consider distance-based or area-based activation/culling so 25+ skinned enemies don't animate simultaneously across the entire map.
- **Horde Zones:**
  - Wire `HORDE_ZONE_1..3` (A1) and `HORDE_ZONE_C02_1..3` (A2) so entering a zone coordinates group aggro cleanly through `EnemyGroupCoordinator`.

---

## Milestone 4 — Boss Encounters & Boss UI
- **Map Markers:**
  - **Mid-Boss (A2):** `BOSS_GERON`, `FOG_GATE_C05`, `SENSOR_C05_GERON`.
  - **Final Boss (A3):** `BOSS_KING`, `FOG_GATE_G4`, `SENSOR_L10_01`, `INTERACT_T03_FINAL_CHOICE`.
- **Scope:**
  - Author boss configs (`isBoss: true`, `soulsReward: 1`, higher `knockbackResistance`, unparryable heavy moves with `parryable: false`, optional phase-2 transition).
  - Create bottom-screen **Boss HP Bar** UI (name + wide crimson bar + damage trail) triggered by boss sensor/aggro.
  - Implement **Fog Gates** (traversable one-way collider + mist shader/particles, locks arena during boss fight, dissolves on victory).
  - Trigger `releaseSoul()` + victory banner on boss defeat, and wire `INTERACT_T03_FINAL_CHOICE` for ending sequence.

---

## Milestone 5 — Interactive World Mechanics (`markers.json`)
- **Levers & Shortcut Gates:**
  - A2: `LEVER_F`, `GATE_S2`, `MARKER_GATE_G1`.
  - A3: `MARKER_LEVER_A..D`, `MARKER_GATE_G3`, `MARKER_GATE_G4`, `MARKER_GATE_S3`, `MARKER_GATE_S4`, `GATE_G3_RELATION_L07`.
- **Working Lift / Elevator (A3):**
  - `LIFT_L03_L04` ↔ `LIFT_ARRIVAL_L04` kinematic platform moving the player safely between upper/lower levels.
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
- **Title Screen / Main Menu:** Replace stub in `Game/scripts/core/MainMenu.js` with Play / Continue / New Game / Settings UI.
- **Save / Load System:** Wire `Engine/Core/SaveManager.js` to persist full player progress (levels, `memories`, `releasedSouls`, `inventory.toJSON()`, activated `MEMORY_ECHO_DESTINATIONS`, defeated bosses, opened gates/levers, collected pickups).
- **Audio (SFX & BGM):** Wire `Engine/Core/AudioManager.js` for footsteps, weapon swings, hit impacts, parry clang, shield block thud, guard break, Memory Echo chime, UI navigation, and area/boss BGM.
- **Remaining Blender Animations (`public/models/Orin/character.json`):**
  - Currently baked: `Idle`, `Walk`, `Jog`, `Sprint`, `Fall`, `Land`, `SprintPivot`, `Roll`, `Backstep`, `Stagger`, `GuardBreak`, `Death`, `Heal`, `CriticalVictim`, `BackstabVictim`, `SwordSeq1`, `SwordSeq2`, `SwordSeq1_2H`, `SwordSeq2_2H`, `WeaponBlock`, `SwordHeavy`, `SwordHeavy_2H`, `SwordIdle`, `SwordIdle_2H`, `Riposte`, `ShieldBlock`, `ShieldBash`, `Parry`.
  - Still using procedural fallbacks or shared clips in `Player.js`: `Punch_Right`, `Punch_Left`, dedicated `Greatsword` moveset (currently shares straight sword 1H/2H clips with slower windup), optional `Backstab` if distinct from `Riposte`.
  - Note: `Pray` and `Rest_Down`/`Rest_Loop`/`Rest_Up` procedural clips were already approved by the user.
- **3D Models:** Replace procedural placeholder sword/shield meshes in `EquipableItem.js` and `Enemy.js`, and replace bronze `Orin.glb` placeholder for `BlacksmithNPC` / `NPC_SPIRIT_LEVELUP` when final models are ready.
