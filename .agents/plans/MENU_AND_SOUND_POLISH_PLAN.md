# Menu and Sound Polish Plan

- **Status:** DONE
- **Target:** correct finished menu and sound work that doesn't behave as it should
- **Written:** 2026-12-24, against `fix/menu-and-sound-polish` at `64ab47a`
- **Branch:** `fix/menu-and-sound-polish`
- **Issues file:** `.agents/issues/MENU_AND_SOUND_POLISH_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Every menu makes the same sounds | No | DONE |
| 2 | Title screen and settings | No | DONE |
| 3 | On-screen prompts follow the key bindings | No | DONE |
| 4 | Combat sounds match what happens | No | DONE |
| 5 | Sounds for silent moments, from files we already have | No | DONE |

The phases don't depend on each other. Follow `.claude/CLAUDE.md` and stop for review after every phase.

---

## Goal

The player will notice that:
- Every menu makes a sound when moving, confirming, going back or being refused, not only the title screen.
- Nothing happens to the hidden player while the title screen is up.
- Prompts show the key the player really bound, not always `[E]`.
- Armored enemies sound like metal, claws no longer sound like a sword, and a riposte sounds like one.
- Rolling, drinking, getting hurt, breaking an enemy's posture, a glowing attack, lighting a Memory Echo and fast travel are no longer silent (Phase 5).

## The rule for this plan

**A change belongs here only if it corrects something that is already finished and merged.** If the work is on a teammate's open list, it stays out, even when the sound file already exists.

**Exception, added by the user on 2026-12-24:** Phase 5 adds new sounds, but only for moments that aren't on FerdinandBrian's or GavMS's list.

| Phase | Finished job it corrects | Made by |
| :--- | :--- | :--- |
| 1 | Menu sounds and all existing menus | FerdinandBrian, Lead |
| 2 | Title screen, Settings | FerdinandBrian |
| 3 | Key Bindings screen, existing prompts | FerdinandBrian, Lead |
| 4 | "Play the sounds we already have: sword swings, hits, blocks, parries, footsteps", and the boss roar | FerdinandBrian |

## Non-goals: other people's open jobs

Don't touch these, even if they look easy to add along the way.

| Left out | Whose open task |
| :--- | :--- |
| Credits in the main menu, credits screen | FerdinandBrian, Sprint 4 and 6 |
| What New Game starts (`defaultScene`, prologue, `SPAWN_PLAYER`) | GavMS, Sprint 5; the prologue is the Lead's |
| Judging by ear if a file suits its folder, such as `Swings/Sword/eminyildirim_menu_open_01` | FerdinandBrian, Sprint 4 |
| Sound sources and licenses | FerdinandBrian, Hans-Maulana |
| Item pickup, resting and dying sounds. Includes the "You Died" sound, death voices, death dissolve, body drop and the "Item acquired" popup | FerdinandBrian, Sprint 5 |
| Consuming or releasing a Reminiscence Echo | FerdinandBrian, Sprint 5 |
| Music, ambience, loading screen, area banners, Controls screen, tutorial messages | FerdinandBrian, Sprint 5 |
| Sounds of Geron, the King and the First Remnant: attacks, hurt, grabs, shockwave, phase changes, victory | FerdinandBrian, Sprint 6 |
| Overall volume balance: don't change any existing `volume` | FerdinandBrian, Sprint 6 |
| Doors, levers, gates and the lift | GavMS, Sprint 4 |
| Sparks and trails for blocks and parries | GavMS, Sprint 5 |
| Dialogue and cutscene screen layer | GavMS |
| Freezes when entering a new area | Hans-Maulana, Sprint 6 performance check |

**Fog gate sounds** also stay out: GavMS is connecting the gates (Sprint 5).

---

## Context

**Read first, for every phase:** `Game/audio/SoundFX.js`.

- `SOUND_BANK` maps a name to `files`, `volume`, `pitch`, and optionally `offset` (seconds skipped at the start of the file) and `layer` (a second sound played with it).
- `playSfx(name, { at, volume, pitch, loop })`. Without `at` it isn't positional; menus never pass `at`.
- The module already imports `Game.js`. Other menu files import it without trouble, so the circular import is safe as long as nothing is called while modules load.

**Gotchas:**
- The files use CRLF line endings. Keep them.
- `startInMenu` is now `true`, so the dev server opens on the title screen.
- Walking while a menu is open is intentional. Phase 2 changes only the title screen.
- `MenuNavigator.setItems()` sets the focus without calling `setFocus()`, so opening or rebuilding a list makes no sound. Keep it that way.
- Editing a file while the dev server runs can load a second copy of `Game.js` in the browser console, where `game` is `null`. Restart the server before testing from the console.

**Checking sounds without hearing them:** wrap `AudioBufferSourceNode.prototype.start` in the browser console and log the file, using a map from each buffer in `game.Audio.bufferCache` to its URL. This proves which file plays and how often. Whether it sounds good is for the user to judge.

## Engine changes

None.

---

## Phase 1: Every menu makes the same sounds

- **Status:** DONE
- **Also read:** `MenuNavigator.js`, `ConfirmPrompt.js`, `SystemMenu.js`, `SettingsPanel.js`, `KeybindPanel.js`, `EquipmentPanel.js`, `InventoryPanel.js`, `LevelUpUI.js`, `WeaponReinforceUI.js` in `Game/ui/menu/`, plus `Game/ui/hud/ScreenBanner.js` (rest menu only) and `Game/scripts/core/MainMenu.js`

Today only the title screen has move, confirm and back sounds. The pause menu has open and close, and the level-up screen has success and error. Everything else is silent. All these screens use `MenuNavigator`, so the sounds go there once, and each screen only names its exceptions.

### Design

A handler (`onConfirm`, `onLeft`, `onRight`, `onBack`) can return what the navigator should play after running it:

| Returns | Meaning |
| :--- | :--- |
| nothing (`undefined`) | the normal sound of that action |
| `false` | refused: `uiError` |
| a `SOUND_BANK` name | that sound instead |
| `null` | silent, because the handler already plays its own |

Normal sounds: moving the focus and left/right use `uiTick`, confirm uses `uiConfirm`, back uses `uiBack`.

### Tasks

- [x] **1.1 Two new entries in `SOUND_BANK`** (`SoundFX.js`), next to the other `ui` entries:
  - `uiEquip`: `UI/Equip/eminyildirim_confirm_steel_02.ogg`, volume 0.4. The file is about 7 dB louder than the confirm click.
  - `weaponUpgrade`: `World/Weapon Upgrade/eminyildirim_aggro_cue_02.ogg`, volume 0.8, `offset` 0.1, because its first 0.1 s is silent.
- [x] **1.2 Sounds in `MenuNavigator`.** Add a method `playFeedback(result, fallback)` that follows the table above.
  - `confirm()`, the left/right branches and the back branch of `update()` pass their handler's return value to it. Run the handler first, then play.
  - `confirm()` on an item with `disabled` plays `uiError`. An item without `onConfirm` stays silent.
  - `setFocus()` plays `uiTick` only when the index really changes. A click calls `setFocus()` and then `confirm()`, and must not make two sounds.
  - Skip a tick that comes within 80 ms of any other navigator sound. When a list is rebuilt under a resting mouse, the browser sends a new `mouseenter`. Keep the time in a module variable, not on the instance, because a new panel has a new navigator.
- [x] **1.3 `ConfirmPrompt.showConfirm()`.** `answer()` passes on what its callback returns. Cancel and back both give `uiBack`.
- [x] **1.4 Controls that skip the navigator.** These have their own click listeners, so they stay silent unless they call `playFeedback()` themselves:
  - The `<` and `>` buttons in `SettingsPanel.addRow()`
  - The `−` and `+` buttons in `LevelUpUI.render()`
  - The category tabs in `InventoryPanel.render()`, and the left/right category change in its `update()`
- [x] **1.5 The exceptions of each screen.** Anything not listed uses the normal sounds.

  | Screen | Action | Returns |
  | :--- | :--- | :--- |
  | Title (`MainMenu.js`) | New Game | `"uiStartGame"`, or `null` while already closing |
  | Pause menu (`SystemMenu`) | Back on the tab list | `null`, because `close()` plays `uiClose` |
  | Settings | Cancel in the quit question | `"uiBack"` |
  | Key Bindings | `startCapture()` while it is blocked (already capturing, or cooldown) | `null` |
  | Equipment | Equip or unequip in the picker | `"uiEquip"` |
  | Inventory | Equip or Unequip | `"uiEquip"` |
  | Inventory | Use that fails (`inventory.use()` returns `false`) | `false` |
  | Inventory | Cancel in the item window | `"uiBack"` |
  | Level up | Value changed | `"uiTick"` |
  | Level up | Refused: below the current value, at the maximum, or not enough Memories | `false` |
  | Level up | Confirm with nothing raised | `false` |
  | Level up | Yes | `"levelUp"`, or `false` if `levelUp()` fails |
  | Weapon upgrade | `canUpgradeItem()` says no | `false` |
  | Weapon upgrade | Yes | `"weaponUpgrade"`, or `false` if it fails |
  | Level up, weapon upgrade | Back, and the Leave button | `null`, because `close()` plays `uiClose` |
  | Rest menu (`ScreenBanner`) | Fast Travel without destinations | `false` |
  | Rest menu | Leave and Back buttons | `"uiBack"` |

- [x] **1.6 Remove the old direct calls**, or the sounds play twice: `playSfx` in the title screen's `onFocus`, `onConfirm`, `backToList()` and `newGame()`, and in the level-up `_confirm()`.
- [x] **1.7 Open and close.** `LevelUpUI` and `WeaponReinforceUI` play `uiOpen` in `open()` and `uiClose` in `close()`, after their `isOpen` checks. `SystemMenu` already does. The rest menu gets neither, because the resting sound is FerdinandBrian's.
- [x] **1.8 Key capture (`KeybindPanel`).** Its key and mouse handlers run outside the navigator, so play `uiConfirm` in `assign()` and `uiBack` when Q cancels. Capturing a mouse button also sends a click to the row underneath; the `null` in 1.5 keeps that one silent.

### Checks

- [x] `npx vite build`
- [ ] Go through all nine screens with the keyboard: title, pause menu, settings, key bindings, equipment, inventory, level up, weapon upgrade, rest menu. Every move, confirm and back makes exactly one sound.
- [ ] Repeat settings, inventory and level up with the mouse, including `<` `>`, `−` `+` and the category tabs. A click makes one sound, not a tick and a confirm.
- [ ] Hold the mouse still over a list, then equip something with the keyboard. No extra tick follows.
- [ ] Try to level up and to upgrade without enough Memories: the error sound plays, and nothing is spent.
- [ ] Level up and upgrade once each: the special sound plays once, without the confirm click.
- [ ] Bind a key, bind a mouse button, and cancel with Q: one sound each.
- [ ] Set SFX volume to 0%: all menus are silent.

---

## Phase 2: Title screen and settings

- **Status:** DONE
- **Also read:** `Game/scripts/core/MainMenu.js`, the start of the `scene.bindToUpdate` callback in `Game/scripts/core/MainLoop.js`, `Game/ui/menu/SettingsPanel.js`, `Game/ui/styles/ui.css`

The game keeps running behind the title screen. Holding W for 3 seconds moved the hidden player 13 m, so a player could begin next to enemies, or dead.

### Tasks

- [x] **2.1 Freeze the game behind the title.** Export `isTitleOpen()` from `MainMenu.js`: true while `title` isn't `null`. That includes the fade after New Game, until `close()` clears it. In the `MainLoop.js` update callback, return early while it's true.
  - Put the check after the menus' `update()` calls and after the `cutscenes.active` block. The prologue can then start from `onNewGame` later, because `close()` clears `title` before it calls `onNewGame`.
  - Like the cutscene block, keep calling `stepRuntimeEmitters`, `updateLevelCulling` and `updateShadowTarget`, so the scene looks right when the title fades out.
  - The title screen has its own update binding, so it isn't affected by the return.
  - `MainMenu.js` already imports `MainLoop.js`. The import back is safe, because both are only used while the game runs.
- [x] **2.2 Hide "Quit Game" in the title's Settings.** It asks "Return to Title Screen?" while the player is already there. Give the `SettingsPanel` constructor a fourth parameter, an options object with `canQuit` (default `true`), and pass `false` from `TitleScreen.openSettings()`. The pause menu keeps the row.
- [x] **2.3 Dark scrollbars.** Settings and Key Bindings show the browser's white scrollbar on the black panel. Set `scrollbar-color` (thumb `#3f3f46`, transparent track) on `.ds-root`, which every menu inherits. Set `scrollbar-width: thin` on the elements that scroll, because that one isn't inherited: `.ds-menu-body`, `.ds-inv-list` and `.ds-reinforce-list` in `ui.css`, `.mk-title-body` in the style text of `MainMenu.js`, and `.mk-kb-scroll` in that of `KeybindPanel.js`.

