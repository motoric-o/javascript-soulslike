# Ladders Plan

**Status:** IN PROGRESS
**Branch:** `feat/ladder-mechanics`. Other sessions edit this checkout at the same time: re-read a file right before editing it, change only your own lines, and never undo a change you didn't make.
**Written:** December 30, 2026. Updated the same day at `4a0b5ec`: fall damage (Phase 0), sliding down (1.6), the punch and kick buttons (2.2) and the new fall clips (2.4). Feature freeze is Saturday, January 9, 2027.

| Phase | Content | Who | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- | :--- |
| 0 | Falling and fall damage everywhere (greybox) | Coder, then the user judges the feel | No | DONE |
| 1 | The ladder object, and the player climbing and sliding on it (greybox) | Coder | No | DONE |
| 2 | Player punch and kick, stamina, falling off the ladder | Coder, then the user judges the feel | No | DONE |
| 3 | Bandits and guards climb after the player (greybox) | Coder | No | DONE |
| 4 | Fights on the ladder, for both sides | Coder, then the user judges the feel | No | DONE |
| 5 | Kick-down shortcut ladder, world placement, sounds, docs | Coder, then the user plays | No | IN REVIEW |

**Order:** 0, 1, 2, 3, 4. Phase 2 uses the fall damage of Phase 0. Phase 5 needs only Phase 1, except its placement task (5.4), which waits for the new map.
**The clips:** `LandHard`, `LadderFall`, `LadderFallLoop` and `LadderSlide` are all in `BasicMovements.fbx`, `character.json` and `Orin.glb` since December 30. The enemies don't have the ladder clips yet (3.1).
**If time runs short:** Phases 0, 1, 2 and 5 give a complete ladder without enemies. Phase 3 without 4 is not worth shipping: enemies that climb but can't be fought there feel broken.

## Goal

- The player presses interact at the bottom or top of a ladder, climbs up and down, stops on any rung, and gets off at either end.
- Holding sprint on the way down lets him slide down the vertical bars.
- On a ladder, RB (left click) punches up and LB (right click) kicks down. Both cost stamina, and so does being hit.
- A climber who runs out of stamina loses his grip, fights for balance, falls and lands on his back.
- Falling hurts everywhere, not only off ladders: a heavy landing from 6 m, damage from 9 m, death from 24 m.
- Bandits and guards follow the player up and down ladders, and fight there by the same rules.
- One kind of ladder starts folded at the top. Kicking it down opens a shortcut for good.

## Non-goals

- Making or changing animations. They come from the Blender session.
- Jumping off, healing, using items, blocking or shooting on a ladder.
- Fall damage for enemies, except when they fall off a ladder (4.1).
- Changing the present map. Its drops of 9 m or more will hurt after Phase 0; report them, don't move anything.
- Remnants, elites and bosses on ladders.
- Building the new map. Its ladders aren't placed until it exists.
- Changing how any enemy behaves when no ladder is involved.

## Decisions

These are settled. Raise it with the user only if one doesn't work.

| Topic | Decision |
| :--- | :--- |
| Fall damage (user, December 30) | By height, as a share of maximum health. Under 6 m: nothing. 6 to 9 m: hard landing animation, no damage. 9 m: about 17%. 18 m: about 67%. 24 m and more: death. Between 9 and 24 m it is one straight line, `(height − 6) / 18`. |
| Ladder buttons (user, December 30) | RB punches up, LB kicks down. These are the actions `lightAttack` and `block`, so on the keyboard left and right click. |
| Rung spacing | 0.375 m everywhere. A ladder's height is always a whole number of rungs. |
| Moving on the ladder | By script, not by physics. The collider doesn't push or get pushed, but stays on so attacks and bolts still hit. |
| Left and right pose | Clips that exist only for `LadderIdle_R` get a mirrored copy made in code (1.3), so every action works from every rung. |
| Weapons | Stowed on the back and hip, as at a lever. |
| Running out of stamina | Falling happens whether his own attack or a hit used up the last of it. A punch or kick finishes first. Climbing at any speed and sliding are free, so nobody falls by accident. |
| Health at 0 | He falls the same way, and is dead when he lands. |
| Enemy size | The clips fit a body of 1.8 m, but bandits and Guard Knights are 2.1 m and the Veteran 2.2 m. They shrink smoothly to 1.8 m while mounting and grow back while getting off (3.2). Otherwise their hands miss the rungs by up to 0.25 m. |
| How many | At most 3 climbers on one ladder, never closer than 5 rungs (1.875 m) in root height. |

## Context

**Read first:** `.agents/skills/soulslike-dev-handoff/SKILL.md`, its `references/architecture_and_gotchas.md` sections 5 to 7, and the ladder rows of `.agents/docs/animation_polish_guide.md` (search for `LadderUp`).

**What already exists and can be reused**

| Need | Use |
| :--- | :--- |
| A scripted player state | `startFogTraverse` / `_updateFogTraverse` and `startMechanism` / `_updateMechanism` in `Game/entities/Player/PlayerControls.js`: they clear the drink, buffer, knockback and combat, and return early from `update()` |
| Unused states | `STATES.CLIMB` and `STATES.DESCEND` in `Game/entities/Character.js`. Use only `CLIMB`, for the whole time on the ladder. |
| Interaction | `Lever.js` and `OneWayDoor.js` for the shape of an interactable (`position`, `interactRadius`, `refreshNearest`, `update`, `destroy`); `InteractionTarget.js` picks one per tick; `actionPrompt("interact")` for the prompt |
| Saved shortcuts | `MECHANISM_IDS`, `isOpened`, `markOpened` in `Game/scripts/core/Mechanisms.js` |
| Stowing gear | the `handsFree` list in `Player.syncHandProps()` |
| Lying down and getting up | `Knockdown_Launch`, `KNOCKDOWNS` in `Game/combat/knockdowns.js`, `endGrab()` and `GetUp_Back` |
| Punch damage | `UNARMED_ATTACKS` in `Game/data/unarmed.js` |
| Hits, sounds, shake | `HurtboxRegistry.querySweptBlade`, `playSfx(name, { at })`, `shakeCamera` |

