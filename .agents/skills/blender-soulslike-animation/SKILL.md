---
name: blender-soulslike-animation
description: >-
  Use this skill whenever creating, editing, retiming, or debugging Blender
  animations for the soulslike R15 knight rig (__Orin_Armature) via Blender MCP.
  Encodes the project's exaggerated Dark Souls animation style, bone hierarchy
  priorities (UpperArm -> LowerArm -> Hand), foot grounding rules, and
  drift -> subtle repose -> recovery timing structure.
---

# Soulslike R15 Blender Animation Principles

Apply these principles to all combat, guard, and movement animations on `__Orin_Armature` (30 FPS, Roblox R15 knight rig) unless the user specifies an exception.

---

## 1. Rig & Engine Facts (`__Orin_Armature`)

- **Coordinate Space:** Forward `-Y`, Back `+Y`, Left `+X`, Right `-X`, Up `+Z`.
- **Grounded Ankle Height:** Foot sole sits flush at `Z = 0.000` when `LeftFoot` / `RightFoot` bone head is at `Z = 0.347` with `rx = 0, ry = 0`.
- **Foot Pitch Sign (World `+X`):**
  - **`+rx` (positive)** = **toe DOWN / heel UP** (correct for rear driving foot or mid-step foot).
  - **`-rx` (negative)** = **toe UP** — **never** use on a planted or rear driving foot.
- **Sword Blade Axis:** Confirmed by `Game/data/items/weapons/iron_straightsword.js` (`bladeBase: [0, 0.08, -0.05]`, `bladeTip: [0, 0.08, -0.95]`):
  - **`RightHand` local `-Z`** points along the blade.
  - **`RightHand` local `+Y`** (wrist-to-fingers) points downward in a natural upright sword grip.
- **Shoulder / Pauldron Normals:**
  - `RightUpperArm` outer pauldron faces local **`-X`**.
  - `LeftUpperArm` outer pauldron faces local **`+X`**.
- **Spine Axis (`UpperTorso`):** In `UpperTorso` local space (`+X` right, `+Y` up, `+Z` back), **vertical spine twist/yaw is `ry`**; `rz` is side-roll/tilt. Always use `ry` to rotate the chest left/right.
- **In-Place Root Motion:** `PlayerCombat.js` applies lunge translation in code (`lungeSpeed`). Animate dynamic hip drop/forward lean/weight shift on `HumanoidRootPart`, and return cleanly to `(0, 0)` at clip end. Keep `HumanoidRootPart.location` keyframes strictly aligned to the leg/body beat frames (`[1, 6, 10, 15, ...]`) so hips and knees never drift out of phase and cause vertical bobbing.
- **Action Naming & Persistence:**
  - Always set `action.use_fake_user = True` on every Action (and preserve existing Actions untouched).
  - Keep full-body guard clips named without `_Upper` (e.g., `WeaponBlock`); upper-body masking (`R15_MASKS.UPPER_BODY`) is handled in game code.
- **Blender 5.x Layered Actions:** When reading/editing F-Curves, check `act.fcurves` first, then fall back to `act.layers -> strips -> channelbags -> fcurves`.

---

## 2. Core Visual Style — Exaggerated & Weighty

- **Exaggerate Fast-Paced Actions Only (Attacks/Swings/Lunges) — Keep Torso & Defensive Actions Controlled:** Apply exaggerated limb arcs, wide lunges, deep knee drops, and snappy follow-through **only to relatively fast-paced actions like attacks**. Keep slower/defensive actions (like blocking and stationary parries) grounded and restrained. Even on fast attacks, do **not** over-exaggerate `LowerTorso` / `UpperTorso` twist, roll, or backward arching—maintain a solid forward combat lean.
- **Bone Translation (`location`) Is Allowed:** Do not restrict posing to bone rotations alone. Subtle bone translations (e.g., offsetting `UpperTorso`, `LeftUpperLeg`/`RightUpperLeg`, or shoulders) are encouraged to exaggerate silhouettes, widen lunges, and prevent bulky armor clipping.
- **1-Handed Slash Off-Hand:** Keep the off-hand (`LeftArm`) slightly forward during 1H windup/slash preparation, then whip it back cleanly for counterbalance on follow-through.

