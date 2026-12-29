---
name: animation-polishing
description: >-
  Use this skill whenever polishing, refining, smoothing, adding weight and
  dynamism, or fixing stiffness in existing Blender animations (combat attacks,
  locomotion cycles, dodges, blocks, hit reactions, and idles) on the soulslike
  R15 knight rig (__Orin_Armature, 30 FPS). Provides animation polishing
  principles, category-specific mechanics, a 5-pass workflow, and rig guardrails.
---

# Animation Polishing Principles & Workflow (`__Orin_Armature`)

Use this skill to transform stiff, linear, or weightless animations into fluid, heavy, dynamic motion at **30 FPS**.

**Polishing vs. Re-Authoring:** Always respect the existing clip's choreography, silhouette intent, and gameplay timing budget. Do not discard sculpted poses or rebuild from scratch unless explicitly asked—diagnose what causes stiffness (locked pelvis, synchronized stop-starts, even spacing, missing joint drag, broken arcs, dead holds, or hitched loops) and refine it in ordered passes.

---

## Dark Fantasy Tone — Dark Souls 3 Heroic Exaggeration

Target **Dark Souls 3 / FromSoftware heroic exaggeration**—**neither dry, timid realism nor bouncy cartoons**. Real-life fencing looks small and stiff from a third-person camera; attacks, lunges, dodges, and sprints must feel **fierce, fast, broad, and intensely alive**:

* **Push Bold, Heroic Combat Silhouettes (Do NOT Play It Safe):** On attacks, lunges, dodges, and sprints, commit fully—use **broad, low leg stances** (deep front knee bend, long driving trailing leg, low hips), **intense hip-and-chest torque**, strong forward combat lean, and **wide, sweeping blade arcs** that read dramatically from behind the knight.
* **Keep Guards & Idles Grounded:** Reserve bold exaggeration for fast/offensive actions; keep blocks, parries, and idles compact, heavy, and brooding (no rhythmic fighting-game bobbing).
* **Heavy Inertia, Never Rubbery Bounce:** Overshoot and follow-through must feel like **dead-weight steel and plate armor** carrying past a stop and sinking into gravity—never springy, elastic, or bouncing back and forth.
* **Rigid Mass, Never Noodle Limbs:** Joint drag comes from **mass resisting acceleration**, not floppy wrists or loose elbows. Keep joints structurally braced under load.
* **Grounded Compression, Zero Squash-and-Stretch:** Sell anticipation and landing impact through **deep knee bend, hip drop, and coiled shoulders**—never rubbery elongation or comical arched-back C-curves.
* **Purposeful Armored Locomotion:** Keep walk/jog hip bob and pelvic sway **heavy and deliberate** (never jaunty or strutting), while still giving sprints an aggressive, driving forward lean and high knee push.

---

## 1. Universal Polishing Principles

Apply these principles across every animation unless a category-specific rule below overrides them.

### 1.1 Successive Breaking of Joints (Body Leads → Limbs & Weapon Follow)
Motion originates in the core and cascades outward along the kinematic chain:
`HumanoidRootPart / Hips → LowerTorso → UpperTorso → UpperArm → LowerArm → Hand → Weapon Tip`

* **Break Synchronization ("De-Twin" the Rig):** Stiffness happens when hips, torso, arms, and hands all start moving and reach their extremes on the exact same frame. Offset child joints behind their parents so force transfers sequentially from heavy core to steel blade, rather than a statue rotating as one block.
* **Core-to-Limb Lag (at 30 FPS):**
  * `UpperTorso` trails `LowerTorso` / hips by **1–2 frames**.
  * `UpperArm` trails `UpperTorso` by **1–2 frames**.
  * `LowerArm` & `Hand` trail `UpperArm` by **1–5 frames**, scaled by weapon weight:
    * **Light (dagger / empty hand):** `1` frame wrist lag; crisp stop; minimal overshoot.
    * **Medium (straightsword / longsword / 1H mace):** `2–3` frames arm/wrist lag; clear blade drag on wind-up and heavy momentum transfer on release; controlled follow-through settle.
    * **Heavy (greatsword / halberd / greataxe):** `3–5` frames arm/wrist lag; hips and torso visibly twist/pull *before* the blade overcomes inertia; heavy momentum carry and delayed settle.

