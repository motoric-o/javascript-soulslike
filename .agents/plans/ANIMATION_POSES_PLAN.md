# Animation Pose Sheets

- **Status:** DRAFT
- **Goal:** describe every approved regular-enemy clip pose by pose, so the animator session doesn't have to guess
- **Non-goals:** damage, wiring and boss clips. `ANIMATIONS_PLAN.md` stays the source for file names, timing targets and rules
- **Engine changes:** None
- **Measured from:** `GuardKnight_Movesets.blend`, `Greatsword.blend` and `BasicMovements.blend`

**Covers 32 clips:** Bandit 7, Guard Knight 6, veteran Guard 1, greatsword elite 8, Remnant 10. The optional `BanditCombo4Seq1` and the pending spear elite aren't included.

Read "How to read a sheet" and "Stepping attacks" first, then only the enemy you're working on.

---

## How to read a sheet

- **Frames** count from 0 at 30 fps. The frame in **bold** is the first dangerous one.
- **Positions** are world positions of the bone heads on `__Orin_Armature`, in Blender units (BU). 1 BU is about 0.37 m.
- **Axes:** forward is **-Y**, so a foot at `y -1.0` is in front of him and `y +1.0` is behind. His left is **+X**, his right is **-X**.
- **"Chest 60° right"** means the chest is turned so his right shoulder goes back. **"Lean"** is how far the upper body tips forward.
- **Numbers are targets, within about 0.2 BU or 10°.** If a number fights the anatomy, keep the footwork and the silhouette, and change the number.
- **Between poses:** follow the skill for easing, drift and recovery. The sheet says where the body must be, not every in-between.

| Landmark | Value |
| :--- | :--- |
| Planted ankle | z 0.35 |
| Shared `Idle` | hips z 1.89, left foot y -0.14, right foot y +0.20, hands at his sides (z 2.45) |
| Standing heights | knee 1.0, hip 2.0, shoulder 3.6, head bone 3.9, top of head 4.8 |
| Arm length | 1.26 from shoulder to wrist |
| **Player's chest, where level attacks must land** | Bandit and Guard **z 3.0**, veteran and Remnant **z 2.9**, elite **z 2.5** |

**Follow-ups:** frame 0 of a follow-up is the exact pose of the previous clip at its **chain** frame, feet included.

---

## Stepping attacks

A step that happens at the same moment as the hit reads as a lunge. That's what went wrong with `GuardCombo2Seq1`.

| | The failed clip | What a step needs |
| :--- | :--- | :--- |
| Strides | One | Two or more, or a real leap |
| Ankle of the stepping foot | About 0.6, so it skims the floor | At least **0.85** as it passes the other leg (`Walk` reaches 0.80 and `Jog` 1.18) |
| Timing | Foot, hips and sword all go forward in frames 12 to 18 | The last foot lands **first**, the weapon fires 1 to 2 frames later |
| Weapon while stepping | Already moving | Locked in its wind-up pose |

**How to step in place.** The code moves him forward, so the clip must look like walking on a treadmill:
1. The **planted foot slides back** under him, about 0.25 to 0.35 BU per frame, flat on the floor. It never stands still while he travels.
2. The **other foot lifts**, knee high, passes the planted leg, and lands in front at about y -1.0.
3. The **hips stay near y 0** while he travels. They only push forward (to about y -0.5) on the final lunge.
4. Once the last foot lands, travel ends and **both feet stay put**.

**Write the travel frames in the Step column** of the timing sheet: from the first foot leaving the floor to the last foot landing.

**Check every clip marked STEP, LEAP or SIDE STEP:**
- Each travelling foot leaves the floor, reaches the ankle height its sheet asks for, and lands where the sheet says.
- From the side, with the weapon hidden, you can count the strides.
- The weapon hand moves less than about 0.4 BU relative to the chest until the last foot has landed, unless the sheet says otherwise.

---

# Bandit

**Body language:** low, twitchy and hungry. Knees always bent, hips 0.2 to 0.4 lower than `Idle`, chin down, shoulders up by his ears. He moves in jerks: fast, stop, fast. The free left hand is always busy, either reaching, guarding or pushing.

**Knife:** held like a small sword, with the blade along the hand's local `-Z`. It's only about 0.95 BU long, so **the arm has to reach**. A bent elbow at the hit means a miss.

## BanditCombo1Seq1: quick slash, right to left

**Reads as:** a snap of the arm from a low crouch, with one short step in. **Length:** about 36. **Chain:** 18.

| Frame | Pose | Feet and hips | Chest and head | Knife arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | `Idle` | Idle | Idle | At his side | At his side |
| 4 | Drop | Both feet planted. Hips sink to z 1.6, weight goes onto the right foot | Chest 25° right, lean 15°, eyes on the player | Elbow lifts back, hand at shoulder height | Comes up in front of his chin, palm out |
| 8 | Coil (the tell) | Left foot light, right knee loaded. Hips z 1.5 | Chest 45° right, right shoulder behind him | Hand (-1.7, +0.6, 3.1), elbow high, blade pointing up and back | Stretched toward the player, fingers spread |
| 10 | Step | **Right foot in the air**, ankle z 0.7, passing the left | Chest starts to unwind, the hips lead | Hand still behind him, only starting to move | Starts pulling back |
| **12** | Contact | **Right foot lands at y -0.6.** Left foot behind at y +0.6, heel up | Chest square, lean 18° | Arm nearly straight, hand (-0.9, -1.8, 3.0), blade pointing forward and to his left | Whips past his hip |
| 14 | Cut through | Weight rolls onto the right foot | Chest 35° left | Hand (+0.7, -1.8, 2.9), blade pointing left | Behind him, elbow bent |
| 18 | Chain pose | Planted, right foot in front, hips z 1.5 | Chest 45° left, head still on the player | Hand drifts to (+0.9, -1.4, 2.9), wrist starting to fold back | Behind him |
| 36 | `Idle` | Right foot steps back, rises last | Unwinds | Returns low across his belly | Drops |

**Wrong if:** it has a big heroic wind-up, or he stands upright at any point before frame 24.

## BanditCombo1Seq2: backhand slash, left to right

**Reads as:** the same arm snapping straight back along the same line. There's no second wind-up. **Length:** about 32. **Chain:** 11.

| Frame | Pose | Feet and hips | Chest and head | Knife arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Right foot in front | Chest 45° left | Hand at his left side | Behind him |
| 2 | Cock | Planted. Hips drop another 0.05 | Chest turns **no more than 10° further** | Only the wrist and forearm fold, so the blade points back past his left shoulder | Stays back |
| **5** | Contact | Left foot drags up half a step, from y +0.6 to +0.3, **skimming the floor** | Chest 5° left, lean 20° | Elbow snaps straight, hand (+0.2, -2.1, 3.0), blade pointing forward and to his left, back of the hand leading | Comes forward for balance |
| 7 | Cut through | Both feet planted, right foot still in front | Chest 35° right | Hand (-1.6, -1.4, 3.0), blade pointing right | In front of his chest |
| 11 | Chain pose | Hips z 1.5, weight on the **right front foot** so the left is free to step | Chest 40° right | Elbow folds back to his ribs, hand (-1.5, -0.4, 2.8). **The blade already points at the player** | Reaching forward, as if to grab |
| 32 | `Idle` | Steps back | Unwinds | Drops | Drops |

