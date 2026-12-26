# Lift, Levers and Shortcuts Plan

- **Status:** DONE
- **Target:** the lift between L03 and L04 (Lever A), the shortcut gates S2 / S3 / G3 / S4 (Levers F / B / C / D), and the one-way door from L08 to L07
- **Written against:** `feat/lift-and-lever` at `41c96e5`
- **Issues file:** `.agents/issues/LIFT_AND_LEVERS_ISSUES.md` (create only when escalating)

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Console commands to jump to every spot | No | DONE |
| 2 | Models, made through BlenderMCP | No | DONE |
| 3 | Levers F, B, C, D and gates S2, S3, G3, S4 | No | DONE |
| 4 | One-way door L08 to L07 | No | DONE |
| 5 | Lift and Lever A | No | DONE |

Follow `.claude/CLAUDE.md`. Stop for review after every phase.

---

## Goal

The player will notice that:
- Four shortcuts start closed. Pulling the matching lever plays Orin's `PullLever` animation, and the gate opens for good.
- The door between L08 and L07 opens only from the L08 side. From L07 it says "Does not open from this side".
- Stepping onto the middle of the lift carries Orin 32 m down or up. Lever A calls it to the bottom.
- Opened shortcuts stay open after death, resting and fast travel. New Game closes them again.

## Non-goals

- `G1` (opens when Geron dies), `G4` and the fog gates.
- Saving to disk. There is no save system yet; Phase 1 only leaves a getter and setter for it.
- Navmesh, map GLBs and `markers.json`. Enemies still don't know about closed gates (known issue 2 in the handoff).
- New character animations. `PullLever` and `PushThrough` already exist in `Orin.glb`.

## Context

**Read first:** `Game/entities/FogGate.js` (closest existing pattern), `Game/scripts/core/BossProgress.js`, `Game/scripts/core/DebugCommands.js`, `Game/scripts/core/InteractionTarget.js`, `startMainLoop()` in `MainLoop.js`, `createWorldScene()` in `WorldScene.js`, and in `PlayerControls.js`: `update`, `startFogTraverse`, `_updateFogTraverse`, `endFogTraverse`, `applyPhysics`.

**Reuse:**

| Piece | Use |
| :--- | :--- |
| `scene.getMarker(name).position` | Every position below comes from a marker, except the L08 door and the S2 right hinge |
| `game.Assets.instantiate(url)` | Load a prop (materials are shared between copies) |
| `scene.addStaticObject()` / `scene.addObject()` | Fixed blockers / the moving platform. Both must run inside `createWorldScene()`, because bodies register when the scene is entered |
| `playSfx(name, { at, loop })`, `stopSfx(sound)` | `leverPull`, `gateOpen`, `gateSlam`, `doorOpen`, `doorLocked`, `doorUnlock`, `liftStart`, `liftLoop`, `liftStop` are already in `SOUND_BANK` |
| `screenBanner.showInteractionPrompt()` / `hideInteractionPrompt()`, `actionPrompt("interact")` | Prompts and short notices |

### Measured positions

Measured from the collider and visual GLBs. Heights are above the local floor. Yaw 0 faces +z. Every marker has `rotationY` 0 or 1.5708, which **isn't a usable facing**, so facings are set here.

| Gate | Marker | Opening | Notes |
| :--- | :--- | :--- | :--- |
| S2 | `GATE_S2` (153.38, -13.42, 56.62), the left hinge | x 153.38 to 158.03 (4.65 wide). Arch: circle of radius 2.34 centred 1.24 up, top at 3.58 | Double door, swings outward (+z) |
| S3 | `MARKER_GATE_S3` (242.76, -50.02, 36.96) | 3.08 wide along z, 4.5 high, flat ceiling | Portcullis. Rises above the tunnel ceiling, behind the L04 wall |
| G3 | `MARKER_GATE_G3` (231.49, -52, -38.21) | 4.40 wide along x, 4.5 high | Portcullis. Rises inside the portal wall (z -38.49 to -37.83, 0.66 thick) |
| S4 | `MARKER_GATE_S4` (216.69, -52, -24.33) | 3.48 wide along z, 4.5 high | Portcullis. Rises above the tunnel ceiling, behind the L06 wall |
| L08 door | **No marker.** Centre (258.37, -52.5, -58.5) | 3.24 wide along x. Arch: radius 1.62 centred about 2.4 up, top at about 4.0 | Double door, opens toward L07 (+z) |