### 1.2 Weight Shift & Center of Mass (Hips Drive Everything)
* Never animate limbs swinging while `HumanoidRootPart` stays frozen in space.
* **Load before acting:** Shift the pelvis back/sideways and drop slightly into the supporting leg before any strike, step, or jump.
* **Drive & Drop:** Push the pelvis into the motion's direction, and drop center-of-mass height (`Z`) slightly at impact, plant, or full extension to sell gravity.

### 1.3 Timing & Spacing Contrast (Anti-"Mush" F-Curve Discipline)
* Evenly spaced keyframes look robotic and floaty.
* **Cluster frames where energy gathers or dissipates** (ease-in / ease-out), and **spread frames wide across peak speed** so fast moments feel explosive while slow moments feel heavy and deliberate.
* **Never over-smooth everything into "underwater mush":** Preserve sharp F-curve inflections on foot plants, heavy impacts, and parry snaps; only smooth slow drifts, sweeps, and breathing.

### 1.4 Clean Arcs, Blade Edge & Silhouette Readability
* Biological joints rotate, so hands, feet, head, and the weapon tip must travel in **smooth, continuous curves**—never straight point-to-point lines.
* Trace world-space trajectories of `RightHand`, the **blade tip** (`RightHand` local `-Z`), `LeftHand`, and swinging feet across every frame. Eliminate jagged kinks, sudden direction reversals, and dead-flat linear recovery paths.
* **Blade Edge Alignment:** Keep the sword's cutting edge aligned along the slash velocity vector through the entire active cut—never let wrist roll turn a slash into a flat-of-the-blade slap.
* **Rear-3/4 Camera & Blend Readiness:** Ensure wind-ups and blade arcs read clearly from the **rear-3/4 gameplay camera** behind the knight, and keep entry/exit poses compatible with the stances they cross-fade from/to (`Idle`, `Combo`, `Jog`).

### 1.5 Heavy Momentum Carry & Staggered Settle (Follow-Through)
* Mass does not stop on a dime. Let steel and armor carry **slightly past** the end of an action, then absorb into gravity and settle firmly—**never** elastic spring-back.
* **Stagger when parts come to rest:**
  1. Planted feet lock first.
  2. Hips / pelvis sink and stop next.
  3. Torso finishes decelerating `1–2` frames later.
  4. Arms, weapon tip, and head finish settling `2–4` frames after the torso.

### 1.6 Counter-Rotation, Line of Action & Silhouette
* Eliminate rigid, straight-backed, mirror-symmetrical poses.
* **Twist hips against chest:** Coil `UpperTorso` (`ry`) hard against `LowerTorso` to build unmistakable torque; snapping that uncoil drives intense, fast full-body force.
* **Heroic Combat Line of Action (Forward Lean Only):** Push attack stances, wind-ups, impacts, and follow-throughs into a **bold, low, forward-committed stance** (broad leg split, deep knee drop, clear forward lean). **Never lean the torso backwards** in combat stances, wind-ups, or follow-throughs—keep weight driven forward over the stance.

### 1.7 Moving Holds (Zero Static Freezes)
* Never leave two identical keyframes back-to-back during a wind-up, impact hold, or recovery pause.
* Keep the character visibly alive under physical tension: slight continuing weight sink, subtle shoulder/chest tension, or blade tip drifting `5–15%` further with residual momentum.

---

## 2. Combat Attacks (Slashes, Thrusts, Heavy Strikes)

### 2.1 Anticipation & Telegraphing
* Move **opposite** the strike direction first: coil hips/shoulders away from the target, load weight onto the back leg, and let the blade lag behind the coiling chest.
* Ensure the silhouette clearly reads the upcoming strike angle at the anticipation peak.

