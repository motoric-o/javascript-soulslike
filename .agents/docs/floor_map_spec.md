# MNELUM KINGDOM — SOULSLIKE GAME FLOOR MAP
## Level Design & Storyline Source of Truth (Jan 12 Scope)

## 1. Project Overview

*Mnelum Kingdom* follows **Orin, The Keeper**, a former Royal Guard exiled from the kingdom. He returns to the abandoned realm and confronts the people, memories, and resentment tied to his past.

The kingdom was once sustained by **Memory Keeping**—preserving cherished Memories inside the castle's lower archives. Over generations, painful Memories of hatred, betrayal, grief, and vengeance accumulated alongside them, intertwining with a **Gestalt** to birth the **Remnants**.

### Streamlined World Progression (15 Physical Areas · 2 Bosses · 1 Epilogue Diorama)
1. **The Forest (`F05`):** Forest Camp hub (start, upgrade booth, Spirit level-up NPC, Memory Echo) → winding 3-horde descent trail → stairs to the Outer Gate.
2. **Castle Entrance (`C01–C02`, `C04–C06`):** Outer Gate → Castle Town grid city → Geron's Approach (bridge over the dry moat) → Castle Courtyard (*Boss I: Geron*) → Undercroft Entrance → Upper Lift Room (`L03`).
3. **The Lower Kingdom (`L04–L09`):** Direct `-32m` lift drop → Guard Hall (safe Memory Echo) → Gallery of Remembrance → Memory Alcoves (hidden lever `[C]`) → Sealed Wing (`L08 → L07` one-way door) → Broken Archive (`S4` lever `[D]`).
4. **The Main Chamber (`L10/T01`, `T02–T03`):** Main Chamber Threshold → circular Main Memory Chamber (*Final Boss: The King → Orin, The First Remnant*) → Final Choice (`T03`).
5. **Epilogue Diorama (`E01`, True Ending Only):** Non-playable credits-roll diorama of the crumbled castle framing the fallen warrior through a gap in the ruins. **Not built yet.**

---

## 2. Scale, Directions & Heights

*Checked on Dec 23, 2026 against `Mnelum Kingdom_Final.blend` and `public/models/map/markers.json`. If this document and the map ever disagree, the map wins.*

- **World Scale:** `1 unit = 1m`. The Figma floor maps (`73:379`, `54:184`, `46:2`, `103:350`) use `1m = 16px`. They were drawn before the final map, so don't take heights or directions from them.
- **Origin:** the player spawn in the Forest Camp is `(0, 0, 0)`. All heights below are measured from it.
- **Directions:** north is the top of the map in Blender's top view.

  | | East | North | Up |
  | :--- | :--- | :--- | :--- |
  | **Blender** | `+X` | `+Y` | `+Z` |
  | **Game** | `+X` | `-Z` | `+Y` |

- **Overall shape:** the forest and castle run **west to east**. The Lower Kingdom lies under the courtyard and runs **south to north**, from the lift to the final arena.
- **Exact positions:** use the marker names in this document and look them up in `markers.json`. All patrol markers and 9 of the 10 item markers exist only there, not in the Blender file, so exporting the markers from Blender again would lose them.

### Area Table

Floor height is Blender `Z`, which is `Y` in the game. Ranges are rounded and include the walls. In the game, north values become negative `Z`.