`GATE_G3_RELATION_L07` and `S4_RELATION_L09` only describe links. They get no gate.

| Lever | Marker = pivot (x, z) | Facing yaw | Orin stands at (x, z) | Opens |
| :--- | :--- | :--- | :--- | :--- |
| A | `MARKER_LEVER_A` (234.34, 37.52) | 0 | (234.73, 36.82) | calls the lift down |
| B | `MARKER_LEVER_B` (255.80, -18.20) | 0 | (256.19, -18.90) | S3 |
| C | `MARKER_LEVER_C` (264.95, -34.45) | -π/2 | (265.65, -34.06) | G3 |
| D | `MARKER_LEVER_D` (218.27, -75.79) | π | (217.88, -75.09) | S4 |
| F | `LEVER_F` (153.07, 54.82), on the baked pedestal, whose top is 0.71 above the floor | 0 | (153.46, 54.33) | S2 |

`PullLever` lasts 2.6 s. The right hand is 0.39 m to Orin's right. It grips at (0.57 m forward, 1.07 m up), starts pulling at 1.05 s, and ends at (0.17 m forward, 0.81 m up) at 1.50 s. The stand points above and the arm lengths in Phase 2 are worked out from this. Use the standing point formula in code: `stand = pivot - forward * reach - right * 0.39`, where `forward = (sin yaw, cos yaw)`, `right = (-cos yaw, sin yaw)` and `reach` is 0.70 (floor lever) or 0.49 (pedestal lever).

**Lift:** centre (235.69, 40.87), platform top at -17.92 (L03) and -50 (L04). The shaft is 4.6 × 4.6 m inside, with walls from L03's floor down to -44.45. Below that the L04 room is open. Players enter from the north (-z) at both levels. L04's pit has **no collider**, so falling in means falling out of the world. L03 has a 0.56 m curb on three sides, which has **no collider** either.

### Gotchas

- `findNearestInteractable()` ignores height, and the map is stacked. Copy `FogGate.refreshNearest()`: move `position` far away when the player is more than 2.5 m above or below.
- `getLedgePush()` and the camera raycast would hit an invisible blocker. Give lift barriers the `camera_ignore` tag. Gates and doors should block the camera, so they don't get it.
- Switch a blocker with `collider.setEnabled()`, as `Enemy._setColliderEnabled()` does, not with `setCanCollide()`: a sensor is still hit by raycasts. `collider` is null until the scene is entered, so keep the wanted state and apply it in `update()`.
- New Game loads `greybox`. The world is only reached by fast travel or a console command.
- `lowerVisualRoot` is hidden above y -18 and `surfaceVisualRoot` below y -30. Add these props to `scene.root`, not to those groups.

## Engine changes

None. `kinematicPosition` bodies, `setEnabled()` and static bodies already cover everything. If a task seems to need one, stop and ask.

---

## Phase 1: Console commands for testing

**Status:** DONE
**Also read:** `BossArenas.js`, `resetProgress()` and the spawn part of `startMainLoop()`

### Task 1.1: Remember what is open
- [x] New `Game/scripts/core/Mechanisms.js`, module state like `BossProgress.js`: `isOpened(id)`, `markOpened(id)`, `getOpened()`, `setOpened(ids)`. Ids: `GATE_S2`, `GATE_S3`, `GATE_G3`, `GATE_S4`, `DOOR_L08_L07`.
- [x] Call `setOpened([])` in `resetProgress()`.

**Why:** module state survives fast travel and death without touching `prevSnapshot`.

### Task 1.2: `goTo()`
- [x] New `Game/data/debugSpots.js`, a table of `{ position, yaw }`:

| Name | Position | Yaw |
| :--- | :--- | :--- |
| `liftTop` | 235.69, -17.92, 34 | 0 |
| `liftBottom` (Lever A) | 235.69, -50, 33 | 0 |
| `leverF` (and gate S2) | 155.7, -13.42, 50 | 0 |
| `s2Outside` | 155.7, -13.42, 60 | π |
| `leverB` | 257, -52.5, -21 | 0 |
| `gateS3` | 239.5, -50, 36.96 | π/2 |
| `s3Inside` | 245.5, -50.3, 36.96 | -π/2 |
| `leverC` | 264.5, -52.5, -30 | π |
| `gateG3` | 231.49, -52, -34 | π |
| `leverD` | 219.5, -51.5, -72.5 | π |
| `gateS4` | 220.5, -52, -24.33 | -π/2 |
| `doorL08` | 258.37, -52.5, -61.5 | 0 |
| `doorL07` | 258.37, -52.5, -55 | π |

- [x] In `installDebugCommands()`, add `goTo(name)`. With no name or a wrong one, return the list. In the world, move the player there (+0.25 y), zero `verticalVelocity` and `knockback`, set `facingYaw` and the model rotation, clear the lock-on, set `cameraController.smoothedPivot = null` and call `resetBehindTarget()`. In any other scene, call `travel("world", { goTo: name })`. Refuse while the player is dead or `isTitleOpen()`.
- [x] In `startMainLoop()`, `options.goTo` sets `spawnPos`, and the facing is applied where the boss `gate` facing is.

### Task 1.3: `openAll()` and `closeAll()`
- [x] `openAll()` marks all five ids, `closeAll()` clears them. Both then reload the world with `travel("world", { goTo })` at the spot nearest the player, or `liftTop` from another scene. `mechanisms()` returns the opened ids.

### Checks
1. `npx vite build` passes.
2. `npm run dev`, New Game, open the console (F12), `goTo()`: the list appears.
3. `goTo("leverF")` from the greybox loads the world in the postern alley, facing the arch.
4. Try each other name: Orin stands on the floor and faces the opening or lever. Enemies near `gateG3`, `leverD` and `doorL08` attack, so run `god()` first.

---

## Phase 2: Models

**Status:** DONE
**Tool:** BlenderMCP (`execute_blender_code`, `look`). The user allowed Blender work for this plan. Blender 5.3.1 was reachable on 2026-12-26, with an unsaved default scene.

**Before starting:** ask the user whether the open Blender file may be replaced. If not, work in a new Blender scene and leave theirs alone.

### Rules for every model
- Output: `public/models/props/<name>.glb`. Source: `public/models/props/mechanisms.blend`, one collection per model.
- Metres, +Y up on export, transforms applied, no Draco, no lights or cameras. Under 5k triangles each.
- In Blender, model the front toward -Y, which exports as +Z.
- Plain Principled materials using the map's own values, so they match without textures:

| Material | Base colour (linear) | Metallic | Roughness |
| :--- | :--- | :--- | :--- |
| `Wrought_Iron` | 0.034, 0.038, 0.041 | 0.8 | 0.44 |
| `Dark_Wood` | 0.048, 0.030, 0.021 | 0 | 0.82 |
| `Oak` | 0.138, 0.070, 0.045 | 0 | 0.84 |
| `Brass` | 0.479, 0.305, 0.093 | 0.45 | 0.45 |
| `Cut_Stone` | 0.039, 0.043, 0.054 | 0 | 0.80 |

- Bevel visible edges slightly. The Lower Kingdom is dark, so silhouettes and brass accents matter more than detail.

### Tasks

Named nodes are what the code moves, so keep the names and origins exact.