**The clips.** All but the last four are in `Orin.glb`. They stay in place, so the game moves the root. The contact points were measured in the built model on December 30: hands and boots land exactly on rungs 0.375 m apart. "Forward" is toward the ladder unless stated.

| Clip | Length | From → to | The game moves the root by |
| :--- | :--- | :--- | :--- |
| `LadderUp` / `LadderDown` | 1.00 s loop | R at 0, L at 0.50 s, R at 1.00 s | ±0.75 m per loop, constant speed |
| `LadderIdle_R` / `LadderIdle_L` | 1.60 s loop | | nothing |
| `LadderMountBottom` | 1.367 s | `Idle` → R | up 0.375, forward 0.179 |
| `LadderDismountBottom` | 1.300 s | R → `Idle` | down 0.375, back 0.179 |
| `LadderDismountTop` | 1.900 s | R → `Idle` | up 1.500, forward 1.205 |
| `LadderMountTop` | 1.967 s | `Idle`, facing out over the edge → R turned by 180° | down 1.500, 1.205 along his starting direction |
| `LadderKickBelow` | 1.100 s | R → R | nothing. Hits 0.367 to 0.500 s, left boot |
| `LadderPunchAbove` | 1.100 s | R → R | nothing. Hits 0.333 to 0.467 s, right fist |
| `LadderKick` | 1.700 s | `Idle` → `Idle` | nothing. Right boot touches the ladder at 0.600 s |
| `LadderSlide` | 1.00 s loop, one held pose | fits after both idles | down, at any speed. Hands and boots are on the rails, nothing reaches the rungs |
| `LadderFall` | 1.200 s | R → the pose of `Knockdown_Launch` at 0.60 s | nothing until 0.83 s, then see 2.4. The right hand swipes past the ladder from 0.43 s, the left hand slips at 0.53 s, the boots leave at 0.73 and 0.80 s, and from 1.07 s on it can be cut to the landing |
| `LadderFallLoop` | 2.00 s loop | the same pose of `Knockdown_Launch`, at both ends | see 2.4. Can be cut to the landing at any time |
| `LandHard` | 1.500 s, 2.86 s in the game | feet touch the floor → `Idle` | nothing. Knee and fist hit at 0.10 and 0.13 s; he can move again from 1.133 s |

**Geometry**, with the root as origin in pose R: right foot on rung 0, left foot on rung 1, left hand on rung 3, right hand on rung 4. Pose L is the mirror image. The rungs are **0.456 m** in front of the root, 0.30 m from the wall, 0.08 m thick, and 0.90 m wide between the rails.

**Root travel during the four one-shot transitions**

- `f` = clip time × 30. `s(t)` is smootherstep, `t³(t(6t−15)+10)`, with t clamped to 0..1.
- Mount bottom: forward `0.1791 · s((f−1.5)/26.5)`, up `0.375 · s((f−19)/21)`.
- Dismount bottom: down `0.375 · s((f−4)/25)`, back `0.1791 · s((f−13)/23)`.
- The two top clips use tables of (frame, metres). Interpolate with a monotone cubic; linear is the fallback, if no jerks are visible.

| Dismount top, frame | 1 | 5 | 9 | 13 | 17 | 21 | 25 | 29 | 33 | 37 | 41 | 45 | 49+ |
| :--- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| Up | 0 | .081 | .221 | .404 | .597 | .812 | 1.035 | 1.218 | 1.343 | 1.421 | 1.468 | 1.491 | 1.500 |
| Forward | 0 | .001 | .004 | .008 | .028 | .122 | .397 | .595 | .812 | 1.000 | 1.129 | 1.182 | 1.205 |

| Mount top, frame | 1 | 5 | 9 | 13 | 17 | 21 | 25 | 29 | 33 | 37 | 41 | 45 | 49 | 53+ |
| :--- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| Down | 0 | 0 | 0 | 0 | .007 | .114 | .258 | .471 | .788 | 1.072 | 1.256 | 1.377 | 1.456 | 1.500 |
| Outward | 0 | .072 | .161 | .233 | .325 | .516 | .668 | .832 | 1.048 | 1.167 | 1.196 | 1.201 | 1.203 | 1.205 |

These come from `../soulslike assets/Rigs & Animations/Movements/orin_anim/ladder_bottom.py` and `ladder_top.py`. If a clip is exported again, compare them with `get_travel_tables()` there.

**Gotchas**

- **The turn in `LadderMountTop` is in the bones, not in the root.** On the tick it ends, add π to the root's yaw and start `LadderIdle_R` with a fade of 0. Any crossfade there shows him spinning.
- One-shot clips start at 0.033 s in the model. The times above already include that. The loops start at 0.
- `playOnce()` keeps the last `timeScale`. Set it to 1 every time.
- `model.setPosition()` ignores collisions. That is wanted on the ladder and dangerous when getting off: the exit spots must be free.
- `applyPhysics` turns to FALL after 0.16 s in the air. The climb branch must return before it.
- `safeSpots.update()` needs `cc.grounded`. Its last flag must also be true on a ladder, or lost memories may float there.
- Dying keeps an enemy's body at the height where it died (`Enemy._beginDeath`). On a ladder it would hang in the air (4.3).
- Enemies give up when the player is more than 8 m higher or lower (`leashHeight`, checked at two places in `EnemyAI.js`). Both planned world ladders are 9 m.
- The greybox has no navmesh and no `scene.mechanisms`.

## Engine changes

None. If one turns out to be needed, follow the project's Engine permission rule first.

---

# Phase 0: Falling and fall damage

**Status:** DONE

**Also read:** `PlayerControls.js` (`applyPhysics`, `updateStates`, `syncAnimation`), `Player.js` (`PLAYER_STATES`, `takeDamage`, `_loseHealth`, `_enterDeath`, `kill`, and the `can…` functions), `Lift.js` around line 317, `MemoryEcho.js` around line 455, `DebugCommands.js`

