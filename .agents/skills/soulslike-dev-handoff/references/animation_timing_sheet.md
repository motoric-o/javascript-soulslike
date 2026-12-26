# Animation Timing Sheet and Clip Guide

The hit frames of every enemy and boss clip, and the rules for making a new one. It replaces `ANIMATIONS_PLAN.md` and `ANIMATION_POSES_PLAN.md`, whose clips are all made and in the game. Their pose sheets are still in git history.

- **Changing when an attack hits?** Read "Timing sheet".
- **Making a clip?** Read "Making a clip", and `blender-soulslike-animation/SKILL.md` for the rig and the style.
- **Finished a clip?** Add its row to the timing sheet.

---

## Timing sheet

Frames are at 30 fps, counted from 0, read from the finished clip in Blender.

| Column | Meaning | Becomes (frame ÷ 30) |
| :--- | :--- | :--- |
| Length | Last frame | `stateDuration`, often cut shorter |
| Hit | First and last frame where the weapon is dangerous | `activeStart`, `activeEnd`, or `hitWindows` for several hits |
| Chain | First frame where the next move may take over | `comboWindowStart` |
| Step | First and last frame where the body travels forward | `lungeStart`, `lungeDuration` |
| Reach | From his centre to the tip at full extension | A first guess for `maxRange`. Trust the game over this number |
| Hold | Frame where the drift starts, only for held attacks | `hold.at` |

These are the clips' own numbers. The movesets were tuned in the game afterwards (`windupSpeed`, `swing`, `hold`), so **the moveset file is right where the two differ**.

**One frame of delay:** the baked clip keeps an extra frame at its start, so frame `f` of the sheet shows at `(f + 1) ÷ 30` seconds. The movesets use `f ÷ 30`. The 0.03 s only matters for two hits very close together. (Checked in the game for Geron and the First Remnant, December 25, 2026.)

### Bandit

| Clip | Length | Hit | Chain | Step | Reach | Hold |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `BanditCombo1Seq1` | 36 | 12–14 | 18 | 9–12 | 0.92 | no |
| `BanditCombo1Seq2` | 32 | 5–7 | 11 | 3–5 | 1.06 | no |
| `BanditCombo1Seq3` | 44 | 5–8 | none | 2–5 | 1.46 | no |
| `BanditCombo2Seq1` | 46 | 15–18 | 21 | 7–14 | 1.46 | no |
| `BanditCombo2Seq2` | 38 | 5–7 | none | none | 1.09 | no |
| `BanditCombo3Seq1` | 42 | 12–15 | 20 | 7–11 | 0.73 (shoulder) | no |
| `BanditCombo3Seq2` | 48 | 18–20 | none | 15–18 | 1.11 | no |

### Guard Knight and veteran

| Clip | Length | Hit | Chain | Step | Reach | Hold |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `GuardCombo1Seq1` | 53 | 15–18 | 23 | 13–18 | 1.86 | no |
| `GuardCombo1Seq2` | 52 | 14–18 | 22 | 12–17 | 1.73 | no |
| `GuardCombo1Seq3` | 54 | 15–18 | none | 13–18 | 2.21 | no |
| `GuardCombo2Seq1` | 60 | 19–22 | 28 | 4–18 | 2.29 | no |
| `GuardCombo2Seq2` | 52 | 14–17 | none | 8–13 | 1.87 | no |
| `GuardCombo3Seq1` | 54 | 14–19 | none | none | 1.74 | no |
| `GuardCombo4Seq1` | 78 | 30–32 | none | 27–31 | 2.05 | no |

### Greatsword elite

| Clip | Length | Hit | Chain | Step | Reach | Hold |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `GreatswordEliteCombo1Seq1` | 76 | 24–29 | 34 | 18–23 | 2.49 | no |
| `GreatswordEliteCombo1Seq2` | 70 | 18–23 | 28 | 13–17 | 2.47 | 6 |
| `GreatswordEliteCombo1Seq3` | 74 | 24–27 | none | 19–23 | 2.63 | 12 |
| `GreatswordEliteCombo2Seq1` | 70 | 24–27 | 34 | 4–22 | 2.77 | no |
| `GreatswordEliteCombo2Seq2` | 66 | 18–23 | none | 13–17 | 2.49 | 6 |
| `GreatswordEliteCombo3Seq1` | 80 | 30–33 | 45 | 25–29 | 2.63 | 18 |
| `GreatswordEliteCombo3Seq2` | 66 | 16–19 | none | 11–15 | 2.49 | no |
| `GreatswordEliteCombo4Seq1` | 46 | 17–20 | none | 13–15 | 0.97 (pommel) | no |

