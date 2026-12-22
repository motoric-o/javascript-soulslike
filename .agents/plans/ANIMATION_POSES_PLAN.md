# Animation Pose Sheets

- **Status:** DRAFT
- **Goal:** describe every approved regular-enemy and boss clip pose by pose, so the animator session doesn't have to guess
- **Non-goals:** damage and wiring. `ANIMATIONS_PLAN.md` stays the source for file names, timing targets and rules
- **Engine changes:** None
- **Measured from:** `GuardKnight_Movesets.blend`, `Greatsword.blend` and `BasicMovements.blend`

**Covers 71 clips:** Bandit 7, Guard Knight 6, veteran Guard 1, greatsword elite 8, Remnant 10, Geron 16, Orin, The First Remnant 18, the King 5. The optional `BanditCombo4Seq1` and the pending spear elite aren't included. Reused clips (`GreatswordSeq1`, `Punch_Left`, `Backstep`, `Roll`) need no sheet.

Read "How to read a sheet" and "Stepping attacks" first, then only the enemy you're working on. For a boss, also read the start of "Bosses": the boss numbers are at a different scale.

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

# Bosses

Both bosses are **3 m tall in the game**, while the player is 1.8 m. The numbers below use the same `__Orin_Armature` units as the rest of this file, at the boss's own size. So one BU on a boss is about **0.62 m**, and the player looks small:

| Boss landmark (boss BU) | Value |
| :--- | :--- |
| **Player's chest, where level attacks must land** | **z 2.1** |
| Player's face and throat (grabs) | z 2.3 to 2.6 |
| Player's knees (low sweeps) | z 0.8 |
| Player's whole height | z 2.9, about the boss's hip and lower chest |
| 1.5 m (close-only range) | 2.4 BU |
| 1 m of travel | 1.6 BU |

**Rigs:** Geron and the King use the same R15 bone names as Orin. Animate on their own rigs; if a limb is longer or shorter than Orin's, keep the angles, footwork and the landing point of the weapon, and scale the positions.

**Grab victim clips** are on **Orin's** rig at the player's size, so they use the normal player numbers from "How to read a sheet", not the boss numbers.

**Held attacks:** same structure as the elite (top of wind-up, 3 drift frames, 3 tell frames, hit 9 frames after the tell starts), but each boss has **its own tell**, described at the top of its section, so the player doesn't carry the elite's timing over.

---

# Geron

**Body language:** a parade-ground soldier who thinks this fight is beneath him. **Upright, chin up, shoulders square, nothing wasted.** Phase 1 moves are drills: clean starts, clean stops, the halberd returning to the same guard every time. Phase 2 (after `GeronPhase`) uses the same clips played faster; the anger comes from speed, not from new poses.

**Halberd:** about **5.4 BU** long at his size (3.3 m). Hold it two-handed like a pike: the **right hand at the back** of the shaft, about 1.2 from the butt spike, and the **left hand in front**, about 1.3 further up. The head is about 2.9 beyond the left hand. **The axe blade faces his left, the hook faces his right.** On sweeps, roll the shaft in his hands so the axe edge leads.

**Start pose** (`GeronIdle`, frame 0): side-on pike guard. Left foot y -0.6, x +0.3. Right foot y +0.5, x -0.5. Hips z 1.8. Chest 30° right, no lean, chin raised 5°. Right hand (-0.9, +0.2, 2.2) at his right hip, left hand (-0.3, -1.0, 2.4). The head points at the player's chest, tip about (0.0, -3.9, 2.6), a little high.

**Geron's tell for held attacks (3 frames):** the **front foot slides back about 0.2 and plants** (a brace), the **back hand pulls the butt down 0.15**, and the halberd head lifts 5°. It looks like a soldier settling his grip before a drill strike.

## GeronIdle: loop

**Reads as:** a sentry at his post. Almost still. **Length:** 60, first and last frame identical. Feet never move.

| Frame | Pose | Body | Halberd and arms |
| ---: | :--- | :--- | :--- |
| 0 | Start pose | Chin up | Head aimed at the player's chest |
| 20 | Breathe in | Chest rises 0.04, shoulders back | Head lifts 0.05 |
| 40 | Breathe out | Settles, hips z 1.78 | Head returns to the line |
| 50 | Grip | Nothing else moves | Right hand turns the shaft 5° and back |
| 60 | Start pose | Same as frame 0 | Same as frame 0 |

## GeronIntro

**Reads as:** he doesn't think you're worth drawing on. **Length:** about 75. Ends on `GeronIdle` frame 0.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | At his post | Feet together, standing tall, hips z 2.0 | Square, chin up 10° | Halberd planted upright at his right side, butt on the floor at (-0.9, -0.2, 0). Right hand on the shaft at z 3.4. Left hand at his side |
| 15 | Contempt | Still | Head tilts 8° to his left, looking down at the player | Still |
| 30 | Takes it up | Weight onto the right foot | Chest starts turning right | Lifts the halberd off the floor. Left hand takes the shaft at z 2.8 |
| 45 | Lowers it | Left foot starts forward | Chest 20° right | Head swings down and forward in an arc, passing over his head height at z 4.5 |
| 60 | Steps in | **Left foot lands at y -0.6** | Chest 30° right | Head comes down to the guard line |
| 75 | `GeronIdle` | Start pose | Start pose | Start pose |

## GeronWalk: loop (SHOULD)

**Reads as:** a heavy, measured march. **Length:** 40, first and last frame identical. In place: planted feet slide back.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Left contact | **Left foot lands at y -0.8.** Right foot behind at y +0.7. Hips z 1.85 | Chest 30° right, head locked on the player | Guard pose, head steady |
| 10 | Pass | Right ankle z 0.8, passing | Upright | The head stays on the line, at most 0.1 of bob |
| 20 | Right contact | **Right foot lands at y -0.6**, a shorter step (he keeps side-on) | Upright | Guard |
| 30 | Pass | Left ankle z 0.8, passing | Upright | Guard |
| 40 | Left contact | Same as frame 0 | Same as frame 0 | Same as frame 0 |

## GeronCombo1Seq1: straight thrust

**Reads as:** a drill thrust: draw back, step, drive. **Length:** about 60. **Chain:** 34. The code moves him in when the player is 3 to 5 m away.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard |
| 8 | Draw back | Weight onto the right foot, hips y +0.3 | Chest 45° right | Both hands pull back: right (-1.1, +0.9, 2.2), left (-0.6, -0.2, 2.3). Tip about y -3.1 |
| 14 | Coiled (the tell) | Hips z 1.7. Left heel light | Chest 50° right, chin down for the first time | Tip drops exactly onto the player's chest line, z 2.1, and stops |
| 18 | Step | **Left foot in the air**, ankle z 0.55, sliding forward | Hips start square | Halberd still back |
| 22 | Plant | **Left foot lands at y -1.2** | Chest 30° right | Starts forward |
| **24** | Contact | Right leg straightening, heel up | Chest 15° right, lean 15° | Right hand drives to (-0.4, -1.0, 2.2), left hand (-0.1, -2.0, 2.2). **Tip (0.1, -4.9, 2.1)**, level |
| 27 | Full reach | Hips y -0.5 | Lean 18° | Tip y -5.2 |
| 34 | Chain pose | Planted, left foot in front | Lean 12° | Pulled back halfway, tip y -4.6, still level |
| 60 | Start pose | Left foot slides back | Rises | Returns to the guard |

## GeronCombo1Seq2: sideways sweep with the axe head, right to left

