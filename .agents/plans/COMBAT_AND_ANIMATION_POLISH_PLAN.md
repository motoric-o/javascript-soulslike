# Combat and Animation Polish Plan

**Status:** DONE (approved December 25, 2026, closed by the user on December 30, 2026)
**Branch:** `feat/combat-and-animation-polish` (from `development` at `41c96e5`)
**Written:** December 25, 2026. Feature freeze is Saturday, January 9, 2027.

| Phase | Content | Who | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Feet match the ground | Coder | No | DONE |
| 2 | Fight report and boss tuning | Coder, then the user plays | No | DONE |
| 3 | Starting kit, economy and regular enemies | Coder, then the user plays | No | TODO |
| 4 | Hit timing and blending review (done before Phase 3) | Coder measures and fixes, user plays and adds rows | No | DONE |
| 5 | New and corrected clips | User in Blender, coder wires them | No | DONE |
| 6 | Combat sounds and effects | Coder adds the tools and effects, user listens and looks, coder adjusts | No | IN PROGRESS |

The user can work on Phase 5 in Blender while Phases 1 to 4 are being coded. Phase 6 needs none of the others. Doing its first part (6.1 to 6.4) early lets the user judge the sounds while playing Phases 2 to 4.

**If time runs short,** drop the SHOULD and OPTIONAL clips first, then the lower-priority rows of Phases 4 and 6. Phases 1 to 3 and the MUST clips stay.

## Goal

- Characters no longer skate over the floor.
- Bosses last 2 to 3 minutes and punish mistakes without killing from full health in one combo.
- Enemies get harder from the Forest to the Lower Kingdom, and upgrades last until the final boss.
- Every hit lands when the weapon visibly reaches the target.
- The bosses' placeholder clips are replaced.
- Every combat sound fits the dark fantasy mood, and none stands out as too loud, too bright or late.

## Non-goals

- Boss placement, New Game's starting scene, doors, levers and the lift (GavMS).
- Lighting and where enemies stand in the world (Hans-Maulana).
- Menus, UI and all sounds outside combat (FerdinandBrian, and later `fix/ui-and-audio-polish`).
- Combat sounds that don't play yet: the First Remnant's hurt, charge and shockwave, the King's transformation, the victory sound and the boss music. Those are FerdinandBrian's open jobs, and so is the volume balance of the whole game. Phase 6 only adjusts sounds that already play.
- New mechanics: sprint, roll and plunging attacks, guard counters, fall damage.
- The pending spear and tower shield elite (see "Never made" in `animation_timing_sheet.md`).
- The cutscenes' own animation and cameras.

## Context

### Read first

- `Game/entities/Player/PlayerControls.js`: `move()`, `updateFacing()`, `syncAnimation()`
- `Game/entities/EnemyAI.js`: `applyConfig()`, `_playWalk()`, `_playJog()`, `_holdDistance()`, `_startAttackMove()`, `_updateAttack()`
- `Game/entities/Enemy.js`: `takeDamage()`, `setPhase()`, `_beginDeath()`, the `DEATH` constant
- `Game/entities/BossEncounter.js`, `Game/data/bosses/*.js`, `Game/data/enemies/movesets/{geron,king,first_remnant}.js`
- `Game/scripts/core/DebugCommands.js`

### Numbers this plan is based on

**Measured in the running greybox.** Orin did nothing but walk up and press light attack, with the +0 Iron Straightsword unless noted. He couldn't die, so "HP lost" can be above 100. Each enemy was fought alone, with its world health and damage.

| Enemy | Fights | Seconds to kill | Average HP lost |
| :--- | :--- | :--- | :--- |
| Bandit (Forest) | 10 | 2.9 | 0 |
| Guard Knight (Town) | 10 | 11.6 | 80 |
| Veteran Guard (Town) | 8 | 22.3 | 212 |
| Remnant (Lower) | 10 | 10.0 | 58 |
| Guard Knight, +4 sword | 8 | 4.1 | 25 |
| Remnant, +4 sword | 8 | 3.4 | 0 |
| Greatsword elite, +4 sword | 4 | 27.0 | 565 |

Two more results: a Bandit with 20 poise instead of 18 took 10 HP on average, and a Remnant with 570 HP and 28 poise still took only 9 HP against the +4 sword. Pairs were **not** tested.

**Foot speed.** The clips' own ground speed was measured from the foot bones. In the game, the planted foot slid at 1.20 m/s (Orin walking), 2.75 m/s (Orin jogging) and 1.75 m/s (Geron chasing). It should be close to 0.

| Clip | Clip's ground speed | Speed in the game | Too slow by |
| :--- | :--- | :--- | :--- |
| `Walk` (Orin, 1.8 m) | 0.80 m/s | 2.0 | 2.5x |
| `Jog` (Orin, 1.8 m) | 1.55 | 4.3 | 2.8x |
| `Sprint` (Orin, 1.8 m) | 3.83 | 6.7 | 1.7x |
| `Jog` (Bandit, 2.1 m) | 1.86 | 5.2 to 6.0 | 2.8 to 3.2x |
| `Jog` (Guard, 2.1 m) | 1.78 | 4.4 to 5.2 | 2.5 to 2.9x |
| `RemnantRun` (2.2 m) | 2.44 | 7.0 to 8.5 | 2.9 to 3.5x |
| `GeronWalk` (3 m) | 0.92 | 1.5 circling, 2.6 to 3.6 chasing | 1.6 to 3.9x |
| `FirstRemnantWalk` (3 m) | 1.08 | 1.3 to 1.6 circling, 2.4 to 4.2 chasing | 1.2 to 3.9x |

**Already fine, leave it alone:**

- Follow-up hits of Geron, the King and the First Remnant come at least 0.84 s apart, and the player's stagger is 0.45 s, so there's always time to roll.
- The i-frames in Orin's swings prevented fewer than one hit per fight. (Measured with the old, longer i-frames. The user shortened them in Phase 2, see Clarifications.)

### Player strength to balance for

Level 1 is all attributes at 10, with 100 HP. These two loadouts are the targets for every tuning step. They assume the player skips some enemies.

| Loadout | Sword | Attributes (Vig / End / Vit / Str / Dex) | Level | HP | Memories spent |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `geron` | +3 (61 attack) | 13 / 11 / 12 / 10 / 10 | 7 | 145 | 2,050 |
| `final` | +5 (74 attack) | 16 / 11 / 12 / 10 / 10 | 10 | 190 | 5,130 |

Changed on December 29, 2026, when Vitality became equip load and damage absorption, and stamina became Endurance. Before, they had 120 and 130 stamina, `geron` had 11 Strength (+1 damage), and nothing was absorbed. Now both have 110 stamina and 3% absorption. The damage numbers in this plan were measured before that.

