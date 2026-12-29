# Boss Combos Plan

**Status:** DONE (closed by the user on December 29, 2026)
**Branch:** `feat/combat-and-animation-polish`
**Written:** December 25, 2026. Feature freeze is Saturday, January 9, 2027.

| Phase | Content | Who | New clips needed? | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Fixed combos made from the clips we have | Coder | No | DONE |
| 2 | Ground debris, and Geron's forward shockwave | Coder | No | DONE |
| 3 | Eight new clips | User in Blender | They are the work | DONE |
| 4 | Wire the clips: spinning sweep, slam combo, both signatures | Coder | Yes | DONE |
| 5 | Confirming fights and tuning | User plays, coder tunes | No | DONE |

Phase 3 can start at once, next to Phases 1 and 2. Phase 4 can be done clip by clip.

**If time runs short,** finish the clips in the order Phase 3 lists them. "Without this clip" there says what the fight does until each one exists.

## Goal

- Both bosses have fixed combos of 3 to 5 hits that a player can learn, plus one long signature combo each.
- Some combos hold a **fast pair**: two hits that one well-timed roll avoids. Rolling early means the second hit lands, rolling late means both do.
- Geron's chop comes quickly in one combo and late in another, so a player can't roll on reflex.
- Geron's slams throw up broken ground instead of clouds, and one of them sends it straight ahead.

## Non-goals

- **The King.** His moves, damage and speed stay exactly as they are.
- Boss health, the player's stats, the flask and the parry window.
- The First Remnant's burst: it keeps its black and red smoke.
- `BossDefeat`, longer strides and the other clips of Phase 5 in `COMBAT_AND_ANIMATION_POLISH_PLAN.md`.
- New sound files. Phase 6 of that plan adjusts the sounds.

## Rules for every combo

1. **Chance only picks the opener.** Once a combo has started, its order is always the same. It stops early only if the player is out of reach or the boss is staggered.
2. **The same wind-up rarely leads to two different things.** The exceptions are where a distance decides it, and the variants the user asked for: the First Remnant's left swing, and Geron's thrust, low sweep and twin thrust. There the player reads the second and third hit.
3. **Only a signature may kill from full health**, and only if every hit lands. No three hits in a row may kill, not even in a signature.
4. **Hits are at least 0.65 s apart**, so a player who was just hit can still roll the next one. A hit locks the player for 0.45 s. Geron's flurry is the one exception.
5. **A fast pair is 0.38 s apart, only just inside one roll.** The roll's i-frames last 0.433 s, which leaves about 0.05 s to time it. This holds for every fast pair, new clips included. The First Remnant's double spin is a hair quicker, at 0.37 s.
6. **Old and new combos live side by side.** A new combo or clip adds a variant and doesn't replace an old one, unless this plan says so. Every variant has a fixed order.

"Full health" is `testLoadout("geron")` with 145 HP and `testLoadout("final")` with 190 HP.

---

# The movesets

**⚡** marks a fast pair. **NEW** marks a move that needs a new clip. Damage is what the player really loses, after the boss's multiplier.

## Mix and match combos

### Geron

| Combo | Order | Damage | From |
| :--- | :--- | :--- | :--- |
| **A. Quick drill** | ⚡twin thrust → low sweep (his left to right) → **quick** chop | 20 + 20 + 42 + 53 = **135** | Full health |
| **B. Slow drill** | thrust → sweep (his right to left) → **slow** chop | 37 + 44 + 53 = **134** | Full health |
| **C. Low and back** | low sweep → sweep | 42 + 44 = **86** | Full health |
| **C2. Into the chop** | low sweep → sweep → slow chop | 42 + 44 + 53 = **139** | Full health |
| **Flurry** | ⚡twin thrust → a third thrust | 26 + 26 + 34 = **86** | Below 50% |
| **B2. Drill into the slam** | thrust → sweep → slam | 37 + 44 + 57 = **138** | Below 50% |
| **C3. Into the slam** | low sweep → sweep → slam | 42 + 44 + 57 = **143** | Below 50% |
| **E. Spinning drill** (Phase 4) | thrust → **NEW** spinning sweep (his left to right) → slow chop | 37 + 44 + 53 = **134** | Full health |
| **D. Ground breaker** (Phase 4) | slam with a forward wave → **NEW** tearing thrust → spinning sweep → slow chop | 42 + 29 + 29 + 42 = **142** | Below 50% |

- **The chop:** about 0.95 s after the sweep in A, and about 1.8 s after it everywhere else. He stands still for both.
- **The slow chop** aims until the axe comes down, so only a roll or running straight away gets out of it. **The quick chop** commits 0.25 s early: it hits a player who stands or walks, and misses one who jogs sideways.
- **The flurry** needs two rolls: one for the first two thrusts, one for the third.
- **Two kinds of slam:** on its own, or at the start of a combo, it is fast and its broken ground runs ahead of him in a cone that widens on its way. On its own he also uses it from 4.2 to 8.5 m, where only the wave reaches the player. A player about 8 m away or farther when the axe lands can block it but not roll through it. At the end of a combo he holds the axe up first, and the broken ground spreads out in a circle.
- **Single attacks:** lunging thrust and butt-end jab. Below 50% also slam, spin for a player behind him, and grab.

### The First Remnant

| Combo | Order | Damage |
| :--- | :--- | :--- |
| **A. Overhead** | overhead → spin → leap slam | 42 + 54 + 78 = **174** |
| **B. Charged swings** | longer wind-up, ⚡left swing, right swing → turning sweep. **NEW** clip in Phase 4: the right swing goes upward | 27 + 27 + 57 = **111** |
| **C. Swings** | left swing → right swing | 54 + 57 = **111** |
| **D. Swings and leap** | left swing → right swing → leap slam | 48 + 51 + 78 = **177** |
| **E. Swings and chop** | left swing → right swing → slightly delayed chop | 48 + 51 + 72 = **171** |

- **C, D and E start with the same swing** and come up equally often. The right swing follows after 0.92 s. After it comes nothing, the leap (1.6 s) or the chop (1.3 s).
- **B has the same chance,** but he winds up longer, as if he charges it: the first swing lands after 1.0 s instead of 0.62 s, and the second 0.38 s later.
- **The one mix by distance:** a player who is further than 5.5 m away gets the far slam (66) instead of the near leap slam, in A and D.
- **Unchanged:** lunging thrust into rising slash (now always both), the chop alone (rarer), roll into rising slash, far slam, punch, burst, grab, all dodges.

## Signature combos

Nothing enters or leaves a signature, and it ends in his longest opening. Each has a 45 s cooldown.

### Geron: "The Gatekeeper's Judgement" (below 50% health)

| # | Move | Damage | Clip |
| ---: | :--- | ---: | :--- |
| 0 | **Slams the butt end on the ground** and holds still: the warning | 0 | **NEW** `GeronWarning` |
| 1 | Lunging thrust | 48 | existing |
| 2 | Sweep, right to left | 44 | existing |
| 3 | Low sweep, left to right | 42 | existing |
| 4 | ⚡Twin cleave, there and back | 25 + 25 | **NEW** `GeronTwinCleave` |
| 5 | Slam with a debris ring, then open for 2.5 s | 50 | **NEW** `GeronQuickChop`, from frame 12 |

All hits: **234 of 145**. The worst three in a row: 134.

### The First Remnant: "Echo of the First Flame" (any health)

| # | Move | Damage | Clip |
| ---: | :--- | ---: | :--- |
| 1 | Holds a stance with the sword at its **left** side, leaps at the player and sweeps left to right | 54 | **NEW** `FirstRemnantStanceLeap` |
| 2 | Rising slash, delayed just enough to dodge | 51 | existing |
| 3 | A short beat, then ⚡double spin | 27 + 27 | **NEW** `FirstRemnantDoubleSpin` |
| 4 | Rolling leap slam, then open for 2.2 s | 78 | existing |

All hits: **237 of 190**. The worst three in a row: 132.

The names are only labels for this plan. The game never shows them.

---

# Context

## Read first

- `Game/entities/EnemyAI.js`: `applyConfig()`, `_resetBehaviour()`, `_pickOpenerMove()`, `_pickFollowupMove()`, `_startAttackMove()`, `_updateAttack()`, `_currentHitWindow()`, `_sendShockwave()`
- `Game/data/enemies/EnemyConfigSchema.js`: the `attacks` mapping in `createEnemyConfig()`
- `Game/data/enemies/movesets/{geron,first_remnant,king}.js`, `Game/data/bosses/{geron,final_boss}.js`
- `Game/combat/Shockwave.js`, `Game/vfx/WaveCloud.js`, `Game/vfx/Rockfall.js`
- `.agents/skills/soulslike-dev-handoff/references/animation_timing_sheet.md`

## Existing fields to reuse

| Field | Use here |
| :--- | :--- |
| `comboChance: 1` with one id in `nextMoves` | A fixed combo |
| `chainRange` | How far away the player may be for the combo to go on |
| `hitWindows` | Two hits in one clip |
| `windupSpeed`, `swing { at, speed }` | Slow start, fast hit |
| `clipStart`, `fadeIn` | Enter a clip where the last pose fits |
| `hold { at, lengths }` | The slow chop's wait. Always one length |
| `lungeHome { standoff, max }` | Stay in reach of a player who was pushed back |
| `rearAngle: null` | Must be cleared when a rear move becomes a follow-up, or it won't aim |

## Gotchas

- **The King copies his moves from `FIRST_REMNANT_ATTACKS`** by id, with their damage, speed, stamina and `comboChance`, and takes `grab` from `GERON_PHASE2_ATTACKS`. Changing an entry there changes the King. New versions get new ids.
- **`createEnemyConfig()` drops unknown fields** without a warning.
- **A follow-up that the current phase leaves out is skipped**, so the combo just ends there.
- **One turn budget is shared by all follow-ups** (`chainTurnLimit`, 150°). A five-move combo runs out of it.
- **Hits push.** At `severity` 1.0 the player slides about 2 m. Inside a combo use about 0.4 to 0.6, plus `lungeHome`.
- **`stateDuration` must end before a thrust or swing that isn't used.** `GeronFlurry`'s third thrust starts at 1.1 s.
- **Follow-ups pay stamina**, so a tired boss drops a combo in the middle. Task 1.2 changes that.

**Time between two hits:** (time from the first hit to its `comboWindowStart`) ÷ its speed, plus (time from `clipStart` to the next hit) ÷ that move's speed, plus its hold. All numbers below were worked out this way from the measured clips. None has been played yet.

# Engine changes

None.

---

# Phase 1: Fixed combos from the clips we have

**Status:** DONE
**Also read:** "Rules for every combo" and "Gotchas" above.

- [x] **1.1 Two new move fields (`EnemyConfigSchema.js`, `EnemyAI.js`).**
  - `turnLimit` (degrees, default `null`): in `_startAttackMove()`, an opener with this field fills the turn budget with it instead of `chainTurnLimit`. **Why:** a signature has up to five follow-ups.
  - `startCooldown` (seconds, default 0): the move starts on cooldown when it first becomes available. Set it in `applyConfig()` for moves that weren't in the previous phase's list, and again at the end of `_resetBehaviour()`, which empties the cooldown map. **Why:** without it, a signature could be the first thing he does. **Edge case:** `applyConfig()` also runs from the constructor, maybe before the cooldown map exists.