### Remnant

| Clip | Length | Hit | Chain | Step | Reach | Hold |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `RemnantCombo1Seq1` | 36 | 14–16 | 19 | 10–14 | 1.02 | no |
| `RemnantCombo1Seq2` | 34 | 5–7 | 13 | 2–5 | 1.04 | no |
| `RemnantCombo1Seq3` | 54 | 20–23 | none | 16–20 | 1.10 | no |
| `RemnantCombo2Seq1` | 64 | 24–26 | 32 | 16–26 | 0.99 | no |
| `RemnantCombo2Seq2` | 64 | 14–17 | none | 13–18 | 0.91 | no |
| `RemnantCombo3Seq1` | 44 | 15–17 | 23 | 4–14 | 0.96 | no |
| `RemnantCombo3Seq2` | 42 | 14–17 | none | 10–13 | 1.00 | no |
| `RemnantCombo4Seq1` | 52 | 14–24 | none | none | 0.92 | no |

### Geron

| Clip | Length | Hit | Chain | Step | Reach | Hold |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `GeronCombo1Seq1` | 54 | 20–23 | 29 | 15–19 | 8.7 (4.1 m) | no |
| `GeronCombo1Seq2` | 72 | 20–26 | 32 | 15–22 | 8.4 (3.9 m) | no |
| `GeronCombo1Seq3` | 80 | 25–27 | none | none | 8.9 (4.2 m) | 15 |
| `GeronCombo2Seq1` | 80 | 29–33 | none | 4–28 | 9.8 (4.6 m) | no |
| `GeronCombo3Seq1` | 64 | 20–27 | none | none | 8.0 (3.8 m) | no |
| `GeronCombo4Seq1` | 56 | 21–24 | none | 17–22 | 5.1 (2.4 m, butt) | no |
| `GeronSlam` | 100 | 31–34 | none | 27–29 | 9.0 (4.2 m) | 21 |
| `GeronFlurry` | 84 | 14–16, 24–26, 47–50 | none (stop at 21/31) | 13–15, 46–50 | 9.2 (4.3 m) | no |
| `GeronSpin` | 78 | 24–39 (across his front at 26 and 36) | none | none | 8.2 (3.8 m) | no |
| `GeronGrab` | 66 | 30–36 (catch) | none | 24–28 | 2.9 (1.35 m, L hand) | no |
| `GeronSpinSweep` | 81 | 22–27 (across his front at 24) | 45 | 3–21 | 7.9 (3.7 m) | no |
| `GeronTearThrust` | 54 | 20–23 | 29 | 15–19 | 8.8 (4.1 m) | no |
| `GeronWarning` | 64 | none | 38 | none | none | no |
| `GeronTwinCleave` | 88 | 20–24, 35–38 | 52 | none | 8.3 (3.9 m) | no |
| `GeronQuickChop` | 80 | 25–27 | none | none | 8.9 (4.2 m) | 15 |

