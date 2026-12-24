# Remnant Cutscenes Plan: the King's intro and the Remnant intro in the game

- **Status:** DONE (written 2026-12-24, approved the same day)
- **Target:** one shared `playCutscene()` for the team, and the first two finished cutscenes playing in the final boss fight
- **Written against:** `feat/cutscenes`, commit `03e11da`
- **Issues file:** `.agents/issues/REMNANT_CUTSCENES_ISSUES.md` (create only when escalating)

| Phase | Content | Checklist | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `playCutscene()` with a short fade, and the calls GavMS's screen layer answers to | Sprint 4, merged by Dec 28 | No | DONE |
| 2 | Export the shots and play both cutscenes in the arena | Sprint 5 | No | DONE |
| 3 | Put them into the fight: entering the arena, the change at 65%, seen only once | Sprint 5 | No | DONE |
| 4 | Effects: black fog, pool water, splash, camera shake | Sprint 5 | No | DONE |

**Order:** Phases 1, 2 and 4 were built together, because the user wanted to see both cutscenes with their effects first. Phase 3 came last. Merge the finished part into `development` early, because GavMS builds on it.

---

## Goal

The player will notice that:
- When they enter the final arena, the King kneels in the pool with his back to them. The 29.5 s intro plays, then the fight starts.
- At 65% health the screen cuts to black for a moment. The King breaks and changes into Orin, The First Remnant (19.5 s), and the fight goes on.
- There is no HUD during a cutscene, and the lines appear as subtitles.
- After dying, neither plays again. Retries use the short versions that are in the game now.

The team gets `playCutscene("ending_verdant", { onComplete })`. It works from Phase 1 on for every cutscene, also the ones that aren't made yet.

## Who does what

From `../docs/Weekly Handoffs/TEAM_SPRINT_CHECKLIST.md`:

| Part | Who | In this plan |
| :--- | :--- | :--- |
| `playCutscene()`, camera shots, character positions, starting the boss cutscenes, black fog | Lead | Yes |
| Black bars, subtitle style, hold to skip, hiding the HUD, fades | GavMS | Only the agreed calls, with a plain stand-in behind them |
| `final_boss` in the world, with its fog gate and `autoStart: false` | GavMS | No. A console command places it for testing until then |
| Jumping to the final choice from the console | GavMS | No |
| Music and sounds | FerdinandBrian | Only the events |
| Pool water in the final arena | Lead (the user's decision) | Yes, Phase 4 |

## Non-goals

- Everything listed for a teammate above. Don't build it "for now" beyond the stand-in in Task 1.3.
- **Final animation.** The poses are the approximate ones from Blender. Better ones replace them by editing the same `.blend` and exporting again; no code changes.
- **Shots for the other cutscenes** (three endings, Geron, prologue). They get an entry with their lines and play as a short fade.
- **The greybox fight.** It keeps its stand-in clips, because the shots only fit the real arena.
- The pose both bosses hold after losing, boss balance and moves.

## Decisions

Made by the planner. The user can change any of them before approving.

1. **Shots are exported, not retyped.** A script reads the `.blend` and writes the camera, cuts and body positions for every frame, plus one clip per character. Frame numbers in the game are the Blender frame numbers.
2. **`playCutscene()` can never block the game.** An unknown name, a missing file or a missing character gives a short fade with the lines as text, and `onComplete` still runs. This is also the fallback the checklist asks for.
3. **`onComplete` runs while the screen is black,** so moving characters or opening an ending screen is never visible.
4. **The clips stay in their own files,** not in `Orin.glb` or `King.glb`. The clips `KingIntro` and `KingTransform` are therefore no longer needed.
5. **The boss cutscene starts by distance (15 m from the King),** also when GavMS spawns him with `autoStart: false`. That is about 2.5 m after the fog gate.
6. **`boss:started` is sent when the intro ends,** not when it begins, so the fight music doesn't play over the King's lines.
7. **Seen once per page load,** like beaten bosses (`BossProgress.js`), until saving exists.

---

## Context

### Read first

- `.agents/skills/soulslike-dev-handoff/references/architecture_and_gotchas.md`, Sections 1 and 11
- `../docs/Weekly Handoffs/CUTSCENE_DESIGN_DRAFT.md`, "Rules for every cutscene" and Sections 0 and 1 (shots, lines, frames)
- `Game/scripts/core/MainLoop.js`: `startMainLoop()`, its `scene.bindToUpdate()` callback and `_activeRenderCallback`
- `Game/entities/BossEncounter.js`, `Game/data/bosses/final_boss.js`, `Game/vfx/ArenaMemories.js`
- `Engine/Core/CutSceneManager.js`, `Engine/GameObjects/3D/ModelObject.js`, `Engine/Game.js` (`tick()`)

### Teammates' open branches (checked 2026-12-24)

Neither is in `development` yet, and both change files this plan also changes. Ask the user to merge them before Phase 2 if possible.

| Branch | What matters here |
| :--- | :--- |
| `feat/sprint4-fountain-and-guards` | **Fixes the final arena's fog gate.** On our branch its entry side faces the arena, so the player can't walk in from the corridor. Phase 3's checks need this. Also adds sleeping enemies (bosses are left out) and `fountainWater()` |
| `feat/sprint4-menu-sounds` | Has one small conflict with our branch, in the imports of `MainLoop.js`: keep both lines. The game then opens in the main menu, so choose New Game before the checks. Plays a boss roar in `BossEncounter._nextForm()` |

### Existing pieces to reuse

| Piece | Use |
| :--- | :--- |
| `game.Cutscene.play(buildFn, options)` / `skip()` / `stop()` | GSAP timeline, locks input with the `cutscene` context. `CameraController.update()` already does nothing while `isPlaying` |
| `game.Assets.getAnimations(url)` | Loads and caches the clip files |
| `ModelObject.addAnimation()`, `playOnce(name, 0)`, `mixer`, `stopAnimations()` | Playing an exported clip |
| `EnemyAI.playScripted()` | Keeps a boss harmless and untouchable while something else drives it |
| `BossEncounter.find(scene, id)` | Finding the King and the First Remnant |
| `DebugCommands.js` | Console commands, dev server only |

### Source files (never save them)

In `../soulslike assets/Cutscene Shots/`, 30 fps:

| File | Frames | Armatures | Models |
| :--- | :--- | :--- | :--- |
| `00_KingIntro.blend` | 0 to 886 | `RIG_King`, `RIG_Orin` | `King.glb`, `Orin.glb` |
| `01_RemnantIntro.blend` | 1 to 585 | `RIG_King`, `RIG_FirstRemnant`, `RIG_Orin` | `King.glb`, `Orin.glb`, `Orin.glb` |

### Checked with a prototype (2026-12-24)

The export and playback were tried in the running game with a throwaway script. Framing, poses, sword and position matched Blender in the frames compared (270, 600, 700 and 860 of the King's intro; 130, 268 and 460 of the Remnant's). Facts from it:

- **Coordinates:** Blender `(x, y, z)` is `(x, z, -y)` in the game. Shots use real map positions, so no offsets are needed.
- **Camera rotation:** `Qx(-90°) * q_blender`. **Body rotation:** `Qx(-90°) * q_blender * Qx(90°)`; a body with yaw 0 faces +z in the game.
- **Bones:** same names and same rest rotations. Only bone positions differ, by one constant factor per model: **0.33** for the King, **0.3256** for Orin and the First Remnant. Rotations need nothing.
- **Weapons and shield** follow the hand bones in both files, so the gear the game already attaches is right. No weapon data to export.
- **Lens:** `hfov = 2 * atan(18 / lens)` (36 mm sensor, 16:9).
- **Size:** about 100 KB per shot file and 50 to 310 KB per clip.
- **Floor:** solid at every mark, `-52.4` in the pool and `-52.0` around it.

Not checked: playing in real time, sound, skipping, and speed on a weak laptop.

### Gotchas

1. **The crown disappears in close-ups** unless `frustumCulled` is `false` on the actors' meshes: three.js keeps the bounds of an old pose. Set it on every mesh of every actor while a cutscene plays, then restore it.
2. **Moving a body takes more than `setPosition()`.** `Engine/Game.js` restores the root from `_currPos` at the start of each tick. To move someone for real, also set `_prevPos` and `_currPos` and the rigid body, plus `controls.facingYaw` (player) or `ai.facingYaw` (boss). To move only the picture, write to `root` in the render callback; it runs after the interpolation.
3. **The engine advances every mixer by itself.** Pause the action, set `action.time`, then call `mixer.update(0)` in the render callback. Otherwise the clip drifts away from the camera.
4. **Never blend across a cut.** Between two exported frames, interpolate, except when the next frame is the first of a shot: hold the last frame then. This applies to the camera, the bodies and the clip time.
5. **Exported clips also contain the armature node and scale tracks.** Drop every track of the armature node and every `.scale` track. The body path comes from the shot file.
6. **Only the 8 lamps nearest to the player are lit.** With the player at the door, the wall behind the King is black. During a cutscene pass the middle of the arena to `scene.updateShadowTarget()` instead of the player's position. Tested: the hall then lights up as in Blender.
7. **`present = false`** makes `Enemy.update()` return early and turns off its collider each tick. The hidden First Remnant can be shown by setting only `root.visible`.
8. **`ArenaMemories`** reads `encounter.def.intermission.duration` for how fast the Memories stream in.
9. **`SceneManager` calls `Cutscene.killAll()`** when a scene is left. That skips `onComplete`, so the director needs its own cleanup.
10. **Bones changed after the mixer** (head look-at, hurt recoil, sword carry pose, flask) must not run on a character the director poses. Undo the head look-at once when it takes over.

---

## Engine changes

None. The camera, clips and input all work through the existing APIs.

(`Engine/Game.js` imports `CutsceneManager.js` while the file is `CutSceneManager.js`. It is already on the Lead's own task list and is not part of this plan.)

---

## Phase 1: One function for the whole team

**Status:** DONE

**Also read:** `Game/ui/hud/BossHPBar.js` (how a HUD element is built), `Game/ui/styles/ui.css`, `Game/ui/hud/ScreenBanner.js` (`setFadeBlack()`)

### Task 1.1: Cutscene list

- [x] New file `Game/data/cutscenes/index.js`: all cutscenes by id, one file each for `king_intro` and `remnant_intro`, the rest together in `unfinished.js`.
- **Ids:** `prologue`, `geron_intro`, `king_intro`, `remnant_intro`, `ending_verdant`, `ending_ashen`, `ending_enduring_kingdom`.
- **Shape:** `lines: [{ text, from, to }]` in Blender frames at 30 fps. Unfinished ones need only `text`. Copy those lines from `CUTSCENE_DESIGN_DRAFT.md`. The three endings also get `endsBlack: true`.
- **Lines of the two finished ones**, without speaker names:

| Cutscene | Frames | Text |
| :--- | :--- | :--- |
| King | 292 to 418 | They still whisper. Every sorrow this kingdom ever buried. |
| King | 424 to 524 | The living chose to forget. Only I stayed to listen. |
| King | 530 to 604 | Tell me, would silence bring you peace? |
| King | 612 to 658 | Then let us settle this. |
| King | 797 to 880 | See where this foolishness takes you. |
| Remnant | 92 to 178 | The same wounds. The same silence. |
| Remnant | 189 to 252 | Every shame, every regret. |
| Remnant | 290 to 380 | I built a kingdom out of them. |
| Remnant | 400 to 482 | And you would call it foolish to stay. |
| Remnant | 497 to 580 | Where else would someone like us belong? |

### Task 1.2: The director and `playCutscene()`

- [x] New file `Game/cutscenes/CutsceneDirector.js`, one per scene, created in `startMainLoop()` and stored as `scene.cutscenes`. Methods: `play(id, { onComplete })`, `skip()`, `update(dt)`, `render()`, `destroy()`, and the getter `active`.
- [x] New file `Game/cutscenes/playCutscene.js`: `playCutscene(id, { onComplete } = {})` calls the director of the current scene. This is the only thing teammates import.
- **Rules:**
  - Returns `false` and does nothing if a cutscene is already playing.
  - `onComplete({ skipped })` runs exactly once, at the end or after a skip, while the screen is black. It doesn't run when the scene is left.
  - With `endsBlack` the screen stays black for the ending screen, until the scene is left. Without an `onComplete` it always fades back, so a console test never leaves a black screen.
- **In this phase every cutscene uses the short version:** fade to black, each line as text (its own length, or about 0.06 s per letter and at least 2 s), then fade back.
- **Clock:** a GSAP timeline inside `game.Cutscene.play()`, so pause and skip already work.
- **Events:** `cutscene:started` with `{ id, duration }` and `cutscene:ended` with `{ id, skipped }`.

### Task 1.3: The calls for GavMS's screen layer

- [x] New file `Game/ui/hud/CutsceneScreen.js`. The director talks to the screen only through these calls:

| Call | What it does |
| :--- | :--- |
| `open({ onSkip })` | Hides the HUD and slides the bars in. Calls `onSkip()` once when the skip key was held long enough |
| `close()` | Takes everything away and brings the HUD back |
| `setBlack(on, seconds)` | Fades to or from black. 0 is a hard cut |
| `showSubtitle(text, seconds)` | Shows one line. A new line replaces the old one |
| `update(dt)` | Every fixed step while open |
| `destroy()` | The scene is left |

- [x] Behind them, only a **plain stand-in**: the HUD hidden through a class on `document.body`, a black layer, and unstyled text at the bottom. No bars, no skip key, no hint. The header comment says that GavMS replaces the inside and keeps the calls.
- **Limits for the real one,** also in the header comment: bars of at most 5.5% of the screen height each (taller ones cut off heads, because the shots were framed for the full 16:9 picture), and subtitles stay visible on top of the black layer (the First Remnant's last line is spoken over black).

### Task 1.4: Main loop and console

- [x] In the update callback, after the menus and **before** the hitstop check: if `scene.cutscenes.active`, run only the director, `stepRuntimeEmitters()`, `updateLevelCulling()`, `updateShadowTarget()` and `arenaMemories.update()`, then return. Enemies, the player and the boss fight stay frozen.
- [x] In `_activeRenderCallback`: if active, call `render()` and return before the head look-ats and recoil.
- [x] `cleanupActiveLoop()` destroys the director.
- [x] In `DebugCommands.js`: `playCutscene("id")` and `skipCutscene()`. One line each.

### Task 1.5: Tell the team

- [x] Write the notes for the teammates in the handoff: `references/architecture_and_gotchas.md`, Section 12, "For the team". Don't edit the files in `../docs/Weekly Handoffs`.

### Checks

Run `npx vite build` after each task. Then, on the dev server:

1. `playCutscene("ending_ashen")`. The screen fades to black, its four lines appear one after another, and the game comes back.
2. During it, enemies stand still and the player can't move or attack.
3. `playCutscene("nonsense")`. A short fade and a warning in the console. Nothing is stuck.
4. `skipCutscene()` in the middle of one. It ends at once, and the HUD and controls come back.
5. Fast travel right after a cutscene. The new area loads normally, without a black screen.

**Review gate:** the user reviews it, then commits and merges it into `development` so GavMS can start.

---

## Phase 2: Both cutscenes with their real shots

**Status:** DONE

**Also read:** `tools/blender/build_character.py` (style of the existing Blender tools)

### Task 2.1: Export script

- [x] New file `tools/blender/export_cutscene.py`, run headless on a `.blend`. It must never save the `.blend`.
- **Arguments:** id, output folder, and one `actor=ARMATURE:path/to/model.glb` per character.
- **Writes `shots.json`:** `fps`, `start`, `end`, `shots: [{ frame, name, hfov, black }]`, `camera` and `actors.<name>.root` as flat arrays with 7 numbers per frame (position, then quaternion `x y z w`), and `actors.<name>.clipScale`.
- **Shots** come from the timeline markers that have a camera. `black` is true for `CAM_BLACK`. Read every camera and armature from the evaluated scene, frame by frame, because most are animated. Round positions to 4 decimals and rotations to 5.
- **Writes `<actor>.glb`:** the armature only, with its active action, sampled every frame. Mute the action's object-level curves first.
- **`clipScale`:** compare the bone rest positions in the exported file with those in the game's `.glb`. Stop with an error if the bones don't share one factor within 0.5%, or if a bone is missing. This catches a changed rig early.
- **Check:** the script prints 887 and 585 frames, and factors close to 0.33 and 0.3256.

### Task 2.2: Export the two files

- [x] Output to `public/cutscenes/king_intro/` (actors `king`, `player`) and `public/cutscenes/remnant_intro/` (actors `king`, `remnant`, `player`).
- [x] Put the exact commands in the script's header comment, so the user can run them again after changing a shot.
- **Check:** the `.blend` files' modified times haven't changed.

### Task 2.3: Shot data

- [x] Add to the two entries: `scene: "world"`, `folder`, `focus` (`[222.06, -51.5, -129]`), `actors` (`player`, and the forms of `final_boss`: `king` is the first, `remnant` the second), and `swap` for the Remnant intro (`{ frame: 346, hide: "king", show: "remnant" }`).

### Task 2.4: Playing the shots

- [x] The director plays the real shots when the entry has a `folder`, the scene matches, the files load and every actor exists. Otherwise it plays Phase 1's short version. The files load behind the opening fade, and `preload(id)` loads them earlier.
- **Order:** black (0.35 s), take over the actors, play, black (0.25 s), restore, `onComplete`, fade back (0.5 s).
- **Clock:** one linear tween over the length. `render()` turns its time into a frame and applies gotchas 3 and 4.
- **Taking over:** save the camera's `fov`, `near` and `far`; set `near` to 0.05; stop each actor's animations and overlays; add the clip (tracks filtered and scaled once, then cached on the model); set `frustumCulled = false`; set `game.hitstopTimer = 0`.
- **Restoring:** all of the above in one shared function, used by the end, a skip and `destroy()`.
- **Field of view:** keep the exported horizontal angle on screens narrower than 16:9, and the matching vertical angle on wider ones.
- **Black shots** call `setBlack(true, 0)` instead of moving the camera.
- [x] The main loop passes the director's `focus` to `updateShadowTarget()` while one plays (gotcha 6).

### Task 2.5: Test command

- [x] `finalArena()` in `DebugCommands.js`: in the world, moves the player just inside the arena (`[222.06, -52, -110]`, gotcha 2). If the scene has no `final_boss` yet, it first spawns him as the team checklist describes: at `BOSS_KING`, facing the entrance, with `fogGate: "FOG_GATE_G4"` and `autoStart: false`. Once GavMS has placed him, it only moves the player.

### Checks

Fast travel to "Guard Hall Rest (L05)" and run `finalArena()` first.

1. `playCutscene("king_intro")`. All six shots play in order, with hard cuts and no camera sliding between them.
2. In shot 3 the King's crown and red eye are visible, and the wall behind him is lit.
3. In the jump, he turns over the sword and lands without his feet sinking into the floor.
4. The subtitles match the table, and the HUD is gone.
5. `playCutscene("remnant_intro")`. The crown stays visible in the close-up from the side. At frame 346 the King is replaced by the First Remnant (sudden for now; the fog comes in Phase 4).
6. The last shot is black, with only the subtitle.
7. After each one everybody stands where they were, the player can walk, and the camera and HUD are back.
8. Make the window narrow, then wide. Nobody is cut off at the sides.
9. In the greybox, `playCutscene("king_intro")` plays the short version.

**Review gate:** the user watches both and compares them with Blender.

---

## Phase 3: Put them into the fight

**Status:** DONE

**Needs:** Hans-Maulana's fog gate fix, for check 1. It doesn't need GavMS's boss placement or screen layer; both slot in without changes here.

**Also read:** `BossEncounter.js` completely, `EnemyAI.playScripted()` and `_updateScripted()`, `Player.respawn()`

### Task 3.1: Seen only once

- [x] New file `Game/scripts/core/SeenCutscenes.js`, same shape as `BossProgress.js`: `hasSeen(id)`, `markSeen(id)`, `getSeenCutscenes()`, `setSeenCutscenes(ids)`. The last two are for GavMS's saving task. Only the boss fight checks it; `playCutscene()` always plays.
- [x] Mark it when it **starts**, so skipping counts too. Dev command `forgetCutscenes()` to test them again.

### Task 3.2: Boss data

- [x] In `final_boss.js` add `cutscene: "king_intro"` and `triggerRadius: 15` to `KING_INTRO`, and `cutscene: "remnant_intro"` to `KING_CHANGE`. Their clips and durations stay as the fallback for retries and the greybox.
- [x] `BossEncounter.spawn()` preloads the cutscenes its boss names, if they belong to the current scene. This works no matter who places the boss.

### Task 3.3: Entering the arena

- [x] In the dormant part of `BossEncounter.update()`: if the intro names a cutscene of this scene, start within `intro.triggerRadius`, also with `autoStart: false`. Everything else keeps today's rule. Retries start the same way, with the short intro.
- [x] In `start()`: if that cutscene hasn't been seen, play it instead of the clip. Keep the King in a `playScripted()` state without a clip until it ends, so nothing can hit or wake him. Send `boss:started` when it ends (Decision 6).
- [x] **In `onComplete`:** put the King and the player on the last exported positions with a shared `placeOnMark(character, position, yaw)` helper (gotcha 2), start both idle clips, put the camera behind the player facing the King (`smoothedPivot = null`, yaw set directly), then set the state to `fighting` and engage.
- Hitting him before the trigger still starts the fight at once, as now (`skipIntro`).

### Task 3.4: He kneels while he waits

- [x] While the King is dormant and the intro hasn't been seen, hold frame 0 of `king_intro` on his model: clip pose and body position, picture only. Add `hold(id, actor, model)` and `release(model)` to the director; its `render()` applies held poses even when nothing is playing, and the head look-at skips held characters.
- Without this he stands at his post facing the player, and visibly jumps into the kneel when the cutscene starts.

### Task 3.5: The Remnant intro

- [x] In `_beginIntermission()`: if the change has a cutscene that can play and hasn't been seen, play it with both forms and the player. The timer must not end the intermission; `onComplete` calls `_nextForm()`.
- [x] `spot` is the First Remnant's last exported position, not where the King stood. The player goes to their own mark, 8.9 m in front of him.
- [x] He already stands up in the cutscene, so skip `RISE` this time and start fighting.
- [x] `ArenaMemories`: the cutscene already drives them through `stream`. Check that they stay gone when the fight goes on afterwards.
- [x] If the player was locked on, lock onto the new form.

### Task 3.6: Edge cases

- [x] Leaving the scene, a player death in the same tick, and `reset()` during a fade must all end with input unlocked, the HUD back and no black screen.
- [x] A drink, roll, attack or two-handing in progress when the cutscene starts is cancelled cleanly. `startFogTraverse()` already does this; reuse its steps.

### Checks

Until GavMS has placed the boss, run `finalArena()` once first.

1. Walk through the fog gate from the corridor. The King kneels in the pool with his back to you.
2. After a few steps the intro plays, then the fight starts with the camera behind Orin and the King in front.
3. `damage("40%")`. The Memories stream into him, the Remnant intro plays, and the First Remnant attacks with a full health bar.
4. `skipCutscene()` in each one. The fight continues in the same places as after a full play.
5. Die, then walk back in. The King uses his short intro and the short change.
6. Two-hand a greatsword, drink, and reach 65% in the middle of a roll. Nothing stays stuck afterwards.
7. Fast travel to the greybox and fight "Boss Test: The King". It works as before.
8. Win the fight. The banner shows and the fog gate dissolves.

**Review gate:** the user plays the whole fight once with both cutscenes.

---

## Phase 4: Effects

**Status:** DONE

**Also read:** `Game/vfx/WaveCloud.js` and `ArenaMemories.js` (one draw call, moved in the vertex shader, premultiplied blending)

### Task 4.1: Effect tracks

- [x] The director reads `effects` from the data: tracks of `[frame, value]` pairs, and one-time events at a frame. It creates the effects while loading, so no shader compiles during the cutscene.

### Task 4.2: Black fog

- [x] New file `Game/vfx/BlackFog.js`: body fog, ground fog and small specks around a target, in one draw call, same smoke look as `ArenaMemories`. Colour and target are options, so Enduring Kingdom can use it later.
- **Timing from the Blender file:**

| Part | Frames and strength (1 is full) |
| :--- | :--- |
| Body | 40: 0, 125: 0.4, 184: 0.6, 185: 0.1 (camera is behind him), 245: 0.2, 282: 0.6, 302: 1, 362: 1, 412: 0 |
| Ground | 85: 0, 185: 0.15, 258: 0.5, 282: 0.8, 362: 1, 432: 0.5, 486: 0.3 |
| Specks | 1: 0, 85: 0.25, 185: 0.6, 282: 1, 412: 0.7, 486: 0.25 |

- **It must hide him completely from 302 to 362,** because the body is swapped at 346. Its edge drifts outward as it clears.

### Task 4.3: Pool water, splash and landing

- [x] New file `Game/vfx/ArenaPool.js`: the water of the final arena's pool (6 m radius around `INTERACT_T03_FINAL_CHOICE`, surface at the walking floor, -52.4). Dark blue, with the lamps reflecting in it, and ripples under the feet of the player and the boss.
- [x] `splash(position, strength)`: three rings that spread and a burst of drops.
- **Remnant intro:** frame 260, at `(221.93, -52.39, -126.48)`, where the blade lands.
- **King's intro:** frame 691, at his left foot (the one in the picture).

### Task 4.4: Camera shake

- [x] A short shake (0.25 s, about 3 cm) on both hits, added after the exported camera position.

### Task 4.5: Memories during the change

- [x] `ArenaMemories.stream`: a cutscene can drive how far the Memories have streamed in. They stream into the King from frame 92 to 350.

### Task 4.6: Handoff

- [x] Handoff Section 12 and the snapshot in `SKILL.md`: how it works, and how to export and add a cutscene.

### Checks

1. `playCutscene("remnant_intro")`. Dark fog gathers during his first line and covers him completely before he stands up.
2. The change of body at frame 346 can't be seen.
3. The fog clears and shows Orin's form as he raises his head.
4. The blade's splash and rings appear exactly when it touches the floor.
5. Skip in the middle of the fog. No smoke stays behind.
6. The frame rate stays about the same as in the fight (compare with the debug view, `]`).

**Review gate:** the user watches both again and plays the change once more in the fight.

---

## Risks

| Risk | Look at first |
| :--- | :--- |
| A character stands in the wrong place, or jumps back after the cutscene | Gotcha 2: `_prevPos`, `_currPos` and the rigid body |
| Input stays locked, or the HUD stays hidden | The shared restore function; every way out must reach it |
| Something breaks when GavMS's screen layer replaces the stand-in | The six calls in Task 1.3. Nothing else may touch the screen |
| Merge conflicts in `MainLoop.js` | All three open branches change it. Keep each edit there to a few lines and put the logic in the director |
| Poses look stretched or shrunken | `clipScale`, and whether `.scale` tracks were dropped |
| One wrong frame at a cut | Gotcha 4 |
| The First Remnant and the player end up too close to the wall after the change | Their marks are fixed; check the first leap from there |

## Clarifications

- **2026-12-24, the updated team checklist:** the screen layer and placing the bosses are GavMS's, with `autoStart: false`. The Lead starts the boss cutscenes. The first version of this plan did all of it, so it was changed.
- **2026-12-24, the user's go-ahead:** "For now I guess we'll just make the cutscene play in the game with the effects." So Phases 1, 2 and 4 were done together and Phase 3 waits. Notes for the team go into the `.agents` handoff. The pool water is ours, because it isn't in the sprint checklist.
- **2026-12-24, red instead of purple:** the user wants everything of the First Remnant in the red of his sword (`0xff1f1a`): the Memories he absorbs, his dark burst and the blast of his grab.
- **2026-12-24, the fog around him:** the user found it blurry. A realistic smoke texture was tried and turned down: it should look like the black clouds that trail behind the Memories. It now uses their formula, without a texture. No red outline: only black, and each cloud turns transparent as it ages.

## Deviations

- **More files than planned:** the director was split. `Shots.js` reads the exported file, `CutsceneActor.js` poses one character and gives it back, `CutsceneEffects.js` times the effects.
- **`finalArena()` travels by itself** and has the King placed while the world loads. A boss that is spawned later is never ticked by the engine, so his clips don't run.
- **`WaterSplash.js` became part of `ArenaPool.js`,** since the splash needs the water's ripples.
- **Fog timing:** it clears from frame 356 to 412, so Orin's form is visible when his line starts at 400. Most puffs leave early and a few linger, so he shows from the feet up and not all at once.
- **Jumps inside a shot:** the King's intro has a cut at frame 34 without a marker, and the King's body turns at 691. `Shots.js` finds such jumps by itself (over 1 m or 40 degrees in one frame) and doesn't smooth across them.
- **The King lands at frame 691,** not 688, so his splash and shake play there.
- **Rehearsal:** behind the black screen the first and last frame of every shot are drawn once. New materials load there and not in the middle of the jump. This makes the first black screen about a second long.
- **Errors in `onComplete` are caught** and shown in the console. Uncaught, they stop the engine's loop for good behind a black screen.

- **Preloading and the kneel start on the boss's first waiting tick,** not in `BossEncounter.spawn()`: the scene's director doesn't exist yet when a boss is placed.
- **`onComplete` also gets `marks`,** where the last frame leaves everyone. `cutscenes/placeOnMark.js` moves them there. A skip gives the same places.
- **1.5 s without attacks after a cutscene** (`CUTSCENE_GRACE`). Without it the First Remnant hit the player while the screen was still fading in.
- **The player's roll i-frames are cleared when a cutscene starts.** They stayed on when the change came in the middle of a roll.
- **Added at the user's request:** the King's sword doesn't glow until he becomes the First Remnant (`weapon.glow`, and `effects.glow` fades it in during his cutscene), the First Remnant is darker (`tint`), and thin dark clouds drift around both forms and trail behind them, with red sparks (`aura`, `vfx/CloudAura.js`).
- **`boss:intermission` has `duration: null`** when a cutscene shows the change. Nothing listens to it yet.

## Tested on 2026-12-24

On the dev server, in a hidden browser pane at 1152x648:

- Both cutscenes from start to end, all lines on their frames. Afterwards the player, both bosses, camera, HUD and input were exactly as before.
- Skipping in every stage, an unknown name, an ending with and without `onComplete`, one cutscene starting the next, an error in `onComplete`, leaving for another scene halfway, a dead player, and the greybox.
- 4:3 and 21:9 windows.
- One frame costs 5 to 11 ms on an RTX 3070.

**Phase 3, in the world arena and the greybox:**

- Walking in starts the intro at 15 m, `boss:started` comes after it, and the fight starts on the last frame's places. The same after a skip.
- The change with the player locked on, two-handing and mid-roll, and once while drinking. The lock moves to the First Remnant, and his health bar is full.
- Dying and coming back uses the short intro and the short change. Winning shows the banner and removes the gate.
- Hitting him while he kneels starts the fight at once, and he kneels again after a death. Resting and walking far away keep the kneel.
- Leaving the arena in the middle of the change. The greybox King works as before.

**Not tested:** walking in from the corridor, because the gate fix isn't merged here; a weak laptop, sound. In a visible pane the whole Remnant intro held 240 FPS, with its slowest frame at 6 ms.
