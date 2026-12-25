# Boss Combos Plan

**Status:** IN PROGRESS (approved December 25, 2026)
**Branch:** `feat/combat-and-animation-polish`
**Written:** December 25, 2026. Feature freeze is Saturday, January 9, 2027.

| Phase | Content | Who | New clips needed? | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Fixed combos made from the clips we have | Coder | No | DONE |
| 2 | Ground debris, and Geron's forward shockwave | Coder | No | DONE |
| 3 | Eight new clips | User in Blender | They are the work | TODO |
| 4 | Wire the clips: spinning sweep, slam combo, both signatures | Coder | Yes | TODO |
| 5 | Confirming fights and tuning | User plays, coder tunes | No | TODO |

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
5. **A fast pair is 0.38 s apart, only just inside one roll.** The roll's i-frames last 0.433 s, which leaves about 0.05 s to time it. This holds for every fast pair, new clips included.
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
| **A. Overhead** | overhead → spin → rolling leap slam | 42 + 54 + 78 = **174** |
| **B. Charged swings** | longer wind-up, ⚡left swing, right swing → turning sweep. **NEW** clip in Phase 4: the right swing goes upward | 27 + 27 + 57 = **111** |
| **C. Swings** | left swing → right swing | 54 + 57 = **111** |
| **D. Swings and leap** | left swing → right swing → rolling leap slam | 48 + 51 + 78 = **177** |
| **E. Swings and chop** | left swing → right swing → slightly delayed chop | 48 + 51 + 72 = **171** |

- **C, D and E start with the same swing** and come up equally often. The right swing follows after 0.92 s. After it comes nothing, the leap (1.6 s) or the chop (1.3 s).
- **B has the same chance,** but he winds up longer, as if he charges it: the first swing lands after 1.0 s instead of 0.62 s, and the second 0.38 s later.
- **The one mix by distance:** a player who is further than 5.5 m away gets the far slam (66) instead of the rolling leap, in A and D.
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
| 5 | Slam with a debris ring, then open for 2.5 s | 50 | existing |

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
6. `bossMove("a_overhead")` and `bossMove("d_sweep")`: stay close for the rolling leap, then run away after the second hit for the far slam.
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
- [x] **2.4 Geron's slam on its own** loses its 0.7 s hold and gets the line. `combo_slam` keeps the hold and gets a ring of 7 m. The line: `shape: "line"`, `width` 1.6 m at the axe, `endWidth` 16 m, 16 m long, 12 m/s, `rollableTo` 5 m, starting where the axe lands. **Why now:** the wave can be judged before its combo exists. **Also check** that he doesn't slide: the slam still has `lungeHome` with up to 10 m/s, and his clip only steps in frames 27 to 29.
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

**Status:** TODO
**Also read:** "Making a clip" in `animation_timing_sheet.md`: the rules, the axes, the body language of both bosses, and how to export.

| Order | Clip | Rig, file | Used in | Without this clip |
| ---: | :--- | :--- | :--- | :--- |
| 1 | `GeronSpinSweep` | Geron, `Geron.blend` | Combos D and E | Both combos are missing |
| 2 | `GeronTearThrust` | Geron | Combo D | The slam stays a single attack |
| 3 | `FirstRemnantStanceLeap` | Orin, `FirstRemnant.blend` | His signature | No signature for the First Remnant |
| 4 | `FirstRemnantDoubleSpin` | Orin | His signature | The single spin takes its place |
| 5 | `GeronWarning` | Geron | His signature | No signature for Geron |
| 6 | `GeronTwinCleave` | Geron | His signature | The low sweep goes straight into the slam, whose poses fit |
| 7 | `GeronQuickChop` | Geron | Combo A | The chop works, but his feet swap places on the floor as the axe rises |
| 8 | `FirstRemnantChargedPair` | Orin | Combo B | The two old sweeps at the right times, but both level, and the wind-up is only slowed down |

**All start and end poses below are read from the finished clips**, in the `.blend` files on December 25, 2026. The poses in between are designed, so change them if the rig disagrees. The easiest start is to copy the pose of the named frame.

In every clip, the frames after the chain frame return to the idle pose. They are only seen when the player got away.

## 1. GeronSpinSweep: spinning sweep, his left to right

**Reads as:** the drill thrust didn't end him, so he turns his back on the player and lets the halberd come round. **Length:** 78. **Hits:** 22 to 28. **Chain:** 42. **Step:** 9 to 20.

`GeronSpin` already turns this way. Its frames 14 to 42 are a good source for the arms.