**Reads as:** he turns the thrust into a swing. **Length:** about 66. **Chain:** 30.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Left foot in front | Lean 12° | Level, tip y -4.6 |
| 6 | Swing out | Weight onto the right foot | Chest 70° right | Rolls the shaft so the **axe edge faces his left**. The head swings out to his right: tip about (-4.2, -1.8, 2.2) |
| 12 | Hips lead (the tell) | Hips turning square, right heel lifts | Chest still 60° right | Head held out right, still |
| 15 | Step | **Right foot in the air**, ankle z 0.6, passing | Hips square | Head starts moving |
| **18** | Contact | **Right foot lands at y -0.9** | Chest 20° right, lean 15° | Head sweeping across at about **(-3.3, -3.9, 2.1)** |
| 21 | Across | Weight on the right foot | Chest square | Head straight ahead, (0.0, -5.0, 2.1) |
| 24 | End | Planted | Chest 45° left | Head out to his left, (+3.8, -3.0, 2.1) |
| 30 | Chain pose | Planted, right foot in front | Chest 55° left | Head drifts on to his left and a little back |
| 66 | Start pose | Steps back into the guard | Turns back | Returns to the guard |

## GeronCombo1Seq3: overhead chop (HELD)

**Reads as:** the drill ends with the axe coming straight down. **Length:** about 80. **Hold:** 15. **Chain:** none. Opening about 1 s.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq2` | Right foot in front | Chest 55° left | Head to his left |
| 8 | Raise | Pushes up, hips z 1.95 | Chest turning square | Head swings up and over: hands rising past his face |
| 15 | Top of wind-up | Both feet flat, right foot in front | Square, leans **back** 10° | Hands above his head: right (-0.3, +0.4, 4.4), left (0.0, -0.6, 4.6). Head up and tipped back 30° past vertical, axe edge facing forward |
| 15 to 18 | **Drift** | Still | Still | Head creeps back 5° |
| 18 to 21 | **Tell** | **Front foot slides back 0.2 and plants** | Shoulders set | Butt pulled down 0.15 |
| 24 | Falling | Hips z 1.7 | Lean 20° | Hands coming forward and down, head passing z 4 |
| **27** | Impact | Knees bent, hips z 1.5 | Lean 30°, head down | Hands (0.0, -1.6, 1.9) and (0.0, -2.6, 1.5). **Axe head on the floor at about y -5.2** |
| 27 to 45 | Stuck | Doesn't move | One slow breath | Axe bitten into the floor |
| 60 | Pulls free | Weight rocks back | Lean 15° | Two tugs, the head lifts |
| 80 | Start pose | Steps back | Rises | Returns to the guard |

## GeronCombo2Seq1: two steps and a lunging thrust (STEP)

**Reads as:** a charge with a pike. **Length:** about 80. **Step:** 6 to 28. The code moves him 6 to 9 m. Opening about 1.2 s.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard |
| 4 | Lower the point (the tell) | Hips sink to z 1.6 | Chest 40° right, lean 15° | Head drops level to the player's chest line and **locks**: right hand (-0.9, +0.3, 2.0), left (-0.4, -0.9, 2.1) |
| 8 | First stride | **Right ankle z 0.9**, knee high, passing | Lean 18° | Locked |
| 12 | Right lands | **Right foot y -1.0** | Lean 18° | Locked |
| 16 | Second stride | **Left ankle z 1.0**, passing | Lean 20° | Locked |
| 20 | Left lands | **Left foot y -1.1** | Lean 20° | Locked |
| 24 | Lunge step | **Right ankle z 0.7**, a long reach forward | Lean 25° | Locked |
| 28 | Last landing | **Right foot y -1.4.** Left foot back at y +1.1, heel up. Travel ends | Chest 30° right | Only now starts forward |
| **30** | Thrust | Hips y -0.8 | Chest 10° right, lean 30° | Arms drive out. **Tip (0.0, -5.6, 2.1)** |
| 33 | Full extension | Hips y -0.9 | Lean 32° | Tip y -5.9 |
| 40 | Overextended | Still | Lean 32°, head down | The tip sags 20° toward the floor: this is the opening |
| 76 | Recover | Right foot draws back | Rises | Pulls the halberd back to the guard |
| 80 | Start pose | Start pose | Start pose | Guard |

**Must pass:** three landings at 12, 20 and 28, and the halberd locked from 4 to 27.

## GeronCombo3Seq1: low sweep, right to left

**Reads as:** he drops and cuts at your legs from the edge of his reach. **Length:** about 56. **Chain:** none. Roll through it.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard |
| 6 | Crouch out | Feet widen to x ±0.8, hips z 1.4 | Chest 60° right | Axe edge rolled to face his left. Head swung out to his right and **low**, about (-4.0, -1.6, 0.9) |
| 12 | Deep crouch (the tell) | **Right knee nearly to the floor**, z 0.6. Hips z 1.2 | Lean 25°, head low | Head skims 0.3 above the floor and stops |
| 16 | Hips lead | Pushes off the right foot | Hips turning | Head starts moving, still low |
| **21** | Contact | Weight shifting onto the left foot | Chest 25° right | Head sweeping at **(-3.2, -4.2, 0.8)**, the player's knees |
| 24 | Across | Still crouched | Chest square | Head (0.0, -5.3, 0.8) |
| 27 | End | Weight on the left foot | Chest 50° left | Head (+4.0, -3.4, 0.8) |
| 31 | Follow-through | Still | Chest 70° left | Head trails left and back |
| 56 | Start pose | Stands | Turns back | Returns to the guard |

**The head stays between z 0.6 and 1.0 from frame 16 to 27.** Higher and the player can't roll under the timing they learned; lower and it hits the floor.

## GeronCombo4Seq1: butt-end jab

**Reads as:** a short, rude shove with the wrong end of the halberd. Only when the player is pressed against him. **Length:** about 40. **Chain:** none.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard |
| 4 | Reverse | Weight back onto the right foot | Chest swings 30° left | Right hand pushes the butt end forward at hip height. The head lifts up and back over his left shoulder |
| 8 | Aimed (the tell) | Hips z 1.75 | Chest 40° left, chin tucked | **Butt spike pointing at the player's chest**, about (-0.6, -1.3, 2.3). The head stands up behind him |
| **15** | Contact | Left foot slides forward 0.2 | Chest 10° left, lean 10° | Right arm punches the butt end out: **spike (-0.3, -2.3, 2.1)** |
| 18 | Push through | Still | Lean 12° | Spike y -2.5 |
| 40 | Start pose | Settles | Turns back | Swings the head back down to the guard |

**Must pass:** the spike reaches y -2.3 to -2.5 (1.5 m) and no further.

## GeronPhase

**Reads as:** the drill is over. He slams the halberd down and roars. **Length:** about 60. Ends on `GeronIdle` frame 0. He can't be hit while it plays.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard |
| 10 | Draws up | Stands tall, feet together, hips z 2.0 | Square, chin up | Halberd swings upright, both hands at z 3.2 |
| **18** | Slam | Knees bend hard, hips z 1.6 | Lean 10° | **Butt spike hits the floor** at (-0.9, -0.3, 0). The code can add dust here |
| 24 | Roar | Feet wide, x ±0.8 | **Head thrown back 25°, chest arched, jaw open** | Right hand on the upright shaft. **Left arm swings out wide**, fist clenched |
| 42 | End of roar | Still | Head comes down, glaring | Left arm drops |
| 50 | Takes up the halberd | Left foot steps forward | Chest turns 30° right | Lowers the head into the guard |
| 60 | `GeronIdle` | Start pose | Start pose | Start pose |

## GeronSlam: two-handed axe chop with a shockwave (HELD)

**Reads as:** the halberd goes all the way round behind him before it comes down. Bigger and slower than the drill chop, and **can't be parried**. **Length:** about 100. **Hold:** 21. **Chain:** none. Opening about 1.5 s.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard |
| 6 | Step back | **Left foot steps back** to y +0.4 | Chest square | Head swings down and back past his right side, low |
| 14 | Windmill | Weight on the left (back) foot | Leans back 10° | Head goes **behind him and up** in a full circle, hands passing his right ear |
| 21 | Top of wind-up | Both feet flat, right foot in front at y -0.4 | Leans **back 15°**, chin up | Hands high: right (-0.2, +0.4, 4.6), left (0.0, -0.3, 4.9). **Head behind him, pointing back and down 40°** |
| 21 to 24 | **Drift** | Still | Still | Head creeps back 5° |
| 24 to 27 | **Tell** | **Front foot slides back 0.2 and plants** | Shoulders set | Butt pulled down 0.15 |
| 29 | Step through | **Left foot lands at y -1.0** | Lean 20° | Head coming over the top |
| **33** | Impact | Knees bent, hips z 1.3 | Lean 45°, head down | Hands low: (0.0, -1.5, 1.4) and (0.0, -2.6, 1.0). **Axe head on the floor at about (0.0, -5.4, 0)**. The code starts the shockwave here |
| 33 to 60 | Stuck | Doesn't move | Heavy breathing, shoulders rising | Axe buried |
| 78 | Wrench free | Weight rocks back | Lean 20° | Three tugs |
| 100 | Start pose | Steps back | Rises | Returns to the guard |

**Wrong if:** it looks like `GeronCombo1Seq3` with more frames. The step back and the full circle behind him are what tell the player "slam, not chop".

## GeronFlurry: three thrusts (SHOULD)

**Reads as:** an angry, short-range triple stab. **Length:** about 80. **Hits:** 18, 30 and 42. **Chain:** none, but the code can stop the clip at frame 24 or 36 if a thrust misses.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard |
| 8 | Draw back | Weight back | Chest 45° right | Both hands pull back, tip y -3.1 |
| 12 | Snap (the tell) | Still | Chin down | **Both elbows snap back 0.2 at once** and the tip rises 10° |
| **18** | Thrust 1 | Left foot slides 0.3 forward | Lean 15° | Tip (0.0, -5.0, 2.1) |
| 24 | Ready | Still | Lean 10° | Pulled back to tip y -3.6. **Same pose as frame 36** |
| **30** | Thrust 2 | Left foot slides 0.3 forward | Lean 15° | Tip (+0.4, -5.0, 2.2), slightly to his left |
| 36 | Ready | Still | Lean 10° | Tip y -3.6 |
| **42** | Thrust 3 | **Left foot steps 0.6 forward** | Lean 25° | The longest: tip (0.0, -5.5, 2.1) |
| 50 | Hangs there | Still | Lean 25°, breathing hard | Tip sagging 10° |
| 80 | Start pose | Steps back | Rises | Guard |

## GeronSpin: full 360° sweep (SHOULD)

**Reads as:** he swings the halberd all the way round himself to clear his back. **Length:** about 76. **Chain:** none. Opening about 1.2 s. **The body turns exactly 360° to his right and ends facing the way it started**, like `GuardCombo3Seq1`.

| Frame | Pose | Feet and hips | Chest and head | Halberd and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard |
| 8 | Counter-coil | Feet wide, hips z 1.6 | Chest 60° **left**, head looking over his right shoulder | Head swung across to his left, axe edge facing his right |
| 12 | Release (the tell) | Pushes off, heels light | Chest 30° left | Head lifts to z 2.1 and starts moving |
| 18 | Turning | Pivots on the right ball of the foot | Facing his right, **the head leads** | Arms straight out, head level |
| **24** | Right side | Left foot stepping round | Facing his right | Head passing his right side at **(-5.0, 0, 2.1)** |
| 30 | Behind | Feet crossing | Back to the front | Head behind him, (0, +5.0, 2.1) |
| 36 | Left side | Uncrossing | Facing his left | Head at his left, (+5.0, 0, 2.1) |
| 42 | Front | Left foot plants in front, hips z 1.6 | Facing front, chest 40° right | Head in front, slowing. Last dangerous frame |
| 52 | Unsteady | Feet shuffle | Rises | Head drifts down |
| 76 | Start pose | Start pose | Start pose | Guard |

**Turn through `LowerTorso`**, about 90° per 6 frames from 18 to 42. Split it between hips and chest like the guard's turning slash.

## GeronGrab: the reach

**Reads as:** he stabs the halberd into the floor and reaches for your throat. **Length:** about 60. **Reach:** 24 to 30. The miss is in the same clip.

| Frame | Pose | Feet and hips | Chest and head | Right arm (halberd) | Left arm (the grab) |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | Guard | On the shaft |
| 6 | Plants it | Weight onto the right foot | Chest 30° right | **Butt spike stabbed into the floor** at (-1.0, -0.2, 0), shaft upright, hand at z 3.0 | **Lets go** |
| 12 | Drawn back (the tell) | Hips z 1.6, crouching | Chest 40° left (left shoulder back), head down, eyes on the player | Holds the shaft | Pulled back to his left hip, **hand open, fingers spread** |
| 18 | Step | **Left foot in the air**, ankle z 0.7 | Chest square | Holds the shaft | Starts forward |
| 22 | Plant | **Left foot lands at y -1.0** | Lean 20° | Holds the shaft | Reaching |
| **24** | Reach | Hips y -0.3 | Lean 25° | Holds the shaft | **Arm straight, open hand at (+0.2, -2.2, 2.3)**, the player's throat |
| 30 | Closes | Still | Lean 25° | Holds the shaft | Hand snaps shut. On a catch, `GeronGrabHit` takes over here |
| 36 | Missed | **Lurches forward**, left knee folds | Lean 35° | Leans on the shaft to stay up | Fist on empty air, swings down |
| 48 | Recovers | Pushes back up | Rises | Pulls the halberd out of the floor | Takes the shaft again |
| 60 | Start pose | Start pose | Start pose | Guard | On the shaft |

## GeronGrabHit: lift and slam

**Reads as:** he holds you up by the throat, looks at you, then slams you into the floor. **Length:** about 90. **Hits:** 12 (squeeze) and 60 (slam). **Player placed 1.35 m (2.2 BU) in front of him, facing him.** Animate with `GeronGrabVictim` in one scene.

| Frame | Pose | Feet and hips | Chest and head | Right arm | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Reach pose | Same as `GeronGrab` frame 24 | Lean 25° | On the planted shaft | Hand closed at (+0.2, -2.2, 2.3) |
| **12** | Squeeze | Rises, hips z 1.8 | Lean 10° | On the shaft | **Lifts**: hand (+0.2, -1.8, 3.6). One short shake |
| 24 | Held up | Standing tall | Upright, chin up | On the shaft | **Hand (+0.2, -1.7, 4.2)**: the player's feet are about 1.2 m off the floor |
| 24 to 44 | Looks at him | Still | **Head tilts, looking up at Orin**. This is a story beat: keep it calm | On the shaft | Still. The arm doesn't tire |
| 50 | Raises | Weight onto the toes | Leans back 5° | On the shaft | Hand up to (+0.2, -1.6, 4.5) |
| **60** | Slam | Knees bend hard, hips z 1.3 | Lean 40° | Lets go of the shaft for balance | **Drives straight down** to (+0.2, -2.3, 0.6): the player's back hits the floor |
| 66 | Releases | Stays crouched | Looking down at him | Back on the shaft | Opens and lifts away |
| 76 | Stands | Rises | Upright, chin up | Pulls the halberd out of the floor | Takes the shaft |
| 90 | Start pose | Start pose | Start pose | Guard | On the shaft |

**Hand travel check:** the left hand stays between y -1.6 and -2.3 the whole time, so the player moves less than 0.5 m sideways.

## GeronGrabVictim (on Orin)

**Reads as:** choked, lifted, dropped. **Length:** about 90, frame for frame with `GeronGrabHit`. **Player numbers**, on Orin's rig. All lifting is on `HumanoidRootPart`, in this clip only.

| Frame | Pose | Root | Body | Arms and legs |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Caught | On the floor | Upright, head forced up | Hands fly to his throat |
| 12 | Squeezed | Rising | **Jolts**, chin up | Both hands on Geron's wrist |
| 24 | Held up | **Up 3.2** (about 1.2 m) | Back arched | Hands pulling at the wrist. **Legs hang**, toes pointing down |
| 32 | Struggles | Up 3.2 | Twists once | One kick, the right leg |
| 44 | Weakening | Up 3.2 | Head lolls back | Kicks slow down |
| 50 | Lifted higher | Up 3.6 | Limp | Hands slipping |
| **60** | Slammed | **Back to 0**, moving 0.3 or less sideways | **Lands flat on his back** | Arms flung out |
| 66 | Bounce | 0 | Small bounce, head knocks back | Arms settle |
| 90 | Lying | 0 | **Exactly `GetUp_Back` frame 0** | Same |

**Must pass:** the hips end within 0.5 m of where he was caught, and the last frame matches `GetUp_Back` frame 0 bone for bone.

---

# Orin, The First Remnant

**Body language:** Orin's body worn by something that isn't Orin. **It's a puppet: the sword moves first and the body follows**, the opposite of the elite, whose feet lead. It holds unnaturally still, then moves all at once. **The head is always tilted about 15° to its left**, curious, as if studying the player. It never breathes visibly.

**Greatsword:** `RemnantGreatsword.glb`, about **5.7 BU** long at this size (3.5 m). Two hands on the grip except where a sheet says otherwise.
- **Level sweeps:** hands at **z 2.1**, blade level: the player's chest.
- **Slams:** hands come down to **z 1.0**, blade about 10° below level, tip just touching the floor.

**Start pose** (`FirstRemnantIdle`, frame 0): **the same as Orin's `GreatswordIdle_2H`** (both hands at the right shoulder, blade resting back over it, left foot slightly in front), plus the head tilt. This lets the reused `GreatswordSeq1` start cleanly from it.

**The Remnant's tell for held attacks (3 frames):** the **head snaps upright** from its tilt and **both shoulders jerk up 0.1**, then drop. Nothing else moves. It should look like something waking up inside the body.

**"King too":** clips marked this way are also played by the King, slower. Keep them free of anything that only makes sense in Orin's body. The King also uses the idle and the walk, so keep the head tilt small enough to read as a proud cock of the head on him.

## FirstRemnantIdle: loop

**Reads as:** too still. **Length:** 90, first and last frame identical. Feet never move. King too.

| Frame | Pose | Body | Head and sword |
| ---: | :--- | :--- | :--- |
| 0 | Start pose | Still | Tilted 15° left |
| 30 | Sway | Whole body leans 2° to its left, from the ankles, like something hanging | Tilt grows to 18° |
| 50 | **Twitch** | Nothing else moves | Head straightens to 5° within 2 frames, then slowly tilts back |
| 70 | Sway back | Leans 2° to its right | Tilt 15° |
| 90 | Start pose | Same as frame 0 | Same as frame 0 |

## FirstRemnantWalk: loop

**Reads as:** gliding. The hips don't bob. **Length:** 48, first and last frame identical. In place: planted feet slide back. King too.

| Frame | Pose | Feet and hips | Chest and head | Sword and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Left contact | **Left foot lands at y -0.9**, sliding in flat, not heel first. Right foot behind at y +0.8. Hips z 1.85 | Upright, head tilted, locked on the player | Sword held low in both hands at its right hip, **tip trailing 0.3 above the floor** behind it |
| 12 | Pass | Right ankle z 0.5, foot skimming | **Hips stay at z 1.85** | Still |
| 24 | Right contact | **Right foot lands at y -0.9**, flat | Same | Still |
| 36 | Pass | Left ankle z 0.5 | Same | Still |
| 48 | Left contact | Same as frame 0 | Same as frame 0 | Same as frame 0 |

## FirstRemnantRise

**Reads as:** the fog clears and Orin's own body stands up, wrongly. **Length:** about 90. Ends on `FirstRemnantIdle` frame 0.

| Frame | Pose | Feet and hips | Chest and head | Sword and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Kneeling | On its right knee, left foot flat in front. Hips z 0.9 | Curled forward, lean 50°, head hanging | Both hands on the grip, **sword point planted in the floor** in front of it, blade upright |
| 20 | Still | Doesn't move | Doesn't move | Doesn't move |
| 30 | The head | Still | **Only the head lifts**, slowly, and tilts 15° left, looking at the player | Still |
| 45 | Chest first | Knees still bent | **The chest rises before the legs push**, as if pulled up by a string | Hands slide up the grip |
| 60 | Stands | Legs straighten last. Hips z 1.85 | Upright | Sword still planted |
| 70 | Pulls the sword | Still | Still | Pulls it out of the floor in one clean motion |
| 80 | Shoulders it | Left foot slides forward | Still | Swings the blade up onto its right shoulder |
| 90 | `FirstRemnantIdle` | Start pose | Start pose | Start pose |

## GreatswordSeq1 (reused, not animated)

The player's own clip, played on the 3 m body and slower. **Nothing to animate.** Before animating `FirstRemnantCombo1Seq2`, open `Greatsword.blend` and copy `GreatswordSeq1`'s pose at its chain frame: that pose is `Seq2`'s frame 0.

## FirstRemnantCombo1Seq2: spin into a second sweep

**Reads as:** it doesn't stop the player's swing where the player would. It lets the sword pull it all the way round, back turned for a moment, and the blade comes round again. **Length:** about 66. **Chain:** 30.

The sheet assumes `GreatswordSeq1` ends with the blade out to its **left**. If it ends on the right, mirror this sheet.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `GreatswordSeq1` | As copied | As copied | Blade to its left |
| 4 | Carried on | Pivots on the left foot | **The sword pulls the chest on to 120° left**, hips following late | Blade swinging behind it |
| 8 | Back turned (the tell) | Right foot lifting, ankle z 0.6 | **Back to the player**, head turned over its right shoulder to keep watching | Blade behind it, level, z 2.1 |
| 12 | Coming round | **Right foot lands at y -0.6**, completing the turn | Chest 70° right of the front | Blade coming round its right side |
| 15 | Hips lead | Weight onto the right foot | Chest 40° right | Blade out to its right, about (-5.0, -1.5, 2.1) |
| **18** | Contact | Planted | Chest 20° right, lean 12° | Blade sweeping across at about **(-3.6, -4.0, 2.1)** |
| 21 | Across | Planted | Chest square | Blade straight ahead, tip (0.0, -5.7, 2.1) |
| 24 | End | Planted | Chest 50° left | Blade to its left |
| 30 | Chain pose | Planted, right foot in front | Chest 60° left, head tilted | Blade drifts left and a little back |
| 66 | Start pose | Steps back | Unwinds | Up onto the shoulder |

**Turn through `LowerTorso`**: the body turns about 360° from frame 0 to 15 and ends facing the front.

## FirstRemnantCombo1Seq3: Gael's rolling leap slam (LEAP)

**Reads as:** it jumps, lies flat on the air for a moment, rolls over and slams the sword down. Used when the player is within about 3 m after the second sweep. **Length:** about 70. **Step:** 10 to 30. **Chain:** none. Opening about 1.2 s. Reference: Slave Knight Gael's leaping slam (DS3), and the user's screenshot.

| Frame | Pose | Feet and hips | Chest and head | Right arm (sword) | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq2` | Right foot in front | Chest 60° left | Both hands, blade left | On the grip |
| 8 | Crouch | **Drops low**, hips z 1.2, both feet flat and apart | Lean 30° | **Sword in the right hand only**, trailing low behind it, tip 0.4 above the floor | **Lets go, swings back** for balance, open, low, behind its hip |
| 10 | Take-off | **Both legs push**, heels leave first | Rising | Still trailing | Behind |
| 12 | Rising | **Both feet off the floor**, ankles z 0.8 | Body starts tipping onto its side | Sword lifts above the body | Reaching back |
| 16 | **Lying on the air** (the tell) | Hips **z 3.2**. **Right leg lifted and bent**, knee high. Left leg hanging straight | **Torso level with the floor, side-on to the player**, face toward the player | **Right arm up above the body, blade pointing back and down** | Reaching back, open |
| 16 to 22 | Hold | Almost still: drift up 0.1, no more | Still | Still | Still |
| 26 | Roll | Legs whip over | **Turns over once around its length, toward the player** | Sword carried overhead through the roll | Tucks in |
| 30 | Landing | **Lands on its right knee**, left foot flat in front at y -0.6. Hips z 1.1 | Lean 30° | Sword overhead, starting down | Out for balance |
| **33** | Slam | Planted | Lean 45° | Right hand at (-0.2, -1.4, 1.0). **Blade down, tip on the floor at about y -6.5** | Out |
| 33 to 70 | Stuck | Kneeling, doesn't move | Head tilts, watching the player | Pulls the blade free, slowly, from 55 | Comes back to the grip at 66 |
| 70 | Rising into start pose | Stands (blend into idle) | | | |