### 2.2 Extreme Speed Contrast (`Slow → Snap → Settle`)
* **Wind-Up (Slow):** Pack frames tightly as the character coils and overcomes weapon inertia.
* **Active Swing (Explosive Front-Loaded Cut):** Cover **~75–85% of the slash arc and torso uncoil in the first half of the swing window** (often just 2–4 frames for the primary cut). Never place the mid-swing frame linearly at 50% of the arc.
* **Deceleration (Heavy Ease-Out):** Spend the remaining swing frames bleeding off steel momentum into the follow-through.
* **Wrist Discipline:** For slashes, drive the arc with `UpperArm` → `LowerArm` while keeping `RightHand` firm and aligned through mid-cut, then add a **controlled wrist follow-through extension** at the end of the slash (never floppy). *(Exception: Thrusts/ripostes keep `RightHand` local `-Z` pointed straight down the target `-Y` axis from wind-up through impact.)*
* **Handedness & Palm Orientation on Sweeps:** Every character except **Geron** (left-handed) is **right-handed**. Hold the sweep's palm orientation consistently from **wind-up → active sweep → follow-through & recovery** (do not flip the wrist early before the recovery settles back to guard):
  * **Sweep starting from the main-hand side (forehand):** Main hand's **palm faces UP** (right-handed: right → left sweep keeps `RightHand` palm UP).
  * **Sweep starting from the opposite side (backhand):** Main hand's **palm faces DOWN** (right-handed: left → right return sweep keeps `RightHand` palm DOWN). *(Mirror for Geron's `LeftHand`.)*

### 2.3 Post-Strike Flow (No Robotic Bounce-Back)
Avoid snapping backward right after impact or freezing dead before recovery. Use a 3-stage post-strike decay:
1. **Momentum Drift:** After the active slash ends, let torso, arms, and blade ease `10–20%` *further* along the swing's momentum vector until energy dies out (legs drift minimally, `~5%`, keeping feet planted).
2. **Subtle Repose (Micro-Anticipation):** Softly shift `~10–15%` back toward the recovery direction to telegraph the reset naturally.
3. **Curved Recovery:** Return cleanly to combat guard along a sweeping arc (not a straight-line rewind), stepping the feet back in phase with the hips.

### 2.4 Off-Hand Counter-Balance (1-Handed Weapons)
* Never glue `LeftArm` rigidly to the character's side.
* Keep `LeftArm` slightly forward/guarding during wind-up, then whip it outward/backward as a dynamic counterweight opposite the weapon swing, settling `1–2` frames after `RightArm`.

### 2.5 Heavy Strikes & Impacts
* Exaggerate wind-up lag, deeper hip drop at impact, and longer **impact moving hold** (slow sink/vibration under weight before lifting the weapon out of the strike).
* Show weight during recovery: body shifts back *first* to haul the heavy weapon back into stance.

---

## 3. Locomotion Cycles (Walk, Jog, Sprint, Strafe)

Locomotion replaces the *slow → snap → settle* attack curve with **continuous rhythm, gravity absorption, and seamless looping**.

### 3.1 The 4-Pose Stride Rhythm
Every half-cycle (one step) must clearly hit these four mechanical beats:
1. **Contact:** Front foot plants; rear foot extends behind; legs are at maximum stride separation.
2. **Down (Weight Absorption):** **Lowest hip height** (`HumanoidRootPart.Z` minimum, `1–3` frames after Contact). Front knee bends to absorb weight; arms reach maximum swing separation slightly *after* leg contact (overlapping drag).
3. **Passing:** Planted leg straightens underneath the pelvis; swinging leg passes forward with knee bent and foot lifted cleanly; hips rise.
4. **Up (Push-Off Peak):** **Highest hip height** (`HumanoidRootPart.Z` maximum). Rear ankle pitches into toe-off (`+rx`) driving forward momentum into the next Contact.

*Without clear Down/Up hip travel, locomotion immediately looks floaty or like skating.*