### Gotchas

- `playOnce()` and `play()` keep an action's old `timeScale`. Anything that changes it must set it on every tick or put it back.
- Attack clips set their own `timeScale` for windups, holds and swing speed. Phase 1 must never touch them.
- `Game/cutscenes/CutsceneActor.js` plays clips on the same models.
- Configs are shared between enemies of a type. Never edit one at runtime.
- `npm run build:character` overwrites that character's `.glb` and `.blend` in `public/models/`.
- Attribution tags with a `prompt:` line are required on all code. See `CLAUDE.md`.

## Engine changes

None.

---

# Phase 1: Feet match the ground

**Status:** DONE
**Also read:** `updateFootsteps()` in `Game/audio/SoundFX.js`. Orin's step sounds follow his real foot height, so they will speed up with the clip on their own.

**Decision:** play movement clips faster to match the real speed, up to **1.5x**. Beyond that the legs blur, so the rest has to come from longer strides in Phase 5. This phase removes part of the sliding, not all of it.

- [x] **1.1 Shared rule (new file `Game/entities/locomotionRate.js`).**
  - A table of each clip's ground speed, in m/s per metre of character height: `Walk` 0.44, `Jog` 0.86, `Sprint` 2.13, `RemnantRun` 1.11, `GeronWalk` 0.31, `FirstRemnantWalk` 0.36.
  - `getLocomotionRate(clipName, height, speed, backwards)` returns `speed / (table value * height)`, kept between 0.8 and 1.5, and negative when `backwards` is true. It returns `null` for a clip that isn't in the table.
  - Remove the masked endings first (`_Lower`, `_NoLeftArm`, `_NoRightArm`, `_NoArms`), because those clips have the same legs.
- [x] **1.2 Orin (`PlayerControls.js`).**
  - In `move()`, remember the speed it chose after the block and heal multipliers.
  - At the end of `syncAnimation()`, ease `currentAction.timeScale` toward the rate, at about 10 per second. Skip it when the rate is `null`.
  - `updateFacing()` already knows when he walks backwards while locked on (`backThreshold`). Remember that and pass it on, so the clip plays in reverse. Clear it when he isn't locked on, sprints or stops.
- [x] **1.3 Enemies (`EnemyAI.js`).**
  - Do the same in one helper, called at the end of `_playWalk()` and `_playJog()`, with the length of `moveVel` and `enemy.config.height`.
  - Backwards means `moveVel` points away from `facingYaw` by more than about 120°. That covers backing off in `_holdDistance()`.
  - A pivot uses the walk clip while standing still, so it gets the lowest rate, 0.8.
- [x] **1.4 Cutscenes.** Check `CutsceneActor.js`. If a cutscene can play a clip from the table, set its `timeScale` to 1 when the cutscene takes over the model.
- [x] **1.5 Console command `clipSpeeds()` (`DebugCommands.js`).** Phase 5 changes the clips, so the table needs new values.
  - For the locked-on enemy, or Orin without a target, print each table clip's m/s per metre of height.
  - Load a **separate copy** of the model with its own `AnimationMixer`, so the live character's pose isn't touched.
  - Method: sample both foot bones 60 times over the loop. Keep the samples where a foot is within 2% of the character's height above its lowest point. The clip's speed is the median backwards speed of those.

### Checks

`npx vite build`, then in the greybox:

1. Run `clipSpeeds()`. The values match the table within about 5%.
2. Walk, jog and sprint. The legs move faster than before and slide less. The change between walk and jog has no visible jump in leg speed.
3. Lock on and walk straight backwards. The legs step backwards.
4. Jog, then attack, roll, drink and block. Those clips play at their normal speed.
5. Let Geron circle, back off and chase you. His legs match each speed better than before.
6. Watch the King's intro cutscene. Nobody moves at the wrong speed.

---

# Phase 2: Fight report and boss tuning

**Status:** DONE (closed by the user on December 29, 2026). The boss fights go on in `BOSS_COMBOS_PLAN.md`, Phase 5
**Also read:** `Game/data/progression.js`, `Game/data/enemies/movesets/king.js` (`DAMAGE`, line 13), `FIRST_REMNANT_PHASES` in `first_remnant.js`.

### Targets

| | Geron | King | First Remnant |
| :--- | :--- | :--- | :--- |
| Loadout | `geron` | `final` | `final` |
| Length of a win | 2 to 3 min | 45 to 60 s | 2 to 3 min |
| Biggest normal hit | Up to 40% of max HP | Up to 35% | Up to 40% |
| Whole combo from full health | Survivable | Survivable | Survivable |
| Grab | About 50% | About 50% | About 50% |

**Problem to fix:** the First Remnant is the final boss but hits softer than Geron. A sword hit takes 15 to 27% of the health a player should have by then. Geron's takes 23 to 40%.

### Tasks

- [x] **2.1 Report damage (`Player.js`).** Fire `player:damaged` with `{ amount, attacker, moveId, blocked }` in the three places where health is lost: the block branch and the direct hit in `takeDamage()`, and `takeGrabHit()`. `moveId` is `attacker?.ai?.currentMove?.id ?? null`.
- [x] **2.2 Fight report (`DebugCommands.js`, dev server only).**
  - Start on `boss:started`. Print on `boss:defeated` and `boss:reset`.
  - Print with `console.table`: result, seconds per form, hits taken, damage taken, biggest streak (damage with less than 2.2 s between hits), flasks used, boss health left, damage per move, level and sword level.
  - `boss:formChanged` splits the time between the King and the First Remnant.
  - Keep the last ten in memory. `fightReport()` prints them again.
- [x] **2.3 Test loadouts (`DebugCommands.js`).** `testLoadout("geron")` and `testLoadout("final")` set the attributes with `player.applyLevels()`, the sword level and the flasks, then refill health and stamina. Use the table under **Player strength to balance for**.
- [x] **2.4 First Remnant damage.** Add `damage: 1.25` to both entries of `FIRST_REMNANT_PHASES`. `Enemy.setPhase()` already passes it to the AI, and it also covers his waves and grab. His hits become 35 to 65, and the grab 94.
- [x] **2.5 King damage.** Raise `DAMAGE` in `king.js` from 0.9 to 1.1, so he doesn't feel weaker than Geron. His grab doesn't use it: leave it at 70.
- [x] **2.6 Boss health (user plays, coder edits).**
  1. Run `testLoadout(...)`, then win each boss three times without `god()`. Greybox platforms are fine.
  2. New health = current health × target seconds ÷ average seconds. Use the middle of the target range and round to 50.
  3. The King's real health is 35% of `maxHealth`, because he changes at `changeAt: 0.65`. Change `maxHealth`, not `changeAt`.
  4. Play each once more to confirm.
  - Assumption: with one hit every 3.5 to 4 s, all three would be too short today. Geron needs about 22 light hits, the King 9 and the First Remnant 17.