Added by the user on 2026-12-24:

- [x] **2.4 Ask before resetting the key bindings** (`KeybindPanel.askReset()`, with `showConfirm()`).
- [x] **2.5 Settings opens in the centre.** `dsFadeIn` animates `transform`, which replaced the one that centres `.mk-title-body`. The title's panel now only fades.
- [x] **2.6 Settings categories:** Controls, Audio and Graphics in `SettingsPanel`. Save Settings and the last row (2.11, 2.12) are in every category.
- [x] **2.7 Start screen** (`TitleScreen.begin()`): any key, click or controller button locks the cursor, in both input modes, and fades the menu in. New Game asks for the lock again, in case Escape freed it.
- [x] **2.8 Title text:** a big ORIN above a smaller DISTANT MEMORIES, in capitals.
- [x] **2.9 `applySettings()` no longer switches a controller player to keyboard mode.** It applies the input mode only when the caller passes a new `input` object.
- [x] **2.10 LB / RB switch categories** in Settings and the Inventory (new `Game/ui/menu/CategoryTabs.js`, actions `uiPrevTab` and `uiNextTab`, Z / X on the keyboard). Left and right no longer do.
- [x] **2.11 Return to Title** replaces Quit Game in the pause menu. `returnToTitle()` in `Game.js` rebuilds the scene with `{ fresh: true }` instead of reloading the page, and skips the start screen. `resetProgress()` in `MainLoop.js` clears everything that outlives a scene.
- [x] **2.12 Clear Data** in the title's Settings: `clearSavedData()` in `Game.js` empties the local storage and restores the default settings and key bindings. The `canQuit` option of 2.2 is now `onTitle`.