**Wrong if:** there's a pause between `Seq1` and `Seq2`. Played together they should feel like one "swish-swish".

## BanditCombo1Seq3: stab that shoves you away

**Reads as:** he throws his whole body behind the knife, then has nothing left. **Length:** about 44. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Knife arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq2` | Right foot in front | Chest 40° right | Knife at his ribs, pointing forward | Reaching forward |
| 3 | Step | **Left foot in the air**, ankle z 0.7, passing the right. Hips start forward | Still turned right, lean 20° | **Locked at his ribs** | Pulls in |
| **5** | Contact | **Left foot lands at y -1.0**, right leg straight behind at y +0.8, heel up. Hips y -0.5, z 1.4 | Chest whips to 20° left | Arm shoots straight, hand (-0.5, -2.8, 3.0), blade level and forward | Palm comes up beside the knife |
| 8 | Shove | Hips push on to y -0.7 | Chest 30° left, lean 30°, head down behind the shoulder | Fully straight, hand y -3.0 | **Open palm hits forward** next to the knife, at chest height |
| 14 | Overbalance | Right foot dragged up a little, toes scraping | Lean 35°, head drops | Arm sags, hand z 2.4 | Falls |
| 26 | Out of breath | Feet wide, hips z 1.5 | Hunched, lean 30°. The shoulders rise and fall once, clearly | Hangs, knife pointing at the floor | Hand on his left thigh |
| 44 | `Idle` | Straightens with a small step back | Head comes up **first**, then the body | At his side | At his side |

**Wrong if:** he's back on guard quickly. Frames 14 to 36 must look like a free hit.

## BanditCombo2Seq1: low dash with a stab (LEAP)

**Reads as:** a rat breaking from cover. He drops, **leaves the ground** in one long, flat leap, lands, then stabs. **Length:** about 46. **Chain:** 21. **Step:** 6 to 14.

| Frame | Pose | Feet and hips | Chest and head | Knife arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | `Idle` | Idle | Idle | Idle | Idle |
| 5 | Deep crouch (the tell) | Hips drop to **z 1.2**. Both knees fully bent, weight on the balls of his feet, right foot back at y +0.6 | Lean 45°, head up, chin out | Knife hidden behind his right hip, hand (-1.3, +0.5, 1.7) | Hangs low in front of his knees, hand z 1.2 |
| 7 | Push off | Right leg **snaps straight** behind him, toes the last thing on the floor. Left knee drives up | Stretched forward, lean 45° | Stays hidden | Sweeps back |
| 10 | Flight | **Both feet off the floor**, ankles at z 0.8 or more. Left knee leads, right leg trails. Hips z 1.7 | Body long and flat | Stays hidden | Trails behind |
| 12 | First landing | **Left foot lands at y -0.6**, knee absorbing. Right foot swings through | Lean 35° | Hand comes forward to his hip, blade pointing at the player | Opens to the side |
| **15** | Contact | **Right foot lands at y -1.0 on frame 14.** Left foot behind at y +0.9. Hips y -0.6, z 1.3 | Chest 30° left | Arm shoots straight from low to high, hand (-0.5, -2.9, 2.8), blade level | Thrown back for balance |
| 18 | Buried | Hips settle 0.1 lower | Lean 35°, shoulder pressed into the stab, head beside his own arm | Straight, barely moving | Behind him |
| 21 | Chain pose | Planted, right foot in front | Same, starting to turn right | Wrist twists, elbow starts to bend | Comes forward |
| 46 | `Idle` | Scrambles back with two small steps | Rises | Pulls back to his side | Drops |

**Wrong if:** he slides in with a foot on the floor between frames 8 and 11, or the knife shows before frame 12.

## BanditCombo2Seq2: ripping slash

**Reads as:** he tears the knife out sideways and is pulled off balance by it. **Length:** about 38. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Knife arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Right foot in front at y -1.0 | Chest 30° left | Straight, knife in | Coming forward |
| 2 | Twist | Planted. Hips start turning right | Chest 10° left, jaw clenched | Forearm rolls so the edge faces his right. The hand moves less than 0.3 | **Pushes off the player**, palm forward |
| **5** | Rip | Right foot pushes the floor away | Chest 25° right | Almost straight, hand (-1.2, -2.2, 2.9), dragging to his right, edge first | Still pushing |
| 8 | Flung open | Right foot hops back to y -0.4, ankle z 0.5 in the air | Chest 60° right, lean drops to 5° | Arm wide, hand (-2.2, -0.3, 3.0), blade pointing out and back | Swings left as a counterweight |
| 14 | Stagger back | Right foot lands. Left foot slides back to catch him | Wobbles, head whips back to the player | Sinks | Low |
| 24 | Reset | Crouched, hips z 1.5, panting | Lean 20° | Loose, knife low | On his thigh |
| 38 | `Idle` | Idle | Idle | Idle | Idle |

**Wrong if:** it looks like another normal slash. The start is slow and stuck, then it rips free.

## BanditCombo3Seq1: left shoulder shove

**Reads as:** a dirty body check. **The shoulder hits, not the hand.** **Length:** about 42. **Chain:** 20.

| Frame | Pose | Feet and hips | Chest and head | Knife arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | `Idle` | Idle | Idle | Idle | Idle |
| 5 | Load (the tell) | Sits back onto the right foot, hips y +0.3, z 1.5 | Chest **60° right**, so his **left shoulder points at the player**. Chin tucked behind it | Knife hidden behind his back, hand (-1.2, +1.0, 2.2) | Forearm folded tight across his chest, fist by the right shoulder |
| 9 | Step | **Left foot in the air**, ankle z 0.65, reaching forward | Same turn, leaning into it | Hidden | Folded |
| **12** | Impact | **Left foot lands at y -0.9** on frame 11. Right leg drives straight behind him. Hips y -0.6 | Chest still 60° right, tipped toward the player. Left shoulder is the furthest point forward, at about z 3.0 | Hidden | Folded, elbow out in front |
| 15 | Push through | Hips y -0.8 | Shoulder rises a little, as if lifting the player's shield | Starts to come out | Forearm opens, pushing |
| 20 | Chain pose | Left foot in front, hips z 1.5 | Chest 45° right | Elbow lifting, hand at rib height | Arm half out, palm toward the player |
| 42 | `Idle` | Steps back | Unwinds | Idle | Idle |

**Wrong if:** it can be mistaken for a punch. From the front you should see shoulder and back, not chest.

## BanditCombo3Seq2: overhand stab with a clear wind-up

**Reads as:** a show-off finisher. He rears up tall, the only time he ever does, then stabs down. **Length:** about 48. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Knife arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Left foot in front | Chest 45° right | Hand at his ribs | Half out |
| 6 | Rising | Pushes up onto the left leg, hips z 1.8 | Comes up, lean 0° | Elbow leads up past his ear | Points at the player |
| 12 | Peak (the tell) | Tall, hips z 1.95, right heel up | Leans **back** 8°, chest open, 30° right | Hand high above his head (-0.7, -0.1, 4.7), blade pointing **forward and down** at the player | Still pointing at the player |
| 15 | Hang | Barely moves. Right foot leaves the floor | Barely moves | Creeps 0.1 further back | Starts to drop |
| **18** | Contact | **Right foot lands at y -0.8** | Folds forward, lean 20° | Arm comes over the top, hand (-0.4, -2.0, 3.5), blade down at 45° | Pulls to his hip |
| 21 | Bottom | Hips z 1.3 | Lean 40°, head down | Hand (0.0, -1.9, 2.0), blade pointing at the floor in front | Behind him |
| 30 | Stuck low | Barely moves, one heavy breath | Lean 40° | Knife at knee height | On his thigh |
| 48 | `Idle` | Straightens, steps back | Head first | Idle | Idle |

**Wrong if:** the knife goes up and comes down without a visible stop. Frames 12 to 15 are what the player learns.

---

# Guard Knight

**Body language:** a drilled soldier. Back straight, shoulders level, chin up. Every movement has a start, one clear line and a stop. Nothing is wasted and nothing wobbles. The left arm mirrors the sword arm for balance and is never limp.

**Status of the seven clips in `GuardKnight_Movesets.blend`:** `GuardCombo2Seq1` must be **redone**, and `GuardCombo2Seq2` needs its step fixed. The other five sheets use the numbers of the current clips, so they describe what's there. Change those only if the user asks.

## GuardCombo1Seq1: slash, right to left

**Reads as:** the first beat of a drill. One short step, one level cut. **Length:** 53. **Chain:** 23.

| Frame | Pose | Feet and hips | Chest and head | Sword arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | `Idle` | Idle | Idle | At his side | At his side |
| 6 | Draw back | Right foot slides back to y +0.4. Hips z 1.75 | Chest 45° right | Hand (-1.9, +0.9, 3.0), blade upright | Comes forward across him |
| 12 | Full wind-up (the tell) | Hips z 1.7, y +0.2. Right heel lifting | Chest 65° right, upright, eyes on the player | Hand (-1.4, +1.3, 3.4), blade behind his right shoulder | Hand (+0.6, -1.6, 3.2), pointing at the player |
| **15** | Cutting | Right foot passing through the air at y -0.3 | Chest square, lean 13° | Hand (-1.5, -1.4, 3.1), blade out to his front right | Pulling back |
| 18 | End of cut | **Right foot planted at y -0.6.** Left foot behind at y +0.9, heel up | Chest 50° left, lean 15° | Hand (+0.5, -2.1, 2.9), blade to his front left | Behind his left hip |
| 23 | Chain pose | Planted, hips z 1.6 | Chest 65° left | Hand (+1.2, -1.8, 3.2), blade pointing straight left | Behind him |
| 53 | `Idle` | Right foot lifts and steps back, frames 34 to 50 | Unwinds | Sweeps back across, low | Drops |

## GuardCombo1Seq2: slash, left to right

**Reads as:** the mirror answer. The left foot now steps. **Length:** 52. **Chain:** 22.

| Frame | Pose | Feet and hips | Chest and head | Sword arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Right foot in front | Chest 65° left | Blade to his left | Behind him |
| 9 | Gather (the tell) | Hips shift back to y -0.1. Right foot eases back to y -0.3 | Chest 73° left, upright | Hand (+0.5, -0.9, 4.0), **above his left shoulder**, blade pointing back and up | Behind him, elbow bent |
| **14** | Cutting | **Left foot passing** through the air, landing next | Chest about 10° left | Hand crossing in front of his chest, z 3.1 | Starts forward |
| 18 | End of cut | **Left foot planted at y -0.6.** Right foot behind at y +0.9, heel up | Chest 50° right, lean 13° | Hand (-2.3, -0.7, 3.2), blade pointing right | Hand (+1.1, -2.0, 2.5), in front |
| 22 | Chain pose | Planted | Chest 55° right | Hand (-2.2, -0.2, 3.2), blade right and slightly back | In front |
| 52 | `Idle` | Left foot steps back | Unwinds | Lowers to his side | Drops |

**It must end calmly.** He sometimes stops here, so nothing after frame 18 may hint at whether the thrust follows.

## GuardCombo1Seq3: thrust

**Reads as:** a straight line. Narrow, long and perfectly level. One big lunge is right here, because the player is already close. **Length:** 54. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Sword arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq2` | Left foot in front | Chest 55° right | Blade to his right | In front |
| 6 | Line up | Hips shift back to y 0.0 | Chest 59° right | Hand (-1.8, +0.5, 3.5), **blade swings to point at the player** | Reaches forward |
| 12 | Chamber (the tell) | Hips y +0.2, z 1.6, weight on the right foot, its heel lifting | Chest 66° right | Hand (-1.6, +0.8, 3.5) beside his cheek, blade level and forward | Hand (+0.7, -1.6, 3.3), aiming |
| **15** | Firing | Right foot driving through the air, hips y -0.5 | Chest square, lean 18° | Hand (-1.1, -2.3, 3.5), blade dead straight | Pulls back hard |
| 18 | Full extension | **Right foot planted at y -0.9.** Left leg straight behind at y +1.05 | Chest 45° left, lean 23° | Arm straight, hand (-0.3, -3.1, 3.7). That's head height on the player, so check that it hits. Nearer z 3.0 is safer | Back by his hip |
| 18 to 26 | Hold | Sinks 0.05 | Barely moves | Stays straight | Still |
| 54 | `Idle` | Right foot steps back, frames 33 to 50 | Rises | Elbow folds first, then lowers | Drops |