**Must pass:** no foot touches the floor from frame 11 to 29. The left hand never reaches forward: it stays behind the chest the whole clip, so it can't be mistaken for the grab.

## FirstRemnantCombo1Seq3Far: quick leaping overhead slam (LEAP)

**Reads as:** you backed off, and it's already in the air with the sword up. **Length:** about 64. **Step:** 8 to 17. **Chain:** none. Opening about 1 s. Used when the player is 3 to 7 m away after the second sweep.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq2` | Right foot in front | Chest 60° left | Blade left |
| 6 | Sword up first (the tell) | Feet haven't moved | **Chest jerks square** | **The sword snaps up overhead before the legs bend**: hands (-0.2, -0.3, 4.6), blade back 30° past vertical |
| 8 | Hop | Knees bend and push in the same 2 frames | Lean 10° | Overhead |
| 12 | Flight | **Both feet off the floor**, ankles z 0.8, hips z 2.6 | Lean 15° | Overhead, tipping forward |
| 17 | Landing | **Both feet land**, left y -0.7, right y +0.3. Hips z 1.5 | Lean 30° | Coming down |
| **21** | Impact | Knees deep, hips z 1.2 | Lean 45° | Hands (0.0, -1.5, 1.0), **tip on the floor at about y -7.0** |
| 21 to 45 | Stuck | Still | Head tilts | Blade on the floor |
| 64 | Start pose | Stands | Rises | Up onto the shoulder |