Don't change the list of title items or what New Game starts. Credits and the game start are other people's open tasks in the same file.

### Checks

- [x] `npx vite build`
- [ ] On the title, hold W for 3 seconds, then choose New Game. The player stands at the start position with full health.
- [ ] Click and press F and Space on the title: no attack or roll follows after New Game.
- [ ] New Game works with keyboard, mouse and controller, and the HUD appears.
- [ ] Temporarily set `defaultScene` to `"world"` and wait 30 seconds on the title. No enemy has noticed the player. Set it back.
- [ ] Settings has Clear Data on the title and Return to Title in the pause menu, and both work.
- [ ] Walking with the pause menu open still works.
- [ ] Scrollbars are dark in all five places.

---

## Phase 3: On-screen prompts follow the key bindings

- **Status:** DONE
- **Also read:** `Game/ui/menu/KeybindPanel.js`, and the prompt lines of `BlacksmithNPC.js`, `FogGate.js`, `LootOrb.js`, `MemoryDrop.js` and `MemoryEcho.js` in `Game/entities/`, `ScreenBanner._updateLootHint()`, `SystemMenu.updateLegend()`

Interact can be moved to another key, but six places still write `[E]` or `[A]` into the text.

### Tasks

- [x] **3.1 New file `Game/ui/inputLabels.js`.** (`CategoryTabs.js` imports `kbmLabel()` and `padLabel()` from `KeybindPanel.js`; point it here too.) Move `KEY_NAMES`, `MOUSE_NAMES`, `PAD_NAMES`, `keyLabel()`, `kbmLabel()` and `padLabel()` there from `KeybindPanel.js`, unchanged, and import them back. Add `actionPrompt(action)`: the first binding of that action for the current input mode, in brackets, such as `[E]`, `[Left Click]` or `[A]`. Read `keybinds` on each call, since it's replaced after every change.
- [x] **3.2 Use `actionPrompt("interact")`** instead of the hard-coded text in `BlacksmithNPC` (the Spirit inherits it), `FogGate`, `LootOrb`, `MemoryDrop`, `MemoryEcho` and `ScreenBanner._updateLootHint()`. In each file, change only the line that builds the key text.
- [x] **3.3 The pause menu's legend** names the Open Menu key (`H`, and `+` on a controller). Take both from the binding of `menu`. Confirm and Cancel can be rebound since the Phase 1 review, so take E / A and Q / B from `uiConfirm` and `uiBack` too, here, in `TitleScreen.updateLegend()` and in the back hint of `LevelUpUI.open()`. The arrows and D-pad are fixed, so leave them.

