# Core Completion Plan

- **Status:** IN PROGRESS (approved 2026-12-21)
- **Target:** `CORE_COMPLETION`. Issues go to `.agents/issues/CORE_COMPLETION_ISSUES.md` if anything is escalated.
- **Written against:** `feat/boss-framework` at `08b8bdb`. Line numbers shift; search by function name.
- **Coder:** Opus (user's choice this time). Follow `.claude/CLAUDE.md`: one phase at a time, `npx vite build` after each task, stop for review at the end of every phase.

| Phase | Content | Request item | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Shield guard 80/90%, seamless Lower Kingdom lights | 9, 7 | No | DONE |
| 2 | Weapon carry poses on the move (sword swings, greatsword holds) | 8 | No | DONE |
| 3 | Gradual, punishable flask | 1 | No | DONE |
| 4 | Input buffer | 2 | No | DONE |
| 5 | Blood instead of hit flash; white dust death dissolve with a clean ending; parried enemies stop turning | 6, 4, + | No | DONE |
| 6 | Reminiscence Echoes, two ways to acquire, DS2-style HUD with HP limiter, narration update | 3 | No | DONE |
| 7 | Fog gate push-through with i-frames, opaque wall, handoff | 5 | No | DONE |

---

## Context (why)

The user is finishing core mechanics before the next sprint (deadline Jan 12, 2027) and reviewing the teammates' finished VFX/atmosphere work from this week. Problems today:
- The flask heals 65 HP the instant R is pressed (`ConsumableItem.use()`), so a hit mid-drink costs nothing.
- Only attack-during-attack presses after `bufferWindowStart` are buffered (`PlayerCombat._bufferInput()`); every other early press (roll during an attack, attack during a roll, heal during a stagger) is dropped.
- Boss rewards don't exist yet. The design is now **Reminiscence Echoes** (renamed from Memory Fractions), see Clarifications.
- Enemy hits flash white and spray spark dust; deaths dissolve with an orange edge and end abruptly.
- The fog gate wall is a see-through plane with no collider and no interaction, though Orin has a baked `PushThrough` clip (3.0 s).
- In the Lower Kingdom, lights switch off when the camera turns away and come back about a second after you look at them.
- One-handed straight sword jogging holds the arms still; the greatsword doesn't hold its arms while sprinting.
- Every shield blocks 100% of damage.

## Goal (what the player notices)

1. Drinking takes the charge at once; HP flows in while the bottle is at the mouth. A hit stops the flow and the rest is lost.
2. Pressing attack, roll, shield skill or heal slightly early still happens as soon as it can.
3. Five Reminiscence Echoes exist as items: four found on the ground (pick-up orb) and Geron's, which goes straight into the inventory when its holder dies. From the inventory: **Consume** gives 2,000 memories; **Release** raises the counter in the HUD medallion and permanently lowers max HP (5% per scattered echo, 20% for Geron's). The HP bar keeps its length; the lost part is covered by a dark DS2-style limiter.
4. Enemies dissolve with a white edge while white dust blows off them, and the dissolve finishes gently.
5. Walking up to a fog wall shows "Traverse the fog"; Orin pushes through it with i-frames. You can't see through the wall or walk through it otherwise.
6. Hits on enemies (and on the player) spurt blood instead of flashing.
7. Lower Kingdom lights don't change when the camera turns.
8. With a one-handed straight sword, jogging swings both arms. With a greatsword, the sword arm(s) stay in the carry pose while walking, jogging and sprinting.
9. Kite shields block 80% of damage, the tower shield 90%.

## Non-goals

The teammates' parts below are in their checklists in `../docs/Weekly Handoffs/TEAM_SPRINT_CHECKLIST.md` (outside the repo). Build the APIs they name; don't do their part here.

- **Placing the four scattered echoes in the world** (Hans-Maulana, Sprint 5). This plan provides `spawnWorldPickup()`.
- **Geron's drop** (Lead, Boss Framework plan). This plan provides the `directDrop` item flag; Geron's config lists `reminiscence_geron` in `drops`.
- **Endings** (GavMS, Sprint 6). This plan only records `player.releasedEchoes` and `player.consumedEchoes`; nothing reads them yet.
- **Boss fog-gate locking during a fight** (GavMS, Sprint 5). This plan provides `FogGate.setLocked()` and `dissolve()`.
- **Combat VFX for blocks, parries and weapon trails** (GavMS, Sprint 5). This plan only replaces the hit flash and sparks with blood.
- **Sounds** (FerdinandBrian, Sprint 5) for the fog gate push-through and for consuming or releasing an echo.
- **Saving** (GavMS and FerdinandBrian, Sprint 6 stretch), which must store the echo lists and `getCollectedPickups()`. Main menu (FerdinandBrian).
- No change to enemy shields, enemy movesets, roll/backstep numbers, or any `Engine/` file.

## Clarifications (from the user, 2026-12-21)

- **Heal punish:** charge spent on the press; HP flows in between `healStart` 0.65 s and `healEnd` 1.35 s of the 1.8 s `Heal` clip (arm raised, measured from `Orin.glb`); a hit or fall stops the flow and the rest is lost.
- **Reminiscence Echoes:** 4 scattered at -5% max HP each and Geron's at -20% (5 total, -40%, 60% of max HP left). The final boss gives none. Consume = +2,000 memories. Release = counter +1 and the max HP cost. The choice is made from the inventory (Use), with a Yes/Cancel confirm. Update `.agents/docs/narration.md` to match (it still says 3 scattered at -10%).
- **Teammates:** their week's work is finished; the user reviews and refines it here, so items 4 to 7 are in scope. The HUD is the user's own work. Keep the teammates' APIs working.

## Context for the coder

**Read first:** `.agents/skills/soulslike-dev-handoff/SKILL.md`, then `references/architecture_and_gotchas.md` sections 1, 4, 6, 7, 8. Each phase lists more.

### Existing code to reuse

