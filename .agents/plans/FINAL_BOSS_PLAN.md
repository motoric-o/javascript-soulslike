# Final Boss Plan: The King and Orin, The First Remnant

- **Status:** DONE (approved 2026-12-22, finished 2026-12-23)
- **Target:** the final boss fight, playable in the greybox: the King, and the First Remnant that takes his place wearing Orin's body
- **Written against:** `feat/boss-framework`, after `BOSS_FRAMEWORK_PLAN.md` Phase 5
- **Issues file:** `.agents/issues/FINAL_BOSS_ISSUES.md` (create only when escalating)
- **Execution:** same session as the planning. Still one phase at a time, with a review after each.

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | The First Remnant as a boss of its own: clips, greatsword, the four combos and the turning sweep | No | DONE |
| 2 | Its special moves: burst, grab, roll slash, punch, mirror dodge, plain roll, and the fight below 30% health | No | DONE |
| 3 | The King as the first form | No | DONE |
| 4 | Dark blast, defeat, handoff | No | DONE |

The First Remnant comes first because all its clips exist and the King borrows its moves.

---

## Goal

The player will notice that:
- The King fights slowly and clearly, with long pauses.
- At 65% health he stops, and a tall copy of Orin stands up in his place while the HP bar fills back up to full.
- The First Remnant opens with the player's own greatsword swing, then follows it with something they don't know.
- Its first combo ends in a different slam depending on how far away they are.
- It punishes heavy attacks by backstepping out of them.
- Below 40% health it stops for a moment, then attacks with slightly shorter pauses and more stamina, and its burst sends out two waves.

## Non-goals

- **Moves and timings.** They are approved in `ANIMATIONS_PLAN.md` (groups D and E, and the timing sheet). This plan wires them. New move ideas go to the user first.
- **Animations.** Missing clips use stand-ins, listed under **Clips**. Each stand-in is replaced by changing one name.
- **Teammates' work:** placing the fight in the Main Memory Chamber, its fog gate, dialogue, the final choice and endings, music and sound, and the finished transformation scene (GavMS, together with the user). This plan makes no effects for it.
- **Geron's damage numbers**, and any other enemy. Everything added to shared code is optional and off by default.
- **An echo from this boss.** Decided 2026-12-21: this fight decides the ending instead.

## Decisions

Made by the planner. The user can change any of them before approving.

| Topic | Decision |
| :--- | :--- |
| King's grab | **Uses the First Remnant's grab clips until his own exist.** Both are now the same idea: leap, hang in the air, run Orin through, dark blast, slam him off the blade. If the user is happy with sharing, `KingGrab`, `KingGrabHit` and `KingGrabVictim` don't need to be animated at all. |
| Near or far slam | Already works through each move's distance limits (see Context). No new code. |
| Below 40% | A health phase at 0.4 with `FirstRemnantDesperate` as its transition. From 40% health it changes stamina, the pause between attacks and the number of waves (user, 2026-12-23). |
| King's speed | The shared moves at 0.85 speed, through `windupSpeed`. The hitbox times follow by themselves. |
| The King's end | He changes at 65% health and never dies as the King. No hit takes him below that line, a riposte included. The First Remnant starts at full health (user, 2026-12-22). |
| Rewards | None: no memories, no echo. |
| Health | King 2000, of which the player takes 700 before the change. First Remnant 1300. Geron has 1400 for one form. First guesses. |
| Greybox | Replaces the training boss at `(23, 0.2, 19)`. `training_boss.js` stays in the project, not spawned. Geron stays. |
| Model height in `King/character.json` | 1.8, the same as Orin, not 3 as `ANIMATIONS_PLAN.md` says. The game scales him to 3 m either way, and with equal heights both forms can share one weapon fit and one set of hitboxes. |

---

## Context