- [x] **1.2 The opener pays for the whole combo (both movesets).** In every fixed combo, the opener's `staminaCost` is the sum of its moves and each follow-up costs 0. **Why:** the combo can't break off halfway. **Check:** `_pickFollowupMove()` and `_startAttackMove()` must accept a cost of 0, which they do today because they use `??`.
- [x] **1.3 `bossMove(id)` (`DebugCommands.js`).** Clears that move's cooldown and makes it the active boss's next opener until it has run. Without an id it lists the openers of the current phase. **Why:** signatures are rare, and nobody can review a combo by waiting for it.
- [x] **1.4 Geron (`movesets/geron.js`).** Use the table below. Remove the line in `GERON_PHASE2_ATTACKS` that lets sweeps end in the slam at random. Keep `flurry` below 50%. Keep the slam's current ring until Phase 2.
- [x] **1.5 The First Remnant (`movesets/first_remnant.js`).** Leave `FIRST_REMNANT_ATTACKS` as it is, for the King. Build a second list for the First Remnant from it: copies with new ids for combos A and B, without `combo1_seq1` to `combo1_seq3`, `combo3_seq1` and `combo3_seq2`, and with `comboChance: 1` on `combo2_seq1`. The far slam stays as an opener, and A gets its own copy that isn't one. `FIRST_REMNANT_MOVESET.attacks` and `FIRST_REMNANT_PHASES` use the new list.

### Geron's moves

Every move not named here keeps its values. Times are clip seconds.

| Id | Copy of, or clip | Changes | Raw damage | Next |
| :--- | :--- | :--- | ---: | :--- |
| `twin_thrust` | `flurry` | Opener. Two `hitWindows`: 0.467–0.567 and 0.8–0.9. `windupSpeed` 0.5, `swing` { 0.433, 0.88 }, `lungeDuration` 0.5, `comboWindowStart` 0.967, `stateDuration` 1.03 | 18 each | `twin_sweep` |
| `twin_sweep` | `combo3_seq1` | Not an opener, `minRange` 0, `comboWindowStart` 1.033, `severity` 0.4 | 38 | `twin_chop` |
| `twin_chop` | `combo1_seq3` | `hold: null`, `clipStart` 0.367, `fadeIn` 0.3, `windupSpeed` 0.7, `swing` { 0.75, 1.0 }, `freeTurn` false, `trackUntil` 0.66, `predict` 0.35 | 48 | none |
| `combo1_seq1` | itself | `comboChance` 1 | 34 | `combo1_seq2` |
| `combo1_seq2` | itself | `comboChance` 1 | 40 | `combo1_seq3` |
| `combo1_seq3` | itself | Keeps its 0.7 s hold. No step and no `lungeHome`, `freeTurn`, `trackUntil` 0.84, `aimSkew` { 3.15, 0.2 } | 48 | none |
| `combo3_seq1` | itself | `comboChance` 1 | 38 | `combo3_seq2` |
| `combo3_seq2` | itself | No follow-up any more | 40 | none |
| `lowchop_sweep`, `lowchop_return` | `combo3_seq1`, `combo3_seq2` | `weight` 0.5, `severity` 0.5 and 0.4 | 38, 40 | `combo1_seq3` |
| `flurry` | itself | `swing.speed` 0.88 | 24, 24, 31 | none |
| `drillslam_thrust`, `drillslam_sweep` | `combo1_seq1`, `combo1_seq2` | `weight` 0.8 | 34, 40 | `combo_slam` |
| `lowslam_sweep`, `lowslam_return` | like `lowchop_*` | | 38, 40 | `combo_slam` |
| `combo_slam` | `slam` | Not an opener, `minRange` 0, no cooldown, held for 0.7 s, debris ring of 7 m | 52 | none |
| `slam_far` | `slam` | Opener, range 4.2 to 8.5 m, `farChance` 0.3, no `lungeHome`, no `aimSkew`, `leadWave` | 52, wave 28 | none |

The last five rows are only in `GERON_PHASE2_ATTACKS`.

Expected times between hits: twin thrust and flurry 0.38 s. In combo A then 0.9 s, then 0.95 s to the quick chop. Combo B has 1.8 s before its slow chop.

### The First Remnant's moves

| Id | Copy of | Changes | Raw damage | Next |
| :--- | :--- | :--- | ---: | :--- |
| `a_overhead` | `combo1_seq1` | `weight` 1.2 | 28 | `a_spin` |
| `a_spin` | `combo1_seq2` | | 36 | `a_leap`, `a_far` |
| `a_leap`, `a_far` | `combo1_seq3`, `combo1_seq3_far` | `a_far` isn't an opener | 52, 44 | none |
| `b_sweep` | `combo3_seq1` | `windupSpeed` 0.65, `comboWindowStart` 1.0, `severity` 0.35 | 18 | `b_return` |
| `b_return` | `combo3_seq2` | `hold: null`, `clipStart` 0.3, `windupSpeed` 0.45, `comboWindowStart` 1.033, `severity` 0.4 | 18 | `b_turn` |
| `b_turn` | `turn_sweep` | Not an opener, `rearAngle: null`, `clipStart` 0.2, `windupSpeed` 0.5 | 38 | none |
| `c_sweep`, `c_return` | `combo3_seq1`, `combo3_seq2` | | 36, 38 | none |
| `d_sweep`, `e_sweep` | `combo3_seq1` | | 32 | `d_return`, `e_return` |
| `d_return`, `e_return` | `combo3_seq2` | `comboWindowStart` 1.1, `severity` 0.4 | 34 | `d_leap` or `d_far`, `e_chop` |
| `d_leap` | `combo1_seq3` | `clipStart` 0.433, `windupSpeed` 1.0, `leap.from` 0.467 | 52 | none |
| `d_far` | `combo1_seq3_far` | Not an opener, `clipStart` 0.2, `windupSpeed` 0.8 | 44 | none |
| `e_chop` | `combo4_seq1` | Not an opener, held for 0.3 s instead of 0.5 | 48 | none |

All of them have `comboChance` 1. B to E have `weight` 0.8, and the chop alone (`combo4_seq1`) has 0.4 instead of 0.7.

### Checks

`npx vite build`, then in the greybox with `testLoadout(...)`:

1. `bossMove("twin_thrust")`, `bossMove("combo1_seq1")` and `bossMove("combo3_seq1")`, five times each. The order never changes.
2. Stand still in each combo from full health. You survive, with the damage in the tables, give or take 1.
3. Roll once into a fast pair. Good timing avoids both hits, too early takes one, too late takes both.
4. After every other hit, a well-timed roll avoids the next one. A roll pressed as soon as you can move may be too early, which is intended.
5. The quick and the slow chop look the same until the axe is up.
6. `bossMove("a_overhead")` and `bossMove("d_sweep")`: stay close for the near leap slam, then run away after the second hit for the far slam.
7. Below 50% of Geron's health: `flurry`, `drillslam_thrust` and `lowslam_sweep`. Two timed rolls get through the flurry. `b_sweep`, `c_sweep` and `e_sweep` for the First Remnant as well. In an ordinary fight all four swing variants turn up.
8. Jog sideways around Geron. The slow chop hits, the quick chop misses. He doesn't slide during either.
9. Fight the King. His combos, damage and speed are as before.

**Stop for review.**

---

# Phase 2: Ground debris and the forward wave

**Status:** DONE
**Also read:** all of `Shockwave.js`, `WaveCloud.js` and `chippedRock()` in `Rockfall.js`.

- [x] **2.1 `Game/vfx/GroundDebris.js` (new).** It has the same methods as `WaveCloud` (constructor, `update(time)`, `destroy()`, static `prewarm(parent)`), so `Shockwave` can use either.
  - **Look:** slabs of the floor break up at the wave's front, tilt outward, jump 0.3 to 0.9 m, tumble, fall and sink away within about 0.7 s. Small chips fly ahead. Only a thin, low dust stays between the stones, and it never hides the boss's feet.
  - **Where:** along the hitbox spheres, so the stones are where it hurts. The tallest stand where a sphere is at that moment.
  - **How:** one `InstancedMesh` of flat, jagged slabs with a shape of its own. Every stone's position comes from the time alone, as in `Rockfall.update()`.
  - **Cost:** at most two draw calls per wave. No new lights.
- [x] **2.2 Two shapes (`Shockwave.js`).** New options `look` (`"debris"` or `"cloud"`), `shape` (`"ring"` or `"line"`), `yaw` and `width`.
  - A **line** is a row of overlapping spheres across the boss's facing that travels straight ahead for `radius` metres. `_spherePoint()` and the search for the nearest spheres in `_checkPlayer()` are the only places that know the shape. The debug spheres must follow.
  - Everything else stays: one check per wave, rolled with i-frames, can be blocked, can't be parried.
- [x] **2.3 Config (`EnemyConfigSchema.js`, `EnemyAI._sendShockwave()`).** Copy `look`, `shape` and `width`, and pass the boss's facing as `yaw`. Defaults are `"debris"`, `"ring"` and 2.4 m. The First Remnant's burst sets `look: "cloud"`. A wave from a `harmless` move is only for show (`spent`), which the warning in Phase 4 uses.
- [x] **2.4 Geron's slam on its own** loses its 0.7 s hold and gets the line. `combo_slam` keeps the hold and gets a ring of 7 m. The line: `shape: "line"`, `width` 1.6 m at the axe, `endWidth` 16 m, 16 m long, 12 m/s, `rollableTo` 5 m (replaced on December 29, see Deviations), starting where the axe lands. **Why now:** the wave can be judged before its combo exists. **Also check** that he doesn't slide: the slam still has `lungeHome` with up to 10 m/s, and his clip only steps in frames 27 to 29.
- [x] **2.5 Prewarm** both looks where `Enemy.js` calls `Shockwave.prewarm()`, so the first slam doesn't stutter.

### Checks

`npx vite build`, then:

1. `bossMove("slam")` below 50% health. Stones run ahead from the axe in a cone, and none appear behind or beside him.
2. Stand 6 m in front: rolling through it works, and standing still hurts. Stand 3 m to the side: it misses close to the axe, and hits farther out where the cone is wide enough.
3. Press `]`. The green spheres and the stones are in the same place.
4. The First Remnant's burst looks as before.
5. `bossMove("drillslam_thrust")` and `bossMove("lowslam_sweep")`: the slam at the end waits longer, and its stones spread out in a circle.
6. Slam twice in a row. No stutter, and no stones stay behind.

**Stop for review.** The user judges the look here.

---

# Phase 3: Eight new clips (user, in Blender)

**Status:** DONE. All eight clips are exported and in the game
**Also read:** "Making a clip" in `animation_timing_sheet.md`: the rules, the axes, the body language of both bosses, and how to export.