## GuardCombo2Seq1: stepping thrust (STEP, REDO)

**Reads as:** he **walks you down, then thrusts**: left step, right step, *then* the sword. From the side the player should count "one, two, stab". **Length:** about 60. **Chain:** about 28. **Step:** 4 to 18. The first dangerous frame moves from 17 to **19**.

| Frame | Pose | Feet and hips | Chest and head | Sword arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | `Idle` | Left y -0.14, right y +0.20 | Idle | At his side | At his side |
| 4 | Aim (the tell) | Weight on the right foot, **left heel lifting**. Hips z 1.75 | Chest 40° right, upright | Hand rises to (-1.8, 0.0, 3.1), **blade already pointing at the player** | Starts reaching forward |
| 7 | First step in the air | **Left knee high, left ankle z 0.9**, passing the right leg. Right foot planted, sliding back to y +0.6. Hips y 0.0 | Chest 55° right | Locked: hand by his right ribs (-1.6, +0.4, 3.1), blade level | Points at the player |
| 10 | First step lands | **Left foot flat at y -1.0.** Right foot behind at y +1.1, heel up and pushing off. Hips z 1.65 | Chest 55° right, lean 8° | **Locked** | Still pointing |
| 14 | Second step in the air | **Right knee high, right ankle z 0.9**, passing the left leg. Left foot planted, sliding back to y 0.0. Hips y 0.0 | Chest 55° right, lean 10° | **Locked**. The blade tip stays level and steady | Still pointing |
| 18 | Second step lands | **Right foot flat at y -1.05.** Left foot behind at y +1.1, heel up. Hips y -0.3, z 1.5. Travel ends | Chest 40° right, hips already turning | **Only now starts forward**, elbow still bent | Starts pulling back |
| **19** | Thrust fires | Both feet planted. Hips push to y -0.6 | Chest swings to square, lean 18° | Hand passes (-1.1, -2.0, 3.1), blade dead straight | Pulls back hard |
| 21 | Full extension | Hips y -0.85, z 1.45. Left leg straight behind him | Chest 50° left, lean 27° | Arm straight, hand (-0.7, -3.4, 3.1) | Back by his hip |
| 21 to 28 | Hold, then chain pose | Feet don't move | Sinks slightly | Straight, blade level | Still |
| 60 | `Idle` | Right foot lifts and steps back, frames 36 to 54 | Rises | Elbow folds, then lowers | Drops |