**Read first:** `architecture_and_gotchas.md` Sections 1, 7 and 11. Then `Game/data/bosses/geron.js` and `Game/data/enemies/movesets/geron.js`, which are the pattern to copy, and the timing sheet in `ANIMATIONS_PLAN.md`.

### What already works

| Need | Existing piece |
| :--- | :--- |
| Two forms, second HP bar, intro per form | `def.forms`, and `config.intro` on the second form (`BossEncounter._nextForm()`) |
| Choose a slam by distance | `EnemyAI._pickFollowupMove()` drops a follow-up when the player is closer than its `minRange` or further than its `chainRange` |
| Moves only used below 30% | `phases[].moves` filters by id, and links to a filtered move are skipped |
| Turning sweep for a player behind | `rearAngle`, `rearChance` |
| Leap that lands on the player | `lungeHome: { standoff, max }` |
| Unblockable grab with paired clips | `grab: { hitClip, victimClip, distance, hits }` |
| Ring from the burst | `shockwave` |
| Slowed clips | `windupSpeed` with no `swing` slows the whole clip |
| Two moves in one, for the roll slash | `nextMoves` with `comboChance: 1` |

### Facts measured for this plan (2026-12-22)

- `FirstRemnant.fbx` has all 17 clips, and their lengths match the timing sheet. The FBX starts at frame 1, the sheet at 0.
- `FirstRemnantGrab_Paired.fbx` has one action called `Scene` on Orin's rig, 102 frames: the victim clip. It uses the plain filename form in `character.json`, like `GeronGrabVictim`.
- Both files are in `public/animations/enemies/`, not `combat/` as groups D and E say.
- `King.glb` has the same bones as `Orin.glb` and only an `Idle` clip.
- In `FirstRemnant.blend`, the sword hangs on the `RightHand` bone at `(0, 0.45, 1.2486)`, rotation `(-90°, 0, 90°)`, scale 1.0857. The rig there is 4.86 units tall, and `Orin.glb` is 1.8, so multiply lengths by **0.3704**: position about `(0, 0.167, 0.462)` and scale about 0.402. Grip to tip is 5.70 units, so about 2.11 in the hand's space. Three.js axes may differ in sign; compare with `GERON_HALBERD`.

### Clips

| Clip | State | Until it exists |
| :--- | :--- | :--- |
| 17 First Remnant clips and the victim clip | Exported, not baked | |
| `KingIntro` | Missing | `FirstRemnantIdle` for 2.5 s |
| `KingTransform` | Missing | `Death` |
| `KingGrab`, `KingGrabHit`, `KingGrabVictim` | Missing | The First Remnant's three grab clips |
| `BossDefeat` | Missing | `Death` |

### Gotchas

- `createEnemyConfig()` copies attack fields one by one. A new field must be added there or it's silently dropped. `scaleEnemyConfig()` rebuilds `shockwave` and `grab`.
- The hit check sees the pose about 0.05 s after the sheet's frame, so a fast swing's `activeEnd` is a little later than the sheet's last hit frame.
- `npm run build:character` overwrites the character's `.glb` and `.blend`. The player, Hollow Knight and one elite also use `Orin.glb`, so check them after rebuilding it.
- `GreatswordSeq1` was animated with Orin's own sword. Check that the longer Remnant sword doesn't cut through the body.
- Anything that interrupts an attack goes through `EnemyAI._cancelAttack()`. Configs are shared: never edit one.
- `createBossConfig()` warns when a phase has no opener or when every opener has a cooldown.

## Engine changes

None. If a task seems to need one, stop and ask.

---

## Phase 1: The First Remnant, basic moves

**Status:** DONE
**Also read:** group E in `ANIMATIONS_PLAN.md`, `Enemy.spawn()` and `Enemy._attachWeapon()`, `tools/blender/build_character_rig.py` (its header)

### Task 1.1: Bake the clips
- [x] `public/models/Orin/character.json`: add the 17 clips from `FirstRemnant.fbx`, and `FirstRemnantGrabVictim` from the paired file.
- [x] Run `npm run build:character -- Orin`. It must print `BUILD_OK` and list the 18 new clips. Note the change in file size.