| Order | Clip | Rig, file | Used in | Without this clip |
| ---: | :--- | :--- | :--- | :--- |
| 1 | `GeronSpinSweep` | Geron, `Geron.blend` | Combos D and E | Both combos are missing |
| 2 | `GeronTearThrust` | Geron | Combo D | The slam stays a single attack |
| 3 | `FirstRemnantStanceLeap` | Orin, `FirstRemnant.blend` | His signature | No signature for the First Remnant |
| 4 | `FirstRemnantDoubleSpin` | Orin | His signature | The single spin takes its place |
| 5 | `GeronWarning` | Geron | His signature | No signature for Geron |
| 6 | `GeronTwinCleave` | Geron | His signature | The low sweep goes straight into the slam, whose poses fit |
| 7 | `GeronQuickChop` | Geron | Combos A, D and E, his signature | The chop works, but his feet swap places on the floor as the axe rises |
| 8 | `FirstRemnantChargedPair` | Orin | Combo B | The two old sweeps at the right times, but both level, and the wind-up is only slowed down |

**All start and end poses below are read from the finished clips**, in the `.blend` files on December 25, 2026. The poses in between are designed, so change them if the rig disagrees. The easiest start is to copy the pose of the named frame.

In every clip, the frames after the chain frame return to the idle pose. They are only seen when the player got away.

## 1. GeronSpinSweep: spinning sweep, his left to right

**Made, waiting for review.** The table shows the finished clip.

**Reads as:** the drill thrust didn't end him, so he turns his back on the player and lets the halberd come round. **Length:** 78. **Hits:** 22 to 28. **Chain:** 42. **Step:** 5 to 21.

| Frame | Pose | Feet and hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`GeronCombo1Seq1`, frame 29** | Left foot (0.3, -1.2), right foot (-0.5, +0.5). Hips (-0.1, -0.4, 1.66) | Chest 18° right, lean 12° | Straight ahead, level |
| 4 | Pulls round (the tell) | Weight onto the left foot | Chest 48° right, eyes on the player | Tip (-2.3, -6.8, 2.4) |
| 10 | Turns away | **Right foot in the air**, ankle 0.9, on its way round the left one | Chest 127° right | Out to his right: tip (-6.3, +1.8, 2.1) |
| 13 | Back turned | Right foot still in the air, on his other side | **Back to the player** | Behind him: tip (-1.9, +6.2, 2.1) |
| 16 | First foot down | **Right foot lands at (-0.7, -0.3)** and carries the rest of the turn | Chest 125° left | Tip (3.9, +5.3, 2.1) |
| 18 | Left foot follows | Left foot strides through, ankle 0.66 | Chest 90° left, head finds the player | Tip (6.3, +1.9, 2.1) |
| 21 | **Lands on the left foot** | **Left foot at (0.75, -0.6)**, right foot (-0.75, +0.45) | Chest 38° left | Tip (5.5, -4.3, 2.1) |
| **22** | Contact | Both planted from here to 50. Hips z 1.55 | Chest 19° left, lean 18° | Tip (4.0, -5.8, 2.1) |
| 24 | Across | Planted | Chest 16° right | Straight ahead: tip (0.1, -7.2, 2.1) |
| 28 | End | Planted | Chest 83° right | Tip (-6.3, -3.3, 2.3) |
| 32 | Head climbs | Planted | Chest 101° right, slowing down | Tip (-6.2, -1.9, 6.2) |
| 42 | **`GeronQuickChop`, frame 12** | Planted. Hips (-0.1, -0.1, 1.68) | Chest 24° right, leaning back 7° | Upright |

**Must pass:** the halberd stays level from 7 to 27 and never stops turning. He lands on his left foot, before the hit. From 32 on it looks like the start of the chop.
**Wrong if:** the axe slows down before frame 28, or he hops.

## 2. GeronTearThrust: rips the axe free into a thrust

**Made, waiting for review.** As in the table, but the pull is bigger: at 6 he leans back 13° with the axe pulled up (tip z 4.9) and the front foot in the air. He is coiled from 9 to 12.

**Reads as:** the axe is stuck, he tears it out and is on you at once. **Length:** 62. **Hits:** 17 to 20. **Chain:** 25. **Step:** 12 to 16.

| Frame | Pose | Feet and hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`GeronSlam`, frame 45** (stuck) | Left foot (0.35, -1.0), right foot (-0.5, +0.55) with the heel up. Hips (-0.05, -0.4, 1.5) | Chest 30° right, lean 30° | Right hand (-0.75, -1.3, 1.75), left hand (-0.7, -1.75, 1.95). Axe in the floor |
| 4 | Tears it out (the tell) | Weight thrown back, right heel slams down. Hips z 1.6 | Lean 10°, chin up | Both elbows jerk back. The axe breaks free: tip (0.6, -7.0, 1.8) |
| 9 | Coiled, as in `GeronCombo1Seq1` frame 14 | Left foot dragged back to (0.3, -0.6). Hips (-0.15, +0.3, 1.7) | Chest 50° right, lean 2° | Right hand (-1.15, +0.95, 2.6), left hand (-0.45, -0.2, 2.5), tip (1.2, -5.5, 2.1) |
| 12 | Still coiled | Left foot lifts | Still | Doesn't move from 9 to 14 |
| 14 | Step | **Left foot in the air**, ankle z 0.6 | Hips start square | Still back |
| 16 | Plants | **Left foot lands at (0.3, -1.2)** | Chest 33° right | Starts forward |
| **17** | Contact | Right heel lifts | Chest 25° right, lean 14° | Tip y -6.9, level at z 2.0 |
| 20 | Full reach | Hips y -0.6 | Chest 12° right, lean 20° | Right hand (-1.15, -1.05, 2.4), left hand (-0.3, -2.1, 2.2), tip (0.8, -7.7, 1.9) |
| 25 | **`GeronCombo1Seq1`, frame 29** | Frame 0 of `GeronSpinSweep` | The same | The same |

**Must pass:** the tear is one violent pull, not the three tugs of the slam's own ending.
**Wrong if:** it looks like the normal thrust with a different start. Frame 4 has to be the biggest pose before the hit.

## 3. FirstRemnantStanceLeap: stance at its left side, leap, sweep

**Reads as:** it goes completely still with the sword behind its left hip, and then it is already on you. **Length:** 84. **Hits:** 28 to 33. **Chain:** 40. **Step:** 16 to 28. **Hold:** 12.

**Reference:** Gwyn's leaping attack in Dark Souls 1, mirrored to the left side. The stance below is my reading of it, so set frame 12 first and change it freely.

| Frame | Pose | Feet and hips | Chest and head | Sword and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | `FirstRemnantIdle`, frame 0 | Left foot (0.55, -0.1), right foot (-0.55, 0.1). Hips z 1.87 | Square, head upright | Over the right shoulder, right hand only |
| 6 | Brings it across | Right foot slides forward to y -0.6. Hips z 1.65 | Chest 10° left | Left hand takes the grip. The blade swings up and over in front: tip (2.0, -1.5, 8.0) |
| 12 | **The stance** (the tell) | **Right foot in front (-0.5, -0.95), left foot behind (0.55, +0.75).** Knees deep, hips (0, +0.1, 1.35) | Chest 65° left, lean 22°. **Head upright, eyes on the player** | Both hands at its left hip: right (1.15, -0.5, 1.9), left (0.95, -0.3, 2.0), palms down. **Blade points straight back and slightly down:** tip (3.0, +6.8, 1.2) |
| 12 to 16 | Held | Nothing moves. The code stretches this | Still | Still |
| 18 | Pushes off | Right foot drives, hips y -0.3 | Lean 30° | Stays behind |
| 22 | Flight | **Both feet off the floor**, ankles above z 1.1, hips z 2.3. Left knee leads | Chest 65° left, lean 15° | Still trailing: tip (4.5, +5.5, 2.6) |
| 27 | Lands | **Left foot lands at (0.5, -0.95)**, right leg trails to (-0.5, +0.7). Hips z 1.5 | Chest 45° left | Comes level: tip (7.4, +2.0, 2.2) |
| **28** | Contact | Planted | Chest 20° left | Level, palms down: tip (7.5, -1.5, 2.2) |
| 31 | Across | Planted | Chest 55° right, lean 20° | Straight ahead: tip (0.0, -7.5, 2.2) |
| 33 | End | Planted | Chest 85° right | Tip (-6.5, -3.7, 2.2) |
| 36 | Sinks | Hips z 1.45 | Chest 75° right | The tip drops behind it: (-6.5, +3.5, 1.2) |
| 40 | **`FirstRemnantRollSlash`, frame 8** | Left foot (0.5, -0.6), right foot (-0.5, +0.5) with the heel up. Hips (0, -0.1, 1.34) | Chest 48° right, lean 27° | Right hand (-0.95, -0.2, 1.6), left hand (-1.0, -0.55, 1.95), tip (-3.8, +5.5, 0.3) |

**Must pass:** from the front, the stance can't be mistaken for any other wind-up, because the sword disappears behind its left side. The leap is long and flat, not high. The blade starts to move only when the foot lands.
**Wrong if:** it crouches again between the stance and the leap, or the head tilts.

**As made:** the left foot lands at (0.5, -0.75), so that it hardly has to move to reach `FirstRemnantRollSlash`'s stance. In the stance the tip is at (2.8, +5.1, 1.4).

## 4. FirstRemnantDoubleSpin: two turns, two sweeps

**Reads as:** one spin you know, and then it simply doesn't stop. **Length:** 74. **Hits:** 13 to 17 and 24 to 28. **Chain:** 34. **Step:** 4 to 12.

**Made, waiting for review.** The table shows the second version. The first one took 21 frames for its first turn, and the user found that too slow.

The blade passes the player's front at 15 and 26. That is 0.37 s at the clip's own speed, so one roll avoids both, and Blender shows it as fast as the game will. **Keep those 11 frames.** Frames 3 to 10 are the same turn as in `FirstRemnantCombo1Seq2`.

| Frame | Pose | Feet and hips | Chest and head | Sword and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`FirstRemnantRollSlash`, frame 30** | Right foot in front (-0.5, -0.8), left foot behind (0.5, +0.5). Hips (0, -0.3, 1.72) | Chest 80° left, lean 8° | Out to its left, climbing: right hand (1.1, -0.6, 2.8), tip (6.0, +1.2, 5.2) |
| 3 | Falls level | Weight on the right foot, **left foot lifts** | Chest 126° left | Tip (5.2, +3.1, 2.2) |
| 6 | Back turned (the tell) | Spins over the right foot | **Back to the player** | Lags behind the body: tip (2.6, +4.8, 2.1) |
| 8 | Coming round | Left foot swings past | Chest 117° right, **head finds the player** at 10 | Tip (-0.2, +5.2, 2.1) |
| 12 | Facing front | Left foot passes low over the floor | Chest 30° right | Tip (-6.8, -0.7, 2.1) |
| **13** to 17 | **First sweep** | Pushes straight on | Chest 14° left at 15 | Straight ahead at 15: tip (-0.1, -7.7, 2.1) |
| 18 | Doesn't stop | **Left foot lifts again** | Chest 105° left | Out to its left: tip (6.4, +0.3, 2.1) |
| 21 | Second turn | Over the right foot | **Back to the player** | Behind it: tip (-2.7, +5.7, 2.1) |
| **24** to 28 | **Second sweep** | **Left foot lands behind at (0.5, +0.7) at 28** | Chest 4° right at 26 | Straight ahead at 26: tip (-0.3, -7.6, 2.1) |
| 34 | **`FirstRemnantCombo1Seq2`, frame 22** | Right foot in front (-0.5, -0.9), left foot behind (0.5, +0.7). Hips (0, -0.35, 1.56) | Chest 68° left, lean 15° | Right hand (1.1, -0.9, 2.1), tip (6.7, -0.3, 2.1) |