**Wrong if:** it has an air pose or a roll. This one must feel short and sudden next to the Gael leap.

## FirstRemnantCombo2Seq1: lunging thrust (STEP)

**Reads as:** the sword points at you first, then the body follows it across the room. **Length:** about 70. **Step:** 6 to 25. **Chain:** 37. The code moves it 5 to 8 m. King too.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | On the shoulder |
| 4 | Point (the tell) | **Feet and hips haven't moved** | Upright, head tilted | **The blade swings down off the shoulder and points level at the player's chest**, hands at its right hip (-0.9, +0.2, 2.1). The body is still in the idle pose |
| 8 | First stride | **Left ankle z 1.0**, passing | Lean 15° | Locked on the player |
| 12 | Left lands | **Left foot y -1.1** | Lean 18° | Locked |
| 16 | Second stride | **Right ankle z 1.0**, passing | Lean 20° | Locked |
| 20 | Right lands | **Right foot y -1.1** | Lean 20° | Locked |
| 25 | Last landing | **Left foot y -1.3.** Travel ends | Chest 30° right | Starts forward |
| **27** | Thrust | Hips y -0.6 | Chest square, lean 28° | Arms drive out, hands (-0.2, -1.6, 2.1). **Tip (0.0, -7.3, 2.1)** |
| 30 | Full reach | Hips y -0.8 | Lean 32° | Tip y -7.6 |
| 37 | Chain pose | Planted, left foot in front | Lean 28° | Arms straight, blade level |
| 70 | Start pose | Steps back | Rises | Up onto the shoulder |