- [x] **2.7 Record the results** in a table at the end of this phase: the health before and after, and the average time, flasks and biggest streak.

| Boss | Health before | Average win (s) | Flasks | Biggest streak | Health after |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Geron | 1400 | 60 (68, 61, 52) | 1.3 (1, 3, 0) | 74 | 2450 |
| King | 2000 (700 real) | 23 (19, 32, 17) | 0 | 70 | 3300 (1155 real) |
| First Remnant | 1300 | 63 (72, 66, 50) | 1.3 (1, 2, 1) | 55 | 2200 |

Damage was raised in the same step, because the user found all three too soft. Percentages are of the loadout's health:

| Boss | Multiplier | Biggest normal hit | Strongest combo | Grab |
| :--- | :--- | :--- | :--- | :--- |
| Geron | 1.1 (was 1) | 57 (39%) | 143 of 145 | 78 (54%) |
| King | 1.35 (was 1.1) | 65 (34%) | 100 of 190 | 95 (50%) |
| First Remnant | 1.5 (was 1.25) | 78 (41%) | 174 of 190 | 99 (52%) |

Geron can't go higher without one combo killing from full health.

### Checks

`npx vite build`, then:

1. Beat a boss and lose to one. The report prints once each time, and its damage total matches the health you lost.
2. With `testLoadout("geron")`, stand still and take Geron's three-hit combo. You survive with about 11 HP (6 or 2 HP after the sweep combos).
3. With `testLoadout("final")`, take the First Remnant's three-hit combo. You survive with about 16 HP.
4. The three targets above are met, or the difference is written down and accepted.

---

# Phase 3: Starting kit, economy and regular enemies

**Status:** DONE (closed by the user on December 30, 2026)
**Also read:** the `Player` constructor (starter items), `startMainLoop()` in `MainLoop.js` (`prevSnapshot`), `Game/scenes/WorldItems.js`, `AREA_SCALING` in `Game/data/enemies/index.js`.

**Why:** 20 shards can be collected before Geron on average, and a +5 sword needs 16. Orin also starts with every weapon and shield, so three of the world's pick-ups are duplicates.

- [x] **3.1 Real starting kit (`Player.js`).** Iron Straightsword, Kite Shield (parry), 5 flasks, 0 shards and 0 memories. The Knight Greatsword, the bash shield and the tower shield come from their pick-ups.
- [x] **3.2 Test kit for the greybox.** Move what 3.1 removes into a `grantTestKit()` method on the player: both other shields, the greatsword, 3 shards and 250 memories. Call it in `startMainLoop()` only when the scene is the greybox **and** there is no `prevSnapshot`.
  - New Game still opens the greybox, so travelling from there to the world keeps the test kit until GavMS changes the starting scene. That's expected.
- [x] **3.3 Shards.** Lower the Guard Knight's drop chance from 0.5 to 0.3. With 3.1, a player finds about 15 before Geron, which is enough for +4 and nearly +5. The Lower Kingdom then finishes the first weapon and starts a second.
- [x] **3.4 Bandit.** Raise `maxPoise` from 18 to 20 in `bandit.js`. The +0 sword does 18, so the first hit no longer staggers him and he gets to swing back. He stays the easiest enemy on purpose.
- [x] **3.5 Remnant (user plays first).** Play the pair at L06 with `testLoadout("final")`.
  - If the pair dies without landing a hit in most tries, raise `AREA_SCALING.lower.health` from 1.45 to 1.9 and try again.
  - If they still can't, raise his `ai.pressChance` or lower `attackCooldown` next, because more health and poise barely helped in the tests. Don't raise his speed: he already outruns a sprint.
- [x] **3.6 Fix the outdated comment** above `AREA_SCALING`. `WorldEnemies.js` uses all three areas.

- [x] **3.7 Health and posture of the regular enemies (added by the user on December 30, 2026).** Weak enemies die in 3 to 4 light hits of the +0 straight sword, guards in 4 to 5, elites in 7 to 8. Guards and Bandits get so much posture that normal hits never break it; a parry still does. Remnants stay as they were: they survive long enough for their posture to matter.

| Enemy | Health | Posture | One-handed / two-handed hits at +0 | Where he stands, with the expected sword |
| :--- | :--- | :--- | :--- | :--- |
| Bandit | 140 (was 220) | 150 (was 60) | 4 / 3, and every hit staggers him | the same |
| Guard Knight | 200 (was 400) | 220 (was 95) | 5 / 4 | Town: 5 at +2, 4 at +3 (6 at +0) |
| Veteran Guard | 300 (was 560) | 110 (was 120) | 7 / 6 | Town: 7 at +2, 6 at +3 (9 at +0) |
| Shield Knight | 300 (was 650) | 90 (was 130) | 7 / 6, plus the hits he blocks | the same |
| Greatsword Knight | 350 (was 850) | 135 (was 170) | 8 / 7 | Lower Kingdom: 7 at +5 |
| Remnant | 300 | 70 | 7 / 6, posture breaks at hit 4 / 3 | Lower Kingdom: 6 at +5, posture breaks at hit 3 |

- [x] **3.8 Changes after the review (December 30, 2026).**
  - **Bandit (replaces 3.4):** the user wants him easy to stagger. `maxPoise` 12 and `staggerDuration` 0.7 s (default 0.45), longer than the 0.65 s between two light swings.
  - **Elites weak to heavy attacks:** three quick heavies with the expected sword break the posture of the Shield Knight, the Veteran Guard and the Greatsword Knight. A pause of more than 3.5 s costs a fourth.
  - **Greatsword:** `basePoiseDamage` 38 → 22, close to the straight sword's 18. This also counts against bosses. Its advantage is damage (74 against 42).
  - **Memories stay as they are**, even though enemies die faster.
  - **Result of 3.5:** a simulated player with `testLoadout("final")` who only mashed light attacks died to the L06 pair in all 4 valid tries, after 10 or 11 hits. The Remnants needed no change.

### Checks

`npx vite build`, then:

1. Start in the greybox. You have all weapons and shields, as today.
2. Start a new game, then run `(await import("/Game/scripts/core/MainLoop.js")).startMainLoop("world", { fresh: true })` in the console. `fresh` skips the snapshot of the old player. You have one sword, one shield, 5 flasks, 0 shards and 0 memories.
3. Pick up the greatsword and both shields in the world. Each can be equipped.
4. Mash light attack on the Bandit five times. He lands a hit in most of them.
5. Walk from the Forest to Geron's gate, fighting normally. Write down the memories and shards you have at the gate. About 3,000 and 12 to 17 are expected.

---

# Phase 4: Hit timing and blending review

**Status:** DONE (closed by the user on December 29, 2026). Rows 10 to 13 stay as they are
**Also read:** "Timing sheet" in `.agents/skills/soulslike-dev-handoff/references/animation_timing_sheet.md`.

The coder measured first, so the table starts with real findings. The user plays, adds what still looks wrong, and the coder fixes only those rows.

**How it was measured (December 29, 2026):** in the greybox, stepped at 60 fps, against a target standing still. For each attack, at two to four distances: when the damage lands, and when the drawn weapon really touches the target. Orin's sword and greatsword attacks and every move of the regular enemies ran in the real game code. His punches and shield bash, and the bosses' attacks, were compared pose by pose; eight boss moves also ran for real. Grabs were left out.

### What to look at (user)

Press `]` to show the hitboxes, and `god()` to stay alive.

1. **Each attack of each enemy and boss:** is the damage window open exactly while the weapon passes through the target?
2. **Each of Orin's attacks:** both weapons, one-handed and two-handed, light 1, light 2 and heavy.
3. **`Roll_Heavy`:** the clip is 1.33 s, but the move ends at 1.15 s. Does the end look cut off?
4. **Blends:** attack to idle, stagger to idle, block to walk, roll to jog, get-up to fight. Is there a pop or a foot that jumps?
5. **Two-handed grips:** does the second hand stay on the weapon?
6. **Reactions:** do `Stagger` and `GuardBreak` look right on Geron, the King and the First Remnant, who hold long weapons?

| # | Who | Move or change | What looks wrong | Priority | Fixed |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Orin, greatsword 1H, light 1 | Damage at 0.35 s, the blade arrives at 0.45. Missed at 3 m | High | Yes: window 0.42 to 0.58 (was 0.26 to 0.42) |
| 2 | Orin, greatsword 1H, light 2 | Damage at 0.27 to 0.37 s, in the wind-up. The blade arrives at 0.65 | High | Yes: window 0.58 to 0.78 (was 0.26 to 0.46). The step forward starts at 0.42 (was 0.12), with the clip's own step |
| 3 | Orin, greatsword heavy, 1H and 2H | Damage 0.1 s before the thrust, from the lowered blade | Medium | Yes: window 0.52 to 0.72 (was 0.44 to 0.67) |
| 4 | Guards, `combo3_seq1` (rear spin) | Missed a player on his left beyond 1.5 m, and one close on his right | High | Yes: ends at 0.683 (was 0.633), `hitboxDelay` 0.05 |
| 5 | Remnant, `combo2_seq1` (pounce) | The claws passed a player closer than 4.5 m before the damage began, so it missed | High | Yes: starts at 0.667 (was 0.8) |
| 6 | Remnant, `combo3_seq2` (backhand) | Damage up to 0.1 s after the claw had passed | Medium | Yes: 0.4 to 0.5 (was 0.467 to 0.567) |
| 7 | Remnant, `combo4_seq1` (rear thrash) | Used up to 2.0 m away, but his arms reach 1.4 m | Medium | Yes: `maxRange` 1.4 |
| 8 | Greatsword elite, `combo2_seq1` (charge) | The blade was through the player 0.1 s before the damage | Medium | Yes: starts at 0.733 (was 0.8) |
| 9 | Orin, stagger to idle or jog | The hands snapped back into a two-handed or greatsword stance at 4 to 7.5 m/s | High | Yes: blends out over 0.3 s like a roll, 2 to 3.4 m/s now |
| 10 | Geron, `GuardBreak` | The halberd's tip goes 0.5 m through the floor at 0.73 s | Medium | No: the clip is wrong, moved to Phase 5 |
| 11 | Bandit, `combo2_seq2` (knife rip) | Damage at 0.22 s, but the knife has left the player by 0.12 | Low | No: an earlier hit leaves too little time after the stab. User decides |
| 12 | Guards, `combo2_seq2` (rising slash) | Follows up to 4.8 m away, but reaches about 3.5 m | Low | No: the range was raised on purpose. User decides |
| 13 | Remnant, `combo1_seq1` to `combo1_seq2` | 0.28 s apart. This plan says 0.33 to 0.37 | Low | No: fast on purpose. User decides |

**Measured and fine:** the straightsword, the shield bash, both two-handed greatsword lights, the hollow knight and shield elite, and every attack of Geron, the King and the First Remnant. `Roll_Heavy`: the feet are planted when the move ends, and the blend has no jump. Attack, block and get-up blends are about as smooth as jogging. The normal roll ends mid-tumble, so its feet still move fast in the blend, but slower than in the roll itself. The second hand stays within 8 cm of the handle, except for 0.07 s at the start of the greatsword's light 1 (17 cm). `Stagger` on all three bosses, and `GuardBreak` on the King and the First Remnant, keep the weapon clear of the body and floor.

### Fixing (coder)

- [x] **4.1 Damage too early or late:** change `activeStart` and `activeEnd` in the moveset or weapon file. Keep `comboWindowStart` after `activeEnd`.
- [x] **4.2 Follow-up gaps:** after any timing change, (`comboWindowStart` − `activeStart`) + the next move's `activeStart` must stay at **0.65 s or more**. The Bandit's combos and the Remnant's first follow-up are the exceptions, because they chain on hit by design (0.33 to 0.37 s).
- [x] **4.3 Pops:** try the move's `fadeIn` or the player's `recoveryFade` first. If the poses are too far apart, move the row to Phase 5.
- [x] **4.4 `Roll_Heavy`:** if the end is cut, raise `rollHeavy.recoveryFade` in `config.json` before touching `stateDuration`, which would make the roll slower.

### Checks

`npx vite build`, then the user replays every row marked Fixed.

---

# Phase 5: New and corrected clips

**Status:** DONE (closed by the user on December 29, 2026)

**What came of the list:** `BossDefeat` became `GeronDeath` and `FirstRemnantDeath`. `Walk`, `Jog` and `Sprint` were reworked. The King's change always plays as its cutscene, so `KingTransform` isn't needed.
**Left out, never made:** `GeronAdvance`, `FirstRemnantAdvance` (both bosses still chase with their walk clip), the longer `RemnantRun`, a `GuardBreak` of Geron's own (his halberd's tip goes 0.5 m through the floor at 0.73 s), `KingIntro` and `Backstab`. Do them only if the user asks.
**Also read:** "Making a clip" in `.agents/skills/soulslike-dev-handoff/references/animation_timing_sheet.md`.