| Area | Floor height | East–west (`X`) | South–north (Blender `Y`) |
| :--- | :--- | :--- | :--- |
| `F05` Forest Camp | `0.0` | `-12 → 16` | `-4 → 24` |
| `F05` Trail and stairs | `0.0 → -13.9` | `16 → 114` | `-2 → 26` |
| `C01` Outer Gate | `-13.9` | `113 → 132` | `-5 → 12` (gatehouse) |
| `C02` Castle Town | `-13.9 → -13.4` | `127 → 198` | `-57 → 62` |
| `C04` Geron's Approach | `-13.4 → -12.4` | `198 → 220` | `-1 → 8` |
| `C05` Castle Courtyard | `-12.4` | `217 → 252` | `-11 → 18` |
| `C06` Undercroft Entrance | `-12.4 → -17.9` | `232 → 239` | `-30 → -11` |
| `L03` Upper Lift Room | `-17.9` | `228 → 243` | `-48 → -30` |
| `L04` Lower Lift Landing | `-50.0` | `229 → 243` | `-49 → -29` |
| `L05` Guard Hall | `-50.0 → -52.0 → -51.5` | `224 → 247` | `-22 → 4` |
| `L06` Gallery of Remembrance | `-52.0` (platforms `-51.1`) | `217 → 247` | `10 → 38` |
| `L07` Memory Alcoves | `-52.5` | `254 → 269` | `17 → 38` |
| `L08` Sealed Wing | `-52.5` (ledge `-51.3`) | `245 → 261` | `58 → 78` |
| `L09` Broken Archive | `-52.5` (terrace `-51.5`) | `216 → 234` | `56 → 78` |
| `L10/T01` Threshold | `-52.0` | `217 → 228` | `92 → 108` |
| `T02` Main Memory Chamber | `-52.0` (pool `-52.4`) | `204 → 240` | `110 → 145` |

- **Hub NPCs & Props (`F05`):**
  - **1 Unused Ruined Building:** Environmental storytelling / architectural shell only.
  - **1 Functional Upgrade Booth:** Equipment/weapon upgrade interaction (`INTERACT_UPGRADE_BOOTH`).
  - **2 Decorative Tents & Crates:** Non-functional environmental props.
  - **Spirit NPC (`NPC_SPIRIT_LEVELUP`):** Floating spirit beside the Memory Echo (Fire Keeper-style level-up interaction; no tent).

---

## 3. DISTRICT 01 — THE FOREST (`F05`)

### F05 — Forest Camp & Winding Approach (`0.0m → -13.9m`)
- **Starting Hub:** Contains the player spawn (`SPAWN_PLAYER`), the main `Checkpoint / Rest` (`REST_MEMORY_ECHO_F05`), the **Spirit NPC** (level-up), **1 functional Upgrade Booth**, **1 unused ruined building**, and 2 decorative tents.
- **Winding Approach (`~120m` walk):** Heads east and descends `13.9m` through three organic clearing pockets with **3 enemy horde zones**: 2 enemies, then 2 enemies, then 1 enemy and an **Elite** just before the gate. Ends in a short flight of stairs down to the gatehouse.
- **Memory:** `MEMORY_1`, near the second horde zone.
- **Connections:**
  - Main route: `F05 Forest Camp → Winding Trail → Stairs → C01 Outer Gate`.
  - Shortcut `S2` (Castle Postern): unlocks from `C02` (Lever `[F]`) and comes out through a stone arch on the south side of the camp (`SENSOR_S2_RETURN_ARRIVAL`).

---

## 4. DISTRICT 02 — CASTLE ENTRANCE (`C01–C02`, `C04–C06`, `L03`)

### C01 — Outer Gate (`-13.9m`)
- Fortified barbican gatehouse flanked by twin bastion towers, with an open portcullis. 2 Royal Guards wait just inside.

### C02 — Castle Town (`-13.9m → -13.4m`)
- Grid-layout abandoned medieval city (4 avenues × 3 streets) with modular house blocks. Prop barricades (barrels, crates, wagons) seal the unused streets and alleys.
- **Main street:** runs straight east from `C01` through the central **Market Plaza** (stalls, 3 Royal Guards, Memory `MEMORY_C02_01`) to `C04`. 1 more guard stands on the street before the plaza.
- **South street:** the parallel street to the south. Item at its west end (`ITEM_C02_01`) and an Elite at its east end (`ENEMY_ELITE_C02_01`).
- **North-east plaza:** an off-path courtyard behind the northern houses, reached by the third avenue. 2 enemies and an Elite (`ENEMY_ELITE_C02_02`).
- **Lever `[F]`** at the end of the long south alley (second avenue) opens the postern gate in the south wall: **Shortcut `S2` (Castle Postern)** back to `F05` Forest Camp.