### 3.2 Pelvic Mechanics (Sway, Tilt, Contra-Rotation)
* **Lateral Sway (`X`):** Shift the pelvis subtly toward the planted support foot during Down/Passing (pronounced in slow walks, tighter in jogs, minimal in sprints).
* **Pelvic Tilt (Roll):** Slightly dip the hip on the unsupported (swinging-leg) side; counter-tilt `UpperTorso` subtly so the shoulders stay balanced and `Head` remains level.
* **Contra-Rotation (`ry`):** Twist `LowerTorso` forward on the stepping-leg side while `UpperTorso` counter-twists forward on the opposite-arm side. Keep `Head` counter-rotated to face forward smoothly.

### 3.3 Speed Scaling
* **Walk:** Nearly upright, heavy armored posture; modest, deliberate arm swing (forearms/hands trailing upper arms by `1–2` frames); restrained vertical hip drop and subtle weight shift—never jaunty or strutting.
* **Jog:** Moderate forward lean, elbows bent near `~90°`, grounded rhythmic cadence (avoid excessive springy bounce), tighter lateral sway, controlled arm pump.
* **Sprint:** Aggressive forward lean ("controlled falling"), high front-knee drive, powerful backward elbow pump driving the shoulders, strong rear toe-off (`+rx`), minimal lateral hip sway, and heavy forward momentum.

### 3.4 Grounding & Foot Roll
* While a foot is planted (in-place cycle), it must travel backward at a **steady horizontal speed** with its sole flush at `Z = 0.000`—zero vertical jitter, floor clipping, or mid-stance speed hitch.
* On push-off, roll smoothly up onto the toes (`+rx`); on swing-through, let the lower leg and foot trail slightly behind the driving thigh/knee for natural pendulum drag.

### 3.5 Seamless Loop Seam (Zero Hitch)
* Frame 1 and the final frame (`N`) must match in **both pose AND velocity (F-curve slope/tangent)**.
* **Critical:** Never leave flat horizontal ease-in/ease-out handles (`AUTO_CLAMPED` clamping to zero slope) at Frame 1 or Frame `N` of a locomotion cycle—that creates a visible speed stutter every time the loop wraps. Match boundary handle slopes continuously across the seam (e.g., compute slopes from wrapped neighbor keys or cyclic modifiers).

---

## 4. Defensive, Reactive, Dodge & Idle Actions

### 4.1 Blocks, Guards & Parries
* **Controlled & Rooted:** Do **not** apply exaggerated attack arcs or wild torso twisting to defensive actions. Keep the center of gravity low, braced, and compact.
* **Block Impact:** Use a tight **recoil → brace** curve: absorb backward `2–4` frames with a small hip drop and braced rear leg, then push firmly back into guard position (minimal loose follow-through).
* **Parry:** Brief compact anticipation → snappy deflecting arc → controlled stop with tight settle so the rig stays combat-ready.

### 4.2 Hit Reactions & Staggers (Impact-Led Overlap)
* **Reverse the leadership chain:** Unlike self-driven attacks (where hips lead), external hits **lead from the point of impact**.
  * Example (chest/head hit): Head or `UpperTorso` whips back first (`frames 1–3`) → shoulders follow → arms/weapon flail behind from inertia (`2–4` frames later) → hips shift backward and feet scramble/plant to catch balance.
* Contrast violent initial snap (`1–3` frames) with heavy, slower balance recovery.

### 4.3 Dodges, Evades & Rolls
* **4-Part Flow:** Quick downward crouch/compression (`2–3` frames) → explosive launch with strong curved line of action → tight tucked silhouette mid-evade → heavy **landing absorption** (deep hip drop + knee bend) → crisp rise back to combat stance.
* Keep limb drag tucked during the fast roll, then let arms/weapon settle out naturally during the landing recovery.