- Reach is how far the halberd's tip gets from his middle, in Blender units on his own rig, then in metres at 0.47 m per unit. Measured with the halberd at the size it has in the game (December 25, 2026).
- **In the game since December 27, 2026, but the timings aren't:** `Geron.glb` has the clips of `Geron.blend`, while `movesets/geron.js` still has the numbers for the old ones (the user wants to adjust them later). To move: `GeronGrab` catch 1.0–1.2 s (now 0.8–1.0, so it misses a player who stands still), lunge at 0.8 s (now 0.533) and `stateDuration` about 2.2; `GeronFlurry` third hit 47–50 (now 34–37), its second lunge and `stateDuration`; and check `GeronSpin`, `GeronSlam` (130 frames), `GeronWalk` (48) and `GeronIntro` (96), which are longer than before. `GeronQuickChop`, `GeronSpinSweep`, `GeronTearThrust`, `GeronTwinCleave` and `GeronWarning` are in `Geron.fbx` but not in `character.json`: `BOSS_COMBOS_PLAN.md` adds them.
- `GeronWarning`: the butt hits the floor at 18, and he stands upright until 28.
- `GeronSpinSweep` 45 and `GeronTwinCleave` 52 are the pose of `GeronQuickChop` 12. Its feet stay planted until 52.
- `GeronSpin` is two sweeps from his left to his right with a full turn between them. The game's window for it (0.8–1.5 s) covers both.
- `GeronTearThrust` starts on `GeronSlam` 75 and is `GeronCombo1Seq1` from 14 on, so its hits, step and chain are the same frames as in that clip. `GeronSpinSweep` starts on `GeronCombo1Seq1` 29. `BOSS_COMBOS_PLAN.md` still has the older numbers of both.
- `GeronTwinCleave` starts from `GeronIdle` 0 and winds up like `GeronCombo3Seq1` (coiled at 18). As a follow-up it can start inside the clip at about 12, already coiled to his left.
- `GeronFlurry` can also be stopped at frame 21 or 31, after its first or second thrust.
- Other clips: `GeronIdle` 60 (loop), `GeronWalk` 40 (loop), `GeronIntro` 75, `GeronPhase` 60 (butt hits the floor at 18, roar 24–42), `GeronGrabHit` 90 (squeeze at 12, slam at 60).
- `GeronGrabVictim` (90) is Orin's half of the grab. He stands **1.35 m** in front of Geron. The King is bigger, so his hand reaches about 0.2 m past Orin's neck at that distance: about 1.55 m should fit him (calculated, not tried in the game).

### First Remnant and the King

| Clip | Length | Hit | Chain | Step | Reach | Hold |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `FirstRemnantCombo1Seq2` | 60 | 13–17 | 22 | none | 7.47 (4.0 m) | no |
| `FirstRemnantCombo1Seq3` | 85 | 43–44 | none | 14–40 | 7.80 (4.2 m) | 25 |
| `FirstRemnantCombo1Seq3Quick` | 76 | 34–35 | none | 14–31 | 7.80 (4.2 m) | no |
| `FirstRemnantCombo1Seq3Far` | 66 | 19–21 | none | 8–17 | 7.23 (4.46 m) | no |
| `FirstRemnantCombo2Seq1` | 70 | 27–31 | 37 | 6–25 | 7.42 (4.58 m) | no |
| `FirstRemnantCombo2Seq2` | 80 | 14–19 | none | none | 7.34 (4.53 m) | no |
| `FirstRemnantCombo3Seq1` | 76 | 23–30 | 34 | 17–24 | 7.35 (4.54 m) | no |
| `FirstRemnantCombo3Seq2` | 70 | 18–25 | none | 13–19 | 6.92 (4.27 m) | 7 |
| `FirstRemnantCombo4Seq1` | 90 | 28–30 | none | 24–27 | 7.27 (4.49 m) | 18 |
| `FirstRemnantTurnSweep` | 70 | 18–35 | none | none | 7.46 (4.61 m) | no |
| `FirstRemnantRollSlash` | 66 | 20–27 | 30 | 15–22 | 7.39 (4.0 m) | no |
| `FirstRemnantBurst` | 110 | 36–39 (ring) | none | none | 6.98 (4.31 m) | 24 |
| `FirstRemnantGrab` | 131 | 82–86 (catch) | none | 10–80 | 8.15 (5.03 m, tip) | no |
| `FirstRemnantStanceLeap` | 84 | 28–33 | 40 | 16–28 | 7.05 (3.8 m) | 12 |
| `FirstRemnantDoubleSpin` | 74 | 13–17, 24–28 | 34 | 4–12 | 7.90 (4.3 m) | no |
| `FirstRemnantChargedPair` | 90 | 28–32, 40–44 | 54 | 24–28 | 7.06 (3.8 m) | no |

