# Core Mechanics Polish Plan

- **Status:** DONE
- **Target:** movement and ledges, hit reliability, blocking animation, punching, two-handed stance
- **Written against:** `development` at `1c246fd`
- **Suggested branch:** `feat/core-mechanics-polish`
- **Next plan:** `WORLD_POPULATION_PLAN.md`, after this one is `DONE`
- **Issues file:** `.agents/issues/CORE_MECHANICS_POLISH_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Steep slopes, standing off ledges, enemies walking off edges, two small bugs | No | DONE |
| 2 | Attack timing and a close-range hitbox, for the player and enemies | No | DONE |
| 3 | Full-body blocking | No | DONE |
| 4 | Punching with an empty hand | No | DONE |
| 5 | Two-handed stance | No | CANCELED |

Follow `.claude/CLAUDE.md`. Stop for review after every phase.

## Goal

The player will notice that:
- Steeper ground in the Forest can be climbed, and standing in the air beside a ledge is no longer possible.
- Enemies stop at edges instead of walking off.
- Damage lands while the blade is visibly swinging, and point-blank attacks don't pass through the target.
- Blocking uses the whole body when standing still, and the whole upper body when moving with a two-handed grip.
- An empty hand punches.
- Two-handing a weapon looks two-handed while standing, walking and jogging.

## Non-goals

- Anything in the teammates' backlog: audio, weapon and shield models, icons, world markers, enemy spawn and patrol points, loot spots, fog gates, lighting, VFX, menus, loading and ending screens, map dressing and map scripting.
- Map, collider, navmesh and marker files. `WorldScene.js`.
- New enemies, elites and group alerts. They are in `WORLD_POPULATION_PLAN.md`.
- New Blender clips. Phases 4 and 5 use temporary poses, and baked clips replace them later.

## Engine changes

None. If a task seems to need one, stop and ask.

## Measured facts

Measured outside the game with the real `Orin.glb`, hurtboxes, map collider and Rapier. Nothing has been seen in-game yet.

| Finding | Detail |
| :--- | :--- |
| Ledge bug | The capsule's round bottom rests on the platform corner, so the body can hang up to 0.4 m past the edge |
| Forest slopes | The climb limit is 45°. About 1,500 m² of the 13,400 m² terrain is between 45° and 55° |
| Climb limit at 55° | Spots the player can't leave: 4 of 360 test walks before, 1 of 360 after. The player can't get further out of bounds than before |
| Enemies near the greybox edge | 27 of 60 simulated 20-second fights end with the enemy falling off. 0 of 60 with the Task 1.3 check |
| `slash_1` and both greatsword light attacks | Damage starts after the blade has already swung past |
| Two-handed grip | An arm reaches 0.41 m. In Idle, Walk, Jog and `SwordSeq2` the left hand can never reach the sword, at up to 2.5 times that distance |
| `WeaponBlock` | The left hand can always reach the grip. The waist turns about 20°, and today's mask drops that turn |

Hit rate at 0.9 to 1.1 m, up to 30° off-centre, against a target standing still:

| Attack | Now | New timing | New timing + close-range hitbox |
| :--- | :--- | :--- | :--- |
| Shortsword light 1 / light 2 / heavy | 100 / 93 / 78% | 100 / 93 / 73% | 100 / 100 / 100% |
| Greatsword light 1 / light 2 / heavy | 28 / 13 / 80% | 100 / 100 / 78% | 100 / 100 / 100% |
| Enemy `slash_1` / `slash_2` / `heavy_cleave` | 30 / 60 / 60% | 100 / 83 / 60% | 100 / 98 / 98% |

**Gotchas for every phase:**
- Three.js keeps an action's `timeScale` between plays, and attacks share clips. Always set it, including back to 1.
- `createEnemyConfig()` copies attack fields one by one. Add every new field to its `attacks` mapping or it is dropped.
- `model.getPosition()` returns a live vector.
- The skeleton updates per render frame, but physics runs at 60 Hz. Code that edits bones after the mixer must follow the stored-quaternion pattern in `PlayerControls.updateSwordCarryPose()`, or the rotation builds up.
- The greybox has no navmesh. Everything must work there and in the world.

---

## Phase 1: Movement and ledges

**Status:** DONE
**Also read:** `PlayerControls.applyPhysics` and `getMoveDirection`, `EnemyAI._applyPhysics`, `_flipIfBlocked` and `update`, `Player.spawn`, `Enemy.spawn`, `Physics.raycast`

### Task 1.1: Steeper slopes
- [x] In `Player.spawn()` and `Enemy.spawn()`, change `setMaxSlopeClimbAngle` from 45° to 55° and `setMinSlopeSlideAngle` from 30° to 50°. Put both values in one shared place, for example the module in Task 1.2. Enemies get them too, so they can follow the player.

Don't add an "unstick" nudge for the last stuck spot. It was tested, and it lets the player creep up cliffs.

### Task 1.2: No standing beside a ledge
- [x] Create `Game/entities/groundChecks.js` with `getLedgePush(model, cc)`, returning a horizontal unit direction or `null`:
  - Return `null` when not grounded.
  - Cast 5 rays down from 0.4 m above the feet, length 1.0: at the centre, and 0.15 m away on each side. If any hits, return `null`.
  - Otherwise cast 8 rays in a ring of radius 0.55. Add up the directions that hit. Return the opposite direction, or `null` if the sum is shorter than 0.3 (ground on both sides).
  - Ignore the character itself and the tag `enemy`.
- [x] In `PlayerControls.applyPhysics()` and `EnemyAI._applyPhysics()`, add the push at 3 m/s to the horizontal movement before the horizontal pass. Skip it during critical attacks and while resting.

**Why:** the character slides off and falls within about 0.35 s instead of hanging. Up to about 0.15 m of overhang is still allowed, so edges don't feel slippery.

### Task 1.3: Enemies stop at edges
- [x] In `groundChecks.js`, add `limitToGround(model, vel, dt)`. Cast a ray down 0.3 m ahead (plus this tick's movement), from 0.5 m above the feet, length 2.0, so drops up to 1.5 m are allowed. If there is no ground, try only the x part and then only the z part of the movement. If neither has ground, stop.
- [x] In `EnemyAI._applyPhysics()`, apply it to the enemy's own movement, which covers walking, circling, attack lunges and separation. **Don't** apply it to knockback, so the player can still knock enemies off.
- [x] Pass the original velocity to `_flipIfBlocked()`, so a circling enemy turns around at an edge.
- [x] If an enemy in `CHASE` is stopped completely by an edge, play Idle instead of jogging on the spot.

### Task 1.4: Small bugs
- [x] `getMoveDirection()`: return zero unless the `GAMEPLAY` context is active, and always read from that context. This stops walking while a menu is open (known issue 1).
- [x] `EnemyAI.update()`, the `!playerAlive` branch: an `IDLE` enemy stays idle. Any other enemy cancels its attack, switches to `RETURN_HOME` and walks home without checking for aggro (known issue 2).

### Checks
1. `npx vite build` passes.
2. Greybox ramp platform: walk slowly off each side and stop halfway. You stand with your feet on it, or you fall.
3. Greybox edge: fight a knight there for 2 minutes. It never walks or lunges off. A heavy hit can still knock it off.
4. World, Forest: climb the slopes where you got stuck. You can always get out.
5. World: stairs, the camp and the castle entrance feel the same as before, with no sliding on normal ground.
6. Hold W and open each menu: the player stops.
7. Die in a fight: the enemy walks home.

---

## Clarifications

- Walking while a menu is open is intentional, not a bug. Menus only block actions (attack, interact, block, roll and so on). The `getMoveDirection()` part of Task 1.4 was reverted and check 6 no longer applies.

## Deviations

- Phase 5: canceled by the user and the IK code reverted. The two-handed stance will be animated instead.
- Phase 4: punches (including heavy) give no attack i-frames (user request).
- Climb and slide limits are 65°/60°, not 55°/50°. The player was hard stuck at (46.2, -15.4, 38.6), a crease between 61° and 63° faces, which only frees at 64° or more. An offline reachability run at 65° showed no growth in the reachable bounds.
- Greybox ground is now 64x64 and both knights spawn further from the Memory Echo (user request, for testing).

## Phase 2: Hit timing and close range

**Status:** DONE
**Also read:** `PlayerCombat.startStep`, `update` and `_checkBladeHitbox`, `EnemyAI._startAttackMove`, `_updateAttack`, `_cancelAttack` and `_checkBladeHitbox`, `HurtboxRegistry.querySweptBlade`, `EnemyConfigSchema.js`

### Task 2.1: Wind-up field
- [x] New optional attack field `windup: { clipTime, duration }`: the first `clipTime` seconds of the clip play over `duration` seconds, then the clip continues at normal speed. Add it to the `attacks` mapping in `createEnemyConfig()`.
- [x] Player: set `currentAction.timeScale` in `startStep()` after `playOnce()`, to `clipTime / duration` or 1. Set it back to 1 in `update()` once the timer passes `duration`, and in `cancelAttack()` and `endAttack()`.
- [x] Enemy: the same in `_startAttackMove()`, `_updateAttack()` and `_cancelAttack()`.

**Why:** this moves the visible swing to where the damage already is. Moving the damage earlier instead would make the greatsword as fast as the shortsword.

### Task 2.2: New timings
- [x] Change only these values. Combo, cancel, lunge and damage numbers stay.

| File | Attack | `activeStart` to `activeEnd`, old | New | `windup` (clip to duration) |
| :--- | :--- | :--- | :--- | :--- |
| `iron_shortsword.js` | combo 1 | 0.20 to 0.47 | 0.20 to 0.36 | none |
| | combo 2 | 0.20 to 0.47 | 0.20 to 0.40 | none |
| | heavy | 0.53 to 0.82 | 0.55 to 0.76 | none |
| `knight_greatsword.js` | combo 1 | 0.38 to 0.66 | 0.38 to 0.54 | 0.20 to 0.38 |
| | combo 2 | 0.38 to 0.66 | 0.38 to 0.58 | 0.20 to 0.38 |
| | heavy | 0.56 to 0.86 | 0.56 to 0.79 | none |
| `sword_knight.js` | `slash_1` | 0.36 to 0.62 | 0.36 to 0.52 | 0.20 to 0.36 |
| | `slash_2` | 0.30 to 0.54 | 0.30 to 0.50 | 0.20 to 0.30 |
| | `heavy_cleave` | 0.54 to 0.82 | 0.55 to 0.77 | none |

The player's attack i-frames end at `comboWindowStart - 0.08`, so shorter windows don't change them.

### Task 2.3: Close-range hitbox
- [x] Create `Game/combat/closeRange.js` with one shared query. It tests a short capsule in front of the attacker's chest, through `HurtboxRegistry.querySweptBlade()` with the same start and end and 0 substeps:
  - height: 0.55 × the character's height
  - from 0.15 m to 0.75 m ahead along `facingYaw`, radius 0.3
- [x] In both `_checkBladeHitbox()` functions, run it after the blade query, from the **middle** of the active window until its end. Only add targets that aren't in `hitTargets`.
- [x] Use the same damage code for both queries, so a target is hit once per swing and parry, block and i-frames keep working. Enemies must still ignore other enemies.
- [x] Draw it with the debug hitboxes (`]`) in a different colour.

**Why this shape:** the blade gets the first chance, so normal hits keep their exact contact point. The extra volume only covers the space the sword passes over at point-blank range. It doesn't reach behind or beside the attacker. Making the blade thicker instead would also cause hits from too far away.

### Checks
1. Debug hitboxes on: for all 9 attacks, the red blade shape shows only while the sword visibly swings.
2. Stand touching an enemy, slightly off-centre: every light and heavy attack hits, with both weapons, once per swing.
3. An attack facing away from an adjacent enemy misses.
4. Greatsword: the wind-up is visibly slower, and attacks take as long as before.
5. Enemy attacks can still be rolled through, parried and blocked.
6. Cancel a greatsword attack with a roll, then attack with the shortsword: normal speed.

**Tell the user at review:** knights will hit noticeably more often, because many of their attacks used to pass through the player. If they feel too hard, lower `damage` in `sword_knight.js`. Don't bring the timing bug back.

---

## Phase 3: Full-body blocking

**Status:** DONE
**Also read:** `PlayerControls.syncAnimation`, `Player.registerFallbackAnimations`, `setTwoHanding`, `ModelObject` `play`, `playOverlay` and `stopOverlay`, `filterClipByBones`

### Task 3.1: Standing still
- [x] In `syncAnimation()`, when blocking in `IDLE` and not healing, play the whole clip as the base animation: `ShieldBlock`, or `WeaponBlock` when two-handing. Stop the `upper` overlay at the same time, with the same fade of 0.12 to 0.15 s.
- [x] When moving, go back to today's overlay and masked walk or jog. Start the overlay and the base fade on the same tick.
- [x] If a baked clip is missing, keep today's behaviour.

### Task 3.2: Two-handed block while moving
- [x] `WeaponBlock_Upper` already covers the torso, head and both arms, but the clip's turn is in the waist (`LowerTorso`), which also moves the legs and so is left out. When building the clip in `registerFallbackAnimations()`, add that turn to the `UpperTorso` rotation, for every key:

```js
// idle = first frame of Idle, block = WeaponBlock at time t, root = HumanoidRootPart
upper(t) = inverse(idleRoot * idleLower) * blockRoot(t) * blockLower(t) * blockUpper(t)
```

- [x] Read the tracks through their interpolants, because the key times can differ. Build a new clip and never edit the source clip. The bone order is `HumanoidRootPart` > `LowerTorso` > `UpperTorso`.

### Checks
1. Hold block while standing: legs, torso and arms take the guard stance, with a shield and with a two-handed weapon.
2. Start and stop walking while blocking, 10 times: no snap, twitch or half-raised arm.
3. Two-handed block while jogging: the whole upper body turns into the guard and the legs keep jogging.
4. Block a hit, get guard-broken, roll, attack, heal and switch grip while holding block: each looks right, and returns to the guard.
5. Looking at a locked-on enemy still works while blocking.

---

## Phase 4: Punching

**Status:** DONE
**Also read:** `PlayerCombat.requestPunch`, `requestLightAttack`, `requestHeavyAttack`, `startStep` and the combo part of `update`, `PlayerControls.updateStates` and `tryLightAttack`, the `Punch_*` clips in `Player.registerFallbackAnimations`

**What exists:** `requestPunch()` and temporary `Punch_Right` and `Punch_Left` clips are already there, but unfinished:
- The left punch never sets the `ATTACK` state, so the idle animation replaces it on the next tick.
- The clips only contain the torso and one arm. *Assumption: the other bones snap to the model's default pose.*
- Punches don't chain, and a heavy attack with an empty right hand does nothing.

### Task 4.1: Punch data
- [x] Create `Game/data/unarmed.js` with `right`, `left` and `heavy` attack steps. Move the numbers out of `requestPunch()`. `heavy` is a slower right punch: 1.8 × damage and poise damage, 18 stamina.

### Task 4.2: Input rules
- [x] Light attack with an empty right hand: punch right. If the left hand is also empty, repeated presses alternate right and left.
- [x] Block button with an empty left hand, not two-handing: punch left. This also works with a weapon in the right hand.
- [x] Heavy attack with an empty right hand: heavy punch.
- [x] Add `tryPunch(hand)` in `PlayerControls`, next to `tryLightAttack()`, so every punch sets `ATTACK`, resets the act state and stops overlays.
- [x] Let punches use the existing buffer and combo windows. Remember what was buffered (light, heavy or left), so a buffered light after a left punch starts the sword combo if a sword is equipped.
- [x] Punches can't riposte or backstab.

### Task 4.3: Temporary clips
- [x] When creating the temporary punch clips, fill in every missing bone from the first frame of `Idle`.
- [x] Keep the names `Punch_Right` and `Punch_Left`. Baked clips with those names in `Orin.glb` replace them without code changes, and then only the timings in `unarmed.js` need tuning.

### Checks
1. Unequip both hands: light attacks alternate right and left, heavy is slower and stronger, and the block button punches left.
2. Sword only: light swings the sword, and the block button punches left.
3. Shield only: light punches right, and the block button still blocks.
4. No bone snaps to a T-pose. Legs stay planted.
5. Punches hit at point-blank range, cost stamina, and can be cancelled into a roll.

---

## Phase 5: Two-handed stance

**Status:** CANCELED
**Also read:** `PlayerControls.updateSwordCarryPose` and `updateHeadLookAt`, the render callback in `MainLoop.js`, `Player.setTwoHanding`, `EquipableItem._createPlaceholderBladeMesh`

**IK or new animation? Both, for different parts.** The one-handed clips hold the sword too far from the left shoulder, so left-hand IK alone can't reach it. This phase poses both arms in code for standing, walking and jogging. Two-handed **attacks** need real clips. When those exist, the same IK keeps the left hand on the grip.

### Task 5.1: Arm IK
- [ ] Create `Game/combat/TwoHandPose.js` with a two-bone IK solver (shoulder, elbow, hand, target, elbow direction, weight). Limit the target to 98% of the arm's length. Elbows point down and out.
- [ ] Follow the stored-quaternion pattern from the gotchas, for all bones it changes.

### Task 5.2: Stance
- [ ] Right hand: move to a point in front of the chest, defined relative to `UpperTorso` so it sways with the body. Start near `(-0.05, 1.10, 0.20)` m from the player's feet when idle, with the blade pointing up and forward. About 50 tested points around there are in reach of both arms.
- [ ] Left hand: move to the grip. New weapon field `twoHandGrip`, in right-hand space, default `[0, 0.08, 0.10]`. Set it on both weapons.
- [ ] Call it in the `MainLoop` render callback, **after** `updateSwordCarryPose()`. Turn the sword carry pose off while two-handing.

| State while two-handing | Weight |
| :--- | :--- |
| Idle, walk, jog | 1 |
| Blocking | 0 (`WeaponBlock` already holds the sword with both hands) |
| Sprint, attack, roll, backstep, heal, stagger, fall, critical, rest, dead | 0 |

- [ ] Change the weight smoothly, over about 0.12 s.

### Task 5.3: Ready for real clips
- [ ] In `syncAnimation()`, use `TwoHand_Idle`, `TwoHand_Walk` and `TwoHand_Jog` when two-handing and they exist. With those, skip the right-arm pose and keep only the left-hand IK.

**Clips to make later:** `TwoHand_Idle`, `TwoHand_Walk`, `TwoHand_Jog`, `TwoHand_Seq1`, `TwoHand_Seq2`, `TwoHand_Heavy`. The attack clips will need their own timings, so wiring them is a follow-up.

**Overlap with teammates:** they're adding weapon models and adjusting `attachConfig`. `twoHandGrip` needs re-checking for each new model.

### Checks
1. Two-hand both weapons while idle, walking and jogging: both hands stay on the grip, and the arms don't pass through the body.
2. Switch grip while idle and while moving: smooth both ways.
3. Attack, roll, sprint, heal and block while two-handing: the pose fades out and back with no snapping.
4. Stand still for a minute: the arms don't slowly drift or twist.
5. One-handed play looks the same as before.

---

## Risks

| Risk | Look first at |
| :--- | :--- |
| Knights feel too hard after Phase 2 | `damage` in `sword_knight.js` |
| The player slides where they shouldn't | Ray lengths in `getLedgePush()`, on thin props and stairs |
| The player reaches places the map didn't intend | Lower the climb limit to 50° |
| An enemy won't go down a ledge it should | The 1.5 m drop limit in `limitToGround()` |
| The Phase 5 pose looks stiff | Adjust the right-hand point, or make the `TwoHand_*` clips first |

## After the last phase

Set the plan to `DONE`. Update the handoff: known issues 1 and 2, and new gotchas (`windup`, the close-range hitbox, ledge checks, the two-handed IK order).