**Must pass:** three landings at 12, 20 and 25. The sword locked from 4 to 24.

## FirstRemnantCombo2Seq2: rising slash

**Reads as:** it twists the blade out of the thrust and rips it up through you. **Length:** about 80. **Chain:** none. Opening about 1 s. King too.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Left foot in front | Lean 28° | Blade level, pointing at the player |
| 4 | Twist | Hips drop to z 1.5 | Chest 30° right | **Turns the edge up** and drops the hands to its right knee: (-0.8, -1.0, 1.2). Tip low, about (-0.5, -6.0, 0.4) |
| 8 | Loaded (the tell) | Still | Head snaps upright, shoulders jerk | Tip just above the floor, still |
| **15** | Rising | Legs drive, hips z 1.8 | Chest square, leaning back 5° | Hands rising to (-0.3, -1.5, 2.4). **Blade passing up through (0.0, -5.0, 2.1)** |
| 20 | Top | On its toes | Leans back 12° | Hands above its head (0.0, -0.6, 4.8), blade vertical |
| 30 | Hangs | Flat feet | Head tilts | Sword held up, exposed |
| 80 | Start pose | Settles | | Lowers onto the shoulder |

## FirstRemnantCombo3Seq1: wide sweep, right to left

**Reads as:** the plainest swing it has. **Length:** about 76. **Chain:** 34. King too.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | On the shoulder |
| 6 | Sword first | Feet still | Still | **Blade lifts off the shoulder and swings out to its right**, level, before the body turns |
| 15 | Full coil (the tell) | Weight onto the right foot, hips z 1.6 | **Chest follows to 75° right** | Hands (-1.5, +0.2, 2.1), blade level, pointing straight back |
| 20 | Step | **Right foot in the air**, ankle z 0.6, passing | Hips square, chest 60° right | Blade starts moving |
| **24** | Contact | **Right foot lands at y -1.0** on frame 23 | Chest 20° right, lean 15° | Hands (-1.2, -1.5, 2.1), blade out to its right and level |
| 27 | Across | Weight on the right foot | Chest 35° left | Blade straight ahead |
| 30 | End | Planted | Chest 75° left | Hands (+1.5, -1.1, 2.0), blade pointing left |
| 34 | Chain pose | Planted, right foot in front | Chest 85° left | Blade left and a little back |
| 76 | Start pose | Steps back | Unwinds | Up onto the shoulder |

## FirstRemnantCombo3Seq2: return sweep, left to right (HELD)

**Reads as:** the swing comes back, but you don't know when. **Length:** about 70. **Hold:** 6. **Chain:** none. Opening about 1 s. King too.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Chain pose of `Seq1` | Right foot in front | Chest 85° left | Blade left |
| 6 | Top of wind-up | Weight back onto the left foot, hips z 1.6 | Chest 92° left, head over its right shoulder | Hands (+1.3, -0.4, 2.1), blade level, pointing back and left |
| 6 to 9 | **Drift** | Still | Still | Creeps back |
| 9 to 12 | **Tell** | Still | **Head snaps upright, shoulders jerk up and drop** | Still |
| 15 | Step | **Left foot in the air**, ankle z 0.6, passing | Hips square | Hands starting |
| **18** | Contact | **Left foot lands at y -1.0** on frame 17 | Chest 20° left, lean 15° | Hands (+0.9, -1.6, 2.1), blade out to its left and level |
| 21 | Across | Weight on the left foot | Chest 35° right | Blade straight ahead |
| 24 | End | Planted | Chest 80° right | Blade pointing right |
| 30 | Follow-through | Planted | Chest 90° right, head tilted again | Blade drags on right and back |
| 70 | Start pose | Steps back | Unwinds | Up onto the shoulder |

## FirstRemnantCombo4Seq1: overhead chop (HELD)

**Reads as:** standing still, it lifts the sword straight up and waits. **Length:** about 90. **Hold:** 18. **Chain:** none. Opening about 1.2 s. King too.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | On the shoulder |
| 10 | Raise | Feet don't move | Square | Sword lifts off the shoulder and rises straight up in front of it |
| 18 | Top of wind-up | Both feet flat, left foot in front | Leans back 8° | Hands above its head (0.0, -0.4, 4.6), **blade tipped back 30° past vertical** |
| 18 to 21 | **Drift** | Still | Still | Tip creeps back 5° |
| 21 to 24 | **Tell** | Still | **Head snaps upright, shoulders jerk up and drop** | Still |
| 27 | Falling | Right foot steps through, lands y -0.8 | Lean 20° | Hands coming forward and down |
| **30** | Impact | Knees bent, hips z 1.3 | Lean 40° | Hands (0.0, -1.6, 1.0), **tip on the floor at about y -7.0** |
| 30 to 66 | Stuck | Still | Head tilts, watching | Blade on the floor |
| 78 | Pulls free | Rocks back | Rises | Blade lifts |
| 90 | Start pose | Steps back | | Up onto the shoulder |