- The last three rows, `FirstRemnantCombo1Seq2`, `FirstRemnantCombo1Seq3`, its `Quick` copy and `FirstRemnantRollSlash` use 0.54 m per Blender unit, his real size in the game. The other rows use 0.62, so their metres are too long.
- `FirstRemnantCombo1Seq2`, `FirstRemnantCombo1Seq3` and `FirstRemnantRollSlash` were changed on December 25, 2026. `FirstRemnantCombo1Seq3Quick` is `FirstRemnantCombo1Seq3` without the pause in the air and with the motion there smoothed, made from it: bake it again whenever that one changes. The game plays the old ones until the next Orin build, which also needs new numbers in `first_remnant.js` (`BOSS_COMBOS_PLAN.md`, task 4.5b).
- `FirstRemnantStanceLeap` 40 is `FirstRemnantRollSlash` 8, `FirstRemnantDoubleSpin` 0 is `FirstRemnantRollSlash` 30 and its 34 is `FirstRemnantCombo1Seq2` 22, and `FirstRemnantChargedPair` 54 is `FirstRemnantTurnSweep` 10.

- Other clips: `FirstRemnantIdle` 90 (loop), `FirstRemnantWalk` 48 (loop), `FirstRemnantRise` 90, `FirstRemnantDesperate` 78 (tip floor slam at 21, anchored-blade roar 27–53), `FirstRemnantGrabHit` 156 (thrust at 0, dark blast at 66, throw at 106, slam at 108).
- `FirstRemnantGrabVictim` (156) is Orin's half of the grab. He stands **2.5 m** in front of the boss. He stays within 0.5 m of his start until 32, hangs about 0.9 m from it (1.1 m after the blast, 1.2 m at 86) because the sword is nearly upright, then rides the blade over the boss's shoulder, up to 3.7 m away at 102, and is back by 107. His collider and the camera stay at the start.
- **The grab was reworked on December 26, 2026.** The new clips are exported and built into Orin. Catch 2.733–2.867 s, leap 0.35 to 2.7 (starts falling at 2.5), glide until 2.667, attack over at 4.133 (the end of his last step), and no `hold`, because the 1.5 s in the air is in the clip. In the hit, the blast is at 2.2 s and the throw at 3.533 s. `leap.aimFrom` (2.2) keeps him upright in the stance and tilts him down at the player only as he leans, never steeper than for a player 2.5 m away, or the blade goes through the floor. `turnLimit` is 290 because he turns with the player for about twice as long as before.
- **`Actions.fbx` has another rest pose than `Orin-Rig.fbx`.** Never copy its raw keys onto Orin's rig: take whole bone poses, as both `grab_victim.py` scripts do (First Remnant since December 26, 2026, Geron since December 27). The refitted `GeronGrab_Victim.fbx` ends exactly on `GetUp_Back`, and has been in the game since December 27, 2026. Always export it together with `Geron.fbx`, because the two halves only fit each other.
- `grab.keepShield` leaves the shield on the player's arm; Geron's grab hides it, because both hands hold his wrist.
- The King plays the same clips, slower (`movesets/king.js`). His grab is Geron's.
- `GreatswordSeq1`, `Punch_Left`, `Backstep` and `Roll` are the player's own clips, so they have no row.

### Where each number lives

| What | Where |
| :--- | :--- |
| Attack timing, range, damage, next moves | `attacks` in `Game/data/enemies/movesets/<enemy>.js` |
| Health, poise, speed, pauses between attacks | `stats`, `ai` and `behavior` in `Game/data/enemies/<enemy>.js` or `Game/data/bosses/<boss>.js` |
| Defaults, and the list of allowed attack fields | `createEnemyConfig()` in `EnemyConfigSchema.js`. **It copies fields one by one, so a new field must be added there or it is dropped without a warning** |
| How long a hit locks the player | `triggerStagger(0.45)` in `Player.takeDamage()` |
| Checking a hit against the swing | Press `]` in the game: the blade's hitbox shows only while it is dangerous |

- `severity` sets both the flinch and the push. At 1.0 the push is about 2 m, enough to carry the player out of a short weapon's reach.
- A hit that follows another needs **0.65 s or more** between them, or the player can't roll it after being hit. The exceptions are deliberate: the Bandit's combos, the Remnant's first follow-up, and the bosses' fast pairs.

---

## Making a clip

### Rules

- **30 fps, in place.** The code moves the character. Height changes on `HumanoidRootPart` are fine, but the clip starts and ends on the same spot of the floor.
- **Exact names.** The action in the FBX must match the clip name. Don't add `_Upper`: the code makes those.
- **Rigs:** Geron has his own (`Geron-rig.fbx`). The First Remnant, the King and the grab victims use Orin's.
- **Start and end** in the character's idle pose, except a combo follow-up: its frame 0 is the exact pose of the previous clip at its **chain** frame, feet included.