### Task 1.2: Moveset (`Game/data/enemies/movesets/first_remnant.js`, new)
- [x] `REMNANT_GREATSWORD`: weapon config from the measurements above. The hitbox runs from just past the front hand to the tip, radius about 0.12 before scaling.
- [x] `FIRST_REMNANT_ANIMATIONS`: `FirstRemnantIdle`, `FirstRemnantWalk` for walk **and** jog (the shared `Jog` would swing the sword arm), and the shared reactions as in `GERON_MOVESET`.
- [x] `FIRST_REMNANT_ATTACKS`, with sheet frames divided by 30. Starting values:

| Id | Clip | Opener, range (m) | Next | Damage | Recovery (s) | Notes |
| :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| `combo1_seq1` | `GreatswordSeq1` | Yes, 0 to 3.6 | `combo1_seq2` at 0.9 | 28 | 0.9 | Times from `knight_greatsword.js` (hit 0.26 to 0.42). Slow the wind-up so the hit lands about 0.6 s in |
| `combo1_seq2` | `FirstRemnantCombo1Seq2` | No, `chainRange` 7 | `combo1_seq3`, `combo1_seq3_far` at 0.7 | 36 | 1.0 | `chainRange` is long so a player who backs off still meets the far slam |
| `combo1_seq3` | `FirstRemnantCombo1Seq3` | No, 0 to 3, `chainRange` 3 | | 52 | 1.2 | `lungeHome`, standoff about 2.5. `parryable: false` |
| `combo1_seq3_far` | `FirstRemnantCombo1Seq3Far` | No, 3 to 7, `chainRange` 7 | | 44 | 1.0 | `lungeHome`, standoff about 2.8 |
| `combo2_seq1` | `FirstRemnantCombo2Seq1` | Yes, 5 to 8, weight 2 | `combo2_seq2` at 0.6 | 38 | 1.0 | `lungeHome`, standoff about 3 |
| `combo2_seq2` | `FirstRemnantCombo2Seq2` | No | | 34 | 1.0 | |
| `combo3_seq1` | `FirstRemnantCombo3Seq1` | Yes, 0 to 4.2 | `combo3_seq2` at 0.75 | 36 | 1.0 | |
| `combo3_seq2` | `FirstRemnantCombo3Seq2` | No | | 38 | 1.0 | `hold` at frame 7, one fixed length |
| `combo4_seq1` | `FirstRemnantCombo4Seq1` | Yes, 0 to 4, weight 0.7 | | 48 | 1.2 | `hold` at frame 18, one fixed length. `freeTurn` |
| `turn_sweep` | `FirstRemnantTurnSweep` | Rear only: `rearAngle` 60, `rearChance` 0.6, 0 to 4.2 | | 38 | 1.0 | Active for the whole turn |

- [x] One fixed `hold` length per move, never random. The user removed random holds from the elite.
- [x] The time between two hits of a combo must be at least 0.65 s, so a hit player can still dodge the next one.

### Task 1.3: Boss (`Game/data/bosses/final_boss.js`, new)
- [x] `FIRST_REMNANT_FORM` from `createBossConfig()`: `Orin.glb`, untinted, 3 m, collider radius 0.6, name "Orin, The First Remnant", 1300 health, `intro: { clip: "FirstRemnantRise" }`. Heavy and patient: walk 1.6, chase 3.4, charge 4.2, `attackCooldown` 0.9, `turnRate` 110.
- [x] Default export: id `final_boss`, `forms: [FIRST_REMNANT_FORM]`, and the same `intro` on the def, because the first form reads its intro there. The King joins in Phase 3.
- [x] `MainLoop.js`: spawn it at `(23, 0.2, 19)` in place of the training boss, `triggerRadius` 9, `arenaRadius` 16.

