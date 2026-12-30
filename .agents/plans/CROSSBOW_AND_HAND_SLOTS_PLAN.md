# Crossbow and Hand Slots Plan

**Status:** DONE (December 30, 2026; approved by the user on December 29, 2026)
**Branch:** `feat/combat-and-animation-polish`. Other sessions edit files in this checkout at the same time: re-read a file right before editing it, change only your own lines, and never undo a change you didn't make.
**Written:** December 29, 2026, revised the same day against `d79ec5b`. Feature freeze is Saturday, January 9, 2027.

| Phase | Content | Who | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | The crossbow animations in Blender, built into Orin, the Guard and the Bandit | Blender session, the user reviews each clip | No | DONE |
| 2 | Two equipment slots per hand, cycled with the D-pad | Coder | No | DONE |
| 3 | The crossbow for the player, in either hand or both, with bolts that fly | Coder, then the user judges the feel | No | DONE |
| 4 | Aiming with LT, the crosshair, headshots | Coder, then the user judges the feel | No | DONE |
| 5 | A guard and a bandit who switch between crossbow and blade (greybox) | Coder, then the user judges the feel | No | DONE |
| 6 | Placement in Castle Town, the pickup, tuning, docs | Coder, then the user plays | No | DONE |

**Order:** Phase 2 needs nothing from Phase 1, so it can be done while clips wait for review. Phase 3 needs both. Phases 4 and 5 both need Phase 3, but not each other.
**If time runs short,** stop after any phase: each one leaves a complete game. After Phase 3, 6.2 to 6.4 and 6.6 are the minimum to give the player the weapon.

## Goal

- Each hand has two equipment slots. D-pad right cycles the right hand and D-pad left the left hand, matching where those slots sit in the HUD diamond.
- The player can find, equip, shoot, reload and upgrade a crossbow. It goes in the right hand, in the left hand, or in both hands at once. It uses bolts, which are limited: he finds them on enemies and in the map.
- Holding LT zooms in to Orin's head and shows a crosshair. RB shoots where it points. A hit to the head deals more damage.
- Some guards carry a crossbow and a sword, and some bandits a crossbow and a dagger. They shoot from a distance, draw the blade when the player gets close, and go back to the crossbow when the player gets away.
- A bolt can be seen, rolled through and blocked.

## Non-goals

- Crossbows for any enemy other than guards and bandits. Remnants and bosses don't change.
- Changing any clip that already exists. Phase 1 only adds new ones.
- Two crossbows at once, several bolt types, bow and arrow, or throwing items.
- Aiming with anything other than a crossbow.
- Headshot damage from swords, or from enemies' bolts.
- Ripostes or backstabs with the crossbow.
- More slots for the flask. D-pad up and down stay unused in gameplay.
- Placing crossbow bandits in the world. Phase 5 makes one ready in the greybox; the user decides where they stand.
- Moving enemy markers or adding enemies to the world. Phase 6 only changes the type of three guards that already stand there.

## Design decisions

These are settled. Items marked ★ are the ones the user is most likely to want different; each can be changed without touching the rest of the plan.

| Topic | Decision |
| :--- | :--- |
| Hand | Either. There is one crossbow, so putting it in one hand takes it out of the other |
| ★ Two hands | The two-hand button works while the crossbow is in the **right** hand, as for swords. It reloads in 1.35 s instead of 1.8 s. With the crossbow in the left hand, the button two-hands the right weapon and the crossbow goes on the back, as a shield does |
| Bolts | Limited: loot only, no refill at Memory Echoes or on respawn, at most 30. Guards never run out |
| ★ Damage | 40 base, Dexterity scaling 1. Twelve body hits kill about one Town Guard Knight (400 × 1.2 health), so it supports the sword and doesn't replace it |
| ★ Headshot | × 1.75, and × 1.3 against bosses. Fully upgraded, twelve perfect headshots would otherwise take about 60% of Geron's health from a distance |
| ★ Equip load | All four items count, also the two on standby (changed by the user on December 30, 2026) |
| ★ Where the player gets it | Added to the existing `ITEM_C02_01` pickup in Castle Town |
| ★ Which guards | One in each of the three guard packs (see 6.1) |
| Standby items | Not shown on the player's body |
| Reload | Automatic after a shot, slow walk, no blocking. A roll cancels it and the next shot press starts it again |
| Aim without LT | At the locked target's chest. Without a lock, level along the camera's direction |
| Flight | Straight, no drop, 34 m/s for the player and 24 m/s for guards |
| Range | 20 m for the player, aimed or not, below the guards' 22 m leash |
| Guard's bolt | Can be rolled through and blocked, never parried. Passes through other enemies |

### Controls

The same actions as today, so key rebinding keeps working. "Shield skill" is the `parry` action.

| Crossbow in | RB (`lightAttack`), RT | LB (`block`) | LT held (`parry`) |
| :--- | :--- | :--- | :--- |
| right hand, shield in the left | shoot | shield guard | **aim**; no parry or bash while the crossbow is out |
| right hand, left hand empty | shoot | aim | aim |
| both hands | shoot | aim | aim |
| left hand | right-hand weapon | shoot without aiming | aim; **RB and RT then shoot**, not swing |

- ★ On the keyboard LT is `C`, and the right mouse button is `block`. So with the crossbow in both hands, or with no shield, right mouse aims and left mouse shoots. With a shield it is `C`.
- Nothing changes while no crossbow is in an active slot.

## Context

### Read first

- `.agents/skills/soulslike-dev-handoff/references/architecture_and_gotchas.md`, Sections 4 and 6 to 10
- `Game/items/Inventory.js`, `Item.js`, `EquipableItem.js`
- `Game/data/items/` : `iron_straightsword.js`, `knight_greatsword.js`, `kite_shield.js`, the flask, and `index.js`

Each phase lists what else it needs. Phase 1 needs only its own list and "The model" below.

### Existing code to reuse

| Need | Use |
| :--- | :--- |
| Projectile list, stand-in attacker, clean-up, debug mesh, prewarm | `Game/combat/Shockwave.js` |
| Did a segment touch a body | `HurtboxRig.intersectSegment(p0, p1, radius)`, and `HurtboxRegistry.rigs` for all bodies |
| Did a segment touch a wall | `game.Physics.raycast(origin, dir, maxDistance, excludeObj, excludeTags)`; returns `{ object, point, normal, distance }` |
| An upper-body action with a timer that ends safely when interrupted | `startConsume()`, `_updateConsume()`, `endConsume()` in `PlayerControls.js` (~982) |
| Early presses that wait for their turn | `InputBuffer` with `_capturePresses()` and `_runBufferedAction()` (~544 to 620) |
| Masked clips shared by the player and enemies | `Game/combat/shieldClips.js`, with `createMaskedAnimation` from `ModelObject` and `R15_MASKS` |
| A temporary camera mode that eases in and out | `sideView` and `sideReturn` in `Game/scripts/camera/CameraController.js` |
| Turning a bone after the animation has run | `updateHeadLookAt()` in `PlayerControls.js` (~1508), called from `MainLoop.js` (~833) |
| An event that fires once at a set time in an enemy move | the shockwave block in `EnemyAI._updateAttack()` (~1866) |
| An enemy keeping its distance, walking around walls, seeing the player | `_holdDistance()` (672), `_walkTo()` (1147), `_updateSight()` (708) and `hasSight` |

### Gotchas

- **About 40 places read `inventory.equipment` or `getEquipped(slot)`.** They must keep working unchanged. So `equipment[slot]` stays the item in the hand, and the new slots are stored beside it.
- **Much code takes any left-hand item for a shield:** `PlayerCombat.getLeftShield()`, `Player.canBlock()` (~936), and the guard layers in `syncAnimation()`. A crossbow there must not count as one.
- **Every equip loads a new model and `stretchAlongY` clones its geometry** (`Item._attachModel`). Harmless when changing gear in a menu; with D-pad cycling it leaks GPU memory. See 2.2.
- `EquipableItem`'s constructor and `createEnemyConfig()`'s move list are whitelists. **A field that isn't added there is silently dropped.** Top-level enemy config fields survive.
- `_attachToken` protects against a model that finishes loading after the item was put away. Keep it working when cycling fast.
- **Two clips that move the same bone average each other.** An arm driven by an overlay needs a base clip without that arm (`_NoRightArm`, `_NoLeftArm`, `_NoArms`).
- A player combo step runs i-frames, the swing sound, the blade hitbox and blade-on-ground effects by default. Punches and bashes skip some of them; a shot must skip all of them.
- In `EnemyAI`, `playEnemySwing()` runs at `activeStart` even for `harmless` moves.
- `requestLightAttack()` punches when the weapon has no combo.
- `model.playOnce()` keeps the action's old `timeScale`. Set it every time.
- While the system menu's tab strip is open the player still has gameplay controls. One press must not do both; `controls.menuTookPress` (`MainLoop.js` ~631) exists for this.
- `CameraController.getForward()` is horizontal only. A positive `pitch` puts the camera above Orin, looking down.
- `CutsceneDirector` saves the camera's `fov` when a cutscene starts and puts it back afterwards. If aiming is still on at that moment, the zoom stays forever. See 4.1.
- Hand bone axes on both rigs and both hands, checked in the model files: **+Y runs from the wrist down through the fingers, and −Z is up when the arm is stretched forward.** Sword blades point along −Z.