This changes existing prompts only. The Controls screen and tutorial messages are FerdinandBrian's open tasks, and can use `actionPrompt()` later.

### Checks

- [x] `npx vite build`
- [ ] Rebind Interact to G. The prompts of a Memory Echo, the Blacksmith, the Spirit, a loot orb, lost Memories, a fog gate and the "Item acquired" popup all show `[G]`, and G works on each.
- [ ] Rebind Open Menu, Confirm and Cancel: the legends of the pause menu and the title, and the level-up back hint, show the new keys.
- [ ] Change the input mode to controller: prompts show the controller button.
- [ ] Reset to Default: everything shows `[E]` again.
- [ ] The Key Bindings screen looks the same as before.

---

## Phase 4: Combat sounds match what happens

- **Status:** DONE
- **Also read:** `playEnemySwing()` and `playPlayerSwing()` in `SoundFX.js`, `takeDamage()`, `takeCriticalHit()` and `_blockHit()` in `Game/entities/Enemy.js`, `DEFAULT_ENEMY_CONFIG` in `Game/data/enemies/EnemyConfigSchema.js`, `BossEncounter._nextForm()`

The sounds play at the right moments, but some use the wrong file for what happens, while the right one sits unused in `public/sounds/Combat`. This phase only changes which file plays. No new moments get a sound.

