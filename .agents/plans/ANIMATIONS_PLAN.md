# Animation and Moveset Plan

- **Status:** IN PROGRESS (Phase 2, partial wiring)
- **Goal:** list every clip still to be made, grouped by who inherits it, then wire the regular enemies' own movesets into the game
- **Non-goals:** the boss framework and boss wiring (`BOSS_FRAMEWORK_PLAN.md`, waiting on these clips and the boss weapons)
- **Engine changes:** None
- **Checked against:** `a12585c`, by reading the code and the clip lists inside the GLB and FBX files

**Priority:** **[MUST]** needed, or replaces a temporary clip · **[SHOULD]** makes a planned fight better · **[OPTIONAL]** only if you want it or confirm the mechanic

| Phase | Content | Edits `Engine/`? | Status |
| :--- | :--- | :--- | :--- |
| 1 | Make the clips (groups A to H), and fill in the timing sheet | No | IN REVIEW |
| 2 | Wiring: enemy movesets, starting with the Bandit | No | IN REVIEW |

Movesets are added here one enemy at a time, after the user approves each one. **Approved:** Bandit, Guard Knight, greatsword elite, Remnant, Geron (halberd), Orin, The First Remnant (greatsword), the King (shares the First Remnant's basic moves, plus his own impaling grab). **Pending:** the optional spear and tower shield elite (G5), to be discussed after the others are done.

---

# Phase 1: Clips

## Who inherits what

You animate a clip once. A character inherits it through one line in its `character.json` and a rebuild.

| Group | Inherited by | Must | Should | Can start now? |
| :--- | :--- | ---: | ---: | :--- |
| A. All fighters | Orin, Remnant, Bandit, Guard, Geron, King | 2 | 0 | **Made.** Guard and King still need the lines |
| B. Orin | Player, and every enemy built on `Orin.glb` | 3 | 0 | **Done** |
| C. Geron | Geron, plus one clip for Orin | 13 | 3 | Yes: halberd moveset approved |
| D. The King | King only | 5 | 0 | Yes: model and moveset ready |
| E. First Remnant | First Remnant, and the King for the moves marked "King too" | 16 | 2 | Yes: moveset approved |
| F. Both bosses | Geron, First Remnant | 1 | 0 | Yes |
| G. Regular enemies | Each enemy its own | 31 | 1 | Yes |
| H. NPCs and world | Blacksmith, Ghosts, Orin | 0 | 0 | Yes |
| **Total** | | **71**, 5 of them made | **6** | |

**Suggested sessions:** 1) Bandit, then Guard Knight, then greatsword elite, then Remnant, 2) E and F, 3) C (Geron, halberd), 4) D (the King). Do H only if there's time.

Every grab ends in the lying pose that `GetUp_Back` starts with.

## Already done: don't remake these

| Set | Clips | Who has them |
| :--- | :--- | :--- |
| Movement | `Idle` `Walk` `Jog` `Sprint` `Fall` `Land` | Orin, Bandit, Remnant |
| Dodging and utility | `SprintPivot` `Roll` `Backstep` `Heal` | Orin, Bandit |
| Reactions | `Stagger` `GuardBreak` `Death` `CriticalVictim` `BackstabVictim` | Orin, Bandit, Remnant |
| Straight sword, one hand | `SwordSeq1` `SwordSeq2` `SwordHeavy` | Orin, Bandit, Remnant |
| Straight sword, rest | `WeaponBlock` `Riposte` | Orin, Bandit |
| Straight sword stances and two hands | `SwordIdle` `SwordIdle_2H` `SwordSeq1_2H` `SwordSeq2_2H` `SwordHeavy_2H` | Orin |
| Greatsword | the full set, with `GreatswordBlock` and `GreatswordRiposte` | Orin |
| Shield | `ShieldBlock` `ShieldBash` `Parry` | Orin, Bandit |

`Pray`, `Rest_Down`, `Rest_Loop` and `Rest_Up` are made in code, and you already approved them.

### Missing from a model, but no animating needed

Add these lines to `character.json` and rebuild:
- [ ] **Guard:** copy the Bandit's shared clips (movement, reactions, `GetUp_*`), and add `GreatswordIdle_2H` from `Greatsword.fbx` for the elite. Today it only has `Idle`. Its attacks will be its own.
- [x] **Geron:** add `Walk`, `Jog`, `Stagger`, `GuardBreak`, `Death`, `CriticalVictim` and `GetUp_Back`. He doesn't need `BackstabVictim`, because the boss plan makes bosses immune to backstabs.
- [ ] **King:** the same list as Geron, plus his `height` set to 3 m. The model is in `public/models/King/`.

---

## A. All fighters

File: `public/animations/Actions.fbx`. Both are made and baked into Orin, Bandit and Remnant (3.03 s each).

Lying down and getting up are **one clip**. It opens with a true hold on the lying pose, then rises. There's no separate lying loop.

| Part | Time | Content |
| :--- | :--- | :--- |
| Lying | 0 to 1.0 s (frames 0 to 30) | The exact same pose on every frame, with no breathing, so the code can start anywhere in it |
| Rising | 1.0 to 3.0 s | Gets up and ends in `Idle`. Mostly upright by 2.0 s, because an enemy can be hit again from then |

- [x] **[MUST] `GetUp_Back`**: lying on its back. Used after a riposte, and by the player after a boss grab. Its lying pose is the exact last pose of `CriticalVictim`, and **every grab victim clip must end in it too**.
- [x] **[MUST] `GetUp_Front`**: lying face down, the exact last pose of `BackstabVictim`. Used after a backstab. Geron and the King can skip this one.

The code fakes both for models that don't have them, by playing the fall backwards. The player's use of `GetUp_Back` needs the grab code in the boss plan.

**Add to:** Orin (the player, the First Remnant, the Hollow Knight and both elites use his model), Remnant, Bandit, Guard, Geron, King.

---

## B. Orin

Every enemy built on `Orin.glb` gets these too.

### Needed

- [x] **[MUST] `Roll_Heavy`**: the slow roll when carrying too much, about 1.15 s (35 frames). Travel happens in the first 0.7 s and he can't be hit from 0.12 to 0.42 s. End with a heavy, slow rise. Made in `Actions.fbx`, 1.33 s long, so check in-game that the end isn't cut off.
- [x] **[MUST] `Punch_Right`**: about 0.45 s. The fist must be travelling forward from 0.09 to 0.24 s, fully extended at about 0.14 s. The heavy punch reuses it with a slower start. Made in `combat/Fist.fbx`, 0.47 s.
- [x] **[MUST] `Punch_Left`**: the mirror of `Punch_Right`, with the same timing. They alternate, so each should flow into the other.

### Optional: needs a code change too

- [ ] **[OPTIONAL] `Backstab`**: a backstab of its own. Today backstabs play `Riposte` or `GreatswordRiposte`. Hits land at 14% and 73% of the clip.
- [ ] **[OPTIONAL] `Jog_Left`, `Jog_Right`, `Jog_Back`**: loops for moving while locked on. Today he plays the forward jog in every direction. Enemies that circle you could inherit walking versions.

### Optional: only if you confirm the mechanic

None of these mechanics exist yet. Wait for your decision on the earlier list.

- [ ] **[OPTIONAL] Sprint attack:** `SwordSprintAttack`, `GreatswordSprintAttack`
- [ ] **[OPTIONAL] Roll attack:** `SwordRollAttack`, `GreatswordRollAttack`. Start from the crouch at the end of `Roll`. A backstep attack can reuse them.
- [ ] **[OPTIONAL] Plunging attack:** `PlungeAttack` (a held falling pose) and `PlungeLand`
- [ ] **[OPTIONAL] Fall damage:** `Land_Heavy`
- [ ] **[OPTIONAL] Guard counter:** `SwordGuardCounter`, `GreatswordGuardCounter`. Start from the block pose.

---

## C. Geron (approved)

File: `public/animations/combat/Geron.fbx` (new). Use Geron's rig. In-game height: 3 m. Weapon: `Items/GeronWeapon/GeronHalberd.glb`, **both hands on the shaft** in every clip except the grab. The model is 4.1 m long; scale it to about 3.3 m so it suits him.

**Role:** the Gatekeeper holds a line. Phase 1 is a disciplined guard drill that keeps Orin at the end of the halberd. Phase 2 (half health) breaks his composure: wider swings, a floor slam and a grab.

**What the player learns:** the reach is the danger, so **getting close is the answer**. The butt-end jab punishes staying glued to him, and he turns slowly in phase 1, so circling behind him is rewarded.

### Phase 1: the drill

| Clip | Motion | First dangerous frame | Hold | Can chain from |
| :--- | :--- | :--- | :--- | :--- |
| `GeronCombo1Seq1` | Straight thrust, 3 to 5 m | about 20 (0.67 s) | No | about 10 frames after the hit |
| `GeronCombo1Seq2` | Very wide sweep with the axe head, right to left (257°) | about 20 (0.67 s) | No | about 12 frames after the hit |
| `GeronCombo1Seq3` | Overhead chop | about 27 (0.90 s) | Yes | Ends the combo |
| `GeronCombo2Seq1` | Two steps, then a lunging thrust that closes 6 to 9 m | about 30 (1.00 s) | No | Ends the combo |
| `GeronCombo3Seq1` | Very wide low sweep, left to right (255°), rolled through | about 20 (0.67 s) | No | Chains into `GeronCombo1Seq2`, about 15 frames after the hit |
| `GeronCombo4Seq1` | Two-handed lunging jab with the butt end, coiled to his left, close-only (reaches 2.2 m) | about 21 (0.70 s) | No | Ends the combo |

**Openings:** about 1.2 s after the lunge (overextended) and about 1 s after the chop. No rear attack in phase 1.

### Phase 2: composure broken

| Clip | Motion | First dangerous frame | Hold | Can chain from |
| :--- | :--- | :--- | :--- | :--- |
| `GeronPhase` | 2 s. Slams the butt end down and roars, then takes a lower, wider stance. Can't be hit while it plays | none | | |
| `GeronSlam` | Two-handed axe chop into the floor, with a shockwave. Can't be parried | about 33 (1.10 s) | Yes | Ends the combo |
| `GeronFlurry` | Three quick thrusts in one clip, 0.33 s between hits (user, 2026-12-22; was at least 0.35 s) | about 14 (0.47 s) | No | Each hit chains on hit |
| `GeronSpin` | Full 360° sweep, for a player beside or behind | about 24 (0.80 s) | No | Ends the combo |
| `GeronGrab` | Plants the halberd and grabs Orin by the throat with the free hand | reach at about 24 (0.80 s) | No | See "Grab attacks" |

- Phase 2 keeps every phase 1 move, played faster. Combo 1 ends in `GeronSlam` instead of the chop about half the time.
- `GeronGrabHit` lifts Orin and slams him down on the spot. `GeronGrabVictim` goes to Orin.
- **Openings:** about 1.5 s after the slam, about 1.2 s after the spin, and a long one after a missed grab.

### Needed

- [x] **[MUST] `GeronIdle`**: two-handed guard stance, 2 s loop.
- [x] **[MUST] `GeronIntro`**: 2 to 3 s. Plants the halberd, then lowers it into his guard. Ends in `GeronIdle`.
- [x] **[MUST] `GeronCombo1Seq1`, `GeronCombo1Seq2`, `GeronCombo1Seq3`**: the drill, his main attack.
- [x] **[MUST] `GeronCombo2Seq1`**: the lunge.
- [x] **[MUST] `GeronCombo3Seq1`**: the low sweep.
- [x] **[MUST] `GeronCombo4Seq1`**: the butt-end jab.
- [x] **[MUST] `GeronPhase`** and **`GeronSlam`**.
- [x] **[MUST] `GeronGrab`**, **`GeronGrabHit`** and **`GeronGrabVictim`** (3 clips): see "Grab attacks" below.

### Better fight

- [x] **[SHOULD] `GeronFlurry`** and **`GeronSpin`**: phase 2 only.
- [x] **[SHOULD] `GeronWalk`**: slow, heavy walk loop. He walks while circling, so it's on screen a lot.