**Must pass:** until frame 15 it looks exactly like the single spin of combo A. The blade is level from 3 to 34. The second turn is even, 33° per frame from 13 to 27.
**Wrong if:** it pauses between the two sweeps, or the right foot slides around.

## 5. GeronWarning: butt end on the ground

**Made. The first version knelt to reach the floor; the user wanted him standing upright, and that version waits for review.** In the game the halberd is longer and held higher than it was in Blender, so the butt reaches the floor while he stands. Nothing moves from 18 to 28.

**Reads as:** a gatekeeper announcing a sentence. **Length:** 64. **Hits:** none. **Chain:** 38. **The butt lands at 18**, where the code adds debris.

| Frame | Pose | Feet and hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | `GeronIdle`, frame 0 | Left foot (0.3, -0.6), right foot (-0.5, +0.5). Hips z 1.8 | Chest 11° right | Diagonal: tip (2.9, -3.0, 7.8) |
| 6 | Draws up | Feet come together. Hips z 1.87 | Upright | Tip (2.1, -2.55, 8.9) |
| 14 | Tallest | Left foot (0.47, -0.24), right foot (-0.47, +0.22). Hips z 1.96 | Chest 10° right, leaning back 6°, chin up | Upright, lifted: right hand (-0.6, -1.15, 3.8), butt 0.9 above the floor |
| **18** | **Butt slams down** | Same stance, knees hardly bend. Hips z 1.88 | Lean 3°, **head up, eyes on the player** | Straight down in front of him: right hand (-0.6, -1.2, 2.9), left hand above it at z 3.6. Butt on the floor |
| 18 to 28 | **The warning** | Doesn't move | Doesn't move | Doesn't move |
| 33 | Steps in | Left foot on its way to (0.3, -0.6). Hips z 1.78 | Chest 26° right | The head tips forward: tip (0.4, -5.6, 7.1) |
| 38 | **`GeronCombo2Seq1`, frame 4** | Left foot (0.3, -0.6), right foot (-0.5, +0.5) with the heel up. Hips (-0.1, 0, 1.6) | Chest 40° right, lean 15° | Level at the player: right hand (-0.9, +0.3, 2.0), tip (0.1, -6.5, 2.1) |

**Must pass:** complete stillness from 18 to 28. That is the moment the player understands what is coming.
**Wrong if:** he kneels or crouches, or it looks like `GeronPhase`. No roar, and no arm swinging out.

## 6. GeronTwinCleave: there and back

**Made, waiting for review.** The table shows the finished clip.

**Reads as:** the low sweep turns round, comes up through the player and falls back through them. **Length:** 79. **Hits:** 13 to 17 and 25 to 29. **Chain:** 43. **Both feet stay planted from 0 to 51.**

The code plays frames 11 to 36 at 1.05x, so the two hits come 0.38 s apart, only just inside one roll.

| Frame | Pose | Hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`GeronCombo3Seq1`, frame 31** | (-0.15, -0.1, 1.33). Left foot (0.75, -0.6), right foot (-0.75, +0.45) | Chest 148° right, lean 10° | Low behind his right: tip (-6.6, +0.2, 1.05) |
| 5 | Loads (the tell) | z 1.27 | Still wound up, head to the player | Tip (-6.4, +2.3, 2.3) |
| 10 | Hips lead | z 1.32 | Chest 106° right | Tip (-6.9, +0.9, 1.2) |
| **13** | First cleave, rising | z 1.38 | Chest 70° right, lean 15° | Tip (-5.9, -3.9, 1.65) |
| 15 | Across | z 1.42 | Chest 19° right | Straight ahead: tip (-0.9, -7.2, 2.1) |
| 17 | End of the first | z 1.47 | Chest 31° left | Tip (4.7, -5.4, 2.95) |
| 21 | Turns over | z 1.56 | Chest 52° left, lean 6° | **The head loops over without stopping.** Tip about (6.1, -1.8, 4.2) |
| **25** | Second cleave, falling | z 1.51 | Chest 20° left, lean 14° | Tip (4.0, -5.7, 2.95) |
| 27 | Across | z 1.5 | Chest 32° right | Straight ahead: tip (-1.7, -6.9, 2.1) |
| 29 | End of the second | z 1.52 | Chest 82° right | Tip (-6.2, -3.2, 1.6) |
| 33 | Head climbs | z 1.59 | Chest 101° right | Tip (-6.0, -2.2, 6.3) |
| 43 | **`GeronQuickChop`, frame 12** | (-0.1, -0.1, 1.68) | Chest 24° right, leaning back 7° | Upright |

**Must pass:** both cleaves cross the player's chest at z 2.1. The halberd draws one flat figure of eight and never stands still.
**Wrong if:** the turn at 21 has a pause. Then it reads as two separate sweeps, and the pair can be rolled twice.

## 7. GeronQuickChop: the chop out of the low sweep

**Reads as:** the same chop as in the slow drill, but his feet never leave the low sweep's stance. **Length:** 80. **Hits:** 25 to 27. **Chain:** none. **Step:** none.

**Made, waiting for review.** The timing is the same as in `GeronCombo1Seq3`. The slow chop now uses these arms too, from frame 12 on. The combos D and E and the signature enter it at frame 12, with the axe already raised.

| Frame | Pose | Feet and hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`GeronCombo3Seq1`, frame 31** | Left foot (0.75, -0.6), right foot (-0.75, +0.45). Hips (-0.15, -0.1, 1.33) | Chest 148° right, lean 10° | Low behind his right: tip (-6.5, +0.2, 1.05) |
| 6 | Lifts it (the tell) | **Both feet stay where they are, to the end.** Hips z 1.5 | Chest 90° right, **eyes on the player** | Swings up behind him: tip (-4.0, +2.5, 7.5) |
| 12 | Upright, as in `GeronCombo1Seq3` frame 12 | Hips z 1.68 | Chest 24° right, leaning back 7° | Right hand (-0.8, -0.9, 3.2), tip (0.5, -0.2, 9.9) |
| 15 to 21 | Top. The code can hold it from 15 | Hips z 1.72 | Chest 30° right, leaning back 10° | Tip (-0.1, +1.9, 9.6) |
| **25** to 27 | Chop | Hips drop to z 1.45 | Lean 32° | The axe ends in the floor in front of him: tip (0.3, -7.7, 0.0) |
| 27 to 80 | Stuck until 52, then pulls it free | Left foot steps back at 58 to 68, then the right one | Back to `GeronIdle` | |

**Must pass:** from 12 on, a player can't tell it from the slow chop.
**Wrong if:** a foot slides before frame 52.

## 8. FirstRemnantChargedPair: charged left swing, then up to the right

**Reads as:** it gathers all its strength behind it, swings through to the left, and the blade comes straight back, rising. **Length:** 90. **Hits:** 28 to 32 and 40 to 44. **Chain:** 54. **Step:** 24 to 28.

The code plays it at 1.05x from frame 24 on. The blade passes the player's front at 30 and 42, which is 0.38 s apart, only just inside one roll. **Keep those 12 frames**, or change the speed in the code with them. The upper body of frames 0 to 14 and 28 to 32 can be copied from `FirstRemnantCombo3Seq1`.

| Frame | Pose | Feet and hips | Chest and head | Sword and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | `FirstRemnantIdle`, frame 0 | Left foot (0.55, -0.1), right foot (-0.55, 0.1). Hips z 1.87 | Square, upright | Over the right shoulder: tip (-2.0, +4.0, 6.4) |
| 8 | Takes the grip, as in `FirstRemnantCombo3Seq1` frame 8 | **Right foot steps back to y +0.75**, hips z 1.75 | Chest 32° right, lean 7° | Both hands: right (-0.9, +0.15, 2.4), left (-0.7, -0.35, 2.85). Tip (-3.8, +4.9, 3.6) |
| 14 | Sinks back | Left foot lifts and lands at (0.55, +0.35). Hips (0, +0.3, 1.55) | Chest 74° right, lean 10°, **eyes on the player** | Level behind it: tip (-2.8, +5.8, 2.1) |
| 24 | **Charged** (the tell) | Slowly deeper: hips (0, +0.35, 1.42), both knees bent hard | Chest 92° right, lean 14° | Creeps on to right hand (-0.5, +0.85, 1.95), tip (-1.6, +6.4, 1.2). **Never quite still from 14 to 24**, and faster at the end |
| 26 | Steps | **Left foot in the air**, hips lead and start to turn square | Chest 70° right | Drags behind the body |
| **28** | First swing | **Left foot lands at (0.55, -0.1)**, right heel up. Hips (0, 0, 1.55) | Chest 32° right, lean 14° | Right hand (-1.1, -0.55, 2.1), tip (-6.8, -1.4, 2.1) |
| 30 | Across | Planted | Chest 15° left, lean 16° | Right hand (-0.35, -1.6, 2.1), tip (-1.3, -7.2, 2.1) |
| 32 | End of the first | Planted | Chest 72° left | Right hand (1.05, -1.25, 2.1), left hand (0.9, -0.4, 2.4), tip (6.7, -2.2, 2.1) |
| 35 | Turns over | Hips sink to z 1.42 | Chest 82° left, lean 18° | **The tip dips in a small loop without stopping**, and the wrists roll so the edge faces its right. Right hand (1.2, -0.9, 1.9), tip (6.7, +0.5, 1.1) |
| 38 | Hips lead | Weight onto the left foot, hips turn square | Chest 65° left | Right hand (1.1, -1.0, 1.9), tip (6.5, -2.6, 1.1) |
| **40** | Second swing, from low left | Hips start to rise, z 1.5 | Chest 40° left, lean 16° | Right hand (0.9, -0.8, 2.2), tip (5.0, -4.6, 1.4) |
| 42 | Across, rising | Hips z 1.6 | Chest 10° right, lean 8° | Right hand (-0.2, -1.55, 2.4), tip (0.0, -7.2, 3.0) |
| 44 | End, high right | Hips z 1.75, right heel up | Chest 60° right, leaning back 4° | Right hand (-1.1, -0.8, 2.9), tip (-4.6, -3.9, 6.2) |
| 48 | Follows through | **Right foot lifts** and starts to come in | Chest 70° right, upright | Falls back over its right shoulder: right hand (-1.1, -0.1, 3.3), tip (-3.9, +2.4, 7.6) |
| 54 | **`FirstRemnantTurnSweep`, frame 10** | Left foot (0.55, -0.1), **right foot lands at (-0.55, +0.2)**. Hips z 1.65 | Chest 51° right, lean 9° | Right hand (-0.7, +0.2, 2.15), left hand (-0.75, -0.25, 2.6), tip (-3.9, +4.9, 2.4) |

**Must pass:** from the front, frame 24 is clearly deeper and slower than the start of its normal left swing. Both swings cross the player's chest, at z 2.1 and at z 3.0. The second one visibly climbs.
**Wrong if:** the blade stops at 35. Then it reads as two separate swings, and the player would try to roll twice.

**As made:** the wrists don't roll over at 35. The palms stay up and the second swing cuts with the sword's other edge, so the blade never flips. The tip dips to z 0.5 at 38.

### Checks for every clip

The list "Before handing a clip over" in `animation_timing_sheet.md`. Add each finished clip's row there, with its real frames. If they differ from the sheet above, Phase 4 uses the real ones.