| Frame | Pose | Feet and hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`GeronCombo1Seq1`, frame 29** | Left foot (0.3, -1.2), right foot (-0.5, +0.5). Hips (-0.1, -0.4, 1.66) | Chest 18° right, lean 12° | Straight ahead, level: tip (0.7, -7.2, 2.1) |
| 5 | Pulls round (the tell) | Weight onto the left foot, right heel up | Chest 60° right, **eyes still on the player** | Shaft rolls so the axe edge faces his right. Tip (-4.0, -6.2, 2.1) |
| 9 | Turns away | **Right foot leaves the floor**, ankle at least 0.85. Hips z 1.58 | Chest 116° right, head goes with it | Out to his right: tip (-7.3, 0.0, 2.1) |
| 13 | Back turned | Left foot pivots flat. Right foot swings round past his left side | **Back to the player** | Behind him: tip (-1.9, +7.0, 2.1) |
| 17 | Coming round | Right foot passes in front of his hips | Chest 100° left. **Head finds the player first** | Behind his left: tip (5.9, +4.2, 2.1) |
| 20 | Plants | **Right foot lands at (-0.5, -0.9)**, left foot now at (0.3, 0.1) | Chest 60° left | Out to his left: tip (7.3, -0.6, 2.1) |
| **22** | Contact | Planted, left heel up. Hips z 1.55 | Chest 24° left, lean 14° | Tip (5.6, -4.7, 2.1) |
| 25 | Across | Planted | Chest 26° right | Straight ahead: tip (0.0, -7.3, 2.1) |
| 28 | End | Planted | Chest 76° right | Tip (-5.6, -4.7, 2.1) |
| 33 | Follow-through | Hips rise to z 1.7 | Chest 100° right, slowing down | Head starts to climb: tip (-7.1, +0.8, 3.0) |
| 38 | Raises | Planted | Chest 60° right, upright | Rising on his right side: tip (-4.5, -0.5, 8.2) |
| 42 | **`GeronCombo1Seq3`, frame 12** | Left foot (0.3, 0.1), right foot (-0.5, -0.9). Hips (-0.1, -0.35, 1.83) | Chest 24° right, leaning back 7° | Upright: right hand (-0.8, -0.7, 3.35), left hand (-0.2, -1.0, 4.35), tip (0.5, -0.4, 10.1) |

**Must pass:** the halberd stays level from 5 to 28 and never stops turning. The right foot takes one long step around the left. From 33 on it looks like the start of the chop.
**Wrong if:** the axe slows down before frame 28, or he hops.

## 2. GeronTearThrust: rips the axe free into a thrust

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

## 4. FirstRemnantDoubleSpin: two turns, two sweeps

**Reads as:** one spin you know, and then it simply doesn't stop. **Length:** 84. **Hits:** 22 to 26 and 34 to 38. **Chain:** 44. **Step:** 8 to 21.

The code plays frames 21 to 44 at 1.05x, so the two hits come 0.38 s apart, only just inside one roll. Frames 6 to 24 can be copied from `FirstRemnantCombo1Seq2`.

| Frame | Pose | Feet and hips | Chest and head | Sword and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`FirstRemnantRollSlash`, frame 30** | Right foot in front (-0.5, -0.8), left foot behind (0.5, +0.5). Hips (0, -0.25, 1.84) | Chest 44° left, upright | High at its left: right hand (0.7, -1.3, 3.7), left hand (0.5, -0.45, 3.55), tip (3.5, -2.2, 9.5) |
| 6 | Falls level | Weight on the right foot, **left foot lifts**. Hips z 1.6 | Chest 110° left | The blade drops to its left, palm up: tip (7.0, +1.5, 2.3) |
| 10 | Back turned (the tell) | Spins over the right foot | **Back to the player** | Lags behind the body: tip (4.4, +4.7, 2.1) |
| 14 | Coming round | Left foot swings past | Chest 128° right | Tip (1.3, +5.8, 2.1) |
| 18 | Nearly round | Left foot still in the air | Chest 64° right, **head finds the player** | Tip (-3.6, +5.0, 2.1) |
| 21 | Facing front | Left foot touches the floor on its toes only | Chest 35° right | Tip (-7.3, +0.4, 2.1) |
| **22** to 26 | **First sweep** | Pushes straight off again | Chest 10° left at 24 | Straight ahead at 24: tip (-1.4, -8.1, 2.1) |
| 27 | Doesn't stop | **Left foot lifts again** | Chest 100° left | Out to its left: tip (7.7, 0.0, 2.1) |
| 30 | Second turn | Over the right foot | **Back to the player** | Behind it: tip (0.0, +7.8, 2.1) |
| 33 | Round again | Left foot swings past | Chest 80° right | Out to its right: tip (-7.7, 0.0, 2.1) |
| **34** to 38 | **Second sweep** | **Left foot lands behind at (0.5, +0.7) at 37** | Chest 10° left at 36 | Straight ahead at 36 |
| 44 | **`FirstRemnantCombo1Seq2`, frame 32** | Right foot in front (-0.5, -0.9), left foot behind (0.5, +0.7). Hips (0, -0.35, 1.56) | Chest 68° left, lean 15° | Right hand (1.1, -1.35, 2.0), left hand (0.65, -0.6, 2.4), tip (7.5, -0.2, 2.1) |