### The model

`public/models/Items/Crossbow/Crossbow.glb` (3.6 MB, not tracked by git yet; the user has to commit it). Also in `../soulslike assets/Items/Crossbow/`.

- Four meshes: Steel, Wood, Rope and Leather. No bolt and no animations. The bolt is built in code.
- **The string can be drawn.** It is the Rope mesh, with the Leather mesh on it. In the mesh's own coordinates it lies across X from −0.93 to 0.93 at z ≈ 0.2, and nearly all its points are at the tips or the middle. Moving each point back by `draw × (1 − |x| / 0.93)` along −Z gives a clean V. The steel bow doesn't bend with it, which hardly shows at this size.
- It carries a baked tilt. This rotation removes it and points the muzzle along the fingers with the top up: `rotation: [-1.735, 0.147, -0.267]` (radians, XYZ). The same rotation fits both hands.
- With that rotation at scale 1, along hand Y: the stock's end at −0.71, the string at +0.20, the front of the wood at +0.53, the stirrup at +0.81. The bow is 2.0 wide.
- **Starting values, settled in 1.1:** `scale: 0.4` (about 0.65 m long, 0.8 m wide), right hand `position: [-0.01, 0.27, 0]`, left hand the same with X mirrored. The grip point is a guess.
- Its file names the source: "Medieval Crossbow" by iedalton on Sketchfab, CC BY 4.0. Credit is required (6.4).

## Engine changes

None. If one turns out to be needed, stop and follow the Engine permission rules.

---

# Phase 1: The animations

**Status:** DONE