## FirstRemnantTurnSweep: turning backhand (for a player beside or behind)

**Reads as:** it doesn't turn to find you. The sword swings round behind it first, and the body follows. **Length:** about 64. **Chain:** none. Opening about 1 s. King too.

The code plays it when the player is beside or behind. Like `GuardCombo3Seq1`, **the body turns exactly 360° to its right and ends facing the way it started**, with the dangerous part passing its right side and back.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | On the shoulder |
| 8 | Counter-coil | Feet wide, hips z 1.6 | Chest 50° **left**, head looking over its right shoulder | Blade lowered across its body to its left, level |
| 12 | Sword first (the tell) | **Feet still** | Chest still 50° left | **The blade alone swings round to point behind it**, hands at its right hip |
| 16 | Turning | Pivots on the right ball of the foot | Hips and chest follow the blade | Blade level at z 2.1 |
| **21** | Right side and back | Left foot stepping round | Facing its right | Blade sweeping through **(-4.5, +3.0, 2.1)**, behind its right shoulder |
| 26 | Behind | Feet crossing | Back to the front | Blade behind it |
| 32 | Left side | Uncrossing | Facing its left | Blade at its left. Last dangerous frame |
| 40 | Front | Left foot plants in front | Facing front | Blade slowing in front |
| 64 | Start pose | Start pose | Start pose | Up onto the shoulder |

## FirstRemnantRollSlash: rising slash after the reused roll (SHOULD)

**Reads as:** it dodges the way you dodge, then comes up cutting. The code plays Orin's own `Roll` first (moving it 3 to 5 m), then this clip. **Length:** about 64. **Chain:** none. Opening about 1 s.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | **Last frame of `Roll`** | As in `Roll` | As in `Roll` | Sword in both hands, low at its right hip, tip trailing behind |
| 8 | Crouched | Hips z 1.2, left foot in front | Lean 30° | Hands at its right knee (-0.8, -0.6, 1.0), blade pointing back and down |
| 12 | Tell | Still | **Head snaps upright, shoulders jerk** | Still |
| 18 | Drives up | Legs push, hips z 1.6 | Chest 40° right | Blade starts forward low |
| **24** | Contact | Right foot steps through, lands y -0.8 | Chest square | **Blade rising through (0.0, -5.0, 2.1)**, left to right of the player |
| 28 | Top | On its toes | Leans back 10° | Hands above its left shoulder, blade high |
| 64 | Start pose | Settles | | Down onto the shoulder |

## FirstRemnantBurst: sword into the pool (HELD)

**Reads as:** it raises the sword point down and drives it into the water. A ring of black Memories goes out from the blade. **Can't be parried.** **Length:** about 110. **Hold:** 24. **Chain:** none. Opening about 1.5 s.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | On the shoulder |
| 10 | Turn the blade | Feet planted wide, x ±0.6 | Square | Swings the sword off the shoulder and **turns it point down**, hands at its chest |
| 24 | Top of wind-up | Hips z 1.9, on flat feet | Leans back 10°, **head straight up, no tilt**, the only time it looks at the sky | **Hands high (0.0, -0.8, 4.6). Blade pointing forward and down at 45°**, tip about z 0.6 |
| 24 to 27 | **Drift** | Still | Still | Hands rise 0.05 |
| 27 to 30 | **Tell** | Still | **Head snaps down to the player, shoulders jerk** | Still |
| **36** | Plunge | Knees bend, hips z 1.4 | Lean 25° | Hands drive down to (0.0, -1.2, 3.4). **Tip into the floor at about y -5.0**. The code starts the ring here |
| 36 to 80 | Stuck | Still, both hands on the grip | Head tilts slowly back to 15° | Doesn't move |
| 95 | Pulls free | Rocks back | Rises | Draws the blade up out of the floor |
| 110 | Start pose | | | Up onto the shoulder |

**Below 30% health** the code sends a second ring 0.6 s later from the same clip. Nothing extra to animate.

## FirstRemnantGrab: the face grab

**Reads as:** an open left hand comes for your face, slowly, then fast. **The only clip where the left hand reaches forward.** **Length:** about 60. **Reach:** 24 to 30.

| Frame | Pose | Feet and hips | Chest and head | Right arm (sword) | Left arm (the grab) |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | On the shoulder | On the grip |
| 6 | One hand | Weight onto the right foot | Chest 20° right | **Sword drops to the right hand**, point down at its right side, tip 0.3 above the floor | Lets go |
| 12 | Open hand (the tell) | Hips z 1.7 | Head tilts **further, to 30°** | Still | **Rises slowly in front of its chest, palm out, fingers spread**, hand (+0.4, -1.0, 2.8). Held there |
| 18 | Step | **Left foot in the air**, ankle z 0.6 | Lean 10° | Still | Still held |
| 22 | Plant | **Left foot lands at y -1.0** | Lean 20° | Still | Shoots forward |
| **24** | Reach | Hips y -0.3 | Lean 25° | Still | **Arm straight, hand at (+0.2, -2.2, 2.6)**, the player's face |
| 30 | Closes | Still | Still | Still | Fingers close. On a catch, `FirstRemnantGrabHit` takes over here |
| 36 | Missed | Still | Head tilts, as if puzzled | Still | The closed hand stays out, then opens slowly |
| 48 | Recovers | Steps back | Upright | Swings the sword up | Takes the grip again |
| 60 | Start pose | Start pose | Start pose | On the shoulder | On the grip |

## FirstRemnantGrabHit: "become like me"

**Reads as:** it pulls your face close to its own, black fog pours from its hand into you, then it throws you down. **Length:** about 90. **Hits:** 12 (grip), 40 (the fog) and 60 (thrown down). **Player placed 1.35 m (2.2 BU) in front, facing it.** Animate with `FirstRemnantGrabVictim` in one scene.

| Frame | Pose | Feet and hips | Chest and head | Right arm (sword) | Left arm |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 0 | Reach pose | Same as `FirstRemnantGrab` frame 24 | Lean 25° | Sword point down at its side | Hand on the player's face |
| **12** | Grip | Rises, hips z 1.8 | Lean 10° | Still | **Lifts**: hand (+0.2, -1.9, 3.6) |
| 20 | Pulls close | Still | **Head bends down toward the hand**, face about 1 BU from the player's | Still | Hand (+0.2, -1.7, 3.8) |
| 20 to 50 | The fog | Still | **Doesn't move at all**, head tilted | Still | Fingers tighten slowly. The code adds the fog from the hand |
| **40** | Fog hit | Still | Still | Still | One tightening twitch |
| 54 | Throw | Weight onto the left foot | Lean 30° | Still | Arm swings down and forward |
| **60** | Thrown down | Knees bend, hips z 1.4 | Lean 40° | Still | **Hand drives down to (+0.2, -2.3, 0.6)** |
| 66 | Lets go | Still | Watches him | Still | Opens, lifts away |
| 80 | Stands | Rises | Head tilts back to 15° | Swings the sword up | Takes the grip |
| 90 | Start pose | Start pose | Start pose | On the shoulder | On the grip |

## FirstRemnantGrabVictim (on Orin)

**Reads as:** held by the face, filled with fog, thrown down. **Length:** about 90, frame for frame with `FirstRemnantGrabHit`. **Player numbers**, on Orin's rig. Lifting on `HumanoidRootPart` only.

| Frame | Pose | Root | Body | Arms and legs |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Caught | On the floor | Head forced back | Both hands grab the wrist |
| 12 | Lifted | Rising | Jolts | Hands on the wrist |
| 20 | Held up | **Up 2.0** (about 0.75 m) | Back arched, face forward to the Remnant's | Legs hang |
| 20 to 50 | The fog | Up 2.0 | **Body goes rigid**, small shakes | **Hands drop from the wrist**, arms hang stiff, fingers spread |
| 40 | Fog hit | Up 2.0 | **Convulses once**, hard | Arms jerk out |
| **60** | Thrown down | **Back to 0**, moving 0.3 or less sideways | **Lands on his back** | Arms flung out |
| 66 | Bounce | 0 | Small bounce | Settle |
| 90 | Lying | 0 | **Exactly `GetUp_Back` frame 0** | Same |