### Source files

All in `../soulslike assets/Rigs & Animations/Enemies/`:

| Characters | Blender file | Exported to `public/animations/enemies/` |
| :--- | :--- | :--- |
| Bandit | `Bandits/Bandit_Movesets.blend` | `Bandit_Movesets.fbx` |
| Guard Knight, veteran | `Guards/GuardKnight_Movesets.blend` | `GuardKnight_Movesets.fbx` |
| Greatsword elite | `Elite_Greatsword/EliteGreatsword_Movesets.blend` | `EliteGreatsword_Movesets.fbx` |
| Remnant | `Remnants/Remnant_Movesets.blend` | `Remnant_Movesets.fbx` |
| Geron | `Geron/Geron.blend` | `Geron.fbx` |
| Geron's grab, on Orin | `Geron/GeronGrab_Paired.blend` | `GeronGrab_Victim.fbx` |
| First Remnant, King | `King/FirstRemnant.blend` | `FirstRemnant.fbx`, without `RemnantGreatsword_PREVIEW` |
| First Remnant's grab, on Orin | `King/FirstRemnantGrab_Paired.blend` | `FirstRemnantGrab_Paired.fbx` |

Geron's and the First Remnant's clips were generated from key poses by scripts next to those files (`Geron/geron_anim/`, `King/remnant_anim/`): `clips.py` holds the poses, `solver.py` the leg and arm IK, `run.py` bakes and checks. **Baking a clip again overwrites edits made by hand in the `.blend`**, so bake only the new clip.

### Getting it into the game

1. Export the FBX to the file above.
2. Add a line to `clips` in the `character.json` of **every** model that plays it, in the same form as the lines there. A line that points to a missing action stops the build. The First Remnant's clips belong to `Orin`; the King's model needs its own line for each clip he uses.
3. Run `npm run build:character -- Geron`, with the right model name. This overwrites that model's `.glb` **and** `.blend` in `public/models/`, so keep working files elsewhere. A bone that the model's own rig doesn't have, like Geron's `Weapon`, goes under `extraBones` in `character.json`.
4. The build prints `BUILD_OK` and lists the new clip.

### How to read or write a pose sheet

- **Frames** count from 0. The frame in **bold** is the first dangerous one.
- **Positions** are the bone heads' world positions in Blender units (BU).
- **Axes:** forward is **-Y**, so a foot at `y -1.0` is in front of him. His left is **+X**, his right is **-X**.
- **"Chest 60° right"** means his right shoulder goes back. **"Lean"** is how far the upper body tips forward.
- **Numbers are targets, within about 0.2 BU or 10°.** If a number fights the anatomy, keep the footwork and the silhouette.
- **Between poses** follow the Blender skill for easing, drift and recovery.

| Landmark (BU) | Regular enemies | Bosses |
| :--- | :--- | :--- |
| Planted ankle | z 0.35 | z 0.35 |
| Player's chest, where level attacks land | Bandit and Guard 3.0, veteran and Remnant 2.9, elite 2.5 | **2.1** |
| Player's knees, for low sweeps | | 0.8 |
| Standing knee, hip, shoulder, head bone | 1.0, 2.0, 3.6, 3.9 | the same |
| Shoulder to wrist | 1.26 | the same |

**Size in the game:** one BU is **0.47 m** on Geron and **0.54 m** on the First Remnant and the King. So 1 m of travel is 2.1 BU on Geron and 1.85 BU on the other two. The old sheets said 0.62 m, which was too much. (Measured in the game, December 25, 2026.)

### Steps, leaps and lunges

A step that happens at the same moment as the hit reads as a lunge.

- **Two strides or more**, or a real leap. The stepping ankle reaches **0.85** or higher as it passes the other leg.
- **The last foot lands first**, and the weapon fires 1 to 2 frames later. Until then the weapon stays locked in its wind-up pose: the hand moves less than about 0.4 BU against the chest.
- **Animate it like a treadmill**, because the code moves him. The planted foot slides back under him, flat, about 0.25 to 0.35 BU per frame. The hips stay near y 0 and only push forward on the final lunge.
- Once the last foot has landed, both feet stay put.

### Held attacks