- [x] **0.1 `Game/data/fallDamage.js` (new): the numbers and two functions.**
  - Values: hard landing from 6 m, damage from 9 m, death from 24 m, and the line starts at 6 m.
  - `fallDamageShare(height)`: 0 below 9 m, 1 from 24 m on, otherwise `(height − 6) / 18`. The step from 0 to 17% at 9 m is intended.
  - `landingKind(height)`: `"soft"` below 6 m, `"hard"` from 6 m, `"deadly"` from 24 m.
  - Both add 0.1 m before comparing. The floors of the new map are exactly 9 m apart, so without this a fall of 8.98 m would do nothing and the next one 17%.

- [x] **0.2 Measure the height (`PlayerControls.applyPhysics`).**
  - Keep `fallPeakY`, the highest point since he last stood on the ground. On the ground it is his present height, in the air the larger of the two. The fall is `fallPeakY` minus the height he lands at.
  - Measure it in every state, not only in `FALL`: he can also roll, attack or be knocked off an edge.
  - A teleport must not count as a fall. Remember his position at the end of `applyPhysics`. If he is more than 1 m away from it at the start of the next call, something else moved him (respawn, fast travel, lift, `goTo()`, cutscene), so reset `fallPeakY`. `Lift.js` also resets it where it resets `airborneTime`.

- [x] **0.3 One landing function.** The same `Land` block stands twice in `applyPhysics`. Replace both with `_land(height)`, called whenever he touches the ground after being in the air.
  - Soft: exactly as now (`LAND`, 0.28 s, broken off by moving), and only if he was in `FALL`.
  - Hard: a new state `PLAYER_STATES.LAND_HARD`. It ends whatever he was doing (attack, aiming, reloading, drinking), clears the input buffer and knockback, and plays `LandHard` with a fade of 0.05 s. He can't move or act for 1.133 s; after that, input breaks off the rest of the clip. He can be hit during it, as in any other state.
  - Without `LandHard` in the model, play `Land` at 0.4 times its speed for the same 1.133 s, and set `timeScale` back to 1 afterwards.
  - Add `LAND_HARD` to the early return of `updateStates` and to the excluded states of `syncAnimation`. `canMove`, `canAct`, `canRoll`, `canBlock` and `canHeal` must be false until 1.133 s.
  - Camera shake and a heavy landing sound for a hard landing, stronger when it costs health. Use sounds that already exist.

- [x] **0.4 The damage (`Player.takeFallDamage(share)`, new).** It takes `share` of maximum health through `_loseHealth()`, so the health bar reacts as usual. Rolling, blocking, parrying and Vitality's absorption don't reduce it. At 0 health, call `_enterDeath()` instead of the hard landing. Don't go through `takeDamage()`: it returns 0 during a roll, so rolling off a cliff would be free.
  - He must not lose health in `DEAD`, `GRABBED` or a cutscene.

- [x] **0.5 Testing.** A debug command `drop(metres)` in `DebugCommands.js` that lifts him straight up by that much and lets go. The 1 m check in 0.2 resets the height at the top, which is right here.

### Checks

1. `npx vite build` passes.
2. `drop(5)`: lands as now. `drop(7)`: hard landing, no damage. He can't move for about a second.
3. With full health: `drop(9)` costs about 17%, `drop(18)` about 67%, `drop(25)` kills. "YOU DIED" appears once, and the memories can be reached.
4. Jump off the greybox platform while rolling, attacking, blocking and drinking. Nothing continues after the landing, and nothing stays stuck.
5. Ride the lift both ways, use fast travel, rest, die and respawn, and use `goTo()` to a lower place: no damage and no hard landing.
6. Run down stairs and steep slopes: no hard landing.
7. Walk through the present map and list each drop that hurts now.

**Stop here for review.** The user judges how long he is locked after a hard landing.

---

# Phase 1: The ladder and climbing

**Status:** DONE

**Also read:** `PlayerControls.js` (`update`, `startFogTraverse`, `startMechanism`, `updateStates`, `applyPhysics`, `syncAnimation`, `updateLockOn`), `Player.js` (`PLAYER_STATES`, `syncHandProps`, `_enterDeath`, `kill`, `respawn`), `Game/scripts/camera/CameraController.js`, `MainLoop.js` from `player.controls.update(dt)` to the interactables, `SceneCleanup.js`

- [x] **1.1 `Game/entities/Ladder.js` (new).** `new Ladder(scene, { id, base, yaw, rungs, folded })`.
  - `base` is on the lower floor, exactly under the rungs. `yaw` is the way a climber faces. The upper floor is at `base.y + rungs × 0.375`; rung `k` is at `base.y + k × 0.375`, and the top rung is level with the floor. At least 8 rungs.
  - Model: two rails and one `InstancedMesh` for the rungs, sharing geometry and material between ladders. The rails end at the upper floor, because `LadderDismountTop` was made without rails above it.
  - A thin static box as collider, tagged `camera_ignore`, so nobody walks through it and the camera doesn't jump.
  - Two interaction points: the **bottom stand** is 0.635 m in front of the rungs, facing the ladder. The **top stand** is 0.749 m behind the rungs, facing out over the edge.
  - Methods: `rootAt(r)` gives the root position with the lower foot on rung `r` (0.456 m in front of the rungs), plus `occupants`, `canEnter(end)`, `enter`, `leave`, `nearestAbove(climber)`, `nearestBelow(climber)`.
  - `canEnter` is false when the ladder is folded, has 3 climbers, or has one within 5 rungs of the entry spot.