### In Blender (user)

**How far one loop must travel** is how far a planted foot slides back during its time on the floor, added up for both steps. These targets let the clip play at about 1.25x.

| Priority | Clip | For | What it needs |
| :--- | :--- | :--- | :--- |
| **MUST** | `BossDefeat` | Geron, and Orin for the First Remnant | About 2 s. Drops to one knee, leans on the weapon, holds the last frame. |
| **MUST** | `Jog` (longer steps) | Orin, Bandit, Guard | 0.83 s loop covering **2.9 m** at Orin's height. Today it covers 1.3 m. |
| **MUST** | `GeronAdvance` (new) | Geron | Heavy, fast stride for chasing, halberd held like in `GeronWalk`. About 1 s, covering **2.4 m**. |
| **MUST** | `FirstRemnantAdvance` (new) | First Remnant, King | The same idea with the sword on the shoulder. About 1 s, covering **2.7 m**. |
| SHOULD | `Walk` (longer steps) | Everyone | 1.1 s loop covering **1.8 m** at Orin's height. Today 0.9 m. |
| SHOULD | `RemnantRun` (longer steps) | Remnant | 0.7 s loop covering **3.9 m**. Today 1.7 m. Make it bound rather than step. |
| SHOULD | `GuardBreak` for Geron | Geron | Keep the halberd above the floor: its tip is 0.5 m under it at 0.73 s (Phase 4, row 10). |
| SHOULD | `KingIntro` | King | About 3 s, ends in `FirstRemnantIdle`. Only shows on retries. |
| SHOULD | `KingTransform` | King | About 3 s, collapses in the fog. Only shows on retries. |
| OPTIONAL | `Backstab` | Orin | Hits at 14% and 73% of the clip. |

`KingGrab`, `KingGrabHit` and `KingGrabVictim` are **not** needed: the King uses Geron's grab clips.

### In code (coder), as each clip arrives

- [x] **5.1 Build.** Add each clip to `character.json` for every model that uses it, then run `npm run build:character -- <Name>` for each. Ask the user before building if their `.blend` for that character is in `public/models/`, because the build overwrites it.
- [ ] **5.2 Strides.** Run `clipSpeeds()` and update the table in `locomotionRate.js`, including the two new clips. Then raise `MAX_RATE` from 1.0 to about 1.25 and let the user judge it. The limit is shared, so clips that still have short steps speed up too.
- [ ] **5.3 Chasing.** Set `animations.jog` to `GeronAdvance` in `movesets/geron.js` and to `FirstRemnantAdvance` in `movesets/first_remnant.js`. The King inherits it.
- [x] **5.4 `BossDefeat`.** Set `animations.death` in the same two movesets. Give `GERON_FORM` the same `deathLinger: 6` as the First Remnant, so the pose stays for his last words. Tell GavMS how long that is, because he adds the dialogue.
- [ ] **5.5 King.** In `final_boss.js`, set the clips of `KING_INTRO` and `KING_CHANGE`, and their `duration` to the clip lengths.
- [ ] **5.6 Backstab.** `startCritical()` in `PlayerCombat.js` always prefers the riposte clip. Use `Backstab` for that type when the model has it, and check that `BackstabVictim` still matches.

### Checks

`npx vite build`, then:

1. `BUILD_OK` lists each new clip.
2. Jog on stone next to a wall edge. The planted foot stays close to one spot.
3. Fight a Bandit, a Guard and both bosses. Their chases don't skate.
4. Beat Geron and the First Remnant. Each kneels and stays for about 6 s before he dissolves.
5. Lose to the King once, then fight him again. The short intro and the change play without a jump.

---

# Phase 6: Combat sounds and effects

**Status:** DONE (closed by the user on December 30, 2026). 6.5 and 6.6 were not needed: the user listened to the sounds and they are good so far. The user will report any problem found later
**Also read:** `SOUND_BANK`, `playSfx()`, `playEnemySwing()` and `updateEnemySounds()` in `Game/audio/SoundFX.js`; the "Sounds" bullets in `references/architecture_and_gotchas.md` of the handoff.

Stops: the coder does 6.1 to 6.4 and 6.7 and stops, the user fills in the tables, then the coder does 6.5 and 6.6. The effects (6.8 to 6.13) are a part of their own with their own stop, and can come first.

**Before starting,** the user tells FerdinandBrian that the combat entries of `SOUND_BANK` are being edited on this branch. He works in the same file.

### Tools and fixes (coder)

- [x] **6.1 Listening commands (`DebugCommands.js`, dev server only).** Most sounds pick a random file, so by ear alone you can't tell which file was the bad one.
  - `soundLog()` switches a log on or off. Each combat sound then prints its name, file, volume and pitch as it starts, and a layered sound prints its own line. Leave out footsteps, armor rattle and `ui` sounds. `playSfx()` needs a small exported switch for this.
  - `sound("hit")` plays the next file of that entry on every call and prints its number and name. `sound("hit", 2)` plays the second file. It plays at the locked-on enemy if there is one, because sounds in the world are quieter than the player's own. `playSfx()` needs an option to choose the file.
  - `tuneSound("hit", { volume: 0.7, pitch: [0.8, 0.95] })` changes the entry until the page reloads and prints the result, so the user can find the right value while fighting.
- [x] **6.2 Critical hit files (`SOUND_BANK`).** `criticalRipOut` still lists `Rip Out/eminyildirim_ripout_slam_1.ogg`, which is no longer there. Every second rip-out is completely silent and prints a warning, because a missing file also skips the `hitThud` layer.
  - Remove that path, so `criticalRipOut` has only `ripout_crunch_1`.
  - Add `Impale/eminyildirim_ripout_slam_1.ogg` to `criticalImpale` as an item with its own `offset` of 0.05. The entry's 0.3 belongs to the other file and would skip this one's hit.
  - **See Question 1 under Clarifications first.** The file in `Impale` isn't the one that was in `Rip Out`.
- [x] **6.3 Geron's `flurry` (`EnemyAI._updateAttack()`).** It has three thrusts but only one swing sound, because `_swingSoundPlayed` allows one per move. For a move with `hitWindows`, play the swing once as each window reaches its `start`. The voice has its own cooldown, so it won't repeat three times.
- [x] **6.4 Remnants noticing the player (`updateEnemySounds()`).** They use the human `enemyAggro` voice, while every other sound they make is a growl. Play `remnantGrowl` for them, with the same `REMNANT` check as `playEnemyHurt()`.