### Checks (greybox)
1. `npx vite build` passes, and there are no console errors or `[BossConfig]` warnings.
2. The sword sits in the hand and rests on the shoulder while it stands and walks. Both hands meet the grip in the swings.
3. With `]` on, the hitbox follows the blade in every move.
4. Stand still: every combo connects, with a gap you can roll in.
5. After the second hit of combo 1, stay close and you get the rolling leap. Back off and you get the far slam.
6. Stand behind it: it answers with the turning sweep. Stand 6 m away: it lunges.
7. The player, Hollow Knight and greatsword elite look and move as before.

---

## Phase 2: Special moves

**Status:** DONE
**Also read:** `Shockwave.js`, `EnemyAI._sendShockwave()`, `_tryRearMove()`, `_updateAttack()` and the heal punish in `update()`, `PlayerCombat.startStep()`

### Task 2.1: Burst and dark rings
- [x] `shockwave` gets three optional fields: `color`, `count` (default 1) and `interval` (seconds). Add them to `createEnemyConfig()`. Geron's ring must look the same as today.
- [x] `Shockwave`: additive blending can't show black, so a ring with a dark `color` uses normal blending with a pale edge.
- [x] `EnemyAI`: `_shockwaveSent` becomes a counter. Ring `n` leaves at `time + n * interval`. The rings stay tied to the attack, so cancelling the attack cancels the rest.
- [x] Only the first ring is harmless to a player the blade already hurt. The second must always be dodged.
- [x] `burst`: opener, 0 to 6 m, `cooldown` 10, `parryable: false`, telegraph, ring at 1.2 s, radius 8, damage 30, recovery 1.5.

### Task 2.2: Grab
- [x] `grab`: opener, 2.5 to 6 m, `cooldown` 14, telegraph, active from frame 31 to 35, recovery 1.5, `lungeHome` with standoff 2.5. Paired distance **2.5 m**, not Geron's 1.35. Hits at 0 s (20), 1.433 s (20) and 2.1 s (35).
- [x] The sword reaches 5 m, but the clip needs the player at 2.5 m. Use a shorter hitbox that ends about 3.3 m from its centre, or a player caught at the tip would visibly slide along the blade.
- [x] Keep the hitbox narrow, so a sideways roll clears it.

### Task 2.3: Roll slash and punch
- [x] `roll_in`: opener, 4 to 7 m, the shared `Roll` clip, about 3 m forward, no damage. Give it an active window after its `stateDuration`, so the hitbox never opens. Leads to `roll_slash` at `comboChance` 1.
- [x] `roll_slash`: `FirstRemnantRollSlash`, damage 36, recovery 1.0.
- [x] `punch`: `Punch_Left`, `closeOnly`, up to 1.5 m, `closeChance` 0.5, damage 14, high poise damage, a hitbox on the left hand. Slow its wind-up to at least 0.4 s: the player's own punch lands in 0.09 s, which nobody can react to at a boss's range.

### Task 2.4: Mirror dodge
- [x] New optional move field `reactsTo: "heavy"` with `reactChance`. The move has `isOpener: false`, so nothing else ever picks it.
- [x] `EnemyAI._tryReaction(player, dist)`: when `player.controls.combat.isHeavy` turns true, roll the chance **once for that swing**. It needs range, cooldown and stamina, and only runs in `CHASE`, `STRAFE` and `CIRCLE_WAIT`. Never in `RECOVER`, or it would dodge out of its own openings.
- [x] `mirror_dodge`: `Backstep`, `lungeAngle: 180`, about 3 m back, 0 to 4 m, `reactChance` 0.45, `cooldown` 6, no damage.
- [x] Check that a backward step stops at a floor edge and at a wall.

### Task 2.5: Plain roll
- [x] `roll`: the shared `Roll` clip with no slash and no damage, like the player's own roll. Separate from `roll_in`, which always leads into the slash.
- [x] First Remnant only, at any health. The King never rolls.
- [x] Settled 2026-12-22: it rolls toward the player to close in, and away or to the side to dodge attacks. It can't be hit for a short part of the roll, like the player.