- [x] **1.2 `Game/entities/ladderClimb.js` (new): the climbing logic shared by player and enemies.** It holds the clip table, the travel functions and a `LadderClimber` class. It must not know whether a player or an enemy uses it.
  - Data: `ladder`, `rung` (whole number, the lower foot), `side` (`"R"` or `"L"`), `phase`: `mount`, `idle`, `step`, `slide`, `attack`, `dismount`, `fall`.
  - `update(dt, { want })`, where `want` is −1, 0 or 1. It returns events (`rung`, `leftBottom`, `leftTop`, `fell`) for the owner to react to.
  - Mounting at the bottom ends on rung 1 in pose R. Mounting at the top ends on rung `rungs − 4` in pose R.
  - One step is half a loop: 0.5 s and one rung, and it swaps `side`. A step can't be stopped halfway. While the direction is held, the loop simply continues; it doesn't restart on every step.
  - Take the height from the clip's own time, not from a second timer, or the feet will slip.
  - Reversing starts the other loop at the time that matches `side`: 0 for R, 0.5 s for L.
  - Going up from rung `rungs − 4` is the top dismount. Going down from rung 1 is the bottom dismount.
  - A step that would come closer than 5 rungs to another climber doesn't start. He waits in the idle pose.

- [x] **1.3 Mirrored clips (`Game/entities/ladderClips.js`, new).** `registerLadderClips(model)` adds `_L` copies of `LadderDismountBottom`, `LadderDismountTop`, `LadderKickBelow`, `LadderPunchAbove` and, if it exists, `LadderFall`. `LadderSlide` and `LadderFallLoop` need no copy. Look at how `registerShieldClips` and `registerCrossbowClips` add clips.
  - For each bone track, swap `Left` and `Right` in the name. Rotation `(x, y, z, w)` becomes `(x, −y, −z, w)`, position `(x, y, z)` becomes `(−x, y, z)`.
  - Leave accessory and face bones as they are: they aren't symmetric. In the built model, the mirrored `LadderIdle_R` matches `LadderIdle_L` to about 2° or better on all body bones; only accessories and face bones differ more.
  - Without these copies, half of the rungs would have no way to attack or get off.

- [x] **1.4 The player's climb state.**
  - `PlayerControls.startClimb(ladder, end)`: refuse unless `player.canAct()` and `ladder.canEnter(end)`. Clear everything `startFogTraverse` clears, also aiming and reloading, and drop the lock-on. Slide him to the stand spot and yaw in 0.15 s, then start the mount.
  - A branch in `update()` beside FOG_TRAVERSE and MECHANISM. It reads the input, runs the climber, sets position and yaw, updates stamina and gear, and returns.
  - Input: the vertical axis of the stick, or `moveForward` / `moveBackward`. Up is always up, whatever the camera shows. Reading must respect the active input context, as `getMoveDirection()` does; `canMove()` is false here, so that function itself returns nothing.
  - He climbs at 1.25 times the clip's speed (0.94 m/s). Holding `sprint` on the way up brings him to 2.05 times (1.54 m/s) over about 0.6 s, and back down as gradually (`CLIMB_RATE`). It costs no stamina.
  - `verticalVelocity` is 0 and knockback is cleared for as long as he climbs.
  - `endClimb()` is the only way out. It frees the ladder, restores `timeScale` and gives back control. Call it when getting off, on death, in `kill()` and in `respawn()`, and when a cutscene or fast travel starts.
  - Add `CLIMB` to the `handsFree` list and to the excluded states of `updateStates` and `syncAnimation`. `canRoll`, `canBlock`, `canHeal`, `canAct` and `canBeGrabbed` must be false.
  - Lock-on can't be turned on while climbing. The camera stays free; when he mounts at the top it swings behind him with `resetBehindTarget()`.

