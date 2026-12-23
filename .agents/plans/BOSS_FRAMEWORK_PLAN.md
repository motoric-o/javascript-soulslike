# Boss Framework Plan

- **Status:** DONE
- **Revised after `CORE_COMPLETION_PLAN.md` (DONE):** souls are gone. A boss gives its Reminiscence Echo by listing it in `drops`, and the encounter grants all boss drops itself. Fog gates are `FogGate` objects; the encounter locks and dissolves its gate (Task 1.9).
- **Target:** the reusable code that any boss fight runs on: starting and resetting a fight, the boss HP bar, health phases, boss-only attack types, grabs, and bosses with more than one form
- **Written against:** `development` at `a12585c`
- **Issues file:** `.agents/issues/BOSS_FRAMEWORK_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Encounter core, dormant bosses, boss HP bar, greybox training boss | No | DONE |
| 2 | Health phases and transitions | No | DONE |
| 3 | Boss moves: several hits per move, shockwave, move cooldowns, boss parry rule | No | DONE |
| 4 | Grab attacks, and Geron as the greybox boss | No | DONE |
| 5 | Several forms, defeat presentation, handoff | No | DONE |

Follow `.claude/CLAUDE.md`. Stop for review after every phase.

---

## Goal

The player will notice that:
- A boss waits at its post until the fight starts, then plays its intro and fights to the end. It never gives up and walks home.
- A wide HP bar with the boss's name sits at the bottom of the screen during the fight.
- Partway through, the boss stops, can't be hit for a moment, and comes back with new attacks.
- Boss attacks include swings that hit more than once and ground slams that send out a ring to roll through.
- A boss can grab the player. A grab can't be blocked or parried, only avoided. The player is hurt, left on the ground, and gets up.
- A boss can fall and return as a second form with a new HP bar (needed for the King, who becomes the First Remnant).
- Dying resets the whole fight. Winning is permanent: resting or fast travel never brings the boss back.

## Non-goals

- **The real bosses** (changed for Geron, see Clarifications). No Geron, King or First Remnant config, moveset or numbers. Each gets its own plan once its clips exist. Today `Geron.glb` and `King.glb` have only `Idle`. The King and the First Remnant are one boss with two forms: the King shares the First Remnant's basic greatsword moves and has his own impaling grab. Geron wields a halberd (moveset approved in `ANIMATIONS_PLAN.md`) and the First Remnant a greatsword (`RemnantWeapon/RemnantGreatsword.glb`).
- **Animations.** The user makes them in another session. Every clip this plan plays must be optional, with `Idle` as the fallback.
- **Teammates' work:** placing fog gates (only the lock and dissolve hooks are here, Task 1.9), sensors, gate G1, placing bosses in the world, dialogue, cutscenes, music, sound and final VFX. This plan only gives them functions and events to hook into.
- **Not now:** which echo each real boss drops (its own plan; the items already exist), hiding the C05 Memory Echo, saving, bosses with helpers, boss projectiles.
- Normal enemies must behave exactly as before. Apart from the new grabbed state, don't change the player's numbers or any existing moveset.

## Decisions

Made by the planner. The user can change any of them before approving.

| Topic | Decision |
| :--- | :--- |
| Grabs | Can't be blocked or parried. A roll's i-frames avoid them. The player can't be hurt by anything else until they're up, except falling out of the world. No button mashing to escape. |
| Backstabs | Bosses can't be backstabbed. Ripostes work. |
| Parry | One parry doesn't open a riposte on a boss. It removes a chunk of posture and staggers the boss briefly. The riposte opens when posture reaches 0. |
| Stagger | Hits never stagger a boss. Only a parry or 0 posture interrupts it. |
| Phase change | Starts as soon as HP crosses the line, cancelling any attack. If the boss is stunned, being riposted or getting up, it waits until that ends, so the player keeps the riposte. |
| Overkill | A hit that takes the boss from above the line to 0 HP kills it. No phase is forced. |
| Leaving the arena | 3 seconds outside resets the fight. This is a safety net for arenas with no fog gate; a gate's collider is solid and one-way, so the player can't leave through it. |
| Fog gate | Locked (no prompt) while the fight is active, unlocked on reset, dissolved on defeat. A defeated boss's gate is dissolved when the scene loads. |
| Boss loot | Goes straight into the inventory, echoes included. An orb would be lost for good if the player left, because the boss never respawns. `Enemy.die()` skips its own drop handling for bosses. |
| Echoes and NPCs | Can't be used while a boss fight is active. |

## Context

**Read first:** `SKILL.md`, then `references/architecture_and_gotchas.md` sections 1, 6, 7, 8 and 9. Then `Game/entities/Enemy.js`, `Game/entities/EnemyAI.js`, `Game/data/enemies/EnemyConfigSchema.js`, `Game/scripts/core/MainLoop.js`.

### Existing code to reuse

| Piece | Where | Use |
| :--- | :--- | :--- |
| `Enemy.spawn()`, `resetToSpawn()`, `die()` | `Enemy.js` | A boss form is a normal `Enemy` |
| `config.isBoss`, `memoriesReward`, `drops` | `Enemy.die()` | Adds memories to the attacker. Rolls drops: `directDrop` items go to `LootOrb.grant()`, the rest into a `LootOrb` |
| `LootOrb.grant(player, drops)` | `LootOrb.js` | Adds items and fires `loot:acquired` per item gained |
| `FogGate` (`setLocked()`, `dissolve()`, `locked`) | `entities/FogGate.js` | Gates live in `scene.fogGates[markerId]` |
| `createEnemyConfig()`, `scaleEnemyConfig()` | `EnemyConfigSchema.js` | Config merging |
| `GREATSWORD_KNIGHT_MOVESET` | `movesets/greatsword_knight.js` | Training boss clips, weapon and moves |
| `GET_UP` state | `EnemyAI.js` | Pattern for a locked state with `hurtboxRig.enabled = false` |
| `LostMemories.js` | `scripts/core/` | Pattern for module state that survives fast travel |
| `EnemyHPBar.js` | `ui/hud/` | Pattern for the delayed damage trail |
| `LootOrb.js` | `entities/` | Pattern for `scene.lootOrbs` style lists |
| `ScreenBanner.showBanner(text, "bonfire", seconds)` | `ui/hud/` | Victory text |
| `game.Event.fire / on` | Engine | `on()` returns an unsubscribe function |

### Where things are

Line numbers at `a12585c`. They shift, so search by name.

| File | Functions |
| :--- | :--- |
| `Enemy.js` | `takeDamage` 262, `onParried` 323, `takeCriticalHit` 340, `die` 382, `_beginDeath` 413, `resetToSpawn` 502, `update` 529, `spawn` 555 |
| `EnemyAI.js` | `constructor` 33, `triggerStagger` 216, `triggerStunned` 231, `_beginGetUp` 283, `_cancelAttack` 307, `_resetBehaviour` 323, `_pickOpenerMove` 494, `_startAttackMove` 524, `_engage` 648, `update` 856, `_updateAttack` 1142, `_checkBladeHitbox` 1208, `_applyHits` 1267, `_applyPhysics` 1402 |
| `PlayerControls.js` | `toggleLockOn` 98, `updateLockOn` 173, `_switchLockTarget` 223 |
| `PlayerCombat.js` | `findCriticalTarget` 140 |

### New files

| File | Phase | Contents |
| :--- | :--- | :--- |
| `Game/entities/BossEncounter.js` | 1, 5 | One boss fight from start to defeat |
| `Game/scripts/core/BossProgress.js` | 1 | Which bosses have been beaten |
| `Game/data/bosses/BossConfigSchema.js` | 1 | `createBossConfig()` |
| `Game/data/bosses/training_boss.js` | 1 to 5 | Greybox test boss |
| `Game/ui/hud/BossHPBar.js` | 1 | Bottom-centre bar |
| `Game/combat/Shockwave.js` | 3 | Expanding ring attack |

### Gotchas

- **Colliders don't exist at spawn.** `Physics.registerBody()` runs in `enterScene()`, after enemies are spawned. Calling `_setColliderEnabled(false)` at spawn does nothing.
- `createEnemyConfig()` copies attack fields one by one, so a new attack field is dropped unless you add it there. Top-level fields such as `phases` survive.
- Configs are shared. Never edit one in place.
- `EnemyAI` copies `aiCfg`, `behavior`, `anims`, `attacks`, `attackMap` and `minOpenerCost` from the config in its constructor, and `Enemy` copies `behavior`. `PlayerCombat.findCriticalTarget()` reads `enemy.config.behavior`. All of them must change together.
- `resetToSpawn()` is called on every `scene.enemies` entry from `MainLoop.js` (player respawn) and from `MemoryEcho.js` (`rest` and `_completeFastTravel`).
- Anything that interrupts an attack must go through `EnemyAI._cancelAttack()`, or the glow and guard stay on.
- Ticks stop during `game.hitstopTimer`. Count time with `dt`, not `performance.now()`.
- `model.getPosition()` returns a live vector. Clone it to keep it.
- The map is stacked (C05 is about 40 m above L06), so distance checks need a height check too.

### What teammates will use

| Piece | Use |
| :--- | :--- |
| `BossEncounter.spawn(scene, def, { position, yaw, coordinator, screenBanner })` | Place a boss |
| `BossEncounter.find(scene, id)` | Get a fight from a fog gate, sensor or dialogue script |
| `encounter.start()` | Begin the fight, for example when the dialogue ends. Set `autoStart: false` in the boss def to turn off the distance trigger. |
| `encounter.active` | `true` from the intro until defeat or reset |
| `isBossDefeated(id)` | For gates and echoes when a scene loads |
| `boss:started`, `boss:phase`, `boss:intermission`, `boss:formChanged`, `boss:reset`, `boss:defeated` | Events. The payload is `{ id, encounter }`, plus `phase`, `form` or `duration` where it applies. |

Listeners must be removed when the scene is left, or fast travel stacks them.

## Engine changes

None. If a task seems to need one, stop and ask.

---

## Phase 1: Encounter core

**Status:** DONE
**Also read:** `EnemyGroupCoordinator.js`, `EnemyHPBar.js`, `LostMemories.js`, `PlayerControls.js` (`toggleLockOn`, `updateLockOn`, `_switchLockTarget`), `PlayerCombat.js` (`findCriticalTarget`)

### Task 1.1: Boss config and progress
- [x] `createBossConfig(data, moveset)` calls `createEnemyConfig()` with boss defaults under the caller's data. Merge `ai` and `behavior` by field, so overriding one value keeps the others.
  - Top level: `isBoss: true`, `respawnDelay: 0`, `tint: null`.
  - `ai`: `leashRange: Infinity`, `leashHeight: Infinity`, `pressChance: 0.9`, `passiveMin: 0.5`, `passiveMax: 1.2`.
  - `behavior`: `canBeBackstabbed: false`, `canBeStaggered: false`, `knockbackResistance: 1`.
- [x] `BossProgress.js` holds a module-level `Set` of ids: `isBossDefeated(id)`, `markBossDefeated(id)`, `getDefeatedBosses()` (an array, for the later save system) and `setDefeatedBosses(ids)`.

**Why:** bosses differ from normal enemies in the same few ways every time, and module state survives fast travel, as `LostMemories.js` does.

### Task 1.2: Presence, dormancy and permanent defeat (`Enemy.js`)
- [x] Add four fields in the constructor: `present = true`, `dormant = false`, `defeated = false` and `encounter = null`.
- [x] `setPresent(on)` sets the flag, `model.root.visible`, `hurtboxRig.enabled` and the collider.
- [x] `update()`: when not present, call `_setColliderEnabled(false)` and return. Repeating it each tick covers the missing collider at spawn.
- [x] `resetToSpawn()`: return at once when `!present` or `defeated`.
- [x] The `isDead` getter that `spawn()` defines on the model also returns `true` when not present, so lock-on ignores it.
- [x] `die()`: skip the `LootOrb` for `isBoss`. The encounter gives the loot.
- [x] In `takeDamage()`, a dormant enemy with an encounter calls `encounter.start({ skipIntro: true })` before damage is applied.

### Task 1.3: Dormant and scripted AI (`EnemyAI.js`)
- [x] In the `IDLE` branch of `update()`, a dormant enemy only calls `_idleOrPatrol()` and `_applyPhysics()`. It must not tick alerts or sounds, or look for the player.
- [x] Add `AI_STATES.SCRIPTED` and `playScripted({ clip, duration, invulnerable = true, onEnd })`:
  - Cancel the attack, release the token, zero `knockback` and `moveVel`, and set the enemy's state to `IDLE`.
  - Play the clip once if the model has it, otherwise idle. Without a `duration`, use the clip's real length, or 1.5 s with no clip.
  - `invulnerable` turns the hurtboxes off, as `GET_UP` does.
- [x] Handle `SCRIPTED` in `update()` next to the `GET_UP` branch, so it also finishes when the player dies. Turn toward a living player while it runs. At the end, turn the hurtboxes on, call `onEnd`, then `_engage(true)`.
- [x] Clear a running script in `_resetBehaviour()` without calling `onEnd`.
- [x] Treat `SCRIPTED` like `GET_UP` in: the early returns of `triggerStagger()` and `triggerStunned()`, the separation check in `_applyPhysics()`, `INCAPACITATED_STATES` in the coordinator, and the skip line in `findCriticalTarget()`. That last line must also skip enemies that aren't present.

**Why:** the intro and the phase change are the same thing: the boss plays a clip and can't be hit. One state covers both.

### Task 1.4: `BossEncounter`
- [x] The boss definition is plain data:
  ```js
  { id, name, forms: [bossConfig], intro: { clip, duration },
    autoStart: true, triggerRadius: 12, arenaRadius: 28, victoryText }
  ```
- [x] `static async spawn(scene, def, options)`: create the encounter and add it to `scene.bossEncounters`. If the boss is already defeated, set the state to `defeated` and spawn nothing. Otherwise spawn `forms[0]`, mark it dormant, set its `encounter`, and register it with the coordinator. Phase 5 adds the other forms.
- [x] States: `dormant`, `intro`, `fighting`, `defeated`. Phase 5 adds `intermission`. `active` is true for everything except `dormant` and `defeated`. `currentForm` is the living `Enemy`.
- [x] `start({ skipIntro = false })`: only from `dormant`. Clear the form's `dormant` flag, fire `boss:started`, then play the intro with `playScripted()`. With `skipIntro`, call `_engage(true)` directly.
- [x] `update(dt, player)`:
  - `dormant`: if `autoStart`, the player is alive, within `triggerRadius` and within 4 m of height, start.
  - `fighting`: if the form is dead, finish the fight. Otherwise count the time a living player spends outside `arenaRadius` (from the boss's post, or more than 8 m above or below) and `reset()` after 3 s.
- [x] Finishing: `markBossDefeated()`, set `defeated` on the form, show `victoryText`, roll the form's `drops` (same `chance` rule as `Enemy.die()`) and fire `boss:defeated`. Grant the rolled drops with `LootOrb.grant(player, drops)` 3 s later, counted with `dt`, because the popup pauses input and would cover the banner. If the encounter is destroyed before then (fast travel), grant them at once in `destroy()` so nothing is lost.
- [x] `Enemy.die()`: when `config.isBoss`, skip the drop block (no direct grant, no orb). Memories are still added there.
- [x] `reset()`: does nothing when `defeated` or `dormant`. Otherwise call `resetToSpawn()`, make the form dormant, return to the `dormant` state and fire `boss:reset`.

### Task 1.5: Boss HP bar
- [x] `BossHPBar` follows the first active encounter in `scene.bossEncounters`. It shows the boss's name, HP with the delayed trail, a thin posture bar and the recent damage number.
- [x] Bottom centre, `min(720px, 52vw)` wide, about 44 px from the bottom, with a short fade. It must clear the equipment diamond (bottom left, up to 264 px) and the interaction prompt (at 18%). Add the styles to `ui.css`, using the existing `ds-enemy-*` colours.
- [x] Hide it when the player dies, because the boss walks home and heals behind "YOU DIED".
- [x] `EnemyHPBar.update()` skips enemies whose config has `isBoss`.

### Task 1.6: Lock-on range (`PlayerControls.js`, `Enemy.js`)
- [x] Give the model a `lockRange` from `config.lockRange`. `toggleLockOn()` uses `t.lockRange ?? 16`. `updateLockOn()` and `_switchLockTarget()` use `lockRange + 2`, or 18 without one.
- [x] `createBossConfig()` defaults `lockRange` to 30.

**Why:** the courtyard is about 31 × 32 m, and parts of the King's chamber are up to 22 m from his marker, so lock-on would drop in the middle of a fight.

### Task 1.7: `MainLoop.js`
- [x] Update every encounter after the enemy loop. Create, update and destroy `bossHPBar` beside `enemyHPBar`.
- [x] The kill plane calls `enemy.die(enemy.config.isBoss ? player : null)`, so a boss that falls still gives its reward.
- [x] While an encounter is active, the interaction target is only the nearest orb, never an Echo or NPC.
- [x] On respawn, call `reset()` on every encounter after the `resetToSpawn()` loop.

### Task 1.8: Training boss
- [x] `training_boss.js`: `Orin.glb` at 3 m (the height of all real bosses), `GREATSWORD_KNIGHT_MOVESET`, 900 HP, 200 posture (`postureRegenRate: 4`), 260 stamina, 500 memories, one `memory_shard` drop. The intro uses `WeaponBlock` for 1.5 s as a stand-in.
- [x] Spawn it in the greybox only, at `(0, 0.2, 22)` with `yaw: Math.PI`, `triggerRadius: 9` and `arenaRadius: 14`. That's behind the player's spawn, clear of the other enemies, and keeps the Memory Echo at z 5.5 outside the arena.

### Task 1.9: Fog gate hooks (`BossEncounter.js`)
- [x] Optional def field `fogGate`: a key of `scene.fogGates` (for example `"FOG_GATE_C05"`). Look it up when needed, never store it at spawn, because gates are built by the scene builder.
- [x] `start()`: `gate.setLocked(true)`. `reset()`: `gate.setLocked(false)`. Finishing: `gate.dissolve()` (it also removes the collider). `spawn()` of an already-defeated boss: dissolve the gate at once.
- [x] A missing gate is not an error (the greybox training boss has none).
- **Why:** `setLocked()` only hides the prompt; the collider stays solid and the gate is one-way (`entrySide`), so a locked gate keeps the player in and stops a second push. Pushing through gives i-frames and ends past the wall, so the `triggerRadius` start still works.

### Checks (greybox)
1. `npx vite build` passes.
2. Walk toward the boss from the spawn: it ignores you until about 9 m, then plays its intro. The bar appears with its name. Hits during the intro do nothing.
3. No small bar floats over its head. Lock on and back away past 18 m, staying under 3 s outside the arena: the lock holds.
4. Run out of the arena and wait 3 s: the boss is back at its post with full HP, and the bar is gone.
5. While the fight is active, the Memory Echo shows no prompt.
6. Die to the boss: the bar hides. After respawning, the boss is dormant at full HP.
7. Empty its posture: it can be riposted, gets up, and keeps fighting. It can't be backstabbed.
8. Kill it: the victory banner shows and 500 memories are added. No orb drops; about 3 s later the item popup shows the memory shard.
9. Rest, then fast travel to the world and back: the boss stays gone. Reload the page: it's back.
10. Fight the two knights and both elites: no change. Their small bars still work and they still walk home.
11. Fog gate hooks, from the console with the greybox test gate: give the training boss `fogGate: "GREYBOX_TEST"`. Starting the fight hides the gate's prompt; dying unlocks it; killing the boss dissolves it and you can walk through. Fast travel away and back: the gate is gone.

---

## Phase 2: Health phases

**Status:** DONE
**Also read:** Phase 1's code, and in `EnemyAI.js`: the constructor, `_resetBehaviour`, `_pickOpenerMove`, `_pickFollowupMove`, `_applyHits`

### Task 2.1: Phase data
- [x] A boss config can have `phases`. Each entry overrides the form's own config:
  ```js
  phases: [
    { at: 1, moves: ["sweep_1", "sweep_2"] },
    { at: 0.5, moves: [...], damage: 1.15, ai: {}, behavior: {}, animations: {},
      transition: { clip, duration } },
  ]
  ```
- [x] `at` is the share of max HP where the phase begins, in falling order. `moves` lists ids from the form's single `attacks` list, and leaving it out allows all of them. Keeping one list means `scaleEnemyConfig()` still scales every move.
- [x] `createBossConfig()` warns in the console about an unknown move id, and about a phase with no opener.

### Task 2.2: Switching config (`Enemy.js`, `EnemyAI.js`)
- [x] Move the config-reading lines of the `EnemyAI` constructor into `applyConfig(config, damageScale = 1)`. Also clear `nextOpener` there.
- [x] `Enemy.setPhase(index)` builds a new object from the stored original config plus the phase's overrides and filtered attacks. It sets `enemy.config` and `enemy.behavior`, calls `ai.applyConfig()` and stores `phaseIndex`.
- [x] Call `setPhase(0)` at construction and in `resetToSpawn()` when the config has `phases`.
- [x] `_applyHits()` multiplies damage by `damageScale`.

**Check:** log `enemy.config.attacks.length` before and after the change, and confirm the original config object is unchanged. Remove the log afterwards.

### Task 2.3: Changing phase
- [x] Add `_tryPhaseChange()` to `EnemyAI`. Call it in `update()` after the locked states and the dead-player branch, and before the attack branch. It only acts while fighting, never in `IDLE` or `RETURN_HOME`.
- [x] When HP is at or below the next phase's `at`, call `setPhase()`, refill stamina and posture, and fire `boss:phase`. With a `transition`, start `playScripted()`. Without one, carry on fighting.

**Why here:** it's checked each tick instead of inside `takeDamage()`, so it covers normal and critical damage, and never starts a state in the middle of a hit. The locked states return earlier, which gives the "wait until the riposte ends" rule for free.

### Task 2.4: Training boss
- [x] Phase 1 uses only the sweeps. At 50% it adds `overhead` and `leap`, deals 15% more damage, and is faster (`chaseSpeed` and `attackCooldown`). The transition uses `WeaponBlock` for 2 s.

### Checks (greybox)
1. `npx vite build` passes.
2. Above 50% HP it only sweeps. Crossing 50% stops it, even mid-swing, with no glow left on the sword. It can't be hit for 2 s, then uses the overhead and leap.
3. Cross 50% with a riposte: the riposte and get-up finish before the transition starts.
4. Die in phase 2: the next attempt starts in phase 1, with sweeps only.
5. The greatsword elite still has all four moves at every HP.

---

## Phase 3: Boss moves

**Status:** DONE
**Also read:** `EnemyConfigSchema.js` (the attack mapping), `Player.takeDamage()`, and in `EnemyAI.js`: `_startAttackMove`, `_updateAttack`, `_checkBladeHitbox`

All of these are optional fields on a move, so any enemy can use them later.

### Task 3.1: Several hits in one move
**Done early (2026-12-22)** for Geron's flurry, in `EnemyAI.js` (`_currentHitWindow()`) and `EnemyConfigSchema.js`. `hitWindows` is `null` on a move without it, instead of one window built by the normalizer.

- [x] New field `hitWindows: [{ start, end, damage }]`, where `damage` is a multiplier (default 1). Without it, the normalizer builds one window from `activeStart` and `activeEnd`. With it, set `activeStart` to the first start and `activeEnd` to the last end, so the telegraph code needs no change.
- [x] `_updateAttack()` finds the window for the current time. On entering a new window, clear `hitTargets` and `_hasPrevBlade`, so each window can hit once and the blade doesn't sweep across the gap.
- [x] The mid-swing check in `_checkBladeHitbox()` uses the current window, not the whole move.

### Task 3.2: Shockwave
- [x] New field `shockwave: { time, radius, speed, forward, damage, poiseDamage }`. `_updateAttack()` spawns it once at `time`, `forward` metres ahead of the enemy. Reset the "already spawned" flag in `_startAttackMove()`.
- [x] `Shockwave` adds itself to `scene.shockwaves`, and `MainLoop` updates that list after the enemies. It's a flat ring with an additive material and no light, removed and disposed at full radius.
- [x] It checks the player once, when the ring reaches them, if they're within 1.5 m of its height. A roll's i-frames at that moment avoid it for good.
- [x] Deal damage through `player.takeDamage()` with this stand-in attacker, never the enemy itself: `{ model: enemy.model, ai: { isCurrentMoveParryable: () => false } }`.
- [x] Clear `scene.shockwaves` when an encounter resets or ends.
- [x] `scaleEnemyConfig()` scales `shockwave.damage` too.

**Why the stand-in:** the ring can arrive after the enemy has started its next move. `takeDamage()` would then ask about that move, and a parry could stun the boss from across the arena.

### Task 3.3: Move cooldowns
- [x] New field `cooldown` in seconds (default 0). Keep the remaining times in a `Map` by move id. Tick them in `update()`, start one in `_startAttackMove()`, and clear them in `_resetBehaviour()`.
- [x] `_pickOpenerMove()` skips moves on cooldown. Follow-ups ignore it.
- [x] `createBossConfig()` warns when every opener of a phase has a cooldown, because the boss could then run out of attacks.

### Task 3.4: Boss parry rule
- [x] New `behavior.parryPostureDamage` (schema default `null`). In `Enemy.onParried()`, `null` keeps today's instant stun. A number removes that much posture and starts the regen delay. At 0 the boss is stunned, otherwise call `triggerStagger(0.9)`.
- [x] `createBossConfig()` defaults it to 80.

### Task 3.5: Training boss
- [x] Give the phase 2 `overhead` a shockwave: radius 7, speed 12, 1.4 m ahead, 30 damage, at its `activeEnd`. Add `cooldown: 8`.
- [x] Add a `flurry` move on `SwordSeq1` with two windows, for testing only. Set the window times by watching the blade in debug view (`]`).

### Checks (greybox)
1. `npx vite build` passes.
2. `flurry` can hit twice. Rolling through only one part takes one hit.
3. Standing 5 m from the slam, the ring hits. Rolling into it as it arrives avoids it. Blocking costs stamina, and parrying does nothing.
4. The slam comes at most once every 8 s.
5. Parry three sweeps within about 10 s, with no other hits: it staggers twice, and the third parry opens a riposte (200 posture, 80 each).
6. One parry still stuns a Hollow Knight, and every normal enemy's hits still line up with the swing.

---

## Phase 4: Grab attacks

**Status:** DONE
**Also read:** `combat/getUpClips.js`, `Player.js` (`PLAYER_STATES`, `takeDamage`, `_enterDeath`, `respawn`), `PlayerControls.js` (`update`, `updateStates`, `move`, `applyPhysics`, `syncAnimation`), `PlayerCombat.js` (`startCritical`, `cancelAttack`), `EnemyAI.js` (`_applyHits`, `_updateAttack`, `beginCriticalVictim`), and "Grab attacks" in `ANIMATIONS_PLAN.md`

It's the riposte in reverse: the enemy plays a paired clip while the player is the victim.

### Task 4.1: Move data
- [x] New optional move field, copied by the normalizer:
  ```js
  grab: { hitClip, victimClip, distance, hits: [{ time, damage }] }
  ```
- [x] The move's own `clip` is the reach, and its `activeStart` and `activeEnd` are when the hand can catch. Its existing `hitbox` field names the grabbing hand's bone. A move with `grab` is forced to `parryable: false`.
- [x] `scaleEnemyConfig()` scales each hit's `damage` too.

### Task 4.2: Player victim state (`Player.js`, `PlayerControls.js`)
- [x] Add `PLAYER_STATES.GRABBED` and `PLAYER_STATES.GET_UP`.
- [x] `Player.beginGrabbed({ clip, duration, position, yaw })` returns `false` when the player is invulnerable, dead or already in one of those states. Otherwise: cancel the attack, parry and heal, zero `knockback`, `rollTrail`, `blockStunTimer`, `staggerTimer` and `sprintPivotTimer`, stop overlays, snap to the position and yaw, set `invulnerable`, and play the clip once. With no clip, play `CriticalVictim`.
- [x] `Player.takeGrabHit(amount)` lowers HP and plays the hurt reaction, ignoring `invulnerable`. **It never enters death.** The last hit can leave HP at 0.
- [x] When the timer ends: at 0 HP, call `_enterDeath()` but hold the lying pose instead of playing `Death`. Otherwise go to `GET_UP` and play `GetUp_Back`, starting 0.7 s in, so the player lies still only briefly. Clear `invulnerable` when it ends, then go to `IDLE`.
- [x] Call `registerGetUpClips()` for the player's model, because today only `Enemy.spawn()` does. The temporary clip lies still for 1.2 s, so the same 0.7 s start works.
- [x] Both states must be locked everywhere `PLAYER_STATES.CRITICAL` is checked: `updateStates()`, `anchored` in `applyPhysics()`, and the list in `syncAnimation()`. Also make sure `canMove()`, `canAct()`, `canHeal()`, `canBlock()` and `canRoll()` are false, and that head look-at and the carry pose are off.
- [x] `respawn()`, `kill()` and `_enterDeath()` clear the grab timer and its data.

**Why HP waits:** `setState()` is locked once dead, and dying in mid-air would cut the paired clip.

### Task 4.3: Enemy side (`EnemyAI.js`)
- [x] Add `AI_STATES.GRABBING`. In `_applyHits()`, a move with `grab` calls `owner.beginGrabbed()` instead of `takeDamage()`. Only start the grab when it returns `true`.
- [x] Skip the point-blank query in `_checkBladeHitbox()` for grab moves, so only the hand can catch.
- [x] On a catch: `_cancelAttack()`, zero the attack trail and `knockback`, keep the attack token, and play `hitClip` once. The player's spot is `distance` metres in front, facing the boss. If a wall blocks that spot, move the boss back instead of the player forward.
- [x] While `GRABBING`, the timer applies each entry of `hits` once, at its `time`. The boss holds its position and yaw. It can still be hurt, but can't be staggered, stunned or pushed. At the end, go to `RECOVER` with the normal cooldown and release the token.
- [x] Handle `GRABBING` in `update()` before the dead-player branch, next to `GET_UP`. `_tryPhaseChange()` comes later in the order, so a phase change waits for the grab to end.
- [x] If the boss dies or is reset mid-grab, call `player.endGrab()`: apply no more hits and go straight to `GET_UP`.
- [x] After a grab, the boss must not attack until the player is out of `GET_UP`. Check this in `_pickOpenerMove()`.

### Task 4.4: Training boss
- [x] Add a `grab` move to phase 2, with `cooldown: 12` and range 0 to 3 m. Stand-ins until the real clips exist: `Punch_Left` as the reach, slowed with `windup`, `GreatswordRiposte` as `hitClip`, and `CriticalVictim` as the victim clip. Two hits, 25 and 45 damage.

**The real clips need no code:** each boss's own plan fills in the clip names, the distance and the hit times noted while animating.

### Checks (greybox)
1. `npx vite build` passes.
2. Get caught: both play their clips, HP drops twice, you lie on your back, then get up. Nothing can hurt you in between, and no input does anything.
3. Roll through the reach: nothing happens, and the boss finishes the miss.
4. Hold block, then try a parry: the grab still catches you.
5. Get caught while attacking, healing, sprinting and two-handing: the player always recovers with the right weapon in hand, and the flask isn't stuck in his hand.
6. Die to a grab: no death before the clip ends, no jump into another pose, and "YOU DIED" appears. After respawning, everything works.
7. Get caught against a wall and near an edge: nobody ends up inside a wall or falls.
8. Bring the boss to 50% just before it catches you: the transition starts after the grab.
9. Riposte and backstab a normal enemy: no change.

---

## Phase 5: Several forms and defeat

**Status:** DONE
**Also read:** `Enemy._beginDeath()` and `_updateDeath()`, and the King's transformation in `../docs/narration.md`

### Task 5.1: More than one form
- [x] `BossEncounter.spawn()` spawns every form at the start. Later forms get `setPresent(false)` and aren't registered with the coordinator, or its separation push would move the first form.
- [x] When a form dies and another follows: enter `intermission` for `def.intermission.duration` (default 3 s), remember where it died and whether the player was locked on, unregister it, and fire `boss:intermission` with the duration.
- [x] Then bring in the next form: `setPresent(true)`, `resetToSpawn()`, move it to the place of death facing the player, register it, play its `config.intro` if it has one, restore the lock-on, and fire `boss:formChanged`.
- [x] `reset()` from any form: hide the later forms, then return the first one to its post. Mark it present before calling `resetToSpawn()`.
- [x] Only the last form ends the fight. On defeat, mark every form `defeated`.
- [x] Earlier forms should have `memoriesReward: 0` and no drops (the boss's echo goes on the last form). Warn in the console if one doesn't.
- [x] The HP bar shows the form's own `name` and refills during the new form's intro.

**Why spawn them early:** loading a model in the middle of a fight can stutter, and the fight could be reset while it loads.

### Task 5.2: Body stays for the last words
- [x] New config field `deathLinger` in seconds (default 0), added to both `fadeStart` and `end` in `_beginDeath()`. Geron speaks after his defeat, and his body shouldn't fade first.

### Task 5.3: Training boss and handoff
- [x] Give the training boss a short second form: `Orin.glb` at 3 m, untinted, `SWORD_KNIGHT_MOVESET`, 500 HP. Move the rewards and `deathLinger: 3` to it.
- [x] After the user confirms the phase, update the handoff: `SKILL.md` Section 1, the roadmap's Milestone 4, and a new "Bosses" section in `architecture_and_gotchas.md` with the "What teammates will use" table and the defaults of `createBossConfig()`.

### Checks (greybox)
1. `npx vite build` passes.
2. Kill the first form: no victory banner and no reward. After 3 s the second form stands where the first fell, with a full bar and its own name. The lock-on returns if you had one.
3. Before that, nothing invisible blocks you at the boss's post, and lock-on never picks the hidden form.
4. Die to the second form: the next attempt starts with the first form in its first phase.
5. Die during the intermission, by walking off the edge: the fight resets the same way.
6. Kill the second form: one reward, and the body lies there about 3 s longer than other enemies.
7. Rest and fast travel: neither form comes back.
8. Play once from start to finish with the console open: no errors.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| Normal enemies change after `applyConfig()` or the hit windows | Any field the old constructor set that `applyConfig()` misses, and the default window in the normalizer |
| The boss stays untouchable | Every way out of `SCRIPTED` must turn `hurtboxRig.enabled` back on, including `resetToSpawn()` |
| A hidden form blocks or pushes something | Its collider on the first tick after `enterScene()`, and the coordinator registration |
| The player stays locked or untouchable after a grab | Every way out of `GRABBED` and `GET_UP`: death, respawn, fast travel, and the boss dying or resetting |
| The fight gets stuck after a death or reset | The order in `MainLoop`'s respawn branch, and `reset()` during the intro or intermission |
| The boss stands still in phase 2 | All openers on cooldown or out of range |

**Assumptions, not tested in-game:**
- Training boss numbers and the greatsword timings at 3 m are first guesses.
- The courtyard and chamber sizes come from the navmesh, not from walking them.
- A 3 m boss fits the current camera distance (4.2 m). If it doesn't, put it in the phase summary. Don't change the camera.

## Deviations

**Phase 1**
- Task 1.8: the training boss stands at `(23, 0.2, 19)` with `yaw: -2.19`, not `(0, 0.2, 22)`, because Geron was added at `(0, 0.2, 24)` after this plan was written. The arena edge is about 9.5 m from Geron, just outside his 9 m aggro range.
- Task 1.4: `startMainLoop()` calls `encounter.destroy()` before it takes `prevSnapshot`, not in `cleanupActiveLoop()`. The inventory is copied before the cleanup, so drops granted there would be lost.
- Task 1.4: when the boss and the player die together, the win counts, but the banner is skipped and the drops wait until the player respawns, so neither covers "YOU DIED".
- Task 1.9: an already-defeated boss's gate is removed with `gate.destroy()` instead of a fade, because the scene is still loading.
- Task 1.3: `Enemy.takeDamage()` also skips poise and posture in `SCRIPTED`, as it does in `GET_UP`, for scripted clips with `invulnerable: false`.

**Phase 2**
- Task 2.2: `Enemy._prepareWeaponGlow()` now checks `baseConfig` (the full move list). It runs when the weapon loads, when a boss is in its first phase, so a boss whose first phase has no telegraphed move would never glow later.
- Task 2.3: a phase without a `transition` that starts in the middle of a swing goes to `RECOVER` for 0.25 s, because the swing is cancelled.
- Task 2.3: `boss:phase` counts from 1, so `phase: 2` is the second phase. `Enemy.phaseIndex` counts from 0.
- Note for real bosses: `comboChance` and `maxRange` defaults are fixed per move when the config is made, so a phase's `ai` or `behavior` doesn't change them.

**Phase 3**
- Task 3.2: a player the blade already damaged isn't hit again by the ring of the same swing. In phase 2 the slam (74) and its ring (35) together would kill a 100 HP player with one mistake. A blocked or dodged slam still sends a dangerous ring.
- Task 3.2: the phase's `damage` multiplier also applies to the ring, so 30 becomes 35 in phase 2.
- Task 3.3: rear moves and close-only moves respect cooldowns too, because they also start attacks.
- Task 3.4: a boss without `phases` is checked by the console warnings as one phase with every move.
- Task 3.5: `flurry` has a second hitbox, a volume in front of the hips, plus a light push and a step forward. `SwordSeq1` has only one swing, so in the second window the blade is already past the player. Test move only.

**Phase 4**
- Task 4.4: the grab is on Geron, not the training boss (see Clarifications). It uses his real clips, so the stand-ins weren't needed. `training_boss.js` is kept but no longer spawned.
- Task 4.3: "don't attack until the player is up" is a 0.3 s attack cooldown renewed while the player is down, plus a check in `_tryRearMove()`, instead of a check in `_pickOpenerMove()`. With no opener, the boss would switch between chasing and strafing every tick.
- Task 4.3: when the player can't be pushed back to `distance` because of a wall or an edge, the enemy steps back for the rest (`slideCharacter()` in `groundChecks.js`).
- Task 4.2: the shield is hidden during `GRABBED`, as in `CRITICAL`, because both hands are on the enemy's wrist.
- Geron: "phase 1 moves played faster" in phase 2 isn't done. The framework has no per-phase move speed. Phase 2 instead walks faster and waits less between attacks.

**Phase 5**
- Task 5.1: a new form keeps 1.8 m from a player standing where the last one fell, or they would overlap.
- Task 5.1: a form that fell off the arena is followed at the boss's post, not where it died.
- Task 5.1: the encounter remembers the lock-on every tick, because the dying form's lock is cleared before the encounter sees the death.
- Task 5.1: if the player dies during the intermission, the next form waits, and the fight resets when they respawn.
- Not in the plan: a boss doesn't start while another boss fight is active. The two greybox arenas overlap.
- Not in the plan: console commands `kill()`, `damage()` and `god()` in `scripts/core/DebugCommands.js`, dev server only. The user asked for them to test forms and phases faster.

## Clarifications

- **Phase 4 (user, 2026-12-22):** wire the grab for Geron and replace the training boss in the greybox with him. `data/bosses/geron.js` is now his `BossEncounter` definition: `GeronIntro`, phase 1 (the drill), and phase 2 at 50% HP after `GeronPhase` (every move, the slam's shockwave and the grab). He drops his echo.
- **Phase 4 review (user, 2026-12-22):** the grab's readability and the camera are fine. Geron's damage numbers stay as first guesses and will be tuned later.
- **Phase 5 (user, 2026-12-22):** the training boss returns to its old corner at `(23, 0.2, 19)` with the second form. Geron stays as he is.