## FirstRemnantDesperate (SHOULD)

**Reads as:** at 30% health it stops, and the fog pours out of it. **Length:** about 45. Ends on `FirstRemnantIdle` frame 0. Played once.

| Frame | Pose | Body | Head | Sword and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Tilted | On the shoulder |
| 8 | Drops | Shoulders slump, knees bend, hips z 1.6 | Head drops forward | Sword slides off the shoulder, point down to the floor at its right side |
| 8 to 30 | Fog | **Shoulders shake**, small and fast | Hanging | Arms spread slightly from the body. The code adds the fog |
| 36 | Snaps up | Straightens in 2 frames | **Head snaps up, tilted 30°** | Swings the sword up |
| 45 | Start pose | Start pose | Back to 15° | On the shoulder |

---

# The King

**Body language:** a king. **Upright, slow, chest open, chin level.** He plays the shared "King too" clips at about 0.85 speed. His own clips below are on **the King's rig** at his game size (3 m), with the same boss numbers as the Remnant.

**Sword:** the same `RemnantGreatsword.glb` (5.7 BU), unless he gets his own.

**Cape:** check every shared clip on him for the cape going through the sword or the legs in the big swings. If it does, fix it in the cape's own bones, not in the shared clips.

## KingIntro

**Reads as:** a calm, regal greeting before a fight he expects to win. **Length:** about 90. Ends on `FirstRemnantIdle` frame 0.

| Frame | Pose | Feet and hips | Chest and head | Sword and arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Enthroned stance | Feet together, hips z 1.95 | Square, chin level, looking down at the player | **Sword point down on the floor in front of him, both hands resting on the pommel** at about z 2.6 |
| 20 | Regards | Still | Head turns slowly from one side to the other, as if taking in the chamber | Still |
| 40 | Lifts | Weight shifts to the right foot | Chest turns 20° right | Lifts the sword with the right hand, sweeps it once out to his right side, level |
| 60 | Takes the grip | Left foot steps forward to y -0.5 | Chest 30° right | Left hand joins on the grip |
| 75 | Shoulders it | Settles | Square | Blade up onto the right shoulder |
| 90 | `FirstRemnantIdle` | Start pose | Start pose | Start pose |

## KingTransform

**Reads as:** the King is beaten, and something tears its way out of his body. Replaces his death. **Length:** about 90. Never gets up: the fog hides the last pose. **The code hides the sword at frame 20.**

| Frame | Pose | Feet and hips | Chest and head | Arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Hit | Staggers back a step | Chest caves | Sword arm drops |
| 20 | Lets go | Feet wide, unsteady | Bent forward 20° | **Hands open** (the code hides the sword) and **clutch his chest** |
| 30 | Arch | Still | **Back arches 30°, head thrown back** | Hands torn away from the chest, arms out |
| 30 to 55 | Distorts | Knees buckle and straighten, out of rhythm | **The shoulders jerk out of line, the head snaps 40° to one side and back**, like something moving under the skin | Arms twitch at wrong angles |
| 60 | Falls to his knees | Both knees down, hips z 1.0 | Folding forward | Hands hit the floor |
| 75 | Curls | Hips sink to the heels | Head down to the floor | Arms wrapped around his body |
| 90 | Still | Curled | Curled | Curled. The fog covers him |

## KingGrab: jump, hold, impaling thrust (LEAP)

**Reads as:** he jumps, hangs in the air with the sword drawn back like a spear, then lands into a thrust. **Length:** about 70. **Step:** 10 to 27. The code moves him 3 to 5 m. **The catch:** 30 to 33. A miss buries the tip in the floor.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Start pose | Start pose | Start pose | On the shoulder |
| 6 | Crouch | Hips z 1.3, feet apart | Lean 15° | **Draws the sword back**: hands by his right shoulder (-1.0, +0.6, 3.0), **blade level, pointing forward at the player**, like a spear held back |
| 10 | Take-off | **Both legs push** | Upright | Still drawn back |
| 14 | Rising | **Both feet off the floor**, knees tucked | Upright | Still drawn back |
| 16 to 22 | **Held in the air** (the tell) | Hips **z 3.0**, knees tucked, feet together | **Upright, chin level**: unlike the Remnant's leap, the body never tips over | Drawn back and still, tip pointing at the player |
| 26 | Coming down | Legs reaching for the floor | Lean 10° | Still drawn back |
| 27 | Landing | **Both feet land**, left y -0.8, right y +0.4. Hips z 1.5 | Lean 15° | Starts forward |
| **30** | Thrust | Hips y -0.6 | Lean 25° | Hands (-0.1, -1.4, 2.1). **Tip (0.0, -7.1, 2.1)**, level through the player's chest |
| 33 | Full reach | Hips y -0.8 | Lean 28° | Tip y -7.4. On a catch, `KingGrabHit` takes over here |
| 40 | Missed | Overbalances, right foot steps forward | Lean 35° | **The tip dips and sinks into the floor** at about y -6.5 |
| 40 to 60 | Stuck | Still | Lean 30° | Blade in the floor |
| 70 | Start pose | Pulls free, steps back | Rises | Up onto the shoulder |

## KingGrabHit: lifted on the blade, dark blast, thrown off

**Reads as:** he raises the sword with you on it, a dark blast bursts from the blade, then he slams it down and you slide off onto the floor. **Length:** about 96. **Hits:** 0 (the thrust), 45 (the blast) and 66 (the slam). Animate with `KingGrabVictim` in one scene.

**Player placement:** **2.2 m (3.5 BU) in front of him**, impaled about 2.1 BU from the King's hands along the blade. The tip sticks out behind the player.

**Why he steps in:** raising the sword would swing the player toward him and far off their spot. So he **walks two steps forward under the blade** while lifting, which keeps the player within 0.5 m (0.8 BU) of where they were caught.

| Frame | Pose | Feet and hips | Chest and head | Sword and both arms |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Thrust pose | Same as `KingGrab` frame 33 | Lean 28° | Blade level through the player |
| 10 | Grip | Plants, hips z 1.6 | Lean 15° | Hands set, blade still level |
| 18 | First step in | **Right foot forward to y -1.4** (the hips move to y -0.8) | Upright | Hands rising, blade tipping up |
| 28 | Second step in | **Left foot forward to y -2.0** (hips y -1.3) | Leaning back 10° | Hands high in front (-0.2, -2.4, 4.4). **Blade about 75° up**, the player held high on it, about (0, -2.9, 6.4) |
| 36 | Held up | Still | Looks up at the player, chin up | Still |
| **45** | **Dark blast** | Braced, knees bent | **Head back**, chest open | Hands tighten. The code adds the blast from the blade |
| 54 | Swings down | Weight forward | Lean 20° | Blade swinging forward and down |
| **66** | Slam | Knees deep, hips z 1.2 | Lean 45° | Hands low (0.0, -2.8, 1.0). **Tip into the floor at about y -7.5**. The player slides off and lands at about y -3.5 |
| 76 | Steps back | Left foot, then right, back to the start spot | Rises | Pulls the blade out of the floor |
| 96 | Start pose | Start pose | Start pose | Up onto the shoulder |

**Must pass:** the King's feet end where they started; the player's impale point stays within 0.8 BU of (0, -3.5) sideways the whole clip.

## KingGrabVictim (on Orin)

**Reads as:** run through, raised up, blasted, thrown off the blade. **Length:** about 96, frame for frame with `KingGrabHit`. **Player numbers**, on Orin's rig. Lifting on `HumanoidRootPart` only.

