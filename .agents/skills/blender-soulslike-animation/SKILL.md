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
- **Sword Blade Axis:** Confirmed by `Game/data/items/weapons/iron_shortsword.js` (`bladeBase: [0, 0.08, -0.05]`, `bladeTip: [0, 0.08, -0.95]`):
  - **`RightHand` local `-Z`** points along the blade.
  - **`RightHand` local `+Y`** (wrist-to-fingers) points downward in a natural upright sword grip.
- **Shoulder / Pauldron Normals:**
  - `RightUpperArm` outer pauldron faces local **`-X`**.
  - `LeftUpperArm` outer pauldron faces local **`+X`**.
- **In-Place Root Motion:** `PlayerCombat.js` applies lunge translation in code (`lungeSpeed`). Animate dynamic hip drop/forward lean/weight shift on `HumanoidRootPart`, and return cleanly to `(0, 0)` at clip end.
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

## 6. Technical Checks & Workflow Preferences

- **Preserve User Edits:** Always inspect existing keyframes/channels in Blender before retiming or adjusting an Action the user has edited; preserve their sculpted poses verbatim.
- **Quaternion Continuity Check:** Always enforce sign continuity (`if q.dot(prev_q) < 0: q = -q`) on every keyframe, use `BEZIER` with `AUTO_CLAMPED` handles, and run a frame-by-frame true-angle delta check across all `BODY_BONES` to confirm zero 180°/360° flips (especially on `LeftHand`, `RightHand`, and forearms).
- **No Visual Walkthroughs by Default:** Save tokens/effort for the animations themselves. Do **not** generate `look` frame-strip renders or walkthrough artifacts unless explicitly requested—validate via fast Python checks (continuity, blade `-Z` axis, foot mesh `min_z`, loop delta) and finish with a concise summary + **Next Steps**.