**If time runs short:** drop the flurry and the spin first, then `GeronCombo1Seq3` and `GeronCombo3Seq1`. Phases, the slam and the grab stay.

**Already supported in code:** the butt-end jab (`closeOnly`, like the elite's hilt strike), the held chop and slam (`hold`), and the flurry (`chainOnHit`). The shockwave, the phase change and the grab come from `BOSS_FRAMEWORK_PLAN.md`.

**Inherited:** `Jog`, `Stagger`, `GuardBreak`, `Death` (backup) and `CriticalVictim` from the shared files, `GetUp_Back` from A, `BossDefeat` from F.

---

## D. The King (approved)

The King and the First Remnant are **one boss** with two forms. `public/models/King/King.glb` uses the same R15 rig as Orin, so every First Remnant clip plays on him through his `character.json`. Set his `height` to **3 m** there (it says 2.0 today), and check that his cape doesn't clip through the sword in the big swings.

File for his own clips: `public/animations/combat/King.fbx` (new), animated on the King's rig. Weapon: the same `RemnantGreatsword.glb`, unless he gets his own.

**Style:** regal and slow. He plays the shared clips at about 0.85 speed, with longer pauses between combos. **No burst and nothing copied from the player**: the first form stays readable, so the second form feels like the gloves coming off. His one special move is the impaling grab.

### Moves he shares from E

| Move | Clips |
| :--- | :--- |
| Lunge and rising slash | `FirstRemnantCombo2Seq1`, `FirstRemnantCombo2Seq2` |
| Wide sweep and return sweep | `FirstRemnantCombo3Seq1`, `FirstRemnantCombo3Seq2` |
| Overhead chop | `FirstRemnantCombo4Seq1` |
| Turning sweep (used less often than the Remnant does) | `FirstRemnantTurnSweep` |
| Stance and circling | `FirstRemnantIdle`, `FirstRemnantWalk` |

### Impaling grab (his own)

| Clip | On | Content |
| :--- | :--- | :--- |
| `KingGrab` | King | Jumps forward (the code moves him 3 to 5 m), **holds in the air** with the sword drawn back in both hands, then lands into a straight thrust. The thrust is the catch: reach at about 30 (1.00 s), counted from the start. A miss leaves the blade buried in the floor for a long opening |
| `KingGrabHit` | King | Starts from the thrust pose with Orin on the blade. Lifts the sword overhead with Orin impaled, releases a **dark blast** from the blade (the code adds the VFX on that frame), then slams the sword down so Orin is thrown off it onto the floor in front of him |
| `KingGrabVictim` | Orin | Impaled through the middle, lifted overhead, jolted by the blast, then thrown off and lands in the lying pose of `GetUp_Back` |

- **Hits:** the thrust, the blast and the slam, three hits. Write their frames down for the boss wiring.
- **Tell:** the jump and the hold in the air. Unlike the Remnant's Gael leap, the sword is drawn back for a thrust, not raised overhead, and his body stays upright.
- **Victim placement:** the lift goes up, not sideways, so it stays within the "Grab attacks" rule: Orin lands within 0.5 m of where he was caught.

### Needed

- [ ] **[MUST] `KingIntro`**: about 3 s. Calm and regal, ends in `FirstRemnantIdle`.
- [ ] **[MUST] `KingTransform`**: about 3 s, replaces his death. His body distorts and collapses while black fog covers him. He never gets up, so end on a pose the fog can hide.
- [ ] **[MUST] `KingGrab`**, **`KingGrabHit`** and **`KingGrabVictim`** (3 clips). Animate the last two together, as in "Grab attacks" below.

**Inherited:** the shared moves above, the same shared clips as Geron, and `GetUp_Back` from A. Not `BossDefeat`, because he transforms instead.

---

## E. Orin, The First Remnant (approved)

File: `public/animations/combat/FirstRemnant.fbx` (new), added to **Orin's** `character.json`. Uses `Orin.glb`. In-game height: 3 m. Weapon: `Items/RemnantWeapon/RemnantGreatsword.glb`, scaled to about 3.5 m long, **both hands on the grip** except where noted.

**Role:** the second form of the final boss. Moves marked "King too" are shared with the first form (see D). It wears Orin's body and wants him to see himself in it, so it **opens with the player's own moves, then twists them**. Heavy and patient, with sudden bursts. No health phase (it's already the second form), but it fights harder below 30% health.

**What the player learns:** "I know this swing, but not what comes after it." Their own timing carries them through the first hit; the rest must be learned.

**Grab tell rule:** only the grab has an **open left hand reaching forward toward Orin**, over a blade that points at him. The left hand also comes off the grip in the rolling leap, but there it swings back, low and away. Keep the two from ever looking alike.

### Moves

| Clip | Motion | First dangerous frame | Hold | Can chain from |
| :--- | :--- | :--- | :--- | :--- |
| `GreatswordSeq1` | The player's own first swing, reused, played slower | existing clip | No | about 10 frames after the hit |
| `FirstRemnantCombo1Seq2` | Turns the palm up, spins once to its left with the sword trailing late, and sweeps right to left once it faces the front | about 21 (0.70 s) | No | about 12 frames after the hit |
| `FirstRemnantCombo1Seq3` | Spins to its left dragging the sword over the floor, then a Gael-style rolling leap slam, when the player is within about 3 m | about 43 (1.43 s) | No | Ends the combo |
| `FirstRemnantCombo1Seq3Far` | Quick leaping overhead slam, when the player is 3 to 7 m away | about 19 (0.63 s) | No | Ends the combo |
| `FirstRemnantCombo2Seq1` | Lunging thrust that closes 5 to 8 m | about 27 (0.90 s) | No | about 10 frames after the hit |
| `FirstRemnantCombo2Seq2` | Wrenches the blade up into a rising slash | about 15 (0.50 s) | No | Ends the combo |
| `FirstRemnantBurst` | Drives the sword into the pool and sends out a ring of black Memories. Can't be parried | about 36 (1.20 s) | Yes | Ends the combo |
| `Punch_Left` | The player's own punch, reused. Close-only (under 1.5 m), pushes the player out | existing clip | No | Ends the combo |
| `FirstRemnantCombo3Seq1` | Wide horizontal sweep, right to left, stepping in. King too | about 23 (0.77 s) | No | about 10 frames after the hit |
| `FirstRemnantCombo3Seq2` | Return sweep, left to right. King too | about 18 (0.60 s) | Yes | Ends the combo |
| `FirstRemnantCombo4Seq1` | Two-handed overhead chop, standing still. King too | about 28 (0.93 s) | Yes | Ends the combo |
| `FirstRemnantTurnSweep` | Turns once to its left with a forehand sweep, for a player beside or behind. King too | about 18 (0.60 s) | No | Ends the combo |
| `FirstRemnantRollSlash` | The player's own `Roll` (reused) into a rising slash, closing 3 to 5 m. Only the slash is animated | about 20 (0.67 s) after the roll | No | Ends the combo |
| `FirstRemnantGrab` | Jumps with the sword held like a spear, **squats in the air** with the tip at Orin and the left hand aiming, then drops into a two-handed thrust that runs him through | catch at about 31 (1.03 s) | No | See "Grab attacks" |

- **`FirstRemnantGrabHit`:** raises Orin on the blade, lets off a **dark blast** (the code adds the VFX), then slams the sword down so he comes off it on the spot.
- **Mirror dodge:** when the player starts a heavy attack nearby, it sometimes backsteps out of range with Orin's own `Backstep`. Code only, no animating.
- **Below 30% health:** the burst sends two rings about 0.6 s apart, combo 2 always continues to its second hit, and combo 1 always ends in a slam (near or far).
- **Openings:** about 1 s after the return sweep, the turning sweep and the roll slash, about 1.2 s after the overhead chop, about 1.5 s after the burst, about 1.2 s after the rolling leap, about 1 s after the far slam and after the rising slash, and a long one after a missed grab.

### `FirstRemnantCombo1Seq3`: pose by pose (30 fps)

Reference: Slave Knight Gael's leaping slam (DS3), the user's screenshot of the pose before the slam.

1. **Dragging spin (0 to 12):** keeps turning to its left out of the sweep over the planted right foot, its back to the player. The left hand lets go and the sword is dragged one-handed, tip on the floor from 4 to 11.
2. **Turning jump (12 to 26):** jumps off the turning foot while still side-on, without stopping to face the player. The rest of the turn, the rise, the tipping over and the arm swinging up are one movement. The code moves it 3 to 4 m forward from 14; leave `HumanoidRootPart` in place, as in the other lunges.
3. **Lying on the air (26 to 30):** at the top, about 2 m up, on its left side, legs split wide (the user's own pose), right arm holding the sword up above the body, left arm reaching back. Almost still. This is the tell.
4. **Roll (31 to 39):** one full turn around its length, toward the player, with the sword and limbs turning along with the body.
5. **Slam (41 to 44):** lands on the left foot and right knee and chops straight ahead. The hit is on frame 43 or 44.
6. **Stuck (44 to about 63):** the blade stays in the floor, then it pulls it free. This is the punish window.

### `FirstRemnantCombo1Seq3Far`

A short hop forward (the code moves it 3 to 5 m) with the sword already raised overhead in both hands, straight into the slam. No air pose, no roll, much faster than the leap: it catches a player who backed off after the second hit.

### Needed

- [ ] **[MUST] `FirstRemnantIdle`**: sword on the right shoulder in one hand, 3 s loop. Head upright.
- [ ] **[MUST] `FirstRemnantWalk`**: slow, gliding loop for circling, sword on the right shoulder like the player.
- [ ] **[MUST] `FirstRemnantRise`**: about 3 s. Stands up as the fog clears and ends in `FirstRemnantIdle`. Keep it slow: it's the first time the player sees their own body.
- [ ] **[MUST] `FirstRemnantCombo1Seq2`, `FirstRemnantCombo1Seq3`, `FirstRemnantCombo1Seq3Far`**
- [ ] **[MUST] `FirstRemnantCombo2Seq1`, `FirstRemnantCombo2Seq2`**
- [ ] **[MUST] `FirstRemnantCombo3Seq1`, `FirstRemnantCombo3Seq2`, `FirstRemnantCombo4Seq1`, `FirstRemnantTurnSweep`**: the basic greatsword moves, shared with the King.
- [ ] **[MUST] `FirstRemnantBurst`**
- [ ] **[MUST] `FirstRemnantGrab`**, **`FirstRemnantGrabHit`** and **`FirstRemnantGrabVictim`** (3 clips): see "Grab attacks" below.

### Better fight

- [ ] **[SHOULD] `FirstRemnantRollSlash`**: the rising slash after the reused roll.
- [ ] **[SHOULD] `FirstRemnantDesperate`**: 1.5 s. Stands still while the fog pours out, played once at 30% health.

**If time runs short:** drop the mirror dodge and the roll slash first, then `FirstRemnantCombo1Seq3` (keep the far slam), then the turning sweep.

**Already made and reused:** `GreatswordSeq1`, `Punch_Left`, `Backstep`, `Roll`, and the shared reactions.

**Code still needed (for the boss wiring plan):** choosing `Seq3` or `Seq3Far` by the player's distance at the second hit (assumption: today a combo follows one fixed order), the mirror backstep, and the 30% changes. The burst rings and the grab come from `BOSS_FRAMEWORK_PLAN.md`.

**Inherited:** `Jog`, `Stagger`, `GuardBreak`, `Death` (backup) and `CriticalVictim` from the shared files, `GetUp_Back` from A, `BossDefeat` from F.

---

## Grab attacks

Used by C and E. Each boss needs three clips:

| Clip | On | Length | Content |
| :--- | :--- | :--- | :--- |
| `<Boss>Grab` | Boss | about 1.8 s | Wind-up of about 0.8 s, then the hand reaches out for 0.2 to 0.3 s. This same clip also covers the miss: stumble, recover, return to idle |
| `<Boss>GrabHit` | Boss | 2.5 to 3 s | Starts from the reach pose of `<Boss>Grab`. Lifts, hurts and throws the player, then returns to idle |
| `<Boss>GrabVictim` | Orin | Until he's lying still | What happens to the player during `<Boss>GrabHit`. Ends in the lying pose of `GetUp_Back` |

The player then gets up with `GetUp_Back`. If the grab kills them, they stay in the last frame of the victim clip.

- **Animate `GrabHit` and `GrabVictim` together**, with both rigs in one Blender scene at their in-game heights (Geron 3 m, First Remnant 3 m, the player 1.8 m). Both start on the same frame.
- **The code places the player** at a fixed distance in front of the boss, facing him. Write that distance down, along with the frames of each hit and of the release.
- **Victim clip movement:** lifting him up and throwing him back goes on `HumanoidRootPart`, in this clip only. **He must land on the spot where he started**, and at most 0.5 m away mid-clip, because his collider stays put. So the boss slams him down in place instead of throwing him across the room.
- **Make the reach unmistakable.** It can't be blocked or parried, only rolled, so it shouldn't look like any sword swing.

---

## F. Both bosses

File: `public/animations/Actions.fbx`

- [ ] **[MUST] `BossDefeat`**: about 2 s. Drops to one knee, leans on the weapon and stays there. Used instead of `Death`, because Geron and the First Remnant both speak after losing. The last frame is held, so it must be a stable pose.

**Add to:** Geron, and Orin for the First Remnant. Check the pose on Geron with the halberd planted.

**Killed by a riposte:** the code keeps the victim's fall instead, so the boss speaks from the ground. That's acceptable, or it can be changed in the boss plan.

---

## G. Regular enemies

Each enemy gets its own moveset. Combos are named `<Enemy>Combo<N>Seq<N>`. The enemy's name is needed because several enemies can share one model.

> **Animators: read `ANIMATION_POSES_PLAN.md` before posing anything.** It describes every clip below pose by pose, with footwork, and says what makes a step look like a step. The tables here only give the purpose and timing. If a frame number differs, the pose sheet wins.

**Rules for every moveset**
- **Unpredictable at first, always learnable.** The same attack always starts with the same pose, and every attack has a tell the player can learn to react to. Randomness may only choose between a few fixed options, such as three delay lengths or whether a combo continues. It never changes a hitbox, the damage, or the time between the tell and the hit.
- **Every enemy is taller than the player** (1.8 m):

| Enemy | In-game height | Rig height | Chest level to aim at on the rig |
| :--- | ---: | ---: | ---: |
| Bandit | 2.1 m | 1.8 m | 1.11 m |
| Guard Knight | 2.1 m | 1.8 m | 1.11 m |
| Veteran Guard | 2.2 m | 1.8 m | 1.06 m |
| Remnant | 2.2 m | 1.8 m | 1.06 m |
| Elites | 2.5 m | 1.8 m | 0.94 m |
| King, First Remnant | 3.0 m | 1.8 m | 0.78 m |
| Geron | 3.0 m | 2.8 m | 1.21 m |

- The game scales the model and its weapon through `height` in the enemy's config, so **don't scale the rig** and don't change `height` in `character.json`. The grab scenes are the one exception.
- **Aim low.** The last column is where the player's chest (1.3 m) sits on the rig. A level swing at the rig's own chest passes over the player's head for the bosses.

### G1. Bandit (approved)

File: `public/animations/enemies/Bandit_Movesets.fbx`, added to the Bandit only. Use the Bandit's rig (`Bandit-rig.fbx`). In-game height: 2.1 m. Weapon: a knife in the right hand. Model: `public/models/Items/Dagger/Dagger.glb`.

**Progress:** all seven clips are made in `Enemies/Bandits/Bandit_Movesets.blend`, on the Bandit's own rig, exported by the user and wired in (P6 in Phase 2). The dagger was posed at scale 0.65 with the grip in the fist. To match it in the game: `position: [0, 0.18, 0]`, `rotation: [0, -Math.PI / 2, Math.PI / 2]`, `scale: 0.65`, with the blade running from about z -0.08 to z -0.39 on `RightHand`.

**Role:** weak alone, but one mistake costs the whole combo. Fast, low and twitchy. Each stab is light.

| Clip | Motion | First dangerous frame | Can chain from |
| :--- | :--- | :--- | :--- |
| `BanditCombo1Seq1` | Quick slash | about 12 (0.40 s) | about 6 frames after the hit |
| `BanditCombo1Seq2` | Backhand slash back across | about 5 (0.17 s) | about 6 frames after the hit |
| `BanditCombo1Seq3` | Stab that shoves the player away | about 5 (0.17 s) | Ends the combo |
| `BanditCombo2Seq1` | Leaps low off the ground, lands, then stabs, from 3 to 5 m | about 15 (0.50 s) | about 6 frames after the hit |
| `BanditCombo2Seq2` | Ripping slash as he pulls the knife out | about 5 (0.17 s) | Ends the combo |
| `BanditCombo3Seq1` | Left shoulder shove | about 12 (0.40 s) | about 8 frames after the hit |
| `BanditCombo3Seq2` | Overhand stab with a clear wind-up | about 18 (0.60 s) | Ends the combo |

- [ ] **[MUST] `BanditCombo1Seq1`, `BanditCombo1Seq2`, `BanditCombo1Seq3`**: the flurry, his main stun-lock.
- [ ] **[MUST] `BanditCombo2Seq1`, `BanditCombo2Seq2`**: the rush.
- [ ] **[MUST] `BanditCombo3Seq1`, `BanditCombo3Seq2`**: the dirty trick, against players who hold block.
- [ ] **[OPTIONAL] `BanditCombo4Seq1`**: hops back while slashing. For a tougher Bandit variant.

**The stun-lock depends on the animation.** A hit locks the player for 0.45 s. In combos 1 and 2, the next hit must land **at most 0.40 s (12 frames) after the previous one**, so follow-ups have almost no wind-up. Combo 3 is different: the shove doesn't lock, and the player can react to the stab.

**Every sequence ends in his idle pose**, with a long recovery after the last one: about 1.2 s for combo 1 and 1 s for combo 2. He's open there, so make him look out of breath. The code cuts the end off when he chains.

### G2. Guard Knight (approved)

File: `public/animations/combat/Guard.fbx` (new), added to the Guard only. Animated on **Orin's rig**, by the user's decision: all rigs share one armature. In-game height: 2.1 m, or 2.2 m for the veteran. Weapon: the straight sword in the right hand, no shield.

**Role:** disciplined. He tests patience where the Bandit punishes one mistake. Upright, trained and economical: every swing has a clear start and a controlled stop.

| Clip | Motion | First dangerous frame | Can chain from |
| :--- | :--- | :--- | :--- |
| `GuardCombo1Seq1` | Slash from right to left | about 15 (0.50 s) | about 8 frames after the hit |
| `GuardCombo1Seq2` | Slash back from left to right | about 14 (0.47 s) | about 8 frames after the hit |
| `GuardCombo1Seq3` | Thrust, narrow but long | about 15 (0.50 s) | Ends the combo |
| `GuardCombo2Seq1` | **Two walking steps, then** a thrust, from 3 to 5 m | 19 (0.63 s) | about 9 frames after the hit |
| `GuardCombo2Seq2` | One real step through, with a rising slash | about 14 (0.47 s) | Ends the combo |
| `GuardCombo3Seq1` | Full spin with the sword held out wide | about 14 (0.47 s) | Ends the combo |
| `GuardCombo4Seq1` | Raises the sword with both hands, holds, slams | about 30 (1.00 s) | Ends the combo |

- [ ] **[MUST] `GuardCombo1Seq1`, `GuardCombo1Seq2`, `GuardCombo1Seq3`**: the royal drill, his main attack. He sometimes stops after `Seq2`, so its ending must look the same whether or not the thrust follows.
- [ ] **[MUST] `GuardCombo2Seq1`, `GuardCombo2Seq2`**: the advance.
- [ ] **[MUST] `GuardCombo3Seq1`**: the turning slash, against players who circle for a backstab. A full 360° turn in the clip that ends facing the way it started. The blade is dangerous from his side, round his back, to the other side.
- [ ] **[SHOULD] `GuardCombo4Seq1`**: the overhead slam, for the veteran Guard only.

**Progress:** all seven clips are in `soulslike assets/Rigs & Animations/Enemies/Guards/GuardKnight_Movesets.blend`, approved by the user and exported by them to `public/animations/enemies/GuardKnight_Movesets.fbx` (not `Guard.fbx`). Not wired yet.

**Fixed:** `GuardCombo2Seq1` was redone and `GuardCombo2Seq2` has a clearer step. Their rows in the timing sheet describe the new versions.

**Not a stun-lock.** The player must be able to roll between his hits even after being hit. The next hit must land **at least 0.65 s (20 frames) after the previous one**: 0.45 s locked, 0.1 s until the roll protects them, and a little time to react.

**Openings:** about 0.8 s after combo 1 and 1.2 s after the slam, with the blade stuck low for a moment.

### G3. Greatsword elite (approved)

File: `public/animations/combat/GreatswordElite.fbx` (new), added to the **Guard**, because the elite now uses the Guard's model instead of a darkened Orin. Use the Guard's rig. In-game height: 2.5 m. Weapon: `Items/Greatsword/Greatsword.glb`, **both hands on the grip** in every clip.

**Role:** breaks the player's rhythm and punishes rolling on reflex. Heavy, patient and deliberate: the player has to watch the sword, not count the beat.

| Clip | Motion | First dangerous frame | Hold | Can chain from |
| :--- | :--- | :--- | :--- | :--- |
| `GreatswordEliteCombo1Seq1` | Wide sweep | about 24 (0.80 s) | No | about 10 frames after the hit |
| `GreatswordEliteCombo1Seq2` | Return sweep | about 18 (0.60 s) | Yes | about 10 frames after the hit |
| `GreatswordEliteCombo1Seq3` | Overhead slam | about 24 (0.80 s) | Yes | Ends the combo |
| `GreatswordEliteCombo2Seq1` | Three running strides, then a thrust, from 4 to 6 m | about 24 (0.80 s) | No | about 10 frames after the hit |
| `GreatswordEliteCombo2Seq2` | Sweep as he drags the blade out | about 18 (0.60 s) | Yes | Ends the combo |
| `GreatswordEliteCombo3Seq1` | Raised slam | about 30 (1.00 s) | Yes | about 15 frames after the hit |
| `GreatswordEliteCombo3Seq2` | Rising slash from the floor | about 16 (0.53 s) | No | Ends the combo |
| `GreatswordEliteCombo4Seq1` | Quick jab with the handle | about 17 (0.57 s) | No | Ends the combo |

- [ ] **[MUST] `GreatswordEliteCombo1Seq1`, `GreatswordEliteCombo1Seq2`, `GreatswordEliteCombo1Seq3`**: the long sweeps, his main attack.
- [ ] **[MUST] `GreatswordEliteCombo2Seq1`, `GreatswordEliteCombo2Seq2`**: the charge.
- [ ] **[MUST] `GreatswordEliteCombo3Seq1`, `GreatswordEliteCombo3Seq2`**: the executioner.
- [ ] **[MUST] `GreatswordEliteCombo4Seq1`**: the hilt strike, for players who stay glued to him.

**Progress:** all eight clips are in `soulslike assets/Rigs & Animations/Enemies/Elite_Greatsword/EliteGreatsword_Movesets.blend`, on Orin's rig, waiting for the user's review. Not exported yet. Leave `Greatsword_PREVIEW` out of the FBX.

**How to animate a held attack:** animate the swing once, at its shortest. The code adds the delay.
1. **Wind-up:** the sword reaches the top of its wind-up at the hold frame.
2. **Drift:** for at least 3 frames from there, the sword only creeps a little further back. The code plays this part at a tenth of the speed for up to 0.7 s, so it must look good when almost still.
3. **Tell:** he plants his foot and tightens his grip, starting right after the drift. It's the same movement in every held attack.
4. **Release:** the hit lands **about 9 frames (0.3 s) after the tell starts, always**. This is what the player learns.

**Openings:** about 1.5 s after a slam and 1 s after combo 2. The blade is stuck or heavy there.

**Existing greatsword clips** (`GreatswordSeq1` and so on) stay the player's. The elite stops using them, and `GreatswordLeap` isn't needed any more.

### G4. Remnant (approved)

File: `public/animations/combat/Remnant.fbx` (new), added to the Remnant only. Use the Remnant's rig (`Remnant-rig.fbx`). In-game height: 2.2 m. **No weapon:** he loses the sword he has today.

**Progress:** all ten clips are in `soulslike assets/Rigs & Animations/Enemies/Remnants/Remnant_Movesets.blend`, on Orin's rig, waiting for the user's review. Not exported yet. `RemnantIdle` loops over frames 0–60 and `RemnantRun` over 0–20. Reach is measured to the fingertips.

**Role:** overwhelms the player. Feral, hunched and uneven, with no clean stops. He never blocks and his reach is short. Manageable alone, dangerous in a group.

| Clip | Motion | First dangerous frame | Can chain from |
| :--- | :--- | :--- | :--- |
| `RemnantCombo1Seq1` | Quick left claw | about 14 (0.47 s) | about 5 frames after the hit |
| `RemnantCombo1Seq2` | Quick right claw | about 5 (0.17 s) | about 8 frames after the hit |
| `RemnantCombo1Seq3` | Both arms go up, then slam down | about 20 (0.67 s) | Ends the combo |
| `RemnantCombo2Seq1` | Drops to all fours, then leaps, from 3.5 to 5.5 m | about 24 (0.80 s) | about 8 frames after the hit |
| `RemnantCombo2Seq2` | Claws upward as he lands | about 14 (0.47 s) | Ends the combo |
| `RemnantCombo3Seq1` | Low swipe while scurrying to his right | about 15 (0.50 s) | about 8 frames after the hit |
| `RemnantCombo3Seq2` | Backhand claw back toward the player | about 14 (0.47 s) | Ends the combo |
| `RemnantCombo4Seq1` | Thrashes both arms all around him | about 14 (0.47 s) | Ends the combo |

- [ ] **[MUST] `RemnantIdle`, `RemnantRun`**: movement loops. Hunched and twitching, and a lurching run. They do most of the work of making him look feral. He keeps the shared `Walk`.
- [ ] **[MUST] `RemnantCombo1Seq1`, `RemnantCombo1Seq2`, `RemnantCombo1Seq3`**: the frenzy, his main attack.
- [ ] **[MUST] `RemnantCombo2Seq1`, `RemnantCombo2Seq2`**: the pounce. The crouch is the tell.
- [ ] **[MUST] `RemnantCombo3Seq1`, `RemnantCombo3Seq2`**: the scramble. Always to his right, so it can be learned.
- [ ] **[MUST] `RemnantCombo4Seq1`**: lashes out at players beside or behind him. He ends facing the way he started.

**How the frenzy works**
- **The two claws are a stun-lock:** if `Seq1` hits, `Seq2` is guaranteed. `Seq2` must land **at most 0.40 s (12 frames) after `Seq1`**, so it has almost no wind-up.
- **After `Seq2` the player can always dodge:** whatever comes next lands **at least 0.65 s (20 frames) later**.
- **The count varies:** after `Seq2` he either slams, or claws twice more and then slams. The tell is both arms going up. The second pair of claws can be dodged too, so the longest lock is two hits.

**Openings:** about 1 s after the slam, with his hands on the floor, and about 1.3 s after a missed pounce.

### G5. Spear and tower shield elite (PENDING)

**Don't animate or wire this yet.** It's optional, not approved, and not counted in the totals. The user will discuss it after the approved enemies are done. Proposal so far:

- **Role:** the wall. He makes the player come to him, then pokes from behind the shield. In-game height: 2.5 m.
- **Combo 1, shield pokes:** two thrusts over the raised shield. Long reach, light damage.
- **Combo 2, shield charge:** runs in behind the shield from 4 to 6 m, then a wide spear sweep.
- **Combo 3, shield slam:** drives the shield into the ground to push close players away. Open for about 1.5 s.
- **Clips:** 5 attacks, plus a guarding idle and a guarding walk.
- **Needs:** a spear model, and code to stay guarded while attacking. The tower shield model, blocking and posture breaks already exist.

Until then, the current shield elite stays as it is.

---

## H. NPCs and world

Nothing is required. Ask the teammates before making any of these, because they own the scripts that would play them.

- [ ] **[OPTIONAL] `Hammering`**: Blacksmith loop.
- [ ] **[OPTIONAL] `Talk`**: shared by the Blacksmith and the Ghosts, 2 to 3 s loop.
- [ ] **[OPTIONAL] `PullLever`**: Orin, for the levers and shortcuts.
- [ ] **[OPTIONAL] `PushThrough`**: Orin, for fog gates.
- [ ] **[OPTIONAL] `PickUp`**: Orin, for item orbs.
- [ ] **[OPTIONAL] `EndingRest`**: Orin sitting against the stone slab in the true ending. A single held pose is enough.

---

## Rules for every clip

- **Read first:** `.agents/skills/blender-soulslike-animation/SKILL.md` for the rig, style and timing.
- **30 FPS, in place.** The code moves the character. The grab victim clips have their own rule. Height changes on `HumanoidRootPart` are fine, but start and end at the same spot on the floor.
- **Exact names.** The action in the FBX must match the clip name. Don't add `_Upper`: the code makes those.
- **Which rig:** use Orin's rig for A, B, E and F. Use **Geron's own rig** (`Geron-rig.fbx`) for C, except `GeronGrabVictim`, which is on Orin's, because his proportions differ. The build would otherwise place his joints where Orin's are, which matters most for two-handed grips.
- **Attacks start and end in the character's idle pose**, except combo follow-ups, which start from the previous swing.
- **Timings marked "about" are targets.** The hit times are set in data afterwards, so match the feel first and write down the frames where the blade is dangerous.

### Getting a clip into the game

1. Export the FBX to the file named in its group. Put new clips in the new files, so you don't have to re-export `Actions.fbx`. I didn't find a `.blend` source for that one.
2. Add a line to `clips` in the `character.json` of **every** character that inherits it, in the same form as the existing lines. A line that points to a missing action stops the build.
3. Run `npm run build:character -- Orin`, changing the name for each character. This overwrites that character's `.glb` **and** `.blend` in `public/models/`, so keep your working files somewhere else.

### What works as soon as it's built

| Clips | Code needed? |
| :--- | :--- |
| `GetUp_Back`, `GetUp_Front`, `Roll_Heavy`, `Punch_Right`, `Punch_Left` | No, they replace the temporary ones by name |
| Everything in C, D, E and F | Yes: the boss framework, then a config for each boss |
| Everything in G | Yes, Phase 2 below |
| Everything in H, and the other optional Orin clips | Yes |

### Check after building

1. The build prints `BUILD_OK` and lists the new clip.
2. `GetUp_*`: riposte and backstab an enemy that survives. There's no jump between the fall and the rise.
3. `Roll_Heavy`: go over half equip load and roll. His feet don't slide at the end.
4. `Punch_*`: unequip both hands and chain punches. The hit lands when the arm is extended.

## Timing sheet

**The animation session fills this in. The wiring session reads it.** Write frames at 30 fps, counted from 0, read from the finished clip in Blender. The numbers in group G are only targets.

| Column | Meaning | Becomes (frame ÷ 30) |
| :--- | :--- | :--- |
| Length | Last frame | `stateDuration` |
| Hit | First and last frame where the weapon is dangerous | `activeStart`, `activeEnd` |
| Chain | First frame where the next sequence may take over | `comboWindowStart` |
| Step | First and last frame where the body should travel forward | `lungeStart`, `lungeDuration` |
| Reach | Metres from his centre to the tip at full extension, measured on the unscaled rig | `maxRange`, after multiplying by in-game height ÷ rig height |
| Hold | Frame where the drift starts. Only for held attacks | `hold.at` |

| Clip | Length | Hit | Chain | Step | Reach | Hold |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| `BanditCombo1Seq1` | 36 | 12–14 | 18 | 9–12 | 0.92 | no |
| `BanditCombo1Seq2` | 32 | 5–7 | 11 | 3–5 | 1.06 | no |
| `BanditCombo1Seq3` | 44 | 5–8 | none | 2–5 | 1.46 | no |
| `BanditCombo2Seq1` | 46 | 15–18 | 21 | 7–14 | 1.46 | no |
| `BanditCombo2Seq2` | 38 | 5–7 | none | none | 1.09 | no |
| `BanditCombo3Seq1` | 42 | 12–15 | 20 | 7–11 | 0.73 (shoulder) | no |
| `BanditCombo3Seq2` | 48 | 18–20 | none | 15–18 | 1.11 | no |
| `GuardCombo1Seq1` | 53 | 15–18 | 23 | 13–18 | 1.86 | no |
| `GuardCombo1Seq2` | 52 | 14–18 | 22 | 12–17 | 1.73 | no |
| `GuardCombo1Seq3` | 54 | 15–18 | none | 13–18 | 2.21 | no |
| `GuardCombo2Seq1` | 60 | 19–22 | 28 | 4–18 | 2.29 | no |
| `GuardCombo2Seq2` | 52 | 14–17 | none | 8–13 | 1.87 | no |
| `GuardCombo3Seq1` | 54 | 14–19 | none | none | 1.74 | no |
| `GuardCombo4Seq1` | 78 | 30–32 | none | 27–31 | 2.05 | no |
| `GreatswordEliteCombo1Seq1` | 76 | 24–29 | 34 | 18–23 | 2.49 | no |
| `GreatswordEliteCombo1Seq2` | 70 | 18–23 | 28 | 13–17 | 2.47 | 6 |
| `GreatswordEliteCombo1Seq3` | 74 | 24–27 | none | 19–23 | 2.63 | 12 |
| `GreatswordEliteCombo2Seq1` | 70 | 24–27 | 34 | 4–22 | 2.77 | no |
| `GreatswordEliteCombo2Seq2` | 66 | 18–23 | none | 13–17 | 2.49 | 6 |
| `GreatswordEliteCombo3Seq1` | 80 | 30–33 | 45 | 25–29 | 2.63 | 18 |
| `GreatswordEliteCombo3Seq2` | 66 | 16–19 | none | 11–15 | 2.49 | no |
| `GreatswordEliteCombo4Seq1` | 46 | 17–20 | none | 13–15 | 0.97 (pommel) | no |
| `RemnantCombo1Seq1` | 36 | 14–16 | 19 | 10–14 | 1.02 | no |
| `RemnantCombo1Seq2` | 34 | 5–7 | 13 | 2–5 | 1.04 | no |
| `RemnantCombo1Seq3` | 54 | 20–23 | none | 16–20 | 1.10 | no |
| `RemnantCombo2Seq1` | 64 | 24–26 | 32 | 16–26 | 0.99 | no |
| `RemnantCombo2Seq2` | 64 | 14–17 | none | 13–18 | 0.91 | no |
| `RemnantCombo3Seq1` | 44 | 15–17 | 23 | 4–14 | 0.96 | no |
| `RemnantCombo3Seq2` | 42 | 14–17 | none | 10–13 | 1.00 | no |
| `RemnantCombo4Seq1` | 52 | 14–24 | none | none | 0.92 | no |
| `GeronCombo1Seq1` | 54 | 20–23 | 29 | 15–19 | 7.82 (4.83 m) | no |
| `GeronCombo1Seq2` | 72 | 20–26 | 32 | 15–22 | 7.47 (4.61 m) | no |
| `GeronCombo1Seq3` | 80 | 25–27 | none | none | 8.17 (5.04 m) | 15 |
| `GeronCombo2Seq1` | 80 | 29–33 | none | 4–28 | 8.95 (5.52 m) | no |
| `GeronCombo3Seq1` | 64 | 20–27 | none | none | 7.14 (4.41 m) | no |
| `GeronCombo4Seq1` | 56 | 21–24 | none | 17–22 | 3.59 (2.21 m, butt) | no |
| `GeronSlam` | 100 | 31–34 | none | 27–29 | 8.11 (5.01 m) | 21 |
| `GeronFlurry` | 68 | 14–16, 24–26, 34–37 | none (stop at 21/31) | 13–15, 33–35 | 8.48 (5.24 m) | no |
| `GeronSpin` | 76 | 24–42 | none | none | 7.47 (4.61 m) | no |
| `GeronGrab` | 60 | 24–30 (catch) | none | 16–22 | 2.23 (1.38 m, L hand) | no |

Geron's rows are on his own rig (4.86 BU tall = 3.0 m in-game, 8.1 BU / 5 m halberd), exported to `public/animations/enemies/Geron.fbx` and wired in by Task 2.10. All 15 Geron rig clips are in `Geron.blend` (`GeronIdle` 60 loop, `GeronWalk` 40 loop, `GeronIntro` 75, `GeronPhase` 60 [slam at f18, roar f24–42], `GeronGrabHit` 90 [hits f12 squeeze, f60 slam], plus the 10 attacks above). Paired `GeronGrabVictim` (90, on unscaled `Orin-Rig.fbx`, ending bone-for-bone identical to `GetUp_Back` frame 1, player placed 1.35 m / 2.19 BU in front facing Geron) is in `GeronGrab_Paired.blend`, exported to `public/animations/enemies/GeronGrab_Victim.fbx`.

| `FirstRemnantCombo1Seq2` | 70 | 21–27 | 32 | none | 7.44 (4.59 m) | no |
| `FirstRemnantCombo1Seq3` | 85 | 43–44 | none | 14–40 | 7.04 (4.35 m) | no |
| `FirstRemnantCombo1Seq3Far` | 66 | 19–21 | none | 8–17 | 7.23 (4.46 m) | no |
| `FirstRemnantCombo2Seq1` | 70 | 27–31 | 37 | 6–25 | 7.42 (4.58 m) | no |
| `FirstRemnantCombo2Seq2` | 80 | 14–19 | none | none | 7.34 (4.53 m) | no |
| `FirstRemnantCombo3Seq1` | 76 | 23–30 | 34 | 17–24 | 7.35 (4.54 m) | no |
| `FirstRemnantCombo3Seq2` | 70 | 18–25 | none | 13–19 | 6.92 (4.27 m) | 7 |
| `FirstRemnantCombo4Seq1` | 90 | 28–30 | none | 24–27 | 7.27 (4.49 m) | 18 |
| `FirstRemnantTurnSweep` | 70 | 18–35 | none | none | 7.46 (4.61 m) | no |
| `FirstRemnantRollSlash` | 66 | 20–25 | none | 15–22 | 7.24 (4.47 m) | no |
| `FirstRemnantBurst` | 110 | 36–39 (ring) | none | none | 6.98 (4.31 m) | 24 |
| `FirstRemnantGrab` | 78 | 31–35 (catch) | none | 10–29 | 8.26 (5.10 m, tip) | no |

First Remnant's rows are on `__Orin_Armature` (4.86 BU tall = 3.0 m in-game, `RemnantGreatsword.glb` 5.70 BU / 3.52 m grip-to-tip), in review, not exported yet. All 17 First Remnant clips are in `Enemies/King/FirstRemnant.blend` (`FirstRemnantIdle` 90 1H loop, `FirstRemnantWalk` 48 gliding loop, sword on the shoulder, `FirstRemnantRise` 90, `FirstRemnantDesperate` 45, `FirstRemnantGrabHit` 102 [hits f0 thrust, f43 dark blast, f63 slam and release], plus the 12 attacks above; `RemnantGreatsword_PREVIEW` excluded on export). Paired `FirstRemnantGrabVictim` (102, on unscaled `Orin-Rig.fbx`, ending bone-for-bone identical to `GetUp_Back` frame 1, player placed **2.5 m** / 4.05 BU in front facing the boss, not 1.35 m like Geron's) is in `Enemies/King/FirstRemnantGrab_Paired.blend`. **Polished 2026-12-22** after the user's review: no head tilt or snaps in any clip, and the walk, combo 1 to 4, turn sweep, roll slash and grab redone (see the pose sheet). The grab was then replaced with the leaping thrust, and the mid-air pose of `FirstRemnantCombo1Seq3` with the user's own, with a dragging spin before it.

---

# Phase 2: Wiring

**Status:** IN PROGRESS (the Bandit, Guards, greatsword elite and Remnant are done; only the pending spear and tower shield elite, G5, is left). Start an enemy once its clips are baked and its timing rows are filled in.

### Partial wiring order (agreed with the user)

| Step | Content | Status |
| :--- | :--- | :--- |
| P1 | Bake the clips: `Guard` (shared clips, `GreatswordIdle_2H`, 7 guard clips, 8 elite clips) and `Remnant` (10 clips). Both elites and the Guard share `Guard.glb`. | DONE |
| P2 | AI features the three need: Task 2.1 (`chainOnHit`, `chainRange`, `recovery`, `noteSwing`), 2.4 (`rearAngle`), 2.6 (`hold`), 2.8 (`hitboxes`, `maxPerCombo`, `lungeAngle`). Every field optional, so nothing existing changes | DONE |
| P3 | Task 2.5: Guard Knight and Veteran | DONE |
| P4 | Task 2.7: greatsword elite | DONE |
| P5 | Task 2.9: Remnant | DONE |
| P6 | Tasks 2.2 and 2.3: Bandit (clips baked into `Bandit.glb`, moveset, config, greybox spawn) | DONE |

Review gate after every step.

**P6 result (Tasks 2.2 and 2.3):** new `movesets/bandit.js` (`BANDIT_MOVESET`, 7 moves, the dagger) and `bandit.js` (id `bandit`), listed in `ENEMY_CONFIGS` and spawned alone in the greybox at (-26, -4). `Bandit/character.json` got the 7 clip lines and `Bandit.glb` was rebuilt. No change to `EnemyAI.js`, the schema or `Engine/`.
- Frames from the timing sheet ÷ 30, with the plan's damage, poise damage, severity, weights and `recovery`. No `windup`, `swing` or `hold`, so the lock stays as measured.
- Hit gaps: 0.37 s in combo 1 and 2 (at most 0.40), hitting with 0.05 to 0.08 s of the player's stagger left. `combo3_seq1` to `seq2` is 0.87 s, so the overhead stab can be dodged.
- Steps use `lungeHome` so he stops at knife distance: standoff 1.2 m on slashes, 1.4 m on the flurry's stab, 1.3 m on the leap, 0.95 m on the rip and the shove. The rip only reaches about 1.1 m: with 1.2 it missed a locked player.
- Openings: `stateDuration` is cut on the last moves (`combo1_seq3` 1.117 s, `combo2_seq2` 0.883, `combo3_seq2` 1.217).
- Mine, not the plan's: `attackCooldown` 1.0 (plan 0.5, because the other enemies' pauses were lengthened after play-testing), `maxStamina` 240 (plan 120, doubled like the others), `chargeSpeed` 6.0, `attackRange` 2.0, stamina costs 10 to 18, shard drop chance 0.3, the shoulder hitbox (radius 0.24) and the knife hitbox radius 0.12.
- **Dagger size (user request):** scale 0.75 in the game (posed at 0.65), hitbox tip z -0.48 (was -0.42), for about 7 cm more reach. Damage and timings are unchanged.
- Baked clips start one frame late (the first key is at 0.033 s), for every enemy built this way. The default `hitboxDelay` makes up for it.
- Checked by stepping the running greybox: the flurry took 34 health in 32 of 32 tries and combo 2 took 26 in 31 of 32 (standing, walking, jogging, strafing). A blocked flurry costs no health, the shove costs 31 stamina through the Kite Shield, a parry stuns him, a roll avoids the first slash, sprinting away escapes, and two Bandits never locked the player for longer than one flurry (1.25 s). Not checked: how it feels to play, and the other enemies.

**P4 result (Task 2.7):** new `movesets/greatsword_elite.js` (`GREATSWORD_ELITE_MOVESET`, 8 moves; idle `GreatswordIdle_2H`, weapon block copied from `greatsword_knight.js`, which stays for the training boss). `elite_greatsword.js` now uses `Guard.glb`, `height` 2.5, keeps its id, 850 health, 340 stamina and its tint.
- Frames from the timing sheet ÷ 30. `hold` is on `combo1_seq2` (at 0.2 s), `combo1_seq3` (0.4), `combo2_seq2` (0.2) and `combo3_seq1` (0.6), each with lengths `[0, 0.35, 0.7]`, and always before the step. `combo1_seq3` and `combo3_seq1` are unparryable and glow. No `windup` on any move, because the clips have their own.
- Hit gaps (`comboWindowStart - activeStart` plus the next `activeStart`, with a hold of 0): 0.93, 1.13, 0.93 and 1.03 s, all above 0.65.
- Openings: `stateDuration` is cut on the last move of each combo, as for the Guards (`combo1_seq2` 1.217 s, `combo1_seq3` 2.05, `combo2_seq2` 1.417, `combo3_seq1` 2.25, `combo3_seq2` 1.283, `combo4_seq1` 0.617).
- `chainRange`: `combo2_seq2` 5.2 (plan 4.2) and `combo3_seq2` 3.4 (plan 2.8), larger by the tuning rule above.
- `combo4_seq1` uses `hitboxes` on `RightHand` (toward the pommel, `bladeTip` z +0.35, radius 0.16) and `LeftHand` (radius 0.18). These shapes are my guess: check them with `]`.
- Step speeds are first guesses: `combo2_seq1` `lungeSpeed` 6.5 over 0.6 s (about 3.2 m), the rest 5.5 to 7.
- Not changed: his `ai` block (`attackCooldown` 0.9, `attackRange` 3.3), unlike the Guards' `GUARD_AI`.
- Checked: `npx vite build` passes, and the greybox loads with no console errors. Not checked in game: the checks below, the greatsword's fit on the Guard's hands, and whether the 2.5 m model fits the L07 to L08 passage near x 260, z -39 (it was 2.4 m).

**P5 result (Task 2.9):** new `movesets/remnant.js` (`REMNANT_MOVESET`, 8 moves, `weapon: null`, idle `RemnantIdle`, jog `RemnantRun`) and `remnant_knight.js` now uses it: name "Remnant", same id and 2.2 m, 300 health, 12 poise, 70 posture, 280 stamina (doubled earlier), 110 memories, `ai` `attackRange` 2.4, `chaseSpeed` 4.9, `attackCooldown` 0.5. Not changed: `Engine/`, any other enemy.
- Frames from the timing sheet ÷ 30. Every move has its own claw hitbox: `LEFT_CLAW` and `RIGHT_CLAW` on `LeftHand` and `RightHand`, `bladeBase` y 0.08 to `bladeTip` y 0.33 (about 0.25 m along the hand bone, which I took to be its local Y, because the sword grip sits at y 0.18), radius 0.14. Check them with `]`.
- `combo1_seq1`: `chainOnHit`, `maxPerCombo` 2, `hitboxDelay` 0.15 (its active window is only 2 frames; `combo1_seq2` has the same). Gaps: seq1 to seq2 0.33 s (at most 0.40), seq2 to seq3 0.93 s, seq2 to seq1 0.73 s, `combo2_seq1` to `seq2` 0.73 s, `combo3_seq1` to `seq2` 0.73 s.
- Openings (`recovery`, with `stateDuration` cut): `combo1_seq3` 1.0 s (1.417), `combo2_seq1` 1.3 (1.817, only when the claw doesn't follow), `combo2_seq2` 0.8 (1.017), `combo3_seq2` 0.7 (0.917), `combo4_seq1` 0.7 (1.15).
- `combo2_seq2` `chainRange` 3.4 (plan 2.6), by the tuning rule. `combo2_seq1` step: `lungeSpeed` 12 over 0.333 s, about 3.3 m, a first guess. `combo3_seq1` `lungeAngle` 70, `lungeSpeed` 4.5 (about 1.2 m, a guess). `combo4_seq1` `rearAngle` 60, 0 to 2.0 m, no step.
- Stamina costs are mine (10, 10, 20, 22, 14, 14, 14, 18).
- **Tuning after the first play-test:** claw hitboxes 0.35 m long with radius 0.26 (was 0.25 and 0.14). Every move has `swing {at, speed}` of 1.25 to 1.35 (the pounce 1.35, with `lungeSpeed` 19, about 5.2 m); `comboWindowStart` of `combo1_seq2` (0.5), `combo2_seq1` (1.2) and `combo3_seq1` (0.867) was delayed so the faster clips still leave 0.65 s between hits. `ai`: `chaseSpeed` 7.0, `chargeSpeed` 8.5, `chargeDuration` 4, `walkSpeed` and `backOffSpeed` 3.4, `turnRate` 220, `pivotDuration` 0.3, `pivotTurnTime` 0.18, `attackCooldown` 0.35, `pressChance` 0.95, `passiveMin` 0.3 and `passiveMax` 0.9. The greybox Remnant stands alone at (24, -12) with no pack.
- **Scramble and retreating players:** `combo3_seq1` has `lungeAngleEnd` 10 (the step starts 70 deg to his right and curves in toward the player, `lungeSpeed` 5.5). New optional move field `lungeHome { standoff, max, from }` (`_updateAttack()`): from clip time `from` (default `lungeStart`) to the end of the step, he closes in to be `standoff` metres away when the hitbox starts, matching the speed the player backs away at, at most `max` m/s. The five claw moves and the scramble use `{ standoff 1.1, max 7.5, from 0 }`, and `lungeDuration` lasts through the hit on the claws. Measurements: `ANIMATIONS_ISSUES.md`, ISSUE-1.
- **Openings between combos (user request, supersedes the values above):** `attackCooldown` 1.3 (was 0.35), `maxStamina` 200 (was 280), `staminaRegenDelay` 1.5, `staminaRegen` 50, `windedRecoverFraction` 0.45. Simulated against a player who stands still (3 runs of 90 s): last hit to next combo start 1.9 s on average (was 0.9), winded for 3.2 s (was 6.6) about every 10 s (was 15). Keep `staminaRegenDelay` above `attackCooldown`, or the pause refills him and he rarely tires.
- **Claw after the pounce (user request):** `combo2_seq2` has `windupSpeed` 0.75, so its hitbox starts about 0.61 s into the move instead of 0.48 s. `combo3_seq2` (the backhand after the scramble) has 0.7 for the same extra 0.13 s: 0.59 s instead of 0.46 s.
- Checked (first version): `npx vite build` passes and the greybox loads with no console errors. Not checked in game: the checks below, the hitbox shapes, and the pounce and scramble distances.

**Tuning after play-testing P4 (user-approved; supersedes the `hold` lines in the P4 result above).**
- **The elite's random holds are removed.** The plan's `hold` (random 0, 0.35 or 0.7 s) made the wind-ups feel random, but the aim was the *impression* of unpredictability at first glance, with patterns that stay consistent and learnable. Every move's wind-up is now the same each time. The `hold` code in `EnemyAI.js` and the schema stays, unused by the elite, and Task 2.6 and its check list (3, 4) no longer apply to him. Any random element should come from which combo he picks and whether he chains, never from a move's own timing.
- **New move fields** (`EnemyConfigSchema.js`, used in `_updateAttack()` in `EnemyAI.js`): `swing: { at, speed }` plays the clip faster from clip time `at` (the lunge distance and the opening length are kept), and `windupSpeed` plays the clip before `at` at that speed. `_cancelAttack()` and `_startAttackMove()` put the clip back to 1. The timer stays in clip time. A move with `windup` is not affected.
- **Elite values** (`movesets/greatsword_elite.js`): `swing.at` is each move's `lungeStart`, speed 1.7 on the sweeps and `combo3_seq2`, 1.5 on the two slams, 1.4 on the thrust (`at` 0.65, after the strides). Wind-up speed per sequence: sequence 1 is the clip's own speed (1.0), sequence 2 is faster (`combo1_seq2` 1.15, `combo2_seq2` and `combo3_seq2` 0.9, matched), sequence 3 is slow (`combo1_seq3` 0.7), and the thrust's strides are 0.85.
- **Accurate slams:** `combo1_seq3` and `combo3_seq1` have `aimOffset: 0` and a new `freeTurn: true` (ignores the combo turn budget in `_updateAttack()`), so they steer fully onto the player until just before the swing.
- **Steering:** the body now locks onto the player's real position (normal lock-on) and only blends into the predicted swing direction over the last `predictBlendTime` (0.35 s) before the aim commits, capped at `predictAngleMax` (35 deg) from the real bearing. Openers also spend a turn budget (`chainTurnLimit`, 150 deg) of their own. Defaults in `DEFAULT_ENEMY_CONFIG.ai`.
- **Guards:** the Veteran's slam wind-up is 1.2 s (was 1.5, every later time moved up by 0.3), and `combo2_seq2` has `windupSpeed` 0.7 until clip time 0.4.
- **Player roll:** `roll` and `rollHeavy` in `config/player/config.json` have `leapDuration` (the landing, equal to the i-frame end), `leapSpeed`, `rollSpeed` and `leapBlend`, used in `PlayerControls.js`. Normal 0.433 s at 7.3 then 2.8, heavy 0.42 s at 5.6 then 1.75.
- **Hilt strike:** `combo4_seq1` is `closeOnly` (new flag, with `closeChance` 0.6, rolled every time he is ready to swing while the player stands within reach, at most every 0.25 s): never planned from afar, rolled when the player is within `maxRange` 1.3 m. The clip was re-exported (47 frames): wind-up frames 3 to 13, strike frames 14 to 19, then a hold. New times: `lungeStart` 0.4, `activeStart` 0.467, `activeEnd` 0.6, `stateDuration` 0.75. The hitbox shapes are still my guess: check them with `]`.
- **Chase fix:** an opener with a short reach (the hilt strike, 1.6 m) left him strafing and chasing at 2.5 m forever. In `_updateChase()` the strafe distance is now `min(attackRange * 0.75, opener.maxRange)`.
- **Elite `ai`:** `attackCooldown` 0.9 -> 1.8, so he waits longer between combos.

**Tuning after play-testing P2 and P3 (user-approved, supersedes the numbers in the P3 result below).** Defaults are in `DEFAULT_ENEMY_CONFIG` (`EnemyConfigSchema.js`), so every enemy gets them; a Guard value is in `movesets/guard.js`.
- **Stamina:** default pool 140 → 280, and every config doubled (Hollow Knight and Remnant 280, shield elite 300, greatsword elite 340, Guards 320). The Guards also have cheaper swings (16 to 28), `staminaRegen` 48, `staminaRegenDelay` 0.4 and `windedRecoverFraction` 0.4 (`GUARD_AI`).
- **Combo reach:** `ai.chainRangeMargin` 1.5 m replaces the fixed 0.5 m past `maxRange`. `combo2_seq2` `chainRange` 3.8 → 4.8. For P4 and P5, use larger `chainRange` values than the tables below (the elite's 4.2 and the Remnant's 2.6) for the same reason.
- **Steering on the fly:** every sequence keeps steering until `chainTrackLead` 0.04 s before its swing. `chainTurnLimit` 150° is now one budget for the whole combo, spent by follow-ups only. `attackTurnRate` 600°/s (openers), `chainTurnRate` 900°/s, `attackTurnSmoothing` 30, `openerPredict` 1.0 and `chainPredict` 1.0 (aim at the player's smoothed velocity times the time to the swing, at most `predictLeadMax` 0.6 s), `chainPredictMax` 2.2 m. The player also steers until 0.04 s before the swing's `activeStart` (`combat.aimCommitLead`).
- **Hitbox:** enemy hitboxes start `ai.hitboxDelay` = ⅓ into the active window. A move may set its own `hitboxDelay`: `combo1_seq1` uses 0.45. The player has no delay. `ai.aimOffset` 0.25 m aims a little to the enemy's left.
- **Guards:** `ai.attackCooldown` 1.4, `pressChance` 0.55, `passiveMin` 1.2 and `passiveMax` 2.6 (`GUARD_AI`). Their sword is `GUARD_SWORD_WEAPON`: scale 1.25 of the shared fit, hitbox `radius` 0.07, tip 3 cm past the blade.
- **Longer tells:** `windup` added to `combo1_seq1` (0.4 clip seconds over 0.55), `combo2_seq1` (0.45 over 0.8, with `lungeSpeed` 4.2 and every later time shifted by 0.35) and `combo4_seq1` (0.9 over 1.5). The greatsword elite's old glowing overhead (`greatsword_knight.js`) has 0.53 over 1.4. Times in a move with a `windup` are real time: a time after the slowed part is the clip time plus `duration - clipTime`.

**P3 result (Task 2.5):** new `movesets/guard.js` (`GUARD_MOVESET`, 7 moves, straight sword weapon copied from `STRAIGHT_SWORD_WEAPON`, no `windup`, no `chainOnHit`), `guard_knight.js` (combos 1 to 3, `height` 2.1, untinted, 400 health, 32 poise, 95 posture, 160 stamina, 150 memories) and `guard_veteran.js` (all four combos, `height` 2.2, tint multiply 0.6, 560 health, 45 poise, 120 posture, 240 memories). Both are in `ENEMY_CONFIGS` and spawned alone in the greybox at (-26, -26) and (24, -26), outside the other enemies' aggro range.
- Frames from the timing sheet ÷ 30. The sheet's reach was not used for `maxRange`: the opener ranges are the plan's (2.7 m, 3 to 5 m, 1.2 to 2.9 m), and `rearAngle` 60 with 0 to 2.4 m for the spin.
- Hit gaps (`comboWindowStart - activeStart` plus the next `activeStart`): `combo1_seq1` to `seq2` 0.73 s, `seq2` to `seq3` 0.77 s, `combo2_seq1` to `seq2` 0.77 s, all above 0.65.
- Openings: `stateDuration` was lowered on the last move of each combo so that its tail plus `RECOVER` equals the plan's `recovery` (`combo1_seq3` 1.05 s of a 1.8 s clip, `combo2_seq2` 0.917, `combo3_seq1` 0.883, `combo4_seq1` 1.917). The cut blends into idle over 0.2 s.
- Step speeds are my first guesses: `combo2_seq1` `lungeSpeed` 6.5 over 0.467 s (about 2.5 m), the thrusts 4.5 to 6. Tune them with the checks below.
- Choices the plan didn't give: `attackRange` 2.7, shard drop chance 0.5 (knight) and 0.8 (veteran), `staminaCost` 26 to 40, veteran stamina 160.
- Checked: `npx vite build` passes, and the greybox loads with no console errors. Not checked in game: the checks below, and the straight sword's fit on the Guard's hand.

**P2 result (`EnemyAI.js`, `EnemyConfigSchema.js`, no `Engine/`):** all new move fields are optional and mapped in `createEnemyConfig()`.
- `chainOnHit`: `_applyHits()` sets `_moveLanded` when `takeDamage()` returns above 0 and the player's state is `STAGGER`. `_pickFollowupMove()` then skips the `comboChance` roll and the stamina check, `_startAttackMove(move, followup, free)` skips its stamina check, and `noteSwing()` is called. Cleared in `_startAttackMove()` and `_cancelAttack()`.
- `chainRange` replaces `maxRange + 0.5` for the follow-up and always applies. `maxPerCombo` counts uses per move id in `_comboUses`, cleared when an opener starts.
- `recovery`: `RECOVER` lasts `max(recoverDuration, recovery - (stateDuration - activeEnd))`.
- `rearAngle`: `_pickOpenerMove()` and `minOpenerCost` skip these moves. `_tryRearMove()` runs before both `_enterPivot()` calls (`update()` pivot check and `_updateChase()`), needs range, cooldown, stamina, token, sight and `canSwing()`, and rolls `rearChance` once per turn (`_rearRolled`, cleared when the player is back within `attackFacing`). A rear move doesn't track the player during its wind-up.
- `hold: { at, lengths }`: a random length, never the last one used (`_lastHoldLength`). From `hold.at`, `_tickHold()` sets the clip's `timeScale` to 0.1 and advances `attackTimer` at a tenth. `_endHold()` is called from `_cancelAttack()` and `_startAttackMove()`. Turning toward the player continues during the hold.
- `hitboxes: [...]`: `_checkBladeHitbox()` loops over them, each slot with its own previous position and debug wireframe in `_blades`. A move without it uses `hitbox` or the weapon as before.
- `lungeAngle`: only the `attackTrail` direction changes (`facingYaw - angle`, positive to his right).

Checked: `npx vite build` passes, and the schema returns inert defaults for a move that uses none of them. Not checked in game: nothing uses these fields until P3 to P5.

**P1 result:** `Guard/character.json` and `Remnant/character.json` got the clip lines, and both were rebuilt (`BUILD_OK`, clip lists printed). `Guard.glb` now carries `Idle Walk Jog Sprint Fall Land Stagger GuardBreak Death CriticalVictim BackstabVictim GetUp_Back GetUp_Front GreatswordIdle_2H`, `GuardCombo1Seq1`..`GuardCombo4Seq1` and `GreatswordEliteCombo1Seq1`..`4Seq1`. `Remnant.glb` additionally has `RemnantIdle`, `RemnantRun` and `RemnantCombo1Seq1`..`4Seq1`. The Remnant keeps its `SwordSeq1/2/Heavy` lines until `remnant_knight.js` stops using them. The Guard has no `Roll`, `Backstep` or straight-sword clips, since enemies don't use them. No game code reads these clips yet, and `npx vite build` passes.

**Also read:** the timing sheet, group G, `Game/data/enemies/movesets/sword_knight.js` (the pattern to copy), `EnemyConfigSchema.js`, and in `EnemyAI.js`: `_pickFollowupMove`, `_startAttackMove`, `_updateAttack`, `_applyHits`

### Where the timings live

| What | Where |
| :--- | :--- |
| Frames for each clip | The timing sheet above |
| Attack timings, range, damage, next moves | `attacks` in `Game/data/enemies/movesets/<enemy>.js` |
| Health, poise, speed, pauses between attacks | `stats`, `ai` and `behavior` in `Game/data/enemies/<enemy>.js` |
| Defaults for anything left out | `DEFAULT_ENEMY_CONFIG` and the attack mapping in `EnemyConfigSchema.js` |
| How long a hit locks the player | `triggerStagger(0.45)` in `Player.takeDamage()` |
| Checking against the swing | Press `]` in-game: the blade's hitbox is drawn only while it's dangerous |

If a row is empty, ask the user. To estimate one, step through the clip in Blender and have the user confirm it. Clip lengths alone don't tell you when a hit lands.

### Gotchas
- `createEnemyConfig()` copies attack fields one by one. Every new field below must be added to that mapping, or it's silently dropped.
- `windup` stretches the start of a clip, which shifts every later time. Leave it out for the Bandit, so the sheet's numbers can be used directly.
- `takeDamage()` also returns a number above 0 for a partly blocked hit, so the return value alone can't tell whether the hit landed.
- `severity` sets both the flinch and the push. At 1.0 the push is about 2 m (12.5 ÷ 6), which is out of knife range.

### Task 2.1: Combos that react to the hit (`EnemyAI.js`, `EnemyConfigSchema.js`)
All three fields are optional. An enemy that doesn't use them must behave exactly as before.
- [ ] **Remember whether the hit landed.** In `_applyHits()`, after `takeDamage()`, set `this._moveLanded = true` if it returned more than 0 and the player's state is now `STAGGER`. That rules out dodges, parries, blocks, and a player who powered through it mid-attack. Clear it in `_startAttackMove()` and `_cancelAttack()`.
- [ ] **`chainOnHit: true`.** In `_pickFollowupMove()`, skip the `comboChance` roll when `_moveLanded` is set. Also skip the stamina check there and in `_startAttackMove()`, so he can't run dry halfway through. `consumeStamina()` already stops at 0.
- [ ] **`chainRange`: stop when the player is too far.** `_pickFollowupMove()` already drops a follow-up when the player is beyond its `maxRange + 0.5`. Use `chainRange` instead when the follow-up has one. This check always applies, even after a landed hit.
- [ ] **`recovery`: the total opening after the last hit,** in seconds, counted from `activeEnd`. The clip's own tail is already part of it, so the `RECOVER` timer is `recovery − (stateDuration − activeEnd)`, and never less than `behavior.recoverDuration`. Without `recovery`, use `behavior.recoverDuration` as today. `attackCooldown` still runs beside it. A combo cut short by distance ends on a move without `recovery`, so he's ready again sooner. If a clip's tail is longer than the opening (the Guard's are), lower `stateDuration` so the tail blends into his idle.
- [ ] **One stun-lock at a time.** Call `coordinator.noteSwing(this.enemy)` when a `chainOnHit` follow-up starts. The group's 0.55 s swing gap then keeps the others from starting a swing during the combo.

### Task 2.2: Bandit moveset (`movesets/bandit.js`, new)
- [x] `BANDIT_MOVESET`: shared animations as in `sword_knight.js`, the knife, and seven attacks with the timings from the sheet. Starting values:

| Move | Opener, range | Next | Damage | Poise damage | Severity | Recovery | Extra |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `combo1_seq1` | Yes, 0 to 1.8 m, weight 1.0 | `combo1_seq2` | 10 | 12 | 0.15 | | `chainOnHit` |
| `combo1_seq2` | No | `combo1_seq3` | 10 | 12 | 0.15 | | `chainOnHit` |
| `combo1_seq3` | No | | 14 | 18 | 1.0 | 1.2 | |
| `combo2_seq1` | Yes, 3 to 5 m, weight 0.7 | `combo2_seq2` | 12 | 14 | 0.15 | | `chainOnHit` |
| `combo2_seq2` | No | | 14 | 16 | 0.9 | 1.0 | |
| `combo3_seq1` | Yes, 0 to 1.6 m, weight 0.4 | `combo3_seq2` | 6 | 60 | 0.3 | | `hitbox` on the left shoulder |
| `combo3_seq2` | No | | 18 | 20 | 1.0 | 0.9 | |

- [x] The flurry's total of 34 is about a third of the 100 starting health. `comboChance` is about 0.7, so he often carries on after a miss too.
- [x] The shove's high poise damage is what drains stamina through a block: about 31 with a Kite Shield (60 × 1.15 × 0.45). No new code is needed.
- [x] Check the lock for combos 1 and 2: `comboWindowStart − activeStart` of one move, plus `activeStart` of the next, must be **0.40 or less**. If the clips are slower, tell the user. Don't lengthen the player's stagger, because every enemy uses it.
- [x] Knife: add its path and fit under `weapon`, with a hitbox about 0.35 m long. Until the model exists, leave out `modelUrl`, as the base `sword_knight.js` weapon does.

### Task 2.3: Bandit config (`bandit.js`, new) and spawn
- [x] `Bandit.glb`, `height: 2.1`, no tint. About 220 health, 18 poise, 60 posture, 120 stamina, `chaseSpeed` 5.2, `attackCooldown` 0.5, 90 memories.
- [x] Add it to `ENEMY_CONFIGS` in `data/enemies/index.js`, and spawn one in the greybox branch of `MainLoop.js`, alone and clear of the other enemies. World placement belongs to the teammates.

### Checks (greybox)
1. `npx vite build` passes.
2. Stand still and take the first slash: all three hits land, you can't act in between, and you lose about 34 health. Combo 2 works the same way.
3. Dodge the first slash: you can always roll the rest, and he stops for about a second.
4. Get hit by the first slash while he's at the edge of his reach, or roll far away mid-combo: he stops instead of slashing the air.
5. After the flurry's last hit, you can always get away before his next attack.
6. Block the flurry: you stay safe. Block the shove: it takes a big piece of stamina.
7. Parry any slash: the combo ends and a riposte opens.
8. Temporarily spawn two Bandits: they never stun-lock you together.
9. Fight the two knights and both elites: no change.

### Task 2.4: Attacks for a player beside or behind (`EnemyAI.js`, `EnemyConfigSchema.js`)
- [ ] New optional move field `rearAngle` in degrees (default `null`). The move is only used when the player is further than that from the enemy's facing, and `_pickOpenerMove()` must skip it otherwise.
- [ ] Today such a player always triggers `_enterPivot()`, in two places: the `pivotAngle` check in `update()` and the end of `_updateChase()`. Before both calls, try a rear move: it must be in range, off cooldown and affordable, and the enemy needs its token, sight and `canSwing()`. Roll its `rearChance` (default 0.5) **once per turn**, not every tick. On success, start it and call `noteSwing()`. Otherwise pivot as today.
- [ ] A rear move doesn't turn toward the player during its wind-up, because the clip does the turning.
- [ ] Leave rear moves out of `minOpenerCost`.

### Task 2.5: Guard Knight (`movesets/guard.js`, `guard_knight.js`, `guard_veteran.js`, all new)
- [ ] Moveset with `STRAIGHT_SWORD_WEAPON` from `sword_knight.js`. Its fit was made for Orin's hand, so check it on the Guard. No `chainOnHit` anywhere. Starting values:

| Move | Opener, range | Next | Damage | Poise damage | Severity | Recovery | Extra |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `combo1_seq1` | Yes, 0 to 2.7 m, weight 1.0 | `combo1_seq2` at 0.85 | 22 | 20 | 0.8 | | |
| `combo1_seq2` | No | `combo1_seq3` at 0.6 | 22 | 20 | 0.8 | | |
| `combo1_seq3` | No | | 28 | 26 | 1.1 | 0.8 | |
| `combo2_seq1` | Yes, 3 to 5 m, weight 0.7 | `combo2_seq2` at 0.7 | 24 | 22 | 0.6 | | |
| `combo2_seq2` | No, `chainRange` 3.8 | | 24 | 22 | 1.0 | 0.7 | |
| `combo3_seq1` | `rearAngle` 60, 0 to 2.4 m | | 24 | 24 | 1.0 | 0.6 | |
| `combo4_seq1` | Yes, 1.2 to 2.9 m, weight 0.4 | | 42 | 60 | 1.5 | 1.2 | `parryable: false`, `telegraph: true` |

- [ ] Check the gap between hits: `comboWindowStart − activeStart` of one move, plus `activeStart` of the next, must be **0.65 or more**. If the clip is too fast, delay `comboWindowStart`.
- [ ] `guard_knight.js`: `Guard.glb`, `height: 2.1`, no tint, combos 1 to 3 only. About 400 health, 32 poise, 95 posture, 160 stamina, 150 memories.
- [ ] `guard_veteran.js`: all four combos, `height: 2.2`, a darker tint, about 560 health, 45 poise, 120 posture, 240 memories.
- [ ] Add both to `ENEMY_CONFIGS`, and spawn one of each in the greybox, each alone.

**Checks (greybox)**
1. `npx vite build` passes.
2. Take the first slash, then roll at once: the second one can always be avoided.
3. Watch combo 1 several times: sometimes the thrust comes, sometimes it doesn't.
4. Back away in a straight line: the thrust reaches you. Rolling sideways avoids it.
5. Circle behind him: he sometimes spins and hits you, and sometimes just turns. He never spins when you're in front.
6. Sneak up on an unaware Guard: the backstab still works.
7. The veteran's slam glows red and can't be parried. The normal Guard never uses it.
8. Fight the Bandit, the two knights and both elites: no change.

### Task 2.6: Held attacks (`EnemyAI.js`, `EnemyConfigSchema.js`)
- [ ] New optional move field:
  ```js
  hold: { at, lengths: [0, 0.35, 0.7] }   // at: seconds into the clip
  ```
- [ ] In `_startAttackMove()`, pick one length at random for a move with `hold`. Never pick the length that same enemy used for its last held attack.
- [ ] In `_updateAttack()`, when `attackTimer` reaches `hold.at`, slow the attack to a tenth for the chosen number of seconds: set the action's `timeScale` to 0.1 **and** add only `dt × 0.1` to `attackTimer`. Then put both back to normal.
- [ ] Keep turning toward the player during the hold, as in any wind-up. The turn limit for follow-ups still applies, so a player who circles is missed.
- [ ] `_cancelAttack()` and `_startAttackMove()` must end a running hold and reset `timeScale`, or a stagger during the hold leaves the clip slowed. `_endWindup()` clears its own reference once the wind-up ends, so store the hold's action separately.

**Why slow the timer too:** every later time (step, hit, chain, end) then stays in step with the clip, whatever length was picked. Nothing in the timing sheet needs a second version.

### Task 2.7: Greatsword elite (`movesets/greatsword_elite.js`, new, and `elite_greatsword.js`)
- [ ] New moveset. Keep `movesets/greatsword_knight.js`, because the training boss in `BOSS_FRAMEWORK_PLAN.md` uses it. Copy its weapon block, and check the fit on the Guard's hand. Starting values:

| Move | Opener, range | Next | Damage | Poise damage | Severity | Recovery | Extra |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `combo1_seq1` | Yes, 0 to 3.3 m, weight 1.0 | `combo1_seq2` at 0.85 | 38 | 40 | 1.0 | | |
| `combo1_seq2` | No | `combo1_seq3` at 0.6 | 40 | 42 | 1.0 | 0.8 | `hold` |
| `combo1_seq3` | No | | 55 | 60 | 1.6 | 1.5 | `hold`, unparryable, `telegraph` |
| `combo2_seq1` | Yes, 4 to 6 m, weight 0.8 | `combo2_seq2` at 0.75 | 40 | 40 | 0.6 | | |
| `combo2_seq2` | No, `chainRange` 4.2 | | 40 | 42 | 1.2 | 1.0 | `hold` |
| `combo3_seq1` | Yes, 1.5 to 3.5 m, weight 0.6 | `combo3_seq2` at 0.7 | 55 | 60 | 1.4 | 1.5 | `hold`, unparryable, `telegraph` |
| `combo3_seq2` | No, `chainRange` 2.8 | | 38 | 40 | 1.2 | 1.0 | |
| `combo4_seq1` | Yes, 0 to 1.6 m, weight 0.5 | | 14 | 24 | 1.0 | 0.5 | `hitbox` on the hands |

- [ ] `combo3_seq2` only follows when the player is close (`chainRange`), so it catches players who rush in too early. From further away, the slam leaves its full opening.
- [ ] The gap rule from Task 2.5 applies with a hold of 0: hits at least **0.65 s** apart.
- [ ] `hold.at` must be after any wind-up and before the step starts.
- [ ] His idle is `GreatswordIdle_2H`, set in the moveset's `animations`. All his clips start and end in it.
- [ ] `elite_greatsword.js`: `Guard.glb`, `height: 2.5` (was 2.4), still 850 health, with a tint that sets him apart from the veteran. Its id stays `elite_greatsword`, so teammates' placements keep working.

**Checks (greybox)**
1. `npx vite build` passes.
2. Watch one held attack ten times: you can tell three different delays apart, the same one never comes twice in a row, and the time from the foot plant to the hit is always the same.
3. Rolling on the foot plant avoids every held attack. Rolling as soon as he winds up gets you hit by the long ones.
4. During a hold the sword still creeps, and the hit lands when the blade arrives at every delay length.
5. Stagger or riposte him, then watch his next attack: it plays at normal speed, with no glow left over.
6. Rush in after the executioner slam: the rising slash comes. Stay 3 m away: it doesn't.
7. Stay glued to him: he uses the hilt strike.
8. His sweeps hit a player standing at close range and at full reach. He's much taller, so check that they don't pass overhead.
9. Fight the Bandit, the Guards, the two knights and the shield elite: no change.

### Task 2.8: Bare hands, repeats and side steps (`EnemyAI.js`, `EnemyConfigSchema.js`)
- [ ] **`hitboxes: [...]`**, an optional list with the same fields as `hitbox` (`bone`, `bladeBase`, `bladeTip`, `radius`), for attacks that use both hands. `_checkBladeHitbox()` loops over them. Each needs **its own** previous position, because sharing one would draw a sweep from one hand to the other. `hitTargets` already stops one move from hitting twice.
- [ ] **`maxPerCombo: 2`**, how often one move may appear in a combo. Count uses per move id, cleared when an opener starts. `_pickFollowupMove()` skips a move that has used them up. This keeps the frenzy from looping forever.
- [ ] **`lungeAngle`**, degrees from his facing for the step (default 0, positive to his right). `_updateAttack()` uses it for `attackTrail` only. His facing and the hitbox stay as they are. The existing edge check still stops him from scurrying off a ledge.

### Task 2.9: Remnant (`movesets/remnant.js`, new, and `remnant_knight.js`)
- [ ] `weapon: null`. Every move then needs its own `hitbox` or `hitboxes` on `LeftHand` or `RightHand`, about 0.25 m long with a 0.14 radius. A move without one falls back to a sword-length hitbox.
- [ ] `animations`: idle `RemnantIdle`, jog `RemnantRun`, and the rest shared. Starting values:

| Move | Opener, range | Next | Damage | Poise damage | Severity | Recovery | Extra |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | :--- |
| `combo1_seq1` | Yes, 0 to 1.9 m, weight 1.0 | `combo1_seq2` at 0.85 | 11 | 12 | 0.15 | | `chainOnHit`, `maxPerCombo: 2`, left hand |
| `combo1_seq2` | No | `combo1_seq3` (weight 1.0) or `combo1_seq1` (weight 1.0) at 0.95 | 11 | 12 | 0.15 | | Right hand |
| `combo1_seq3` | No | | 24 | 30 | 1.2 | 1.0 | Both hands |
| `combo2_seq1` | Yes, 3.5 to 5.5 m, weight 0.8 | `combo2_seq2` at 0.7 | 20 | 22 | 0.5 | 1.3 | Both hands |
| `combo2_seq2` | No, `chainRange` 2.6 | | 16 | 18 | 0.9 | 0.8 | Right hand |
| `combo3_seq1` | Yes, 0 to 2.4 m, weight 0.5 | `combo3_seq2` at 0.8 | 14 | 16 | 0.3 | | `lungeAngle: 70`, right hand |
| `combo3_seq2` | No | | 16 | 18 | 0.9 | 0.7 | Left hand |
| `combo4_seq1` | `rearAngle` 60, 0 to 2.0 m | | 18 | 20 | 1.0 | 0.7 | Both hands |

- [ ] Follow-up picks use the next move's own `weight`, which is also its weight as an opener. Both are 1.0 here, so slam and repeat are equally likely.
- [ ] `chainOnHit` is on `combo1_seq1` only. Check both gaps with the formula from Tasks 2.2 and 2.5: `Seq1` to `Seq2` at **0.40 or less**, and from `Seq2` to either follow-up at **0.65 or more**. If `Seq2` to `Seq1` is too fast, delay the `comboWindowStart` of `Seq2`.
- [ ] `remnant_knight.js`: stays 2.2 m and keeps its id, so teammates' placements keep working. Name it "Remnant". About 300 health, 12 poise (almost any hit staggers him), 70 posture, 150 stamina, `chaseSpeed` 4.9, `attackCooldown` 0.5, 110 memories.

**Checks (greybox)**
1. `npx vite build` passes.
2. Get hit by the first claw: the second always lands. Then roll: you can always avoid what comes next, whether it's the slam or more claws.
3. Watch ten frenzies: each has 3 or 5 hits, never more, and each full one ends with both arms going up.
4. Dodge the pounce: he's open for over a second when the upward claw doesn't follow.
5. The scramble carries him to his right and the backhand still reaches you. Near a ledge he doesn't fall off.
6. Circle behind him: he sometimes lashes out, and sometimes just turns.
7. With the debug view (`]`) on, each hand has its own hitbox, and nothing is drawn between them.
8. One hit from your sword staggers him out of any attack.
9. Fight two at once: the second doesn't start a swing during the two-claw lock.
10. Fight every other enemy once: no change.

### Task 2.10: Geron as a normal enemy (`movesets/geron.js`, `data/bosses/geron.js`, both new)
**Status: IN REVIEW** (2026-12-22)
- [x] `Geron.glb` rebuilt with 23 clips (15 of his own, 8 shared), `Orin.glb` rebuilt with `GeronGrabVictim`. Orin's other 46 clips are unchanged.
- [x] `character.json` height is now 3.0 (was 2.8), so the weapon and hitbox numbers are real metres at his in-game height.
- [x] The victim FBX's action is called `Scene`, and Blender adds a number to it on import, so Orin's line gives only the file name and no `action`.
- [x] `hitWindows` added to `EnemyAI.js` and `EnemyConfigSchema.js` for the flurry. This is Task 3.1 of `BOSS_FRAMEWORK_PLAN.md`, done early.
- [x] Test spawn in the greybox at (0, 0.2, 24), behind the player's spawn. He isn't in `ENEMY_CONFIGS`, because he is a boss placed once by his encounter.
- [x] He uses `GERON_PHASE2_ATTACKS` for now, so every attack can be seen. Switch to `GERON_PHASE1_ATTACKS` when he gets health phases.
- **Timing:** the hit check sees the pose about 0.05 s after the sheet's frame, so the chop, slam and spin end their windows a little later than the sheet.
- **Holds (user, 2026-12-22):** no random delays. The chop and the slam always hold for the same time (`lengths: [0.7]`), so the chop hits about 1.5 s in and the slam about 1.6 s in.
- **Flurry (user, 2026-12-22):** its wind-up plays at half speed (`windupSpeed: 0.5`), so the first thrust lands about 0.93 s in (was 0.52). The thrusts keep their speed.
- **Slam aim (user, 2026-12-22):** the chop cuts about 13 degrees across his body, so the new `aimSkew: { distance, slope }` corrects the aim by distance. The chop itself plays 1.5 times faster, like the greatsword elite's, and `lungeHome` steps further when the player backed off.
- **Combo 3 chains into the drill's sweep (user, 2026-12-22):** `combo3_seq1` leads to `combo3_seq2` 70% of the time. That is `GeronCombo1Seq2` started 0.233 s in with the new `clipStart`, because the axe is already out to his right. It then goes on to the chop or the slam like combo 1.
- **Head spin fixed:** hitting him while he walked made his head spin, because `GeronWalk` never moves the head and the flinch and look-at turned it on top of each other. `EnemyAI.undoHeadLookAt()` now runs before the flinch, for every enemy.
- **Waiting for the boss framework:** `GeronIntro`, `GeronPhase`, the slam's shockwave, `GeronGrab`, `GeronGrabHit`, `GeronGrabVictim`, faster moves in phase 2, and immunity to being parried into a stun by one parry.

**Checks (greybox)**
1. Turn around at the spawn: Geron stands 21 m away in his diagonal guard, both hands on the shaft.
2. Walk up to about 8 m: he often opens with the two-step lunge.
3. Fight him in front: the drill (thrust, sweep, then chop or slam), the low sweep and the flurry all come up. The slam's halberd glows red and can't be parried.
4. Stand against him: he jabs with the butt end.
5. Run circles around him: he sometimes spins.
6. Parry him: he's stunned. Your normal hits never stagger him.

### Other enemies
The spear and tower shield elite (G5) is pending. It gets its own task here once it's approved.

### Risks
- **You never get free:** `combo1_seq3` must push you away and have a long `recovery`.
- **The last hit misses after the first ones land:** severity is too high, or the step is too short.

---

## Assumptions

- Boss moves and lengths are my suggestions, based on the story and on what the boss plan supports. Change them freely.
- The King shares the First Remnant's basic greatsword moves and has his own impaling grab (approved, see D).
- The King uses the same R15 rig as Orin, so the shared clips play on him unchanged (bone names checked in `King.glb`). His fit at 3 m isn't checked in game yet. The First Remnant uses `Orin.glb` unchanged apart from colour.
- All enemy numbers are first guesses. The heights are the user's.
- The player's riposte was animated on someone his own size. On a 3 m boss the sword may land too low, so check it in-game.
- None of this was checked in-game.