**Must pass:** until frame 24 it looks exactly like the single spin of combo A. The blade is level from 6 to 44. The two turns have the same speed, 30° per frame from 24 to 36.
**Wrong if:** it pauses between the two sweeps, or the right foot slides around.

## 5. GeronWarning: butt end on the ground

**Reads as:** a gatekeeper announcing a sentence. **Length:** 64. **Hits:** none. **Chain:** 38. **The butt lands at 18**, where the code adds debris.

Frames 0 to 18 can be copied from `GeronPhase`. Only the left hand is different: it stays on the shaft.

| Frame | Pose | Feet and hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | `GeronIdle`, frame 0 | Left foot (0.3, -0.6), right foot (-0.5, +0.5). Hips z 1.8 | Chest 10° right | Diagonal: tip (4.0, -2.45, 7.1) |
| 6 | Draws up | Feet come together. Hips z 1.87 | Upright | Tip (2.3, -2.2, 8.4) |
| 14 | Tallest | Left foot (0.45, -0.2), right foot (-0.45, +0.2). Hips z 1.94 | Chest 6° right, leaning back 4°, chin up | Upright, lifted: right hand (-0.85, -0.25, 2.65), left hand (-0.3, -0.75, 3.7), tip (0.3, -1.8, 9.3) |
| **18** | **Butt slams down** | Knees bend hard, feet wide: x 0.75 and -0.75. Hips z 1.36 | Lean 22°, **head stays up, eyes on the player** | Right hand (-1.0, -0.35, 1.6), left hand about (-0.6, -0.7, 2.7). Shaft upright, butt on the floor |
| 18 to 28 | **The warning** | Doesn't move | Doesn't move | Doesn't move |
| 33 | Rises | Left foot steps to (0.3, -0.6). Hips z 1.65 | Chest 25° right | The head tips forward: tip (0.5, -5.2, 5.5) |
| 38 | **`GeronCombo2Seq1`, frame 4** | Left foot (0.3, -0.6), right foot (-0.5, +0.5) with the heel up. Hips (-0.1, 0, 1.6) | Chest 40° right, lean 15° | Level at the player: right hand (-0.9, +0.3, 2.45), left hand (-0.4, -0.95, 2.35), tip (0.1, -6.5, 2.1) |

**Must pass:** complete stillness from 18 to 28. That is the moment the player understands what is coming.
**Wrong if:** it looks like `GeronPhase`. No roar, and no arm swinging out.

## 6. GeronTwinCleave: there and back

**Reads as:** the low sweep turns round, comes up through the player and falls back through them. **Length:** 74. **Hits:** 13 to 17 and 25 to 29. **Chain:** 36. Both feet stay close to where they are.

The code plays frames 11 to 36 at 1.05x, so the two hits come 0.38 s apart, only just inside one roll.

| Frame | Pose | Feet and hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`GeronCombo3Seq1`, frame 31** | Left foot (0.75, -0.6) with the heel up, right foot (-0.75, +0.45). Hips (-0.15, -0.1, 1.33) | Chest 148° right, lean 10° | Low behind his right: tip (-6.5, +0.2, 1.05) |
| 5 | Loads (the tell) | Left foot flat, weight sinks onto the right leg. Hips z 1.25 | Still wound up. **Head turns to the player** | Shaft rolls so the axe edge faces his left. Tip (-6.0, +3.0, 0.9) |
| 10 | Hips lead | Hips turn square, right heel lifts | Chest 110° right | Tip (-7.2, -0.5, 1.3) |
| **13** | First cleave, rising | Weight onto the left foot | Chest 76° right, lean 15° | Tip (-5.5, -4.6, 1.7) |
| 15 | Across | Planted | Chest 26° right | Straight ahead: tip (0.0, -7.4, 2.1) |
| 17 | End of the first | Planted | Chest 24° left | Tip (5.5, -4.6, 3.0) |
| 21 | Turns over | Hips rise to z 1.55. Right foot slides up to y 0.0 | Chest 45° left, lean 5° | **The head loops over the top without stopping**, and the shaft rolls so the edge faces his right. Tip (6.6, -1.5, 4.8) |
| **25** | Second cleave, falling | Weight drops onto the right foot | Chest 24° left, lean 15° | Tip (5.5, -4.6, 3.0) |
| 27 | Across | Planted | Chest 26° right | Straight ahead: tip (0.0, -7.4, 2.1) |
| 29 | End of the second | Planted | Chest 76° right | Tip (-5.5, -4.6, 1.6) |
| 36 | **`GeronSlam`, frame 6** | Left foot (0.35, 0.05) with the heel up, right foot (-0.5, -0.1). Hips (-0.1, 0, 1.7) | Chest 12° right, lean 8° | Low behind his right again: right hand (-0.6, -1.15, 2.8), left hand (-0.85, -1.0, 2.8), tip (-7.0, +1.0, 1.4) |