**Must pass:**
- Two landings, in this order: left at frame 10, right at frame 18.
- Each ankle reaches **z 0.85 or more** while passing.
- From frame 7 to 17 the sword hand stays within 0.4 BU of the same place relative to the chest.
- Full extension comes **2 to 4 frames after** the second landing, never with it.

**Wrong if:** it looks like `GuardCombo1Seq3` started from further away. Side by side, this one clearly walks.

## GuardCombo2Seq2: rising slash that carries forward (STEP, FIX)

**Reads as:** he keeps walking through you, cutting up from low right to high left. **Length:** about 52. **Chain:** none. **Step:** 8 to 13. Start from the new chain pose of `GuardCombo2Seq1`.

This is one step, not two. It must still be a real one, with the foot clearly off the floor.

| Frame | Pose | Feet and hips | Chest and head | Sword arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Right foot in front at y -1.05 | Chest 50° left, lean 27° | Straight forward | By his hip |
| 4 | Withdraw | Hips come back to y -0.5. Right foot starts sliding back | Chest 10° right | Elbow folds, the blade drops to his right side | Comes forward |
| 8 | Low coil (the tell) | Hips z 1.45, y -0.15. Weight on the right foot, **left foot leaving the floor** | Chest 60° right, lean 16° | Hand (-1.5, +0.9, 2.4), blade pointing **back and down**, tip just clear of the floor | Hand (+0.8, -2.1, 2.5), in front |
| 11 | Step in the air | **Left knee high, left ankle z 0.9**, passing the right leg | Still coiled, 50° right | Barely moved | Starts pulling back |
| **14** | Cutting up | **Left foot lands at y -0.7** on frame 13. Right foot slides back to y +0.7 | Chest square, lean 12° | Hand (-1.5, -1.9, 2.6) rising, blade forward and to his right | Pulls back |
| 18 | High finish | Hips rise to z 1.8. Right foot y +0.95, heel up | Chest 45° left, lean 0° | Hand (+0.1, -1.8, 4.4), blade up and to his left | Behind him, low |
| 24 | Drift | Planted | Chest 50° left, leans back 3° | Hand (+0.6, -1.0, 4.5) | Behind him |
| 52 | `Idle` | Left foot steps back | Unwinds | Arcs down in front of him to his side | Drops |

**Wrong if:** the left foot only slides. In the current clip its ankle never rises above about 0.62.

## GuardCombo3Seq1: turning slash

**Reads as:** he winds up to his left, then spins a full circle **to his right** with the sword held out level. **Length:** 54. **Chain:** none. No travel.

| Frame | Pose | Feet and hips | Chest and head | Sword arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | `Idle` | Idle | Idle | Idle | Idle |
| 9 | Counter-coil (the tell) | Feet planted and wide. Hips sink to z 1.6 | Chest 55° **left**. The head turns right, looking **over his right shoulder** | Wrapped across his body, hand (+0.8, -0.7, 3.1), blade to his left | Pulled behind him |
| 12 | Release | Pushes off, both heels light | Chest 30° left, already turning | Hand swings to his front, z 3.1, arm opening | Follows |
| **14 to 15** | Right side and back | Pivots on the balls of his feet, ankles no higher than 0.6 | Facing his right. **The head leads** | **Arm straight out**, blade level, passing his right side | Out to the other side for balance |
| 18 | Behind | Feet crossing under him | Back fully turned to the front | Blade sweeping behind him, hand z 3.1 | Out |
| 21 | Left side to front | Uncrossing | About 45° short of the front | Blade passing his left side and front | Out |
| 24 to 27 | Landing | Left foot planted in front, right foot behind at y +0.75. Hips z 1.55 | Facing front again, chest 50° right, lean 12° | Blade out to his right, slowing | In front |
| 54 | `Idle` | Feet return | Rises | Lowers | Drops |

**The blade stays level at z 3.0 to 3.1 the whole way.** The body turns exactly 360° and ends facing the way it started.

## GuardCombo4Seq1: overhead slam (veteran only)

**Reads as:** an execution. Both hands on the grip, a long raise, a held breath, then straight down. **Length:** 78. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | `Idle` | Idle | Idle | Sword at his side |
| 6 | Join hands | Right foot slides back to y +0.65. Hips z 1.75 | Chest 12° right, lean 8° | Left hand closes on the grip in front of his belly, z 2.7 to 2.9 |
| 12 | Raise | Weight moving onto the back foot | Upright | Hands above his brow, z 4.0, blade vertical |
| 18 to 24 | Held high (the tell) | Hips z 1.95, right foot y +0.87 | **Leans back** 12 to 15°, chest open, face to the player | Hands above and slightly behind his helmet, z 4.5, blade tipped back 45° |
| 27 | Break | Right foot leaves the floor | Starts folding | Hands start forward, the blade lags behind |
| **30** | Falling | Right foot coming down at y -0.7. Hips drop to z 1.35 | Lean 35° | Arms straight, hands (y -2.8, z 2.9), blade level in front |
| 33 | Impact | **Right foot planted at y -0.8.** Left leg straight behind at y +1.1. Hips z 1.2 | Lean 47°, head down | Hands z 1.55, blade tilted down, tip touching the floor |
| 33 to 45 | Stuck | Barely moves | One breath | Doesn't move |
| 54 | Pull free | Hips rise to z 1.45 | Lean 22° | Hands tug back first, then the tip leaves the floor |
| 78 | `Idle` | Right foot steps back | Rises | Left hand lets go at about frame 63 |

---

# Greatsword elite

**Body language:** enormous patience. He never hurries a wind-up and never stops a swing. The **weight starts in the feet, then the hips, then the chest, and the sword comes last**, always a few frames behind. Between movements he's almost still.

**Start pose:** the same as `GreatswordIdle_2H`: both hands at his right shoulder (right hand -1.1, -1.0, 3.4), blade resting back over the shoulder, left foot slightly in front.

**The blade is about 4.9 BU long.** Two things follow:
- **Level sweeps:** hands at z 2.5, blade level. That's belly height on the rig and chest height on the player.
- **Slams:** the hands must come down to **z 1.0**, with the blade almost level. With the hands at 1.5 and the blade steeply down, the tip goes through the floor.