- [x] **2.1 `lever_floor.glb`:** `Base` (stone foot with an iron housing, origin on the floor under the pivot) and `Arm` (origin at the pivot, 0.44 up). The grip's centre is 0.64 from the pivot. In the export pose the arm points straight up.
- [x] **2.2 `lever_pedestal.glb`:** the same nodes for Lever F, without a stone foot. `Base` is a small housing whose origin sits on the pedestal top, with the pivot 0.04 above it. Grip 0.33 from the pivot. Footprint at most 0.45 × 0.40.
- [x] **2.3 `gate_s3.glb` (3.04 wide), `gate_g3.glb` (4.36), `gate_s4.glb` (3.44):** one Blender function that builds a portcullis of a given width, so bars keep the same thickness and spacing. 4.45 high, at most 0.16 thick, spikes at the bottom, brass studs on the crossings. One node, `Gate`, origin at the bottom centre, width along X.
- [x] **2.4 `door_postern.glb`:** nodes `LeafL` and `LeafR`, oak planks with iron straps and ring handles, about 0.12 thick. Origin at the bottom of each hinge edge. Together they fill the S2 arch with a 0.03 gap to the stone.
- [x] **2.5 `door_sealed.glb`:** the same nodes for the L08 arch, in dark wood and iron. **Put a heavy bar and brass seal on the L08 side only (local -Z)**, so the L07 side looks shut.
- [x] **2.6 `lift_platform.glb`:** node `Platform`, 4.52 × 4.52, 0.35 thick, origin at the centre of the top surface. Wood deck, iron frame, corner rings. Node `Plate`: a brass-rimmed pressure plate of 0.7 radius that stands 0.03 proud. Node `Cable`: 4 thin cables at the corners, exactly 1 m tall from the origin up, so the code can stretch it on Y.
- [x] **2.7 `lift_barrier.glb`:** node `Barrier`, an iron railing 4.6 wide, 1.1 high, at most 0.12 thick, origin at the bottom centre.

### Checks
1. Look at each model from the front, side and three-quarter view with `look`.
2. Re-import each GLB into an empty scene and print node names, origins and bounding boxes. They match the numbers above.
3. The user looks over the renders before Phase 3.

---

## Phase 3: Levers and gates

**Status:** DONE
**Also read:** `updateStates`, `syncAnimation` in `PlayerControls.js`; `syncHandProps()` around line 237 and `kill()` in `Player.js`; `SceneCleanup.js`

### Task 3.1: One scripted player action
- [x] Add `PLAYER_STATES.MECHANISM`. Add it everywhere `FOG_TRAVERSE` is listed: hands-free in `syncHandProps()`, the early returns in `updateStates()` and `syncAnimation()`, and `anchored` in `applyPhysics()`.
- [x] `PlayerControls.startMechanism({ clip, stand, yaw, duration, events })`. Returns `false` if `!canAct()` or block-stunned. Same reset steps as `startFogTraverse()`, i-frames included. `events` is a list of `{ time, run }`.
- [x] `_updateMechanism(dt)`, called from `update()` like the fog branch: ease x/z to `stand` and turn to `yaw` over the first 0.3 s, run each event once, end at `duration`. Keep y from gravity through `applyPhysics()`.
- [x] `endMechanism()`, also called where `endFogTraverse()` is (death, respawn). Events not reached yet never run.

**Why:** levers and the door both need it, and a fight nearby must not interrupt halfway.

### Task 3.2: `Game/entities/Lever.js`
- [x] Constructor `(scene, { id, position, yaw, url, reach, pivotHeight, canPull, onPull })`. Places the model, exposes `position` and `interactRadius` 1.4, and `refreshNearest(playerPos)`.
- [x] The interaction point is the stand point, not the pivot, so the prompt appears where Orin will stand.
- [x] `update(dt, player, screenBanner, isTarget)`: prompt `Pull the lever` when `isTarget && canPull()` and the usual FogGate conditions hold. Interact calls `startMechanism` with `PullLever`, 2.6 s. Event at 1.05 s: `leverPull` sound and start the arm. Event at 1.5 s: `onPull()`.
- [x] The arm rotates about the pivot, leaning toward Orin: from 12° toward Orin to 55° (floor), or from 13° **away** from Orin to 80° toward (pedestal), over 0.45 s. Toward Orin is a negative `Arm.rotation.x`. Tested in Phase 2: the hand stays within 1 cm of the grip at both ends. A lever whose gate is already open starts pulled.
- [x] A slim blocker (0.3 × 1.0 × 0.3) for floor levers, tagged `camera_ignore`. None for F.

