# Bosses and Endings Plan

- **Status:** IN PROGRESS
- **Target:** Geron and the King in the real world, their last words, the final echo, the player's choice, and the three endings
- **Written against:** `feat/sprint6-bosses-and-endings` at `433aadf`
- **Issues file:** `.agents/issues/BOSSES_AND_ENDINGS_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Both bosses in the world, the King's cutscene at the fog gate, what Geron's defeat opens | No | IN REVIEW |
| 2 | Last words of Geron and the First Remnant | No | IN REVIEW |
| 3 | The final echo, the choice, the endings and the ending screen | No | IN REVIEW |
| 4 | Verdant's E01 epilogue. **Needs `feat/sprint6-epilogue-e01` merged first** | No | IN REVIEW |

Follow `.claude/CLAUDE.md`. Stop for review after every phase.

---

## Goal

The player will notice that:
- Geron waits at the fountain. His cutscene plays, then the fight. Beating him opens the way to the undercroft and makes the courtyard's Memory Echo appear.
- The King's cutscene starts as soon as Orin is through the fog wall, without walking further.
- Both bosses speak their last words as subtitles while the player can still move.
- The First Remnant leaves an echo in the pool. Orin can consume or release it, and that decides the ending:

| Choice | Earlier echoes released | Ending | Cutscene |
| :--- | :--- | :--- | :--- |
| Consume | any number | Enduring Kingdom | `ending_enduring_kingdom` |
| Release | fewer than 5 | Ashen | `ending_ashen` |
| Release | all 5 | Verdant | `ending_verdant`, then E01 |

- An ending screen follows, with a way back to the title.

## Non-goals

- The cutscene screen layer (black bars, hold to skip, skip hint). `CutsceneScreen.js` keeps its stand-in.
- A general dialogue system with player choices. Phase 2 only adds timed subtitles.
- The prologue and the start of a New Game.
- Credits. No text exists for them yet.
- Boss balance, boss music and boss sounds (`feat/sprint6-boss-audio`).
- Changing shots, lines or effects inside the cutscenes.
- Saving to disk.

## Decisions

1. **The final echo is an object in the pool, not an inventory item.** This matches the Lead's "dropped the reminiscence echo". The player can't lose it, and it is still there after dying, fast travel or closing the choice.
2. **The choice can be closed without choosing.** The player may still go into the inventory and release the echoes they carry. The count is read when they confirm, not when the boss dies.
3. **The final echo never enters `releasedEchoes` or `consumedEchoes`.** It gives no Memories, costs no HP and doesn't change the HUD counter.
4. **"All 5" means the five known ids**, not a list length of 5.
5. **Only the King starts at the gate.** Geron keeps his 16 m trigger, because the Lead's note was only about the Remnant fight. One flag changes that later. (Changed on 2026-12-29 at the user's request: Geron starts at the gate too.)
6. **The King's retries start at the gate too**, with the short intro.
7. **Gate G1 uses the `gate_g3` model, stretched.** No existing gate model is wide enough. A proper model can replace it by changing one table row.

## Context

**Read first, every phase:** `Game/entities/BossEncounter.js`, `startMainLoop()`, `cleanupActiveLoop()` and `resetProgress()` in `Game/scripts/core/MainLoop.js`, `Game/scripts/core/BossArenas.js`, `Game/scripts/core/DebugCommands.js`, and Sections 11 to 13 of `references/architecture_and_gotchas.md`.

**Reuse:**

| Piece | Use |
| :--- | :--- |
| `BOSS_ARENAS` | Already holds each boss's def, marker, gate and yaw |
| `BossEncounter.spawn()` / `find()` | Handles beaten bosses, locks and dissolves the gate, pays rewards |
| `isBossDefeated(id)`, `markBossDefeated(id)` | `BossProgress.js` |
| `playCutscene(id, { onComplete })` | Returns `false` if it can't start. Endings stay black after `onComplete` |
| `findNearestInteractable()` | One interact press reaches one object. Needs `position` and `interactRadius` |
| `EchoOrb` | The echo's look in the endings |
| `LevelUpUI`, `showConfirm()`, `MenuNavigator` | Pattern for the choice menu |
| `returnToTitle()` | `Game/scripts/Game.js`. Loads a fresh game behind the title |
| `ECHO_RELEASE_COSTS` | Its keys are the five echo ids |

**Gotchas:**
- Spawn bosses and add colliders while the scene loads. Later ones are never ticked or have no body.
- An error in the fixed update stops the game loop for good.
- Never add, remove or hide a light during play, because three.js then rebuilds every material. Set its intensity to 0 instead. Hiding a group hides the lights in it.
- Remove event listeners when the scene is left. `game.Event.on()` returns the function that removes it.
- The map is stacked. Every distance check also needs a height check.
- A collider exists only after its scene is entered. Apply its state in `update()`, as the lift's railings do.
- `config.json` has `defaultScene: "greybox"`, so New Game starts in the greybox. Test with the console commands. Don't change it in this plan.

## Engine changes

None.

---

## Phase 1: Bosses in the world

**Also read:** `Game/entities/FogGate.js`, `startFogTraverse()` and `endFogTraverse()` in `PlayerControls.js`, `Game/entities/MemoryEcho.js`, `Game/entities/ShortcutGate.js`, `Game/scenes/WorldMechanisms.js`, `Game/scripts/core/Mechanisms.js`.

- [x] **1.1 Place both bosses.** `MainLoop.js`, `startMainLoop()`, the world branch.
  - Replace the block that spawns a boss only for `options.bossArena` with a loop over all of `BOSS_ARENAS`. Keep its options: `fogGate`, `autoStart: false`, marker position, `yaw`, coordinator and `screenBanner`.
  - Keep `arena` and `gate`, which still place the player for `finalArena()` and `geronCourt()`.
  - `autoStart: false` is safe: an intro with shots in this scene still starts by its own trigger, also on retries (`BossEncounter.update()`).
  - Update the header of `BossArenas.js`, which calls the placement temporary.

- [x] **1.2 Start the King at his gate.** `BossEncounter.js` and `final_boss.js`.
  - Add `startAtGate: true` to `KING_INTRO`. Keep `triggerRadius` for scenes without the gate.
  - Add `_isPastGate(player)`. It returns `null` without a fog gate, else `true` when all of these hold:
    - the player's state isn't `PLAYER_STATES.FOG_TRAVERSE`
    - `gate.canEnterFrom(position)` is `false`, so he is on the inner side
    - he is within `arenaRadius ?? 28` and `TRIGGER_HEIGHT` of the post
  - In the `dormant` branch of `update()`: with `intro.startAtGate` and a result that isn't `null`, use that result instead of the distance check. Keep the `busy`, `playerAlive` and `staged || autoStart` conditions.
  - Why position and not an event: a traverse also ends by death or a cutscene. The gate is one-way, so being inside means he went through.
  - Numbers: the gate is 19.2 m from the King, the arena's radius is 16.4 m, and the traverse ends 1.6 m past the gate. The greybox has no gate and keeps its 11 m trigger.

- [x] **1.3 Close G1 until Geron falls.** `Mechanisms.js`, `ShortcutGate.js`, `WorldMechanisms.js`.
  - **Why:** nothing stands at `MARKER_GATE_G1` now, so the player can leave the courtyard during the fight, which resets it, and may be able to slip past Geron. The marker says `opened_by: BOSS_GERON_DEFEAT`.
  - Add `"GATE_G1"` to `MECHANISM_IDS`.
  - `ShortcutGate`: accept an optional `scale` (default `[1, 1, 1]`) and apply it to the model only. The collider keeps using `width` and `height`.
  - Add a row to `GATES`: marker `MARKER_GATE_G1`, `kind: "portcullis"`, `gate_g3.glb`, `yaw: 0`, `width: 5.72`, `height: 4.5`, `scale: [1.3, 1, 1]`.
  - Measured in `surface_collider.glb`: the opening is 5.72 m wide and centred on the marker. Its walls start between z 11.2 and 11.8, so the marker's z (11.8) is inside them.
  - In `createWorldMechanisms()`: call `markOpened("GATE_G1")` before building the gates if `isBossDefeated("geron")`. Listen to `boss:defeated` and open the gate when the id is `geron`. Remove the listener in `destroy()`.
  - **Assumption:** the visual ceiling hides the raised gate. The collider has no ceiling there, so this couldn't be measured. If it sticks out, tell the user instead of changing `PORTCULLIS_RISE`, which the other gates share.

- [x] **1.4 Show the courtyard's Memory Echo only after Geron.** `MemoryEcho.js` and `MainLoop.js`.
  - Add a `present` option (default `true`), a `present` field and `setPresent(on)`.
  - While absent: the group's children except the light are hidden, the Echo NPC is hidden, the motes don't emit, the light's intensity is 0, the collider is off, and `update()` shows no prompt.
  - `update()` sets the light every tick, so the absent case has to come before that line. Apply the collider state there too.
  - When it appears: show the parts, keep the NPC hidden until the echo is activated, and call `motes.burst()` once.
  - `MainLoop.js`: spawn `rest_c05` with `present: isBossDefeated("geron") || activated`. Call `setPresent(true)` on `boss:defeated` with id `geron`, and remove that listener in `cleanupActiveLoop()`.
  - Leave absent echoes out of the `findNearestInteractable()` list.

- [x] **1.5 Make the test commands repeatable.** `DebugCommands.js`.
  - `finalArena()` and `geronCourt()` first take their boss off the defeated list (`getDefeatedBosses()` / `setDefeatedBosses()`). `geronCourt()` also takes `GATE_G1` off the opened list.
  - `finalArena()` now starts the cutscene at once, because it places the player past the gate. Update its message.

### Checks

`npx vite build` after each task. Then on the dev server:

1. `geronCourt()`: G1 is closed with no gap beside it, and the Memory Echo is gone. Walk forward: the cutscene plays, then the fight. The fog gate has no prompt.
2. Die to Geron and return: the short intro plays instead of the cutscene.
3. Beat him with `kill()`: the banner shows, the fog dissolves, G1 rises, the Memory Echo appears and can be activated, and Geron's echo is in the inventory.
4. Rest, then fast travel to the greybox and back: Geron stays gone, G1 stays open, the Memory Echo stays.
5. `goTo("leverD")`, walk to the final arena and go through the fog. The King's cutscene starts right after the push-through, without another step.
6. `damage("40%")`: the change into the First Remnant plays. Die, and go through the fog again: the short intro starts at the gate.
7. `finalArena()` twice in a row, with a win in between: the King is there both times.
8. Stand in the Forest and compare the FPS with the branch before this phase.
9. Greybox: both boss platforms work as before.

---

## Phase 2: Last words

**Also read:** `readingTimes()` and `_updateLine()` in `Game/cutscenes/CutsceneDirector.js`, the `.ds-cutscene` rules in `ui.css`, `_beginDeath()` in `Enemy.js`.

- [x] **2.1 Share the reading times.** Move `readingTimes()` and its three constants from `CutsceneDirector.js` to a new `Game/cutscenes/readingTimes.js`. `CutsceneDirector` still uses `LINE_GAP` in `_settle()`, so export that too. No change in behaviour.

- [x] **2.2 New `Game/ui/hud/SpokenLines.js`.** Subtitles during play, without pausing or hiding the HUD.
  - Methods: `say(texts, { delay = 0, onEnd })`, `update(dt, player)`, `clear()`, `destroy()`.
  - It listens to `boss:defeated` and says `encounter.def.lastWords` after 3 s, when the victory banner is gone.
  - When the lines end, it fires `boss:lastWordsEnded` with `{ id }`. A boss without `lastWords` fires it at once.
  - If the player dies, it clears the text and fires the event straight away, so nothing waits forever. `destroy()` fires nothing.
  - Look: like `.ds-cutscene-subtitle`, but higher than the interact prompt and below the menus. Add it to the `.ds-in-cutscene` rule that hides the HUD.
  - `MainLoop.js`: create it with the other HUD parts, update it after the boss fights, and destroy it in `cleanupActiveLoop()`.

- [x] **2.3 Write the lines.** Word for word from `narration.md`, as `lastWords` on the default exports:
  - `geron.js`: the three lines under "After Defeat".
  - `final_boss.js`: the six lines from "So... this is how it ends." to "For this kingdom... and for me?".

- [x] **2.4 Keep the bodies and the reward in step.**
  - `GERON_FORM`: `deathLinger: 12`. His lines end about 13 s after his defeat.
  - `FIRST_REMNANT_FORM`: `deathLinger` from 6 to 19. His lines end about 20 s after his defeat.
  - `BossEncounter._finish()`: set `_rewardTimer` to `this.def.rewardDelay ?? REWARD_DELAY`. The banner keeps using `REWARD_DELAY`.
  - `geron.js`: `rewardDelay: 13.5`, so the item popup doesn't cover his lines. Leaving early is safe, because `destroy()` pays unpaid drops.

### Checks

1. `geronCourt()`, then `kill()`: the banner, then three lines one after another. Orin can move meanwhile. The body dissolves after the last line, then the popup opens.
2. Fast travel or rest before the popup: the echo is still in the inventory.
3. Beat Geron and die before his lines end (`god()` off): the lines stop, and nothing is stuck after the respawn.
4. `finalArena()`, `damage("40%")`, then `kill()`: six lines, and the body dissolves around the last one.
5. `playCutscene("prologue")`: the text timing is the same as before.

---

## Phase 3: The final echo and the endings

**Also read:** `Game/vfx/EchoOrb.js`, `Game/ui/menu/LevelUpUI.js`, `Game/ui/menu/ConfirmPrompt.js`, `TitleScreen` in `MainMenu.js`, `Game/data/items/echoes/reminiscence_echoes.js`.

- [x] **3.1 New `Game/data/endings.js`.**
  - `ENDINGS`: `enduring`, `ashen` and `verdant`, each with `cutscene` and `title` ("Enduring Kingdom", "Ashen", "Verdant").
  - `pickEnding(choice, releasedEchoes)`: `"consume"` gives `enduring`. `"release"` gives `verdant` if every key of `ECHO_RELEASE_COSTS` is in `releasedEchoes`, else `ashen`.

- [x] **3.2 New `Game/entities/FinalEcho.js`.** World scene only.
  - Stands at `INTERACT_T03_FINAL_CHOICE` (222.06, -52.4, -127.49) and floats about 1 m above the floor. Uses `EchoOrb`, larger than in the cutscenes, with `light: 0`. With 0 it never borrows a lamp and needs no `view`.
  - Shown from the start if `isBossDefeated("final_boss")`. Otherwise it appears on `boss:lastWordsEnded` with that id, growing over about 1.5 s.
  - `refreshNearest(playerPos)`: like `FogGate`, moves `position` far away while it is hidden or the player is more than 2.5 m above or below.
  - `update(dt, player, screenBanner, isTarget)`: prompt "Reach for the echo", with the same conditions as `FogGate.update()`. Interact opens the choice.
  - `setShown(on)` and `destroy()`, which removes the listener and calls `EchoOrb.destroy()`.
  - `MainLoop.js`: create it while the scene loads, refresh it and add it to the interactable list, update it with `isTarget`, and destroy it in `cleanupActiveLoop()`.

- [x] **3.3 New `Game/ui/menu/EndingChoiceUI.js`.** Same structure as `LevelUpUI`.
  - `open(onChoose)`, `close()`, `update(dt)`, `destroy()`.
  - Title "The First Remnant's Echo", text "What is it that you truly seek?", buttons **Consume** and **Release**. Back closes it.
  - Each button asks through `showConfirm()`: "Consume the echo? This ends your journey." and "Release the echo? This ends your journey."
  - Don't show which ending follows or how many echoes are missing.
  - On Yes: close the menu first, then call `onChoose("consume" | "release")`, and return `"echoConsume"` or `"echoRelease"` as the sound. The order matters, because the cutscene pushes its own input context.
  - `MainLoop.js`: update and destroy it next to `levelUpUI`, and close it in the death flow.

- [x] **3.4 New `Game/ui/menu/EndingScreen.js`.**
  - Full screen, above the cutscene's black layer (z-index 70) and below the loading screen (999). Options: `{ title, black = true, delay = 1.5 }`.
  - Shows the ending's title. After `delay`, one button, "Return to title", works with keyboard, mouse and controller through `MenuNavigator`.
  - Pushes the `MENU` context when it opens, because `onComplete` runs after the cutscene context is gone and Orin could move behind the black.
  - Runs its own update with `game.bindToUpdate()` and removes itself from `game.stepped`, like `TitleScreen`. In Phase 4 no main loop runs around it.
  - The button works once. It awaits `returnToTitle()`, then removes the screen.

- [x] **3.5 New `Game/scripts/core/Endings.js`.** `startEnding(choice, player, finalEcho)`:
  1. Pick the ending and hide the final echo. The cutscene has its own.
  2. Call `playCutscene(ending.cutscene, { onComplete })`. `onComplete` calls `setSceneMuted(true)` and opens the `EndingScreen`.
  3. If it returns `false`, show the echo again.
  - Preload all three ending cutscenes when the choice opens (`scene.cutscenes.preload(id)`), so the start isn't delayed.

- [x] **3.6 Console command `finalChoice(released = 5)`.** `DebugCommands.js`.
  - Refuse through `notNow()`, and for anything but a whole number from 0 to 5.
  - Set `player.releasedEchoes` to the first `released` ids, mark `final_boss` as defeated, and travel with `bossArena: "final_boss"`. The travel snapshot carries the list and recalculates max HP.
  - Add it to the header comment and to Section 12 of the gotchas.

- [x] **3.7 Correct the documents.**
  - `narration.md`, Section 6 ("Reminiscence Echoes"): replace "The final boss grants none" with the final echo and its three results. Ending III's condition becomes consuming it. The five echoes and their costs stay as they are.
  - `final_boss.js`, header: "No memories and no echo" becomes a note that `FinalEcho` appears after his last words.

### Checks

1. `finalChoice(5)`, Release: Verdant. `finalChoice(4)`, Release: Ashen. `finalChoice(0)`, Release: Ashen.
2. `finalChoice(5)`, Consume, and `finalChoice(0)`, Consume: Enduring Kingdom both times.
3. The HUD counter and max HP are the same before and after choosing.
4. Open the choice and press Back, then cancel a confirmation: nothing happens and the echo stays.
5. `finalChoice(4)` with the fifth echo in the inventory: release it in the inventory, then release the final echo. Verdant plays.
6. The whole path: `finalArena()`, beat both forms, wait for the last words, and the echo appears. Its prompt works.
7. Leave without choosing by fast travel, come back: the echo is still there and the King isn't.
8. Die right after the final blow: after the respawn the echo waits in the arena.
9. Each ending: no second echo or prompt in the picture, and the screen stays black until the title card. The keys don't move Orin.
10. "Return to title", then New Game: no echoes released, both bosses back, G1 closed. Repeat with a controller.
11. `skipCutscene()` during an ending still leads to the ending screen.

---

## Phase 4: Verdant's epilogue

**Before starting:** the user merges `feat/sprint6-epilogue-e01`. If `Game/scenes/EpilogueScene.js` doesn't exist, stop and ask. A trial merge into `433aadf` had no conflicts.

**Also read:** the `"epilogue"` branch at the start of `startMainLoop()`, and `createEpilogueScene()`.

- [x] **4.1 Go from Verdant to E01.** `endings.js` and `Endings.js`.
  - Add `epilogue: true` to `verdant`.
  - In `onComplete` for such an ending: start `startMainLoop("epilogue")` through `setTimeout(…, 0)`. Travelling destroys the `CutsceneDirector`, which is still finishing when `onComplete` runs.
  - When it has loaded, open the `EndingScreen` with `black: false` and a `delay` of about 8 s, so the view is seen first.
  - Catch a failed load, log it, and open the normal black `EndingScreen`. The player must never be left on a black screen.
  - Call `setInputContext()` nowhere here. The epilogue sets `CUTSCENE` while loading, and the ending screen pushes `MENU` on top afterwards.

- [x] **4.2 Make the title readable over the picture.** With `black: false`, fade the title in over the diorama and give it a soft dark shade behind the text. Keep Orin and the ruins visible.

- [ ] **4.3 Update the handoff.** After the user confirms: the snapshot in `SKILL.md`, Sections 11 to 13 of the gotchas (gate start, G1, `lastWords`, the final echo, `finalChoice()`), and Milestone 4 of the roadmap.

### Checks

1. `finalChoice(5)`, Release: the ending, a loading screen, the diorama, then the title and the button.
2. Ashen and Enduring Kingdom still use the black ending screen.
3. "Return to title" from the diorama, then `finalArena()`: bloom, vignette and fog look normal, and there are no console errors.
4. Rename `epilogue_e01.glb` for one test: the black ending screen appears instead. Name it back.

**Known limit:** the epilogue's camera matches the last frame of `ending_verdant`, but the loading screen sits between them. Loading it in advance is a separate task if the Lead wants a seamless cut.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| The King's fight starts from outside the gate or on another floor | `_isPastGate()`: the sign of `canEnterFrom()` and the height check |
| Lower FPS or a hitch when the world loads, from three more boss models and their cutscene files | `BossEncounter._prepare()` runs on the first tick. Let it wait until the player is within about 80 m |
| A long freeze when Geron falls | A light was hidden or removed in `MemoryEcho.setPresent()` |
| Two things react after fast travel | A listener on `boss:defeated` or `boss:lastWordsEnded` wasn't removed |
| Black screen with no way out | `onComplete` threw, or the ending screen opened below z-index 70 |
| Verdant doesn't play with 5 on the counter | The greybox test echo can give a duplicate. Compare ids, not the count |
| Merging `feat/sprint6-boss-audio` | It also edits `_finish()` and `startMainLoop()`. Keep both sides |

## To confirm with the Lead

None of these block Phase 1.

- The final echo floating in the pool, and being able to walk away from it (decisions 1 and 2).
- The name and place of the fifth echo. It has a provisional spot in the Broken Archive (`ECHO_FOURTH_L09`), so Verdant is reachable.
- A proper 5.7 m wide model for G1.
- Whether credits belong on the ending screen.

## Clarifications

- The user asked for all remaining phases in one go, with one test list at the end, instead of a stop after each phase.

## Deviations

- **1.3:** the assumption about the ceiling held. The raised gate disappears into the arch, and only its spikes show, as on the other gates.
- **1.4:** no change to `updateHeadLookAt()`. It already stops for an echo that isn't activated.
- **3.4:** the button appears 2 s after the title. `delay` is the wait before the title.
- **4.1:** built and tested before the merge, in a temporary copy with the epilogue branch applied. `Endings.js` checks whether `EpilogueScene.js` exists, so Verdant ends on the black screen until the merge and needs no edit after it. A failed load also hides the loading screen, which otherwise covers the ending screen.
- **4.2:** over the epilogue the title stands at the bottom, because in the middle it covered Orin's face.
- **4.3:** waits for the user's confirmation, as the task says.