| Frame | Pose | Root | Body | Arms and legs |
| ---: | :--- | :--- | :--- | :--- |
| 0 | Impaled | On the floor | **Doubled over the blade**, the blade through his middle | Hands grab the blade in front of him |
| 18 | Lifting | Rising | Folding over the blade | Feet leave the floor at about frame 20 |
| 28 | Held high | **Up about 7.0** (2.6 m) | **Hanging over the blade**, head and legs hanging down either side | Arms hanging |
| **45** | Blast | Up 7.0 | **Arches hard**, limbs flung out | Spread |
| 54 | Swung down | Coming down | Limp | Trailing |
| **66** | Thrown off | **Back to 0**, within 1.3 of where he started | **Slides off the blade, lands on his back** | Arms flung out |
| 72 | Bounce | 0 | Small bounce | Settle |
| 96 | Lying | 0 | **Exactly `GetUp_Back` frame 0** | Same |

**Must pass:** the hips end within 0.5 m (1.3 player BU) of the start spot.

---

## Before handing a clip over

1. Frame 0, the chain frame and the last frame match their sheets. A follow-up's frame 0 matches the previous clip's chain frame.
2. Every foot landing happens on its frame, give or take 1, and planted feet don't float or sink.
3. Clips marked STEP, LEAP or SIDE STEP pass their own checks.
4. The blade tip stays above the floor, except on a slam's impact, where it only touches.
5. The attack can be recognised from a still of its tell, seen from the front, without the weapon's glow.
6. The row in the timing sheet of `ANIMATIONS_PLAN.md` is filled in from the finished clip.

## Deviations

Recorded by the animator session while making the clips.

### Geron

- **Rig, measured:** Geron's proportions match Orin's (hip 2.01, shoulder 3.59, arm 0.69 + 0.57, head bone 3.97, planted ankle 0.347), so the sheet's positions are used as written. His arms reach about 1.7 BU from shoulders 0.9 BU out, which limits two-handed poses more than the sheet assumed.
- **Halberd:** `GeronHalberd.glb` is 2.72 m as authored (not 4.1). Scaled by 1.985 to 5.4 BU. It hangs on `RightHand`: shaft along the hand's -Z, axe edge along its +X, right grip 1.2 BU from the butt at hand-local (0, 0.45, 0). The wiring needs the same offset in `attachConfig`.
- **The right grip can't slide.** The game attaches a weapon rigidly to one bone, so the right hand always holds 1.2 from the butt and can't reach any pose with the butt on the floor. That affects `GeronIntro`, `GeronPhase`, `GeronGrab` and `GeronGrabHit` (waiting on the user's decision).
- **Guard (`GeronIdle` frame 0):** chest 36° right and 4° lean (sheet: 30° and 0°), left shoulder 0.3 forward, so the left hand reaches the shaft. The left hand sits at (-0.61, -1.12, 2.33).
- **Sweeps (`GeronCombo1Seq2`, and the later low sweep and spin):** the chest stays about 30° behind the halberd head, as in the guard, instead of leading it. A chest that leads puts the butt through his body and the shaft out of the left hand's reach. The hips lead instead, so the tell is still "hips first".
- **`GeronCombo1Seq3`:** the raise ends with the hands in front of his face (z 3.5 and 4.3), not above his head, chest 30° right throughout, shoulders pushed forward and up. At impact the left hand slides down to 0.4 from the right, like an axe held at the end. The spike touches the floor at y -5.1.
- **User decisions, 2026-12-21:**
  - **Halberd at its final size, about 5 m (8.1 BU).** This replaces the 5.4 BU above. The grip is still 1.2 from the butt, and the head is 6.9 beyond it. The sheet's tip positions are now aim points; the real tip goes further along the same line.
  - **Guarding idle.** The start pose is no longer the side-on pike. He holds the halberd diagonally across his front: right grip (-0.75, -0.8, 2.4) at his right hip, shaft rising up to his left (tip about (4.0, -2.45, 7.1)), left hand at shoulder height, axe edge hanging down-left toward the player. Chest 10° right, 4° lean, hips turned 18°. Attacks blend through the old pike pose (`PIKE` in `clips.py`) on the way out and back.
  - **Planted beats redesigned around the fixed grip** (not yet animated):
    - `GeronIntro`: he stands with the halberd shouldered, then swings it down into guard; the arc over his head stays.
    - `GeronPhase`: he drops to one knee to slam the butt down, then rises to roar.
    - `GeronGrab` and `GeronGrabHit`: he holds the halberd one-handed with the axe trailing on the floor behind him.
- **`GeronCombo2Seq1`:**
  - After the last landing, the left foot ends 0.6 behind him (sheet: 1.1), and the hips push to y -0.6 at the thrust (sheet: -0.8). The sheet's numbers overstretched his back leg.
  - No sag at frame 40 (user, 2026-12-22): the head and the halberd hold level at z 2.1 from 30 to 50.
  - Three landings at 12, 20 and 28, with the halberd locked from 4 to 27.
- **User polish pass, 2026-12-22** (these replace the sheets above):
  - `GeronCombo1Seq1`: faster. Contact at 21, chain at 29, length 54. He stays fully coiled until the foot plants at 19.
  - `GeronCombo1Seq2`: 257° right to left. Cocked behind his right shoulder at 13, ends behind his left at 32 (the new chain pose). `GeronCombo1Seq3` frames 0 to 11 now start from there; its chop is unchanged.
  - `GeronCombo3Seq1`: now **left to right**, 255°. Coils low behind his left (14 to 17), cuts from 20 to 27. The axe edge stays between z 0.4 and 0.6.
  - `GeronCombo4Seq1`: the left hand lets go at 5 and aims at the player while the halberd whips back past his right side (held 14 to 19), then a full lunge. The spike reaches y -3.6, past the sheet's -2.5 limit, at the user's request. The left hand is back on the shaft at 52.
  - `GeronFlurry`: hits at 14, 22 and 30, ready poses at 18 and 26, and it holds level at the end.
  - `GeronPhase`: arms untwisted. While the halberd is upright its axe edge faces his left, not forward, so the right hand can wrap the shaft. `GeronIntro`, `GeronGrab` and `GeronGrabHit` still use the forward-facing axe.
- **Second polish pass, 2026-12-22** (replaces the entries above for these clips):
  - `GeronCombo1Seq3`: no bobbing. He holds completely still from impact (27) to 52, without the settle or the two tugs, then rises once.
  - `GeronCombo3Seq1`: the axe edge leads the cut (within about 26°) instead of facing the floor. The tip stays level near z 0.75 while dangerous.
  - `GeronCombo4Seq1`: two-handed again, length 56. Coils to his left (tell 13 to 17), steps at 19, contact 22, full reach 24 to 30. The butt travels 2.4 BU (was 1.2).
  - `GeronFlurry`: length 68, hits at 15, 25 and 35, stop frames 21 and 31. The front foot lifts on each pull-back and stamps on each hit, and he hangs 2 frames on contact. The last thrust holds level to 44.
- **Tooling:** the clips are generated from key poses by `soulslike assets/Rigs & Animations/Enemies/Geron/geron_anim/` (`clips.py` holds the poses, `solver.py` the leg and arm IK, `run.py` bakes and checks). Change a pose there and re-run, rather than editing keys by hand, or the next bake overwrites the edit.

## Assumptions

- The poses are designed from the approved movesets and measured against existing clips. None of them was tried on the rig, so the animator may need to adjust numbers.
- The knife is about 0.95 BU and the greatsword about 4.9 BU from the hand to the tip. Measure the real models before checking reach and floor contact.
- Boss positions assume Geron's and the King's rigs have Orin's proportions at 3 m. They share his bone names (checked in the GLBs), but their limb lengths weren't measured.
- Weapon lengths at boss size: halberd about 5.4 BU (3.3 m) and the Remnant greatsword about 5.7 BU (3.5 m), from the sizes chosen in `ANIMATIONS_PLAN.md`, not measured on the scaled models.
- `FirstRemnantCombo1Seq2` assumes the player's `GreatswordSeq1` ends with the blade on the left. Check it in `Greatsword.blend` first.
- Grab placement distances (1.35 m for the throat and face grabs, 2.2 m for the King's impale) are design targets. Write the real ones in the timing sheet once animated.
- The rig has no separate finger bones in the checked armature, so "claws open" is shown by the angle of the whole hand.