### Tasks

- [x] **4.1 Attacks without a blade.** The Remnant's claws, the Bandit's shoulder shove, the Greatsword Knight's jab with the handle and shield bashes all play a blade swing. Use `swingPunch` instead:
  - `playEnemySwing()`: when the enemy isn't a boss, and either has no `config.weapon` or the move has its own `hitbox` or `hitboxes` (so it doesn't use the blade).
  - `playPlayerSwing()`: when `step.bash` is set, as it already does for `step.punch`.
  - Bosses keep what they have, because their attack sounds are FerdinandBrian's. The missing claw and bash sounds are on his list too; when he adds them, he only changes the name here.
- [x] **4.2 Metal hits.** All enemies sound like flesh when hit.
  - Add `hitMetal` to `SOUND_BANK`: the four files in `Combat/Hits/Metal`, with the volume, pitch and `layer` of `hit`.
  - Add `hitSound: "hit"` to `DEFAULT_ENEMY_CONFIG`. `createEnemyConfig()` and `scaleEnemyConfig()` already pass extra fields through.
  - Set `hitSound: "hitMetal"` in `guard_knight`, `guard_veteran`, `elite_shield`, `elite_greatsword` and `hollow_knight`. The Bandit, the Remnant and bosses keep the default.
  - `Enemy.takeDamage()` plays `this.config.hitSound`.