| Piece | Where | Use |
| :--- | :--- | :--- |
| `R15_MASKS.UPPER_BODY / RIGHT_ARM`, `model.createMaskedAnimation()` | `Engine/Util/AnimationBuilder.js`, `ModelObject` | New masked carry and sprint clips (read only) |
| `registerFallbackAnimations()` idle mask loop | `Player.js` | Where masked clips are built |
| `_updatePickUp()` / `tryPickUp()` | `PlayerControls.js` | Pattern for a timed act-state with an overlay (drink) |
| `ParticleEmitter` options `persistent`, `blending`, `burst()` | `Engine/GameObjects/3D/Particle.js` | Blood and dust (world-space particles) |
| `createEmitter()`, `removeEmitter()`, `hitSparks()` | `Game/vfx/ParticlePresets.js` | Pattern for one-shot bursts |
| `ensureCombatMaterial()`, `resetDissolve()` | `Game/vfx/ShaderPresets.js` | Dissolve uniforms |
| `fogGateWall()` | `ShaderPresets.js` | The fog visual; keep its return API |
| `LootOrb.spawn()`, `pickUp()`, `loot:acquired` | `Game/entities/LootOrb.js` | Pick-up mode and the "Item acquired" popup |
| `showConfirm(panel, navigator, msg, onYes, onNo)` | `Game/ui/menu/ConfirmPrompt.js` | Consume / Release confirms |
| `findNearestInteractable()` | `Game/scripts/core/InteractionTarget.js` | Fog gate joins the one-target-per-tick selection |
| `LostMemories.js` module state | `Game/scripts/core/` | Pattern for state that survives fast travel |
| `PhysicalObject` + `scene.addStaticObject()` | Engine / `GreyboxScene.js` | Fog gate box collider (registered at `enterScene()`) |

### Gotchas that apply

- Post-mixer bone overrides run up to 240 Hz; nothing new here overrides bones.
- `playOnce()` keeps an action's `timeScale`; set it back to 1 if you change it.
- Ticks stop during `game.hitstopTimer`; time things with `dt`.
- `prevSnapshot` in `MainLoop.startMainLoop()` carries player state across fast travel; new persistent fields must be added there.
- `PlayerCombat.cancelAttack()` clears `invulnerable`; set i-frames after calling it.
- Camera collision ignores objects tagged `camera_ignore` (`CameraController`, line ~150).
- Enemy configs are shared: never edit one in place. Top-level config fields survive `createEnemyConfig()`.
- One interaction target per tick in `MainLoop`; new interactables take `isTarget`.
- `model.getPosition()` is live; clone to keep it.

## Engine changes

None. If a task seems to need one, stop and ask (CLAUDE.md "Engine permission").

---

## Phase 1: Shield guard values and seamless lights

**Status:** DONE
**Also read:** `Player.takeDamage()` guard branch (~918–977), `data/items/shields/*.js`, `WorldScene.js` `createLightAndVfxManager()` (~437–610) and its constants (~407–414).

### Task 1.1: Shield negation (`kite_shield.js`, `tower_shield.js`)
- [x] `kiteShield()` factory: `damageReduction: 0.8`. Tower shield: `0.9`.
- [x] Kite descriptions say "blocks all physical damage"; change to "blocks most physical damage".
- **Why:** `Player.takeDamage()` already uses `guardItem.getDamageReduction()`; chip damage becomes 20% / 10% and guard break halves the negation as before. Menus show "Guard Negation 80%/90%" automatically.