- [x] **6.7 Sounds that aren't in time with their move.** The user hears that some are off.
  - **Likely cause (not checked):** `EnemyAI._updateAttack()` starts the swing sound at `activeStart`, when the weapon is already in front of the player. A whoosh needs about 0.05 to 0.15 s to get loud, so it peaks late. Slowed wind-ups and moves with `hitWindows` can make it worse.
  - **Measure first:** for every boss move, compare the loudest moment of its swing sound with the moment the weapon passes the player, and list every move that is off by more than 0.05 s.
  - **Fix:** start the sound earlier by the time it needs to peak, in real seconds, so that `windupSpeed` and `creep` count. Do it once in `EnemyAI`, not per move. An exception gets its own field in the moveset. Include 6.3 here.
  - The user adds the moves they notice to this table:

| Move id | Which sound | Early or late | Fixed |
| :--- | :--- | :--- | :--- |
| | | | |

### Combat effects (coder)

**Goal:** the player can see a block, a parry, a heavy blade landing and the path of a swing. Quiet and dark, like the rest of the game: no white flash on bodies, no large glow, and nothing that hides the boss's wind-up.

**Also read:** `Game/vfx/ParticlePresets.js` (`hitSparks()`, `bloodSpurt()`, `darkBlast()`), `Game/combat/BladeGround.js`, `Game/vfx/WaveCloud.js` (one draw call, premultiplied blending).

**Rules:** never add a light, because three.js then rebuilds every material. Effects run on game time, so hitstop freezes them (`bloodSpurt()` removes itself with `setTimeout`; use `fadeAndRemove()` instead). No edits in `Engine/`.

- [x] **6.8 Block (`Player.takeDamage()` and `Enemy._blockHit()`).** A short spray of orange sparks at `hitInfo.hitPoint`, or at the shield when there is none, thrown back toward the attacker. More of them for a heavy blade, and a bigger burst when the guard breaks. New `blockSparks()` next to `hitSparks()`.
- [x] **6.9 Parry (`Player.takeDamage()`, the parry branch).** Clearly different from a block: brighter, pale gold sparks in a ring from the shield, for about 0.25 s. When posture runs out (`Enemy._breakPosture()`), a smaller burst at the chest, so the riposte chance can be seen.
- [x] **6.10 Weapon trails (new `Game/vfx/WeaponTrail.js`).** A thin ribbon between `bladeBase` and `bladeTip`, sampled each drawn frame, that fades out within about 0.15 s. It only draws around the damage window. Enemies have the points in `EnemyAI._blades`, the player in `PlayerCombat`. Faint gray-white for steel, dark red for the First Remnant. One mesh per weapon, made once and reused. `trail: false` in a weapon or move turns it off.
  - **Gotcha:** during a long blend the weapon turns fast without hitting. Tie the trail to the damage window (or each `hitWindows` entry), not to speed.
- [x] **6.11 Heavy blade on the ground (`BladeGround`, where the landing is found).** Dust and a few stone chips where the blade lands, for weapons at `HEAVY_BLADE` or above. Skip it for a slam that already sends out a wave, and make it a splash in the pool (`ArenaPool.splash()`).
- [x] **6.12 Leaps (`EnemyAI`, `move.leap`).** A low puff of dust as he takes off and a larger one as he lands. In the pool: a splash.
- [x] **6.13 Grab strike (`strikeShake`).** A short streak of wind along the First Remnant's thrust, to go with the camera shake.

**Order if time is short:** 6.8, 6.9, 6.10, 6.11, then the rest.

### Listening table (user)

Play in the greybox with `soundLog()` and `god()` on. Use the game's normal volume settings. Verdicts: **Keep**, **Quieter**, **Louder**, **Darker** or **Replace**. If only one file is wrong, write its name.

The numbers were measured from the files, not heard. dB is the loudest moment with the entry's volume, so -5 is much louder than -11. Sounds from enemies come out about 7 dB quieter than the number, and quieter still from far away.

| # | Sound | How to hear it | Worth checking | Verdict and note |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `swingSword` (4 files) | Attack with the straightsword | About -11 dB. Compare the others to this one | |
| 2 | `swingHeavy` (1 file) | Attack with the greatsword; Geron and the final boss | -3 dB, the loudest sound in combat. One file for every heavy weapon, so it repeats | |
| 3 | `swingPunch` (2) | Unequip the sword and attack; a Bandit's shove | | |
| 4 | `remnantClaw` (3) | Remnant attacks | The third file is 2.6 s long, twice the others | |
| 5 | `shieldBash` (3) | Skill with the bash shield | The second file is loudest at 0.40 s, the others at 0.10 to 0.16 s, so it sounds late | |
| 6 | `hit` (4, with `hitThud`) | Hit the Bandit or a boss; get hit yourself | Orin and all three bosses use this flesh sound. Would metal suit any of them? | |
| 7 | `hitMetal` (4, with `hitThud`) | Hit a Guard Knight | The two `aggro_steel` files are about twice as bright as the two `steel_draw` files | |
| 8 | `criticalImpale`, `criticalRipOut` | Parry and riposte; backstab the Greatsword elite | The rip-out is louder than the stab (-6 and -10 dB). See 6.2 | |
| 9 | `block` (5) | Block any attack | `block_heavy_2` is a bright clang, the other four are deep thuds | |
| 10 | `guardBreak` (2) | Block until your stamina is gone; break the Shield elite's guard | `guard_break` is 6 dB louder than `shield_clank_04` | |
| 11 | `parry` (6) | Parry the Guard Knight | | |
| 12 | `postureBreak` (1) | Empty an enemy's posture | | |
| 13 | `attackWarning` (2) | The Veteran Guard's or Greatsword elite's glowing attack | Very deep, may be hard to hear on laptop speakers | |
| 14 | `playerHurt1` to `playerHurt3` | Get hit; louder from 30% of max HP, a knockdown, a broken guard or the last hit of a grab | New recordings (2026-12-29). Never the same one twice in a row | |
| 15 | (removed) | Heavy attacks | Orin's attack voice was removed at the user's request (2026-12-29): only the weapon is heard | |
| 16 | `enemyAttackVoice` (5), `enemyHurt` (3) | Fight a Guard Knight or Bandit | | |
| 17 | `enemyAggro` (3) | Walk up to a Guard Knight or Bandit | | |
| 18 | `enemyDeathVoice` (4), `bodyDrop` (2), `deathDissolve` (1) | `kill()` on a Bandit | The first body drop file is much brighter than the second. Does the drop match the fall? | |
| 19 | `remnantGrowl` (6) | Fight the Remnant and the First Remnant | Also the First Remnant's attack voice, until he gets his own | |
| 20 | `playerDeathCry` | Die | New recording (2026-12-29): the cry, then a last breath | |
| 21 | `geronAttack` (3), `geronAttackHeavy` (2), `geronHurtStab`, `geronHurtRipOut` | Fight Geron; the hurt cries only on a backstab or riposte | New recordings (2026-12-29) | |
| 22 | `kingHurt` (3) | A backstab or riposte on the King | Raised about 6 dB (2026-12-29). His attack and grab voices are removed at the user's request | |
| 23 | `geronPhase` with `geronRoar`, `geronDeathCry` | `damage("60%")`, then `kill()` on Geron | New recordings (2026-12-29). The death cry was recorded very quietly, so it is compressed (`pressed`; volume 9 without it was barely heard) and starts 0.3 s after the killing blow, also on a critical kill: listen for hiss | |
| 24 | `bossRoar`, `remnantHurtStab` (2), `remnantHurtRipOut` (2), `remnantDeathCry` | Fight the First Remnant below 40% health; the hurt cries only on a backstab or riposte | New recordings (2026-12-29). Hurt and death raised about 5 dB; the growls, charge cry and grab voice are removed at the user's request | |
| 25 | `guardHurt` (5), `guardDeath` | Fight a Guard Knight, Veteran Guard or Hollow Knight | Orin's old grunts, lower | |
| 26 | `eliteAttack` (4), `eliteAttackHeavy` (2), `eliteHurt` (3), `eliteDeath`, `eliteBodyDrop` (3) | Fight the Greatsword Knight and the Shield Knight | Geron's old voice; the Shield Knight is 10% higher | |
| 27 | `remnantAggro` (2) | Let a Remnant notice you | The First Remnant's old roars, higher | |