- [x] **4.3 Critical hits.** Both beats of a riposte or backstab play the normal hit. `hitInfo.beat` already says which one it is.
  - Beat 1 (the stab) plays a new `criticalImpale`: `Combat/Critical Hit/Impale/ripout_bone_crunch_01.ogg`, volume 0.7, `offset` 0.3. Its loudest point is 0.36 s into the file, so without the offset it comes late.
  - Beat 2 (pulling the blade out) plays a new `criticalRipOut`: both files in `Combat/Critical Hit/Rip Out`, volume 0.8.
  - Both keep `layer: "hitThud"`. Without a `beat`, keep playing `hitSound`.
- [x] **4.4 An enemy's broken guard.** When `_blockHit()` empties the posture, it still plays the normal block. Play `guardBreak` then, as the player's own guard already does.
- [x] **4.5 Unused variations.** Add `Combat/Parry/parry_chime.ogg` to `parry` and `Combat/Swings/Greatsword/squirrel404_greatsword_ring.ogg` to `swingHeavy`, which has only one file. The second is a deeper, longer sound, so the user listens to it. If it doesn't fit, take it out again.
- [x] **4.6 No roar after the watched change.** The First Remnant roars while the screen is still black after the transformation cutscene. The handoff rules this out (`architecture_and_gotchas.md` Section 12, "For the team"), because that scene ends on a quiet line. In `BossEncounter._nextForm()`, roar only when `marks` is `null`, which means no cutscene was watched. The short change on a retry keeps its roar.

**Left as they are:** sword swings use the `Sword` file and the three `General` ones. The sound list suggests this, because `Sword` has one file and would repeat too much. Whether that file fits is part of FerdinandBrian's listening task. `Hits/Flesh/groarke_aggro_ready_01.ogg` also stays unused: it starts slowly, unlike a hit.

### Checks

- [x] `npx vite build`
- [ ] Hit a Guard Knight, a Bandit and a Remnant: metal, flesh, flesh.
- [ ] Let a Remnant attack, a Bandit shove and a Shield Knight bash: none plays a sword swing. Their blade attacks still do.
- [ ] Bash with the kite shield that has a bash: no sword swing.
- [ ] Riposte and backstab an enemy: the stab and the pull each have their own sound, in time with the animation.
- [ ] Break a Shield Knight's guard: the guard break sound plays once, without the block sound.
- [ ] `finalArena()`, then `damage("60%")` during the fight: no roar after the cutscene. Die, and do it again: the roar plays with the short change.
- [ ] The user listens to the metal hits, the critical hits and the greatsword ring, and decides if they stay.

---

## Phase 5: Sounds for silent moments

- **Status:** DONE
- **Also read:** `playSfx()` and `pickFile()` in `SoundFX.js`; `startRoll()`, `startDrink()` and `_updateDrink()` in `PlayerControls.js`; `Player.takeDamage()`; `takeDamage()`, `onParried()` and `_blockHit()` in `Enemy.js`; `EnemyAI._startAttackMove()`; `activate()`, `_completeActivation()` and `fastTravelTo()` in `MemoryEcho.js`; "Adjustments to make in code" in `SOUND_ASSETS_PLAN.md`

Uses 20 files that are already in `public/sounds`. No file is renamed, cut or deleted.

### Tasks