### Task 1.2: Distance-only light pool (`WorldScene.js`, `createLightAndVfxManager()`)
- **Cause:** candidates are scored with `camDir` (lights behind the camera get `dist * 2.4 + 14`), so turning the camera reassigns the 8 pooled `PointLight`s. A swap fades the old light out (`LIGHT_FADE_SPEED` 3 → 0.33 s) before the new one fades in, which is the "about a second" the user sees.
- [x] Score by distance only: `score = dist`, minus a smaller hysteresis (`LIGHT_HYSTERESIS_METERS` 2.5 → 0.5) for active sources. Remove the `camDir` lookup (keep the `camera` parameter, unused, so callers don't change).
- [x] Add a budget fade so a light reaches zero before it loses its slot. After sorting, if there are more candidates than `POINT_LIGHT_POOL_SIZE`, `cutoff` = raw distance of the closest candidate that was not picked; otherwise `cutoff = Infinity`. For each lit slot multiply intensity by `smoothstep(clamp((cutoff - dist) / BUDGET_FADE_BAND, 0, 1))` with new const `BUDGET_FADE_BAND = 3`.
- [x] Keep the slot blend handshake, `distFade`, flicker, emitter and glow culling unchanged.
- Tag: `AIMOD` block (teammate's `#AI GEN` code) with prompt "lights must not switch when the camera turns; pick by distance and fade a light out before its slot is reused".

### Checks
1. `npx vite build` passes.
2. Greybox: block a Hollow Knight with each shield. Kite (parry and bash) lose about 20% of the hit, tower about 10%; equipment menu shows 80% / 90%.
3. Block until guard break: still breaks, chip is larger.
4. World, Guard Hall (L05 echo is active on the dev server): stand still and spin the camera 360°. No light changes. Walk down a corridor: lights brighten and dim with distance, never pop. Look away and back: nothing changes.

---

## Phase 2: Carry poses on the move

**Status:** DONE
**Also read:** `Player.registerFallbackAnimations()` (~283–350), `PlayerControls.syncAnimation()` (~979–1074) and `updateSwordCarryPose()` (~1125), `EquipableItem.js`, both weapon data files.

### Task 2.1: Carry data (`EquipableItem.js`, weapon files)
- [x] New optional fields `carry` and `twoHandCarry`: `{ walk, jog, sprint }`, each `"upper"`, `"rightArm"` or absent. Default when the field is missing: `{ walk: "upper", jog: "upper" }` (today's behaviour).
- [x] `getCarryOverlay(isTwoHanding, state)` returns `{ clip, mask }` or `null`. `clip` is `${getIdleClip(isTwoHanding)}_Upper` for `"upper"` and `${idle}_RightArm` for `"rightArm"`.
- [x] `iron_shortsword`: `carry: { walk: "upper" }` (jog and sprint swing freely); no `twoHandCarry` (2H unchanged).
- [x] `knight_greatsword`: `carry: { walk: "rightArm", jog: "rightArm", sprint: "rightArm" }`, `twoHandCarry: { walk: "upper", jog: "upper", sprint: "upper" }`.
- **Decision:** a one-handed greatsword holds only the sword arm, so the shield arm still swings ("arms that are wielding a greatsword"). Any 1H straight sword jogs with free arms, shield or not.

### Task 2.2: Masked clips (`Player.registerFallbackAnimations()`)
- [x] For `GreatswordIdle`, build `GreatswordIdle_RightArm` with `R15_MASKS.RIGHT_ARM` (`exclude: false, includeDescendants: true`), next to the existing `_Upper` loop.
- [x] Build `Sprint_Lower` from `Sprint` excluding `UPPER_BODY`, like `Jog_Lower`.

### Task 2.3: `syncAnimation()`
- [x] Replace the `movingSlow` / `weaponIdleUpper` logic with `weapon?.getCarryOverlay(isTwoHanding, state)` for WALK, JOG and SPRINT; still off while blocking, healing or picking up, and only if the model has the clip.
- [x] `useLower` applies only when the carry mask is `"upper"` (or the existing 2H block / busy-hands cases). A `"rightArm"` overlay plays over the full Walk/Jog/Sprint.
- [x] SPRINT branch plays `Sprint_Lower` when `useLower`, else `Sprint`.
- [x] The overlay section already plays `desiredOverlay` on the `"upper"` slot; make sure it now also runs while sprinting.
- `updateSwordCarryPose()` already skips when an `"upper"` overlay is active, so it now only bends the arm for a 1H straight sword jog/sprint. Leave it.

### Checks
1. `npx vite build` passes.
2. 1H straight sword + kite: walk holds the sword stance; jog and sprint swing both arms; blade doesn't clip the leg.
3. 2H straight sword: walk/jog as before.
4. 1H greatsword + shield: walk, jog, sprint keep the sword arm still; shield arm swings.
5. 2H greatsword: walk, jog, sprint hold the full 2H stance; legs keep running; no T-pose or snap when starting or stopping a sprint, rolling, blocking, or drinking.

---

## Phase 3: Gradual, punishable flask

**Status:** DONE
**Also read:** `ConsumableItem.js`, `eucalyptus_flask.js`, `Inventory.use()`, `PlayerControls.tryHeal()`, `_updatePickUp()`, `update()`, `move()`; `InventoryPanel.openActionModal()`; `Player.respawn()` and `_enterDeath()`.

### Task 3.1: Flask data
- [x] `eucalyptus_flask.js`: add `healStart: 0.65`, `healEnd: 1.35`; read them in the `ConsumableItem` constructor (defaults 0.65 / 1.35). Remove the unused `useDuration`.

### Task 3.2: One drink path (`ConsumableItem.use()`, `PlayerControls`)
- [x] `ConsumableItem.use(owner)`: if `owner.controls?.startDrink` exists, return its result; otherwise keep the instant heal (fallback). `Inventory.use()` removes the charge only when `use()` returns true, so the charge is spent on the press.
- [x] `PlayerControls.startDrink(item)`: return false unless `player.canHeal()` and `blockStunTimer <= 0`. Set `this.drink = { item, time: 0, healed: 0 }`, set `ACT_STATES.HEALING`, play the `Heal_Upper` overlay exactly as `tryHeal()` does now (its `onFinished` still returns the act-state to IDLE). Return true.
- [x] `tryHeal()` becomes just `return this.player.inventory.useEquippedConsumable();`.
- Both R and the inventory's Use now go through the same drink.

### Task 3.3: Heal over time (`PlayerControls._updateDrink(dt)`)
- [x] Call it in `update()` right after `_updatePickUp(dt)`.
- [x] If `this.drink` and the act-state is no longer HEALING (stagger, guard break, fall, death and respawn all reset it), set `this.drink = null`: the rest is lost.
- [x] Otherwise advance `time`; `k = clamp((time - healStart) / (healEnd - healStart), 0, 1)`; target `round(healAmount * k)`; add the difference to `player.health`, capped at `stats.maxHealth`. At `k >= 1` clear `this.drink` (the act-state stays HEALING until the clip ends, as now).
- [x] `Player.respawn()` and `_enterDeath()` set `controls.drink = null` for clarity.
- Tag the new methods `AIGEN`, prompt "a flask charge is spent on the press and heals over the drink; a hit stops the rest".

### Checks
1. `npx vite build` passes.
2. Drink at low HP standing still: the bar rises over about 0.7 s, starting when the bottle reaches the mouth; total 65.
3. Get hit at the start of the drink: charge gone, no HP gained.
4. Get hit mid-gulp: some HP gained, the rest lost, charge gone.
5. Walk off a ledge while drinking: flow stops.
6. Use the flask from the inventory menu: same animation and gradual heal. With 0 charges nothing happens.
7. Rest at an echo after drinking: charges refill, nothing stuck in the hand.

---

## Phase 4: Input buffer

**Status:** DONE
**Also read:** `PlayerControls.updateStates()` (~399–514), `triggerStagger/Stunned/BlockStun`, `PlayerCombat.requestLightAttack/HeavyAttack/Parry`, `_requestUnarmed`, `_bufferInput`, `update()` parry branch; `config/player/config.json`.

### Task 4.1: `InputBuffer` (new `Game/entities/Player/InputBuffer.js`)
- [x] Holds one queued action at a time (the newest press wins): `push(action)`, `peek()`, `consume()`, `clear()`, `update(dt)` (drops it after `lifetime`).
- [x] Actions: `"light"`, `"heavy"`, `"left"` (left punch, empty left hand, 1H), `"skill"` (parry or bash), `"roll"`, `"heal"`.
- [x] `config.json`: new `"combat": { "inputBufferTime": 0.4 }`. (`PlayerCombat` already reads `config.combat?.aimCommitLead` with a default; leave that key out.)

### Task 4.2: Combat request results (`PlayerCombat.js`)
- [x] `requestLightAttack`, `requestHeavyAttack`, `requestPunch`/`_requestUnarmed`, `requestParry`, `requestBash` return `"started"`, `"stored"` or `false`:
  - `"started"`: a new move began now.
  - `"stored"`: handed to a combat buffer (`comboBuffered`, `parryBufferedAction`).
  - `false`: not possible yet; the press stays queued.
- [x] `_bufferInput()` returns `"stored"` only when `stateTimer >= bufferStart`, else `false`. The parry branches return `"stored"` when they set `parryBufferedAction`, else `false`.
- [x] `PlayerControls.tryLightAttack/tryHeavyAttack/tryPunch/tryBash/tryParry`: set `STATES.ATTACK`/`PARRY` and stop overlays only on `"started"`; return true for either truthy result. Internal callers in `PlayerCombat.update()` (parry follow-ups) keep working because they ignore the value.
- **Why:** if a stored press stayed queued, it would later start a second attack.

### Task 4.3: Capture and run (`PlayerControls.updateStates()` and `update()`)
- [x] `update()`: age the buffer every tick (`buffer.update(dt)`); clear it on `justEnteredGameplay`.
- [x] At the very top of `updateStates()` (before the CRITICAL/FALL, LAND and block-stun early returns, unless `skipPressTriggers`), push presses: light, heavy, `"left"` (block pressed with no left item and not 2H), parry → `"skill"`, heal.
- [x] Roll stays release-based: on `isActionReleased("roll")`, if `rollPressedInGameplay && !wasSprinting && sprintButtonDownTime < holdThreshold`, push `"roll"`. The reset of `sprintButtonDownTime`, `wasSprinting`, `rollPressedInGameplay` stays where it is.
- [x] Where the press triggers run today (after the block-stun return), replace them with one `_runBufferedAction(moveDir)` that tries the queued action:

| Action | Tried when | Call |
| :--- | :--- | :--- |
| light / heavy / left | `canAct()` or state ATTACK or PARRY | `tryLightAttack` / `tryHeavyAttack` / `tryPunch("left")` |
| skill | `canAct()` or state PARRY | `tryShieldSkill()` |
| roll | the existing `canRollNow` expression | move today's roll block into `_tryRoll(moveDir)` (stamina, cancel attack/parry, roll or backstep using the current `moveDir`) |
| heal | `canHeal()` | `tryHeal()` |

  Consume the action when the call returns truthy, **or** when the state allowed it but it failed for resources (no stamina, no flask, no weapon move). Leave it queued only when the state didn't allow it yet. If the action returns after starting a move, `return` from `updateStates()` as today.
- [x] Clear the buffer at the start of `triggerStagger()`, `triggerStunned()`, `triggerBlockStun()` (presses made before the hit are dropped; presses during the stun still queue), in `Player._enterDeath()` and `respawn()`.
- [x] `toggleTwoHand` and `lockOn` stay immediate.

### Checks
1. `npx vite build` passes.
2. Tap attack during the last part of a roll: the attack starts as the roll ends. Tap it at the very start of a long roll: nothing happens (expired).
3. Tap roll during a sword swing before its cancel window: Orin rolls as soon as the window opens (about 0.68 s). Tap it right at the start of the swing: no roll.
4. Mash attack: the 1-2-1 combo chains as before, one swing per accepted press, never a double swing.
5. Parry, then tap attack during the parry: one attack follows, not two.
6. Press heal while staggered: Orin drinks as soon as he recovers if pressed in the last ~0.4 s.
7. Get hit while a roll is queued: the queued roll is dropped.
8. Open and close the menu: nothing fires on return.

---

## Phase 5: Blood and death dissolve

**Status:** DONE
**Also read:** `Enemy.takeDamage()`, `takeCriticalHit()`, `die()`, `_beginDeath()`, `_updateDeath()`, `resetToSpawn()`, `spawn()`; `ShaderPresets.js` (combat material and dissolve); `ParticlePresets.js`; `Player.takeDamage()` unblocked branch; `HurtboxRig` `parts[].boneObj`.

### Task 5.1: Blood preset (`ParticlePresets.js`)
- [x] `bloodSpurt(scene, position, direction, { color = 0x7a0707, scale = 1 })`: two one-shot emitters, both `persistent: true` (world space), `blending: THREE.NormalBlending`, removed like `hitSparks()`:
  - droplets: about 22 × scale, size ~0.07, life 0.35–0.7 s, speed 2.5–5.5, spread ~0.45, gravity (0, -12, 0), dark red fading to near black.
  - mist puff: about 8 × scale, size ~0.22, life 0.15–0.3 s, speed 0.6–1.4, spread ~0.9, opacity ~0.6.
- [x] Direction helper: normalise `swing * 0.6 + awayFromAttacker * 0.8 + up * 0.35`.

### Task 5.2: Replace flash and sparks (`Enemy.takeDamage()`, `takeCriticalHit()`, `Player.takeDamage()`)
- [x] Remove the `hitFlash(this)` and `hitSparks(...)` calls. Keep the exports (teammates may use them).
- [x] Spurt at `hitInfo.hitPoint`; fallback the `UpperTorso` bone's world position, else position + 1.2 m. Colour `this.config.bloodColor ?? 0x7a0707` (new optional top-level enemy field).
- [x] Criticals: one spurt per beat with `scale: 1.8`.
- [x] Player: spurt only on the unblocked branch of `Player.takeDamage()`. Blocks and parries get none.
- **Decision:** the player bleeds too, as in the souls games.

### Task 5.3: Dissolve driven by game time (`ShaderPresets.js`)
- **Cause of the abrupt end:** the gsap tween uses `power1.in` (slow start, fast finish) and value noise clusters around 0.5, so most of the body vanishes in the last ~0.25 s; the tween also runs on wall time while `_updateDeath()` hides the body on game time.
- [x] `COMBAT_FRAGMENT`: remap noise to spread it, `n = clamp((noise - 0.2) / 0.6, 0, 1)`; edge emissive multiplier 4.0 → about 2.5.
- [x] `ensureCombatMaterial()`: default `edgeColor` white (`0xf2f4f8`). Convert only meshes whose material isn't converted yet (flag in `material.userData`), so it can run again after the weapon loads.
- [x] Replace `dissolveDeath()` with `setDissolveProgress(target, value)` (sets `uProgress`, no gsap). Keep `resetDissolve()`.
- [x] `Enemy.spawn()`: call `ensureCombatMaterial(enemy)` once at the end so the shader compiles during loading instead of at the first death.

### Task 5.4: Death timeline and dust (`Enemy.js`, `ParticlePresets.js`)
- [x] `DEATH`: add `dissolve: 1.4` and `dustLinger: 1.6`. The dissolve starts at the existing fade start (`fadeStart` / `clipFadeStart`).
- [x] `_beginDeath()`: call `ensureCombatMaterial(this)` (picks up the weapon and shield), create the dust emitter, store the wind direction (horizontal, away from the attacker; the enemy's back without one).
- [x] `_updateDeath(dt)`: during the dissolve set `setDissolveProgress(smoothstep(t))` with `t = (time - start) / dissolve`, and emit dust: about 90 particles/s, each `setPosition()` at a random hurtbox bone (`hurtboxRig.parts[i].boneObj` world position + small jitter) then `burst(1)`. At `t >= 1` hide the model; keep `_death` alive until `dustLinger` more seconds, then remove the emitter and clear `_death`. Drop the old opacity fade branch.
- [x] `createDeathDust(scene, windDir)` in `ParticlePresets.js`: `persistent: true`, `emitting: false`, additive, max ~220, size ~0.07, life 0.8–1.6 s, speed 0.4–1.2, `direction` = wind + up × 0.6, `gravity` = wind × 1.5 + up × 0.4, colour light grey to black.
- [x] `resetToSpawn()`: remove any dust emitter and reset the dissolve (already calls `resetDissolve`).

### Task 5.5: Parried enemies turn about 45° to the player's right (added 2026-12-21)
- **Reported:** after a successful parry, the enemy rotates roughly 45° to the player's right during the stun, so a riposte lines up badly.
- **Not diagnosed yet.** Find the cause before changing code. Path: `Player.takeDamage()` parry branch → `Enemy.onParried()` → `EnemyAI.triggerStunned()` (plays `anims.stunned` with `playOnce`, `hurtAnimator.triggerHit()` with `severity: 2.0`).
- Suspects, in order: (1) the stun clip's root/`HumanoidRootPart` or `LowerTorso` carries a yaw key; (2) `hurtAnimator.triggerHit()` adds a twist at severity 2 that doesn't settle; (3) `facingYaw` keeps turning toward a stale attack target during STUNNED (check the STUNNED branch around `EnemyAI` ~983); (4) mid-swing `_cancelAttack()` leaves a tracked yaw offset.
- Log `facingYaw` and the root bone's world yaw over the stun to tell model rotation from bone rotation. Fix at the source: keep `facingYaw` fixed during STUNNED, or strip the yaw from the stun clip's root track when it's registered (in `Game/`, not `Engine/`).
- **Check:** parry each greybox enemy from the front; it stays facing you through the stun, and the riposte prompt and alignment work.

### Checks
1. `npx vite build` passes.
2. Hit a Hollow Knight: no white flash or spark dust; dark red droplets spray along the swing and fall.
3. Riposte and backstab: a bigger spurt on each beat.
4. Get hit unguarded: Orin bleeds; blocking and parrying don't.
5. Kill each greybox enemy type: white edge, dust blows away from you, the last pieces fade out gently with no pop; weapon dissolves too; dust finishes after the body is gone.
6. Kill during hitstop-heavy fights and with a critical: no early hide or leftover body.
7. Die and respawn, or rest: enemies come back fully visible, no stray dust.
8. Telegraph glow on the greatsword elite still works.

---

## Phase 6: Reminiscence Echoes and DS2-style HUD

**Status:** DONE
**Also read:** `Player.js` (`releaseSoul`, `applyLevels`, `respawn`), `Character.getCalculatedStats()`, `Enemy.die()`, `LootOrb.js`, `Inventory.js`, `InventoryPanel.js`, `ConfirmPrompt.js`, `PlayerHUD.js`, `ui.css` (top-left HUD, ~9–120), `StatusPanel.js`, `LevelUpUI.js` (~164–186), `TargetDummy.js` (~113–122), `MainLoop.js` (snapshot ~92–98, restore ~194–201, greybox spawns ~297–326), `.agents/docs/narration.md` "Reminiscence Echoes".

### Task 6.1: Echo items
- [x] New class `Game/items/ReminiscenceEcho.js` (extends `Item`): fields `releaseCost` (share of base max HP), `consumeMemories` (2000), `directDrop` (bool). `isEquipable()` false, `canUse()` true, `stackable` true, `maxStack` 1, category `"key"`.
- [x] `getUseActions(owner)` returns two actions, each with a confirm message: **Consume** ("Consume the echo? You gain 2,000 memories.") calls `owner.consumeEcho(this)`; **Release** ("Release the echo? Your maximum HP falls by N% for good.") calls `owner.releaseEcho(this)`.
- [x] New data file `Game/data/items/echoes/reminiscence_echoes.js` with five factories, registered in `data/items/index.js`:

| id | name | releaseCost | directDrop |
| :--- | :--- | :--- | :--- |
| `reminiscence_departed` | Echo of the Departed | 0.05 | false |
| `reminiscence_abandoned` | Echo of the Abandoned | 0.05 | false |
| `reminiscence_unforgiven` | Echo of the Unforgiven | 0.05 | false |
| `reminiscence_fourth` | Reminiscence Echo (placeholder; user names it) | 0.05 | false |
| `reminiscence_geron` | Geron's Reminiscence Echo | 0.20 | true |

  One-sentence descriptions from the narration. Export `ECHO_RELEASE_COSTS` (id → cost) for `Player`.

### Task 6.2: Player state (`Player.js`)
- [x] Replace `releasedSouls` / `releaseSoul()` with `releasedEchoes = []` and `consumedEchoes = []` (item ids).
- [x] `consumeEcho(item)`: `addMemories(item.consumeMemories)`, push the id, `inventory.removeItem(id, 1)`, fire `player:echoesChanged`.
- [x] `releaseEcho(item)`: push the id, remove the item, `applyLevels(this.stats.levels)` to recompute max HP, fire `player:echoesChanged`.
- [x] Override `getCalculatedStats(levels)`: from `super`, `baseMaxHealth = maxHealth`, then `maxHealth = round(base × max(0.4, 1 - sum of ECHO_RELEASE_COSTS for releasedEchoes))`. Use `this.releasedEchoes ?? []` (the `Character` constructor calls it before the field exists). `applyLevels()` also stores `stats.baseMaxHealth` and already clamps current HP. `LevelUpUI` then shows effective values with no change.

### Task 6.3: Two acquire modes
- [x] `LootOrb`: extract `static grant(player, drops)` from `pickUp()` (add to inventory, fire `loot:acquired` for gained qty); `pickUp()` uses it. Optional constructor options `{ color, pickupId, onPickedUp }` (orb tint; echoes use pale blue `0x9ec5fe`).
- [x] `Enemy.die()`: split the rolled drops; items whose template has `directDrop` go through `LootOrb.grant(attacker, ...)` at once, the rest into the orb as today. Remove the `isBoss → releaseSoul` call (bosses will list `reminiscence_geron` in `drops`).
- [x] New `Game/scripts/core/WorldPickups.js`: module-level `Set` of collected ids; `spawnWorldPickup(scene, { id, position, drops, color })` skips collected ids and marks the id when picked up; `getCollectedPickups()` / `setCollectedPickups()` for the later save system. This is what teammates call to place the four scattered echoes.
- [x] `TargetDummy`: remove the `releaseSoul(1)` call (it would now be free HP loss in the world).

### Task 6.4: Inventory choice (`InventoryPanel.openActionModal()`)
- [x] When the item has `getUseActions()`, list those actions instead of "Use". Running one opens `showConfirm()` inside the modal using `this.modalNav`; on Yes run it, close the modal and re-render; on Cancel go back to the modal.

### Task 6.5: Persistence and status (`MainLoop.js`, `StatusPanel.js`)
- [x] Snapshot `releasedEchoes` and `consumedEchoes` (copies) instead of `releasedSouls`; restore them **before** `applyLevels()` so max HP is right on arrival.
- [x] Status panel: "Echoes Released" with the count; HP row shows `health / maxHealth`.

### Task 6.6: DS2-style HUD (`PlayerHUD.js`, `ui.css`)
- [x] Layout like the user's reference: a round ornamental medallion on the left (about 62 px, dark centre, pewter double ring, four small thorn points) with the released-echo count in the centre; the HP bar (red, ~12 px) and stamina bar (green, ~8 px) start behind the medallion's right edge, each in a thin dark-metal frame with a pewter end cap on the right.
- [x] Wrap trail and fill in an inner element with `overflow: hidden`; the track itself allows overflow so the limiter clasp can stick out.
- [x] Track width, fill % and trail % use `stats.baseMaxHealth ?? stats.maxHealth`. The limiter (new `data-ref="hpLimiter"`) sits at the right end with width `(1 - maxHealth / baseMaxHealth) × 100%`: dark iron with faint diagonal hatching, and a pewter clasp on its left edge taller than the bar. Width transition about 0.6 s.
- [x] Listen for `player:echoesChanged` (pulse the medallion), unsubscribe in `destroy()` (the old `player:memoriesChanged` listener is also never removed there; fix it at the same time).
- [x] Keep the bottom-left diamond, memories box and lock reticle unchanged.

### Task 6.7: Greybox test sources (`MainLoop.js`, greybox branch)
- [x] Spawn `reminiscence_departed` with `spawnWorldPickup()` at `(8, 0.2, 10)`.
- [x] Spawn the greatsword elite with a new config object `{ ...ENEMY_CONFIGS.elite_greatsword, drops: [...its drops, { itemId: "reminiscence_geron" }] }` (never edit the shared one).

### Task 6.8: Narration (`.agents/docs/narration.md`)
- [x] "Reminiscence Echoes" section: five echoes, four scattered at -5% max HP each and Geron's at -20% (-40% total, 60% left); Consume grants 2,000 Memories; the choice is made from the inventory.
- [x] Placements table: add a fifth row for the new scattered echo with name and location marked "to be decided"; fix "4 Total".
- [x] Ending I and II conditions: "all 5" and "-40%". Fix the ordinal wording ("first", "second", "fourth and final") at about lines 119, 137, 174, 267 to fit five.

### Checks
1. `npx vite build` passes.
2. HUD: medallion shows 0; bars as before in length; no limiter.
3. Pick up the greybox echo orb (pale blue): pick-up animation, "Item acquired" popup, Key Items tab lists it.
4. Kill the greatsword elite: Geron's echo goes straight into the inventory with the popup; its shards still drop as an orb.
5. Consume one: +2,000 memories roll in the HUD; counter unchanged; max HP unchanged.
6. Release one (5%): counter 1, a limiter covers 5% of the HP bar, bar length unchanged, Status HP max drops. Release Geron's: 25% covered.
7. Level Vigor: base grows, limiter keeps its share; Level Up preview shows effective max HP.
8. Cancel in a confirm: nothing happens.
9. Fast travel and come back: counter, limiter and inventory kept; the greybox echo orb doesn't come back.
10. Kill the target dummy: no HP change.

---

## Phase 7: Fog gate push-through

**Status:** DONE
**Also read:** `ShaderPresets.fogGateWall()` and `FOG_FRAGMENT`, `WorldScene.js` fog gate loop (~824–838), `presets.js` `WORLD_FOG_GATES`, `SceneCleanup.js`, `InteractionTarget.js`, `MemoryEcho.update()` (prompt pattern), `PlayerControls.update()/updateStates()/syncAnimation()`, `PLAYER_STATES`.

### Task 7.1: Opaque wall (`ShaderPresets.js`)
- [x] `FOG_FRAGMENT`: alpha inside the wall ~0.97 (mist changes brightness, not alpha); keep the soft outer edges and the arch cut. Default `opacity` 1.0 in `fogGateWallMaterial()`; set `opacity: 1.0` in both `WORLD_FOG_GATES` entries.

### Task 7.2: `FogGate` (new `Game/entities/FogGate.js`)
- [x] `constructor(scene, { id, position, yaw, width, height, ...visual })`: builds the visual with `fogGateWall()` and a collider: an invisible `BoxGeometry(width, height, 0.3)` mesh at the wall's centre and yaw, wrapped in `PhysicalObject`, `tags.push("camera_ignore")`, `scene.addStaticObject()`.
- [x] Interaction: `interactRadius` 1.6; `refreshNearest(playerPos)` sets `position` to the closest point on the gate's base line (clamped to width − 0.4) or far away when more than 2.5 m above or below. `update(dt, player, isTarget)` shows "[E] Traverse the fog" (`[A]` on controller) when the target, `!locked`, the player can act, and the loot popup is closed; interact calls `player.controls.startFogTraverse(this)`.
- [x] API kept from `fogGateWall()`: `mesh`, `mist`, `setOpacity()`, `dissolve()` (also disables and removes the collider), `destroy()`. New: `locked`, `setLocked(bool)`, `normal` (unit, horizontal).
- [x] `WorldScene.js`: build `FogGate` instances into `scene.fogGates[marker]` instead of bare walls (same keys, so `SceneCleanup` still works).

### Task 7.3: Traverse state (`Player.js`, `PlayerControls.js`, `config.json`)
- [x] `PLAYER_STATES.FOG_TRAVERSE = "fog_traverse"`. Config `"fogGate": { "pushStart": 0.4, "pushEnd": 2.4, "exitDistance": 1.6 }`.
- [x] `startFogTraverse(gate)`: needs `canAct()` and no block stun. Side = sign of `(playerPos − gatePos) · normal`; travel direction `-normal × side`. Cancel attack and parry, act-state IDLE, stop overlays, face the travel direction, set `invulnerable` **after** the cancel, clear the input buffer, play `PushThrough` once (fallback: walk), store `{ gate, time, from, to }` where `to` = closest gate point − normal × side × `exitDistance`.
- [x] In `update()`, while traversing: tick `_updateFogTraverse(dt)` and `syncAnimation`, skip `move()`/`applyPhysics()`. Position is set directly: XZ eased (smoothstep) from `from` to `to` between `pushStart` and `pushEnd`, Y kept. The gate collider stays on, so enemies can't follow.
- [x] End at the clip's end (or 3.0 s): state IDLE, `invulnerable = false`, `_recoveryBlendTimer` like a roll.
- [x] Locked like CRITICAL: early return in `updateStates()`, in `syncAnimation()`'s skip list, `anchored` in `applyPhysics()`. `canMove/canAct/canHeal` are already false for an unknown state.
- [x] `_enterDeath()`, `kill()` and `respawn()` clear the traverse.
- Tag `AIGEN`, prompt "push through fog gates with the PushThrough clip and i-frames".

### Task 7.4: Wiring (`MainLoop.js`)
- [x] Each tick, `refreshNearest()` every gate, add them to the `findNearestInteractable()` list (orbs still win), then `gate.update(dt, player, gate === target)`.
- [x] Greybox test gate: `new FogGate(scene, { id: "GREYBOX_TEST", position: (-8, 0, 10), yaw: 0, width: 4, height: 4 })` stored in `scene.fogGates` so cleanup destroys it. It stands free; walking around it is fine for testing.

### Task 7.5: Handoff (after the user confirms this phase)
- [ ] Set the plan to DONE. Update `SKILL.md` Section 1 (Reminiscence Echoes, HUD limiter, flask, input buffer, fog gates, blood/dust VFX, light pool), `architecture_and_gotchas.md` (input buffer rules, drink timing, `directDrop` / `spawnWorldPickup`, `FogGate` API, `getCarryOverlay`, budget-faded light pool), and note for the Boss Framework plan below.
- [ ] Ask the user before pointing `.claude/CLAUDE.md` "Start here" step 3 at `.agents/docs/narration.md`.

### Checks
1. `npx vite build` passes.
2. Greybox gate: you can't see the other side or walk through it; the camera doesn't snap when it passes the wall.
3. Stand by it: prompt appears; press interact: Orin plays PushThrough, crosses, ends about 1.6 m beyond. Enemies' hits do nothing during it.
4. Push through from the other side: works both ways.
5. Lock-on doesn't pick targets through the wall.
6. World: C05 and G4 gates are opaque and traversable; the camera stays behind Orin.
7. `setLocked(true)` from the console: no prompt.
8. Fast travel away and back: no duplicate gates, no console errors.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| Lights at the edge of the pool look dimmer in dense rooms | `BUDGET_FADE_BAND`; raising `POINT_LIGHT_POOL_SIZE` costs fill rate on every lit pixel |
| Double attacks or dead presses after Phase 4 | The `"started"` / `"stored"` / `false` results, and that a stored press is consumed |
| Heal never ends or never starts | Every path that resets HEALING; `Heal_Upper` `onFinished`; `startDrink` guard |
| Blood or dust emitters leak | `removeEmitter` timing; `resetToSpawn()` and the `_death` linger |
| Converting enemy materials at spawn costs FPS (shader has a `discard`) | Already the case after any first hit today; drop the spawn call if FPS drops |
| Transparent things behind the fog show through | The wall writes no depth; sorting usually hides them. Check torches near C05 |
| Player ends inside geometry after a traverse | `exitDistance`, gate placement on sloped floors |
| Max HP wrong after fast travel | Snapshot restore order (echo lists before `applyLevels()`) |

**Assumptions, not checked in-game:** drink window 0.65–1.35 s and PushThrough push window 0.4–2.4 s (from bone keys, tune by eye); the C05/G4 fog walls fully cover their doorways once opaque; the greatsword right-arm mask looks right with a shield.

**Boss Framework plan (DRAFT) conflicts:** its Task 1.2 / 1.4 and Phase 1 check 8 expect `die()` to release a soul and the encounter to add drops. After this plan, bosses list `reminiscence_geron` in `drops` and `directDrop` grants it. Update that plan before approving it.

## Deviations

- **Phase 1, Task 1.2:** the budget cutoff is the closest unpicked light's distance **plus** `LIGHT_HYSTERESIS_METERS`. Without it, a light kept in its slot by hysteresis (up to 0.5 m farther than an unpicked one) was already faded to zero.
- **Phase 2, Task 2.1:** `getCarryOverlay()` falls back to `carry` when a weapon has no `twoHandCarry`, so the shortsword got an explicit `twoHandCarry: { walk: "upper", jog: "upper" }` to keep its 2H walk and jog unchanged (the plan said "no `twoHandCarry`").
- **Phase 2, review fix 1 (user report: the 1H greatsword arm still swung on jog/sprint):** the `"rightArm"` overlay averaged with the full Walk/Jog/Sprint, which also animates the right arm. Now it plays on its own `"rightArm"` overlay layer over base clips without the right arm: `Walk/Jog/Sprint/Idle_NoRightArm`, and `Walk/Jog/Idle_NoArms` for a moving shield guard (built in `Player.registerFallbackAnimations()`). `updateSwordCarryPose()` also skips while that layer plays.
- **Phase 2, review fix 2 (user request):** guarding with a shield while holding a greatsword keeps the sword on the shoulder. Carry tables take a `block` key (greatsword: `"rightArm"`); a standing guard plays `ShieldBlock_NoRightArm` under the right-arm layer.
- **Phase 2, review fix 3 (user request):** drinking with a greatsword keeps the sword arm posed. Carry tables take a `heal` key (greatsword 1H and 2H: `"rightArm"`); `tryHeal()` then plays `Heal_Upper_NoRightArm` and the right-arm layer stays on. Added `GreatswordIdle_2H_RightArm`. Phase 3 `startDrink()` must keep this clip choice.
- **Phase 3 (user request after review):** the flask heals 45 HP instead of 65.
- **Phase 4, Task 4.3:** the roll press/release tracking (`rollPressedInGameplay`, the tap check and the reset of `sprintButtonDownTime` / `wasSprinting`) moved with the other presses into a new `_capturePresses()` at the top of `updateStates()`, so a roll tapped during a fall, landing or block stun is queued too. The rule for using up a press: it is consumed when it runs, or when the player was free to act and it still failed (stamina, charges, no move); during ATTACK / PARRY a `false` result keeps it queued.
- **Phase 5, Task 5.5 (diagnosed):** measured in the dev server by calling `onParried()` on each greybox enemy. `facingYaw` and the model rotation stay still; the baked `GuardBreak` clip itself turns `HumanoidRootPart` about 30° and `UpperTorso` up to about 48°, held for about 1.5 s (the hit reaction only leans the torso, its X axis is lateral on this rig). Fix: new `Game/combat/stunClips.js` `removeClipYaw(model, clipName)`, called in `Enemy.spawn()` for `config.animations.stunned`. It rebuilds the clip per model with the twist around each hip/torso bone's up axis removed relative to the first key, keeping the bend. Measured after: within about 8° of the pre-parry facing. The player's own GuardBreak is unchanged.
- **Phase 5, Task 5.1:** added `bloodDirection(hitDirection, victimPos, attackerPos)` next to `bloodSpurt()` so enemies and the player share it.
- **Phase 5, Task 5.4:** the old opacity fade (`_setFading`) is no longer started on death; the method stays for `resetToSpawn()`.
- **Phase 5, review round 1 (user feedback):**
  - *Dust never moved:* `GameScene.addObject()` only reaches `game.dynamicObjects` when a scene is entered, so every emitter made mid-game (blood, sparks, dust) rendered but never updated. `createEmitter()` now registers such emitters, and MainLoop steps them with `stepRuntimeEmitters(dt)` (after hitstop). No Engine change.
  - *Bright flare then cut:* the hard noise clamp put the last part of the body on one value. Now two noise octaves with a gentle stretch, the edge glow dims over the last quarter, and the dissolve runs to 1.15 so every piece is gone before the body hides.
  - *Blood:* fast spray (6–12 m/s, gravity -26, life 0.2–0.42 s, tight spread), a small brief mist.
  - *Blood, round 2:* about 2.5× the droplets (90 per hit, 162 on a critical) in a tighter stream sprayed back toward the attacker; the blade's swing direction tilts it a little (and leads only when there is no attacker).
  - *Dust:* stronger (260 motes/s, bigger, wind ×3).
  - *Player death:* new `Game/vfx/DeathDissolve.js` holds the dissolve and dust for enemies and the player. `Player._enterDeath(attacker)` starts it 1.3 s after death; MainLoop ticks `player.updateDeath(dt)`; the YOU DIED phase is 4.0 s (was 2.8) so it plays before the fade; `respawn()` restores the body.

- **Phase 6, Task 6.1:** the five echoes live in one file and are spread into `ITEM_FACTORIES` as `ECHO_FACTORIES`; `ReminiscenceEcho.getUseActions()` returns `{ label, confirm, run }`. Short labels EDP/EAB/EUF/ECH/GER.
- **Phase 6, Task 6.3:** `LootOrb.grant()` is a static; `spawnWorldPickup()` takes no `pickupId` in the orb itself, it passes an `onPickedUp` callback that records the id.
- **Phase 6, Task 6.4:** the confirm sits inside the item modal (`.ds-modal--confirm` gives it room); Cancel restores the modal's buttons.
- **Phase 6, Task 6.6:** the HP and stamina bars are 14 px wider, the part hidden behind the medallion; widths still scale from the old formula.
- **Phase 6, Task 6.8:** the fourth scattered echo (`reminiscence_fourth`) is a placeholder in the code and "To be decided" in the narration; the Sealed Wing echo's text no longer calls itself "fourth and final".
- **Phase 6, review round 1 (user):** the release confirm is only "Release the echo?" and the item details no longer show the HP cost; the crest is a rhombus like the quick slots with iron studs on its points; the bar end caps and limiter clasp are dark iron rhombus finials (original design, no white); the Status panel shows only max HP and max stamina. Side fixes: `ConsumableItem` defaults to category `"consumable"` so the flask is listed under Consumables; the Ashen Emblem placeholder is no longer registered or given to the player.
- **Phase 6, review round 2 (user):** the ornaments are removed and the HUD is back to clean black, gray and white: the rhombus crest uses the quick slots' frame, the bars have plain gray borders, and the limiter is a plain dark block whose edge (the current max HP) is a thin glowing white slit.
- **Phase 7, Task 7.2:** the camera collides with the gate (no `camera_ignore`). Once the wall was opaque, a camera left on the far side after a push showed only fog; now it is held on Orin's side. `FogGate.update()` takes `(dt, player, screenBanner, isTarget)` like `LootOrb`. `closestPoint()` is public; the traverse uses it.
- **Phase 7, Task 7.3:** config also has `maxDuration: 3.0`. `endFogTraverse()` is public; `kill()`, `_enterDeath()` and `respawn()` call it. While traversing, `PlayerControls.update()` returns early after the stagger/recovery timers (it still ticks stamina and hand props).
- **Phase 7, Task 7.4:** the greybox test gate is built in `GreyboxScene` (arched), not `MainLoop`, so its collider is registered on scene entry like the world's gates.
- **Phase 7, review round 1 (user):**
  - *One way:* `FogGate` takes `entrySide` (1 = from the side its normal faces, -1 = the other side); the prompt and `startFogTraverse()` only work from that side (`canEnterFrom()`). Greybox gate: -1 (the spawn side). World gates: `entrySide: 1` in `WORLD_FOG_GATES`, **not checked in game**.
  - *Hold, then walk:* measured in `PushThrough`, the left hand reaches the wall at ~0.8 s and leaves it at ~1.6 s. Config is now `holdAt 0.85, holdFor 0.7, pushStart 0.9, pushEnd 2.3` (push times in clip time), `maxDuration 4.0`. The clip is frozen (timeScale 0) for the hold; Orin steps up to 0.75 m from the wall while reaching, so the hand meets it, then walks through at a mostly steady pace. `endFogTraverse()` restores timeScale 1.
  - *Hold pose fix (round 2):* 0.85 s froze a bent-elbow frame (left elbow 114°, hand pulled toward the face). The arm is straightest, pressing the wall, at 1.2–1.5 s (elbow 152°), so `holdAt 1.3`, `pushStart 1.35`, `pushEnd 2.4`.
  - *Hold pose fix (round 3, user):* 1.3 s was after his step. The user's pose is the first reach: the arm straightens early at ~0.6 s (elbow 144°) before bending back at 0.8 s. Now `holdAt 0.6`, `pushStart 0.65`, `pushEnd 2.3`; the step up to the wall runs 0.05–0.6 s.
  - *Hands free (user):* `Player.syncHandProps()` hides the equipped sword and shield models (they stay equipped) while praying at an echo (`BONFIRE_REST`) and during `FOG_TRAVERSE`.
  - *Stowed gear (user), replaces hiding:* items take an optional `stowConfig` ({ bone, position, rotation }, scale defaults to the hand's); `Item.setStowed(owner, bool)` moves the model between the hand bone and the stow bone. `syncHandProps()` stows the shield while praying, pushing through fog or two-handing (on the back it stays visible while drinking), and the weapon while praying or pushing through fog. Placements: shields flat on `UpperTorso`, straight sword at the left hip on `LowerTorso` angled back, greatsword diagonal on `UpperTorso` (hilt over the right shoulder, outside the shield). Torso bone axes measured: +X right, +Y up, +Z back.
  - *Greatsword under the shield (user):* greatsword stow lifted (y 0.5 → 0.66) and moved under the shield (z 0.47 → 0.33); shields moved out to z 0.43 (kite) / 0.45 (tower) so they cover it.
  - *Greatsword smaller and higher (user):* stowed scale 0.115 (hand 0.135), y 0.66 → 0.8.
## Clarifications

(See "Clarifications (from the user, 2026-12-21)" above; add new answers here.)
- 2026-12-21: the user added the parry rotation fix to Phase 5 (Task 5.5).