**Unused files that may fit:** `Combat/Swings/Greatsword/eminyildirim_swing_heavy_3` (taken out before, it sounded like the straight sword), `Combat/Hits/Flesh/groarke_aggro_ready_01` (starts slowly for a hit) and `Enemies/Death Voice/telegraph_throw_grunt_01`.

**Already adjusted by the user, left out on purpose:** rolling, backstepping, footsteps, armor rattle and the flask.

**New files the user finds:** put them in the matching folder in `public/sounds/` as `.ogg`, and write the name, source and license here. The credits need them.

| File | Folder | Source | License |
| :--- | :--- | :--- | :--- |
| | | | |

### Adjusting (coder)

- [ ] **6.5 Apply the verdicts in `SOUND_BANK`.** Change only the entries in the table, so merging with FerdinandBrian's work stays easy.
  - **Quieter / Louder:** the entry's `volume`, or the item's if only one file is off. Use the value the user found with `tuneSound()`. Don't change `POSITIONAL_LEVEL`: it moves every sound in the world.
  - **Darker:** lower both ends of `pitch` by 10 to 15%. This also makes the sound longer and slower, so check that it still ends in time. If it still sounds wrong, it's a Replace.
  - **Flesh or metal:** set `hitSound` in the enemy's or boss form's config. Orin's is the `playSfx("hit")` in `Player.takeDamage()`.
  - **Late:** give the item an `offset` that skips its quiet start.
  - **Replace:** swap the path. Leave the old file in its folder, and ask the user before deleting any.
- [ ] **6.6 Missing files.** For every Replace without a new file, add a line to the Sound section of `KNOWN_ISSUES.md` with what it should sound like, so someone can search for it.

### Checks

`npx vite build`, then in the greybox:

1. Run `sound("block")` five times. All five files play, and each prints its name.
2. Riposte the same enemy type five times. Every stab and every rip-out has its sound, and the console has no `[SoundFX] Could not load` warning.
3. Let Geron use his three thrusts. Each has its own swing sound.
4. Walk up to the Remnant. It growls when it notices you.
5. Replay every row that wasn't marked Keep. The user confirms each one.
6. Fight the Hollow Knight and the bosses once without `soundLog()`. Nothing stands out as too loud, and glowing attacks can still be heard.
7. Block a light hit, a greatsword hit and until the guard breaks, then parry once. All four look different, also with the sound off.
8. Watch each boss combo with trails on. The trail follows the blade, shows only around a hit, and is gone before the next wind-up.
9. Fight both bosses for two minutes with the FPS counter on, before and after. No visible drop, and no stutter at the first spark or trail.
10. Restart and die in the middle of an effect. Nothing stays behind in the air.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| Legs look rushed after `MAX_RATE` goes up in 5.2 | Lower it again in `locomotionRate.js`; 1.0 is the original speed |
| A clip stays slow or reversed after moving | `currentAction.timeScale` on a clip that isn't in the table |
| A longer `Jog` breaks the upper-body layers (carry, block, drink) | The masked clips are made from `Jog` at load. Check block and two-handed jogging |
| Step sounds come too fast | `FOOT_DOWN` and `FOOT_LIFTED` in `SoundFX.js` |
| Bosses feel long instead of hard | Lower health before damage, and use the report's flask count |
| `damage: 1.25` makes the double wave below 40% health unfair | The burst and wave damage in `first_remnant.js` |
| `player:damaged` fires twice for one hit | It must be sent once in each of the three places, never after a `return` |
| Merge conflict in `SoundFX.js` with FerdinandBrian's work | Keep both sides: this plan only touches the entries in the Phase 6 table |
| A sound is fine alone but messy in a fight | `hitThud`, which plays under every hit. Lower it before the main sounds |

## Assumptions

- A careful player lands one light attack every 3.5 to 4 s on a boss. The fight report replaces this guess.
- Balance numbers for pairs of enemies are unknown until they're played in the world.
- The Phase 6 notes come from measuring the files. Whether something really sounds wrong is the user's decision.

## Deviations

