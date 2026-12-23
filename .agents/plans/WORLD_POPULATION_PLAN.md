# World Population Plan

- **Status:** IN PROGRESS
- **Target:** the enemy side of world population: group and guard AI, two elite types, area difficulty, and handling many enemies at once
- **Start after:** the Core Mechanics Polish work (finished; its plan has been removed). This plan builds on its attack `windup`, close-range hitbox, ledge checks and blocking animation.
- **Written against:** `feat/world-populating` at `4d90705` (the real weapon, shield and flask models are wired in).
- **Branch:** `feat/world-populating`
- **Issues file:** `.agents/issues/WORLD_POPULATION_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Group alerts, guard facing, senses, patrols | No | DONE |
| 2 | Greatsword elite, area difficulty, drop rates | No | DONE |
| 3 | Shield guard elite | No | DONE |
| 4 | Far enemies sleep, cheaper hit checks | No | PENDING (the user measures FPS first) |

Follow `.claude/CLAUDE.md`. Stop for review after every phase. **Don't start Phase 4** until the user sets it to `TODO`: they're measuring FPS themselves first.

---

## Context

Teammates place enemies, patrol points, loot and scripted objects in the world. This plan builds what they place: the enemy types, the AI behaviour and the options to set per enemy. Everything is tested in the greybox and with the 6 Forest enemies that already spawn.

**Decided by the user (2026-12-16 and 2026-12-17):**
- Some elites are greatsword bruisers and some are shield guards.
- When one member of a group notices the player, the whole group joins.
- Include patrols and guard facing.
- Only the user's parts. Map, spawn and pickup work belongs to teammates.

## Goal

The player will notice that:
- Guards face a set direction, some patrol, and walking up behind one works.
- Alerting one enemy brings its group a moment later, still with at most 2 attacking at once.
- Enemies give up when pulled too far from their post, and don't notice the player through floors.
- Greatsword elites hit slowly and hard, with one glowing attack that can't be parried.
- Shield elites block from the front until their guard breaks, and answer with a shield bash.

## Non-goals

- **Teammates:** choosing which enemy stands where, patrol points, spawn markers, loot spots, pickups, lore Memories, horde zones, fog gates, levers, gates, the lift, and navmesh or map files. Don't change the world spawn list in `MainLoop.js`.
- **On hold:** bosses, Reminiscence Echoes, sound, saving.
- New Blender animations or models. Use only the models already in `public/models/Items/`.
- The player's combat numbers, and the timings in `movesets/sword_knight.js`.

## What teammates will use

| Piece | Use |
| :--- | :--- |
| `ENEMY_CONFIGS` in `Game/data/enemies/index.js` | Enemy types by id: `hollow_knight`, `remnant_knight`, `elite_greatsword`, `elite_shield` |
| `Enemy.spawn(scene, pos, config, options)` | `options`: `{ yaw, pack, patrol }`, all optional |
| `scaleEnemyConfig(config, AREA_SCALING.town)` | Makes a tougher copy for an area |

**Worth telling them:**
- Enemies taller than 2.2 m get stuck in the low passage between L07 and L08 (near x 260, z -39). Keep both elites out of it.
- The Lower Kingdom navmesh runs through furniture, and about 1 in 9 test trips there got stuck. Widen its margin in Blender before placing enemies.
- The `HORDE_ZONE_*` markers were exported without a usable size, so they can't be used as trigger areas yet. `pack` doesn't need them.

## Engine changes

None. If a task seems to need one, stop and ask.

## Gotchas for every phase

- `createEnemyConfig()` copies attack fields one by one. A new attack field is dropped unless it's added to that mapping. Unknown top-level fields do survive.
- Enemy configs are shared objects. Never edit one in place.
- `_setFading()` replaces materials with clones on death. Store the mesh and read `mesh.material`, never the material itself.
- `model.getPosition()` returns a live vector.
- The map is stacked: C05 sits about 40 m above L06, so horizontal distance alone matches enemies below.
- The greybox has no navmesh and no markers. Its floor is 32 × 32 m.

---

## Phase 1: Groups, guards and patrols

**Status:** DONE
**Also read:** `Enemy.js` (constructor, `spawn`), `EnemyGroupCoordinator.js`, `EnemyNavigator.js`, `EnemyHPBar.js`, and in `EnemyAI.js`: `reset`, `_resetBehaviour`, `_tryAggro`, `_updateReturnHome`, `_walkTo`, `_arriveHome`, `update`

### Task 1.1: Spawn options and facing
- [x] `Enemy.spawn()` takes a 4th argument `options = {}` with `yaw`, `pack`, and `patrol` (a list of `[x, z]` points). Store them on the enemy **before** `EnemyAI` is created.
- [x] Use the stored yaw (default 0, facing +z) instead of 0 for `facingYaw` and `setRotation()` in the AI constructor and `reset()`. The idle branch turns toward it, so a returning guard faces the right way again.
- [x] In the greybox, put both knights in one pack called `greybox`. Give the Remnant a patrol point about 6 m from its post.

### Task 1.2: Senses
- [x] In `_tryAggro()`, when the state is `IDLE` and the player is behind (more than 100° from facing), use `rearAggroRange: 6` instead of `aggroRange`, or `sneakAggroRange: 2.5` if the player's state is `WALK`. Enemies walking home keep the full range.
- [x] Fail `_tryAggro()` when the height difference is above `aggroHeight: 4`. The leash block also triggers above `leashHeight: 8`.
- [x] Add these four values to the `ai` defaults in `EnemyConfigSchema.js`.
- [x] Split the "start fighting" part of `_tryAggro()` into `_engage()`, so alerts and hits can reuse it.

**Why:** aggro ignores facing today, so nobody can be approached from behind and patrols would have no point.

### Task 1.3: Group alert
- [x] Add `alertPack(source)` to the coordinator. For each living member of the same non-empty pack that is `IDLE` or `RETURN_HOME`, call `ai.receiveAlert(delay)` with a random delay of 0.2 to 0.7 s.
- [x] `receiveAlert()` sets a timer that ticks in the `IDLE` and `RETURN_HOME` branches and calls `_engage()` at zero, without needing sight. Ignore it if the player is past `leashRange - 2` or above `leashHeight`. Clear it in `_resetBehaviour()`.
- [x] A successful `_tryAggro()` calls `alertPack()`. Alerted members don't alert others.
- [x] Add `ai.onAttacked()`, called from `Enemy.takeDamage()` and `takeCriticalHit()` when there's an attacker: alert the pack, and `_engage()` if the enemy was `IDLE` or `RETURN_HOME`. In `takeCriticalHit()`, only alert, because the victim is locked in its animation. Call it before the death check, so a one-hit kill still alerts the group.

### Task 1.4: Leash to the post
- [x] **Dropped by the user (2026-12-18).** An enemy returns home only when the player passes `leashRange` or `leashHeight`, as before. No `homeLeash`, no `returnLocked`.

### Task 1.5: Patrols
- [x] Patrolling stays inside the `IDLE` state, so the HP bar and the coordinator need no changes. After `_tryAggro()` fails in the idle branch, an enemy with a route calls `_updatePatrol(dt, vel, enemyPos)`.
- [x] The route is `[post, ...patrol]`, walked back and forth. At each point, wait 2 to 4 s, then go on. Treat a point as reached within 0.6 m, and skip to the next one when `navigator.stuckTime > 3`.
- [x] Walk at `patrolSpeed: 1.5` with the Walk clip and the `WALK` state. Give `_walkTo()` an option for this instead of copying it.
- [x] Restart the route from the post in `_resetBehaviour()`.

### Checks (greybox, unless stated)
1. `npx vite build` passes.
2. Walk up behind the patrolling Remnant (hold Alt): a backstab works. Jogging up alerts it at about 6 m.
3. Let one knight see you: the other joins within a second.
4. Get far enough away (past `leashRange`): it walks home and faces its set direction. Hit it on the way: it fights again.
5. Kill the patrolling knight, then rest: it's back and walking its route.
6. Forest: the existing 6 enemies still aggro and fight, now only noticing you late from behind.

---

## Phase 2: Greatsword elite and area difficulty

**Status:** DONE
**Also read:** `EnemyConfigSchema.js`, `movesets/sword_knight.js`, `hollow_knight.js`, `remnant_knight.js`, `Enemy._attachWeapon`, `Item._attachModel` and `stretchAlongY` in `Game/items/Item.js`, `iron_shortsword.js` and `knight_greatsword.js` (their `attachConfig` and `hitbox`), and in `EnemyAI.js`: `_startAttackMove`, `_updateAttack`, `_cancelAttack`, `_getWeaponHitbox` area around line 853 (`move.hitbox ?? this.config.weapon`)

### Task 2.0: Real sword models on enemies
- [x] `Enemy._attachWeapon()` already loads `wb.modelUrl`, but only with `offset / rotation / scale` and no blade stretch. Give the enemy `weapon` block an optional `attachConfig` in the player's shape (`{ bone, position, rotation, scale, stretch }`) and attach it through `model.attachToBone(bone, mesh, { position, rotation, scale })`, the same way `Item._attachModel()` does. Export `stretchAlongY` from `Item.js` and call it when `stretch` is set. Keep the old fields and the box blade as the fallback.
- [x] The `weapon` block's `bladeBase / bladeTip / radius` stay the enemy's hitbox (`EnemyAI` reads them). When a model is used, copy the matching item's `hitbox` values so the hitbox follows the visible blade.
- [x] Hollow Knight (`hollow_knight.js`, or a sword moveset copy if the moveset owns `weapon`): use `/models/Items/Straightsword/Sword543.glb` with `iron_shortsword.js`'s `attachConfig` (including its `stretch`) and its hitbox `(0, 0.18, -0.15)` to `(0, 0.18, -1.23)`, radius 0.11.
- [x] Remnant Knight keeps its box blade. `RemnantWeapon/Sword138.glb` has no fitting yet, and fitting it is the teammates' job.

**Why:** the knights still hold grey boxes while the player has real models. The longer hitbox reaches about 0.3 m further than the old box blade, so the polish plan's close-range rule still applies.

### Gotcha for this phase
`game.Assets.instantiate()` uses `SkeletonUtils.clone`, which **shares materials** between copies, and the player holds the same greatsword file. Before changing `emissive` for the glow, clone each mesh's material on that enemy's copy only, or every greatsword in the scene glows.


### Task 2.1: Telegraph glow
- [x] New optional attack field `telegraph: boolean`. Add it to the mapping in `createEnemyConfig()`, next to `windup`.
- [x] In `_attachWeapon()`, keep the loaded weapon root on the enemy and clone its meshes' materials (see the gotcha). Add `setWeaponGlow(amount)`, which drives a red `emissive` on every mesh under that root, reading `mesh.material` each time. For `telegraph` moves, ramp it up until `activeStart` and turn it off at `activeEnd`. Always turn it off in `_cancelAttack()` and `reset()`.

### Task 2.2: Moveset and config
- [x] Create `movesets/greatsword_knight.js`, with the same animations as the sword moveset. Its `weapon` uses `/models/Items/Greatsword/Greatsword.glb` with `knight_greatsword.js`'s `attachConfig` (about 2.1 m long) and its hitbox `(0, 0.18, -0.13)` to `(0, 0.18, -1.82)`, radius 0.16. Use the existing `windup` field. Times are seconds from the start of the attack:

| Move | Clip | `windup` (clip to duration) | Active | Lunge start / length / speed | Ends | Damage / poise | Stamina | Range | Weight |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `sweep_1` | `SwordSeq1` | 0.20 to 0.50 | 0.50 to 0.66 | 0.46 / 0.30 / 6.5 | 1.50 | 42 / 40 | 38 | 0 to 3.3 | 1.0 |
| `sweep_2` (follow-up, chance 0.6) | `SwordSeq2` | 0.20 to 0.42 | 0.42 to 0.62 | 0.38 / 0.26 / 6.5 | 1.45 | 46 / 42 | 38 | 0 to 3.5 | |
| `overhead` (unparryable, telegraph) | `SwordHeavy` | 0.53 to 0.95 | 0.98 to 1.22 | 0.92 / 0.30 / 8 | 2.00 | 64 / 60 | 48 | 1.4 to 3.6 | 0.5 |
| `leap` | `SwordHeavy` | 0.53 to 0.80 | 0.83 to 1.08 | 0.76 / 0.38 / 12 | 1.90 | 52 / 48 | 44 | 3.4 to 6.0 | 0.35 |

  `sweep_1` checks its combo at 1.0 s. Only `sweep_1`, `overhead` and `leap` are openers.
- [x] Create `elite_greatsword.js`: Orin model, height 2.4, collider radius 0.48, a darker and slightly red tint, 850 HP, 170 stamina, 75 poise, 170 posture, `knockbackResistance: 0.5`, walk / chase / charge speed 1.8 / 3.9 / 4.8, `attackCooldown: 0.9`, 450 Memories, 2 guaranteed Memory Shards.
- [x] Create `Game/data/enemies/index.js` with `ENEMY_CONFIGS`, holding both knights and this elite. Spawn one elite in the greybox at `(-12, 0.2, -12)`, without a pack.

### Task 2.3: Area difficulty and drops
- [x] Add `scaleEnemyConfig(config, { health, damage, memories })` to `EnemyConfigSchema.js`. It returns a new config with rounded `maxHealth`, attack `damage` and `memoriesReward`, and copies `stats` and `attacks` instead of editing them.
- [x] Export `AREA_SCALING` from `Game/data/enemies/index.js`, as `health / damage / memories`: `forest` `1 / 1 / 1`, `town` `1.2 / 1.15 / 1.3`, `lower` `1.45 / 1.3 / 1.7`. Nothing uses the last two until teammates place enemies there.
- [x] Lower the Memory Shard chance on both normal knights from 1.0 to 0.4. **Why:** a weapon needs 16 shards to reach +5, and the map has markers for 27 enemies. At 100%, one lap would max it out.

### Checks
1. The elite's overhead glows and can't be parried, but can be rolled or blocked. Its other moves can be parried.
2. Turn on hitboxes (`]`): damage lands while the blade is visibly swinging, for all four moves.
3. Stagger it during a glowing attack: the glow and slow wind-up stop, and its next attack plays at normal speed.
4. Kill it, rest and fight it again: the glow still works.
5. Hollow Knights hold the straight sword model in their fist, the elite holds the greatsword, and the Remnant still holds its box blade. With `]`, each hitbox lies along its visible blade.
6. Equip the greatsword yourself while the elite does its glowing attack: your sword doesn't glow.
7. Temporarily scale one greybox knight with `lower`: it has more HP and damage, and the other knight doesn't. Remove it again.

---

## Phase 3: Shield guard elite

**Status:** DONE
**Also read:** `Player.registerFallbackAnimations`, `Player.takeDamage` (its block branch is the model to follow), `PlayerControls.syncAnimation` (blocking), `Game/data/items/shields/kite_shield.js` (`attachConfig` and `kite_shield_bash.bash`), `PlayerCombat.requestBash`, `Item._attachModel`, `ModelObject.playOverlay` and `stopOverlay`, `PlayerCombat.findCriticalTarget`

### Task 3.1: Share the shield visuals
- [x] Create `Game/combat/shieldClips.js` with `registerShieldClips(model)`. Move the four masked clips there from `Player.registerFallbackAnimations()` (`Jog_NoLeftArm`, `Walk_NoLeftArm`, `Idle_NoLeftArm`, and `Block_Upper` from `ShieldBlock`) and call it from the same place, so the player doesn't change.
- [x] In `Enemy.js`, add `_attachShield()` for configs with a `shield` field shaped like the weapon's: `{ modelUrl, attachConfig }`. Use `/models/Items/Shield/Kite Shield.glb` and copy the `attachConfig` from `kite_shield.js` (bone `LeftHand`, position `[0.14, 0.084, 0.105]`, rotation `[-π/2, π/2, 0]`, scale 0.3). Attach it the same way as the weapon in Task 2.0. Don't import the item itself: an `EquipableItem` instance tracks one owner.

### Task 3.2: Guarding
- [x] New top-level config field `guard: { arc: 0.35, postureMultiplier: 0.9, bashAfterBlocks: 2, bashChance: 0.6 }`. Enemies without it must behave exactly as before.
- [x] Add `guardUp` to `EnemyAI`. It's true only in `CHASE` (once the first charge is over), `STRAFE` and `CIRCLE_WAIT` while not `winded`. Recalculate it at the start of `update()`, and force it off in `_cancelAttack()`, `triggerStagger()`, `triggerStunned()`, `beginCriticalVictim()`, `_startAttackMove()`, `reset()` and on death.
- [x] Follow the player's blocking rule: the whole `ShieldBlock` clip when standing still, and the `Block_Upper` overlay with `_NoLeftArm` clips when moving. Two clips driving the same arm would average into a half-raised shield.

### Task 3.3: Blocking a hit
- [x] At the top of `Enemy.takeDamage()`, if the guard is up and the attacker is inside `arc` (same dot-product test as the player's), then:
  - take no health damage, and skip `applyPoiseAndPostureDamage()`, because its poise part would stagger the guard
  - reduce `posture` by `poiseDamage * postureMultiplier` and restart the posture regen delay
  - set `lastDamagedTime` so the HP bar shows, trigger a light `leftArm` recoil, and set a 0.035 s hitstop
  - at 0 posture, drop the guard and call `ai.triggerStunned()`, which opens the existing riposte
  - call `ai.onBlocked()` and `ai.onAttacked()`, then return 0
- [x] Hits from behind, criticals and hits with the guard down work as normal.

### Task 3.4: Shield bash and config
- [x] `ai.onBlocked()` counts blocks within 2.5 s. At `bashAfterBlocks`, roll `bashChance` and set a flag that `update()` uses on the next tick: if it has an attack token, enough stamina and the player within 2.2 m, start the bash. Don't start an attack from inside `takeDamage()`.
- [x] Create `movesets/shield_knight.js`: the Hollow Knight's sword attacks (with the Task 2.0 sword) plus `shield_bash`, matching the player's `kite_shield_bash` so both look the same: clip `ShieldBash`, active 0.32 to 0.52, lunge 0.28 / 0.20 / 6, ends at 1.15, damage 14, poise damage 40, stamina 28, range 0 to 2.0, opener weight 0.25, parryable, with its own `hitbox` on `LeftHand` from `(0.15, 0.1, 0.42)` to `(0.15, 0.1, -0.2)`, radius 0.25. Skip the player's i-frames: an enemy bash that ignores hits during the thrust would feel unfair.
- [x] Create `elite_shield.js`: **Orin model only**, because `Remnant.glb` has no shield clips. Height 2.3, collider radius 0.48, a cold steel tint, 650 HP, 150 stamina, 45 poise, 130 posture, `knockbackResistance: 0.3`, kite shield, 400 Memories, 2 guaranteed Memory Shards.
- [x] Add it to `ENEMY_CONFIGS`, and spawn one in the greybox at `(12, 0.2, -12)`, without a pack.

### Checks
1. Front hits do no damage and drain the posture bar. About 8 light shortsword hits without a pause break the guard, and a riposte works.
2. Hits from behind and hits during its own attacks do damage. A backstab works.
3. The guard drops when it's out of stamina, and comes back after it recovers.
4. After a few blocked hits it sometimes bashes. The bash can be blocked, rolled and parried, and with `]` its hitbox sits on the shield face.
5. The kite shield sits in its left fist the same way it does in the player's.
6. The shield arm doesn't twitch when it starts or stops walking.
7. The player's own shield block, parry, shield bash and two-hand guard look and work as before.

---

## Phase 4: Many enemies at once

**Status:** PENDING. The user is measuring FPS with many enemies first and will decide whether this phase is needed, or whether it changes. Don't start it until they set it to `TODO`.
**Also read:** `Enemy.js`, `EnemyAI.js`, `HurtboxRig.js`, the update loop and render callback in `MainLoop.js`, `Engine/Game.js` (`stepObjectTree`, `updateVisualTree`)

The map has markers for 27 enemies, and only 6 spawn today. This keeps the game fast when teammates place the rest.

### Task 4.1: Sleep when far away
- [ ] In `Enemy.js`, add `awake` (default true), `keepAwake` (seconds) and `setAwake(value)`. `setAwake` sets `model.enabled`, which makes the engine skip its animation mixer.
- [ ] Create `Game/entities/EnemyActivity.js` with `updateEnemyActivity(enemies, playerPos, dt)`, running 4 times a second. An enemy is awake when any of these is true:
  - it's on the player's level (height difference under 20 m) and within 55 m. An awake enemy only falls asleep past 65 m
  - its AI state isn't `IDLE` (fighting or walking home), and it's alive
  - its death animation is playing, `respawnTimer > 0`, or `keepAwake > 0`
- [ ] It also owns visibility: `root.visible` is true within 140 m on the same level, unless the enemy is dead and its death animation is over.
- [ ] Set `keepAwake` to 0.6 in the constructor and in `resetToSpawn()`. **Why:** otherwise an enemy reset while far away stays frozen in its death pose, and a new one in its bind pose.
- [ ] In `MainLoop.js`, call it before the enemy loop. Skip `enemy.update()` for sleeping enemies in the update loop, and `hurtAnimator.update()` and `updateHeadLookAt()` in the render callback.

Sleeping is safe for physics: a `CharacterController` makes the body kinematic, so it doesn't fall.

### Task 4.2: Don't test far enemies on every swing
- [ ] In `HurtboxRegistry.querySweptBlade()`, skip rigs whose `model.getPosition()` is more than 5 m horizontally or 5 m vertically from the blade base. **Why:** each active swing tick rebuilds the full skeleton of every registered enemy 5 times.

### Checks
1. Forest: kill a knight, go over 70 m away, die, and return. It stands normally.
2. Walk toward the Forest enemies from far away: none appear suddenly nearby, and none are frozen or in a T-pose. Patrols and fights work as before.
3. Stress test: temporarily spawn 20 extra knights spread over the Forest. Press `]` and compare FPS with and without this phase, idle and while attacking. Report the numbers, then remove the extra knights.
4. Attacks still hit at every distance they hit before.

---

## Deviations

- **Phase 1, Task 1.2:** `_tryAggro()` takes the player as a 5th argument (for `player.state`). The rear check caps the range with `Math.min`, so a config with a smaller `aggroRange` is never widened.
- **Phase 1, Task 1.1/1.5:** added `idleYaw` and `_idleOrPatrol()`. The idle branch now turns toward `idleYaw` (the spawn yaw) instead of the current facing, which is what lets a returning guard face its post again. The same helper runs while the player is dead, so patrols keep walking then.
- **Phase 1, Task 1.3:** alerts and hits call `_engage(false)`, which sets `hasSight = false` and forces a sight check on the next tick, so a pack member that can't see the player doesn't run straight through a wall for the first 0.2 s.

- **Phase 2, Task 2.2:** `elite_greatsword.js` sets `ai.attackRange: 3.3` (default 2.6) so the elite doesn't drop into strafing before its 3.3 m sweeps can swing. The greatsword weapon block lives in the moveset, the Hollow Knight's sword block in `hollow_knight.js`.
- **Phase 2, Task 2.1:** the glow is only prepared (materials cloned) for enemies that have a `telegraph` move, so other enemies pay nothing. The ramp is `attackTimer / activeStart`.

- **Phase 3, Task 3.4:** the straight sword weapon block now lives once in `movesets/sword_knight.js` as `STRAIGHT_SWORD_WEAPON`, used by `hollow_knight.js` and `shield_knight.js`. The elite's tint (`multiply 0.7, saturation -0.3, lightness +0.05`) is a guess at "cold steel".
- **Phase 3, Task 3.3:** a hit that breaks the guard (posture 0) does not call `onBlocked()`, only `onAttacked()`, since the enemy is stunned and can't bash.

## Risks

| Risk | Look first at |
| :--- | :--- |
| Groups feel unfair now that everyone joins, on top of the polish plan's more accurate attacks | `groupPressPenalty` and the alert delay, before lowering HP |
| The shield elite's animation twitches | The order of overlay and base clip changes in Task 3.2 |
| Low FPS with many enemies awake | The distances in `EnemyActivity.js`, then `castShadow` on distant enemies |
| Numbers feel wrong | HP, damage, drop rates, scaling and sense ranges are estimates and haven't been played |
| Merge conflicts in `MainLoop.js` with teammates | Keep new logic in the new files, with short calls in `MainLoop` |

## After the last phase

Set the plan to `DONE` and update the handoff: the enemy part of Milestone 3, the **What teammates will use** section, and new gotchas (sleeping enemies, telegraph glow, guarding).