**Must pass:** both cleaves cross the player's chest at z 2.1. The halberd draws one flat figure of eight and never stands still.
**Wrong if:** the turn at 21 has a pause. Then it reads as two separate sweeps, and the pair can be rolled twice.

## 7. GeronQuickChop: the chop out of the low sweep

**Reads as:** the same chop as in the slow drill, but his feet never leave the low sweep's stance. **Length:** 80. **Hits:** 25 to 27. **Chain:** none. **Step:** none.

The timing is the same as in `GeronCombo1Seq3`, so its upper body can be copied from frame 12 on. Only the legs and the way up are new.

| Frame | Pose | Feet and hips | Chest and head | Halberd |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **`GeronCombo3Seq1`, frame 31** | Left foot (0.75, -0.6), right foot (-0.75, +0.45). Hips (-0.15, -0.1, 1.33) | Chest 148° right, lean 10° | Low behind his right: tip (-6.5, +0.2, 1.05) |
| 6 | Lifts it (the tell) | **Both feet stay where they are, to the end.** Hips z 1.5 | Chest 90° right, **eyes on the player** | Swings up behind him: tip (-4.0, +2.5, 7.5) |
| 12 | Upright, as in `GeronCombo1Seq3` frame 12 | Hips z 1.65 | Chest 24° right, leaning back 7° | Right hand (-0.8, -0.7, 3.2), left hand (-0.2, -1.0, 4.2), tip (0.5, -0.4, 10.0) |
| 20 | Top | The same | The same | As in `GeronCombo1Seq3` frame 20 |
| **25** to 27 | Chop | Hips drop to z 1.4 | Lean forward as in the original | As in the original: the axe ends in the floor in front of him |
| 27 to 80 | Pulls it free | Feet together again only after frame 50 | Back to `GeronIdle` | As in the original |

**Must pass:** from 12 on, a player can't tell it from the slow chop.
**Wrong if:** a foot slides.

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

### Checks for every clip

The list "Before handing a clip over" in `animation_timing_sheet.md`. Add each finished clip's row there, with its real frames. If they differ from the sheet above, Phase 4 uses the real ones.

---

# Phase 4: Wire the clips

**Status:** TODO
**Also read:** the finished rows in `animation_timing_sheet.md`.

- [ ] **4.1 Build.** Add the five Geron clips to `public/models/Geron/character.json` and the three others to `public/models/Orin/character.json`. The King's model needs none of them. **Ask the user before `npm run build:character -- Geron` and `-- Orin`**, because each overwrites that model's `.glb` and `.blend` in `public/models/`.
- [ ] **4.2 Combo E, and combo A's new chop.** The slow drill (combo B) stays as it is. Combo E is a new variant with its own ids: `spin_thrust`, a copy of `combo1_seq1` with `weight` 0.8. Then `spin_sweep`, a copy of `combo1_seq2` that plays `GeronSpinSweep`: hits 0.733 to 0.933, `comboWindowStart` 1.4, a step from 0.3 to 0.667, and `aimOffset` -0.25 because it lands on his other side. Then `spin_chop`, a copy of `combo1_seq3` with `clipStart` 0.4 and a 0.85 s hold. Its aim and its stillness stay as they are. With `GeronQuickChop`, `twin_chop` plays that clip from the start.
- [ ] **4.3 Combo D.** The single slam and the combos that end in it stay. `breaker_slam`, a copy of `slam`, fast and with the straight wave because it starts the combo: raw damage 38, `comboWindowStart` 1.5, `severity` 0.6, next `tear_thrust`. `tear_thrust` (`GeronTearThrust`): raw 26, hits 0.567 to 0.667, chain 0.833, with `lungeHome`. Then copies of `spin_sweep` and `spin_chop` with raw 26 and 38. **Why copies:** with E's damage the four hits would add up to 168 of 145.
- [ ] **4.4 Geron's signature,** with the table below. It's only in the phase that starts at 50%.
- [ ] **4.5 The First Remnant's signature,** in both of his phases.
- [ ] **4.6 Combo B with its own clip.** One move, `b_pair` (`FirstRemnantChargedPair`), takes the place of `b_sweep` and `b_return`. Raw 18 per hit, `hitWindows` 0.933–1.067 and 1.333–1.467, `swing` { 0.8, 1.05 }, a step from 0.8 to 0.933, chain 1.8, `severity` 0.35, next `b_turn`. It keeps `b_sweep`'s range, weight and stamina. `b_turn` then starts at `clipStart` 0.333. **Check:** 0.36 to 0.4 s between the hits.