### Task 3.3: `Game/entities/ShortcutGate.js`
- [x] Constructor `(scene, { id, url, position, yaw, width, height, kind })`, `kind` is `"portcullis"` or `"doors"`. If `isOpened(id)`, it is built open and no blocker is made.
- [x] An invisible box blocker, 0.3 thick, tagged `gate`. Removed the way `FogGate._removeCollider()` does.
- [x] `open()`: calls `markOpened(id)` at once, so dying during the animation still counts. Portcullis: rises 3.9 m in 3 s, leaving about 0.6 m of spikes showing, blocker gone at 60%. Doors: swing 88° in 2 s, blocker gone at 35%. Sounds `gateOpen` / `doorOpen` at the start; `gateSlam` when a portcullis stops.
- [x] Doors open away from the player in both uses (local +Z), so nobody is pushed.

### Task 3.4: `Game/scenes/WorldMechanisms.js`
- [x] `createWorldMechanisms(scene)` (async) builds everything from a data table and returns `{ interactables, update(dt, player, screenBanner, target), destroy() }`. Call it in `createWorldScene()` after the map bundles and store it as `scene.mechanisms`.
- [x] Build levers F, B, C, D and gates S2, S3, G3, S4 from the tables above. Read positions from markers; the table holds only yaw, sizes and links.
- [x] It owns one short notice line (3 s) through `showInteractionPrompt()`. Lever C shows "A gate has opened somewhere". The other levers show nothing. The notice gives way to any real prompt and hides only itself.
- [x] `MainLoop`: call `refreshNearest()` on `scene.mechanisms?.interactables`, add them to the `findNearestInteractable()` list, then call `scene.mechanisms?.update(...)` next to the fog gates.
- [x] `SceneCleanup`: `scene.mechanisms?.destroy()`.

### Checks
1. `npx vite build` passes.
2. `goTo("leverF")`: the postern is shut and solid. Pull the lever: Orin's hand meets the handle, the arm follows it, the doors swing outward, and he can walk out.
3. `goTo("gateS3")`, `goTo("gateG3")`, `goTo("gateS4")`: closed, no gap beside or above, and neither Orin nor the camera passes through.
4. `goTo("leverC")`, pull it: the notice appears. `goTo("gateG3")`: open, and you can walk through to L08.
5. The same for `leverB` with `gateS3`, and `leverD` with `gateS4`.
6. Raised gates don't show above any wall in L04 or L06.
7. Get hit while pulling Lever D: no damage, and the pull finishes.
8. Die, then fast travel to the greybox and back: opened gates stay open and their levers stay pulled. Quit to the title and start a New Game: all closed.
9. No lever prompt appears from the floor above or below.

---

## Phase 4: One-way door L08 to L07

**Status:** DONE