- **2.4 and 2.5:** replaced by the damage table at the end of Phase 2. The King's grab now has its own numbers (70 to 95), the base of the First Remnant's grab is lower (75 to 65), and Geron's slam went from 58 to 52, so its combo stays survivable at 1.1x.
- **1.2 and 1.3:** the easing lives in `locomotionRate.js` (`getCurrentRate()` and `applyLocomotionRate()`), shared by Orin and the enemies. It eases only between two movement clips. After an idle, attack or roll, the clip starts straight at its rate, so an old or reversed `timeScale` is never inherited.
- **1.2:** the speed choice in `move()` moved into `_getMoveSpeed()`, unchanged. The tick a roll ends uses it too, otherwise the legs started at 0.8x for about 0.25 s after every roll.
- **1.4:** no code was needed. A cutscene stops the model's clips and plays its own `cutscene:...` clip, which is paused and posed by time, so it never uses a clip from the table.
- **1.5:** Geron's model also has the shared `Walk` and `Jog`, which measure 13% below the table. He never plays them, so the table keeps one value per clip.
- **2.1:** the three places call one new method, `Player._loseHealth()`. `amount` is the health really lost, so a killing blow only counts what was left. A grab clears `currentMove`, so its `moveId` is always `"grab"`. A shockwave's attacker is a stand-in, so `Shockwave` got a `moveId` option and reports for example `"slam (wave)"`.
- **2.2:** the report is its own file, `Game/scripts/core/FightReport.js`, started from `startMainLoop()` because `game` doesn't exist yet when `DebugCommands.js` is installed. It shows one row per form (time, hits, damage, streak, flasks, boss health left). It reads the current form every tick, so it doesn't need `boss:formChanged`. Time in intros, form changes and cutscenes isn't counted.
- **2.3:** `testLoadout()` sets the level of the equipped weapon, so other weapons can be tested too.
- **Phase 4:** the coder measured and filled the table first, instead of waiting for the user's rows. Rows 2 and 7 also changed a step and a range, which 4.1 doesn't mention, because the window alone would not have fixed them.
- **4.4:** no change was needed.

- **Extra, December 29, 2026 (user's requests, outside the phases):** the Remnant could not be outrun. Chase 4.8 m/s (was 7.0), charge 6.0 for 2 s (was 8.5 for 4 s), homing step at most 5.5 m/s (was 7.5), slower turns in attacks, gives up at 16 m (was 22). Enemies also forget a player who pushes through a boss's fog gate (`BossEncounter.holds()`, `enemy.ignoresPlayer`).
- **Extra, December 29, 2026 (Remnant's sliding feet):** the homing step now only runs during the clip's own step, at most 3.5 m/s (was the whole wind-up, 5.5 m/s). He is 2.5 m tall (was 2.2) with a claw radius of 0.3 m, and his swings start from further away, so the claws still reach. His collider stays 2.2 m high (`colliderHeight`, new, in `Enemy.spawn`): with a 2.5 m one he got stuck in the L07 doorways, which are 2.33 m high.
- **6.2 and 6.4** were already in the code: the slam file plays on the stab (its own entry, not an extra file), and Remnants roar with `remnantAggro`.
- **6.7:** the whoosh started at `activeStart`, but the blade is fastest a third into the damage window, and the files need 0.07 to 0.24 s to get loud. `soundLead()` in `SoundFX.js` measures each file and `playSfx({ peakIn })` starts it early enough, for enemies and the player. Attack shouts still start at `activeStart`. No move needed its own exception; the grab's whoosh is still about 0.08 s late. `whoosh` in `hitWindows` is gone, because every window has its sound now.
- **6.10:** the King's trail is gray (`trail: null` in `final_boss.js`), only the First Remnant's is red. Trails and particles share `stepRuntimeEmitters()`.
- **6.11, 6.12:** dust made of particles instead of `DustPuffs`, so nothing is compiled in a fight. A splash in the pool was not tested.
- **Added during the Phase 6 review:** `give()` in the console; the First Remnant's combo leap slams hit from 0.87 s, because a player 2.7 m away was missed; no blend into the twin cleave of Geron's signature; the first two thrusts of his flurry aim less well than the third; strafing enemies turn their hips and chest toward where they walk (`EnemyAI.updateLegTurn()`).

## Clarifications

- **December 29, 2026:** the user closed Phases 4 and 5 here and the whole of `BOSS_COMBOS_PLAN.md`. Phase 6 stays open because some sounds aren't in time with their moves (6.7), and it now includes combat effects (6.8 to 6.13). The team checklist lists blocks, parries and weapon trails under GavMS.
- **December 29, 2026:** the user considers Phase 2 done, and wants Phase 4 before Phase 3.
- **December 25, 2026 (2.6):** the user, an experienced player, won all three fights almost unhurt by playing aggressively. The bosses hit too softly and died too fast to teach patience, and the sword upgrades alone were enough without Strength, Dexterity or Vitality. Health and damage were raised for the first part.
- **December 25, 2026 (2.6):** the health from the formula (3500, 4650 and 3100) was replaced by the middle between old and new, at the user's request. New, longer combos will make the fights harder instead. They get their own plan, after a discussion, so the 2 to 3 minute target waits for them.
- **December 25, 2026 (extra):** the flask heals 45% of max health instead of 45 HP (`healPercent`), because nothing in the game raises a fixed amount.
- **December 25, 2026 (extra):** the parry window lasts 0.13 s, from 0.133 to 0.266 s after the press, on every shield that parries. It ended at 0.467, 0.355 and 0.3 before.
- **December 25, 2026 (Phase 2):** the new combos have their own plan, `BOSS_COMBOS_PLAN.md`. Its last phase also does the one confirming fight per boss that is still open here, because fighting the old combos again would tell us nothing.
- **Open, decide in Phase 3:** should attributes be worth more? A Dexterity point adds 2 attack to the Iron Straightsword and a Strength point 1, while one reinforcement adds about 6. Judge it after the confirming fights, because longer fights already make attributes count for more.
- **December 25, 2026 (Phase 2, before the boss fights of 2.6):** the user wants fewer i-frames while attacking, only in the middle of the swing. They now cover the middle half of the damage window (`combat.swingIFrameShare` in the player's `config.json`), instead of running from its start until 0.08 s before the combo window. The shield bash keeps its own i-frames, and punches still have none. The "Average HP lost" numbers under Context were measured before this, so expect somewhat more damage taken.
- **December 25, 2026 (Phase 1):** the user found 1.5x way too fast, so `MAX_RATE` in `locomotionRate.js` is 1.0. This replaces the 1.5x in the Phase 1 decision and its checks 2 and 5: forward movement looks as before, and the feet slide until Phase 5. Slower legs at low speed and backwards steps stay.
- **December 25, 2026:** the user approved the plan, including the new starting kit (one sword, one shield, 5 flasks, 0 shards, 0 memories).
- **December 25, 2026:** the user adjusts the combat sounds on this branch too, which added Phase 6.
- **Question 1, open (task 6.2):** which sound belongs in `Combat/Critical Hit/Impale/eminyildirim_ripout_slam_1.ogg`? The file there now is an exact copy of `Bosses/First Remnant/Hurt/eminyildirim_boss_slam_01.ogg` (2.0 s). The original with that name was a different file, and it's now only in git.
  - **A:** the copy is intended. Do 6.2 as written.
  - **B:** it was a mix-up. The user restores the original, and 6.2 lists it in the folder they choose.