**Also read:** `.agents/skills/blender-soulslike-animation/` and `.agents/skills/animation-polishing/` (the user asked for this Blender work, so the usual "ignore" doesn't apply), `.agents/docs/animation_polish_guide.md` (Sections 1, 2, 6 and 7, and "Straight sword" in 5), "Making a clip" in `.agents/skills/soulslike-dev-handoff/references/animation_timing_sheet.md`

### The clips

The user's list was six: shoot and charge for each hand, and a hold for one and for two hands. **Two more are needed for the player and one for the guard.** Only six need full work, because the left-hand ones are mirrored from the right.

| # | Clip | Frames | From | Used by |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `CrossbowIdle` (hold, right hand) | 60, loop | the user's list, new | Orin, Guard, Bandit |
| 2 | `CrossbowIdle_2H` (hold, both hands) | 60, loop | the user's list, new | Orin |
| 3 | `CrossbowShoot` (right) | 39 | the user's list, new | Orin, Guard, Bandit |
| 4 | `CrossbowShoot_L` | 39 | the user's list, mirrored from 3 | Orin |
| 5 | `CrossbowReload` (charge, right) | 54 | the user's list, new | Orin |
| 6 | `CrossbowReload_L` | 54 | the user's list, mirrored from 5 | Orin |
| 7 | `CrossbowIdle_L` (hold, left hand) | 60, loop | **extra**, mirrored from 1 | Orin |
| 8 | `CrossbowShoot_2H` | 39 | **extra**, new: with clip 3 his left hand would let go at every shot | Orin |
| 9 | `CrossbowSwap` | 27 | **extra**, new: an enemy changes between blade and crossbow | Guard, Bandit |

**Not needed as clips:**

- **Aiming.** Frame 8 of each shoot clip is the aiming pose. The game freezes that frame while LT is held and tilts the arms with the camera (4.2).
- **A two-handed charge.** The left hand already pulls the string in `CrossbowReload`. The game plays that clip faster.

### Rules for all of them

- Rig `__Orin_Armature`, 30 fps, in place, frames start at 1, so frame `f` is at `f ÷ 30` s. Exact action names, no `_Upper`.
- Upright torso: at most 15° forward and 5° sideways. Planted feet don't move at all; these clips have no steps.
- **The game often plays only the arms of a clip**, while legs and torso walk. So hands must meet the crossbow and each other through the arms alone. Don't use torso or head movement to make a hand reach.
- The hand that doesn't hold the crossbow may carry a shield, the straightsword or the greatsword. None may cut through the body or the crossbow.
- The polishing guide's targets apply: wrist bend under 65°, hand or forearm overlap under 0.10, quaternion signs continuous.

### Tasks

- [x] **1.1 The work file and the grip.**
  - New `../soulslike assets/Rigs & Animations/Combat/Crossbow.blend`, made by saving a copy of `Straightsword.blend`. Never save over that one. Keep `SwordIdle` and `SwordIdle_2H` in it for reference.
  - Put the real crossbow, a shield and both swords on the hand bones **exactly as the game does**, from the items' `attachConfig` values. Give the string a preview shape key for the draw.
  - Settle scale and grip position first: the fist closes around the stock behind the string, with the thumb side up. Check the right hand, then the left.
  - Measure and write into the table under 1.6: scale, position for each hand, muzzle point in hand space, how far the string is drawn (scale 1).
  - *Check:* stills from the front, both sides and behind, for both hands. **The user approves the grip before any clip is made.**

- [x] **1.2 The two new holds (1, 2).**
  - `CrossbowIdle`: legs and hips copied from `SwordIdle`. Right elbow bent at about 90°, crossbow at waist height, muzzle forward and about 15° down, bow clear of the thigh. Left arm relaxed. Slow breathing, nothing else.
  - `CrossbowIdle_2H`: crossbow held low across the front, muzzle forward and slightly to the left. Right hand at the grip, left hand under the front of the wood, never on the string or in its path.
  - *Check:* first and last frame are the same pose. The user reviews both.

- [x] **1.3 The two new shots (3, 8).** Both use the same frames, because the game uses one set of timings:

  | Frames | What happens |
  | :--- | :--- |
  | 1 | exactly frame 1 of the matching hold |
  | 1 to 6 | the hips sink and turn first, then the crossbow comes up to eye level and the head tilts 15° to the stock. One hand: arm forward, elbow slightly bent. Two hands: stock at the right shoulder, cheek near it |
  | 6 to 9 | steady, only the fist creeps a little. **Frame 8 is the aiming pose**: muzzle level and exactly forward |
  | 9 | the bolt leaves (0.30 s) |
  | 10 to 12 | the kick: muzzle up about 10°, elbow and shoulder give way |
  | 13 to 20 | back on the target, the head still at the stock |
  | 20 to 39 | slowly down in a curve, sinks a little too low and ends exactly on frame 1 of the hold |

  - In frame 8 the crossbow must not hide the point straight ahead as seen from over his shoulder, or the crosshair in Phase 4 is covered.
  - *Check:* the muzzle's direction on frames 6 to 9 is within 1° of straight ahead. The user reviews both.

- [x] **1.4 The charge (5).**

  | Frames | What happens |
  | :--- | :--- |
  | 1 to 13 | he bends over the crossbow, it tips down in front of him, the left hand catches the string on 13 |
  | 13 to 29 | **one** pull that gathers speed, with the legs and the back. Caught by the lock on 29 (0.97 s) |
  | 30 to 47 | the hand lets go upwards and goes straight home. It doesn't come back. The bolt appears on 30, under the hand. **Loaded on 32** (1.07 s) |
  | 35 to 54 | the crossbow comes up again, ends on frame 1 of `CrossbowIdle` |

  - A shield on the left forearm swings outward, not through the chest.
  - It must also look right at 1.33 times the speed, blended from and to `CrossbowIdle_2H`.
  - *Check:* on frames 13 to 29 the hand is within 0.1 of the drawn string. The user reviews it.

- [x] **1.5 The left-hand clips and the guard's change (4, 6, 7, 9).**
  - Mirror 1, 3 and 5 onto the other side (copy the pose, paste flipped, for every key). Then correct what the mirror can't know: the swords in the right hand. During `CrossbowReload_L` the fist holding a sword does the pulling, so its blade points outward and down, away from the leg.
  - `CrossbowSwap`: right hand down to the left hip, **swaps on frame 11** (0.37 s), back to the front by 27. One clip for both directions, so it starts and ends in a pose between the guard's sword idle (`animations` in `movesets/sword_knight.js`) and `CrossbowIdle`.
  - *Check:* in the left clips, look at both swords and at the empty hand. The user reviews all four.

- [x] **1.6 Into the game.**
  - Export only the nine clips to `Crossbow.fbx` beside the work file, and copy it to `public/animations/combat/Crossbow.fbx`.
  - Add clips 1 to 8 to `public/models/Orin/character.json`, and 1, 3 and 9 to the `character.json` of `Guard` and `Bandit`. The two holds and `CrossbowIdle_L` are loops: `startAtZero: true`.
  - **Ask the user before building:** `npm run build:character -- Orin`, `-- Guard` and `-- Bandit` overwrite the `.glb` and the `.blend` of that model in `public/models/`.
  - Fill in this table for the coder, and add a "Crossbow" part to Section 5 of the polishing guide.

  | Value | Result |
  | :--- | :--- |
  | Scale | 0.5 |
  | Position, right / left hand | `[-0.01, 0.313, -0.115]` / `[0.01, 0.313, -0.115]` |
  | Muzzle, right / left hand (hand space) | about `[∓0.01, 0.58, -0.13]`, calculated from the model |
  | String draw at scale 1 | 0.25 back along the stock (`draw` = 0.25 in the formula under "The model") |
  | String during the charge | `drawn(f)` in `crossbow_clips.py`: with `t = (f - 13) / 16` it is `1 - (1 - t^1.9)^1.9`, 0 before frame 13 and 1 from 29 (times 0.25) |
  | Changed frames, if any | The bolt still leaves on 9 and the weapon still changes on 11. New: string caught on 29, bolt visible on 30, loaded on 32. The clips are longer: shots 39, charge 54, swap 27 |

### Checks

1. All three builds print `BUILD_OK` and list the new clips. `npx vite build` passes.
2. Every clip that existed before still has the same length in all three models. Compare the lists from before and after the build.
3. In the browser console, play each new clip on Orin, a guard and a bandit in the greybox. Nothing is twisted or offset, and the loops don't hitch.
4. Play the game for a few minutes: nothing else has changed.

**Stop here for review.**

---

# Phase 2: Two slots per hand

**Status:** DONE

**Also read:** `Game/entities/Player/Player.js` (constructor, `setTwoHanding`, `syncHandProps`, `_initModelSystems`), `Game/entities/Player/PlayerControls.js` (`updateStates` to `_runBufferedAction`), `Game/ui/hud/PlayerHUD.js`, `Game/ui/menu/EquipmentPanel.js`, `InventoryPanel.js`, `KeybindPanel.js`, `ControlsPanel.js`, `Game/scripts/core/SaveGame.js`

- [x] **2.1 Slots in the inventory (`Game/items/Inventory.js`).**
  - Add `hands`, beside `equipment`. Shape: `{ rightHand: { slots: [itemOrNull, itemOrNull], active: 0 }, leftHand: { … } }`.
  - **The rule that must always hold:** `equipment[hand] === hands[hand].slots[hands[hand].active]`. Change both in one private helper and nowhere else.
  - `equip(slot, itemId, index = active)`: into the active slot it works as now. Into the standby slot it only stores the item: no `onEquip`, no model. If the item is already in the other slot of that hand, the two slots swap. An item is never in both.
  - `unequip(slot, index = active)`: emptying the standby slot must not call `onUnequip` or end two-handing.
  - `cycleHand(slot)`: switches to the other slot and returns true. Returns false and changes nothing when the other slot is empty. If the active slot is empty and the other isn't, it switches.
  - `getHandSlots(slot)` returns `{ slots, active }` for the UI. `findHandSlot(itemId)` returns `{ slot, index }` or null.
  - `isEquipped()`, `removeItem()` and `upgradeItem()` must cover standby items too. `consumable` keeps one slot and its old code path.
  - Keep firing `inventory:equipmentChanged` and `inventory:changed`, also for changes to a standby slot.
  - Two-handing: keep today's behaviour when the active right-hand item changes to another weapon. If the slot becomes empty, two-handing ends.
  - *Check:* in the browser console, equip and cycle; the rule above holds after each step.

- [x] **2.2 Keep each item's model (`Game/items/Item.js`).**
  - After the first load, keep the prepared model on the item. The next equip attaches that model again and doesn't instantiate or stretch.
  - Attaching a kept model must happen in the same tick, so cycling never shows an empty hand. It must reset `_stowed`, apply `attachConfig` again and call `owner.syncHandProps()`, exactly like the first time.
  - `_attachToken` still decides: unequipping during the first load must leave nothing on the body, but the loaded model may be kept.
  - If the owner's model has changed since (scene travel creates a new one), attach to the new one.
  - *Why:* the geometry leak under Gotchas.
  - *Check:* log `game.renderer.info.memory.geometries`, cycle 30 times, and compare. It may rise on the first cycle only.

- [x] **2.3 Load standby models early (`Player.js`, `ShaderWarmup.js`).**
  - Standby items need their model loaded and its shader compiled before the first cycle, or the game hitches in a fight. Add a method to `Item` that prepares the model without attaching it. Call it when an item goes into a standby slot and in `_initModelSystems()`.
  - In `warmUpShaders()`, wait for the player's standby models and add them to the scene, hidden from play, only while compiling. Take them out again in the existing `finally`.

- [x] **2.4 Saves (`Inventory.toJSON()` and `fromJSON()`).**
  - Add `hands: { rightHand: { slots: [id, id], active }, leftHand: … }`. Keep writing `equipment` as now.
  - An old save has no `hands`: put its `equipment` into slot 1 of each hand and leave slot 2 empty. Keep `FORMAT` at 2 in `SaveGame.js`.
  - `fromJSON()` only unequips the active items now. Clear the standby slots as well, or gear from the last scene stays in them.
  - Ignore ids that no longer exist or that aren't in the inventory.
  - Scene travel restores through the same functions (`prevSnapshot`, `MainLoop.js` ~374).

- [x] **2.5 Input.**
  - `Game/config/game/game_keybinds.json`: `cycleRightHand` (`arrowright`, `DPadRight`) and `cycleLeftHand` (`arrowleft`, `DPadLeft`). The menus use the same inputs in another context, so they don't clash.
  - Players with saved key bindings get the new actions by themselves: `bindKeybinds()` in `Game/scripts/Game.js` merges them over the defaults.
  - `PlayerControls._capturePresses()` pushes `"cycleRight"` and `"cycleLeft"` into the input buffer. `_runBufferedAction()` runs them when `player.canAct()` is true, through a new `Player.cycleHand(slot)`.
  - `Player.cycleHand(slot)`: calls `inventory.cycleHand()`, plays `gripSwitch` on success, and has a 0.3 s cooldown. An empty other slot does nothing and makes no sound.
  - Cycling must not stop `updateStates()` from running on, like healing. See the last line of `_runBufferedAction()`.
  - `MainLoop.js` ~631: add `uiLeft` and `uiRight` to the actions that set `menuTookPress`.
  - `KeybindPanel.js` `SECTIONS` and `ControlsPanel.js` `GROUPS`, under Combat: "Switch Right Hand" and "Switch Left Hand". `inputLabels.js` already has names for the arrow keys and the D-pad.

- [x] **2.6 HUD (`PlayerHUD.js`, `ui.css`).**
  - Each hand slot gets two small pips. The filled one is the active slot; hide both when the standby slot is empty.
  - A short pulse on the slot that changed. Reuse the existing pulse style if it fits.
  - Reserve the count element on both hand slots (`.ds-slot-count`, as the flask has), hidden until Phase 3 uses it.
  - The slot is only 90 px. Two-line names must not push the pips out.

- [x] **2.7 Menus (`EquipmentPanel.js`, `InventoryPanel.js`).**
  - The equipment screen lists Right Hand 1, Right Hand 2, Left Hand 1, Left Hand 2 and Quick Item. Mark the active slot of each hand. `activeSlot` becomes a slot and an index.
  - The picker marks an item in the other slot of that hand (for example "[Slot 2]") and choosing it swaps the two.
  - The equip load preview changes for both slots of a hand, because standby items count too. An item from the other slot only swaps places, so the load stays.
  - Inventory modal: a hand item offers "Equip in slot 1" and "Equip in slot 2", or "Unequip" when it is in either. `[E]` shows for both slots.

### Checks

1. `npx vite build` passes.
2. Start a New Game in the greybox. Equipment shows five rows; slot 2 of both hands is empty. D-pad left and right do nothing and make no sound.
3. Put the greatsword in Right Hand 2 and another shield in Left Hand 2. Each D-pad side changes only its own hand; the HUD's pips, names and the models follow at once.
4. Press D-pad right during an attack's last moments and during a roll. The weapon changes as soon as Orin is free, never mid-swing.
5. Two-hand the sword and cycle to the greatsword: he stays two-handed. Cycle the shield while two-handing: the new shield is on his back.
6. Pick the item of slot 2 for slot 1: they swap. Unequip slot 2: the hand doesn't change.
7. Open the system menu and use the D-pad on its tabs. The weapons don't change.
8. Fast travel, rest, die, and reload the page with Continue. All four slots and the active ones are as before.
9. Load a save made before this phase: the old gear is in slot 1.
10. The geometry count doesn't rise after the first cycle (2.2).

**Stop here for review.**

---

# Phase 3: The player's crossbow

**Status:** DONE

**Also read:** the table under 1.6, `Game/entities/Player/PlayerCombat.js` (`getLeftShield`, `requestLightAttack`, `requestHeavyAttack`, `startStep`, `update`, `_applyHits`), `Game/entities/Player/PlayerControls.js` (`tryShieldSkill`, `tryPunch`, the `startConsume` group, `syncAnimation`, `_getMoveSpeed`), `Game/entities/Player/Player.js` (`canBlock`, `syncHandProps`, `registerFallbackAnimations`), `Game/entities/Character.js`, `Game/combat/Shockwave.js`, `Game/combat/HurtboxRig.js`, `Game/combat/shieldClips.js`, `Game/audio/SoundFX.js` (`SOUND_BANK`)

- [x] **3.1 An item for either hand (`EquipableItem.js`, `Inventory.js`, `EquipmentPanel.js`, `InventoryPanel.js`).**
  - New item field `slots`, default `[slot]`. `getForSlot()` and `equip()` check `slots` instead of `slot`.
  - `equip()` first takes the item out of whichever hand slot it is in, in **either** hand. If it was the active item there, that hand becomes empty. Swapping within one hand works as in 2.1.
  - `Inventory` passes the hand to `onEquip(owner, hand)`. New field `leftAttachConfig`, used for the left hand instead of `attachConfig`. The kept model from 2.2 gets the right one each time.
  - Search for other reads of `item.slot` and correct those that mean "the hand it is in".
  - The inventory's modal offers all four hand slots for such an item.
  - *Check:* move the crossbow through all four slots. It is only ever in one, and in the right place in each hand.

- [x] **3.2 The items (`Game/data/items/`).**
  - `crossbow`: `slots: ["rightHand", "leftHand"]`, category `weapon` (so reinforcing works as for swords), attack 40, poise damage 12, weight 2.0, `upgradeStep` 0.15, scaling `{ strength: 0, dexterity: 1 }`. Attach values from 1.6. `stowConfig` on the back; start from the greatsword's.
  - New field `ranged`: `{ ammoId, speed: 34, range: 20, radius: 0.08, reloadTime: 1.8, twoHandReloadTime: 1.35, headshotMultiplier: 1.75, bossHeadshotMultiplier: 1.3, muzzle, leftMuzzle, shot }`.
  - `shot` is one combo step, used for light and heavy attack: stamina 10, `activeStart` 0.30, `stateDuration` 1.30, no lunge. The last 0.7 s only show him lowering the crossbow: from 0.60 s on, moving, rolling, blocking and charging may cut it short with a normal blend, so the longer clip never makes the player slower. Its clip depends on the grip: `CrossbowShoot`, `_L` or `_2H`.
  - `idleClip` `CrossbowIdle`, `twoHandIdleClip` `CrossbowIdle_2H`, and a new `leftIdleClip` `CrossbowIdle_L`.
  - `loaded` is a plain property of the item, true at first and **not saved**. It stays as it is while the crossbow is on standby.
  - `carry` for walk, jog, sprint, block and heal: the arm that holds it. `twoHandCarry`: both arms, and only the right arm for heal.
  - `bolt`: category `consumable`, so it appears in an existing inventory tab, but it can't be equipped or used. Stackable, `maxStack` and `maxCharges` 12, `refillAtBonfire: true`. The base `Item` doesn't copy the last two fields; add them there.
  - Register both in `index.js`.
  - *Check:* the inventory lists both, the bolts offer no "Use" or "Equip", and a rest refills them. An empty stack must survive a save, as an empty flask does.

- [x] **3.3 The bolt (new `Game/combat/Bolt.js`).**
  - Model it on `Shockwave`: it adds itself to `scene.bolts`, has `update(dt, player)`, `remove()`, `static clearAll(scene)` and `static prewarm(scene)`.
  - Constructor input: scene, start point, direction, `{ speed, range, radius, damage, poiseDamage, headshot, team: "player" | "enemy", owner, moveId }`.
  - The mesh is built in code and its geometry and material are shared by all bolts: a thin shaft about 0.35 m long, a dark tip and simple fletching. Add a faint, short trail so it can be seen at 24 m/s.
  - **Each tick, test the whole way from the last position to the new one.** Nearest hit wins between a body and a wall:
    - Player's bolt: every rig in `HurtboxRegistry.rigs` except the player's own. Skip disabled rigs.
    - Guard's bolt: only `player.hurtboxRig`. It flies through other enemies.
    - Wall: `Physics.raycast` over that distance. **For both teams, exclude the player's model (`excludeObj`) and the tags `enemy` and `npc`.** The player's collision capsule is bigger than the hurtboxes, so otherwise a guard's bolt would stop at the capsule and never hit. Fog gates must stop bolts, so nobody can shoot a boss from outside.
  - Player's bolt hits: damage was fixed when it was fired. Call the target's `takeDamage(amount, player, hitInfo)` with the real player as attacker, so kills pay out and packs are alerted. `hitInfo` needs the same fields as in `_applyHits()`.
  - Guard's bolt hits: use a stand-in attacker as `Shockwave` does, with `moveId` so the fight report names it. If the player is invulnerable the bolt goes on flying and may not hit again on a later tick.
  - A stand-in's position decides whether a block is frontal. Use the shooter's model, as `Shockwave` does.
  - On a wall: it stops, stays for 4 s and is removed. In a body: it is removed at once; the blood spurt is enough. At its full range: removed.
  - Keep at most 24 per scene and remove the oldest first.
  - `]` shows the tested segment and its radius.

- [x] **3.4 Masked clips and the string (new `Game/combat/crossbowClips.js`).**
  - `registerCrossbowClips(model)`, called from `Player.registerFallbackAnimations()` and later for guards. It makes no poses of its own. From the baked clips it builds:
    - the arm-only versions: `CrossbowIdle_RightArm`, `CrossbowIdle_L_LeftArm`, `CrossbowIdle_2H_Arms`, `CrossbowIdle_2H_RightArm`, `CrossbowReload_Arms`, `CrossbowReload_L_Arms`;
    - the frozen aiming poses for Phase 4: frame 8 of each shoot clip as `CrossbowAim…_Arms` (`THREE.AnimationUtils.subclip`, or copy that one key);
    - every base clip without an arm that this model still lacks. Guards have no `_NoRightArm` clips today.
  - `setStringDraw(model, amount)`, 0 to 1: moves the Rope and Leather points as described under "The model". Clone those two geometries once per crossbow, because models of one file share them.
  - `setBoltVisible(model, on)`: the bolt lying on the crossbow, a child of its model.
  - Drawn and with a bolt while `loaded`. During the shot, both let go on frame 9. During the charge, the string follows the clip from frame 13 to 29 and the bolt appears on 30.

- [x] **3.5 Holding it (`Player.js`, `PlayerControls.js`, `EquipableItem.getCarryOverlay`).**
  - `getLeftShield()` returns null for an item with `ranged`, and `canBlock()` is false when the only thing to block with is a crossbow, in the left hand or in both. Also check the HUD and `takeDamage()` for guard values taken from the left hand.
  - New mask value `"leftArm"` for `getCarryOverlay()`, and a new overlay layer `leftArm` in `syncAnimation()` beside `rightArm`.
  - Crossbow in the left hand, standing: the right weapon's idle without its left arm, plus `CrossbowIdle_L_LeftArm`. Moving: the `_NoLeftArm` clips. Together with the greatsword's right-arm carry: the `_NoArms` clips and both layers.
  - Two-handing with the crossbow in the left hand: `syncHandProps()` stows it on the back, as it does a shield. It can't aim or shoot from there.
  - *Check:* stand, walk, jog, sprint, drink and swing the sword in all three grips.

- [x] **3.6 Shooting (`PlayerCombat.js`, `PlayerControls.js`).**
  - `getActiveCrossbow()` returns `{ item, hand }` for a crossbow in hand and not stowed, or null. All code below uses it.
  - Follow the Controls table, except aiming, which comes in Phase 4. Until then LT does nothing with a crossbow in hand, and neither does LB where the table says "aim". `tryPunch("left")` and `tryShieldSkill()` have to check for the crossbow first.
  - A shot goes to a new `_requestShot({ item, hand })`. It never looks for a critical target, never buffers a combo and never punches. With the crossbow in the right hand, `findCriticalTarget()` returns null.
  - `_requestShot`: during an attack returns false, so the press waits in the input buffer. No bolts: plays `flaskEmpty`, returns false. Not loaded: starts the reload and returns false. Otherwise starts the step.
  - In `update()`, a step with `ranged` skips i-frames, swing sound, blade hitbox, blade-on-ground effects and lunge. When `stateTimer` passes `activeStart`, once: spend one bolt, set `loaded` to false, create the `Bolt`, play the sound and shake the camera lightly.
  - Turning during the wind-up toward a locked target already works. Without a lock, turn toward the camera's direction instead of the movement input.
  - **Direction:** from the muzzle's world position to the locked target's chest (use the point the lock-on reticle uses). Without a lock: level, along the camera's direction. If a wall is between Orin's chest and the muzzle, start the bolt at the chest, or he can shoot through thin walls.
  - Damage: move the formula out of `_applyHits()` into a small function and use it for both. `Inventory.getAttackBonus()` reads the right hand's scaling; let it take the weapon, so a crossbow in the left hand uses its own attack and scaling.
  - When the step ends normally and bolts are left, start the reload.

- [x] **3.7 Reloading (`Character.js`, `PlayerControls.js`, `Player.js`).**
  - New act state `RELOADING`. `startReload()`, `_updateReload()` and `endReload()` follow the `startConsume` group: the overlay `CrossbowReload_Arms` or `CrossbowReload_L_Arms`, a timer, and an end that is safe at any time. `loaded` becomes true at 1.07 s of clip time. With both hands the clip plays at `1.8 ÷ 1.35` times its speed.
  - Interrupted by a roll, backstep, stagger, grab, fall, death or cycling: it ends and stays unloaded, with the string at rest. The next shot press starts it from the beginning.
  - `canAct()` must be false while reloading, except that a roll is allowed. `canRoll()` is the user's own code: add the state with an `AIMOD` comment.
  - Cycling either hand is allowed while reloading, so the player can go to the sword in an emergency. With the crossbow in the left hand, a sword attack also ends the reload.
  - `_getMoveSpeed()`: the same multiplier as healing. No sprint.
  - `syncAnimation()`: treat it like `consuming` (overlay on the arms, the legs keep walking). Add `CrossbowShoot` to the `fromAttack` pattern, or the return to idle snaps.
  - `syncHandProps()`: the other hand's item is stowed while charging (see Deviations, 1.4).

- [x] **3.8 The rest.**
  - `MainLoop.js`: update `scene.bolts` right after the shockwaves (~698). Call `Bolt.clearAll` on respawn (~771), in `cleanupActiveLoop` (~165) and when resting (`MemoryEcho.js`, where `refillBonfireItems` is called, ~339 and ~460). `Bolt.prewarm` before the shader warm-up.
  - HUD: the slot of the hand that holds the crossbow shows the number of bolts, dimmed while unloaded.
  - `SOUND_BANK`: `crossbowShoot`, `crossbowReload`, `boltHitWall`, `boltHeadshot`, from files already in `public/sounds/` (candidates: `Player/Equip/kenney_metalLatch.ogg`, `World/Lever/lever_pull_01.ogg`, `Combat/Swings/General`). Hits on bodies use the existing hit sounds. They are placeholders; the user adjusts combat sounds.
  - Console command `crossbow()` beside the others in `DebugCommands.js`: gives the crossbow and 12 bolts.
  - `CutsceneStage`: the endings stand the equipped right-hand item in the pool. Use the first right-hand item that isn't ranged; if there is none, leave it out. An item on standby has no `_attachedObject` and no parent, so `_stand()` needs its kept model from 2.2, and the clean-up has to take it out again instead of putting it back on a bone. Do the same for a shield, if the scene shows the left-hand item.

### Checks

1. `npx vite build` passes.
2. `crossbow()`, then try it in the right hand, the left hand and with both hands. In each it sits in the fist, points forward, and doesn't cut through the body while standing, walking, jogging and sprinting.
3. Locked on, shoot the Guard Knight from 5, 12 and 16 m in all three grips. Each bolt hits the chest; damage and blood appear; he and his pack react.
4. Without a lock, shoot along the camera's direction. The bolt flies level and sticks in the wall.
5. Shoot past 20 m: the bolt disappears. Shoot at a wall from right in front of it: nothing goes through. Shoot at a fog gate: it stops.
6. The string snaps forward with the shot and is pulled back by the hand in the charge. Two-handed, the charge is visibly quicker.
7. Roll in the middle of a charge: it stops; the next press starts it again. Cycle to the sword and back: still unloaded.
8. Crossbow right, shield left: LB guards. Crossbow left, sword right: RB swings, LB shoots, and nothing blocks. Two-hand the sword then: the crossbow is on the back and can't shoot.
9. Stand behind an enemy with the crossbow in the right hand and shoot: no backstab. With the sword in the right hand and the crossbow in the left: backstabs work.
10. Shoot all 12: the HUD counts down, then a dry sound. Rest: 12 again.
11. Kill an enemy with a bolt: memories and loot come as usual.
12. Die, travel and rest with bolts in the air: none are left over, and there are no console errors.
13. The first shot after loading causes no hitch.
14. With no crossbow equipped, parry, bash, punch and block work exactly as before.

**Stop here for review.** The user judges the reload time and the damage.

---

# Phase 4: Aiming and headshots

**Status:** DONE

**Also read:** `Game/scripts/camera/CameraController.js`, `Game/config/camera/config.json`, `Game/entities/Player/PlayerControls.js` (`toggleLockOn`, `updateLockOn`, `move`, `updateFacing`, `updateHeadLookAt`), `Game/ui/hud/PlayerHUD.js` (the lock reticle), `Game/combat/HurtboxRig.js` (`intersectSegment`)

- [x] **4.1 Starting and ending (`PlayerControls.js`).**
  - `startAim()`, `_updateAim(dt)` and `endAim()`, with a flag `aiming`. It is not an act state, because shooting and charging go on while it is held.
  - It starts while the button from the Controls table is held, `getActiveCrossbow()` isn't null, and the player can act, is shooting or is charging. Read the held button each tick, so aiming returns by itself after a roll if LT is still down.
  - It ends when the button is let go, and at once on: roll, backstep, stagger, grab, fall, death, drinking, picking up, cycling the crossbow away, shield guard, resting, any menu, dialogue, a cutscene, and leaving the scene.
  - **A cutscene saves the camera's field of view when it starts**, so `playCutscene()` must find the zoom already gone. Give the camera a way to drop it instantly.
  - Lock-on: when aiming starts, turn the camera to the locked target's chest, remember the target and release the lock. When aiming ends, lock on again if the target still lives and is in range. The lock-on button does nothing while aiming.

- [x] **4.2 The camera (`CameraController.js`, `config.json`).**
  - A mode beside `sideView`: `setAim(on, side)`, plus `dropAim()` for the instant end. New block `aim` in the config:

    | Field | Start value | Meaning |
    | :--- | :--- | :--- |
    | `distance` | 1.1 | metres behind the head |
    | `height` | 1.6 | the head, above Orin's feet |
    | `shoulder` | 0.45 | to the side of the hand that holds the crossbow |
    | `fov` | 50 | normal is 70 |
    | `sensitivity` | 0.5 | times the normal, mouse and stick |
    | `maxPitch` | 1.0 | up and down |
    | `blend` | 0.18 | seconds in and out |

  - While aiming, the view follows `yaw` and `pitch` directly. The smoothed look target and the slow turn behind the player are off, or the crosshair lags behind the hand.
  - Keep the wall check, and also check from the head to the shoulder point, or the camera slips into a wall beside him.
  - Change `fov` only when it differs, then call `updateProjectionMatrix()`.
  - If Orin's head or back fills the picture near walls, hide his head below 0.5 m distance.

- [x] **4.3 Orin while aiming (`PlayerControls.js`, `MainLoop.js`).**
  - He faces the camera's direction, standing and walking. In `updateFacing()` and in the standing part of `move()`, treat that direction like the direction to a lock target, and set `_walkingBackwards` the same way. Limit the body's turn toward the walking direction to 20°.
  - Walking speed only, times 0.7. No sprint.
  - Arms: overlay `CrossbowAim…_Arms`. While charging, the reload overlay; afterwards back to aiming.
  - New `updateAimPose(dt)`, called right after `updateHeadLookAt()`: turns the bones after the animation has run. The waist takes back the body's turn, so the chest faces the crosshair. For the pitch, the torso bends up to 15°, and both upper arms (only the crossbow's arm with one hand) and the head do the rest. Turning both arms around the same side axis keeps both hands on the crossbow.
  - **Render frames can come more often than animation ticks.** Copy the guard against adding the turn twice from `updateHeadLookAt()`.