### Task 2.6: Below 30% health
- [x] Phase 1 lists every normal id. Phase 2 is `{ at: 0.3, transition: { clip: "FirstRemnantDesperate" } }`, lists the changed copies instead, and has a shorter `attackCooldown` (0.6).
- [x] The copies: `combo1_seq1` and `combo1_seq2` always continue, `combo2_seq1` always continues, and `burst` sends two rings 0.6 s apart. Build them from the normal moves with a small helper, so a number is only written once.
- [x] The AI attacks less below 35% health (`_decideStance()`). Raise `pressChance` in this phase to cancel that out.

### Checks (greybox)
1. `npx vite build` passes, with no console errors.
2. The burst's ring is dark and readable on the floor. Roll through it. Geron's slam ring looks the same as before.
3. The grab: caught at different distances, it never slides you far. Rolling sideways avoids it. Blocking and parrying don't.
4. Three grab hits: on the thrust, the blast and the slam. You land on your back and get up. Dying in it ends in YOU DIED as usual.
5. It rolls toward you and slashes without a pause in between.
6. Hug it: it punches you away, and you can see it coming.
7. Use heavy attacks near it: it sometimes steps back, never twice in a row, and never while it recovers.
8. `damage("70%")`: it stops, fog pose, then combo 1 always ends in a slam and the burst sends two rings.

---

## Phase 3: The King

**Status:** DONE
**Also read:** group D in `ANIMATIONS_PLAN.md`

### Task 3.1: Bake his clips
- [x] `public/models/King/character.json`: height 1.8, the shared clips Geron has, the six shared First Remnant attack clips, `FirstRemnantIdle`, `FirstRemnantWalk`, `FirstRemnantGrab` and `FirstRemnantGrabHit`. Add his own clips only if they're exported by then, because a missing action stops the build.
- [x] Run `npm run build:character -- King`, then compare a hand bone's world scale with Orin's, so the weapon fit really is shared.

### Task 3.2: Moveset (`Game/data/enemies/movesets/king.js`, new)
- [x] Copies of `combo2`, `combo3`, `combo4_seq1` and `turn_sweep` from the First Remnant, with `windupSpeed` 0.85, no `swing`, damage about 10% lower and longer recoveries (+0.3 s). `turn_sweep` has `rearChance` 0.35.
- [x] `grab`: as in Task 2.2, `cooldown` 16. The clip names sit together at the top of the file, so his own clips are a one-line change.
- [x] No burst, no player moves, no mirror dodge.

### Task 3.3: First form
- [x] `KING_FORM` in `final_boss.js`: name "The King", 2000 health, walk 1.3, chase 2.4, charge 2.8, `attackCooldown` 1.5, `pressChance` 0.7, `memoriesReward: 0`, no drops.
- [x] `forms: [KING_FORM, FIRST_REMNANT_FORM]`. The def's `intro` becomes the King's. The First Remnant keeps `FirstRemnantRise` as its own.
- [x] Death clip `Death`, as a fallback only: he normally never dies.

### Task 3.4: Change at 65% health, with a full heal
- [x] New optional form field `changeAt` (a fraction of max health, null by default) in `createBossConfig()`. `KING_FORM` has 0.65. Forms without it still change on death, so the training boss keeps working.
- [x] `Enemy.takeDamage()`: health never drops below `changeAt * maxHealth`. Every other way of losing health needs the same limit: ripostes, `damage()` and `kill()`. Falling out of the world still kills.
- [x] `BossEncounter.update()`: when the current form is at its line, start the intermission although it is alive. If it is in a riposte, wait until that ends. Interrupt it with `dropGrab()` and `_cancelAttack()`, then `playScripted()` with `KingTransform` (stand-in: `GuardBreak`), invulnerable.
- [x] `_nextForm()`: hide the old form with `setPresent(false)` before showing the new one. A dead form hides itself, a living one doesn't.
- [x] The boss bar stays up during the change. When the First Remnant rises, it fills from 65% to 100% over about 1.5 s and shows the new name. Check how `BossHPBar` handles a new form first.
- [x] `reset()` during and after the change brings the King back at full health.