### 4.4 Idles & Weapon Stances
* **Brooding, Minimal Breathing Loop:** Keep the knight still, heavy, and composed—zero bouncy fighting-game bobbing. Drive subtle breathing from `UpperTorso` expansion/rise first → `UpperArm`/shoulders follow `2` frames later → `LowerArm`/`Hand`/weapon tip follow `2–4` frames later with a tiny, restrained drift.
* Keep weight subtly biased and stance quietly tense (never rigid T/A-pose symmetry), and ensure smooth loop seam tangents.
* For weapon idles layered onto lower-body locomotion (`SwordIdle`, `SwordIdle_2H`), keep hips, torso, head, and feet squared cleanly toward forward (`-Y`, zero sideways yaw offset) so upper/lower body masking blends without waist seams.

---

## 5. Step-by-Step Polishing Workflow (5 Ordered Passes)

Always polish in this exact order—never tweak wrists or fine arcs before fixing root weight and macro timing.

### Pass 0 — Audit & Diagnose (Read-Only)
1. Inspect clip metadata: frame range, FPS (`30`), looping vs. one-shot, category (attack / locomotion / defensive / reactive / idle), and weapon weight/grip (1H vs. 2H, light / medium / heavy).
2. **Check Gameplay Constraints (On-Demand):** For combat attacks, dodges, parries, or locomotion cycles, read `references/gameplay-timings.md` (and cross-check `Game/config/player/config.json` / `Game/data/...` if needed) so you know the exact locked **Active Hitbox / iFrame frames** or **target engine locomotion speeds (`2.0 / 4.3 / 6.7 m/s`)** before moving a single keyframe.
3. Sample existing keyframes and bone trajectories to diagnose the primary stiffness causes (e.g., frozen root, even spacing, zero joint lag, flat weapon arc, robotic bounce-back, hitched loop seam, foot sink/slide).
4. Plan targeted adjustments that preserve the user's intended silhouette and locked gameplay windows.

### Pass 1 — Macro Timing & Root Weight Shift (`HumanoidRootPart`)
1. Fix overall timing and spacing contrast first (slow wind-up / front-loaded snap / post-strike decay for attacks; 4-pose stride rhythm for locomotion).
2. Polish `HumanoidRootPart` translation (`X, Y, Z`) and base orientation so weight shifts, gravity drops, and lateral sways drive the entire body.

### Pass 2 — Core Chain (`LowerTorso → UpperTorso → Head`)
1. Enhance hip-vs-chest counter-rotation (`UpperTorso.ry`) and line of action while keeping combat balance grounded.
2. Offset `UpperTorso` `1–2` frames behind hip/pelvis drive.
3. Counter-rotate `Head` so eyes track the target or movement direction cleanly instead of rigidly locking to chest yaw.

### Pass 3 — Primary Limbs, Joint Drag & Arcs
1. **Arms (Strict Top-Down Order: `UpperArm → LowerArm → Hand`):**
   * Polish shoulder/upper-arm sweep first, confirming outer pauldrons stay naturally oriented.
   * Apply weapon-weight lag offsets (`1–5` frames) down through forearm and hand/wrist.
   * Smooth world-space arcs of `RightHand`, `LeftHand`, and weapon tip (`RightHand -Z`).
2. **Legs (`UpperLeg → LowerLeg → Foot`):**
   * Ensure active trailing-leg extension on big lunges (avoid cramped knees under the hips).
   * **Planted-Foot Horizontal Lock:** Keep weight-bearing planted feet locked in horizontal `(X, Y)` (or gliding at uniform backward speed in locomotion cycles) with soles flush at `Z = 0.000`—zero horizontal drift, jitter, or unintended toe-up tilt; add smooth arc and ankle roll on swinging/push-off feet.

### Pass 4 — Overshoot, Off-Hand Counter-Balance, Moving Holds & Loop Seams
1. Add subtle momentum overshoot and staggered settle (`feet → hips → torso → arms/weapon/head`).
2. Polish the free off-hand (1H clips) as active counterbalance opposite the weapon swing.
3. Eliminate any completely static multi-frame holds with subtle moving holds/drift.
4. For looping clips, verify and fix boundary tangents so pose AND velocity wrap seamlessly from Frame `N` to Frame `1`.