- [x] **4.1** Add `DOOR_L08_L07` to `WorldMechanisms.js`: a `ShortcutGate` of kind `"doors"` at the measured centre. The position is written in the table with a comment, because no marker exists.
- [x] **4.2** New `Game/entities/OneWayDoor.js` for the interaction: `position` is the closest point on the door, like `FogGate.closestPoint()`, radius 1.6, gone once open.
  - From L08 (player z below the door's z): prompt `Open the door`. Calls `startMechanism` with `PushThrough`, 1.2 s, standing 0.75 m from the door. At 0.65 s: `doorUnlock`, then `open()`.
  - From L07: prompt `Open the door`. Pressing it plays `doorLocked` and shows "Does not open from this side". No animation.

**Why:** `PushThrough` reaches the door by 0.6 s. Ending at 1.2 s, before the walking part, keeps Orin from walking on the spot.

### Checks
1. `npx vite build` passes.
2. `goTo("doorL07")`: interacting gives the message and sound, and the door stays shut.
3. `goTo("doorL08")` with `god()`: the door opens away from Orin and he can walk to L07.
4. `goTo("doorL07")` again: open from this side too.
5. Death and fast travel keep it open. New Game closes it.

---

## Phase 5: Lift and Lever A

**Status:** DONE
**Also read:** `LostMemories.js` (`SafeSpotTracker`), and `Physics.update()` in `Engine/Core/Physics.js` (read only)

### Task 5.1: `Game/entities/Lift.js`
- [x] The platform is a `PhysicalObject` with `bodyType = "kinematicPosition"` and a box collider (half extents 2.28 × 0.2 × 2.28, offset so its top is at the origin), added with `scene.addObject()`.
- [x] States: `TOP`, `BOTTOM`, `MOVING`. A new scene always starts at `TOP`.
- [x] Motion: 4 m/s with 2 m/s² acceleration and braking, about 10 s in total. Compute height from elapsed time, so it stops exactly on the marker height.
- [x] Stretch `Cable` on Y each tick from the platform up to y -11.5, where the baked hoist chains end.
- [x] **Start:** when docked and the player is grounded within 0.7 m of the centre, wait 0.5 s, then leave. After a ride, the player must step off the plate once before it works again.
- [x] **Return by itself:** when docked at `BOTTOM` and the player is above y -30, go up after 3 s.

**Why the last rule:** Lever A exists only at the bottom. Without it, a player who takes the lift down and dies before resting at L05 respawns in the city and can never get down again.

### Task 5.2: Carry the player
- [x] Call `lift.update(dt, player)` in `MainLoop` **directly after** `player.controls.update(dt)`. If the player is aboard, add the platform's movement this tick to the player's y with `model.setPosition()`.
- [x] While moving, clamp the player's x/z to 1.85 m from the centre. Below y -44.45 there are no shaft walls, so Orin could otherwise walk off in mid-air.
- [x] "Aboard" is decided once at the start: inside the platform's square, with feet within 0.5 m of its top. Someone who isn't aboard is never moved.

**Why:** the character controller doesn't follow moving ground. Moving both by the same amount in the same tick keeps them exactly together, with no engine change.

### Task 5.3: Barriers
- [x] **L04:** 4 barriers around the pit, 2.42 m from the centre, up whenever the lift isn't docked at `BOTTOM`.
- [x] **L03:** 1 barrier on the north side, up whenever the lift isn't docked at `TOP`. The other three sides get permanent invisible blockers along the curb.
- [x] Each has the `lift_barrier.glb` model, which slides 1.15 m into the floor in 0.6 s, and a 2.2 m high blocker tagged `camera_ignore`.
- [x] The lift leaves empty only when the player is more than 3.5 m from the centre or on the other level, so a barrier never rises inside Orin.

### Task 5.4: Lever A
- [x] A `Lever` whose `canPull()` is true only while the lift is docked at `TOP`. `onPull` sends it down. The arm goes back up after 1.5 s.

### Task 5.5: Sound and lost memories
- [x] `liftStart`, looped `liftLoop` and `liftStop`. Move the loop's `position.y` with the platform. `playSfx()` can return `null`. Stop the loop in `destroy()`.
- [x] `SafeSpotTracker.update()` skips samples while the player is on the platform or it is moving. Otherwise the lost memories could end up floating in the shaft.

### Checks
1. `npx vite build` passes.
2. `goTo("liftTop")`: the platform is flush with the floor. Step on the plate: it goes down and stops level with L04. Orin stays idle, never falls, and doesn't jitter.
3. Walk, roll and attack during the ride: he can't leave the platform.
4. Step off and on again: it goes back up. Standing still after arriving doesn't start it.
5. `goTo("liftBottom")` with the lift at the top: the railings are up and the pit can't be entered. Pull Lever A: the lift arrives, the railings sink, and riding up works.
6. Ride down, then `goTo("liftTop")`: the hole is closed off, and the lift comes back up by itself.
7. Die on the lift: the memories appear on solid ground.
8. Ride both ways and watch the camera: it doesn't pass through the platform or lose Orin.
9. Fast travel away during a ride: the loop sound stops.

---

## Risks

- **Riding the lift:** if Orin flickers into `FALL`, check the call order in 5.2 first, then the collider's top offset.
- **The view during a ride:** the upper map disappears at y -30 and the lower one appears at y -18. The shaft is dark, so this should be hidden. If it isn't, change the two limits in `updateLevelCulling()` after asking the user.
- **Arched doors:** the top corners swing into the stone arch. It should look like they vanish into the wall. If it is visible, reduce the opening angle.
- **Lever C is tight:** the stand point is about 1 m from the alcove furniture. If the camera ends up in the shelf, move the stand point, not the marker.
- **Enemies:** they don't know about closed gates and may push against G3. This is known issue 2, not part of this plan.

## Assumptions (not verified)

- The 3 s, 0.5 s and 4 m/s values are first guesses for the user to tune in game.
- `PushThrough` cut at 1.2 s blends cleanly into idle.
- The hoist chains baked into L03 don't touch the 4.52 m platform. Check in Phase 5.

## Clarifications

- **Input (user, 2026-12-26):** levers are pulled with E, or the confirm button on a controller. That is the existing `interact` action (`e` / `A`), so no new binding is needed.
- **Lever C:** it stands on the floor behind the collapsed shelf, not on a wall. Its marker is at floor height and the nearest wall is more than 3 m away. A, B, C and D use `lever_floor.glb`; only F uses `lever_pedestal.glb`.

## Deviations

- **1.2:** `goTo()` uses the existing `snapBehindTarget()` instead of `resetBehindTarget()`, so the camera is behind Orin at once. It also updates the model's `_prevPos` / `_currPos` snapshots, because the engine restores them before each tick and would undo a move made from the console.
- **1.2, 1.3:** the commands also refuse during a cutscene.
- **Phase 2, check 2:** the node names, origins and bounds were read straight from the exported GLB files instead of re-importing them into Blender. The models were also placed temporarily in the running game to check the fit.
- **3.2:** the pedestal lever's start angle leans away from Orin. The plan had the sign wrong, which left his hand 15 cm off.
- **3.2, 3.3:** `Lever` and `ShortcutGate` are made with an async `create(scene, options)`, because the model has to load first. The lever takes a `type` (`floor` or `pedestal`) instead of separate `url`, `reach` and `pivotHeight`.
- **3.2:** a lever can't be pulled from behind, since Orin would be moved through it. If a pull is cut short before the gate opens, the arm goes back up.
- **3.2:** the arm's timing curve was measured from the hand in `PullLever` (`progress ** 1.4`, then smoothstep). The hand stays within 6 cm of the grip during the pull.
- **3.3:** removing a blocker is shared in the new `Game/scripts/core/removeStaticObject.js`. `FogGate` keeps its own copy.
- **3.4:** `ScreenBanner` has a new `promptText` getter, so the notice can give way to a real prompt. `CutsceneDirector.settlePlayer()` and `goTo()` also end a pull.
- **4.2:** Orin stands 0.95 m from the door instead of 0.75, because the bar and seal stand out about 0.2 m and his palm sank into them.
- **4.2:** "Does not open from this side" replaces the prompt for 2.5 s, or until the player walks away, and is shown by `OneWayDoor` itself. The notice line from 3.4 would be hidden by the door's own prompt.
- **5.1, 5.2:** Rapier froze Orin on the flat platform when rounding put him a hair inside the character controller's 0.02 offset. `Lift._keepFootGap()` keeps him 0.0205 above it.
- **5.2:** while riding, Orin is set on the platform's surface each tick instead of getting its movement added. Pushing against the shaft wall otherwise lifted him up to 15 cm.
- **5.2:** `MainLoop` calls `scene.mechanisms.updateLift()`, not the lift itself.
- **5.4:** `Lever` has a new option `springsBackAfter`. Lever A uses 1.5 s.
- **5.2, added after the user's review:** enemies on the platform now ride along, because they clipped through it. `Lift.carryEnemies()` runs right after the enemies' update in `MainLoop`, places them on the surface, and moves bodies and loot orbs too. Enemies standing where a railing rises are eased out of it.