### Checks (greybox)
1. `npx vite build` passes, with no console errors.
2. The sword fits his hand, and his cape doesn't cut through it in the wide swings.
3. He feels clearly slower and more readable than the First Remnant.
4. His grab works like the other one.
5. Bring him to 65%: he stops, can't be hurt, and the First Remnant rises in his place. The bar fills back to full under the new name. `kill()` does the same.
6. Die to the First Remnant: the next attempt starts with the King.
7. Cross 65% with a riposte, and while he holds you in a grab: the change still works, and you are let go.

---

## Phase 4: Dark blast, defeat and handoff

**Status:** DONE
**Also read:** `DeathDissolve.js`, `ParticlePresets.js`, `EnemyAI._updateGrab()`

### Task 4.1: Black fog (moved out of this plan)
Dropped on 2026-12-23, see **Clarifications**. The fog and every other effect of the change between forms will be made with the cutscene. Until then the King plays his stand-in clip and the First Remnant replaces him at once. The cutscene can listen to `boss:intermission` and `boss:formChanged`.

### Task 4.2: Dark blast
- [x] A grab hit can have `fx: "darkBlast"`: a short burst of dark particles at the player's chest, on the second hit. Add the field to `createEnemyConfig()`, and keep it in `scaleEnemyConfig()`.

### Task 4.3: Defeat
- [x] The First Remnant's death clip is `BossDefeat`, or `Death` until it exists, with `deathLinger: 6`.
- [x] Tell the user how long the body really stays. The final dialogue will probably need longer, and may need the body to wait for it. That depends on GavMS's dialogue system, so it isn't built here.

### Task 4.4: Handoff
- [x] After the user confirms the phase: update `SKILL.md` Section 1, the roadmap's Milestone 4 and `architecture_and_gotchas.md` Section 11 (`reactsTo`, `farChance`, `windedMax`, `leap.aim`, grab `throw`, phase `stamina`, wave count, color and glow, sphere hitboxes, `fx`).

### Checks (greybox)
1. `npx vite build` passes, with no console errors.
2. The dark blast shows at your chest on the second hit of the First Remnant's grab, and nothing is left behind after it.
3. Geron's grab and the King's grab have no blast.
4. The First Remnant's body stays on the ground for a while after the banner, then dissolves.
5. The burst and Geron's slam send out a wall of cloud. It hurts when it touches you, and a roll gets you through.
6. Fight it once from start to finish without the console commands.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| The sword sits wrong in the hand | Axis signs in the weapon config. Compare with `FirstRemnant.blend` and `GERON_HALBERD` |
| The player or Hollow Knight changes after rebuilding `Orin.glb` | The clip list in the build log, against the old one |
| Leaps land past the player | `lungeHome` standoff, and the hitbox start time |
| A player caught by the grab slides a long way | The length of the grab's hitbox |
| Combo 1 never ends in the far slam | `chainRange` of `combo1_seq2`, and `minRange` of the far slam |
| It never attacks below 30% | Ids missing from the phase's `moves`, or every opener on cooldown |
| It dodges too much | `reactChance` and `cooldown`, and that the roll happens once per heavy attack |

**Assumptions, not tested:**
- The baked `Roll`, `Backstep` and `Punch_Left` look right at 3 m with the long sword in hand.
- An enemy's attack movement stops at floor edges.
- The fight fits the real arena. Leaps cover up to 8 m, and its size hasn't been checked.

## Deviations