### Pass 5 — Quantitative Verification (Python Checks)
Before finishing, run fast Python verification checks in Blender:
* **Gameplay Sync:** Confirm active slash/thrust/parry/evade frames still align with `references/gameplay-timings.md` (and for locomotion, verify planted-foot backward velocity is steady and aligned toward `Game/config/player/config.json` speed targets).
* **Quaternion Continuity:** Confirm `q.dot(prev_q) >= 0` across all frames and check max frame-to-frame rotation delta per bone (zero 180°/360° flips).
* **Foot Grounding & Lock:** Confirm planted `LeftFoot` / `RightFoot` mesh sole `min_z ≈ 0.000`, zero horizontal weight-bearing drift on one-shots, and zero accidental `-rx` toe-up on planted/driving feet.
* **Arc, Edge & Clearance:** Check world-space weapon-tip path for smooth curvature (no sudden spikes), clean cutting-edge alignment, floor clearance (`min_tip_z > 0.35`), and zero self-clipping into torso, helmet, or legs.
* **2H Hilt Lock (if `_2H`):** Confirm `LeftHand` stays locked at the shared hilt spot behind `RightHand` on every frame.
* **Loop Seam (if cyclic):** Confirm Frame `1` vs. Frame `N` pose delta `≈ 0` and continuous velocity across the seam.

---

## 6. Non-Negotiable Rig Guardrails (`__Orin_Armature` / Blender)

Keep these technical constraints intact during every polishing pass:

* **Coordinate Space & FPS:** 30 FPS; Forward `-Y`, Back `+Y`, Left `+X`, Right `-X`, Up `+Z`.
* **Foot Grounding & Pitch:** Flat planted sole sits at `Z = 0.000` when `LeftFoot` / `RightFoot` bone head is at `Z = 0.347` with `rx = 0, ry = 0`. Pitch **`+rx`** = toe DOWN / heel UP (driving/push-off foot); never apply `-rx` to a planted or rear driving foot.
* **Key Bone Local Axes:**
  * `UpperTorso`: vertical spine yaw/twist is **`ry`** (`rz` is side-roll).
  * `RightHand`: sword blade points along **`-Z`**; wrist-to-fingers is **`+Y`**.
  * Pauldrons: `RightUpperArm` outer face is **`-X`**; `LeftUpperArm` outer face is **`+X`**.
* **Bone Translation Allowed:** Subtle bone `location` offsets (e.g., shoulder protraction/elevation in `UpperTorso` local space, or hip/leg offsets) are valid to improve silhouettes and prevent bulky armor clipping.
* **In-Place Root Return:** One-shot attacks apply forward travel in game code; return `HumanoidRootPart` horizontal `(X, Y)` cleanly to `(0, 0)` by clip end, and keep root location keys aligned with leg/body beat frames to prevent hip/knee bobbing desync.
* **2H Grip Integrity:** On `_2H` clips, keep `LeftHand` tucked right behind `RightHand` along `RightHand +Z` (`0.06–0.12` BU pommel gap, aligned `-Z` blade axis) and densely keyed through fast swings so Bezier interpolation never detaches the hand from the hilt.
* **Blender Persistence & Safety:**
  * Always keep `action.use_fake_user = True` and leave unrelated Actions untouched.
  * **Blender 5.x Layered Actions:** Check `act.fcurves` first, then fall back to `act.layers -> strips -> channelbags -> fcurves`.
  * **Quaternion Continuity:** Enforce sign continuity (`if q.dot(prev_q) < 0: q = -q`) on every written quaternion keyframe; use `BEZIER` with `AUTO_CLAMPED` handles (or matched continuous tangents at loop seams).
  * **Procedural Solves:** Detach `arm.animation_data.action = None` before running any procedural frame-by-frame IK solve, then assign the Action afterward.
  * Prefer fast Python validation metrics over heavy image-strip renders unless visual inspection is explicitly needed.