**The tell, identical in every held attack.** It takes 3 frames:
1. The **front foot lifts** to ankle z 0.55 and **stamps down** on the same spot.
2. The hips sink 0.1 as it lands.
3. Both elbows tighten toward the body, and the blade tip dips back 5 to 10°.

The hit lands 9 frames after the foot starts to lift. The front foot is the one already in front, and the **back** foot then steps through with the swing.

**While held**, nothing may be mid-air: both feet flat, the sword drifting no more than 0.15 BU or 5° over the 3 drift frames.

## GreatswordEliteCombo1Seq1: wide sweep, right to left

**Reads as:** a gate swinging shut. **Length:** about 76. **Chain:** 34. Not held.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Left foot slightly in front | Square | Blade on his shoulder |
| 7 | Unshoulder | Hips sink to z 1.75, weight onto the right foot | Chest 35° right | Sword lifts off the shoulder, hands (-1.3, -0.4, 3.0) |
| 15 | Full coil (the tell) | Right foot loaded at y +0.4. Hips z 1.6, y +0.2 | Chest **75° right**, lean 8°. The head stays on the player, over his left shoulder | Hands (-1.5, +0.2, 2.6), blade level and pointing **straight back** |
| 20 | Hips lead | **Right foot in the air**, ankle z 0.6, passing | Hips already square, chest still 60° right | Hands just starting, blade still behind him |
| **24** | Contact | **Right foot planted at y -1.0** on frame 23. Left foot y +0.9, heel up | Chest 20° right, lean 18° | Arms long, hands (-1.2, -1.5, 2.5), blade out to his right and level |
| 27 | Across | Weight on the right foot, hips z 1.55 | Chest 35° left | Blade pointing straight ahead at full reach |
| 30 | End | Planted | Chest 80° left | Hands (+1.5, -1.1, 2.4), blade pointing left |
| 34 | Chain pose | Planted, right foot in front | Chest 88° left, lean 17° | The weight of the sword drags the arms on, blade left and a little back |
| 76 | Start pose | Heavy step back | Unwinds slowly | Goes up past the side of his head and settles back on the shoulder |

## GreatswordEliteCombo1Seq2: return sweep, left to right (HELD)

**Reads as:** the gate swings back, but you don't know when. **Length:** about 70. **Hold:** 6. **Chain:** 28.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Right foot in front | Chest 88° left | Blade left |
| 6 | Top of wind-up | Hips shift back to y -0.1, z 1.6, weight on the left back foot | Chest 92° left, head turned to the player over his right shoulder | Hands (+1.3, -0.4, 2.5) by his left hip, blade level, pointing back and left |
| 6 to 9 | **Drift** | Both feet flat and still | 2° further | Creeps back |
| 9 to 12 | **Tell** | **Right (front) foot stamps**, hips sink | Shoulders tighten | Tip dips back |
| 15 | Step | **Left foot in the air**, ankle z 0.6, passing | Hips square, chest 60° left | Hands starting, blade lagging |
| **18** | Contact | **Left foot planted at y -1.0** on frame 17. Right foot y +0.9 | Chest 20° left, lean 18° | Hands (+0.9, -1.6, 2.5), blade out to his left and level |
| 21 | Across | Weight on the left foot | Chest 35° right | Blade straight ahead at full reach |
| 24 | End | Planted | Chest 80° right | Hands (-1.7, -0.5, 2.5), blade pointing right |
| 28 | Chain pose | Planted, left foot in front | Chest 88° right | Blade right and a little back |
| 70 | Start pose | Step back | Unwinds | Rises to the shoulder |

## GreatswordEliteCombo1Seq3: overhead slam (HELD)