| Id | Clip or copy of | Values | Raw damage |
| :--- | :--- | :--- | ---: |
| `sig_warning` | `GeronWarning` | Opener, `harmless`, range 3 to 10 m, weight 3, `cooldown` 45, `startCooldown` 8, `turnLimit` 400. Chain 1.267. A debris ring at 0.6 s with radius 1.6 m, only for show | 0 |
| `sig_thrust` | `combo2_seq1` | `clipStart` 0.133, chain 1.333, `chainRange` 12, `lungeHome.max` 10 | 44 |
| `sig_sweep` | `combo3_seq2` (the right-to-left sweep) | From the start of the clip, `lungeHome`, `severity` 0.5 | 40 |
| `sig_low` | `combo3_seq1` | `clipStart` 0.267, chain 1.033, `severity` 0.4 | 38 |
| `sig_cleave` | `GeronTwinCleave` | `hitWindows` 0.433–0.567 and 0.833–0.967, `swing` { 0.367, 1.05 }, chain 1.2, `severity` 0.4 | 23 each |
| `sig_slam` | `combo_slam` | Has the hold and the debris **ring** of 7 m already. `clipStart` 0.2, no follow-up, `recovery` 2.5 | 45 |
| `sig_leap` | `FirstRemnantStanceLeap` | Opener, range 3 to 10 m, weight 1.5, `cooldown` 45, `startCooldown` 12, `turnLimit` 400. `hold` { 0.4, 0.5 s }, step 0.533 to 0.933 with `lungeHome` { 2.8, 16 }, hits 0.933 to 1.1, chain 1.333, `severity` 0.4 | 36 |
| `sig_rise` | `roll_slash` | `clipStart` 0.267, chain 1.0, `severity` 0.4 | 34 |
| `sig_spin` | `FirstRemnantDoubleSpin` | `hitWindows` 0.733–0.867 and 1.133–1.267, `swing` { 0.7, 1.05 }, chain 1.467, `lungeHome`, `severity` 0.4 | 18 each |
| `sig_leap_slam` | `combo1_seq3` | `recovery` 2.2 | 52 |

**Expected times between hits.** Both double hits: ⚡0.38 s. Geron otherwise: 1.06, 0.81, about 0.8, then over 1.5 s before the slam. The First Remnant: 0.75, about 0.95, then over 1.5 s before the leap slam. The slower double hits move the times around them a little, so measure them.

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

**Status:** TODO

These replace the one confirming fight per boss that Phase 2 of `COMBAT_AND_ANIMATION_POLISH_PLAN.md` still has open.

- [ ] **5.1 Fight.** `testLoadout("geron")` and `testLoadout("final")`, at least two fights each. Copy the reports.
- [ ] **5.2 Compare** with that plan's targets: 2 to 3 minutes per boss.
- [ ] **5.3 Tune in this order:** opener weights and pauses, then single damage numbers, then health. The totals in "The movesets" stay below 145 and 190.
- [ ] **5.4 Handoff.** After the user confirms, update its boss section, and the numbers in the polish plan.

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
- **Sliding (2.4):** in the slam his left foot takes the step and his right foot stays almost in place (0.2 to 0.3 m), so its `lungeHome` stays.

Measured: with the first size (9 by 2.4 m), the wave hit up to 1.2 m to the side of its middle and missed at 2 m. It hit at 9.3 m and missed at 10.8 m. A timed roll avoids it. A player who jogs straight back from 3 m is hit by it, now that the slam is fast. One roll avoids the axe and the wave, line or ring, in all four directions. Rolling toward him 0.35 s before the combo slam lands is too early: the ring still hits.