**Phase 1**
- `combo1_seq1`: `GreatswordSeq1` is an overhead chop, and with this sword it only comes down in front from 0.38 s, not 0.26 s as for the player. Its hitbox also covers the hands, and it only steps in for a player further than 2.5 m, or the blade passes over a close one.
- `combo2_seq2` and `combo3_seq2` use a shorter `hitboxDelay` than the default, because the blade reaches a close player at the very start of the swing.
- Hits that lead into another one push lightly (`severity` 0.35 to 0.5). With a normal push the rising slash never reached, and the near slam never followed a landed hit.
- `combo1_seq3` can't be parried, `combo1_seq3_far` can.
- After the user's review: every swing plays about 1.5x faster than its clip (`swing`).
- After the user's review: the rolling leap really lifts him 2.2 m (new move field `leap {from, peak, fall, land, height}`, applied in `EnemyAI._applyPhysics`) and hangs 0.6 s at the top (`hold`). The locked-on camera drops and looks up by 0.12 rad per metre (`model.lockLift`, `CameraController.update`). He drifts aside instead of landing on a player under him. A cancelled leap falls with gravity.
- Second review: the near leap now covers 0 to 5.5 m and the far slam 5.5 to 9 m (they were split at 3 m, but a player who just got hit is about 4 m away). The four sweeps play about 2.4x faster than their clips.
- The user will tune the swing speeds again later; don't change them unasked.
- `windupSpeed` and `swing` now also work before a move's hold, not only after it.