- [x] **4.4 The crosshair (`PlayerHUD.js`, `ui.css`).**
  - A small dot with four short lines in the middle of the screen, only while aiming. Same colours as the lock reticle. The lock reticle is hidden, because there is no lock.
  - Dimmed while unloaded, out of bolts, or when what it points at is farther than 20 m.
  - It flashes on a hit, and stronger, in another colour, on a headshot.
  - It must sit on the centre of the game's picture, not of the window, if the two differ.

- [x] **4.5 Shooting where it points (`PlayerCombat.js`).**
  - While aiming, RB and RT shoot whichever hand holds the crossbow.
  - The shot starts at frame 8 of the clip, because the arms are already up, so the bolt leaves about 0.03 s after the press. Skip the raise by starting `stateTimer` and the clip at 0.27 s.
  - After the kick, go to the aiming pose instead of the hold. The charge then starts as usual and the camera stays zoomed.
  - **Direction:** a ray from the camera through the middle of the picture. Take the nearest point it meets, on a wall or an enemy's hurtboxes, **ignoring anything closer to the camera than Orin**. Nothing hit: the point 20 m ahead. The bolt flies from the muzzle to that point. If the point is less than 1 m from the muzzle, use the camera's direction.
  - The wall check between chest and muzzle from 3.6 stays.