The pose drifts for 3 frames, the tell takes 3, and the hit comes about 9 frames after the tell starts. The code stretches the drift with `hold`. Each boss has his own tell:

- **Geron:** the front foot slides back 0.2 and plants, the back hand pulls the butt down 0.15.
- **First Remnant:** nothing in the head or shoulders. The front foot lifting is the only warning.

### Geron

- **Body language:** a parade-ground soldier who thinks the fight is beneath him. Upright, chin up, clean starts and stops.
- **Halberd:** 5 m, 10.67 BU. It hangs on a `Weapon` bone under the left hand, in Blender and in the game (since December 27, 2026), so every clip needs keys on that bone: see Geron in `.agents/docs/animation_polish_guide.md`. The right hand usually holds it 2.88 BU from the butt. The game pushes the shaft up through the hand when the butt would go below the floor (`Enemy.keepWeaponOffFloor()`). To stand the butt on the floor, put the right hand about 2.9 BU above it. The key poses still use a tip 6.9 BU from the hand, only to aim the shaft; the real tip is 7.79 away.
- **The chest points about 26° further to his right than the halberd head**, in every sweep. A chest that leads puts the shaft out of the left hand's reach. The hips lead instead.
- **The axe edge leads every cut**, so roll the shaft when the direction changes, and never during a cut. `check.py` prints how far the edge is off the swing on the fast frames: it should stay below 30° and hardly change.
- **At the top of a wind-up the hands rise once, stop, and then come down.** Check the height of both hands on every frame: a dip of 0.1 BU already shows as a bob.
- **Idle:** halberd diagonally across his front, right hand at the right hip, head up to his left.
- **Look at the arms, not only the halberd.** The arm IK can reach every pose with a wrung wrist, a shoulder plate that faces inward, or an upper arm that runs through the chest. From far away none of it stands out. Aim for a wrist bend below 65° and a forearm twist below 100°, and check the arm against the chest on every frame.
- **Check clipping with the halberd as the game holds it.** `Halberd` in `Geron.blend` has that size and grip since December 25, 2026 (`setup_prop()` in `solver.py`). Clips older than that were checked with a shorter one.

### First Remnant

- **Body language:** a puppet. The sword moves first and the body follows. It holds unnaturally still, then moves all at once. The head stays upright: no tilt, no snaps, no visible breathing.
- **Level sweeps** have the hands and the blade at z 2.1 from wind-up to follow-through. Right to left is palm up, left to right is palm down.
- **Chops** travel in one vertical plane. The hands come down to z 1.0 and the tip just touches the floor.
- **Recovery:** the sword lifts in front and lies back over the right shoulder. The left hand lets go last.

### Grabs

Three clips: `<Boss>Grab` (the reach, which also covers a miss), `<Boss>GrabHit`, and `<Boss>GrabVictim` on Orin's rig.

- Animate the hit and the victim together, both rigs in one scene at their game sizes, starting on the same frame.
- The code places the player at a fixed distance in front of the boss. Write that distance down, and the frames of each hit and of the release.
- The victim moves on `HumanoidRootPart`, stays within 0.5 m and lands where he started, because his collider stays put. The last pose is the first pose of `GetUp_Back`.
- The reach can only be rolled, so it must not look like a sword swing.

### Before handing a clip over

1. Frame 0, the chain frame and the last frame match their sheets.
2. Every foot lands on its frame, give or take 1. Planted feet don't float, sink or slide.
3. The tip stays above the floor, except on a slam's impact.
4. The attack can be recognised from a still of its wind-up, seen from the front.
5. Its row in the timing sheet is filled in from the finished clip.

---

## Never made

- **`BossDefeat`, longer walks and runs, and the King's own clips** are in Phase 5 of `COMBAT_AND_ANIMATION_POLISH_PLAN.md`.
- **Spear and tower shield elite** (optional, never approved): 2.5 m tall, makes the player come to him. Two spear thrusts over the raised shield; a run behind the shield from 4 to 6 m into a wide sweep; a shield slam that pushes close players away and leaves him open for about 1.5 s. It needs 5 attacks, a guarding idle and walk, a spear model, and code to stay guarded while attacking.
- **Optional loops** (ask the teammate who owns the script first): `Hammering` for the Blacksmith, `Talk` for the Blacksmith and the Ghosts.