- [x] **5.1 Parts of a file.** An item in `files` can be a path or `{ file, offset, duration, volume, layer }`, which overrides the entry for that file only. `playSfx()` also takes `delay` in seconds, passed on to the layer. Three.js `Audio` already has `offset`, `duration` and `play(delay)`, so `Engine/` isn't touched. Needed for the roll thuds, which start with silence, and for `Grunt 2.ogg`, which holds several grunts.
- [x] **5.2 Rolling.** `startRoll()` calls a new `playRoll(heavy)`: a whoosh at once, and a thud when the body meets the ground. Measured on the `Roll` clip, the head touches the ground at about 0.32 s. The heavy roll has its own clip, `Roll_Heavy`, where that is at about 0.43 s, so its thud comes later. The thud has a cloth layer, or armor for a heavy roll. The two files in `Unlayered` play without a layer.
- [x] **5.3 Healing.** `_updateDrink()` plays `flaskDrink` once, just before `healStart`, with `flaskHeal` as its layer. Not in `startDrink()`: the flask only reaches the mouth at about 0.7 s, and a hit before that must stay silent.
- [x] **5.4 Player hurt.** `Player.takeDamage()` plays `playerHurt` on an unblocked hit the player survives. The killing hit stays without it, because the dying sounds are FerdinandBrian's. So do boss grabs (`takeGrabHit()`).
- [x] **5.5 Posture break.** Play `postureBreak` when a hit or a parry empties an enemy's posture and it really gets stunned. A guard broken by a hit keeps only `guardBreak` (4.4). After a parry it comes slightly later, so the parry stays clear.
- [x] **5.6 Attack warning.** `_startAttackMove()` plays `attackWarning` at the enemy for a move with `telegraph`. Not for bosses, whose attack sounds are FerdinandBrian's.
- [x] **5.7 Memory Echo.** `_completeActivation()` plays `echoActivate` as the echo lights up. `fastTravelTo()` plays `fastTravel` as the screen fades. Resting stays silent, because that sound is FerdinandBrian's.

### Checks

- [x] `npx vite build`
- [ ] Roll with light and with heavy equipment: whoosh, then a thud as the body hits the ground.
- [ ] Drink: one sound as the flask reaches the mouth. Get hit right after pressing: no drink sound.
- [ ] Take a hit: a grunt. Block or parry one, or die: no grunt.
- [ ] Empty an enemy's posture with hits, and parry one: the posture break plays once. Break a Shield Knight's guard: only the guard break.
- [ ] A glowing attack of a Guard Veteran or Greatsword Knight: a warning sound. A normal attack or a boss: none.
- [ ] Light a Memory Echo and fast travel: each has its sound. Resting has none.
- [ ] The user listens to all of them and decides which stay.

---

## Deviations

