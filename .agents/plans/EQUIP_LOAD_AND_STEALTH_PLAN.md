# Equip Load and Stealth Plan

- **Status:** IN PROGRESS
- **Target:** backstabs that work on unaware enemies, slower enemy turning, equip load with a heavy roll, and getting up after a critical hit
- **Written against:** `development` at `9ad877c`
- **Branch:** `feat/equip-load-and-stealth`
- **Issues file:** `.agents/issues/EQUIP_LOAD_AND_STEALTH_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Enemies notice less from behind and turn slower | No | DONE |
| 2 | Equip load and heavy roll | No | DONE |
| 3 | Getting up after a critical hit | No | TODO |

The phases don't depend on each other. Follow `.claude/CLAUDE.md`. Stop for review after every phase.

---

## Goal

The player will notice that:
- Walking or jogging up behind an unaware enemy allows a backstab. Sprinting up usually doesn't.
- Enemies take visible time to turn around, so circling one during its attack can get the player behind it. Greatsword enemies are the slowest.
- Carrying the greatsword or the tower shield together with any other weapon or shield makes the roll slow, short and tiring.
- The equipment menu shows the load, and whether an item would make the roll heavy before it's equipped.
- An enemy that survives a riposte or backstab lies on the ground and gets up over 3 seconds, instead of snapping upright.

## Non-goals

- A light or fast roll, a heavier backstep, and load effects on running speed or stamina regeneration.
- A crouch button. Walking (`Alt`, or a slight stick tilt) stays the quiet way to move.
- Changes to critical damage, backstab range or the attack timings in the movesets.
- Critical hits against the player. Nothing in the game can do that today. The get-up clips work on the same skeleton, so a boss plan can reuse them.
- New Blender animations. The user makes them. This plan adds temporary ones that are replaced by name.

## Engine changes

None.

## Animations the user will make

None of these block the coder. Each is picked up as soon as a clip with that exact name is in the GLB.

| Clip | Length | Notes |
| :--- | :--- | :--- |
| `Roll_Heavy` | 1.15 s | Stay in place: the code moves the body for the first 0.7 s. Land heavily, and stand up slowly from 0.8 s |
| `GetUp_Back` | 3 s | Starts from the last frame of `CriticalVictim` (on the back), and ends near `Idle`. Stay low for about the first 2 s, while hits don't land |
| `GetUp_Front` | 3 s | Starts from the last frame of `BackstabVictim` (face down), and ends near `Idle`. Stay low for about the first 2 s, while hits don't land |

`Roll_Heavy` is only needed in `Orin.glb`. The two get-up clips are needed in every enemy model: `Orin.glb` and `Remnant.glb` today.

## Gotchas for every phase

- `playOnce()` doesn't reset an action's `timeScale`, and moves share clips. Any code that changes it must set it back to 1.
- Enemy configs are shared objects. Never edit one in place.
- `EnemyAI._cancelAttack()` also turns off the glow and the shield guard, so use it to interrupt attacks.
- New `ai` values belong in `DEFAULT_ENEMY_CONFIG.ai`, as flat fields. `createEnemyConfig()` merges that object one level deep.

---

## Phase 1: Noticing and turning

**Status:** DONE
**Also read:** in `EnemyAI.js`: `_tryAggro`, `_engage`, `_resetBehaviour`, `_updateChase`, `_updateAttack`, `_rotateToward`, and `update`. Also `DEFAULT_ENEMY_CONFIG.ai` in `EnemyConfigSchema.js`, `PlayerCombat.findCriticalTarget`, and the enemy spawns in `MainLoop.js`.

**Why backstabs fail today:** a backstab reaches 1.75 m. An enemy notices a player behind it at 2.5 m if they're walking, and at 6 m in every other state, including standing still. It then turns almost instantly: half of a 180° turn takes under 0.1 s.

### Task 1.1: Hearing instead of a fixed rear range
- [x] In `DEFAULT_ENEMY_CONFIG.ai`, replace `rearAggroRange` and `sneakAggroRange` with the values below. Nothing else uses the old two.

| Field | Value | Meaning |
| :--- | :--- | :--- |
| `viewAngle` | 80 | Degrees to each side of its facing that an idle enemy can see. Replaces the `REAR_ANGLE` constant (100°) |
| `rearQuietRange` | 3 | Outside the view, for a player who stands still or walks. Changed after review, was 0 (never) |
| `rearQuietReaction` | 3.0 | Seconds before a still or walking player behind it is noticed. Added after review |
| `rearJogRange` | 2.6 | Outside the view, for a jogging player |
| `rearLoudRange` | 8 | Outside the view, while the player sprints, rolls, backsteps, attacks or lands |
| `rearReaction` | 1.0 | Seconds between hearing a jogging player and reacting |
| `rearLoudReaction` | 0.45 | The same, for a loud player |

- [x] Add a helper in `EnemyAI.js` that picks the range from `player.state`: `SPRINT`, `ROLL`, `BACKSTEP`, `ATTACK` and `LAND` are loud, `JOG` is jogging, and everything else is quiet. A range of 0 means never.
- [x] In `_tryAggro()`, keep the height and line-of-sight checks. In the `IDLE` state:
  - player inside the view: behave as now, with `aggroRange` and no delay
  - player outside the view and inside the hearing range: start `noticeTimer` at the matching reaction time if it isn't running, and return false. If the player gets loud while it runs, lower it to `rearLoudReaction` when more than that is left
- [x] Count `noticeTimer` down every tick in the `IDLE` branch of `update()`. At zero, engage and alert the pack exactly as a successful `_tryAggro()` does, unless the player is past `aggroRange` or `aggroHeight`. Going quiet after being heard doesn't cancel it.
- [x] Clear `noticeTimer` in `_engage()`, `_resetBehaviour()` and `beginCriticalVictim()`.
- [x] Enemies walking home keep their full range in every direction, as now.

**Why a delay:** at 4.3 m/s, a jogging player covers the last 0.85 m in 0.2 s. The user asked for enemies to take longer to notice from behind, so a full second leaves about 0.8 s to line up the backstab. The loud delay stays short on purpose: with a full second, sprinting in would work as well. A sprinting player is heard from far enough away that the enemy usually turns in time.

### Task 1.2: Limit how fast enemies turn
- [x] Add `turnRate: 240` and `attackTurnRate: 130` to the `ai` defaults, in degrees per second. Override them in `elite_shield.js` (200 and 120) and `elite_greatsword.js` (150 and 90).
- [x] `_rotateToward()` keeps its smoothing, but limits each step. Give it an optional last argument for the rate, with `turnRate` as the default:

```js
const step = diff * Math.min(1, dt * speed);
const max = THREE.MathUtils.degToRad(rate) * dt;
this.facingYaw += Math.max(-max, Math.min(max, step));
```

- [x] The wind-up tracking in `_updateAttack()` passes `attackTurnRate`.

### Task 1.3: Don't swing at empty air
- [x] Add `attackFacing: 60` (degrees) to the `ai` defaults. In `_updateChase()`, only start an opener when the player is within this angle of the enemy's facing.
- [x] When an opener is ready and in range but the enemy isn't facing the player yet, turn on the spot: set `moveVel` to 0, rotate toward `targetYaw`, play the walk clip and return. This check goes **before** the "close enough but can't swing yet" line that enters `STRAFE`.

**Why the order matters:** `STRAFE` with the `press` stance switches straight back to `CHASE` in the same tick, and neither path rotates the enemy. Without the turn on the spot, it would stand frozen with its back to the player.

Combo follow-ups keep no facing check. An enemy that swings where the player used to be is the opening this phase is meant to create.

### Task 1.4: Facing for the enemies that already spawn
- [x] In `MainLoop.js`, pass `yaw` to the six Forest spawns: `ENEMY_STD_F05_1` to `_5` get -1.77, -1.74, -0.95, -1.52 and -1.77, and `ENEMY_ELITE_F05_1` gets -1.71. Change nothing else about them.
- [x] In the greybox, give the greatsword elite `yaw: Math.PI`, so its back faces the player's spawn for testing.

**Why:** Forest enemies currently face +z, not the path the player arrives on. With the narrower view, the player could walk past them unnoticed. *Assumption: these angles were worked out from the map markers for an earlier plan and haven't been seen in-game.*

### Tested outside the game
A simple simulation of the approach, with the player coming from up to 45° off directly behind:

| Approach | Today | With this phase |
| :--- | :--- | :--- |
| Walk | Always noticed first | Backstab at 1.7 m |
| Jog | Always noticed first | Backstab at 1.7 m |
| Sprint | Always noticed first | Mostly noticed, possible from directly behind a greatsword elite |

Circling at jog speed from the start of the greatsword overhead puts the player about 108° off its front when it lands, instead of 39° today.

### Checks
1. Greybox: walk straight up behind the greatsword elite and press light attack. It's a backstab. Let it lose you, then do the same at a jog, waiting about half a second behind it before attacking.
2. Stand still 2 m behind an idle enemy for 5 seconds: it doesn't react.
3. Sprint or roll 5 m behind it: it turns around after a short moment.
4. Approach any idle enemy from the front: it still notices at about 13 m.
5. During a fight, jog around the greatsword elite as it starts its overhead: the swing misses, and a backstab is possible.
6. Stand behind each enemy type in a fight, inside its reach: it turns on the spot and then attacks. It never stands frozen.
7. The shield elite can be flanked during its attacks, but still blocks from the front.
8. Backstab one knight of the greybox pair: the other one joins.
9. Forest: the six enemies face the path and notice the player coming along it.

---

## Phase 2: Equip load and heavy roll

**Status:** DONE
**Also read:** `Inventory.getCombatStats`, `EquipmentPanel.js`, `StatusPanel.js`, `Game/config/player/config.json`, and in `PlayerControls.js`: `updateStates` (the roll part), `startRoll`, `move` (the `ROLL` branch) and `syncAnimation`

### Task 2.1: Load rule
- [x] Create `Game/data/equipLoad.js` with `MAX_EQUIP_LOAD = 20`, `HEAVY_LOAD_RATIO = 0.5` and `getEquipLoad(weight)`, which returns `{ weight, max, heavy }`. `heavy` is true **above** 50%, so above 10.0.
- [x] `Inventory.getCombatStats()` also returns `maxEquipLoad` and `heavyLoad` from it. `equipWeight` stays as it is: right hand plus left hand.

The current item weights already give the result the user wants, so don't change them:

| Equipped | Weight | Roll |
| :--- | :--- | :--- |
| Shortsword + kite shield | 8.0 | Normal |
| Greatsword alone | 8.5 | Normal |
| Tower shield alone | 9.0 | Normal |
| Shortsword + tower shield | 12.5 | Heavy |
| Greatsword + kite shield | 13.0 | Heavy |
| Greatsword + tower shield | 17.5 | Heavy |

**Why the limit is fixed:** if Vitality or Strength raised it, a levelled player could roll normally with the greatsword and a shield, which defeats the purpose. The flask has no weight, so it doesn't count as another item. A stowed shield still counts while two-handing.

**For new items:** keep the greatsword and tower shield above 8, and anything meant to trigger a heavy roll with them above 2.

### Task 2.2: Heavy roll
- [x] Add a `rollHeavy` block next to `roll` in `config.json`:

| Field | `roll` (today) | `rollHeavy` |
| :--- | :--- | :--- |
| `clip` | `Roll` (add it) | `Roll_Heavy` |
| `speed` | 7.0 | 4.2 |
| `moveDuration` | 0.6 | 0.7 |
| `stateDuration` | 0.7 | 1.15 |
| `iFrameStart` to `iFrameEnd` | 0.1 to 0.6 | 0.12 to 0.42 |
| `tailStart`, `tailEnd` (new) | 0.55, 0.2 | 0.35, 0 |
| `recoveryFade` | 0.3 | 0.3 |
| `staminaCost`, `regenDelay` (new) | 22, 0.8 | 30, 1.0 |
| `fallbackSpeed` (new) | not needed | 0.85 |

- [x] Move `rollCost` and `rollRegenDelay` from the `stamina` block into `roll`. The backstep reads them as a fallback, so point that at `roll` too.
- [x] In `updateStates()`, choose the block once when the roll starts, from `heavyLoad`, and keep it in `this.rollCfg`. Use it for the stamina cost, `startRoll()`, the `ROLL` branch of `move()`, and the recovery fade in `syncAnimation()`. Changing equipment during a roll must not change that roll. The backstep keeps its own block.
- [x] The slide at the end of the roll currently uses fixed numbers, `0.2 + 0.35 * t`. Make it `tailEnd + (tailStart - tailEnd) * t`, which gives the same result for the normal roll. The heavy roll ends at a standstill, so also leave `rollTrail` at zero when `tailEnd` is 0.
- [x] In `startRoll()`, play `rollCfg.clip`. If it doesn't exist, play `Roll` at `fallbackSpeed`. Set the action's `timeScale` on **every** roll, to 1 in the normal case, or the next normal roll stays slow.
- [x] In `syncAnimation()`, treat `Roll_Heavy` like `Roll` in `fromRecovery`.

The heavy roll covers about 3.3 m instead of 4.5 m and has 0.3 s of i-frames instead of 0.5 s. Enemy hits are dangerous for 0.16 to 0.25 s, so it can still dodge any single attack when timed well.

### Task 2.3: Show it in the menus
- [x] `EquipmentPanel.renderSlots()` and `StatusPanel`: change the weight row to "Equip Load", shown as `12.5 / 20 (Heavy roll)`. Leave out the brackets when the load is normal. Use the existing `ds-stat-down` class when it's heavy.
- [x] In the item picker's preview, add an "Equip Load" row with the total before and after the swap, using the same format. Work it out from the other hand's item plus the previewed one, without equipping anything. Skip it for the Quick Item slot.

### Checks
1. Shortsword and kite shield: the roll looks and feels as before, and so does the backstep.
2. Add the tower shield: the roll is slower and shorter, costs more stamina, and ends without sliding.
3. Try every row of the table in Task 2.1. The menu and the roll agree.
4. Heavy roll, switch to light equipment, and roll again: the second roll plays at normal speed.
5. Roll heavily through a Hollow Knight's slash: possible with good timing, and an early or late roll gets hit.
6. The picker shows "Heavy roll" before the item is equipped.
7. Fast travel with heavy equipment: the roll is still heavy.

---

## Phase 3: Getting up after a critical hit

**Status:** TODO
**Also read:** in `EnemyAI.js`: `beginCriticalVictim`, the recovery timers at the top of `update`, and `_applyPhysics`. Also `Enemy.spawn`, `resetToSpawn`, `_beginDeath`, `EnemyGroupCoordinator` (`INCAPACITATED_STATES`), `PlayerCombat.findCriticalTarget` and `shieldClips.js` (the pattern to follow)

**Today:** both victim clips drop the body between 3.05 and 3.65 s and then hold it on the ground. The state ends at 4.17 s, and the enemy blends to standing in 0.2 s.

### Task 3.1: Temporary get-up clips
- [ ] Create `Game/combat/getUpClips.js` with `registerGetUpClips(model)`. When `GetUp_Back` or `GetUp_Front` is missing, build it by playing the fall backwards: sample every track of `CriticalVictim` (for back) or `BackstabVictim` (for front) from 3.65 s down to 3.05 s, about 24 keys, into a 3 s clip: lie still for the first 1.2 s, then rise with smoothstep over the remaining 1.8 s. Use each track's `createInterpolant()`, as `Player._addWaistTurnToGuard()` does. Do nothing if the source clip is missing.
- [ ] Call it in `Enemy.spawn()` after `setAnimations()`.
- [ ] Add `getUpBack: "GetUp_Back"` and `getUpFront: "GetUp_Front"` to `DEFAULT_ENEMY_CONFIG.animations`.

**Why build a clip:** playing the original with a negative `timeScale` would leave it reversed for the next critical hit.

### Task 3.2: Get-up state
- [ ] Add `GET_UP: "get_up"` to `AI_STATES`, and to `STATES` and `NON_SR_STATES` in `Character.js`. Add the AI state to `INCAPACITATED_STATES` in the coordinator.
- [ ] `beginCriticalVictim()` remembers the type, and whether a victim clip was actually played.
- [ ] When the critical timer ends, refill posture as now. If a victim clip was played and the matching get-up clip exists, enter `GET_UP`. Otherwise use the old path to `RECOVER`.
- [ ] `GET_UP` plays the get-up clip once, right away, for its real length (read from the clip, about 3 s). After that, go to `RECOVER` as now.
- [ ] Handle `GET_UP` next to the other locked states at the top of `update()`, so it also finishes when the player dies. In `_applyPhysics()`, treat it like `CRITICAL_VICTIM`: no separation push and no ledge push.

### Task 3.3: Two seconds of i-frames
- [ ] Add `getUpIFrames: 2.0` to `DEFAULT_ENEMY_CONFIG.behavior`. Set `hurtboxRig.enabled = false` when `GET_UP` starts, and back to true after that many seconds, or when `GET_UP` ends if the clip is shorter. `resetToSpawn()` already turns it on, and `die()` already turns it off.
- [ ] In the last second, hits do normal damage and can kill, but don't interrupt the animation: `Enemy.takeDamage()` skips `applyPoiseAndPostureDamage()` and its results while the AI is in `GET_UP`. Otherwise a stagger would snap a half-risen enemy upright.
- [ ] `findCriticalTarget()` skips enemies in `get_up` for the whole 3 s.

**Why:** the player is free again at about 4.25 s, while the enemy can be hit again at about 6.2 s and stands at about 7.2 s. The player gets time to heal or step back, plus a short chance to hit the enemy as it rises.

### Checks
1. Backstab an enemy that survives it: it lies face down, gets up and continues the fight. No snap and no T-pose.
2. Riposte one: the same, from its back.
3. Attack it in the first 2 seconds on the ground: nothing happens. Attack in the last second, while it rises: it takes damage and keeps getting up. No critical is possible until it stands.
4. Kill an enemy with a critical: it stays down and fades out as before.
5. Critical the same enemy twice: the second fall plays normally.
6. Die while an enemy is getting up: it finishes, then walks home. Rest while one is getting up: it's back at its post and can be hit.
7. Try it on a Hollow Knight, the Remnant Knight and both elites.

---

## Deviations

- **Phase 1, Task 1.2:** `_rotateToward()` already had `turnSpeed` as its third parameter, so the rate is a new sixth parameter (`turnRate`) after pitch and roll, not the last argument of a short list. The wind-up call passes `10, 0, 0, attackTurnRate`.
- **Phase 2, after review:** no menu says "(Heavy roll)" any more. `formatEquipLoad()` gives `12.5 / 20 (63%)`, the share of the maximum, in the Equipment panel, the Status panel and the picker. The value is still red when the load is heavy, and that is the only sign of a heavy roll in the menus. Task 2.3 and check 6 are changed to match.
- **Phase 2:** the menu code also uses `formatEquipLoad(weight)` in `Game/data/equipLoad.js`, which builds the `12.5 / 20 (Heavy roll)` text for both panels and the picker. The picker's load row shows only the new total when the swap doesn't change the weight. The normal roll block gained `clip: "Roll"` and `rollHeavy` has `trailMultiplier` and `trailDecay` copied from `roll` (still unused, as before).
- **Phase 1, fourth review:** `rearJogRange` is now 8 (was 2.6, then 5, then 10) and `rearLoudRange` is 10 (was 8), so sprinting is heard from further than jogging again. At 8 m with a 1 s reaction, a jogger is still about 3.7 m away when the enemy engages. Look at these first if jogging up behind an enemy no longer works.
- **Phase 1, third review:** `PIVOT` now lasts `pivotDuration` 0.5 s and its turn takes `pivotTurnTime` 0.3 s. Earlier numbers in this list (1.0 s, 0.75 s and 0.5 s) are superseded.
- **Phase 1, second review:** jogging is heard from `rearJogRange` 5 (was 2.6). `PIVOT` turns in `pivotTurnTime` 0.75 s and stays locked for `pivotDuration` 1.0 s. Because tracking in a fight was so quick that the enemy was never more than a few degrees off, `PIVOT` never triggered mid-combat, so `turnRate` (110°/s) is back as the cap for every `_rotateToward` call that doesn't pass its own limit (fight tracking, wind-ups, going home). A player further than `pivotAngle` (100°) from the facing of an enemy in `CHASE`, `STRAFE`, `CIRCLE_WAIT` or `RECOVER` sends it into `PIVOT`. After `PIVOT` it goes to `CHASE`, or `CIRCLE_WAIT` without a token.
- **Phase 1, after review (turning):** the user dropped the turn-rate cap from Task 1.2. `turnRate` and `attackTurnRate` no longer exist, and the elite overrides are gone: enemies turn at the old speed. Instead:
  - When an opener is ready and in reach but the player is outside `attackFacing`, the enemy enters a new `PIVOT` AI state (Task 1.3 no longer turns on the spot in `CHASE`). It lasts `pivotDuration` (1.0 s), turns at a constant speed that fills the whole second (the angle at entry divided by 1 s), and can neither walk nor attack. It keeps its attack token and goes back to `CHASE` when the timer ends.
  - A combo follow-up (`_startAttackMove(move, true)`) can turn only `chainTurnLimit` (60°) in total while it tracks the player, so a player who got behind the enemy is missed. Openers still track freely.
  - Checks 5 and 6 now read: circling during a chained follow-up makes it miss, and an enemy that has to turn for a new opener pivots for about a second and then attacks.
- **Phase 1, after review:** the user wants a player who stands still behind an enemy to be noticed after a few seconds, not never. `rearQuietRange` is 3 and the new `rearQuietReaction` is 3.0s. Check 2 now reads: standing still 2 m behind an idle enemy, it reacts after about 3 seconds.
- **Phase 1, Task 1.1:** the hearing code is split into `_hearingRange()`, `_hearPlayer()` and `_tickNotice()` next to `_tryAggro()`. `noticeTimer` is also cleared when the player is dead while the enemy is idle.

## Risks

| Risk | Look first at |
| :--- | :--- |
| Backstabs are now too easy | `rearJogRange` and `rearReaction`. A shorter delay makes jogging up harder |
| Enemies feel slow or passive in a normal fight | `turnRate` first, then `attackFacing` |
| An enemy freezes near the player | The order of the checks in Task 1.3 |
| Heavy roll feels useless | `iFrameEnd`, before `speed` |
| The reversed fall looks stiff | Expected until the real clips are ready |
| Numbers feel wrong | They come from a simple simulation and haven't been played |
| Merge conflicts in `MainLoop.js` | The `origin/new-characters-2` branch edits the greybox spawns too |

## After the last phase

Set the plan to `DONE` and update the handoff: remove known issues 3 and 4, add the three pending clips to the animation list as temporary, and describe the hearing values, turn rates, equip load and the `GET_UP` state.