**Reads as:** the sideways rhythm suddenly turns vertical. **Length:** about 74. **Hold:** 12. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq2` | Left foot in front | Chest 88° right | Blade right |
| 6 | Scoop up | Pushes up from the right back foot, hips z 1.75 | Chest 40° right, rising | Blade swings **behind him and up**, hands (-1.0, -0.3, 3.8) |
| 12 | Top of wind-up | Hips z 1.95, y +0.2. Both feet flat | Square, leans **back** 12° | Hands above his brow (-0.2, -0.5, 4.5), blade up and tipped back 30° |
| 12 to 15 | **Drift** | Still | Still | Tip creeps back 5° |
| 15 to 18 | **Tell** | **Left (front) foot stamps**, hips sink | Shoulders tighten | Tip dips |
| 21 | Break | **Right foot in the air**, ankle z 0.7, passing | Folding, lean 10° | Hands start forward, blade still up |
| **24** | Falling | **Right foot planted at y -0.9** on frame 23. Hips z 1.4 | Lean 35° | Arms long, hands (0.0, -2.5, 2.5), blade about 35° above level |
| 27 | Impact | Hips z 1.1. Left leg straight behind | Lean 48°, head down | Hands (0.0, -2.2, **1.0**), blade almost level, tip on the floor |
| 27 to 45 | Stuck | Barely moves | One slow breath | Doesn't move |
| 56 | Wrench free | Weight rocks back | Lean 25° | Two short tugs, then the tip lifts |
| 74 | Start pose | Right foot steps back | Rises | Up to the shoulder |

## GreatswordEliteCombo2Seq1: running thrust (STEP)

**Reads as:** a charging bull with a spear. **Three running strides, then the thrust.** **Length:** about 70. **Chain:** 34. **Step:** 4 to 22. Not held.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Left foot slightly in front | Square | Blade on his shoulder |
| 4 | Lower the sword (the tell) | Crouches, hips z 1.65, left heel lifting | Chest 40° right, lean 15° | Blade drops off the shoulder, swinging outside his right arm toward the front |
| 7 | First stride | **Left ankle z 0.9** in the air, knee high | Chest 50° right | Sword **locked at his right hip**: hands (-1.2, 0.0, 2.4), blade level, pointing at the player |
| 9 | Left lands | **Left foot y -1.0.** Right foot back at y +1.0, pushing | Lean 20° | Locked |
| 12 | Second stride | **Right ankle z 1.0**, passing | Lean 22° | Locked, tip steady |
| 15 | Right lands | **Right foot y -1.0** | Lean 22° | Locked |
| 18 | Third stride | **Left ankle z 1.0**, passing | Lean 25° | Locked |
| 22 | Last landing | **Left foot y -1.1.** Right foot back at y +1.1, heel up. Travel ends. Hips z 1.4 | Chest 40° right, starting to unwind | Only now starts forward |
| **24** | Thrust | Planted, hips y -0.7 | Chest square, lean 32° | Both arms shoot out, hands (0.0, -2.6, 2.5), blade level |
| 27 | Full extension | Hips y -0.85 | Chest 15° left, lean 38° | Hands (+0.1, -2.9, 2.5) |
| 34 | Chain pose | Feet still, left foot in front | Sinks slightly | Arms straight |
| 70 | Start pose | Left foot steps back | Rises | Draws back to the hip, then up to the shoulder |

**Must pass:** three landings, left at 9, right at 15 and left at 22. The sword is locked at his hip from frame 7 to 21.

## GreatswordEliteCombo2Seq2: sweep as he drags the blade out (HELD)

**Reads as:** he hauls the sword back and out to his right, then cuts right to left. **Length:** about 66. **Hold:** 6. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Left foot in front | Lean 38° | Straight ahead |
| 3 | Haul | Hips pull back to y -0.2, weight onto the right back foot | Chest 40° right, lean 22° | Elbows bend, hands to (-1.0, -1.0, 2.5), blade swinging out to his front right |
| 6 | Top of wind-up | Hips z 1.6, y +0.1. Both feet flat | Chest 70° right | Hands (-1.5, 0.0, 2.5), blade level, pointing **right and a little back** |
| 6 to 9 | **Drift** | Still | Still | Creeps back |
| 9 to 12 | **Tell** | **Left (front) foot stamps**, hips sink | Shoulders tighten | Tip dips back |
| 15 | Step | **Right foot in the air**, ankle z 0.6, passing | Hips square, chest 50° right | Blade lagging |
| **18** | Contact | **Right foot planted at y -1.0** on frame 17 | Chest 20° right, lean 18° | Hands (-1.2, -1.5, 2.5), blade out to his right |
| 24 | End | Left foot behind, heel up | Chest 80° left | Hands (+1.5, -1.1, 2.4), blade left |
| 36 | Heavy | Planted, hips z 1.5 | Chest 88° left, head hanging | The tip sinks to just above the floor |
| 66 | Start pose | Step back | Unwinds | Up to the shoulder |

## GreatswordEliteCombo3Seq1: raised slam (HELD)

**Reads as:** the biggest, slowest wind-up in his set. Compared with `Combo1Seq3` he's **taller and stiller**. **Length:** about 80. **Hold:** 18. **Chain:** 45.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Left foot slightly in front | Square | Blade on his shoulder |
| 8 | Step back and lift | Right foot slides back to y +0.8. Hips z 1.8 | Chest 15° right | Hands rise to brow height, blade coming upright |
| 18 | Top of wind-up | Stands at full height, hips z 1.95, y +0.25. Left foot y -0.2, both feet flat | Square, leans **back** 15°, looking down at the player | Arms as high as they go, hands (-0.2, -0.4, 4.6), blade pointing up and back 20° |
| 18 to 21 | **Drift** | Still | Still | Tip creeps back 5° |
| 21 to 24 | **Tell** | **Left (front) foot stamps**, hips sink | Shoulders tighten | Tip dips |
| 27 | Break | **Right foot in the air**, ankle z 0.8, passing | Folding, lean 10° | Hands start forward, blade still up |
| **30** | Falling | **Right foot planted at y -0.9** on frame 29. Hips z 1.4 | Lean 35° | Hands (0.0, -2.5, 2.5), blade about 35° above level |
| 33 | Impact | Hips z 1.1. Left leg straight behind | Lean 50° | Hands (0.0, -2.2, **1.0**), blade almost level, tip on the floor |
| 33 to 45 | Stuck, then chain pose | Barely moves | His **head lifts at frame 42** to look for the player | Doesn't move |
| 60 | Wrench free | Rocks back | Lean 25° | Two tugs, then it lifts |
| 80 | Start pose | Right foot steps back | Rises | Up to the shoulder |

**The chain is 15 frames after the hit** instead of the first target of 12, so the slam has time to look stuck.

## GreatswordEliteCombo3Seq2: rising slash from the floor

**Reads as:** he drags the blade along the floor to his right and rips it upward. **Length:** about 66. **Chain:** none. Not held.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Right foot in front, hips z 1.1 | Lean 50°, head up | Tip on the floor in front |
| 6 | Drag (the tell) | Weight rolls back onto the left foot, hips y -0.1, z 1.3 | Chest 45° right, lean 30° | Hands (-1.3, -0.6, 1.6), blade **low**, sweeping out to his right, tip just above the floor |
| 10 | Low coil | Hips z 1.3 | Chest 65° right | Hands (-1.5, 0.0, 1.8), blade pointing right and a little back, tip low |
| 13 | Drive | **Left foot in the air**, ankle z 0.6, passing | Hips turn first | Starts up, blade lagging |
| **16** | Cutting up | **Left foot planted at y -0.9** on frame 15. Legs pushing straight | Chest square, lean 12° | Hands (-0.8, -1.9, 2.4), blade forward and to his right, rising |
| 20 | High finish | Hips z 1.9 | Chest 50° left, leans back 5° | Hands (+0.6, -1.3, 4.4), blade up and to his left |
| 28 | Top-heavy | Small catch step with the right foot | Sways back | The blade tips over behind his left side |
| 66 | Start pose | Settles | Square | Comes down onto the right shoulder |

## GreatswordEliteCombo4Seq1: hilt strike

**Reads as:** a short, brutal punch with the **pommel**. The blade never swings. **Length:** about 40. **Chain:** none. Not held.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Left foot slightly in front | Square | Blade on his shoulder |
| 5 | Load (the tell) | Weight onto the right foot, hips z 1.7 | Chest 40° right, left shoulder forward | Hands pull back beside his right cheek (-1.2, -0.3, 3.3). **The pommel points at the player**, blade pointing back |
| 9 | Short step | **Left foot lands at y -0.7**, ankle no higher than 0.55 | Chest 15° right | Hands starting forward |
| **11** | Contact | Hips y -0.4 | Chest 10° left, lean 18° | Both arms punch, hands (-0.3, -2.1, 2.6). The blade still points back and up, over his right shoulder |
| 14 | Hold | Planted | Lean 20° | Arms straight for 2 frames |
| 40 | Start pose | Left foot slides back | Upright | Back to the shoulder |

**Wrong if:** the blade comes forward at any point.

---

# Remnant

**Body language:** an animal in a human body. The spine is always curved, the head juts forward and low, and the hands hang in front of the knees. **Nothing is symmetrical and nothing stops cleanly.** He overshoots, catches himself, and goes again. Hands are always open like claws.

**Attacks come from the shoulder and spine.** The whole back throws the arm, with the elbow loose. Never pose him like a boxer.

**Start pose** (`RemnantIdle`, frame 0): hips z 1.55, lean 30°, head bone around z 3.2 with the face up toward the player. Left foot y -0.4, right foot y +0.45, knees out. Left hand (+1.2, -0.9, 1.8), right hand (-1.3, -0.6, 1.7). His right shoulder hangs lower than the left.

## RemnantIdle: loop

**Reads as:** he can barely hold himself back. **Length:** 60, first and last frame identical. Feet never move.

| Frame | Pose | Body | Head and arms |
| ---: | :--- | :--- | :--- |
| 0 | Start pose | Right shoulder low | Face toward the player |
| 14 | Breathe in | Back arches up 0.08, shoulders rise unevenly, the left first | Hands lift 0.1 and turn inward |
| 24 | Breathe out | Sinks to hips z 1.5, weight shifts to the right foot | Hands drop and turn out |
| 34 | **Twitch** | Nothing else moves | Head snaps 15° to his right within 2 frames |
| 37 | Twitch back | Right shoulder jerks up once | Head returns, overshoots by 3°, settles |
| 46 | Sway | Weight shifts to the left foot | Right hand rakes slowly inward |
| 60 | Start pose | Same as frame 0 | Same as frame 0 |

## RemnantRun: loop

**Reads as:** a lurching, uneven run that looks like it's about to fall. **The right stride is long and the left one is short.** **Length:** 20, first and last frame identical. In place: planted feet slide back.

| Frame | Pose | Feet and hips | Chest and head | Arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Right contact | **Right foot lands at y -1.0.** Left foot behind at y +1.1, ankle z 0.7. Hips z 1.5 | Lean 40°, twisted 15° right | Left arm reaches forward, hand z 2.2. Right arm drags behind |
| 4 | Right sinks | Knee folds deep, hips z **1.35** | Shoulders dip to the right | Left hand paws the air |
| 8 | Left passes | Left ankle **z 1.0**, knee up. Right foot sliding back to y +0.6 | Rising, lean 35° | Arms swap |
| 11 | Left contact | **Left foot lands at y -0.6**, a short stride. Hips z 1.6 | Twisted 10° left | Right arm flung forward, wide |
| 14 | Push | Left leg straightens, right knee comes through high, ankle **z 1.1** | Lean 42° | Right hand at z 2.4 |
| 17 | Flight | **Both feet off the floor**, right leg reaching | Head stays level and locked on the player | Left arm starts forward |
| 20 | Right contact | Same as frame 0 | Same as frame 0 | Same as frame 0 |

**Wrong if:** both halves look the same. The limp is the point.

## RemnantCombo1Seq1: quick left claw

**Reads as:** a cat's swat, from outside left across to the right. **Length:** about 36. **Chain:** 19.

| Frame | Pose | Feet and hips | Chest and head | Left arm (attacks) | Right arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Hanging | Hanging |
| 6 | Rear back | Weight onto the right back foot, hips y +0.2 | Chest 40° **left**, back arches up, lean 15° | Swings out wide and back, elbow high, hand (+2.0, +0.4, 3.4) | Reaches forward, low |
| 10 | Wound up (the tell) | Left foot lifts slightly | Chest 50° left, head low and still | Hand (+1.9, +0.6, 3.6), palm forward | Reaching |
| 12 | Lunge | **Left foot in the air**, ankle z 0.6 | Spine whips round | Shoulder leads, hand trails | Pulls in |
| **14** | Contact | **Left foot lands at y -0.8.** Right foot y +0.6. Hips z 1.45 | Chest 10° left, lean 35° | Arm long, hand (+0.8, -2.2, 2.9), raking across | By his ribs |
| 16 | Across | Weight on the left foot | Chest 35° right | Hand (-0.6, -2.0, 2.6) | **Already swinging out and back** |
| 19 | Chain pose | Planted, left foot in front | Chest 45° right | Hand low by his right hip, (-0.7, -1.2, 2.0) | Loaded: hand (-2.0, +0.3, 3.3), elbow high |
| 36 | Start pose | Shuffles back | Sinks | Drops | Drops |

**The trick:** the right arm loads **while** the left one hits. That's why `Seq2` needs no wind-up.

## RemnantCombo1Seq2: quick right claw

**Reads as:** the other paw, instantly. **Length:** about 34. **Chain:** 13.

| Frame | Pose | Feet and hips | Chest and head | Right arm (attacks) | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Left foot in front | Chest 45° right | Loaded, out wide | Low by his right hip |
| 3 | Throw | Right foot drags up, from y +0.6 to +0.2, toes scraping | Spine whipping left, chest 20° right | Shoulder leads, hand trails | Pulls out of the way |
| **5** | Contact | Both feet planted, hips y -0.4, z 1.45 | Chest 5° left, lean 38° | Arm long, hand (-0.6, -2.2, 2.9), raking across | Swings behind |
| 8 | Across | Weight on the left foot | Chest 40° left | Hand (+0.7, -1.9, 2.5) | Out to his left |
| 13 | Chain pose | **Stumbles**: hips z 1.4, weight too far forward | Chest 35° left, head snaps back up to the player | Hand low in front, (+0.3, -1.5, 1.8) | Low in front, (+1.3, -1.0, 1.9) |
| 34 | Start pose | Catches himself, right foot steps back | Sinks | Drops | Drops |

**Both hands end low in front**, so the chain pose flows into either the slam or another left claw.

## RemnantCombo1Seq3: both hands slam down

**Reads as:** he rears up like a bear and drops his whole weight. **Length:** about 54. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq2` | Left foot in front | Lean 35° | Low in front |
| 6 | Heave | Hips push up to z 1.75 | Uncurls, lean 10° | Both hands swing up past his face, elbows out |
| 12 | Reared up (the tell) | On the balls of his feet, hips z **2.0**, the tallest he ever gets | Leans **back** 15°, belly exposed, head thrown back | **Both hands high above his head**, z 4.6, a shoulder's width apart, claws open |
| 16 | Tipping | Right foot leaves the floor | Starts to fall forward, head first | Hands stay high and behind |
| **20** | Falling | **Right foot lands at y -0.6**, beside the left. Feet wide. Hips z 1.4 | Lean 45° | Both arms come down together, hands (±0.6, -2.0, 2.8) |
| 23 | Impact | Deep squat, hips z **1.0** | Lean 70°, face near the floor | **Both palms on the floor**, hands z 0.5, y -1.8 |
| 23 to 38 | Down | Stays down. The back heaves with two breaths | Head hangs | On the floor |
| 46 | Pushes up | Hips rise **before** the hands leave the floor | Uncurls | Drag inward |
| 54 | Start pose | Start pose | Head last | Hanging |