---

# Phase 4: Wire the clips

**Status:** DONE (reviewed by the user on December 29, 2026)

> **Changed on December 27, 2026.** The user renewed every boss clip, and every move now plays at its clip's own speed. **All speeds, holds and hit times in the tasks and the table below are outdated:** the moveset files are right. Their combos, damage, weights, cooldowns and ranges still hold. See the last Clarification and the Phase 4 Deviations.
**Also read:** the finished rows in `animation_timing_sheet.md`.

- [x] **4.1 Build.** (The lines in both `character.json` files are in. **The King has to be built too**, because he shares the retimed moves and Orin's new half of the grab.) Add the five Geron clips to `public/models/Geron/character.json` and the four others (the three from the sheets and `FirstRemnantCombo1Seq3Quick`) to `public/models/Orin/character.json`. The King's model needs none of them. **Export all of Geron's clips, not only the new ones:** his idle changed, the openings of the old clips with it, and the right arm of six of them. **Leave the `Halberd` object out of the export.** Then check `spin` from 3 to 3.8 m: its tip reaches 0.24 m less far than before, and `maxRange` is 3.8. `Geron.fbx` also feeds the King's grab, but his model isn't rebuilt, so he keeps the old one. **Ask the user before `npm run build:character -- Geron` and `-- Orin`**, because each overwrites that model's `.glb` and `.blend` in `public/models/`.
- [x] **4.2 Combo E, and combo A's new chop.** The slow drill (combo B) stays as it is. Combo E is a new variant with its own ids: `spin_thrust`, a copy of `combo1_seq1` with `weight` 0.8. Then `spin_sweep`, a copy of `combo1_seq2` that plays `GeronSpinSweep`: hits 0.733 to 0.933, `comboWindowStart` 1.4, a step from 0.167 to 0.7, and `aimOffset` -0.25 because it lands on his other side. Then `spin_chop`, a copy of `combo1_seq3` that plays `GeronQuickChop`, with `clipStart` 0.4 and a 0.85 s hold. Its aim and its stillness stay as they are. `twin_chop` plays `GeronQuickChop` from the start. **Only that clip fits:** the sweep ends on its stance, and the slow chop's feet stand elsewhere.
- [x] **4.3 Combo D.** The single slam and the combos that end in it stay. `breaker_slam`, a copy of `slam`, fast and with the straight wave because it starts the combo: raw damage 38, `comboWindowStart` 1.5, `severity` 0.6, next `tear_thrust`. `tear_thrust` (`GeronTearThrust`): raw 26, hits 0.567 to 0.667, chain 0.833, with `lungeHome`. Then copies of `spin_sweep` and `spin_chop` with raw 26 and 38. **Why copies:** with E's damage the four hits would add up to 168 of 145.
- [x] **4.4 Geron's signature,** with the table below. It's only in the phase that starts at 50%.
- [x] **4.5 The First Remnant's signature,** in both of his phases.
- [x] **4.5b Clips that were changed after Phase 2,** in `first_remnant.js`. They must change in the same step as the build, because the old numbers don't fit the new clips. `combo1_seq2` (also `a_spin`): `stateDuration` 1.467, `windupSpeed` 1.0, `swing` { 0.333, 1.5 }, hits 0.433 to 0.6, `comboWindowStart` 0.733. The blade then comes round 0.44 s after the move starts (0.56 s now), and about 0.7 s after the overhead slam. `roll_slash`: hits 0.667 to 0.9; it now comes to the front at 0.79 and stays level until past his left side. `combo1_seq3` (also `a_leap` and `d_leap`): its hits, hold, leap and swing stay, and its tip reaches about 0.35 m further. He now ends the slam kneeling side-on and only turns back to the front from 63 to 80, but the move is cut at 2.1 s (frame 63), so the fade would turn him 90° at once. Start with `stateDuration` 2.567 and `recovery` 0.75, which keeps the total pause. `sig_leap_slam` then needs `recovery` 1.75 instead of 2.2. **The King uses none of these three.** **Check:** at least 0.65 s between the overhead slam and the spin.
- [x] **4.5c The leap slam without the hold** (`FirstRemnantCombo1Seq3Quick`), as a variant next to the one with the hold. Base move `combo1_seq3_quick`, a copy of `combo1_seq3` with `hold` null, `swing` { 0.733, 1.4 }, `leap` { from 0.4, peak 0.7, fall 0.733, land 1.067, height 2.2 }, `lungeDuration` 0.567, hits 1.1 to 1.233, `stateDuration` 2.267. Then `a_leap_quick` in `a_spin.nextMoves`, and `d_leap_quick` in `d_return.nextMoves` with the `clipStart`, `windupSpeed`, `fadeIn` and `leap.from` of `d_leap`. Give both weight 0.6, so the one with the hold stays the more common one. The signature keeps the hold. **Where it is used and the weight are a proposal, not the user's words.** The base move must not end up in his fight as a third variant, so add it to `REPLACED`. **Expected:** the slam lands about 1 s after the spin (an estimate), against about 1.9 s with the hold. **Check:** both variants show up in combos A and D, and a player can still roll the quick one after being hit by the spin.
- [x] **4.6 Combo B with its own clip.** One move, `b_pair` (`FirstRemnantChargedPair`), takes the place of `b_sweep` and `b_return`. Raw 18 per hit, `hitWindows` 0.933–1.067 and 1.333–1.467, `swing` { 0.8, 1.05 }, a step from 0.8 to 0.933, chain 1.8, `severity` 0.35, next `b_turn`. It keeps `b_sweep`'s range, weight and stamina. `b_turn` then starts at `clipStart` 0.333. **Check:** 0.36 to 0.4 s between the hits.

| Id | Clip or copy of | Values | Raw damage |
| :--- | :--- | :--- | ---: |
| `sig_warning` | `GeronWarning` | Opener, `harmless`, range 3 to 10 m, weight 3, `cooldown` 45, `startCooldown` 8, `turnLimit` 400. Chain 1.267. A debris ring at 0.6 s with radius 1.6 m, only for show | 0 |
| `sig_thrust` | `combo2_seq1` | `clipStart` 0.133, chain 1.333, `chainRange` 12, `lungeHome.max` 10 | 44 |
| `sig_sweep` | `combo3_seq2` (the right-to-left sweep) | From the start of the clip, `lungeHome`, `severity` 0.5 | 40 |
| `sig_low` | `combo3_seq1` | `clipStart` 0.267, chain 1.033, `severity` 0.4 | 38 |
| `sig_cleave` | `GeronTwinCleave` | `hitWindows` 0.433–0.567 and 0.833–0.967, `swing` { 0.367, 1.05 }, chain 1.433, `severity` 0.4 | 23 each |
| `sig_slam` | `GeronQuickChop`, with the damage, poise and debris **ring** of `combo_slam` | `clipStart` 0.4, hits 0.833 to 0.9, `hold` { 0.533, 0.6 s } as a first guess, no step, no follow-up, `recovery` 2.5. The ring starts where the axe lands | 45 |
| `sig_leap` | `FirstRemnantStanceLeap` | Opener, range 3 to 10 m, weight 1.5, `cooldown` 45, `startCooldown` 12, `turnLimit` 400. `hold` { 0.4, 0.5 s }, step 0.533 to 0.933 with `lungeHome` { 2.8, 16 }, hits 0.933 to 1.1, chain 1.333, `severity` 0.4 | 36 |
| `sig_rise` | `roll_slash` | `clipStart` 0.267, chain 1.067, `severity` 0.4. (Two frames after the join, or the next hit comes 0.63 s later instead of 0.67 s) | 34 |
| `sig_spin` | `FirstRemnantDoubleSpin` | `hitWindows` 0.433–0.567 and 0.8–0.933, no `swing` (it plays at 1.0x), chain 1.133, `lungeHome` with a step from 0.133 to 0.4, `severity` 0.4 | 18 each |
| `sig_leap_slam` | `combo1_seq3` | `recovery` 1.75 with the longer `stateDuration` of 4.5b (2.2 without it) | 52 |

**Expected times between hits.** Geron's double hit: ⚡0.38 s. The First Remnant's: ⚡0.37 s. Geron otherwise: 1.06, 0.81, about 0.8, then over 1.5 s before the slam. The First Remnant: about 0.7, 0.67, then over 1.5 s before the leap slam. The slower double hits move the times around them a little, so measure them.

All follow-ups have `comboChance` 1, and the opener pays the stamina (task 1.2). The parry rules are those of the copied moves; the slams stay unparryable.

### Checks

`npx vite build`, then:

1. `BUILD_OK` lists the new clips, and no pose jumps at any link. Watch each combo once from the side.
2. `bossMove("spin_thrust")`: the spinning sweep comes from his left, like combo A's low one. Its chop is clearly later. `bossMove("combo1_seq1")` still gives the old drill.
3. `bossMove("breaker_slam")` below 50%: slam, forward debris, thrust, spinning sweep, slow chop. From full health you survive it.
4. `bossMove("sig_warning")` and `bossMove("sig_leap")` from 4, 7 and 10 m. Every hit reaches a player who stands still, and that player dies.
5. Take any three hits of a signature in a row and roll the rest. You survive.
6. Roll once into each fast pair, as in Phase 1, the First Remnant's charged pair included.
7. After a signature there is time for at least two light attacks and a step back.
8. Fight normally for two minutes. Neither boss opens with his signature, and it comes at most every 45 s.
9. Beat the King and see that he never uses any of this.

**Stop for review.**

---

# Phase 5: Confirming fights

**Status:** DONE. The user fought the bosses, and finds them balanced and their animations polished (December 29, 2026). No fight reports were copied here, so there are no measured fight times

These replace the one confirming fight per boss that Phase 2 of `COMBAT_AND_ANIMATION_POLISH_PLAN.md` still has open.

- [x] **5.1 Fight.** `testLoadout("geron")` and `testLoadout("final")`, at least two fights each. Copy the reports.
- [x] **5.2 Compare** with that plan's targets: 2 to 3 minutes per boss.
- [x] **5.3 Tune in this order:** opener weights and pauses, then single damage numbers, then health. The totals in "The movesets" stay below 145 and 190.
- [x] **5.4 Handoff.** After the user confirms, update its boss section, and the numbers in the polish plan.

---

# Risks

| Risk | Look at first |
| :--- | :--- |
| The King changed by accident | `king.js` reads `FIRST_REMNANT_ATTACKS`; compare his attack list before and after Phase 1 |
| A fast pair can't be rolled, or needs no timing | The real time between hits in `fightReport()`, then `swing.speed` |
| A combo's later hits miss, because the player was pushed away | `severity` of the hit before, then `lungeHome` |
| A player behind him is hit by the whole signature | `turnLimit` |
| Feet slide where two clips meet | `fadeIn` and `clipStart`, then the clip's frame 0 |
| Signatures are too frequent, or never seen | `weight` and `cooldown`. He also needs enough stamina for the whole combo |
| Debris hides the next wind-up | Fewer and lower stones, and less dust |

# Assumptions

- The times and damage totals of Phase 4 weren't played yet. They come from the clips' measured frames and the current multipliers.
- "Gwyn's signature move" means his leap out of a low stance. The user sets the final stance in Blender.
- "The one sweeping from the left" in the user's review of Geron's combo A was read as his existing low sweep, not the new spinning one.

# Clarifications

- **December 25, 2026:** the user picked the combos, the butt-end warning, the forward debris wave and the First Remnant's signature.
- **December 25, 2026:** signatures may kill from full health. Three hits in a row may not.
- **December 25, 2026:** Geron's signature stays limited to below 50% health. The First Remnant's works at any health, because he already is the fight's second part.
- **December 25, 2026:** the King stays as he is. The First Remnant's burst keeps its smoke.

- **December 25, 2026, after the first review of Phase 1:** the First Remnant's overhead combo goes back to overhead, spin and leap slam. His normal left and right swing come back, alone, into a leap slam and into a slightly delayed chop. The fast pair is only one of these variants.
- **December 25, 2026, same review:** Geron's quick drill uses the sweep from his left. He stands still for his chop. The slow one is accurate, the quick one less so.
- **December 25, 2026, after the second review of Phase 1:** Geron's flurry comes back, and old and new combos stay side by side for more variance. So the spinning sweep and the ground breaker of Phase 4 are added too, and replace nothing.
- **December 25, 2026, same review:** every pair of hits that one roll avoids lands just under the roll's i-frames (0.433 s) apart. This was set to 0.38 s.
- **December 25, 2026, third review:** Phase 1 is approved. The First Remnant's double sweep feels too slow as it is now, and that is accepted only until its clip exists. The clip has to feel faster: the time between the hits stays, but each swing itself is quick, and 4.6 is reviewed for speed first.
- **December 25, 2026, second review:** the First Remnant's fast pair gets its own clip, with a charged wind-up, a normal swing to the left and a rising one to the right. Until then the two old sweeps play at those times.
- **December 25, 2026, review of Phase 2:** a slam that ends a combo sends its debris out in a circle. Only a slam on its own sends it straight ahead, and that one is fast. This was read as Geron's slams; the First Remnant's leap slams have no wave.
- **December 25, 2026, same review:** Geron also uses the slam on its own when the player is a little further away, and its wave is big enough to hit from the farthest point he uses it at.
- **December 25, 2026, same review:** the straight wave is a cone, so the player has to stay fairly close. At the farthest point he uses it from, no roll avoids it. He also aims where a moving player is going, so the cone doesn't start beside them. "Undodgeable" was read as "ignores i-frames"; a shield still works.

- **December 25, 2026, review of the first spinning sweep:** he has to land on his left foot. His idle's right arm looked twisted, so it takes the arm of the first sweep's frame 70.
- **December 25, 2026, review of Geron's five new clips:** in the warning he stands up straight and still reaches the floor with the butt. The same twisted right arm is fixed in the six older clips that had it, before the First Remnant's clips start.
- **December 25, 2026, review of the slam and both chops:** the halberd comes straight down. Its shaft must not roll in his hands between the top of the wind-up and the landing. Nor may it bob at the top.
- **December 25, 2026, review of the First Remnant's three clips:** the first turn of the double spin was too slow, and so is the single spin. The two hits of the double spin come 0.35 to 0.4 s apart, so one roll avoids both. The roll slash sweeps wider, because the signature uses it. In the leap slam he no longer rolls in the air: he slams straight out of the pose he hangs in. The spin on the ground before the jump stays.
- **December 25, 2026, second review of the leap slam:** the user set a new hanging pose by hand at frame 25. From there his body turns over around the X axis and brings the sword down with it. He doesn't turn back to the player: he ends facing X, leaning a little toward the sword. X was read as his left (+X), because that puts his sword arm toward the player.
- **December 25, 2026, third review of the leap slam:** he keeps the old stance (left leg in front, right leg behind), turned to face X, with his body partly leaning to -Y. Until he lands it is a flip while lying down: he turns around X only, not around Y.
- **December 25, 2026:** the user approved the leap slam, and asked for a copy of it that goes in at once, without the hold in the air.
- **December 25, 2026, review of that copy:** the hanging pose still looked forced at frame 23, so the whole copy must be one smooth flow of movement.
- **December 27, 2026:** the user renewed every boss clip and wants the movesets rewired and retimed. **Every move is timed from its animation alone, and the code never changes a clip's speed.** So no boss move uses `windupSpeed`, `swing` or `hold`. A move that is too fast or too slow gets a new clip, not a number.
- **December 29, 2026:** the clips are final. From now on boss moves are tuned in code only, with fades, `clipStart`, `windupSpeed` and `swing`. This replaces the rule above. Clips change only when the user asks.

# Deviations

**Phase 1 (December 25, 2026)**

- **Pushes (1.4):** Geron's hits pushed the player out of his own combos, so later hits missed or the combo ended early. Inside combos `severity` is now 0.35 to 0.6 (was 0.6 to 1.1). `combo3_seq2` keeps 1.1, because it ends its combo. `twin_thrust` has `lungeHome` { 2.8, 4 } for a player further away.
- **Homing chop, removed after the review:** it also ran while he held the axe up, and he slid up to 5.8 m.
- **Two more move fields:** `trackUntil` (clip time at which a move stops aiming) and `predict` (how much of the player's walking it leads, 0 to 1).
- **Stamina (1.2, 1.5):** a fast pair costs one swing, not two. The opener of a five-hit combo was too expensive for the First Remnant above 40% health.
- **`KEPT_CHANGES` (1.5):** his thrust and roll combos also pay up front, 50 and 34.
- **Old endings as fixed variants:** `flurry` is back below 50%. The old random links (two sweeps into the slow chop, and sweeps into the slam) are combos of their own now: C2, B2 and C3.
- **Check 4 corrected:** with 0.9 s or more between two hits, a roll pressed at the first chance ends before the next hit arrives.
- **`bossMove(id, times)`** takes a number of times, so a combo can be watched several times in a row.

**Measured in the game,** with a player who stands still at 1.2 to 4.1 m:

| Combo | Damage | Seconds between hits | Health left |
| :--- | :--- | :--- | :--- |
| Geron A | 20, 20, 42, 53 | 0.38, 0.92 to 0.95, 0.92 to 0.95 | 10 of 145 |
| Geron B | 37, 44, 53 | 1.05, 1.80 | 11 |
| Geron C | 42, 44 | 0.92 | 59 |
| Geron C2 | 42, 44, 53 | 0.92, 1.80 | 6 |
| Geron flurry | 26, 26, 34 | 0.38, 0.38 to 0.40 | 59 |
| Geron B2 | 37, 44, 57 | 1.03, 1.97 | 7 |
| Geron C3 | 42, 44, 57 | 0.92, 1.95 | 2 |
| First Remnant A | 42, 54, 78 | 0.82, 1.84 | 16 of 190 |
| First Remnant A, far | 42, 54, 66 | 0.82, 0.72 | 28 |
| First Remnant B | 27, 27, 57 | 0.38 to 0.40, 0.80 | 79 |
| First Remnant C | 54, 57 | 0.92 | 79 |
| First Remnant D | 48, 51, 78 | 0.92, 1.63 | 13 |
| First Remnant D, far | 48, 51, 66 | 0.92, 0.70 | 25 |
| First Remnant E | 48, 51, 72 | 0.92, 1.31 | 19 |

- **Geron's chops** against a moving player at 1.6, 2.4 and 3.2 m: the slow one hit all 18 times against jogging, sprinting and a late change of direction to the side. The quick one missed all 6 times against jogging sideways, and hit a walking player 10 of 12 times. Jogging straight away gets out of the slow one.
- **A timed roll** avoids every hit outside the fast pairs, both chops included, in all four directions.
- **Geron's fast thrusts:** rolling forward or back needs about 0.05 s of precision. Rolling sideways leaves the line of a thrust, so there the timing hardly matters.
- **The First Remnant's fast swings:** a roll up to 0.1 s before the first one avoids both. From 0.15 to 0.2 s before it, the second one usually hits. Rolling away from 2.5 m gets out of reach of both.
- **The flurry:** two timed rolls got through it in all four directions.
- **The King:** his move list came out identical with the old and the new First Remnant and Geron movesets, so this phase changed nothing for him.

**Phase 2 (December 25, 2026)**

- **Own slab shape (2.1):** `chippedRock()` looked like round potatoes when flattened, so `GroundDebris.js` builds a jagged piece of paving instead. `Rockfall.js` is unchanged.
- **Dust (2.1):** the existing `DustPuffs` makes it, thin and low.
- **Number of stones:** it follows the size of the wave: 336 for the slam's cone, 266 for a 7 m ring. Each has 24 triangles. Building a wave takes about 0.1 ms.
- **Prewarm (2.5)** only covers the looks an enemy uses.
- **Two slams, after the review:** the one on its own hits 1.0 s after it starts, about 0.7 s sooner than before. The one that ends a combo hits after 1.6 s.
- **`slam_far`:** a copy for a player further away. It faces the player squarely, because the wave runs along his facing, while the near one aims off to the side for the axe. Against a player who kept about 6 m away for 150 s, he used it 14 times and the lunging thrust 11 times.
- **The cone:** `Shockwave` has two new options. `endWidth` spreads the row of spheres as it travels. `rollableTo` is checked once, when the wave leaves: if the player is farther than that from its start, `Player.takeDamage()` gets `ignoreIFrames`, which only ignores the i-frames of a roll, backstep or swing. Critical hits, getting up and being held still protect.
- **Aiming the cone:** `leadWave` on `slam_far` adds the wave's travel time to the prediction in `EnemyAI`. `predictAngleMax` still limits it.
- **Measured for the cone:** jogging in any direction from 4.4, 6 and 8.5 m is hit, by the wave or the axe. Rolls 0.3, 0.2 and 0.1 s before it arrives avoid it from 5 to 8 m, except rolling away 0.3 s early from 7 m on. From 8.5 m all twelve rolls are hit. A raised kite shield took 6 damage and 21 stamina. The player is 0.1 to 1 m from the middle of the cone when it arrives.
- **The cone respects i-frames (December 29, 2026):** the user asked for a bigger hitbox far away instead of ignored i-frames. `rollableTo` and `ignoreIFrames` are gone. `growFrom` (5 m) and `endSphere` (2.2 m) make the spheres and the stones grow from 5 m on, from a radius of 0.75 m to 2.2 m at 16 m. A grown wave keeps checking while the player has i-frames, so a dodge has to last until it has passed. The ring of `combo_slam` and `sig_slam` had copied the old far rule; it now has neither.
- **The First Remnant has no far leap slam any more (December 29, 2026):** the user wanted it gone, so `combo1_seq3_far`, `a_far` and `d_far` are removed, also as an opener. The leap slam with the hang and its quick copy stay and now follow up to 9 m. It came back later that day as the single move `far_leap`.
- **He leaps on the spot first (December 29, 2026):** in both leap slams and the grab he rises and hangs where he took off, and only flies at the player as he comes down (`lungeStart` at the fall, 2.3 s for the grab, with a higher `lungeHome.max`). Measured: no drift before the dive, and he hits a player who stands or circles up to 8 m away (grab 6 m). A player who jogs straight away from the start escapes the slam from 8 m and the grab from 4.5 m. One roll avoids each, in any direction.
- **Faster spins, dives and grab (December 29, 2026):** at the user's request, with clips of their own (`...Fast`), not with speeds in code. The dive of the leap slams takes 8 frames instead of 12 or 13, and the grab's lean and thrust 9 instead of 16. The King keeps his slower turning sweep.
- **The charged pair (December 29, 2026):** `b_turn` was replaced by a clip with two steps and two spins (`FirstRemnantTurnPair`) for one round. The user wanted the combo back to normal, so it is the turning sweep again (its faster copy).
- **The signature (December 29, 2026):** at the user's request the right swing (`sig_return`) follows the rising slash. The double spin has a clip of its own (`FirstRemnantDoubleSpinLate`): 0.7 s of slow wind-up, then two turns 0.2 s apart, and he comes at the player while he spins. One roll avoids both. The first one hits 1.3 s after the right swing.
- **The grab (December 29, 2026):** from 2.0 s he creeps forward, faster and faster (`lungeCreep`, up to 5 m/s, about 0.75 m), then thrusts at full speed at 2.37 s.
- **The right swing turns the sword over first (December 29, 2026):** `FirstRemnantCombo3Seq2` cut with the palm up. It is reworked, palm down, with the same times, for the King too. Its new end pose pulled the sword through his body on the way into the leap slam, so `d_leap` and `d_leap_quick` play their own copies (`FirstRemnantCombo1Seq3Swing`, `...QuickSwing`), whose first 9 frames start on frame 27 of the swing.
- **New options on a hit window:** `severity` (this hit's own push), `whoosh: true` (its own swing sound) and `step.until` (the step ends before the hit).
- **The grab's throw** breaks no ground any more when Orin lands, and the dark blast has a sound (`darkBlast` in `SoundFX.js`).
- **The signature opens with a dash (December 29, 2026):** the user wanted a longer wind-up, the sword further back, an upright body and no leap. `FirstRemnantStanceLeap` is a new, longer clip (92 frames, hit 36 to 40, chain 48). `sig_leap` keeps its name. Measured: it hits at 1.32 s from 3 to 10 m (1.23 s at 1.5 m), a player who stands or circles, and the whole combo still lands. A player who jogs straight away from 8 m escapes. A heavy roll avoids it when started 0.9 to 1.15 s in.
- **The twin cleave is faster and punishes a bad roll (December 29, 2026):** the user wanted both hits in one roll only with almost perfect timing. `GeronTwinCleave` is a new, shorter clip (81 frames; hits 17–21 and 28–31; chain 45), with the cleaves 0.35 s apart instead of 0.49. Between them he turns to the player again and lunges (`reAim` and `step` on the second hit window, `EnemyAI._reAimWindow()`). That turn doesn't use the combo's shared turn budget: a player circling close by had used it up by then. The second cleave is low now, because the old one rose over a player who was still down from the roll.
- **Measured for it:** from 2, 2.8 and 3.6 m, the first version let 4 or 5 roll timings (one per 1/60 s) avoid both cleaves, which the user found a little too narrow. `dodgeGrace: 0.08` on the second hit window counts the 0.08 s after a roll's i-frames as dodged, for that hit only (`PlayerControls.dodgedWithin()`), so now 9 or 10 do (about 0.15 s). Earlier rolls are hit by the second cleave and later ones by the first. Rolling through him is a little easier. A heavy roll has 2 timings. In the whole signature the second cleave hits a player who stands still or circles him.
- **Measured with a normal roll, 6 to 13 m from the slam:** rolling toward him works 0.2 to 0.1 s before the wave arrives (at 10 and 13 m from 0.4 s on), sideways 0.15 to 0.1 s before, and rolling away nearly always gets hit. Up to 5 m nothing changed. The heavy roll only gets through toward him past 8 m, with tight timing.
- **Sliding (2.4):** in the slam his left foot takes the step and his right foot stays almost in place (0.2 to 0.3 m), so its `lungeHome` stays.

Measured: with the first size (9 by 2.4 m), the wave hit up to 1.2 m to the side of its middle and missed at 2 m. It hit at 9.3 m and missed at 10.8 m. A timed roll avoids it. A player who jogs straight back from 3 m is hit by it, now that the slam is fast. One roll avoids the axe and the wave, line or ring, in all four directions. Rolling toward him 0.35 s before the combo slam lands is too early: the ring still hits.

**Phase 3, Geron's clips (December 25, 2026)**

- **Idle:** the right wrist bends 45° instead of 75°, and the forearm hardly twists. Every old clip starts from or returns to the idle, so all 15 were baked again with new openings and endings. Their hits and timings didn't change.
- **The twin cleave ends on `GeronQuickChop`, frame 12, instead of `GeronSlam`, frame 6.** The slam held the right arm so twisted that no path led into it without a snap. (The slam is fixed now, but this link stays.) So the signature's last hit plays the quick chop with the slam's damage and debris ring.
- **The quick chop has its own arms.** The plan wanted to copy the slow chop's, but those were twisted and ran through his chest.
- **Longer and later:** the twin cleave is 79 frames, not 74, and chains at 43, not 36. The signature gets 0.23 s longer there, which its last slam's hold can give back.
- **Checked in Blender, not in the game yet:** all 10 links and all 19 endings match to 0.001 BU and 0.1°. No sole goes below the floor. In the eleven clips made or fixed in this phase, the halberd never passes through his body. In the new clips no upper arm does more than graze the chest, except his left one in `GeronTearThrust` at 15 and 16 (0.4 BU at most).
- **The halberd in Blender was too small.** Measured in the game, it is 10.67 BU long and his palm is 2.88 BU from the butt. In Blender it was 8.1 and 1.2. The `Halberd` in `Geron.blend` now has the game's size and grip. The halberd in the game didn't change.
- **Six older clips have a new right arm:** `GeronCombo1Seq3`, `GeronSlam`, `GeronSpin`, `GeronGrab`, `GeronGrabHit` and `GeronIntro`. The wrist was bent up to 137° and the forearm twisted up to 240°; now both stay below 75° and 100°. Hits, steps and timings are the same. In the slam's wind-up his chest now turns with the halberd. The left hand that holds the player in the grab didn't move, so `GeronGrabVictim` still fits.
- **The edge stays in line with the swing** in `GeronSlam`, `GeronQuickChop` and `GeronCombo1Seq3`. The first untwisted arms let the shaft roll about 40° on the way down, and the slam landed on the flat of the axe. Now the edge is at most 15° off while the axe falls and points down until he pulls it free. `GeronTearThrust` starts from the slam's new pose.
- **No bob at the top** of the same three clips: his hands used to rise, dip and rise again. Now they rise once and stay level, from 18 to 20 in the chops and from 21 to 26 in the slam, and then come down. The strikes didn't change.
- **Left as they are:** with the halberd at its real size, five clips that weren't changed graze his body with the shaft: `GeronCombo2Seq1` (right thigh, 7 to 25), `GeronCombo1Seq2` (torso, 3 to 18), `GeronPhase` (right foot, 23 to 38), `GeronFlurry` (right thigh, 53 to 56) and `GeronCombo1Seq1` (hips, 8 and 9). The game has always shown them like this. The right wrist also bends 89° at the end of `GeronCombo1Seq1`'s thrust, which `GeronTearThrust` and `GeronSpinSweep` share.

**Phase 3, the First Remnant's clips (December 25, 2026)**

- **Same timings as the sheets** for `FirstRemnantStanceLeap` and `FirstRemnantChargedPair`. The double spin changed after the review, see below.
- **The charged pair never turns the sword over.** The sheet wanted the wrists to roll half a turn between the swings and back again before the turning sweep. The sword has two edges, so the second swing leads with the other one instead.
- **The leap's sweep** holds the blade about 15 to 20 degrees off flat. With the palms exactly down, the right wrist bent further than in the rest of the clip.
- **Checked in Blender, not in the game yet:** the starts, the chain frames and the endings match the clips they join to 0.001 BU and 0.1°. The blade never touches the body or the floor, no sole goes below the floor, and no planted foot slides before the recovery. The sword in Blender already has the game's size and grip.
- **Known limits:** at the end of the leap's sweep (32 to 35) the right wrist bends up to 112°, much like `FirstRemnantCombo3Seq2` with 118°. While he reaches across for the charged swing, a dark gap shows under his left shoulder, as in `FirstRemnantCombo3Seq1`. In the air (21 to 25) the hands sit up to 0.14 BU off the grip.

**Phase 3, the First Remnant after the review (December 25, 2026)**

- **Three older clips changed too:** `FirstRemnantCombo1Seq2`, `FirstRemnantRollSlash` and `FirstRemnantCombo1Seq3`. The game keeps the old ones until the build in 4.1, and 4.5b has their new numbers.
- **Single spin:** its turn takes 12 frames instead of 20, and the blade passes the front at 15 instead of 24. Its chain pose didn't change, but it is frame 22 now, not 32. It is 60 frames long, not 70.
- **Double spin:** the first turn is the same quick one. The hits are 11 frames apart, so it needs no extra speed in the code. It is 74 frames long, not 84.
- **Roll slash:** the blade sweeps from 109° right to 98° left between frames 20 and 28 (before, it was already climbing steeply at 11° left). It climbs only after the front. Its wind-up, length and frame 8 didn't change. Frame 30, where the double spin starts, now has the sword out to his left instead of over his head.
- **Leap slam, third version:** he hangs in the user's own pose from 25 to 30, on his back with the sword behind him. From 30 to 41 he flips over around X while he stays lying flat, his spine within 9° of level until 39, so the sword comes over the top and down in one line. He lands at 41 and drops into the old kneel by 44: left foot in front, right knee behind. The kneel now faces X and leans 20° toward the sword. His eyes stay on the player the whole way. He gets up and turns back to the front between 63 and 80.
- **One clip more than planned:** `FirstRemnantCombo1Seq3Quick`, the leap slam without the hold. It is made from the original's poses, but the jump runs into the flip as one movement: the user's hanging pose is only passed by at about 21, not reached exactly. The left hand also lets go of the grip more softly near the start. From 31 on the body is identical, 9 frames sooner (the head from 34): it lands at 32 and slams at 35. The original didn't change.
- **Checked in Blender, not in the game yet:** every start, chain frame and ending still matches to 0.001 BU and 0.1°. In these clips and the re-baked `FirstRemnantStanceLeap`, the blade never touches the body or goes below the floor.
- **Known limits:** the right wrist bends up to 97° in the leap slam and 88° at the end of the spins. The right forearm is twisted up to 119° as the leap slam lands.

**Phase 4 (December 27, 2026)**

- **Times are written as frames:** `at(frame)` in `movesets/geron.js` gives the second at which a frame of the sheet plays, (frame + 1) / 30. The hitbox opens where the weapon was measured to reach a standing player (`hitboxDelay` 0).
- **Every follow-up starts on the frame its clip was made from.** Six joins have no shared pose and blend over 0.16 to 0.25 s: low sweep into sweep, sweep into slam, sweep into low sweep, thrust into low sweep, low sweep into twin cleave, and the First Remnant's right swing into his chop. His `d_leap` skips the dragging spin and has had its own start since December 29, 2026.
- **The King** lost his slower speeds (0.85 and 0.7), so he swings as fast as the First Remnant. His longer recoveries, pauses and damage stay. His grab holds the player at 1.5 m, because his arm is longer. **This ends "the King stays as he is".**
- **Lighter pushes:** `severity` 0.15 to 0.2 in the twin thrust, both cleaves, the charged pair and `sig_low`. With more, the later hits missed a player who stood still.
- **Steps:** the twin cleave closes in while his feet shuffle (frames 2 to 12). The grab closes its whole gap in 0.2 s, because the clip only steps from 23 to 29.
- **`combo2_seq2`** aims 0.5 m to the side: the rising blade passes to his right, and it missed everyone beyond 1.5 m.
- **The warning's ring** starts 0.65 m in front of him, where the butt lands.

**Measured in the game** with trial builds, and the same with the real models, against a player who stands still, from the closest to the farthest distance of each opener:

| Combo | Damage | Seconds between hits |
| :--- | :--- | :--- |
| Geron A: twin thrust, low sweep, quick chop | 20, 20, 42, 53 | 0.35, 0.90, 1.18 |
| Geron B: drill, sweep, chop | 37, 44, 53 | 1.06 to 1.11, 1.22 to 1.25 |
| Geron C: two sweeps | 42, 44 | 0.77 |
| Geron C2: two sweeps, chop | 42, 44, 53 | 0.77, 1.21 |
| Geron D: slam, thrust, spinning sweep, chop | 42, 29, 29, 42 | 1.15, 1.15, 1.18 |
| Geron E: drill, spinning sweep, chop | 37, 44, 53 | 1.11 to 1.15, 1.17 to 1.20 |
| Geron B2 and C3, ending in the slam | 37 or 42, 44, 57 | 1.06 to 1.11 or 0.77, then 2.38 to 2.42 |
| Geron flurry | 26, 26, 34 | 0.35, 0.78 |
| Geron signature (kills) | 48, 44, 42, 25, 25, 50 | 1.13, 0.98, 1.07, 0.48, 0.97 |
| First Remnant A: two swings, three-quarter spin, creep, leap slam | 36, 39, 42, 66 | 0.85, 0.9, 1.7 |
| First Remnant B: stepping thrust, leap slam, delay, leap slam | 39, 57, 78 | 1.0, 1.42 |
| First Remnant C: two swings | 54, 57 | 0.85 |
| First Remnant D: overhead chop, double spin | 54, 36, 36 | 0.85, 0.20 |
| First Remnant E: two swings, chop | 48, 51, 72 | 0.85, 1.00 |
| First Remnant signature (kills) | 54, 51, 42, 27, 27, 78 | 0.45, 0.87, 1.15, 0.20, 1.07 |

- **Single moves, from the start to the hit:** Geron's slam 2.05 s, his grab about 1.0 s, his spin 0.8 to 1.05 s. The First Remnant's overhead 0.38 s and his punch 0.10 s. Those two are the player's own clips at full speed, so the punch can't be reacted to.
- **One roll** to the side or back avoids both hits of the twin thrust (pressed 0.02 to 0.2 s before the first), the double spin and the charged pair. (The twin cleave too, until December 29, 2026; see above.)
- **Free fights** of 5 minutes with Geron and 6 with the King and the First Remnant, without errors. Each signature came 2 or 3 times.
- **Not tested:** a person playing, and the sounds.

**First Remnant, code only (December 29, 2026)**

- **Signature, first into second hit:** `sig_leap` hands over at frame 41, right after its cut, and `sig_rise` starts at frame 16 with a 0.5 s fade at 0.35 speed until frame 18. The sword no longer stops between the cuts, and the hits are 0.45 s apart (first try 0.68 s). While the sword turns over in the fade, its tip dips up to 0.4 m into the ground.
- **All other combos blend the same way** (`FLOW_RETURN`, `FLOW_CHOP`, `KEPT_CHANGES` and the copies in `first_remnant.js`): the move before hands over right after its hit, the next skips the start of its wind-up and fades in slowly. The freezes are gone: 0.3 s between overhead and spin and between thrust and rising slash, 0.18 s before the chop. **The leaps only take a short fade (0.15 s):** a longer one drives the sword into the ground or snaps it around. The King keeps the old numbers.
- **Checked in the game:** all hits land on a player who stands still at every distance, and each combo can be dodged completely, the signature with four rolls. The gaps in the table above are the new ones.
- **No landing sound while a move blends in:** `_updateAttack` watches the blade only from `swing.at` on in a follow-up with `clipStart` and `swing`.
- **Grab:** `bladeDown { from, until, force }` in the grab data makes the sword's landing at 3.5 s audible. `force` 4 lifts it over the player's hurt and throw sounds. No debris.
- **Combo B is new:** the user removed the charged pair and its turning sweep. `b_thrust`, `b_slam` and `b_slam_late` play a stepping thrust, a leap slam, a delay of about 0.5 s with the sword in the ground, and a second leap slam. **The two slams use different clips on purpose:** a clip can't fade into itself, so he would snap. `FirstRemnantChargedPair` is still in the model, but unused.
- **Signature, third hit:** `sig_return` plays its wind-up at half speed until frame 16, with a 0.5 s fade. It comes about 0.2 s later and the sword never stops.
- **All movesets** are listed for reading in `.agents/docs/boss_movesets.md`. Update it when a boss move changes.
- **One leap slam, never random (user, December 29, 2026):** `combo1_seq3` now plays `FirstRemnantCombo1Seq3QuickFast`. After the right swing, the spin and the thrust it plays `FirstRemnantCombo1Seq3QuickSwing` (`FROM_RIGHT`), because the sword is on his right. The versions with the hang are no longer used, but stay in the model.
- **Combo A is new:** left swing, right swing, then the spin and the leap slam in one flow (`a_sweep` to `a_leap`). It replaces the overhead combo, and `combo1_seq1` is removed. Four hits, 183 damage in total, so it doesn't kill from full health.
- **Thrust into rising slash** is one flow: the hits are 0.37 s apart (was 0.50). A player who circles him is hit by only one of the two.
- **Delays:** the slash after the roll hits 0.87 s after it takes over (`roll_slash`), and the signature's third hit comes 0.87 s after the second (was 0.75). Both slow the wind-up inside the blend.
- **Later the same day the user changed these again:**
  - **Combo A** spins three quarters of a turn (`a_spin`, the first turn of `FirstRemnantTurnSweepFast`, left at frame 17.5, see below). The single spin `Combo1Seq2Fast` brakes after half a turn, which looked like a stop. It hands over to the normal quick leap, because the sword is on his left there. The leap creeps for 1.2 s in the air: he shoots up, drifts higher while the clip crawls (frames 14 to 24), then dives. (First it was before the jump.)
  - **Combo A, spin into leap:** the leap starts at frame 7 with a 0.25 s fade, so his body keeps turning from the cut into the jump. The fade starts at half the spin (frame 17.5), and the spin's next quarter plays inside it.
  - **Combo B, between the slams:** `b_turn` joins them: frames 15.5 to 19 of combo A's turn, at 0.25 to 0.4 speed. It never hits (its active window starts at the end of the clip). The second slam starts out of it at frame 7, like in A.
  - **Every leap slam is 10% slower** (`LEAP_SPEED`, `slowLeap()`). The creep keeps its 1.2 s.
  - **Combo D** is the one-handed overhead chop, a small delay, then the signature's double spin (`d_chop`, `d_spin`; it shares `DOUBLE_SPIN` with `sig_spin`). The chop plays its wind-up at 0.75 speed and lands 0.52 s after he starts (was 0.42). The delay is the spin's slowed wind-up inside a 0.5 s fade.
  - **A slowed clip keeps its speed while it fades out** into a follow-up (`EnemyAI._startAttackMove()`). It used to jump back to full speed, which showed as a jerk between A's slow turn and the leap.
  - **A, C and E** have a delay between the left and the right swing (`SLOW_RETURN`, 0.85 s apart, was 0.55).
  - **The grab's strike shakes the camera** (`strikeShake`, read by `EnemyAI`), hit or miss, as he shoots in at 2.4 s.
  - **The signature** opens from 0 to 10 m and in any direction (`anyDirection` skips the check that the player is in front).
  - **Punishing a drink:** a move with `healChance` can start as the player begins to heal within its `healRange` (`EnemyAI._tryHealPunish()`). The far leap slam uses it.
  - **The far leap slam is back** as a single move, `far_leap` (`FirstRemnantCombo1Seq3Far`): `farChance` 0.35, `healChance` 0.8, not part of any combo. Its clip starts far from his idle, so it gets a 0.4 s fade and a 0.85 wind-up; the first-frame jump of the hand went from 26 cm to 10 cm. Orin was built again for its clip; the other 76 clips are identical to before. The model from before is in `soulslike assets/Rigs & Animations/Enemies/King/Backups/Orin_model_before_far_leap_2026-12-29`.
  - **The grab's hold** aims up and down too: `leap.aimUntil` 0.9 is when the tilt is complete, then it follows the player.
  - **No blend into the idle (all enemies):** after an attack the clip plays to its real end and the idle takes over at once (`EnemyAI._settleIdle()`, `Game/entities/clipEnds.js`). The old 0.2 s blend over the last recovery steps made hands jerk, up to 25 cm in one frame after the right swing. He also finishes those steps before he walks, so the pause after a move can last up to 0.8 s longer. The time to his next attack hardly changes, because `attackCooldown` runs meanwhile.
  - **The roll's rising slash** has no delay any more (0.57 s).
  - **The thrust** (`combo2_seq1`) stands alone and knocks the player down backwards (`knockdown: "thrust"`). The First Remnant no longer has `combo2_seq2`; the King still does.
  - **The far leap slam flies in from takeoff** (`lungeStart` at frame 8 instead of 13): the user doesn't want the "rise on the spot first" rule for this one move. It still hits at 0.78 s, from 4 to 9 m, for a player who stands, circles or walks away.
  - **Geron and the King blend their combos too,** but keep the time between hits (`FLOW` in `geron.js`, changes in `king.js`). Each move hands over right after its hit, the follow-up fades in over 0.25 to 0.8 s, and its wind-up runs at 0.4 to 0.77 speed. This replaces "no speeds in code" for their follow-ups; openers, single moves, swings, damage and waves are the same.
  - **Measured in the game** at two distances per combo, standing and circling both ways: every hit is within 0.04 s of its old time, nothing that hit before misses now except the first cleave of the signature for a player who circles at 4 m (the second still hits), and all combos can be dodged completely. The twin thrust hands over 3 frames later than the others, because his hand jumped 30 cm there otherwise (now 9 cm).
  - **No blend from thrust to sweep or from sweep to chop (Geron):** the user found those odd, so they have their old hand-over frames and short fades back. That covers the drill, tearing thrust, twin thrust and charge into any sweep, and every sweep into a chop. The note about the twin thrust above no longer applies.
  - **The King also uses the First Remnant's combo E** (`e_sweep`), because the user found him too simple. He copies it from `FIGHT_ATTACKS` with his own damage factor and longer recovery. The hits come 0.85 and 0.95 s apart, and it can be dodged completely. He also has `far_leap` and `d_chop`. His model was built again for `FirstRemnantCombo1Seq3Far`, `GreatswordSeq1` and `FirstRemnantDoubleSpinLate`; his other clips are identical, except `GetUp_Back`, which was outdated and now matches Orin's. The model from before is in `soulslike assets/Rigs & Animations/Enemies/King/Backups/King_model_before_far_leap_and_d_2026-12-29`.