- [x] **1.5 Greybox and wiring.**
  - `scene.ladders`: an array, filled in `GreyboxScene.js` and destroyed in `SceneCleanup.js`. Don't put them in `scene.mechanisms`, which the greybox doesn't have.
  - `MainLoop.js`: refresh and update them beside the levers, add them to `findNearestInteractable`, and extend the `safeSpots` flag. Prompts: "Climb up", "Climb down".
  - Greybox: a free-standing block, 12 m high and at least 8 × 8 m on top, with a 32-rung ladder. (On a ladder of 9 m he lets go at 7.5 m at the highest, so damage couldn't be tested there.) Beside it a block of 3.375 m with a 9-rung ladder. One even and one odd count, because the pose at the top differs. Keep them 15 m away from the crossbow enemies.
  - A debug command `ladder(top = false)` in `DebugCommands.js` that puts the player at the foot or top of the tall one.

- [x] **1.6 Sliding down.** Holding `sprint` and down lets him slide.
  - Starts from the idle pose or at the end of a step. Fade to `LadderSlide` in 0.12 s. The root moves down at up to 4.5 m/s, reached after 0.5 s. It costs no stamina. He can't attack while sliding.
  - Letting go of either button: he brakes and stops on the next whole rung, then fades to `LadderIdle_R` in 0.15 s with `side` set to `"R"`.
  - He also stops 5 rungs above another climber, and at rung 1. If down is still held there, the bottom dismount follows by itself.
  - Take the height from the speed here, not from the clip: this is the only phase where the clip doesn't drive the root.
  - Until `LadderSlide` is in the model, hold `LadderIdle_R`.
  - Only the player slides. Enemies climb.

### Checks

1. `npx vite build` passes.
2. Climb both ladders up and down. Hands and feet stay on the rungs, without sliding.
3. Stop on every rung of the short ladder, then reverse. No jump in pose or height.
4. Get off at the top and bottom of both. He ends up standing on the floor, not in it, and can walk at once.
5. Mount from the top: he turns once, smoothly, without a spin at the end.
6. Run along the edge above a ladder without pressing interact: nothing happens.
7. The weapon and shield are stowed during the climb and back in his hands afterwards. Try a sword with shield, the greatsword and the crossbow.
8. On the ladder, press roll, block, heal, attack, lock-on and item keys: nothing happens yet, and nothing fires after he gets off.
9. Open and close the system menu while climbing; use `kill()` on the ladder and respawn. Everything works, and the ladder can be used again.
10. Levers, Echoes, NPCs and the lift work as before.
11. Slide from the top to the bottom, and stop halfway on several rungs. No jump in height, and he ends on a rung each time. Getting off at the bottom doesn't count as a fall.

**Stop here for review.**

---

# Phase 2: Attacks, stamina and falling

**Status:** DONE

**Also read:** `Player.takeDamage`, `_enterDeath`, `beginKnockdown`, `updateGrab`, `endGrab`; `Character.consumeStamina` and `updateStamina`; `Game/data/unarmed.js`; `PlayerCombat.tryPunch` and how it queries hits

- [x] **2.1 `Game/data/ladderCombat.js` (new): all numbers in one place.** The hit values are shares of the victim's **maximum** stamina, because enemies have 240 to 320 and the player much less.

  | Value | Punch up | Kick down |
  | :--- | --: | --: |
  | Stamina cost, player | 18 | 24 |
  | Stamina cost, enemy (share of max) | 0.10 | 0.13 |
  | Victim loses stamina (share of max) | 0.30 | 0.45 |
  | Damage | as `UNARMED_ATTACKS.right` | × 1.3 |

  - Any other hit on a climber (sword, bolt, shockwave) takes its normal damage and 0.25 of max stamina.
  - Regeneration on the ladder: half the normal rate while he holds still or climbs, none during an attack. The normal delay after spending applies.
  - A climber who was just hit can't lose more stamina for 0.35 s, so two hits in one tick don't throw him off at once.
  - All of these are starting values for the user to tune.

- [x] **2.2 Punch and kick.**
  - `lightAttack` (RB, left click) punches up and `block` (LB, right click) kicks down. `heavyAttack` and `parry` do nothing on a ladder.
  - Read both presses in the climb branch itself. `_capturePresses()` isn't reached there, and it ignores `block` when he holds a shield or has both hands on his weapon.
  - Presses during a step go into the existing `InputBuffer` under names of their own (`ladderPunch`, `ladderKick`) and start on the next rung. Clear the buffer in `endClimb()`, or an unknown name stays in it.
  - `LadderClimber.attack(kind)` plays the clip for the current `side`. No movement during it.
  - During the hit window, check a capsule at the fist or boot with `querySweptBlade`, radius 0.22 m, following the bone from tick to tick. The capsule reaches 0.3 m past the bone (`LADDER_HITBOX`).
  - One hit per attack. Punches and kicks on a ladder only count for another climber on the same ladder, or for somebody standing within 1.2 m of its ends.
  - Use the punch sounds and a small camera shake, as for a punch on the ground.

- [x] **2.3 Being hit (`Player.takeDamage`).** A branch for `CLIMB`, before blocking and parrying: damage and blood as usual, the stamina loss from 2.1, the hurt animation on top. No stagger, knockback, knockdown or grab. If stamina or health is 0, he falls. While mounting or getting off, he takes damage but can't be thrown off; if his stamina is empty at the end of a mount, he falls then.

- [x] **2.4 Falling.** Shared code in `ladderClimb.js`, phase `fall`.
  1. Play `LadderFall` (or its mirror) with a fade of 0.05 s. The root stays where it is until **0.83 s**: a hit rips one hand off, he is thrown open, lunges for the rung, misses it, loses the other hand and tips over while his boots stay on the rungs. This time belongs to the clip; don't shorten it.
  2. From 0.83 s the root falls with the owner's gravity. It also moves 0.9 m away from the ladder over the first 0.5 s, so he falls behind any climber below. Check with a ray that this space is free; if not, move less.
  3. Find the floor with a ray, ignoring characters. If he is still in the air when the clip ends, go on with `LadderFallLoop`: a fade of 0 after `LadderFall`, and 0.2 s after its mirror, because the loop isn't mirrored.
  4. On impact: put the root on the floor and play `Knockdown_Launch` **from 0.60 s**, with a fade of 0.05 s. That is the moment before its back hits the floor. Its impacts from `knockdowns.js` give the thud, shake and bounces; time them from 0.60 s.
  5. Then get up through the same path as after a knockdown, with the same protection. If he is dead, he stays lying and the normal death sequence runs; its `Death` clip must not play on top.
  - **If his health is 0**, start `LadderFall` at 0.60 s with a fade of 0.12 s. A dead man doesn't hold on.
  - From below 1.0 m (rungs 1 and 2) there is no room to tip over: play `Fall` and `Land`, step back 0.5 m, no damage.
  - Without `LadderFall` in the model, hold `Knockdown_Launch` at 0.50 s during the fall. It looks rough but works. The coder must not wait for the clip.
  - He can't be hit from losing his grip until he has landed, so nothing interrupts the sequence.

- [x] **2.5 Fall damage.** `fallDamageShare()` and `takeFallDamage()` from Phase 0, with the root's height when he let go. The landing is always the one on his back, never `LandHard`. Keep `fallPeakY` equal to his present height while he climbs, slides and falls off, so the fall isn't counted twice.
  - He lets go at least 1.5 m below the top, so on a ladder of 9 m he falls 7.5 m at most and takes no damage. That follows from the user's numbers.

### Checks

1. `npx vite build` passes.
2. Punch and kick from both poses. The body returns to the same rung without a jump.
3. Kick until stamina runs out: the last kick finishes, then he falls, lands on his back, bounces and gets up.
4. Fall from the 12 m ladder near the top, the middle and rung 1. Damage is about 25%, none, and none.
5. With health under a fifth, fall from the top: he dies once, "YOU DIED" appears once, the memories drop at a spot that can be reached.
6. Hold still at low stamina: it comes back slowly. Climb fast for the whole ladder: it costs nothing.
7. Fall with a wall close behind the ladder: he doesn't go into it.
8. Normal punches, knockdowns by Geron and the lying-down protection are unchanged.

**Stop here for review.** The user judges the speed of the fall and the stamina costs.

---

# Phase 3: Enemies climb

**Status:** DONE

**Also read:** `EnemyAI.js` (`update`, `_walkTo`, `_updateChase`, `_updateReturnHome`, `_applyPhysics`, `reset`, `triggerStagger`, the two `leashHeight` checks), `EnemyNavigator`, `EnemyGroupCoordinator.js`, `Enemy.js` (`spawn`, `_placeWeapons`, `resetToSpawn`, `_shouldSleep`), `tools/build-character.js`

- [x] **3.1 The clips in the Bandit and the Guard.** Add the ten ladder clips, `Knockdown_Launch`, `LadderFall` and `LadderFallLoop` to `public/models/Bandit/character.json` and `Guard/character.json`, copying Orin's entries (including `startAtZero`). Then run `npm run build:character -- Bandit` and `-- Guard`.
  - **Ask the user first.** The build overwrites the `.blend` and `.glb` in those folders. Do this after `LadderFall` is exported, so that it is done only once.
  - Compare the older clips before and after. A rebuild takes every clip from the present FBX files, so `Walk`, `Jog` or others may change too.

- [x] **3.2 Config and body (`EnemyConfigSchema.js`, `Enemy.js`).**
  - `climbsLadders`, default false. True for the bandit, the Guard Knight, the Veteran and the two crossbow enemies.
  - `Enemy.spawn()` calls `registerLadderClips` for them.
  - `setStowed(on)`: hides the weapon and the shield while climbing. Work together with `_placeWeapons()` and the dissolve on death; don't detach anything.
  - Body size: ease `model.root.scale` to `1.8 / config.height` of its normal value during the mount, and back during the dismount or while getting up. Everything measured from the body (hurtboxes, lock-on height) must follow. `resetToSpawn()` always restores the full size.

- [x] **3.3 A new AI state, `CLIMBING`.** It belongs with the locked states at the start of `EnemyAI.update()`, before the check whether the player is alive. It runs a `LadderClimber` with gravity off.
  - `triggerStagger`, `triggerStunned`, critical hits and grabs do nothing in this state; ladder hits go through 4.1.
  - In `EnemyGroupCoordinator`: release the attack token on entering, don't count him as waiting, and leave him out of the separation push.
  - Every way out (`reset`, death, `playScripted`, sleeping) calls one `_endClimb()`.

- [x] **3.4 Choosing the ladder.** Neither navmesh connects through a ladder, so this is one explicit link, not a change to the navigator.
  - When: in CHASE, `climbsLadders` is on, and the player is on a ladder or more than 2.5 m higher or lower.
  - Which: a ladder that isn't folded, whose near end is on the enemy's own level (within 1.5 m) and at most 15 m away, and whose far end is on the player's level (within 1.5 m) or which the player is climbing. Take the nearest. Decide again at most every 0.5 s.
  - Then walk to the stand spot with `_walkTo()`, turn, and mount if `canEnter` allows it. Otherwise wait 2 m away in CIRCLE_WAIT.
  - At most 2 enemies use one ladder at a time. The others wait at the end where they are.
  - After getting off he goes back to CHASE.
  - In the two `leashHeight` checks, ignore the height while a ladder is chosen or in use. `leashRange` still counts.
  - Going home: `_updateReturnHome` uses the same link when home is more than 2.5 m higher or lower. If he hasn't arrived after 25 s and the player is more than 20 m away, call `resetToSpawn()`.
  - If the player gets off again while he is climbing, he goes on to the end that is closer to the player.

- [x] **3.5 Greybox.** One bandit and one Guard Knight near the foot of the tall ladder, 20 m from other enemies.

### Checks

1. `npx vite build` passes.
2. Both follow the player up and down. Hands and feet stay on the rungs.
3. The change of size isn't noticeable at normal camera distance. **The user decides this one.**
4. The weapon is hidden on the ladder and back in the right hand afterwards. A crossbow enemy keeps the weapon he had.
5. Lead both to the ladder at once: the second keeps his distance and never overlaps the first.
6. Run away from the top: they give up, climb down again and go to their posts.
7. Rest at an Echo, die, or use fast travel while one is climbing: he is back at his post at full size.
8. Fight every other greybox enemy for a minute. Nothing about them has changed.

**Stop here for review.**

---

# Phase 4: Fighting on the ladder

**Status:** DONE

**Also read:** everything from Phases 2 and 3; `Enemy.takeDamage`, `die`, `_beginDeath`, `_updateDeath`; `beginCriticalVictim` and `_beginGetUp`; `Game/data/fightReport` listeners of `player:damaged`

- [x] **4.1 Enemies take ladder hits.** `Enemy.takeDamage` gets the same branch as 2.3: damage, no poise, stagger or block. His stamina plays no part: the third hit of one climb, of any kind (`ENEMY_HITS_TO_FALL`), makes him fall with the code from 2.4, takes the fall damage and gets up through the GET_UP state. The player gets the reward if the fall kills him.

- [x] **4.2 Enemies attack.**
  - Punch when the player is above and within reach (1.6 to 1.95 m between the roots), kick when he is below within the same distance. The minimum spacing of 5 rungs is 1.875 m, so two neighbours can always reach each other.
  - Wait 0.3 to 0.7 s between attacks, and 0.25 s after arriving within reach (`ENEMY_WAIT`). His attacks cost him no stamina.
  - An enemy at the top may mount and kick down when the player is climbing at least 7 rungs below the top. Otherwise he waits 2 m from the edge, so the player can get off.
  - Only the whoosh of the player's punch, no warning sound.

- [x] **4.3 Dying on the ladder.** `die()` on a ladder starts the fall first. The death sequence (dust, loot, dissolve) begins on landing, at the landing spot, and lies on its back instead of playing the normal death clip. The collider stays off as now.

- [x] **4.4 Bolts and other hits.** A player's bolt or a swing from the ground hits a climbing enemy as "any other hit" (2.1). Enemy bolts do the same to the player. Crossbow enemies may shoot at a climbing player, but not while they climb themselves.

### Checks

1. `npx vite build` passes.
2. Kick a bandit below you: the third kick throws him off. He lands, gets up and climbs again.
3. Stay below a guard and let him kick: the player has time to answer, and falls when his stamina is gone.
4. Punch an enemy above you until he falls. He falls behind you, not through you.
5. Kill one on the ladder: he falls, dissolves on the floor, and his loot can be reached.
6. Wait at the top, then the bottom, while one arrives. Neither side is stuck or helpless for long.
7. Fight two at once on the ladder for a few minutes. Nobody hangs in the air, freezes or stays small.
8. Backstab, riposte, block and parry on the ground are unchanged for both enemies.

**Stop here for review.** The user judges the damage, costs and waiting times.

---

# Phase 5: Shortcut ladder, world, sounds, docs

**Status:** IN REVIEW

**Also read:** `Game/scenes/WorldMechanisms.js`, `Mechanisms.js`, `SaveGame.js`, `DebugCommands.js`, `Game/entities/Lever.js`, `Game/audio/SoundFX.js` (`SOUND_BANK`, `updateFootsteps`)

- [x] **5.1 The folded ladder (`Ladder.js`).** With `folded: true` and its `id` not yet in `isOpened`, a bundle 1.00 m high stands at the edge above, and only the top has a prompt: "Kick down the ladder". At the bottom: "The ladder is raised", without an action.
  - He stands 0.50 m from the bundle and plays `LadderKick` through `startMechanism()`. At 0.600 s the ladder comes loose: it drops to its full length in about 0.35 s, with two short bounces, dust and a camera shake at the floor.
  - Then `markOpened(id)`. The ladder is usable when it has settled. Loading a save shows it already down.
  - The bundle must stand on the edge without blocking the way: the climbing spot at the top is the same after it is open.

- [x] **5.2 Debug and saves.** `openAll()`, `closeAll()` and `mechanisms()` must include ladders. An id that is saved but no longer exists must not cause an error. Greybox: make the short ladder a folded one with the id `LADDER_TEST`.

- [x] **5.3 Sounds.** Hand and foot on a rung (from the `rung` event, quieter for enemies), sliding along the rails, losing the grip, the kick against the ladder, the ladder dropping and hitting the floor. Use files that are already in `public/sounds/`, pitched as needed, and list which ones were used as placeholders. Footsteps must stay silent on the ladder.

- [x] **5.4 World placement. Waits for the new map.** One table, `LADDERS`, in a new `Game/scenes/WorldLadders.js`: id, marker name, rungs, folded. The marker gives `base` and `yaw`. Known so far: the forest cliff (27 to 18 m) and town ladder T1 (9 to 0 m, folded, kicked down from the market). Both are 9 m, so 24 rungs.
  - What the map needs: 2 × 2 m of flat, free floor at both ends, a flat wall behind the rungs (0.30 m), 1.5 m free behind the climber, and navmesh up to both stand spots.
  - The map is Hans-Maulana's work. Tell the user which markers are needed instead of adding them to the map file.

- [x] **5.5 Documents.** Fall damage and `drop()` as well as the ladders: the handoff snapshot in `SKILL.md`; a ladder section in `architecture_and_gotchas.md` (shared climber, mirrored clips, the π turn, enemy size, `LADDERS`); the ladder rows in `animation_polish_guide.md`: the game plays them now. Remove finished items instead of ticking them.

### Checks

1. `npx vite build` passes.
2. Kick the folded ladder: the drop starts exactly when the boot touches it. Climb it down and up.
3. Save, close the page, continue: it is still down. `closeAll()` folds it again.
4. From below, the folded ladder can't be used, and enemies ignore it too.
5. Every sound is heard once per event, also with two climbers.
6. Once it is placed in the world: both ladders in both directions, with and without enemies, and dying on each.

**Stop here for review.**

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| Hands or feet slide on the rungs | height taken from a second timer instead of the clip time (1.2); an enemy's scale (3.2) |
| He spins when mounting from the top | the fade at the end must be 0, in the same tick as the π turn |
| A mirrored clip twists an arm | bone names that were not swapped, or a rest pose that isn't symmetric (1.3) |
| He sinks into the floor or gets pushed when getting off | the exit spot, and the collider touching the edge; keep the foot gap of 0.0205 as `Lift._keepFootGap()` does |
| Damage after a lift ride, fast travel or respawn | a height that wasn't reset (0.2) |
| Player or enemy stuck in the state for good | a way out that skips `endClimb()` or `_endClimb()` |
| An enemy stays small | `resetToSpawn()` and falls during the mount |
| Enemies climb up and down forever | the 2.5 m limit and the 0.5 s decision time (3.4) |
| Rebuilt enemies walk differently | the older clips in the shared FBX (3.1) |
| Kicking from above is too strong | the victim's stamina share and the enemy's waiting time (2.1, 4.2) |

## Assumptions to check while coding

- No ladder has been seen in the game yet. The clips were measured from the model file only, and the user's review of them is still open.
- The Bandit and Guard rigs play Orin's clips with the same contact points after scaling. Check this first in Phase 3.
- `Knockdown_Launch` can be started at 0.60 s by setting the action's `time` after `playOnce()`.
- Changing `model.root.scale` while the game runs doesn't disturb the hurtboxes or skinned bounds.
- Nobody has decided whether enemies should take fall damage off a ledge. This plan leaves them out.
- The slide speed, the 1.133 s lock and the two seconds of balancing haven't been played.
- Nothing in 2.1, 4.2 or 2.4 has been played. All are starting values.

## Clarifications

- **`LandHard`:** the user will say when the clip is ready (December 30). It has been in the model since later that day; the slow `Land` is only a fallback.
- **After the first review of Phase 1 (December 30):** a longer pause after a hard landing with smoother poses; climbing never costs stamina, not even fast; the fast climb builds up gradually like sprinting; both climbing speeds are higher.
- **When approving Phase 1 (December 30):** stamina also comes back while he climbs, and both climbing speeds are about 10% lower than after the first review.
- **When approving Phase 2 (December 30):** ladder punch up and kick down always play the second `swingPunch` sound (`file: 2`). Own attacks never cause a fall at 0 stamina (and cannot start when stamina is 0); a climber only loses grip and falls when hit to or at 0 stamina (`slipPending`). User approved rebuilding `Bandit` and `Guard` (Task 3.1) and running Phases 3–5 continuously.
- **After testing Phases 3–5 (December 30):** enemies' ladder punches and kicks play only the whoosh; enemies fall after about 3 hits; they attack faster.
- **Same day, second round:** a rung sounds like the greave steps on concrete (`ladderRung`); i-frames from the interact press until the player is on the ladder; the flask works on a ladder; ladder punches do 4 damage and kicks 7, for the player and the enemies, without Strength.

## Deviations

- **0.2:** the controller already counts him as grounded up to 0.47 m above the floor, so a 9 m drop measured 8.75 m and cost nothing. `applyPhysics` now adds the gap that is left under his feet (`getGapToFloor()`, new in `Game/entities/groundChecks.js`). After that every drop measured within 0.05 m. Phases 2 and 5 can rely on the height given to `_land()`.
- **0.3:** a hard landing ends his actions through the existing `beginGrabbed()`, which already clears the attack, drink, pick-up, echo, roll, buffer and knockback.
- **0.3:** a fall that ends in `GRABBED`, `GET_UP`, `CRITICAL`, `BONFIRE_REST`, `FOG_TRAVERSE` or `MECHANISM` does nothing: no hard landing and no damage.
- **0.3:** without `LandHard`, the slow `Land` lasts 1.33 s. Input breaks it off after 1.133 s, like the real clip.
- **0.5:** `drop()` and `goTo()` share the new helper `moveNow()`.
- **1.1:** `CLIMBER_GAP` and the other measurements are in `ladderClimb.js`, and `Ladder.js` imports them.
- **1.2:** the root is placed twice: in the tick, and again before every drawn frame by `LadderClimber.applyPose()` (called first in MainLoop's render callback). The clips advance per drawn frame, so the tick alone would let hands and feet slip. Phase 3 needs the same call for enemies.
- **1.2:** there is one more event, `turned`, after the half turn at the top. The phase before `mount` is called `approach`.
- **1.4:** the glide to the ladder takes 0.15 s or longer, at 3 m/s on average, because he may start up to 1 m away.
- **1.4:** until 2.3 exists, a hit on the ladder staggers him as on the ground, and `update()` then lets go of the ladder, so he falls off (`endClimb()`).
- **1.5:** the tall ladder is at (26, 0, 6.3) with yaw π, on the sunny side of its block; the first place was too dark to see him. The short one is at (15, 0, 5.3).
- **0.3:** the hard landing now locks him for 2.14 s instead of 1.133 s, and its whole clip takes 2.86 s. `Game/entities/landHardClip.js` (new) stretches the hold and the rise when the model loads and smooths the limbs that touch nothing; the clip in Blender is unchanged. It also holds the `HARD_LANDING` times, worked out from the source frames, so sounds and dust stay on the contacts. If the clip is changed in Blender, check its contact frames there.
- **0.3:** walking now breaks off the end of the landing too. `getMoveDirection()` returned nothing during `LAND_HARD`, so only buttons did.
- **2.2:** `LadderClimber` knows its `owner`, only to recognise him in hits. `findHits()` returns whom the fist or boot touches; the owner deals the damage and passes `ladderStamina` in the hit info. Phase 4 needs `Enemy.takeDamage` to read it.
- **2.3:** `LadderClimber.canSlip` says when an empty bar makes him fall, and `shake()` handles the 0.35 s. A hit that kills him while he gets on or off takes effect at the end of that clip.
- **2.4:** a climber between two rungs first settles on the nearer one within 0.12 s, because the clip's boots fit only whole rungs. He leaves `ladder.occupants` when he lets go, so others can pass.
- **2.4:** the landing doesn't use `takeFallDamage()`: `Player.landFromLadder()` takes the health itself, because he is locked by then, and `Death` would play over the fall. If it kills him, `endGrab()` starts the death sequence once he lies still. Sword and shield stay on his back until he gets up (`grab.stowed`).
- **2.4:** the low fall (rungs 1 and 2) ends in the normal soft landing through `_land(0)`.
- **3.5:** the greybox ladder bandit and Guard Knight spawn at `(22.5, 0.2, 8.0)` and `(29.5, 0.2, 8.0)` so they stay outside the crossbow guard's 13 m aggro range at `(25, 0.2, 23)`.
- **5.2:** `openAll()` and `closeAll()` reload the greybox when invoked from the greybox (instead of jumping to `world`), so `LADDER_TEST` can be toggled in place.
- **5.4:** `WorldLadders.js` is wired into `WorldScene.js` and silently skips entries whose markers (`LADDER_FOREST_CLIFF`, `LADDER_TOWN_T1`) are not yet in `markers.json`.
- **4.2, fixed after the user's test (enemies never hit him):** three causes. They stopped 6 rungs away, where the fist doesn't reach; now they come to the minimum of 5. At 5 rungs a punch still missed when the two climbers rested on opposite feet, so `LADDER_HITBOX.length` went from 0.1 to 0.3 m (for the player too). `_strikeOnLadder()` read `damage` and `poiseDamage`, but the fields are `baseDamage` and `basePoiseDamage`, so a hit would have done `NaN` damage.
- **4.2:** an enemy strikes at somebody on the floor at an end only if he is within 0.6 m sideways (`LADDER_REACH_SIDE`). Otherwise he keeps climbing instead of punching at the air below the edge.
- **2.4 / 4.1:** the fall's floor check ignores the player's body (new tag `player_body`). An enemy knocked off above him landed on his head, got up and fought there.
- **Healing on ladders (added after Phase 5):** he drinks only while resting on a rung. A press while he climbs or slides stops him at the next one. The left arm and head play `LadderHeal` over `LadderIdle_R/L_Drink` (made in `ladderClips.js`), the right hand holds on, and he can't climb or strike meanwhile. A hit stops the drink, as on the ground.
- **2.1:** `LADDER_BASE_ATTACK` is gone. `LADDER_ATTACKS` holds `damage` and `poiseDamage` itself.