- **1.2:** `setFocus()` takes `{ silent }`, which the click listener uses. The 80 ms rule was replaced in Phase 2: a pointer that hasn't moved can't take the focus when a list or question opens under it (`_resting`). Otherwise Yes took the focus from Cancel, because the locked cursor starts mid-screen.
- **1.4 / 1.5, `SettingsPanel`:** `closeKeybinds()` called `setFocus(1)`, which would tick on top of the back sound. `render(focusIndex)` now sets that focus silently.
- **1.8, asked by the user in review, `KeybindPanel`:** the Reset to Default and Back buttons are gone. A new action `uiReset` (T / Y, in `game_keybinds.json`) resets the bindings. Confirm (`uiConfirm`) and Cancel (`uiBack`) are rows that can be rebound. The Cancel key (Q) stops a capture instead of Escape, in both input modes. Rows only swap keys with rows that listen at the same time, and an input that two menu actions would share is refused.
- **2.7, `KeybindPanel`:** it scrolls its list on `wheel` itself, because a locked pointer sends the wheel to the canvas.
- **Asked by the user in review, `SoundFX.js`, `WorldAmbientAudio.js`, `MainMenu.js`:** the scene is silent while the title is up, until the fade after New Game ends. `setSceneMuted()` lets only sounds whose name starts with `ui` play, and pauses the torch and fountain loops. Phase 2.1 still has to freeze the game; it doesn't replace this, because the loops keep updating.
- **3.1 / 3.3, `inputLabels.js`:** it also has `actionKey()` (the label without brackets) and `menuLegend()` (the start of a legend, shared by the title and the pause menu). Both legends refresh every tick, because a key can be rebound while they are visible.
- **3.3:** legends show the first key of each action, so the title no longer lists Enter next to E. The controller button for Open Menu now reads `Start` instead of `+`, as in the Key Bindings screen.
- **4.5:** `swingHeavy` now has only `squirrel404_greatsword_ring.ogg`. With both files they alternated through a combo, and the user heard `eminyildirim_swing_heavy_3.ogg` as the straight sword, so that one was taken out. Enemies and bosses with heavy weapons share this sound, so theirs changed too.
- **Bug found in review, `playSfx()`:** it checked `sound.isPositionalAudio`, which Three.js doesn't have, so no sound given an `at` was ever placed. All enemy sounds played from the middle of the map with the default fading, which made hits and ripostes almost silent. It now checks `sound.panner`, and `placePanner()` puts the sound in place before it starts. Placed sounds came out about 12 times stronger and distorted, so `POSITIONAL_LEVEL` (0.45) lowers all of them together. No `volume` of an existing sound was changed. Enemy swings, steps, voices and blocks are clearly louder than before too.
- **5.1, after review:** an item in `files` only has `offset`, `volume` and `pitch`; `duration` and `layer` were no longer used. An entry can have a `cooldown` in seconds.
- **5.2, asked by the user in review:** every roll layers the whoosh, the body drop (`Layer 1`), then the armor rustling, all turned down several times. The whoosh starts with the drop, at the landing, not at the button press. The cloth file and the two in `Unlayered` are unused.
- **Footsteps, asked by the user in review, `SoundFX.js`, `WorldScene.js`:** a step plays when a foot comes down (ankle height above the player's origin, see `FOOT_DOWN`), not after a distance. Grass or stone comes from `scene.isOnSoil(pos)`, which checks whether `COL_TERRAIN_F05` is the highest collider under the player; the old rule used the height and was wrong from about halfway down the trail. `stepStone` and `stepGrass` are at half volume, on the user's request, although this plan otherwise leaves existing volumes alone. The armor rustles on every sprint step instead of at random, at five pitches that never repeat in a row, and as loud as in a roll. Enemy steps still go by distance.
- **Backstep, asked by the user in review:** it plays the roll's whoosh and rustling with a footstep as the feet land. The three files in `Player/Backstep` are unused now.
- **5.3, asked by the user in review:** only the ember healing sound plays with the drink. The herbal one is unused.
- **5.4, asked by the user in review:** only `Grunt 1.ogg`, at most every 2 s. `Grunt 2.ogg` is unused for now.
- **File names:** the user found that some don't describe their sound at all. Choose by folder and by ear, not by name. They aren't renamed, as `SOUND_ASSETS_PLAN.md` decided.
- **5.7:** fast travel to another scene, such as from the greybox to the world, cuts the sound off after about 0.45 s, because changing scenes stops all sounds. Travel inside the world plays it in full.
- **4.3:** the critical sounds keep the 1.25 volume that `takeCriticalHit()` already passed for the normal hit, on top of the volumes in the plan.
- **Phase 1 check "SFX volume 0%", `playSfx()`:** it now plays nothing when the volume is 0. Before, `setVolume()` faded from full to 0 over about 10 ms, so a short click could get through. No volume was changed.

## Risks

- **Two sounds at once** is the most likely mistake in Phase 1. Look first for a leftover direct `playSfx` call, then for a missing `null`.
- **A handler that returns something by accident.** `onConfirm: () => something()` passes on the result of `something()`. If a menu plays the error sound for no reason, look there first.
- **Phase 2 stops the wrong thing.** If the game stays frozen after New Game, `title` wasn't cleared, or the check comes before the cutscene block.
- **New progress that isn't reset.** Anything new that outlives a scene, such as quest or tutorial state, must also be cleared in `resetProgress()`, or it carries over into the next New Game.
- **Merge conflicts.** Open tasks will edit some of the same files: `MainMenu.js` (Credits, game start), `SoundFX.js` (all new sounds) and `ScreenBanner.js` (resting, area banners). Merge this branch early, and tell FerdinandBrian and GavMS to pull before they start on those.
- **Metal hits were sorted by file name**, not by ear. They have the length and quick start of a hit, but nobody has confirmed how they sound.

## When everything is done

Update the handoff, as its Section 4 describes: `SKILL.md` Section 1 still calls the main menu a stub. In `architecture_and_gotchas.md` Section 7, add how a menu handler chooses its sound, `actionPrompt()`, `hitSound`, and that progress outliving a scene belongs in `resetProgress()`. Add how `files` can hold parts of a file, and tell FerdinandBrian and GavMS under "For the team" which sounds Phase 5 added, so nobody makes them twice.