---

## 3. Arm Posing Order: Upper Arm → Forearm → Hand

Always author arms strictly top-down to prevent twisted pauldrons and unnatural wrists:

1. **Upper Arm First (`RightUpperArm` / `LeftUpperArm`):**
   - Prefer **direct anatomical FK** for slashes/swings rather than 2-bone IK or parallel transport (which accumulates twist and flips the pauldron inward on overhead arcs).
   - Verify the pauldron normal (`-X` on right, `+X` on left) stays naturally outward/upward across all frames.
   - Proven reference local XYZ Euler range from `SwordSeq1`: windup `(-120, 38, -24)` → chamber `(-95, -24, -36)` → mid-slash `(-88, 0, 0)` → follow-through `(-77, -34, -46)` → repose `(-56, 0, -76)`.
2. **Forearm Second (`RightLowerArm` / `LeftLowerArm`):**
   - Drive normal swing arcs primarily through the upper arm and forearm (`-rx` bends the elbow forward/up naturally, `ry` controls forearm roll).
3. **Hand Last (`RightHand` / `LeftHand`):**
   - **Normal M1 / Slash Attacks:** Do **not** over-rotate the hand during the swing. Keep `RightHand` neutral/straight through the active slash, then add a **crisp wrist follow-through snap at the end of the slash** (and let `LeftHand` follow `LeftLowerArm` naturally).
   - **Thrusts / Strong Attacks / Ripostes:** Exception — intentionally bend `RightHand` from Frame 1 onward so local `-Z` (the blade) points straight at the enemy (`-Y`) from windup through impact.

---

## 4. Legs & Foot Grounding

- **Active Trailing Leg:** During big lunges, do not leave the non-stepping leg cramped underneath the hips. Stretch/drive the trailing leg far back (`y ≈ +0.85` to `+1.30`) with toes driving (`+rx` if heel lifts) for a wide, heroic Dark Souls silhouette.
- **Zero Accidental Foot Float/Sink:** Any planted flat foot must sit at ankle `Z = 0.347`, `rx = 0, ry = 0`. When hips translate aggressively across wide spans, add intermediate leg keys or per-frame planted locks so Bezier curves do not dip the sole below `Z = 0.000` or lift the toe.
- **Verify Mesh Sole Height:** Check `min_z` of `Orin.model/LeftFoot.MeshPart` and `Orin.model/RightFoot.MeshPart` via Python to confirm grounded soles sit at `~0.000`.

---

## 5. Combo Symmetry & Post-Strike Timing

### Combo Swing Symmetry & Explosive Acceleration
When authoring paired combo attacks (e.g., M1 `Seq1` ↔ `Seq2`):
- **Consistent Charge & Swing Budgets:** Match timing structure across paired sequences (e.g., `f1` midway charge → `f6` fully charged [6 frames] → `f15` end of swing [9 frames]).
- **Front-Loaded Whip (`~80–85%` by mid-swing):** Do **not** place the mid-swing keyframe (`f10`, 4 frames after charged) linearly at 50% of the arc—that feels sluggish. Push `f10` to **~80–85% of the full slash arc and torso twist** (keeping `RightHand` neutral mid-cut), then let the remaining ~5 frames (`f10 → f15`) decelerate heavily into the follow-through and wrist snap.

### Post-Strike Timing: Drift → Subtle Repose → Full Recovery
For all attacks that have a recovery phase (e.g., 60-frame M1s at 30 FPS), **never** use a quick backward "bounce" or a dead robotic freeze after impact. Use this 4-phase curve across **all body parts**:

1. **Snappy Windup & Active Strike** (e.g., `f1 → f18` or `f1 → f13`): Fast, committed strike with clear anticipation.
2. **Continuous Momentum Drift (e.g., Strike End → `f30`):**
   - Every body part continues easing *further* in the strike's momentum direction (~15–22% extrapolated follow-through on torso/arms/head, ~6% on legs) until reaching the final drift peak at `f30`.
3. **Small, Very Subtle Repose Back (e.g., `f30 → f40`):**
   - Gentle, organic anticipation into recovery (~15% SLERP from `f30` toward mid-recovery on upper body/arms, ~8% on legs so feet stay planted).
4. **Crisp Full Recovery — 20 Frames (e.g., `f40 → f50 → f60`):**
   - Clean step-back at the midpoint (`f50`) and return to combat guard stance at `f60`.

*Note for Heavy Attacks & Ripostes:* Extend the impact hold/sink (`SwordHeavy`: ~16 frames) or multi-stage resistance pull (`Riposte`: ~20-frame impale hold + subtle twist + stuck-resistance tug → violent break-free) to sell heavy impact before recovery.

---

## 6. Two-Handed Weapons, Guards & Weapon Idles

- **Shared Hilt Grip (`LeftHand` at the Same Spot as `RightHand`):** On chunky R15 gauntlets gripping a straight sword (`Sword543.glb` hilt length is ~0.34m / ~0.97 Blender units), place `LeftHand`'s palm right at the same spot as `RightHand` tucked slightly toward the pommel (`pommel_gap ≈ 0.06–0.12` Blender units along `RightHand +Z`, with `LeftHand -Z` aligned to `RightHand -Z` = blade axis). Never place `LeftHand` far up the blade (`-Z`) or hanging past the pommel.
- **Clavicle Protraction & Elevation (`UpperTorso` Local Space) & Zero Clipping:** Apply shoulder protraction/elevation in **`UpperTorso` local space** (`+X` right, `+Y` up, `-Z` forward)—never `UpperArm` local space. Use forward protraction (`-Z ≈ -0.26` to `-0.68`) and natural overhead shrug elevation (`+Y ≈ +0.20` to `+0.34`) paired with wide outward elbow hints so forearms and gauntlets maintain `0` `BVHTree` triangle overlaps against `UpperTorso`, `LowerTorso`, and `Accessory (Knight Helmet)` (whose visor extends forward to `Y ≈ -1.51`).
- **Per-Frame 2H Hand Lock & Singularity-Free Forearms:**
  - During fast two-handed swings (`SwordSeq1_2H`, `SwordSeq2_2H`, `SwordHeavy_2H`), key both arms densely (every frame `1..N`) so `LeftHand` never drifts off the hilt between Bezier keyframes.
  - Keep each hand's `+Y` (wrist-to-fingers) in the shoulder-to-palm hemisphere (`dot > 0`) so `wrist = palm - 0.45 * hy` never pushes past max arm reach (`upper + lower = 1.261 BU`, shoulder-to-palm `= 1.711 BU`).
  - Warm-start / parallel-transport `LowerArm` roll (`prev_forearm_z`) across frames and gently blend toward `blade_w` (`~0.22–0.35` weight) only when `|forearm_dir · blade_w| < 0.80` to avoid 100°+ mid-swing forearm/hand flips.