- [x] **4.6 Headshots (`Bolt.js`, `HurtboxRig.js`).**
  - When a **player's** bolt hits a part with `region === "head"`, multiply the damage by `headshotMultiplier`, or `bossHeadshotMultiplier` if the target's config has `isBoss`. Poise damage stays the same.
  - **Don't raise the head's `damageMultiplier` in the hurtbox parts:** sword swings and hits on the player use it too.
  - `intersectSegment()` prefers the head whenever one step touches both head and chest. For swords that is right. It also returns no position along the way, only the closest point. Add an option that compares the parts by how far along the segment they are touched and returns the **first**, and use it for bolts only, so a shot at the upper chest isn't a headshot.
  - It applies to every bolt of the player, aimed or not. Lock-on shots go to the chest, so a headshot usually needs aiming.
  - Feedback: `boltHeadshot` sound, the crosshair flash and a bigger blood spurt. Add `headshot: true` to `hitInfo`.
  - Enemies whose `hurtboxes` have no head region get no bonus. Check which, and list them in the phase summary.

- [x] **4.7 Controls in the menus.** In `ControlsPanel.js` and `KeybindPanel.js`, name the action "Shield Skill / Aim" or similar. Keep the binding itself.

### Checks

1. `npx vite build` passes.
2. Hold LT in all three grips: the camera moves to his shoulder in a fifth of a second, the crosshair appears, and Orin raises the crossbow. Let go: everything is as before.
3. Aim at a mark on a wall from 3, 10 and 18 m, also high up and down on the ground. The bolt lands on the mark, from both hands.
4. Look up and down as far as it goes. The crossbow follows the crosshair, both hands stay on it, and the back doesn't fold.
5. Walk in every direction while aiming. The crosshair stays still, and the legs fit the movement.
6. Shoot a Guard Knight in the head, the upper chest and the leg. Only the head gives more damage: 1.75 times. Shoot a boss in the head: 1.3 times.
7. Hit an enemy's head with the sword: the damage is the same as before this phase.
8. Aim with a target locked: the camera starts on it. Let go: it is locked again. Kill it while aiming and let go: no lock and no error.
9. Hold LT and shoot three times: the camera stays, he charges in between, and the pose returns.
10. While aiming: roll, get hit, open the menu, drink, cycle, die, rest. The zoom ends every time and the field of view is normal.
11. Start a cutscene while holding LT. During and after it the picture isn't zoomed.
12. Aim with the back to a wall, in a doorway and in a narrow corridor. The camera doesn't go through walls and Orin doesn't block the crosshair.
13. Mouse and keyboard: `C` aims with a shield, right mouse without one or with both hands.
14. With no crossbow equipped, LT parries and bashes as before.