**Phase 2**
- New move fields: `harmless` (the hitbox never opens, instead of an active window after the move's end), `iFrames { from, to }`, `faceAngle [min, max]`, `reactsTo`, `reactChance` and `nextDelay` (seconds until the next attack). All are optional and explained in `createEnemyConfig()`.
- The plain roll is two moves: `roll_close` (6 to 9 m, to close in) and `roll_dodge` (out of any player attack, away or to the side). He turns to face the way he rolls, like the player. `roll_in` has the same i-frames, 0.06 to 0.4 s.
- `mirror_dodge` has `reactChance` 0.35, not 0.45: `roll_dodge` gets a try after it, so he dodges about half of all heavy attacks and a fifth of light ones, before cooldowns.
- `roll_slash` stays active until 0.95 s. The blade only reaches the front at 0.84 s.
- The changed copies below 30% have ids ending in `_low`.
- After the user's review: the two rings are 1.2 s apart, not 0.6, because the player's roll takes 0.64 s. The two-ring burst has a recovery of 2.2 s.
- After the user's review: he rolls often, at any health. `roll_dodge` reacts to 60% of swings with a 2 s cooldown, and also out of his own openings once they are 0.7 s old (`reactsAfter`), so one quick hit always lands. New `roll_side` rolls past the player from any distance. `roll_close` starts at 4.5 m. I-frames are 0.03 to 0.45 s. This replaces the roll numbers above.

**Phase 3**
- The King's moves keep a `swing`, at 0.7 of the First Remnant's speed, because Phase 1 sped up those swings after this task was written. Without one, the sweeps would be less than half as fast. `windupSpeed` is the First Remnant's times 0.85.
- The change plays the encounter's `intermission: { clip, duration }`. `clip` is new; `KING_CHANGE` is `GuardBreak` for 3 s. `KING_INTRO` is `FirstRemnantIdle` for 2.5 s. Both are stand-ins.
- The health limit is `Enemy.healthFloor`, used by `takeDamage()` and `takeCriticalHit()`. `damage()` and `kill()` go through `takeDamage()`.
- A fall still kills the King: the kill plane in `MainLoop.js` calls `die()` directly, past the health limit. The First Remnant then starts at the boss's post.
- After a riposte the change waits for the get-up too.
- The training boss is no longer in the scene. Changing on death was tested on this boss with `changeAt` set to null in the page.
- After the user's review: the King uses Geron's grab (`GeronGrab`, `GeronGrabHit`, `GeronGrabVictim`), taken from `GERON_PHASE2_ATTACKS` with `cooldown` 16. The First Remnant keeps his own. This replaces the grab in Tasks 3.1 and 3.2.
- After the user's review: the First Remnant rolls a bit under half as often, about 4.7 times a minute instead of 10.5 against a player who attacks nonstop. `roll_dodge` has a 30% chance and a 4 s cooldown, `roll_side` and `roll_close` weight 0.6 and a 10 s cooldown. This replaces the numbers under Phase 2.
- At the user's request, Geron and the final boss each have a walled 44 m platform in the greybox, at x = 120 and x = 200, reached by fast travel from any Memory Echo (`BOSS_PLATFORMS` in `GreyboxScene.js`, `GREYBOX_BOSSES` in `MainLoop.js`). This replaces the position in the Greybox row.

**Phase 4**
- `darkBlast()` in `ParticlePresets.js` is black smoke, a violet flash behind it and pale sparks. Smoke alone couldn't be seen in the dark arena. It removes itself after 1 s of game time.
- `scaleEnemyConfig()` needed no change: it already copies every field of a grab hit.
- At the user's request, the wave attack is a wall of rolling cloud (`Game/vfx/WaveCloud.js`) instead of a flat ring. Spheres of 0.75 m that spread outward and overlap decide the hit (`Shockwave.js`; `]` shows them). They can touch a player about 0.75 m past `radius`. The First Remnant's is black and violet, through the new `glow` field next to `color`. Without colors it is warm dust, so Geron's slam changed too. This replaces "Geron's ring must look the same" in Task 2.1.
- At the user's request, the First Remnant's grab leaps about 4.2 m, higher than combo 1's rolling leap (3.5 m), and hangs 0.4 s at the top. It catches 1.4 s after it starts instead of 1.0 s.
- At the user's request, the last health phase starts at 40%, not 30%. He has the same moves and dodges at any health, except that the burst sends one wave above 40% and two below (`burst_double`). Below 40% he also gets 1.5x stamina (new phase field `stamina`). The other `_low` copies are gone. This replaces Task 2.6.
- At the user's request, he attacks with longer pauses: `attackCooldown` is 1 s above 40% and 0.75 s below. His stamina is 260 (390 below 40%), and he is out of breath for at most 5 s (new AI field `windedMax`). Rolls no longer count as an attack he can still afford. `roll_dodge` keeps its 4 s cooldown in both.
- At the user's request, he tilts down at the player during the grab's leap (`leap.aim`), and its last hit throws the player 7 m (`throw` on a grab hit, `Player.throwFromGrab()`). It starts at 1.87 s, while the sword comes down, and that hit has no hitstop, because clips keep playing during it. Walls and edges stop the throw.
- At the user's request, the far slam (`combo1_seq3_far`) can also open an attack on a player 5.5 to 9 m away. `farChance` lets him switch to it once a second while he chases.
- With `deathLinger: 6` the body lies there for about 7.5 s and is gone after 9 s.

## Clarifications

- **Approval (user, 2026-12-22):** the First Remnant can also roll normally, just the roll with no slash. Only in the First Remnant form, not as the King. Added as Task 2.5.
- **Approval (user, 2026-12-22):** the fight starts with the King's model and changes to Orin's model when he becomes the First Remnant. A cutscene will carry that change later, so the fog in Phase 4 stays a simple stand-in.
- **Phase 3 (user, 2026-12-22):** the change happens at 65% of the King's health, and he heals to full for the First Remnant. Added as Task 3.4.
- **Task 2.5 (user, 2026-12-22):** the plain roll is used to close in and to dodge, with a short moment where he can't be hit.
- **Phase 4 (user, 2026-12-23):** a cutscene will carry the change between forms, so the black fog and the other transition effects wait for it. Phase 4 is only the dark blast, the defeat and the handoff. This replaces the approval note about a stand-in fog.