## RemnantCombo2Seq1: pounce (LEAP)

**Reads as:** a wolf. He goes **down on all fours**, trembles, and launches through the air. **Length:** about 64. **Chain:** 32. **Step:** 16 to 26.

| Frame | Pose | Feet and hips | Chest and head | Both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Hanging |
| 6 | Dropping | Hips fall to z 1.2, feet apart and level | Lean 60° | Both hands reach for the floor |
| 10 | All fours (the tell) | Hips z 1.1, y **+0.5**, knees folded under him, heels up | **Back almost level**, head up and forward at z 2.0 | **Both palms flat on the floor**, hands z 0.5, y -1.3 |
| 10 to 14 | Tremble | Hips sink and rock back 0.15. Both feet planted | Shoulder blades rise, tiny shake | Press into the floor |
| 16 | Launch | **Both legs snap straight together**, toes the last to leave | Body shoots forward and up, lean 50° | Hands leave the floor |
| 20 | Flight | **Both feet well off the floor**, ankles z 1.3 or more, legs trailing behind. Hips z **2.3** | Stretched long, lean 55°, mouth open | Both arms up and forward, hands z 3.8, claws open |
| **24** | Contact | Still in the air, coming down. Knees pulling in under him | Lean 45° | Both hands rake down, (±0.6, -2.3, 3.1) |
| 26 | Landing | **Both feet land**, left y -0.5, right y +0.3. Hips z 1.2 | Lean 50° | Hands follow through to z 1.6 |
| 32 | Chain pose | Squat, hips z 1.15 | Lean 65°, head up | Left palm on the floor, right hand low by his right knee |
| 48 | Missed | Skids: one palm and one knee almost down | Head shakes once | Left palm on the floor |
| 64 | Start pose | Start pose | Start pose | Hanging |