### C04 — Geron's Approach (`-13.4m → -12.4m`)
- Stone arch bridge over a dry moat, about `22m` long, with 2 short stair flights (`0.5m` each), 2 guards, and a gatehouse with the boss fog gate (`FOG_GATE_C05`) at its east end.

### C05 — Castle Courtyard (`-12.4m`, Boss I)
- House-ringed stone courtyard, about `35m × 29m`, facing the closed **Main Castle Keep Gate** on the east. A **stone fountain** stands in the centre and a monument in each corner, so the boss fight happens around them.
- **Boss I:** *Geron, The Gatekeeper* (`BOSS_GERON`), waiting between the fountain and the keep gate.
- **Post-Boss Reward:** Spawns a **`Checkpoint / Rest`** (`REST_MEMORY_ECHO_C05`) upon defeating Geron and opens **`G1`** in the middle of the south side.

### C06 — Undercroft Entrance (`-12.4m → -17.9m`)
- Covered stairwell between the southern houses. Runs south from `G1` and descends `5.5m` straight into `L03`.

### L03 — Upper Lift Room (`-17.9m`)
- Octagonal elevator shaft room at the bottom of the `C06` stairs. The lift descends **`-32m`** to `L04` (`-50.0m`).

---

## 5. DISTRICT 03 — THE LOWER KINGDOM (`L04–L09`)

### L04 — Lower Lift Landing (`-50.0m`)
- Chamfered octagonal shaft chamber directly below `L03` (`Lever [A]` calls the lift). Leads north to `L05`. Receives **Shortcut `S3` (Maintenance Stair, `+2.5m` climb)** on its **east** wall.

### L05 — Guard Hall (`-50.0m → -52.0m → -51.5m`)
- Quiet, enemy-free stepped cruciform basilica with 4 large pillars. A ramp leads down from the south entrance to the main floor, and a smaller one leads up to the north exit.
- Houses a safe **`Checkpoint / Rest`** (`REST_MEMORY_ECHO_L05`) before entering `L06`.

### L06 — Gallery of Remembrance (`-52.0m`, platforms `-51.1m`)
- Cathedral-nave archive hub with 8 columns, 4 raised reading platforms (one tall Memory shelf on each), 2 enemies, and cherished Memory displays:
  > *"Here, the people entrusted their most cherished moments, believing that no happiness should ever be lost to time."*
- Connects **south** to `L05`, **east** to `L07`, **north** via **`G3`** to `L08`, and **west** via **`S4`** from `L09`.
- **`G3` corridor (`~30m`):** goes north, then turns east and climbs slightly onto the ledge of `L08`. 2 enemies.

### L07 — Memory Alcoves (`-52.5m`)
- 5-bay cloister with a Memory pedestal in each bay along the east wall, and an item reward (`ITEM_L07_01`). **No enemies are placed here yet.**
- **Lever `[B]`** in the south-west corner opens `S3` (Maintenance Stair to `L04`). The stair starts at the arch in the south wall.
- **Hidden Lever `[C]`** behind a collapsed shelf at the north end (*"A gate has opened somewhere"*) opens **`G3`** `L06 → L08`.
- A `~20m` passage in the north wall leads to the one-way door from `L08`.

### L08 — The Sealed Wing (`-52.5m`, ledge `-51.3m`)
- Split-level fractured vault. The player arrives from `G3` on the **raised ledge along the west side**, where the ambush trigger is (`SENSOR_L08_01`), and goes down a few steps to the lower floor with 2 Remnants:
  > *"Not all that was kept was cherished. Some memories were preserved not out of love, but because their owners could not bear to let them go."*
- Contains a **one-way shortcut door (`L08 → L07`)** in the south wall of the lower floor, bypassing the `L06 → L08` enemy corridor.
- The exit to `L09` is in the north wall. The dark Memory planned for this room has no marker yet.