**Stop here for review.** The user judges the camera distance, the sensitivity and the headshot damage.

---

# Phase 5: The crossbow enemies

**Status:** DONE

**Also read:** `Game/entities/EnemyAI.js` (`update` from ~1238, `_startAttackMove`, `_updateAttack`, `_cancelAttack`, `reset`), `Game/entities/Enemy.js` (`_attachWeapon`, `resetToSpawn`, `spawn`), `Game/entities/EnemyGroupCoordinator.js`, `Game/data/enemies/EnemyConfigSchema.js`, `guard_knight.js`, `movesets/guard.js`

**The idea:** the AI gets a `weaponMode`, `"melee"` or `"ranged"`. In melee mode the guard is a normal Guard Knight, with no change to that code. Nothing in the AI, `Enemy.js` or the coordinator may name the guard: everything comes from `config.ranged`, because the bandit uses it too (5.8). In ranged mode one new function decides everything. Shooting and changing weapons are ordinary moves, so staggering, stunning and dying already interrupt them.

- [x] **5.1 New move and config fields (`EnemyConfigSchema.js`).**
  - Moves: `weaponMode` (default `"melee"`), `projectile` (`{ time, speed, range, radius, damage, poiseDamage, predict }` or null), `weaponSwap` (`{ time, to }` or null). Add all three to the list in `createEnemyConfig()`.
  - `scaleEnemyConfig()` scales `projectile.damage`, as it does for shockwaves. Also multiply by the AI's `damageScale` when the bolt is fired, as `_sendShockwave()` does.
  - Top level: `ranged`, null for everyone else. All new AI code checks it first, so other enemies can't change.

- [x] **5.2 The guard (`Game/data/enemies/guard_crossbow.js`, `movesets/guard.js`, `index.js`).** He drops 5 bolts at 100% (the bandit in 5.8 drops 4 at 60%), so fighting them pays the shots back.
  - "Guard Crossbowman": the Guard Knight's config with 340 health and the same sword attacks, rewards and sounds.
  - `config.weapon` stays the sword, because the blade hitboxes and sounds read it. The crossbow goes in `ranged`:

    | Field | Value | Meaning |
    | :--- | :--- | :--- |
    | `weapon` | model, attach, stow, muzzle | the crossbow |
    | `swordStow` | bone, position, rotation | the sword at the left hip while shooting |
    | `idealRange` / `maxRange` | 10 / 15 m | where he stands; the farthest he shoots from |
    | `toMelee` | under 4.5 m for 0.4 s | draws the sword |
    | `toRanged` | over 8 m for 1.2 s, with sight | takes the crossbow |
    | `swapCooldown` | 3 s | stops him from switching back and forth |

  - Three moves, all `harmless` (no blade hitbox), `isOpener: false`, `parryable: false`, stamina 0:
    - `crossbow_shot`: ranged mode. Clip `CrossbowShoot`, slowed at the start so that frame 9 falls on the shot (`windup: { clipTime: 0.30, duration: 0.9 }`; check that enemy moves accept it, as in `sword_knight.js`). Bolt at 0.9 s, `stateDuration` 1.9 s, `nextDelay` 1.7 s, `lungeSpeed` 0. Its `projectile`: damage 24, poise 18, 24 m/s, 18 m, `predict` 0.5. For turning, the move also sets `trackUntil` 0.75, `predict` 0 and `aimOffset` 0: the default `aimOffset` corrects for a right-handed swing and would turn the shot off target.
    - `draw_sword`: ranged mode, `CrossbowSwap`, 0.9 s, swaps to melee at 0.37 s.
    - `draw_crossbow`: melee mode, the same the other way.
  - He starts every fight with the crossbow.

- [x] **5.3 Two weapons on the body (`Enemy.js`).**
  - Load the crossbow in the same `Promise.all` as the other gear (`gearLoaded`, 83), so the shader warm-up includes it.
  - `setWeaponMode(mode)`: puts one weapon in the hand and the other in its stow place, by attaching the same two objects again. Safe to call before both have loaded: remember the mode and apply it after loading.
  - `resetToSpawn()` goes back to `"ranged"`.
  - `Enemy.spawn()`: call `registerCrossbowClips(model)` when `config.ranged` is set, beside `registerShieldClips`. Call `Bolt.prewarm` there too.