**Must pass:** no foot touches the floor from frame 17 to 25, and the hips rise above z 2.1 in flight. **Wrong if:** it looks like a run or a lunge.

## RemnantCombo2Seq2: upward claw as he lands

**Reads as:** he springs out of the squat and tears upward. **Length:** about 48. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Right arm (attacks) | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Squat, left foot in front | Lean 65° | Low by his right knee | Palm on the floor |
| 6 | Wind down | Hips z 1.1, weight on the right foot | Chest 45° right, right shoulder almost at his knee | Hand (-1.3, +0.3, 0.9), palm up | Still on the floor |
| 10 | Loaded (the tell) | Coiled, still | Face up to the player | Creeps back | Lifts off |
| **14** | Ripping up | Legs drive straight, hips z 1.6. Right foot starts to step | Chest square, lean 20° | Long arm, hand (-0.5, -2.0, 2.5), moving steeply **up** | Pulls back |
| 18 | Top | **Right foot lands at y -0.5.** Hips z 1.95, on his toes | Chest 35° left, leans back 10° | Hand (+0.4, -1.3, 4.5), claws to the sky | Behind him |
| 24 | Falls out of it | Drops back onto flat feet | Curls down | Arm flops | Hangs |
| 48 | Start pose | Start pose | Start pose | Hanging | Hanging |

## RemnantCombo3Seq1: low swipe while scurrying right (SIDE STEP)

**Reads as:** a crab-like scuttle **to his right**, swiping at your legs and waist on the way. His chest keeps facing the player. **Length:** about 44. **Chain:** 23. **Step:** 4 to 14.

The code moves him to his right (-X) and slightly forward. In place, that means **planted feet slide to his left (+X)**, not back.

| Frame | Pose | Feet and hips | Chest and head | Right arm (attacks) | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Start pose | Feet about 1.0 apart | Start pose | Hanging | Hanging |
| 4 | Drop (the tell) | Hips z **1.15**, weight on the left foot, right foot lifting | Lean 45°. The **head tips to his right** | Swings out to his right, hand (-2.0, -0.4, 1.8) | Hangs low between his knees, hand z 1.1 |
| 7 | First side step | **Right foot lands wide**, x -1.3, after an ankle height of 0.6 | Stays low | Cocked out wide | Swings out to his left |
| 10 | Cross | **Left foot lifts** (ankle 0.6) and closes in **behind** the right, x -0.4, y +0.5 | Level, the head doesn't bob | Cocked | Trails |
| 14 | Second side step | **Right foot lands wide again**, x -1.3. Left leg stretched out. Hips z 1.2. Travel ends | Chest 30° right, then starts to whip left | Starts its swing | Out for balance |
| **15** | Contact | Planted | Chest 15° right, lean 45° | Long and low, hand (-0.9, -2.1, 2.2), raking from right to left | Out |
| 18 | Across | Weight on the right foot | Chest 35° left | Hand (+0.5, -1.9, 1.9) | Swings behind |
| 23 | Chain pose | Wide crouch, hips z 1.25 | Chest 45° **right**, rebounding | Drops to his knee | **Loaded across his body**: hand by his right shoulder, elbow pointing at the player |
| 44 | Start pose | Feet gather back under him | Start pose | Hanging | Hanging |

**Must pass:** three footfalls (right, left, right), and the hips stay below z 1.4 from frame 4 to 23. **Wrong if:** he turns and runs sideways. The chest faces the player the whole time.

## RemnantCombo3Seq2: backhand claw

**Reads as:** a backhand slap with the left claw, out of the crouch. **Length:** about 42. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Left arm (attacks) | Right arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Wide crouch | Chest 45° right | Across his body | By his knee |
| 7 | Wound tighter (the tell) | Weight on the right foot, hips z 1.2 | Chest 60° right, eyes over the left elbow | Hand by his right cheek, elbow forward | Braced on his right thigh |
| 11 | Uncoil | **Left foot steps** toward the player, ankle 0.6 | Hips turn first | Elbow leads | Pushes off |
| **14** | Contact | **Left foot lands at y -0.8** on frame 13. Hips z 1.5 | Chest 10° left, lean 25° | Elbow snaps straight, hand (+0.6, -2.2, 2.9), **back of the hand leading** | Swings back |
| 17 | Through | Weight on the left foot | Chest 55° left | Arm wide, hand (+2.2, -0.6, 3.1) | Behind him |
| 24 | Overshoot | Stumbles a half step to his left | Head whips back to the player | Flops down | Hangs |
| 42 | Start pose | Start pose | Start pose | Hanging | Hanging |

## RemnantCombo4Seq1: thrash all around

**Reads as:** a cornered animal lashing out at whatever is behind him. First **right and back**, then **left and back**. His feet stay roughly in place. **Length:** about 52. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Right arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Hanging | Hanging |
| 5 | Flinch | Hips z 1.4, feet wide | The **head snaps over his right shoulder** | Pulls in to his chest | Pulls in |
| 10 | Hugging himself (the tell) | Hips z 1.3 | Chest 35° **left**, shoulders high, curled up tight | Wrapped across to his left side | Wrapped across to his right side |
| **14** | First lash | Pivots on both feet, hips turn 50° right | Chest **100° right**, head leading | Flies out backhand, arm straight, hand z 2.9, sweeping from his front through his right side to **behind him** | Out to the other side |
| 17 | Behind | Right foot stepped back to y +0.8 | Chest 130° right | Reaching straight behind him | Follows across his front |
| 21 | Second lash | Pivots back, hips turn 50° left | Whips through the front to 60° left | Trails | Flies out backhand, hand z 2.9, sweeping from his front through his left side |
| 24 | Behind, other side | Left foot stepped back to y +0.8 | Chest **110° left** | Trails | Reaching behind him. Last dangerous frame |
| 32 | Dizzy | Feet stumble back under him | Comes round to the front, head last | Hangs | Hangs |
| 52 | Start pose | Start pose, **facing the way he started** | Start pose | Hanging | Hanging |

**The whole body may turn** through `LowerTorso`, not only the chest. A spine can't twist 130° by itself: split it about 50° hips, 60° chest, and the rest from the shoulder.

---

## Before handing a clip over

1. Frame 0, the chain frame and the last frame match their sheets. A follow-up's frame 0 matches the previous clip's chain frame.
2. Every foot landing happens on its frame, give or take 1, and planted feet don't float or sink.
3. Clips marked STEP, LEAP or SIDE STEP pass their own checks.
4. The blade tip stays above the floor, except on a slam's impact, where it only touches.
5. The attack can be recognised from a still of its tell, seen from the front, without the weapon's glow.
6. The row in the timing sheet of `ANIMATIONS_PLAN.md` is filled in from the finished clip.

## Assumptions

- The poses are designed from the approved movesets and measured against existing clips. None of them was tried on the rig, so the animator may need to adjust numbers.
- The knife is about 0.95 BU and the greatsword about 4.9 BU from the hand to the tip. Measure the real models before checking reach and floor contact.
- The rig has no separate finger bones in the checked armature, so "claws open" is shown by the angle of the whole hand.