### L09 — Broken Archive (`-52.5m`, terrace `-51.5m`)
- Extended L-shaped split hall. From `L08` it's reached via a `~40m` passage that loops around the north side, with an item on the way (`ITEM_L08_01`).
- Guarded by 2 Remnants + an Elite. **Lever `[D]`** on the raised west terrace unlocks **Shortcut `S4` (Archive Passage)**, a `~50m` passage that starts on the same terrace and runs back south to `L06` (for fast `L05` Memory Echo runbacks to `T02`).
- The exit to `L10` is in the north wall, next to the entrance from `L08`.

---

## 6. DISTRICT 04 — THE MAIN CHAMBER (`L10/T01`, `T02–T03`)

### L10 / T01 — Main Chamber Threshold (`-52.0m`)
- Shared single physical room (2 preserved IDs): quiet ceremonial causeway, about `16m` long, that widens towards the **`G4`** fog gate (`FOG_GATE_G4`) at its north end.

### T02 — Main Memory Chamber (`-52.0m`, pool `-52.4m`, Final Boss)
- **`34m` circular rotunda** under a `14m` high dome, with **12 columns** around the edge and a **`12m` walkable shallow water pool** (`0.4m` deep) in the center. The player enters from the south.
- **Final Boss Phase 1:** *The King* (`BOSS_KING`, at the pool's center).
- **Final Boss Phase 2:** *Orin, The First Remnant* (absorbs the floating Memories, distorts into black fog/particles and assumes Orin's exact appearance).
- **Remaining Memories:** float around the arena until the First Remnant absorbs them during the transformation. They're added in the game, not modeled in the map.

### T03 — Final Choice (Interaction Point inside `T02`)
- Triggered after defeating the First Remnant; player chooses to **release** or **preserve** the remaining Memories:
  1. **Ending 1 — Verdant (True Ending):** At least **2** Reminiscence Echoes released when Geron is beaten and all **5** when the final boss is beaten + release the remaining Memories. The kingdom crumbles; Orin disappears with it; the world becomes quiet and verdant. **Triggers `E01` Credits-Roll Diorama.**
  2. **Ending 2 — Ashen:** Release the remaining Memories **without** having released enough Reminiscence Echoes at the two bosses. The world remains muted and gray; the castle is **not** destroyed.
  3. **Ending 3 — Enduring Kingdom:** Preserve the remaining Memories. Orin absorbs them and becomes another Remnant; the kingdom remains standing and the cycle continues.

---

## 7. EPILOGUE DIORAMA — `E01` RUINED CASTLE (TRUE ENDING ONLY)

- **Usage:** Non-playable cinematic credits-roll cutscene triggered **only** by **Ending 1 (Verdant)**.
- **Status:** Not built yet. It isn't in the Blender file or the exported map.
- **Composition (Clear Side-View Profile):**
  - **Camera Framing:** Unobstructed side-view shot looking across the open ruined terrace toward the horizon (no tall flanking foreground walls).
  - **Midground Hero Clearing:** Mossy stone terrace lit by a warm golden sunbeam where **Orin (fallen warrior, seated in side profile)** rests against a fractured stone slab with his **blade** and **shield** beside him.
  - **Background Landscape:** Expansive **verdant world landscape** (rolling green hills, distant forest treeline, and open peaceful sky) visible past a low broken parapet.

---

## 8. Critical Path & Shortcuts Summary

- **Critical Path:** `F05 → C01 → C02 → C04 → C05 (Boss I) → C06 → L03 ↕ L04 → L05 (Rest) → L06 → L07 (Lever [C]) → L06 → L08 (G3) → L09 → L10/T01 → T02 (Final Boss) → T03 → [E01 if Verdant]`.
- **Shortcuts:**
  - **`S2` Castle Postern:** `C02 ↔ F05` (Lever `[F]` in `C02`). An outdoor path of about `180m`, west along the outside of the south wall and up to the camp.
  - **`S3` Maintenance Stair:** `L07 ↔ L04` (Lever `[B]` in `L07`). About `70m`.
  - **`L08 → L07` One-Way Door:** Bypass `L06 → L08` enemy corridor (opened from `L08`).
  - **`S4` Archive Passage:** `L09 ↔ L06` (Lever `[D]` in `L09`). About `50m`.