- **2H Straight Sword Combo Flow & Action Naming:**
  - Name 2H clips with `_2H` suffix (`SwordSeq1_2H`, `SwordSeq2_2H`, `SwordHeavy_2H`, `SwordIdle_2H`) and 1H idle `SwordIdle`.
  - **`WeaponBlock` (`1–45`):** Left-leaning diagonal blade (`+X`, `-Y`, `+Z`), both hands together at chest height (`dH ≈ 0.06`).
  - **`SwordSeq1_2H` (`1–60`):** High-right overhead cleave down to **bottom-left**, matching `SwordSeq1` footwork and `6f charge → 9f swing → drift → repose → 20f recovery`.
  - **`SwordSeq2_2H` (`1–60`) — Full 270° (3/4-Circle) Upward-to-Back Arc:** Never make an upward return swing a flat/low quarter-circle. Drive a full **270° vertical-diagonal 3/4-circle**: bottom-left charge (7:00, `blade -Z` outward bottom-left, `tip.z > 0.45` clear of floor) → steep front-left rise (9:00) → high far-forward (10:30, `Z ≈ 3.65`) → high overhead apex (12:00, `Z ≈ 4.3`, `tip.z ≈ 7.0`, forward of helmet visor) → over-the-top back-right (1:30 → 3:00) → finishing behind the right side (4:30, `R_palm.y > +0.25`, `blade ≈ (0, +0.89, -0.45)` pointing back-down). Twist `UpperTorso.ry` deeply right (`-52° → -56°` on top of `LowerTorso -48°..-52°`, total `~-100°..-108°`) with `Head.ry` counter-rotating (`+74°..+80°`) so eyes stay forward, keep 2-bone IK feet grounded (`soles = 0.000`), and sweep recovery (`f45–f50`) wide around the outside right (`-X`) back into `SwordIdle_2H`.
  - **`SwordHeavy_2H` (`1–56`):** Clones `SwordHeavy` right-leg lunge + 16f impact hold/sink, squaring `UpperTorso` at extension so both shoulders drive straight into the `-Y` thrust (`blade -Z` dead straight forward from frame 1 to 56).
- **Weapon Idle Stances (`SwordIdle`, `SwordIdle_2H`, `1–60`):**
  - Keep hips, torso, head, and feet squared **straight to the front (`yaw = 0.0°`, zero sideways turn)** so idles look clean standing still and both `SwordIdle_Upper` (1H) and `SwordIdle_2H_Upper` (2H) overlay cleanly onto `Walk_Lower`/`Jog_Lower` without waist-turn seams.
  - Hold `SwordIdle_2H` **lower and more relaxed** (waist height, `grip_z ≈ 2.35`) than high defensive `WeaponBlock`, with a calm 2-second (`f1 → f30 → f60`) breathing loop and flat grounded soles (`0.000`).
- **Sword Blade Raycast & Floor Clearance Check:** Always verify the actual in-game blade segment (`RightHand` local `(0, 0.45, -0.38)` → `(0, 0.45, -3.08)`) via per-frame `ray_cast` against torso, helmet, and upper-leg meshes (`0` hits) and confirm `min_tip_z > 0.35` so the blade never clips the character or floor.

---

## 7. Technical Checks & Workflow Preferences

- **Preserve User Edits:** Always inspect existing keyframes/channels in Blender before retiming or adjusting an Action the user has edited; preserve their sculpted poses verbatim.
- **Detach Action During Procedural Full-Body Solves:** Always set `arm.animation_data.action = None` before running a procedural frame-by-frame IK solve, then assign the written Action afterward (`frame_set(2); frame_set(1)`). Leaving an Action assigned causes the first `view_layer.update()` to overwrite Frame 1 with stale keys.
- **Quaternion Continuity Check:** Always enforce sign continuity (`if q.dot(prev_q) < 0: q = -q`) on every keyframe, use `BEZIER` with `AUTO_CLAMPED` handles, and run a frame-by-frame true-angle delta check across all `BODY_BONES` to confirm zero 180°/360° flips (especially on `LeftHand`, `RightHand`, and forearms).
- **No Visual Walkthroughs by Default:** Save tokens/effort for the animations themselves. Do **not** generate `look` frame-strip renders or walkthrough artifacts unless explicitly requested—validate via fast Python checks (continuity, blade `-Z` axis, `BVHTree` overlaps, foot mesh `min_z`, loop delta) and finish with a concise summary + **Next Steps**.