- [x] **5.4 Ranged behaviour (`EnemyAI.js`).**
  - `this.weaponMode`: `"ranged"` if `config.ranged`, else `"melee"`. Set in the constructor and in `reset()`.
  - `_pickOpenerMove()`, `_tryRearMove()`, `_tryReaction()` and `_tryHealPunish()` only consider moves of the current mode. A guard aiming his crossbow must never start a sword swing.
  - In `update()`, after `_updateSight()` and the PIVOT block and before `_tryHealPunish()`: if the mode is ranged, run `_updateRanged()`, apply physics and return. In melee mode, check there whether to draw the crossbow; only from CHASE, STRAFE or CIRCLE_WAIT, never inside a combo.
  - `_updateRanged(dt, …)`, first match wins:
    1. The player has been under 4.5 m for 0.4 s and the swap cooldown is over: `draw_sword`.
    2. No sight, or farther than 15 m: walk toward the player with `_walkTo()`.
    3. Ready to shoot (attack cooldown over, facing within about 10°, nobody else shot just now, the player isn't held or getting up): `crossbow_shot`.
    4. Otherwise `_holdDistance()` at 10 m, at walking speed, facing the player. `limitToGround` already stops him at ledges.
  - Add no new `aiState`: leaving the leash, the group alert and going home must work as for any enemy. Use CIRCLE_WAIT while holding distance, because `_applyPhysics` turns him around there when he is stuck.
  - The crossbow pose goes on the right arm in every state, also at his post, on patrol and on the way home. `_playIdle()`, `_playWalk()` and `_playJog()` all need it: the `_NoRightArm` version of the clip with a `CrossbowIdle` overlay, as `_guardedMove()` does for shields. `registerCrossbowClips()` from 3.4 has built the `_NoRightArm` clips he needs. The overlay must stop when an attack starts, in `_cancelAttack()` and on death.
  - `_settleIdle()` compares the last clip's end with the plain idle. Compare with `CrossbowIdle` in ranged mode, so `CrossbowShoot` ends without a jump.
  - He is never "winded" in ranged mode.

- [x] **5.5 The two events (`_updateAttack()`).**
  - Beside the shockwave block, each fires once per move: at `projectile.time` create the bolt, at `weaponSwap.time` change `weaponMode` and call `enemy.setWeaponMode()`. Reset both flags in `_startAttackMove()`. A move that is cancelled before its time does nothing, so a hit can stop him from shooting or drawing.
  - Aim from the muzzle at the player's chest plus `_playerVel × flight time × predict`. His string and bolt follow the shot as the player's do (3.4), and are back when he is ready to shoot again; he has no charge animation. He turns until 0.15 s before the shot (`trackUntil`) and then holds. The bolt may differ from his facing by at most about 10°, so a roll to the side beats it.
  - Check line of sight once more at that moment. If it is gone, he still shoots along his facing; the bolt hits the wall.
  - Warning sound at the start of `crossbow_shot`: `attackWarning`, quieter than for a telegraphed swing. No red glow.
  - Skip `playEnemySwing()` for moves with `projectile` or `weaponSwap`.

- [x] **5.6 Groups (`EnemyGroupCoordinator.js`).**
  - A guard in ranged mode gets no attack token and no ring slot, and doesn't count in `hasWaiters()`. Otherwise he blocks a sword guard's turn from 10 m away. Drop his token when he takes the crossbow.
  - `canShoot(enemy)` and `noteShot(enemy)`: at least 1.2 s between two shots of the group, like `canSwing` and `noteSwing`.

- [x] **5.7 Greybox (`MainLoop.js` ~505).** Add one crossbow guard, alone, at a free spot at least 20 m from the other enemies, with something to hide behind nearby.

- [x] **5.8 The crossbow bandit (`Game/data/enemies/bandit_crossbow.js`, `movesets/bandit.js`, `index.js`, greybox).**
  - Made after the guard has been checked, from the Bandit's config with the same dagger attacks, rewards and sounds. Only data; if it needs new AI code, something in 5.1 to 5.6 was too specific.
  - The same `ranged` block, with these differences: 170 health, bolt damage 16 and poise 10, `nextDelay` 1.3 s, `idealRange` 8 m, `toMelee` under 3.5 m, `toRanged` over 7 m. The dagger's stow place is at the left hip.
  - Put the shared parts of the three moves in one function that both movesets call.
  - He is 2.1 m tall; check that the crossbow's size and the muzzle fit his hand.
  - Greybox: one, alone, as in 5.7. **Not placed in the world** (see Non-goals).

### Checks

1. `npx vite build` passes.
2. He stands with the crossbow in his hand and the sword at his hip, and nothing cuts badly through his body.
3. At 10 m he stops, aims for about a second and shoots every 3 to 4 s. The warning is easy to hear and see.
4. Stand still: it hits. Walk sideways: it often hits. Roll through it: no damage. Block it: stamina drops, no damage. Parry it: nothing happens, you take the hit or block.
5. Go behind a wall: he comes looking and shoots again when he sees you.
6. Walk up to him: he draws the sword and fights exactly like a Guard Knight. Run away over 8 m: he takes the crossbow again. Stand at 6 m: he doesn't switch back and forth.
7. Hit him while he aims: a stagger stops the shot. Hit him while he draws: the weapon in his hand matches how he fights afterwards.
8. Backstab, riposte and kill him in both modes. Both weapons dissolve with him.
9. Lead him past his leash and let him go home; die and return. He is back at his post with the crossbow.
10. The crossbow bandit passes steps 2 to 9 as well, with his dagger. His shots hurt less and come more often.
11. Fight the Guard Knight, the Veteran and the bandit: nothing about them has changed.
12. For a moment, add a Guard Knight to his pack: the Knight still attacks as often as when he is alone. Take him out again.

**Stop here for review.**

---

# Phase 6: Into the world

**Status:** DONE

**Also read:** `Game/scenes/WorldEnemies.js`, `Game/scenes/WorldItems.js`, `Game/data/tutorials.js`, `Game/data/credits.js`, `.agents/docs/items_and_loot.md`

The first two tasks change data that Hans-Maulana looks after. Tell the user in the phase summary, and note it in the handoff.

- [x] **6.1 Placement (`WorldEnemies.js`).** Change only the `type` to `guard_crossbow`:

  | Marker | Pack | Why |
  | :--- | :--- | :--- |
  | `ENEMY_STD_C02_02` | `c02_zone_1` | first meeting: one sword, one crossbow |
  | `ENEMY_STD_C02_06` | `c02_zone_2` | the farthest of three in the market |
  | `ENEMY_STD_C02_10` | `c02_zone_3` | behind the Veteran |

  These three have patrol points; check that he patrols with the crossbow in hand. The gate pair stays as it is: two swords before Geron are enough.

- [x] **6.2 The pickup (`WorldItems.js`).** Add `crossbow` ×1 and `bolt` ×12 to `ITEM_C02_01`. Its two Smith Shards stay, so the economy doesn't change. A save that has already taken this pickup doesn't get the crossbow; the user should know this before testing.

- [x] **6.3 Tutorial text (`tutorials.js`).** One message near the pickup (145.7, −13.6, 21.6): how to switch hands, how to aim, and that bolts are found on fallen enemies (they don't refill). Use the `{cycleRightHand}` form, so it follows the player's keys.

- [x] **6.4 Credits (`credits.js`).** "Medieval Crossbow" by iedalton, https://sketchfab.com/3d-models/medieval-crossbow-cc36ed347db340d59bd2ec7b06ae0d63, CC BY 4.0. This comes from the model file itself. Do the same for any new sound file.

- [x] **6.5 Tuning with the user.** Read the values from the fight report first. Change one at a time: the bolts' damage, the headshot factors, reload time, the guard's `nextDelay`, his prediction, the distances for switching. The target: a crossbow guard makes his group harder but never hits the player without a warning.

- [x] **6.6 Documents.** Add the crossbow, the bolts, the pickup and the new enemies to `.agents/docs/items_and_loot.md`. In the handoff: that the crossbow bandit is ready but not placed, the snapshot in `SKILL.md`, and in `architecture_and_gotchas.md` how hand slots, items for either hand, aiming, `scene.bolts` and `weaponMode` work, the new clips, the placeholder sounds and the changed placements.

### Checks

1. `npx vite build` passes.
2. Play from the town's gate to the fog gate on a New Game. Each of the three packs has one crossbow guard, and every group can be beaten with the starting sword.
3. Pick up the crossbow, equip it, finish the area with both weapons.
4. Lure a pack around a corner: the crossbow guard follows and doesn't get stuck.
5. Shoot a guard from as far as possible: he and his pack come. None can be killed without reacting. Do the same with a Remnant from 18 m, because he gives up at 16 m: if he can be shot for free, lower the range.
6. Reinforce the crossbow at the booth: the preview and the damage rise.
7. The frame rate in the market is the same as before the change.
8. Watch one ending with the crossbow equipped: the gear in the pool looks right.

**Stop here for review.**

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| The clips take longer than planned and block Phase 3 | do Phase 2 meanwhile; first finish the right-hand clips (1, 3, 5), which are enough to start Phase 3 |
| Hands leave the crossbow when only the arms are played | poses that needed the torso to reach (rules in Phase 1); two clips on one arm |
| `equipment` and `hands` disagree, so the HUD, stats or model show another item | the one helper from 2.1; search for direct writes to `equipment[` |
| Two weapons in the hand, or none, after cycling fast | `_attachToken` and the kept model (2.2) |
| Memory grows or the game hitches when cycling | 2.2 and 2.3 |
| Old saves lose gear | `fromJSON()` without `hands` (2.4) |
| A left-hand crossbow blocks, parries or punches | `getLeftShield()`, `canBlock()`, `tryPunch()`, `tryShieldSkill()` (3.5, 3.6) |
| The zoom stays on | a way out of aiming that doesn't call `endAim()`; cutscenes (4.1) |
| Bolts land beside the crosshair | the camera ray hitting Orin or something behind the muzzle; the smoothed view (4.2, 4.5) |
| The guard keeps changing weapons or walks backwards forever | the hold times and `swapCooldown`; `_holdDistance()` at walls |
| Sword guards attack less often in a mixed pack | tokens and `hasWaiters()` (5.6) |
| Bolts hit nothing or fly through walls | the per-tick segment, the start point, the excluded tags; press `]` |
| Shooting makes bosses too easy | how many bolts are found (drops, `WorldItems.js`), damage, `bossHeadshotMultiplier` (6.5). Not upgraded: at most 480 from twelve body hits, 624 from twelve headshots, plus scaling. Geron has 2450 health |

## Assumptions to check while coding

- `Physics.raycast` may also hit sensor colliders. If bolts stop in mid-air, look there.
- The grip, muzzle and all stow values are estimates until 1.1. Only the rotation and the model's proportions were measured.
- The string's formula was worked out from the positions of the points and hasn't been seen on screen.
- All camera values in 4.2 are starting points.
- The gap between a guard's bolt and a roll's i-frames (0.43 s) has not been tried in the game.

## Clarifications

- **December 29, 2026 (user):** the crossbow gets real Blender clips, made first. It can be held in either hand and with two hands. LT zooms in with a crosshair and RB shoots. Headshots deal more damage.
- **December 29, 2026 (user):** bandits will soon use crossbows as well. Taken as: bake their clips and build the bandit now (5.8), and leave his place in the world to the user.
- **December 29, 2026 (user):** work on the current branch right away; other agents are working in parallel. The open Blender window can hold their unsaved work, so the crossbow is made in a separate background Blender.

- **December 30, 2026 (user):** bolts are limited and lootable. They no longer refill at a Memory Echo or on respawn. The old "12 per rest" in 3.1 and 3.8 is replaced by this.

- **December 30, 2026 (user), aiming view:** the camera sits in Orin's head instead of over his shoulder, and he is invisible while aiming. The crosshair has no dot, doesn't react to enemies, and never moves or changes shape. This replaces 4.2's `distance` and `shoulder`, and 4.4's dot and flash.

- **December 30, 2026 (user):** Phases 5 and 6 are done together, with one review at the end.
- **December 30, 2026 (user), after playing:** the crosshair doesn't turn gold on a headshot. Guards and bandits play the reload animation. Some bandits in the world have a crossbow. Then: the crossbow's pickup gives only the crossbow and a few bolts (6), no shards; crossbow enemies shoot less often (6.5). Final: one shot every 4.5 s for both (`nextDelay` 2.4 s). With that the user called the plan done.

## Deviations

- **1.1:** the stock rests on top of the fist instead of running through it, because the first guess hid it inside the hand. The proposed scale is 0.5 instead of 0.4: the crossbow looked too small beside Orin's thick arms.
- **1.4, 1.5 and 3.7:** a shield on the pulling arm cuts through the bow in every pose that reaches the string, because Orin's arms are short. So the game puts the item of the **other** hand away (`setStowed`) while he charges and takes it back at the end, also when interrupted. This replaces the rule about the swords' angle in 1.5.
- **1.3 and 3.4:** in `CrossbowShoot_2H` the chest turns 46° to his right, or the left hand can't reach the front of the stock. The head stays forward. So two-handed shooting and aiming need the torso too: build `CrossbowAim_2H_Upper` and `CrossbowShoot_2H` with the torso, not arms only. In 4.3, "the chest faces the crosshair" applies to one hand only.
- **1.6:** the FBX was tried with the real character build in a scratch folder, for Orin, the Guard and the Bandit. All three built, and the poses match the Blender file within 0.1°. The user approved the clips and the build on December 30, 2026, and all three models in `public/models/` are built. Orin's 77 older clips are unchanged. The Guard and the Bandit were last built on December 20, so they also picked up the newer shared clips: `Walk`, `Jog`, `Sprint`, `GuardBreak`, `Death` and `GetUp_Back`, and for the Bandit also `SprintPivot`, `SwordSeq1`, `SwordSeq2`, `SwordHeavy` and `Riposte`. Their own attack clips are unchanged.
- **1.3 to 1.5, second version (December 30, 2026):** the user asked for more polish, one pull instead of two heaves, no second trip of the hand for the bolt, a head tilt while shooting and a longer recovery. The timings in this plan are updated. `updateHeadLookAt()` must keep the tilt while he shoots or aims.
- **1.6:** Blender with `--factory-startup` (as `tools/build-character.js` starts it) removes the Python packages of the user's add-ons until the next normal start of Blender. Set `BLENDER_USER_EXTENSIONS` to an empty folder for the build.
- **Phase 1:** poses are generated by `../soulslike assets/Rigs & Animations/Movements/orin_anim/crossbow.py`, and the props are placed by `crossbow_setup.py`. If the grip changes, the clips can be baked again.
- **2.2:** `Item.loadModel()` returns the kept model, `Item.preload()` is the same for a standby item and logs a failed load instead of throwing. The placeholder blade moved from `EquipableItem.onEquip()` to `_createFallbackMesh()`.
- **2.2, added:** when a scene is left, `Inventory.leaveModelsIn(scene.root)` hands it the models that aren't on the body, so `disposeExitedScene()` frees them. Otherwise every fast travel would leak the standby models.
- **2.6:** the existing pulse is for the round and memory boxes, so the hand slots got their own `.ds-slot-pulse`. Item names are cut to one line there, so the pips always fit.
- **2.7 and equip load, after the user's review:** standby items count toward the equip load. The user also had the "L-Hand", "R-Hand" and "---" texts removed from the HUD.
- **Checked on December 30, 2026** in the greybox and the world, with a simulated controller, before the 2.7 load fix above: checks 1 to 10 passed, except that New Game itself wasn't clicked (the test used Continue) and nobody has felt the timing with a real controller. In a hidden browser pane the game runs at about 2 frames per second; replace `requestAnimationFrame` with a timer in the page to test there.
- **Before Phase 3, asked by the user:** the flask has the short name EF in the HUD. The Shortsword is now the Straightsword: id `iron_straightsword`, short name STS, file `iron_straightsword.js`. `Inventory.js` turns the old id in a save into the new one.
- **3.3:** the bolt has no `headshot` option yet; it comes with 4.6. The wall check between chest and muzzle is the bolt's own first sweep (`from`), not a separate raycast, so an enemy right in front of him is hit too.
- **3.3:** the bolt gets its colours from a tiny texture, because the dissolve material ignores vertex colours and turned the bolt white. `Bolt.prewarm()` keeps one hidden bolt and moves it to each new scene. With one per scene, cleaning up the last scene freed the trail's shader again.
- **3.4:** `CrossbowAim_2H_Upper` was added for two-handed aiming in 4.3. The ranged block names its clips (`ranged.clips`), and `leftCarry` names the left arm's.
- **3.5:** the left hand has no carry pose while he drinks: it holds the flask, and the crossbow is hidden as a shield is.
- **3.7:** he charges by himself when the shot's clip ends or when he moves. A press from 0.60 s starts it early.
- **3.8:** a fifth sound, `crossbowLatch`, for the string catching.
- **Phase 3, checked on December 30, 2026** in the greybox and Geron's court, with a simulated controller in a hidden browser pane: checks 1 to 14 passed, and Geron's intro shows the crossbow in his hand. Not checked: how the sounds sound, the feel with a real controller, and resting with bolts in the air (dying and travelling were). `P` in a test script must be read again after travelling: each scene makes a new player.
- **Bolts, limited:** a stack of at most 30. Drops: Bandit and Remnant Knight 2 at 30%, Hollow Knight 2 at 30%, Guard Knight 3 at 40%, Veteran Guard 5, Shield Knight 5 and Greatsword Knight 6 at 100%. Pickups: 6 at `ITEM_C02_04`, 8 at `ITEM_L07_01`. Shot bolts can't be picked up again.
- **4.3:** `undoAimPose()` runs before the flinch and the head turn in the render callback, because those turn the same bones. While he charges, the arms don't follow the crosshair up and down.
- **4.3:** the aim pose only plays while the act state is idle. Aiming ends one tick after he starts to drink, and the pose cut off the drink's clip, which left him drinking forever.
- **4.5:** the point under the crosshair comes from `getAimPoint(range)`, starting at his eyes. When it is closer than the tip of the crossbow, the bolt starts at his eyes and flies along the crosshair, or it would hit the chest below it.
- **4.6:** bolts use the new `HurtboxRig.intersectFirst()`. The bolt's thickness decides whether it hits, its middle decides which part, so a shot at the upper chest isn't a headshot. All enemies have a head part.
- **Phase 4, checked on December 30, 2026** in the greybox and the castle, with a simulated controller in a hidden browser pane: bolts land on the crosshair's point in all three grips; head 70, chest and leg 40 at 6 and 15 m; Geron's head 52; lock-on returns, but not to an enemy who died; three shots without the zoom changing; roll, hit, flask, menu, cycling and a cutscene end the aim and the field of view goes back to 70; walls; C and the right mouse button; loot, the maximum of 30, no refill, no bolts left. Not checked: the feel with a real controller or mouse, the sounds, and a sword hit on the head itself (its code wasn't changed; an arm hit did normal damage).
- **4.2, after the user's review:** the camera is at the middle of his collision capsule, 1.6 m up, so it needs no wall checks. `SeeThrough.js` hides him with his weapons and keeps his shadow.
- **4.4, after the user's review:** the crosshair is dim only while unloaded or out of bolts, and turns gold for 0.45 s on a headshot.
- **After that change, checked in the greybox:** all three grips, he is invisible while aiming and back afterwards, head 70 and chest 40 at 1 and 12 m. Not checked again: walls, the interruptions, and the static crosshair on screen.
- **5.2 and 5.8:** the Guard Crossbowman has 170 health and the bandit 110, because the Guard Knight and the Bandit were lowered to 200 and 140 after this plan was written.
- **5.2 and 5.8:** the shared moves and the crossbow's fit are in `Game/data/enemies/movesets/crossbow.js`. `swordStow` is called `bladeStow`, `draw_sword` is `draw_blade`.
- **5.4:** he stops and turns to the player before he aims, because he walks a little sideways to them. He doesn't start a shot while he is about to draw the blade. When he gives up in melee mode, he takes the crossbow before he walks home.
- **5.5:** no attack shout for the shot or the weapon change. After a shot he can't shoot again until the reload time is over, even if a stagger cut the move short.
- **5.6:** he also doesn't count in `getEngagedCount()`, or sword guards would hold back more because of him.
- **5.7:** two walls to hide behind were added to `GreyboxScene.js`.
- **6.3:** the message lies at (147.7, 21.6), 2 m from the pickup, which goes first.
- **Phases 5 and 6, checked on December 30, 2026** in a hidden browser pane: both enemies' looks in both modes; a shot every 3.9 s (guard) and 3.4 s (bandit); standing, walking, rolling, blocking, parrying; staggers while aiming and drawing; cover; going home; crits and death (guard); a mixed pair in the greybox; town patrols, pickup and message; hiding around corners in town; a guard shot from 18.5 m comes; a Remnant hit from 18 m goes home and heals. Not checked: the sounds, playing the whole town by hand, the backstab and riposte in melee mode, the frame rate, reinforcing, an ending with the crossbow, and whether Knight, Veteran and Bandit feel unchanged.
- **After the user's review of Phases 5 and 6:** no gold crosshair any more; the headshot's sound and damage stay. The enemies' charge is now real: `CrossbowReload` was added to the Guard's and Bandit's `character.json` and both models were built again (every other clip kept its length). The charge takes 1.7 s (guard) and 1.35 s (bandit) and replaces the long `nextDelay`, so they shoot about as often as before. `ENEMY_STD_F05_4` and `_5` are `bandit_crossbow`; the first two bandits keep their daggers, because they are the first enemies in the game.
- **Checked after that, December 30, 2026:** the charge while standing and walking, for both; broken off by a stagger and by drawing the blade, then started over; both forest groups; backstab and riposte with the blade drawn, for both; a kill with the blade drawn (bandit); Knight, Veteran and Bandit fight with their usual combos; reinforcing (40 to 46); a headshot (81 instead of 46) with a white crosshair; the Ashen ending; one crossbow guard in the market costs 10 draw calls and no measurable time. A guard shot from 17 to 19 m comes; his mates come only if the player is within their own leash range minus 2 m, a rule that was there before. Still for the user: the sounds, and playing the town by hand.
