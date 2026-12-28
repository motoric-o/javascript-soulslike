# Animation Polish — Shared Guide

*For every model that polishes animations with the user. Started December 25, 2026. Update it when the user gives new feedback or a clip changes state.*

This guide holds what the skill doesn't: the user's own requests, the state of each clip, and what went wrong before. Read in this order:

1. `.agents/skills/animation-polishing/SKILL.md`: the rules of style and the passes. **Follow it strictly.** The user still edits it, so read it again at the start of a session.
2. This guide. Where it is more specific than the skill, it comes from the user's feedback on real clips.
3. `.agents/skills/animation-polishing/references/gameplay-timings.md`: player timings and speeds, before touching a player clip.
4. `.agents/skills/soulslike-dev-handoff/references/animation_timing_sheet.md`: the boss and enemy clips (hit, chain and step frames).

Don't use `.agents/skills/blender-soulslike-animation/` for this work.

---

## 1. What the user asked for

### Scope and order

- Bosses first, then the player, normal enemies last. The first boss is **Orin, The First Remnant**.
- **One clip at a time.** The model may choose the order.
- **Audit, then polish right away.** Don't stop after the audit to ask for approval. The user reviews the finished result, not the audit. "Continue" or "next one" means: audit the next clip and polish it in the same turn.
- **After polishing, stop and show the result.** Say what the audit found, what changed and what is still wrong. Start the next clip when the user says to continue.
- Hitbox windows, i-frames and stride speeds must never break.
- **Reuse identical movement.** "You may copy existing identical animations for other clips so it would be more efficient work." If a finished clip already has the wind-up, slam or recovery you need, copy its keys and shift them.

### Style

- **Dark Souls 3 "heroic exaggeration".** Broad, low stances, strong twist between hips and chest, fast and fully committed movement of the whole body. The first, realistic pass was rejected as too safe.
- **No "puppet" style.** Body and hips lead, the arms and the blade follow with weight. The timing sheet still describes him as a puppet whose sword moves first (sections "First Remnant" and "Held attacks"). The user dropped that for his clips.
- **No dead freezes.** Holds keep moving slightly.

### Feedback on finished clips

| The user said | What it means for every clip |
| :--- | :--- |
| The stance is a little too broad, "but keep this broadness principle" | Use the stance of the two finished clips (section 5) as the reference width |
| The hands overlap "with the other hand and arm" | On two-handed clips, measure how deep the hands and forearms sink into each other before showing the clip |
| "The sword now orients the wrong way" | The blade came through on its flat. **The edge leads every cut.** Never trade it for cleaner arms |
| "the sweep should have his palm facing down, left sweeps should all do that" | **Left-to-right sweeps must have palm facing down** (`roll ≈ -180°`). Use the palm-down recipe in section 6 (`chest_yaw ≈ sw_yaw + 8°`, `chest_roll ≈ +22–24°`, `rhl.right ≈ 0.62`, high/forward `RightElbow`) to keep edge alignment, wrists, and overlaps clean |
| "make the sword not go a little sideways", "the edges up and down straight" (the grab's thrust) | A thrust holds the blade with its edges vertical (`sw` roll `-90` or `+90`) |
| "Make the sword remain straight and stable, then recovery animation" (the grab's miss) | After a thrust the blade stays level. It doesn't drop to the floor before the recovery |
| "He should lift the sword up first, rotate the sword inwards, lower it so then the left hand could grip it" (the grab's stance) | The right hand turns **inwards** (thumb toward the body, then down) into a high guard, never outwards. Lift, turn, lower, and only then does the left hand take the grip |
| "You made his left arm in between his head and right arm" (the grab's stance) | In a high guard beside the helmet the left arm goes **over the outside** of the right one. Check it from the front right, not only for overlap |
| "There's a feet sliding", "feet stance should remain in place" (the grab hit) | Planted feet stay exactly in place for as long as he stands. A slow drift counts as sliding too |
| "I need the sword lifted higher and straighter up" (the grab hit) | A raised victim is held up high: blade nearly upright (about 75–80°), hands just below the height of the helmet |

### Rules of work

- Don't stage, commit, push or switch branches. The user does this.
- Ask before deleting any file, even your own.
- Don't edit `Engine/` without permission.
- Don't say that something works in the game unless you saw it there. Checks in Blender are only checks in Blender.
- Tag code with `AIGEN` or `AIMOD` and a prompt, as in `.claude/CLAUDE.md`.

---

## 2. Working on the same file

These are suggestions from the first model, not rules from the user.

- **One model at a time in `FirstRemnant.blend`.** Blender doesn't merge. If two copies are open, the last save removes the other one's work.
- **Before starting:** check that the file on disk is the newest one, and whether Blender has unsaved changes (`bpy.data.is_dirty`). They may be somebody else's work.
- **Save a copy** in `King/Backups/` before changing a clip, named after what comes next (`FirstRemnant_before_<work>_<date>.blend`).
- **Change only the clip you were asked for.** Compare all Actions before and after, and name the ones that changed.
- **Say where the truth is.** A clip can live in a script or only in the `.blend`. Baking from the script again overwrites everything done by hand. Fill in the table in section 5.
- **Test clips** get a clear name (`__polish_test`), and are removed at the end.
- **Leave a note** in section 5 when you finish: what changed, what is still wrong, and what the user said.

---

## 3. The files

Everything is in `../soulslike assets/Rigs & Animations/Enemies/King/`, next to this repository.

| File | What it is |
| :--- | :--- |
| `FirstRemnant.blend` | The 21 clips, on `__Orin_Armature` |
| `remnant_anim/polished.py` | The polished clips as numbers. **Bake these from here** |
| `remnant_anim/clips.py` | The old key poses of every clip, and the shared idle pose (`START`) |
| `remnant_anim/solver.py` | Leg and arm IK. Its header explains every channel |
| `remnant_anim/run.py`, `check.py` | Bake from `clips.py` and print problems. **They overwrite a polished clip with the old one**, so don't run them on a clip listed in `polished.py` |
| `Game/data/enemies/movesets/first_remnant.js` | When each clip hits, steps and chains |

To bake a clip from `polished.py`, in Blender:

```python
H = r"<path to remnant_anim>"
ns, cl, po = {"__name__": "remnant_solver"}, {}, {}
for name, space in (("solver", ns), ("clips", cl), ("polished", po)):
    exec(open(rf"{H}\{name}.py", encoding="utf-8").read(), space)
print(po["bake_polished"](ns, cl, "FirstRemnantCombo3Seq1"))  # a third name bakes into a test Action instead
```

It prints warnings. "Left grip slid" on the first and last frames is normal, because the left hand isn't on the sword there.

The scripts are optional. Polishing the keys directly in Blender is fine too, as long as section 5 says so.

---

## 4. Facts that are easy to get wrong

### Frames and timing

- Boss clips start at **frame 0**, and a moveset time is `frame ÷ 30`. The player's table in `gameplay-timings.md` starts at frame 1.
- **Boss clips play at their own speed** (user, 2026-12-27): no `windupSpeed`, `swing` or `hold` for Geron, the King and the First Remnant. Every wait and every fast swing has to be in the clip. Only the regular enemies' movesets still stretch time.
- **A clip isn't always played from frame 0.** Fixed combos enter some clips partway (`clipStart`) and leave them early (`comboWindowStart`). So a pose in the middle of a wind-up can be an entry pose.
- He moves forward in code. The clip stays in place, and his feet step under him.

### Poses that must match

Every pair below matched exactly in Blender on December 25, 2026. If you change one side, fix the other.

| This pose | Is the same as |
| :--- | :--- |
| The last frame of every clip except `Walk` | `FirstRemnantIdle` 0 |
| Frame 0 of `Burst`, `ChargedPair`, `Combo2Seq1`, `Combo3Seq1`, `Combo4Seq1`, `Desperate`, `Grab`, `StanceLeap` and `TurnSweep` | `FirstRemnantIdle` 0 |
| `FirstRemnantCombo3Seq1` 34 | `FirstRemnantCombo3Seq2` 0 |
| `FirstRemnantCombo1Seq2` 22 | Frame 0 of `Combo1Seq3`, `Combo1Seq3Quick` and `Combo1Seq3Far`, and `DoubleSpin` 34 |
| `FirstRemnantCombo2Seq1` 37 | `FirstRemnantCombo2Seq2` 0 |
| `FirstRemnantRollSlash` 8 | `FirstRemnantStanceLeap` 40 |
| `FirstRemnantRollSlash` 30 | `FirstRemnantDoubleSpin` 0 |
| `FirstRemnantTurnSweep` 10 | `FirstRemnantChargedPair` 54 |
| `FirstRemnantGrab` 82 (the catch) | `FirstRemnantGrabHit` 0 |

- `Combo1Seq2`, `RollSlash`, `Rise` and `Walk` start in a pose of their own. `Walk` and `Idle` loop, so their first and last frames match.
- **Don't change `FirstRemnantIdle` 0.** Almost every clip depends on it.
- `FirstRemnantCombo1Seq3Quick` is made from `FirstRemnantCombo1Seq3`. Bake it again after that one.
- `FirstRemnantCombo1Seq3` holds a pose **the user made by hand** (frames 25 to 30). Keep it.
- These hand-overs are blended, not exact. Check them after a change: `Combo3Seq1` 30 → `Combo3Seq2` 9, and `Combo3Seq2` 31 to 33 → `TurnSweep` 6, `Combo1Seq3` 13, `Combo1Seq3Far` 6 or `Combo4Seq1` 0.

### Rig and sword

- Forward is **-Y**, his left is **+X**. A planted ankle is at z 0.347. A leg reaches 1.70 from hip to ankle.
- The sword sits on `RightHand`: grip at local `(0, 0.45, 0)`, tip at local `(0, 0.45, -5.7)`. The cutting edges are along local **Y**. Both edges look the same.
- **In the `UpperTorso` bone's space, +X is his right**, the opposite of the world. This is easy to mix up when placing elbows.
- On his greatsword the left hand sits **0.50 to 0.58** behind the right one. Closer, and the gloves sink into each other. The skill's 0.06 to 0.12 is for the player's clips.
- A level sweep passes the front with the tip at about **z 2.1**, the height of the player's chest.
- His arms are short and thick, so poses that work on a person can push his arms through each other.

---

## 5. State of the clips

| Clip | State | Lives in | Notes |
| :--- | :--- | :--- | :--- |
| `FirstRemnantCombo3Seq1` | Polished, no complaints after the stance change | `polished.py` | Wide sweep, right to left. Left wrist still bends to about 95° at frame 23 |
| `FirstRemnantCombo3Seq2` | Polished, approved by user | `polished.py` | Return sweep. Another model polished it first; hands, stance and sword were redone. Left glove presses 0.17 into the coat at frame 16 |
| `FirstRemnantCombo1Seq2` | Polished, approved by user | `polished.py` | 360° left spin into level right-to-left sweep (`f13–17` hit, `f22` chain). Lifted spin footwork (zero floor scraping), stomp into reference stance, 2-step recovery, joint-by-joint left-hand release (`f40–56`). `f22` matches polished `Combo1Seq3` `f0` (`0.10°`), `Combo1Seq3Quick` `f0` (`0.10°`), `Combo1Seq3Far` `f0` (`0.09°`), and `DoubleSpin` `f34` (`0.10°`) |
| `FirstRemnantCombo1Seq3` | Polished, approved by user | `polished.py` | Dragging spin (`f0–12`), Gael airborne hang (`f25–30`: exact user `_USER_AIR` pose anchored at `f25` within `0.16°`, turned into a living airborne moving hold across `f26–30` with parabolic apex float, momentum carry, and staggered flip initiation — zero static freeze), overhead slam (`f43–44` hit), living impact sink & brace (`f44–63`), and 2-step armored rise (`f68–81`). Starts from polished `Combo1Seq2 f22` (`0.10°`), ends on `Idle f0` (`0.06°`), zero floor slides, zero blade-body clipping. Minor notes: `LeftHand in RightHand` `0.13` at `f1`, `Right` wrist `88°` at `f41` (fast slam peak) |
| `FirstRemnantCombo1Seq3Quick` | Polished, approved by user | `polished.py` | Quick no-hang leap slam (`76f`, hit `f34–35`, airborne `f14–31`), retimed directly from polished `FirstRemnantCombo1Seq3` with clean aerial flow (`f10–31`) and untouched `f0–10` `swing_arm` release. Starts from polished `Combo1Seq2 f22` (`0.10°`), ends on `Idle f0` (`0.04°`), zero floor slides, zero static frames, zero blade-body clipping, edge off cut `2°–9°` (`f29–35`). Minor notes inherited from `Combo1Seq3`: `LeftHand in RightHand` `0.13` at `f1`, `Right` wrist `88°` at `f32` (fast slam peak) |
| `FirstRemnantCombo1Seq3Far` | Polished, approved by user | `polished.py` | Quick 2H leaping overhead slam (`66f`, no-pivot load `f0–7`, 12-frame airborne wind-up `f8–19`, hit `f19–22` inside `activeStart 0.633`–`activeEnd 0.75`). Starts from polished `Combo1Seq2 f22` (`0.09°`), ends on `Idle f0` (`0.06°`). Refined per user feedback (v3): `RF` stays planted in place `f0–7` (zero pivot/step-back) and extends straight off toes at `f7` to launch while `LF` drives high in front before takeoff (zero mid-air leg switch); doubled airtime (`f8–19`, `hips Z = 3.26` apex at `f14`) while hauling the greatsword high to his **back-right** angled **down-left behind his back** (`sw = (-20, 210, -90)` at `f17`) before exploding edge-first over the top (`0°–9°` off cut `f19–21`) into reference stance (`2.25 × 1.36`) at `f22`, with living impact sink/brace (`f22–45`), 2-step recovery, and joint-by-joint left-hand release. Zero solver warnings, zero foot slides, zero static frames, zero blade-body clipping (`min tip Z = 0.023`). Minor notes: fast overhead snap frame `f20` hits `Right` wrist `96°` and `LeftHand in RightLowerArm` `0.12` |
| `FirstRemnantTurnSweep` | Polished, approved by user | `polished.py` | 360° left turning level sweep (`70f`, hit `f18–35`, blended entry `f6`, chain target `f10` for `ChargedPair f54`). Starts exact from `Idle f0` (`0.06°`), ends exact on `Idle f0 + 360°` (`0.04°`). Drops low into coiled right-side wind-up with clean lifted `RF` step (`f2–7`) and `swing_arm` left-hand grab (`f1–10`), hip-led 360° spin on planted `LF` with `RF` lifted high (`z = 0.94`, zero floor scraping — eliminated all 24 floor slides) and proper chest-vs-blade lag (`0°–4°` edge off cut `f16–39`), stomps wide front (`RF` `f31`) & catches back (`LF` `f35`) into reference stance (`2.17 × 1.36`, `hips z = 1.23–1.25`), heavy momentum drift (`f36–43`), 2-step recovery (`LF 43–52`, `RF 52–61`), and `swing_arm` left-hand release (`f50–66`). Eliminated `0.25` hand-in-chest (`0.15`), `0.22` hand-in-hand (`0.11`), `0.13` hand-in-forearm (`0.09`), and `98°` right wrist (`81°`). Minor note: `Left` wrist `89°` at coil peak `f12`. `f10` now matches polished `ChargedPair f54` (`0.06°`) |
| `FirstRemnantChargedPair` | Polished, approved by user (second swing redone, `f34–53`) and baked in | `polished.py` | Charged double sweep (`90f`, Hit 1 level R→L `f28–32` crossing front at `f30`, Hit 2 rising L→R `f40–44`, palm down, crossing front at `f42` and ending at the top right back at `f46–48`, step `f24–28`, chain `f54` = polished `TurnSweep f10`). Starts exact from `Idle f0` (`0.06°`), chains exact into `TurnSweep f10` at `f54` (`0.06°`), ends exact on `Idle f0` (`0.06°`). Clean lifted back-steps (`RF 2–8`, `LF 8–14`) & `swing_arm` left-hand grab (`1–10`) into living coiled charge creep (`f14–24`, continuous sink/coil, zero freeze); explosive `LF` lunge (`f24–28`) into reference stance (`2.15 × 1.36`, `hips z = 1.19–1.26`) for blazing level R→L cut (`0°–4°` off cut `f26–32`), palm turning down as the blade reverses on his left (`f35–40`), rising palm-down cleave (`1°–9°` off cut `f40–46`), palm turning up again on the way down (`f49–52`); clean 2-step reset (`RF 45–49`, `LF 49–53`) into `TurnSweep f10` at `f54`, followed by heavy momentum settle, 2-step foot square (`RF 63–71`, `LF 72–77`), curved shoulder-rest rise, and `swing_arm` left-hand release (`64–84`). Zero solver reach warnings, zero foot slides (down from 14), zero static frames, zero blade-body hits (`min tip Z = 1.29`), `LeftHand in RightHand 0.12`, `LeftHand in UpperTorso 0.13`, `Left` wrist `85°` at `f53`, `Right` wrist `87°` at `f46`. Minor note: a small dark armhole gap is still visible from behind at `f43–45` |
| `FirstRemnantCombo4Seq1` | Polished, approved by user | `polished.py` | Held overhead chop (`90f`, held by the game at `f18`, hit `f28–31`). `RF` steps back (`2–8`) while the left hand grabs on, `LF` draws in (`8–14`), then he coils to his right and keeps sinking with the hands high beside the helmet (`f14–24`). `LF` lunges (`23–28`), hips first, then chest, then the blade, into the reference stance (`2.20 × 1.36`, `hips z 1.20`). Living brace on the floor (`f30–59`, was 30 frozen frames; he only rises slowly in `f34–60`, after the user saw a bob there), then the two-step recovery of `Combo1Seq3Far` (`RF 60–72`, `LF 73–82`). Edge `2–6°` off in `f25–29` (centred difference; the section 7 script reads higher at `f25–26` because the blade is still turning around). Hand in hand `0.12`, in torso `0.14`, wrists `73°` at most, no sliding, no frozen frames, no blade through the body (it went through the helmet at `f8–11` before). Minor notes: a dark armhole gap shows while the arms are up (`f14–27`), as in the old clip; moving the shoulder doesn't close it. The right hand is `0.02` short of the grip at `f59` |
| `FirstRemnantCombo2Seq1` | Polished and baked in, **waiting for the user's review** | `polished.py` | Running thrust (`70f`, hit `f27–31`, chain `f37`, carried forward by the game in `f6–25`). The blade tips over the top, down to a low guard at his right hip, point at the player (`f0–15`), with the same grip roll as the idle. Three driving steps (`LF 9`, `RF 16`, `LF 24`): **planted feet move back about `0.3` a frame on purpose**, the speed of a typical lunge (about 3.5 m), so the "foot moves" check always reports `f7–23`. Hips, chest, then arms drive the point `1.8` forward (`f24–28`), into the reference stance (`2.15 × 1.36`, `hips z 1.20`). The weight settles behind the blade (`f30–41`), then the two-step recovery of `Combo4Seq1`. Hand in hand `0.14` (`f25`), in torso `0.13`, wrists `83°` right (`f27`) and `71°` left, no frozen frames, no blade through the body. Reach `8.16` units (was `7.42`). The old clip had a frozen upper body in `f6–24`, a hand `0.45` inside the chest and a wrist at `122°` |
| `FirstRemnantCombo2Seq2` | Polished, approved by user | `polished.py` | Rising slash (`80f`, swing `f11.4`, hit `f13–19`). Starts exact from polished `Combo2Seq1 f37` (`0.04°`), ends exact on `Idle f0` (`0.06°`). Shifts weight deep onto the rear right leg while pulling the blade far back-right aiming straight at the player (`f0–11`, `grip (-1.66, -0.52, 1.64)` vs old `(-0.65, -1.12, 1.48)`) so it reads as a hard-thrust feint, rolling the blade flat sideways (`roll -31° → -96°`). Hips fire first (`f11`), chest snaps open (`f12–15`), and blade wrenches violently upward edge-first (`1°–7°` off cut across `f13–18`) into a vertical sideways overhead finish (`roll -90°`: red edge forward, flat/gem sideways), living overhead drift (`f19–35`), clean 2-step armored recovery (`RF 35–47`, `LF 47–59`), and joint-by-joint left-hand release (`swing_arm 30–54`). Zero solver warnings, zero foot slides (was 8), zero static frames, zero blade-body/helmet hits (`min tip Z = 0.699`), zero quaternion flips. `LeftHand in RightHand 0.11`, `LeftLowerArm in RightLowerArm 0.09`, `LeftHand in RightUpperArm 0.10`, `LeftHand in UpperTorso 0.14` (was `0.43`), wrists `Left 69°` (`f0`) / `Right 73°` (`f11`, was `103°`). Verified clean in front, side, back, and three-quarter stills |
| `FirstRemnantRollSlash` | Polished, approved by user | `polished.py` | Ground-drag steep rising slash after `Roll` (`66f`, swing `f15`, hits `f21–28`, chain targets `f8` for `StanceLeap f40` and `f30` for `DoubleSpin f0`). Emerges low from `Roll` (`f0–4`, lifted `RF` catch back), coils deep dragging the sword tip right along the floor (`f4–20`, `tip Z = 0.03–0.07`, zero floor clipping), executes a lifted 2-step lunge (`RF` stomps `-1.25` at `f20`, `LF` catches `+0.86` at `f24` into reference stance `2.11 × 1.36`), and tears steeply skyward with hips and chest leading (`0°–4°` edge off cut across `f19–27`) to finish ~29°–30° from the head (`elev 61°` at `f30`, `62.5°` at `f34`, was ~50°–60°), followed by heavy drift (`f30–36`), 2-step recovery (`LF 37–46`, `RF 46–56`), curved shoulder-rest return, and joint-by-joint left-hand release (`swing_arm 44–62`). Ends exact on `Idle f0` (`0.06°`). Zero solver warnings, zero foot slides (was 28), zero static frames, zero blade-body hits, zero quaternion flips. `LeftHand in RightHand 0.11`, `LeftHand in RightLowerArm 0.02`, `LeftHand in UpperTorso 0.08` (was `0.23`), all other arm-in-arm overlaps `0.00`; wrists `Left 77°` (`f21`) / `Right 79°` (`f27`, was `93°`). Verified clean in front, side, back, and three-quarter stills |
| `FirstRemnantIdle` | Polished, approved by user | `polished.py` | Grounded brooding armored breathing loop (`90f`, cyclic). Exact `f0` & `f90` locked to `START` (`0.040°` vs baseline `Idle f0`, `0.0000` loc). Replaced the `±0.04` pendulum sway with subtle `hips Z` (`1.859–1.881`) & `X` (`±0.011`) breathing harmonics and staggered core-to-blade phase lags (`hips/LowerTorso` → `UpperTorso 2f` → shoulders `3f` → `Head 3.5f` counter-stabilized → `RightHand 4f` → `LeftHand 5f` → blade tip `6f`). Continuous non-zero seam velocity (`start max turn 0.326°/f`, boundary discrete velocity gap `0.097°/f` on `UpperTorso`, F-curve slope gap `0.00001` via symmetric `FREE` cyclic handles on channelbags). Zero static frames, zero foot slides (`sole Z = 0.0004`), zero overlaps (`0.00`), wrists `Left 30.4°` / `Right 21.6°`, `min tip Z = 6.294`. Verified clean in front, right, and rear-3/4 stills |
| `FirstRemnantWalk` | Polished, approved by user | `polished.py` | Heavy armored 4-pose walk loop (`48f`, 2 steps at `~0.36 heights/s`, matching `CLIP_GROUND_SPEEDS.FirstRemnantWalk = 0.36`). Contact (`f0, 24, 48`) → Down (`f4, 28`, `hips Z = 1.676`) → Passing (`f12, 36`, `Z = 1.745`, swing ankle lifted to `0.65`) → Up (`f19, 43`, `Z = 1.784`) with lateral weight shift (`hips X = ±0.040`), pelvic roll & contra-rotation, `1.5f`-lagged chest/head, `3f`-lagged inertial shoulder sword carriage, and lagged free left-arm pendulum. Flat-sole stance (`18` frames/foot) travels at exact uniform `0.0650 ± 0.0000 BU/f` (`min sole Z = 0.000`, zero toe-up on planted feet, zero swing-foot floor scraping). Seam pose gap `0.040°`, boundary discrete velocity gap `0.244°/f` (`RightFoot`, down from `6.64°/f`), root loc gap `0.0007 BU/f`, F-curve slope gap `0.00004`. Zero static frames, zero overlaps (`0.00`), wrists `Left 34.9°` / `Right 43.4°`. Verified clean in multi-angle stills and side frame strip |
| `FirstRemnantBurst` | Polished, approved by user | `polished.py` | Held point-down AoE plunge (`110f`, Hold `f24`, active sweep `f34–37.5`, floor impact/ring `f36–39`). Starts & ends exact on `Idle f0` (`0.040°`). Lifted `RF` brace back-step (`f2–8`) & `swing_arm` left-hand grab (`f1–10`) into high skyward coil (`f24`, `hips Z = 1.92`) with living upward drift (`f24–30`, `tip Z = 0.369 → 0.633`), hip-led explosive plunge (`f30–36`) with lifted `LF` forward lunge (`f30–36`) burying tip through `f36–39` (`tip Z = -1.206 → -1.370`), living impact sink (`f36–44`, `hips Z = 1.41 → 1.35`, `tip Z → -1.482`) & monotonic dark-energy strain (`f44–80`, eliminated the 45-frame freeze and 7-frame tail freeze), lifted 2-step recovery (`LF f82–91`, `RF f92–102`), over-the-top shoulder return, and `swing_arm` left-hand release (`f85–106`). Zero foot slides, zero static frames, zero blade-body hits, zero F-curve quaternion flips, max turn `34.35°/f`. Overlaps: `LeftHand in RightHand 0.105` (was `0.236`), `LeftHand in RightUpperArm 0.098`, `LeftHand in RightLowerArm 0.059`, `LeftHand in UpperTorso 0.144` (was `0.210`), `RightHand in UpperTorso 0.031` (was `0.207`); wrists `Left 63.0°` / `Right 78.8°` (was `117.7°`/`91.8°`). Verified clean in front, right, and rear-3/4 stills |
| `FirstRemnantRise` | Polished, approved by user | `polished.py` | Boss intro rise from kneeling (`90f`, ends exact on `Idle f0` `0.040°`). Added brooding breathing/weight stir in `f0–20` (eliminated the 20-frame static freeze) and pushed grip forward (`rhl forward >= 1.56`, `roll 14°`, `lslide -0.64`) to clear chest armor (`RightHand in UpperTorso 0.110` vs `0.476`, `LeftHand in UpperTorso 0.000` vs `0.184`). Sequential head lift (`f16–30`) → hips/chest rise onto planted `LF` (`f38–60`) with lifted `RF` recovery (`f46–60`, unrolling `rfr 52° → 0°` above `z = 0.96` to eliminate all 4 floor slides) → lifted `LF` step-back (`f65–77`, eliminating floor drag) → over-the-top sword draw (`tip Z = -2.56 → +1.28 → +9.12` at `f60–77`) and joint-by-joint `swing_arm` left-hand release (`f59–82`, eliminating `131.7°` wrist & `78.9°/f` snap). Zero foot slides, zero static frames, zero blade-body hits, zero F-curve quaternion flips, max turn `30.96°/f`. Overlaps: `LeftHand in RightHand 0.120` (was `0.231`), `LeftLowerArm in RightHand 0.056`, all other arm overlaps `0.000`; wrists `Left 55.7°` / `Right 82.1°`. Verified clean in front, right, and rear-3/4 stills |
| `FirstRemnantDoubleSpin` | Polished, approved by user | `polished.py` | Continuous double 360° left spin sweep (`74f`, hits `f13–17` front at `f15` and `f24–28` front at `f26` — 11f / `0.37 s` apart, chain `f34` = polished `Combo1Seq2 f22`). Built by directly reusing polished `FirstRemnantCombo1Seq2` spin choreography and full recovery (`C1S2 f26–60` shifted `+14f` & yawed `+360°` into `f40–74`). Starts exact from polished `RollSlash f30` (`0.06°`, was `69.62°`), chains exact into polished `Combo1Seq2 f22` at `f34` (`0.10°`, was `59.33°`), ends exact on `Idle f0 + 720°` (`0.06°`). Because `RollSlash f30` and `Combo1Seq2 f22` both plant `RF` at `(-0.68, -1.25)`, `RF` pivots cleanly in place across both 360° spins while `LF` stays lifted high (`z = 0.94`, zero floor slides, down from `26`), unwinding cleanly to land at `(0.68, 1.00)` on `f27` into reference stance. Hips lead → chest follows → blade sweeps flat & level (`tip Z = 2.08`, edge `0°–1°` off cut across all hit frames, max `3°` across `f11–30`). Zero solver warnings, zero static frames, zero blade-body hits (`min tip Z = 1.981`), zero quat flips. Overlaps: `LeftHand in RightHand 0.09` (was `0.23`), `LeftHand in RightLowerArm 0.10`, `LeftHand in UpperTorso 0.14` (was `0.24`), all others `0.00`; wrists `Left 75°` (`f28`) / `Right 84°` (`f36`, was `88°`). Verified clean in front/rear-3/4 strips and multi-angle stills at `f15` & `f26` |
| `FirstRemnantStanceLeap` | Polished and baked in (v3), **waiting for the user's review** | `polished.py` | Crouched waist-height left-side stance into right-leg leap & **palm-down** L→R level sweep (`84f`, Hold `f12`, living stance hold `f8–17`, leap `f17–27`, hits `f28–33`). Finished from `__polish_test` preserving its crouched stance (`chest yaw 50°–54°`, `pitch 38°–40°`), right-leg vault (`apex f23`, `hips Z = 2.58`), steady landing onto `RollSlash f8` feet (`LF (0.62,-0.38)`, `RF (-0.65,0.66)`, locked `f28–50`), blazing **palm-down** L→R level cleave (`roll -180°`, `tip Z = 1.98–2.41`, edge `1°–6°` off cut `f28–34`), and consistent palm-down follow-through (`f34–50`, no early palm-up wrist flip per updated `SKILL.md`) into over-the-top shoulder recovery (`f50–84`). Fixed all issues from `__polish_test`: extended `rhl` during `f2–6` draw to eliminate the `f3` shoulder crush (`Right` wrist `159°` → `82°` at `f4`, `<= 79°` across stance/leap/cut/recovery), lowered right elbow & rolled `RightUpperArm` pauldron outward/upward across `f4–62` (completely hiding the exposed flat grey elbow cap at `f7–27` and closing the rear armhole gap at `f34–58`), replaced the broken `f48–75` release (eliminating `f50–52` `LeftHand in RightHand 0.22` / `RightLowerArm 0.17` collision and the `f63–65` `179°` `LeftArm` teleport) with a clean `m = 0.50` outward-down `swing_arm` release (`f48–72`, max arm turn `41.8°/f`). Starts & ends exact on `Idle f0` (`0.06°`). Zero solver warnings, zero foot slides, zero static frames, zero blade-body hits (`min tip Z = 1.64`), zero quat flips. Section 7 overlaps: `LeftHand in RightHand 0.12`, `LeftHand in RightLowerArm 0.06`, `LeftLowerArm in RightLowerArm 0.08`, `LeftHand in UpperTorso 0.06`, `RightHand in UpperTorso 0.02`, all other pairs `0.00`; wrists `Left 61°` (`f72`) / `Right 82°` (`f4`). Note: `f40` matches `RollSlash f8` feet & hips (`~0.03 BU`), while upper body/blade intentionally stay palm-down (`178.78°` upper-body difference vs palm-up `RollSlash f8`, handled by `fadeIn: 0.14` on `sig_rise` unless the user wants a palm-up join restored). Verified clean in front, right, back, three-quarter, and close-up stills |
| `FirstRemnantDesperate` | Re-authored & baked in (v2), **waiting for the user's review** | `polished.py` | Entirely new phase-2 transition (`78f` / `2.6 s`, replacing old `45f` shudder; `EnemyAI.playScripted` uses full clip duration). Frustrated 1H wind-up with lifted `RF` back-step (`f2–8`) and `LF` forward stomp (`f10–17`) into broad grounded stance (`1.36 × 1.36`), front-loaded angry downward greatsword swing (`f15–20`, edge `0.2°–6.5°` off cut) slamming the blade tip cleanly onto the floor at `f21` (`tip Z = 0.0297`), heavy post-slam compression crouch (`f21–27`), and fierce skyward roar (`f27–53`: forward hip-thrust balance, chest heaved open facing front, helmet tilted back, **left arm staying low `z ≈ 1.86–2.04` with palm facing straight up `+0.86 Z`**) while **right hand & greatsword stay 100% immobile in world space across `f21–53`** (`0.00000 BU` grip/tip drift, `0.0000°` rotation) with an **untwisted anatomical right forearm** (v2 fixed v1's forward-elbow reverse-hinge `±177°` forearm twist down to `~+73°` total / `±36°` per joint across slam, crouch, roar & hoist), followed by body-led heavy 1H hoist (`f53–78`) and lifted 2-step recovery (`LF f56–65`, `RF f65–73`) into exact `Idle f0`. Starts & ends exact on `Idle f0` (`0.056°`). Zero solver warnings, zero overlaps (`0.00` all pairs), zero foot slides, zero static frames, zero blade-body hits, zero quat flips, wrists `Left 28°` (`f78`) / `Right 82°` (`f17` fast slam peak; `<= 49°` across impact/crouch/roar). Verified clean in front, left, right, back, and three-quarter stills (`f14` & `f44`) and front frame strip |
| `FirstRemnantGrab` | Left arm redone after the user's third review and baked in (v4), **waiting for the user's review** | `polished.py` | Leaping impale (`131f`, catch `f82–86`, `f82` = `GrabHit f0`). `RF` steps back while the sword goes up (`f0–6`). He springs up left knee first and the blade turns inwards over his head, from his left to the front (`f6–14`). It comes down beside the helmet while the left hand reaches around the front and closes on the grip (`f14–21`): **the stance of the user's photo**, blade level, edges up and down, **left arm over the outside of the right arm**. He holds it `f21–66` (1.5 s), only coiling one way, head tilted 10° away from the hilt. He leans forward (`f66–76`), then falls into the thrust (`f76–82`). The grip keeps turning the same way, through palm down (`roll 90 → 273`, which is `-87`), and the arms uncross over the top at `f74–76`. The blade stays level and steady `f82–102`, then the recovery of `Combo2Seq1`, shifted by `+61`. The left hand is locked to the hilt in `f21–81` by `lock_left` (`GRAB_LEFT`). The arm keys in `f6–20` and `f67–81` are per frame: change them together. `LANDING` must be measured again after a change near `f82`. Wrists `83°` right (`f21`), `90°` left while the hand is still free (`f16`), hand in hand `0.18` (`f73`), forearms `0.13`, fastest turn `63°` (left hand, `f75`), no blade through the body, no frozen frames |
| `FirstRemnantGrabHit` | Feet and sword redone after the user's review and baked in (v3), **waiting for the user's review** | `polished.py` | Impale, lift, blast, slam (`156f`; thrust `f0`, blast `f66`, the game should throw the player at `f106`, slam `f108`). **Both feet stay exactly where they are in `f0–84`** (v2 let the left one drift 1.15 units, although this table said they were planted). He sinks under the load (`f0–14`) and lifts slowly (`f14–42`) until the sword is **nearly upright in front of the helmet** (`74–76°`, grip z `3.7`; was `49°` and `2.9`). He waits (`f42–59`), gathers (`f59–64`, `68°`), bursts (`f64–68`, `81°`) and waits again (`f68–86`). A lifted left step (`f86–92`) takes him into the wind-up, slam, brace and recovery **copied from `Combo4Seq1`** (shifted by `+78`, the recovery by `+66`). Edge `2–10°` off in `f105–108`, `22°` and `13°` while the blade is still turning around at `f103–104`. Wrists `73°` right, `63°` left, hand in hand `0.12`, in torso `0.14`. **`FirstRemnantGrabVictim` hangs from this blade.** `grab_victim.py` is refitted to it, and `FirstRemnantGrab_Paired.blend` was rebuilt with it on 2026-12-26 (the old one is `Backups/FirstRemnantGrab_Paired_2026-12-22.blend`). After another change to this clip, ask the user before overwriting that file again. The steeper blade pulls the player up to 1.2 m from the start (0.5 m before) |
| `FirstRemnantDeath` | v3, approved by the user and in the game (2026-12-29) | `remnant_anim/death.py` (own numbers and solver; `bake(ns)`) | The user's idea: **he falls backwards, then one arm reaches up in desperation until he fades away**. `180f`, in place, starts on `FirstRemnantIdle f0`. Blow `f0–8`, one step back onto the right foot `f8` (stays planted to the end), topples over it. Seat `f18`, back `f21`, helmet and sword `f22`, left hand `f23`, left heel `f25`, bounces until `f31`. Lies winded until `f44`, then the **left** arm fights its way up, once, and is fully out at `f80`. The user on v1 (three reaches): **one reach, shaking and slowly going down**. From about `f90` it shakes harder and sinks without rising again, with his chest and head; it is still up at `f149` and has not reached the floor at `f180`. The user on v2: **the shaking looked like wiggling, make it faster**. It is now a tremor of about 8.5 swings a second, under 0.08 at the fingertips, without a slow sideways drift. The sword stays in his right hand, flat on the floor. Made for the fade at 3.55 to 4.95 s (`f106–149`, `deathLinger: 2`); the clip runs on until 6 s, so the fade may start up to 1 s later. v1 is `Backups/death_three_reaches_2026-12-29.py`. **In the game:** he fades from 3.55 s (`deathLinger` 2) and the victory text comes at 3.5 s (`victoryAt`), both in `Game/data/bosses/final_boss.js`. `deathSounds` there has a sound for every part that hits the ground, in seconds of the clip, and splashes that only play in the pool (`inPool`): change them if the clip's timing changes. A kill by a critical hit keeps `CriticalVictim` and the plain body drop. |

`FirstRemnant.fbx` was exported with all 22 clips and Orin was built from it on 2026-12-29. Of these clips only `FirstRemnantDeath` was checked in the game then. After changing a clip, export the FBX and build Orin again, or the game keeps playing the old one.

### Geron (`Geron.blend`, `__Geron_Armature`, left-handed halberdier)

Source of truth for polished Geron clips: `../soulslike assets/Rigs & Animations/Enemies/Geron/geron_anim/polished.py` (independent per-channel `pchip` tracks + polar circular sweep tracks + `smooth_rolls`; do not re-run `geron_anim/run.py` on clips listed there). Backups live in `Geron/Backups/`.

**The halberd belongs to his left hand, his main hand** (user, 2026-12-26). In `Geron.blend` it hangs on a new bone, `Weapon`, under `LeftHand`, so it can still turn and slide in the palm. All 20 clips have keys on it, and it moves exactly as before in the other 19. Rules:

- Key `Weapon` in every new clip. `weapon.py` does it (`key_weapon()`), and `bake_polished()` and `bake_clip()` call it. A spec can return `"weapon"` (a matrix) per frame; without it the halberd follows the right hand as before.
- `Weapon`: x is the axe's edge, -z points to the spike, the origin is on the shaft 3.881 units from the butt.
- `check.py` bakes the clip again from `clips.py` first, so don't run it on polished clips either.
- `_hand_path()` solves an arm over the whole clip at once, so changing a few frames can move the elbow everywhere. Give it `pins={frame: (hand x axis, elbow position)}` at both sides of the part you rework, and compare the rest with the old clip (see `_spec_flurry`).
- When his chest is turned far to the side, negative chest pitch doesn't lean him away from the player. Use the `lean(yaw, degrees)` helper in `_spec_flurry`.
- **Build a clip from finished frames when part of it already exists:** `_copy_frames()` takes frames of a polished clip as they are (`turns=-1` after a full turn to his right), and `_fill()` animates the stretch between them. The joins are exact. See `_spec_spin`, `_spec_spin_sweep` and `_spec_tear_thrust`. If a clip that is copied from changes, bake the ones built from it again.
- **Level sweeps from his left to his right:** keep the chest 57–58° ahead of the shaft, with the main grip about `(0.10, 1.58, 2.24)` seen from the chest. Arms, edge and clipping then come out clean at any point of a turn.
- **Chops and slams go into the floor** (user, 2026-12-27): the axe's lowest point is about 0.2 units (10 cm) under the floor from the impact until he pulls it out, in `GeronCombo1Seq3`, `GeronQuickChop`, `GeronSlam` and the start of `GeronTearThrust`. `_sink_axe()` in `polished.py` does it from a table of heights per frame, so don't tune the chop angles by hand for this. Baked into `Geron.blend`, **approved by the user** and in the game (2026-12-27). Backups: `*_before_axe_in_floor_2026-12-27`.
- **Export `Geron.fbx` with `GeronIdle` frame 0 active.** The exporter saves the current pose as the rest pose. In a pose where the halberd sits at the end of the left hand, the build joins the `Weapon` bone to the hand and drops its sliding in every clip, without an error. After a build, compare `Weapon/translation` with the old `Geron.glb`: it needs one key per frame, not 2.
- **The game uses the same bone since 2026-12-27:** `GERON_HALBERD` and `HALBERD_BUTT` in `geron.js` sit on `Weapon`, and `extraBones` in his `character.json` adds it to the model. Every export of `Geron.fbx` must include that bone, although it doesn't deform anything. The hit windows and lunges in `geron.js` haven't been adjusted to the polished clips yet (user: later).
- **His cape has a hinge since 2026-12-29** (`geron_anim/cape_rig.py`): the bones `CapeUpper` (under `UpperTorso`) and `CapeLower` (under `LowerTorso`) took over the cape's weights. Without keys they follow their parents, so the other 20 clips look exactly as before; only `GeronDeath` keys them. `public/models/Geron/Geron-rig.fbx` still has the old weights, so the build adds the bones and moves the weights the same way: `extraBones` and `moveWeights` in his `character.json`. The built cape matches `Geron.blend` at every sampled frame. If the hinge or the fade heights change in `cape_rig.py`, change them there too.

**Geron reference hit stance** (approved after widening `GeronCombo1Seq1` slightly): **`2.12 × 1.14`** (`LF (0.48, -1.34)` / `RF (-0.66, 0.78)` or mirrored `RF (-0.60, -1.34)` / `LF (0.54, 0.78)`), hips `Z = 1.37–1.46`.

| Clip | State | Lives in | Notes |
| :--- | :--- | :--- | :--- |
| `GeronCombo1Seq1` | Polished, approved by user (widened stance re-baked) | `geron_anim/polished.py` | Straight drill thrust (`54f`, lunge `f15–19`, hit `f20–23`, chain `f29` -> `GeronCombo1Seq2 f0` & `GeronSpinSweep f0`). Starts & ends exact on `GeronIdle f0` (`0.040°`). Widened stance per user feedback (`2.12 × 1.14`: `LF (0.48, -1.34)`, `RF (-0.66, 0.78)`, `hips Z 1.46`, rear heel toe-off `+30°`, forward lean `21.5°`); lifted `RF` brace back-step (`f2–8`), high-knee `LF` lunge (`f14–19`), living coiled sink (no `f12–14` freeze), hip-led explosive 2-frame front-loaded thrust carrying monotonically to peak reach `8.88 BU` at `f23` (level axe blade `(1, 0, 0)`), staggered settle into braced `f29` chain pose, wide curved recovery & lifted 2-step reset (`LF f39–46`, `RF f45–51`). Zero solver warnings, zero foot slides, zero static frames, zero halberd-body hits, zero quat flips, max turn `37.7°/f`, wrists `Left 47.4°` / `Right 79.4°`, twists `Left 91.3°` / `Right 17.0°`. `f29` now matches polished `GeronCombo1Seq2 f0` (`0.040°`) |
| `GeronCombo1Seq2` | Redone after the user's review and baked in (v12, 2026-12-26), **waiting for the user's review** | `geron_anim/polished.py` | Cross-handed R→L sweep (`72f`, lunge `f15–22`, hit `f20–26`, chain `f32`). The user rejected v11: only the left hand turned over while the halberd stayed where it was. Now **he lifts the whole halberd up and over to his right (`f3–13`) and both hands keep their grip**, so the arms cross by themselves: **left arm above the right, left hand beyond the right arm** (`f6–20`, about 0.75 units apart). The arms uncross in the cut. He then lifts the halberd over his chest, and the left hand slides 1 unit up the shaft (`f54–68`) back to the Idle grip. `f0` = `Combo1Seq1 f29` and `f72` = `Idle f0` exactly. Planted feet don't move at all (left `f0–15` and `f22–54`, right `f0–15` and `f22–44`). Edge `0–2°` off in `f18–27`. The shaft doesn't touch the body or legs, the right forearm sinks at most `0.15` into the breastplate (`f24`). Wrists `53°` left, `79°` right (`f1`), twists `80°` / `116°`, fastest turn `41°/f`, no frozen frames. **`f7` changed:** the halberd is upright there, not out to his right, so look at `combo3_seq2`, `lowchop_return` and `lowslam_return`, which start the clip there |
| `GeronCombo1Seq3` | Refined after user review and baked in (v2, 2026-12-26), **waiting for the user's review** | `geron_anim/polished.py` | Left-handed held overhead halberd chop (`80f`, hold `f16` / `0.533 s`, `twin_chop` entry `f11`, extended high-left delay `f16–23`, active cleave `f25–28`, floor impact `f28`, `stateDuration` `f66`). Updated per user feedback: raises the halberd **+0.61 BU higher and +0.43 BU further to his dominant left** across `f17–22` (`LH (+0.90..+0.95, -1.16..-1.14, 4.66 → 4.88)`, `RH Z 3.62 → 3.95`, `chest roll -6°` lifting the left shoulder high, strictly monotonic with zero bob) and doubles the in-clip pre-swing delay (`f16–23` suspended overhead) before launching an explosive 4–5f vertical cleave (`f24–28`, edge `1.0°–6.8°` off cut in `f25–27`, impact `f28` still inside `activeEnd 0.95 s = f28.5`, reach `8.9 BU` / `4.19 m`, axe crescent kissing `Z = +0.007 BU`). Starts exact from polished `GeronCombo1Seq2 f32` (`0.056°`, `0.0000` pos) and ends exact on `GeronIdle f0` (`0.040°`, `0.0000` pos). Both feet stay `0.00000 BU` locked across all four stands (`RF f0–54`, `LF f0–64`, `RF f65–80`, `LF f75–80`; zero slides). Living monotonic gravity sink (`f28–32`) & leverage creep (`f32–51`, zero freeze, zero bob), body-led extraction (`f51–60`), lifted 2-step reset (`RF f55–65`, `LF f65–75`), and `LeftHand` slide (`0 → +1.02` over `f61–76`). Zero solver warnings, zero static frames, zero quat flips, zero halberd-body/helmet/leg/floor hits, zero hand-in-hand/arm-in-arm overlaps (`0.000`), wrists **`Left 60.6°` / `Right 59.5°`**, twists **`Left 73.3°` / `Right 56.7°`** (dropped `Left` twist from `133°` in v1!), max turn `49.4°/f` (`f26`). Minor notes: `RightLowerArm in UpperTorso` starts at `0.339` on `f0` (inherited from `Combo1Seq2 f32`) and clears to `0.275` at `f6` and `0.000` across `f9–80` (`LeftLowerArm in UpperTorso` max `0.039` at `f59`); a small dark armhole crescent is still visible from the side while arms raise overhead at `f16–22` (minimized ~70% by keeping `lsh`/`rsh` `z ≤ 0.14`, inherent to the rigid R15 shoulder cuff). Verified in front, left, right, back, three-quarter stills (`f20, f26`) and front/right frame strips (`f11–28`) |
| `GeronCombo2Seq1` | Polished, approved by user | `geron_anim/polished.py` | Left-handed charging lunge thrust (`80f`, `lungeStart f4–f28`, hit `f29–33`, `stateDuration f69`). Starts & ends exact on `GeronIdle f0` (`0.04°`). Replaced the 4f drop snap (`f0→f4`), 20f frozen charging upper body (`f4–24`), 17f post-thrust mannequin freeze (`f33–50`), 14f `RightUpperLeg` shaft clipping, and 18f recovery floor slides: heavy inertial halberd drop & `LeftHand` slide (`+1.02 → 0.00` over `f0–7`) into clear right-flank charging couch (`Weapon` keyed directly on `LeftHand`); 3 heavy armored treadmill strides (`RF f12`, `LF f20`, `RF stomp f28` at `~0.21–0.26 BU/f` flat sole with `0.13+ BU` crisp swing lift-offs, Down/Passing/Up hip bob, lateral sway, hip-chest contra-rotation, and 2f-lagged halberd carriage) landing into Geron's approved `2.12 × 1.14` reference stance (`RF (-0.60,-1.34)` / `LF (+0.54,+0.78)`, `hips Z 1.35–1.44`); hip-led explosive front-loaded thrust (`f28–30` covers ~79% of travel, carrying monotonically to peak reach **`9.83 BU` / `4.61 m`** at `f36`, razor-level axe edge `axeZ ≤ 0.003`), monotonic living gravity sink (`f33–36`) & braced weight shift (`f36–49`, zero freeze, zero bob), body-led outward extraction, lifted 2-step reset (`RF f54–63`, `LF f62–71`, nearly upright by `stateDuration f69`), and `LeftHand` slide (`0.00 → +1.02` over `f56–76`). Zero solver warnings, zero quat flips, zero static frames, zero halberd-body/leg hits, zero non-charge foot slides (`0.00000 BU` drift across all 6 stands), zero hand-in-hand/arm-in-arm overlaps (`0.000`), max turn `35.9°/f` (`f4`), wrists **`Left 66.0°` (`f32`) / `Right 67.8°` (`f2`)**, twists **`Left 90.1°` (`f9`) / `Right 82.2°` (`f3`)**. Minor note: brief light breastplate graze at `f28` (`RightLowerArm 0.108`, `RightHand 0.099`, `LeftLowerArm 0.064`; `0.00` across `f30–80`); `GeronWarning f38` (not yet wired in `geron.js`) was authored for old `Combo2Seq1 f4` and should be updated when `GeronWarning` is polished. Verified in front, right, left, back, three-quarter close-ups (`f12, f28, f33, f60`) and front-3/4 + rear-3/4 strips |
| `GeronCombo3Seq1` | Polished, approved by user | `geron_anim/polished.py` | Left-handed 255° wide low forehand sweep, L→R (`64f`, in-place, hit `f20–27`, `twin_sweep` chain `f31`, `combo3_seq2` chain `f34–35`, `stateDuration f51`). Starts & ends exact on `GeronIdle f0` (`0.04°`). Replaced floor-sliding wind-up/recovery (`f2–4` & `f42–56`), `0.468` `RightLowerArm in UpperTorso` recovery clip, `13°–27.5°` edge error, wavy mid-cut speed drop (`f24`), and near-floor wind-up (`tip Z 0.053` at `f14`): lifted 2-step plant (`RF f2–7`, `LF f6–12`) into broad low stance (`LF (+0.60,-1.04)` / `RF (-0.68,+0.62)`, `hips Z 1.37–1.42`, `0.00000 BU` locked across `f12–42`); `Weapon` keyed directly on `LeftHand` (`sl = 0.00` across `f8–44`) with consistent **left-handed forehand palm-UP** orientation (`-LeftHand.col[0].z = +0.82..+0.95` across `f8–42`); hip-led (`+56° → -91°`) explosive front-loaded cut (`f19–24` covers ~80% of sweep at steady knee height `tip Z = 0.89`, max reach `7.98 BU` / `3.75 m`, cutting edge **`0.1°–1.6°`** off cut across `f19–27`); heavy momentum drift (`f27–32`) & living tension repose (`f32–40`) into high curved recovery (zero breastplate clip) and lifted 2-step reset (`LF f42–51`, `RF f49–58`). Zero solver warnings, zero quat flips, zero foot slides, zero static frames, zero halberd-body/leg hits, zero hand-in-hand/arm-in-arm/`LeftHand in UpperTorso` overlaps (`0.000`), max turn `47.2°/f` (`f22`), wrists **`Left 73.0°` (`f27`) / `Right 60.6°` (`f1`)**, twists **`Left 108.3°` (`f27`) / `Right 74.6°` (`f39`)**. Minor notes: light `RightHand in UpperTorso` `0.114` at `f22` (`RightLowerArm 0.057`, `LeftLowerArm 0.059`, all well under `0.15`); `GeronQuickChop f0` & `GeronTwinCleave f0` were originally taken from old `Combo3Seq1 f31` and should be re-matched to polished `Combo3Seq1 f31` when those clips are polished. Verified in front, right, left, back, three-quarter close-ups (`f17, f23, f50`) and front-3/4 + rear-3/4 strips |
| `GeronCombo4Seq1` | Polished and baked in (2026-12-26), **waiting for the user's review** | `geron_anim/polished.py` | Left-handed close-range halberd butt-end jab (`56f`, lunge `f17–22`, active `HALBERD_BUTT` hit `f21–25`, `stateDuration f44`). Starts & ends exact on `GeronIdle f0` (`0.04°`). Replaced backward wind-up chest lean (`-2°`), wind-up (`f13–17`) & impact (`f24–30`) freezes, severe breastplate overlaps (`LeftLowerArm 0.384`, `RightLowerArm 0.368`, `LeftHand 0.282`), `119.5°/113.3°` twists, floor-scraping butt (`-0.006` at `f2`), diagonal miss-aim (`butt X -1.36`), and accidental `-14°/-6°` toe-ups: lifted `RF` brace step (`f2–8`) + high-knee `LF` lunge (`f17–22`) into Geron's approved `2.12 × 1.14` reference stance (`LF (+0.48,-1.34)` / `RF (-0.66,+0.78)`, `hips Z 1.38–1.45`, rear toe-off `+32°`), forward combat poise throughout coil (`chest pitch +8°..+9°`, never backward), `Weapon` keyed directly on `LeftHand` (`sl = 0.00` locked across `f9–36`, dominant left hand punching forward from outside left flank while `RightHand` guides the butt spike), hip-led explosive straight-line jab (`f20–22` covers ~84% of travel, peak butt reach **`5.35 BU` / `2.51 m`** at `f26`, `min butt Z +0.074` at `f0` only), 2f monotonic gravity sink (`f24–26`) & braced withdrawal (`f26–34`, zero freeze), and lifted 2-step reset (`LF f34–43` landing before `stateDuration f44`, `RF f42–50`). Zero solver warnings, zero quat flips, zero foot slides (`0.00000 BU` drift across all 6 stands), zero static frames, zero halberd-body hits, zero hand-in-hand/arm-in-arm/`RightHand in UpperTorso` overlaps (`0.000`), max turn `35.2°/f` (`f21`), wrists **`Left 64.6°` (`f22`) / `Right 43.0°` (`f0`)**, twists **`Left 75.8°` (`f1`) / `Right 61.8°` (`f26`)**. Minor note: light torso grazes all well below `0.15` (`LeftLowerArm 0.121` at `f31`, `RightLowerArm 0.097` at `f19`, `LeftHand 0.088` at `f33`). Verified in front, right, left, back, three-quarter close-ups (`f18, f24`) and front-3/4 + rear-3/4 strips |
| `GeronFlurry` | Third thrust redone after the user's review and baked in (2026-12-27), **approved by the user** | `geron_anim/polished.py` | `84f`, thrusts `f14–16`, `f24–26`, `f47–50`. The user: the third pullback was extreme, but his body didn't lean back with it, so it carried no danger. Now hips and torso go back with the halberd (`f27–39`, 33° of lean, front knee up), then he falls forward (`f39–46`) and stomps into the thrust. This is the one place where he may lean backwards. Thrusts 1 and 2 and the recovery are as before. |
| `GeronWarning` | Pose redone after the user's review and baked in (2026-12-27), **approved by the user** | `geron_anim/polished.py` | `64f`, butt hits the floor at `f18`, `f38` = `Combo2Seq1 f4`. The user wants him **standing straight, turned only slightly around Z for style, with the free right arm pretty much straight**. Hips `Z 1.92–1.94` (was `1.60`), chest upright and turned 15–19° to his right, feet under him, right arm hanging with the palm to the thigh. |
| `GeronPhase` | Roar redone after the user's review and baked in (2026-12-27), **approved by the user** | `geron_anim/polished.py` | `60f`, butt at `f18`, roar `f22–42`. The user: the raised right hand facing outwards made him look like he was falling. Now the pelvis goes forward under the open chest, so he's balanced over both feet, and **the free arm is low and wide, elbow back, palm up like a claw**. The butt no longer goes through his left foot. |
| `GeronTwinCleave` | Start and flip redone after the user's review and baked in (2026-12-27), **approved by the user** | `geron_anim/polished.py` | `88f`, hits `f20–24` (L→R) and `f35–38` (R→L, rising), chain `f52` = `QuickChop f12`. The user didn't want it to start from `Combo3Seq1`'s end pose. It now starts and ends on `GeronIdle f0`, with `Combo3Seq1`'s wind-up copied in (`f1–18`). The flip got 7 frames instead of 4, the shaft no longer goes through his body, legs or foot, and planted feet keep one direction. Left arm stays above the right in the crossed cut. |
| `GeronIntro` | Right arm fixed after the user's review and baked in (2026-12-27), **approved by the user** | `geron_anim/polished.py` | `96f`. The user: the right arm snapped against the halberd at `f70–74`. The hand covered the distance in four frames and jumped back at `f75`. Now it reaches over `f61–79` in one even move, upper arm first and hand last. Only the right arm changed. Known: the butt still goes through his left foot at `f63–66`. |
| `GeronSpin` | Polished and baked in (2026-12-27), **approved by the user** | `geron_anim/polished.py` | `78f`, sweeps `f24–28` and `f34–39` (both L→R, palm up). `Combo3Seq1`'s wind-up (`f0–16`), a full turn on the planted left foot with the right leg in the air (`f26–34`), then `Combo3Seq1 f20–64`. Edge 0–1° off (was 27°), the right foot no longer slides. |
| `GeronSpinSweep` | Polished and baked in (2026-12-27), **approved by the user** | `geron_anim/polished.py` | `81f`, hit `f22–27`, chain `f45` = `QuickChop f12`. Only `f1–21` is new: out of `Combo1Seq1 f29` he turns on the left foot and stomps it down before the hit. The rest is `Combo3Seq1 f20–31`, `QuickChop f0–12` and `TwinCleave f52–88` (arms solved again at `f32–40`, where the left hand turned over in one frame). |
| `GeronTearThrust` | Polished and baked in (2026-12-27), **approved by the user** | `geron_anim/polished.py` | `54f`, hit `f20–23`, chain `f29`. Only `f1–13` is new: he digs in, then rips the axe out with his whole body (24° of lean backwards, front foot in the air; a big pull is the exception to leaning forward) and drops into the coil. From `f14` it is `Combo1Seq1`. |
| `GeronGrab` | Polished and baked in (2026-12-27), **waiting for the user's review** | `geron_anim/polished.py` | `66f` (was 60), lunge `f24–28`, catch `f30–36` (was 24–30), `f30` = `GrabHit f0`. The user wanted a longer pull back and no slow return of the hand to the halberd. He plants the halberd at his right side (`f1–8`), then the left hand goes far behind him and keeps creeping back (`f8–24`). Ends as `GeronIdle f0`, but with the left arm hanging free. |
| `GeronGrabHit` | Polished and baked in (2026-12-27), **waiting for the user's review** | `geron_anim/polished.py` | `90f`, squeeze `f12`, slam `f60` (both unchanged). Holds the player high (`f12–38`), pulls hand and player back over his left shoulder (`f38–52`), **drops his body first with a stomp (`f51–56`), then the hand follows (`f55–60`)** and presses down (`f60–70`). Left hand stays free to the end. Known: Orin's right foot is up to 0.33 units inside Geron's left thigh at `f59–72`, hidden under his body, and the left wrist bends up to 92° at `f58`. |
| `GeronDeath` | v2, approved by the user and in the game (2026-12-29) | `geron_anim/death.py` (numbers, solver and cape), `cape_rig.py`, `_spec_death` in `polished.py` | `120f`, in place, starts on `GeronIdle f0`. The user on v1 (both knees, then backwards): **kneel on one leg first, then fall forwards**. Blow `f0–7`, stumbles forward onto the right foot `f13`, butt down `f14`, left knee down `f26` with the right foot still planted, slips and catches himself `f41–47`, last look up around `f70`, right hand slips off `f76`. The halberd tips away and he topples over it: right knee `f89`, hips `f91`, chest `f92`, helmet `f93`, halberd `f94`, small bounces, still by about `f112`. Left hand stays on the shaft. Known: his breastplate and right gauntlet sink up to 0.18 units into the floor; he lands about 6 units (2.8 m) in front of where he stood, so he can fall onto the player. **In the game:** he fades from 4.6 s (`deathLinger` 3.05) and the victory text comes at 4.55 s (`victoryAt`), both in `Game/data/bosses/geron.js`. `deathSounds` there has a sound for every part that hits the ground, in seconds of the clip: change them if the clip's timing changes. A kill by a critical hit keeps `CriticalVictim` and the plain body drop. |

**Reference stance, at the hit:** feet 2.25 apart front to back and 1.36 side to side, hips at z 1.21 to 1.26. The first version was 2.70 and 1.64, which was too broad.

**Suggested order for the rest**, so that a clip comes after the ones it has to match:

1. `TurnSweep`, `ChargedPair`
2. `Combo1Seq2`, `Combo1Seq3`, `Combo1Seq3Quick`, `Combo1Seq3Far`
3. `Combo4Seq1`, `Combo2Seq1`, `Combo2Seq2`
4. `RollSlash`, `StanceLeap`, `DoubleSpin`
5. `Burst`, `Grab`, `GrabHit`
6. `Walk`, `Idle` (keep its frame 0), `Rise`, `Desperate`

`TurnSweep` 10, `Combo1Seq2` 22, `Combo2Seq1` 37, `RollSlash` 8 and 30, and `Grab` 82 are used by other clips. Until the matching clip is done too, that pair won't fit.

### Player (`BasicMovements.blend`, `__Orin_Armature`)

**Source of truth:** `../soulslike assets/Rigs & Animations/Movements/orin_anim/`. `gait.py` builds the three loops, `walk.py`, `jog.py` and `sprint.py` only hold their numbers, and `sprint_pivot.py` holds the pivot. `original_poses.json` has the arm and body rotations of the clips from before any polish. `solver.py` does the IK and the baking, `verify.py` the checks. Frames start at 1, 30 FPS, and Orin is 5.528 units tall (1.8 m).

The first polish (2026-12-27) was **rejected**: "stiff, arm and leg goes forward together, everything's weird". All four clips were rebuilt from the original poses the same day. The rejected scripts and file are in `Movements/Backups/` (`orin_anim_before_rework_2026-12-27/`, `BasicMovements_before_rework_2026-12-27.blend`).

The user then asked for calmer, more Dark Souls-like timing (same day): `Sprint` was approved as it is, `Walk`, `Jog` and `SprintPivot` were slowed down. The version before that is in `Movements/Backups/` (`orin_anim_before_slowdown_2026-12-27/`, `BasicMovements_before_slowdown_2026-12-27.blend`).

`Game/config/player/config.json` `movement.walkSpeed` went from `2` to `1.55` in the first polish and to `1.1` for the slow `Walk`, which is made for exactly that speed. The timings reference of the skill still lists `2.0`. `Idle`, `Fall` and `Land` are untouched.

| Clip | State | Lives in | Notes |
| :--- | :--- | :--- | :--- |
| `Walk` | Slowed down, approved by user and in the game (2026-12-27) | `orin_anim/walk.py` | Frames 1 to 37 (1.2 s). Foot speed 0.1126 units per frame (1.1 m/s), both feet down for 2 frames per step. Hips Z 1.74 to 1.83, side to side 0.10. |
| `Jog` | Slowed down, front hand lowered, approved by user and in the game (2026-12-27) | `orin_anim/jog.py` | Frames 1 to 27 (0.867 s). Foot speed 0.4402 (4.3 m/s), a foot is down for 5.4 frames. Hips Z 1.63 to 1.86, chest twist 15°. Half the real bounce (`bounce` 0.5), because such long steps would lift him 9 cm. `front_drop` lowers the front hand so weapons stay clear of his head. |
| `Sprint` | Reworked, front hand lowered, approved by user and in the game (2026-12-27) | `orin_anim/sprint.py` | Frames 1 to 19 (0.6 s). Foot speed 0.6859 (6.7 m/s), a foot is down for 3.4 frames. Hips Z 1.63 to 1.85, chest lean 34°, chest twist 19°. The upper arms sit lower and further out than in the original, because the front hand touched the visor. `front_drop` lowers the front hand: before it, the sword and the shield went through the helmet. |
| `SprintPivot` | Slowed down, arms lowered to match `Sprint`, approved by user and in the game (2026-12-27) | `orin_anim/sprint_pivot.py` | Frames 1 to 31 (1 s). The turn fills the 0.4 s lock (frames 1 to 13), the recovery to `Idle` 1 comes after it. The right foot stays on the floor until frame 15: flat, then pushing on its toe. The left foot lands on frame 11 where it lands in `Sprint` 1. Bake it again after changing `sprint.py`. |

Exported to `public/animations/BasicMovements.fbx` and built into `Orin.glb` on 2026-12-27, with `CLIP_GROUND_SPEEDS` in `Game/entities/locomotionRate.js` set to `Walk: 0.61`, `Jog: 2.39`, `Sprint: 3.72`. `clipSpeeds()` prints a little less, because it also counts the frames where the heel already lifts. Bandit, Guard, Remnant, Geron and King use the same FBX and still have the old clips until they are built again; that table is shared with them. The build puts frame 1 of every clip at 0.033 s, so a loop holds its first pose for one frame. `"startAtZero": true` on a clip in `character.json` prevents that; Orin's `Walk`, `Jog` and `Sprint` have it. Use it for loops only, because attack timings are tuned to the late start.

**The pivot's fade is set in the game code** (2026-12-27). `sprintPivotFade` in `Game/config/player/config.json` is the fade out of `SprintPivot`: 0.08 s, was 0.3. The long fade pushed the feet 14 cm into the floor; 0.08 leaves 3 cm, and anything shorter makes the legs snap. The user wants the immediate turn (`rotateToward()`, `turnSpeed` 12) and this clip kept as they are: a version with a delayed turn and one with reworked feet were both rejected.

### Player actions (`Actions.blend`, `__Orin_Armature`)

The user only wants three clips of this file changed (2026-12-27): `PickUp`, `Death`, and in `GuardBreak` **only the left arm**. Leave the other eleven alone. On 2026-12-28 the user asked for three new clips, and later that day for two knockdowns, all at the end of the table.

**Source of truth:** `orin_anim/pick_up.py`, `guard_break.py` and `death.py` in the same folder as above. They only hold poses; `oneshot.py` has the shared parts (curves that stop dead on a `HIT`, arms that trail the shoulder, exact start and end poses). Each has a `bake()`, which replaces the keys in the clip that is already there. Backups: `Movements/Backups/Actions_before_polish_2026-12-27.blend`, `Actions_after_<clip>_2026-12-27.blend` after each clip, and `Actions_guard_up_after_GuardBreak_2026-12-27.blend` and `Actions_smooth_after_GuardBreak_2026-12-27.blend` with the revised guard breaks.

| Clip | State | Lives in | Notes |
| :--- | :--- | :--- | :--- |
| `PickUp` | Polished, approved by user and in the game (2026-12-27) | `orin_anim/pick_up.py` | 32 frames, starts and ends on `Idle` 1. The hand closes on frames 11 to 13 (`pickUpGrabTime` 0.37 s is frame 11) at 0.44 to 0.47 m, just under the hovering item (0.55 m). Head and hips go first, then the chest, then the arm; the legs push up before the chest does. The right heel lifts around the ball of the foot. |
| `GuardBreak` | Left arm added and smoothed, approved by user and in the game (2026-12-27) | `orin_anim/guard_break.py` | 61 frames. The blow knocks the arm up and out, highest on frame 7 (about 50° above the shoulder), then one arc takes it round to the back, slowing down by itself until 19, with the elbow and the shield trailing. It sinks and hangs behind him until 41 and comes back into the old last frame. Every other bone still has its original keys. The user rejected an arm that went straight back ("upwards but not fully upwards, then back") and one that stopped within a frame ("ends with a snapping keyframe"). |
| `Death` | Polished, approved by user and in the game (2026-12-27) | `orin_anim/death.py` | 50 frames, starts on `Idle` 1. Step back on 8, knees give way from 14, seat lands on 22, back on 26 (the body-drop sound is at 0.85 to 0.9 s, frames 26 to 27), right arm 27, left arm and head 28. Sword and shield end flat on the floor. |
| `ReleaseEcho_Crush` | New, approved by user and in the game (2026-12-28) | `orin_anim/release_echo.py` | 104 frames, starts and ends on `Idle` 1. The right hand lifts the echo beside his face (28), he looks at it, crushes it on 50 to 54, the fist trembles until 66, then the hand opens and turns over. Show the echo from about 12, burst it on 54. It lies at (0.42, 0.52, 0) in the `RightHand` bone's space, in Blender units. The hand has no finger bones, so it stays half open: the burst has to sell the crush. |
| `ReleaseEcho_Pray` | New, approved by user and in the game (2026-12-28) | `orin_anim/release_echo.py` | 164 frames, starts and ends on `Idle` 1. Hands and echo as in `03_EndingVerdant.blend`, 1 cm further apart on each side. Down on the right knee by 62, prays until 100, looks up, stands by 143, back in `Idle` by 164. The echo is meant to fade on 84 to 104. It lies halfway between (0.35, 0.66, 0.11) in `RightHand` and (-0.35, 0.66, 0.11) in `LeftHand`. The verdant rig moves the shoulders 0.22 forward; this clip only has rotations, so the arms reach further instead. |
| `Death_Verdant` | New, approved by user and in the game (2026-12-28) | `orin_anim/verdant_rest.py` | One pose held on frames 1 to 30. Sits with both legs straight, hands on the floor with the palms up, head down. Leans back about 15°, head hanging down and towards his left shoulder. A 40° lean was rejected (helmet through his body) and so was sitting nearly upright. The `Head` bone also has location keys: it sits 6 cm higher and a little forward, or the visor goes into his chest. No other clip has them, so the raised head stays on the rig after viewing this one: before exporting, make another clip active and set the `Head` location to 0 (Alt+G), or every clip gets it. After the export, check that this clip kept its keys and that the others did not change. The rock is not in the file: it should lean back about 20°, touching his back 0.14 m behind the hips at the floor and 0.31 m at 0.65 m height. The legs roll outward because the front of the tunic is stiff and stands up over straight thighs. |
| `Knockdown_Thrust` | New, approved by user and in the game (2026-12-28) | `orin_anim/knockdown.py` | A thrust throws him on his back. 36 frames, starts on `Idle` 1. Off the floor on 3, seat lands on 9 (0.27 s), back slams on 10, helmet and arms on 11. Bounces until 17, 22 and 25, then he lies still, so the get-up can start from 25 on (0.8 s). |
| `Knockdown_Launch` | New, approved by user and in the game (2026-12-28) | `orin_anim/knockdown.py` | A lunge goes into his belly and pushes him up. 50 frames, starts on `Idle` 1. Folds over the weapon on 2 and 3, feet leave the floor before 5 (0.13 s), highest on 11, back slams on 19 (0.6 s). Bounces until 29, 35 and 38, then he lies still, so the get-up can start from 38 on (1.2 s). |

**Both knockdowns:**

- They stay in place. The game pushes him away from the enemy: distance, slam, bounces and the start of the get-up are in `Game/combat/knockdowns.js`, so change those times if a clip's timing changes. The height of the launch is in the clip, on `HumanoidRootPart`.
- They end exactly on `GetUp_Back` 1. For that, `GetUp_Back` got new arms on frames 1 to 44 (`match_get_up()` in `knockdown.py`, asked for by the user on 2026-12-28): both items lie flat as in `Death`, and the arms rejoin the old movement by 41 (sword) and 45 (shield). Before, the sword pointed straight up and the shield stood 0.46 m deep in the floor.
- `CriticalVictim`, `GeronGrabVictim` and `FirstRemnantGrabVictim` still end on the old arms, so their arms turn in the fade into the new `GetUp_Back`.
- The user found the first version too slow, both the hit and the fall. Real gravity (0.0335 units per frame²) looks like floating, so he falls about four times as fast, the hit takes 2 frames, and he bounces three times. Keep that for other falls.
- In the air and in every bounce the centre of mass follows a parabola, not the hips. `knockdown.py` works that out, so change `flights` and the poses there and don't key the hips by hand.
- The left arm is held wide in the air, or the tower shield cuts through his body. Checked with the straight sword and kite shield (nothing touches) and the greatsword and tower shield (the shield brushes the helmet for 2 frames in each clip and the left thigh for 1 in the thrust).
- Exported with `GuardBreak` active and the `Head` location at 0. Only `GetUp_Back` differs from the export before it, and only Orin was built again.
- Backups: `Movements/Backups/Actions_before_knockdown_2026-12-28.blend` and `.fbx` (before both), `Actions_first_knockdown_2026-12-28.blend` (first version, with the old `GetUp_Back`) and `knockdown_first_version_2026-12-28.py`.

Nothing may be in his hands in `ReleaseEcho_Crush`, `ReleaseEcho_Pray` and `Death_Verdant`: hide the sword and the shield. In the game a clip's time is its frame / 30: the crush lands at 1.8 s, the prayer's echo fades from 2.8 to 3.47 s. `Player.releaseEcho()` plays the prayer within 5 m of a Reminiscence and the crush anywhere else, through `startMechanism()`: he can't move or be hurt, and the sword and shield are stowed. The orb, its range and the times are in `Game/entities/Player/EchoRelease.js`; change them there if a clip's timing changes. Consuming uses `ReleaseEcho_Crush` as well, as the user wants (2026-12-28): `Player.consumeEcho()` plays only its arms until 2.5 s, while the body, head and legs follow the walk, slowed like healing (`healSpeedMultiplier`), and the dust spreads out, circles him and spirals into his chest, which lasts a little longer than the clip (`CONSUME` and `SWIRL` in `EchoRelease.js`). `EpilogueScene.js` shows `Death_Verdant`; its rock leans back 20° and touches his backplate at 0.64 m, so fit the rock again if the pose changes. Exported on 2026-12-28 with `GuardBreak` active and the `Head` location at 0; the FBX from before is `Movements/Backups/Actions_before_release_echo_2026-12-28.fbx`. Backups: `Movements/Backups/Actions_before_release_echo_2026-12-28.blend` `Actions_after_release_echo_2026-12-28.blend` (death pose leaning too far) `Actions_upright_after_release_echo_2026-12-28.blend` (too upright) and `Actions_tilted_after_release_echo_2026-12-28.blend`.

Exported to `public/animations/Actions.fbx` and built into `Orin.glb` on 2026-12-27; the FBX from before is `Movements/Backups/Actions_before_polish_2026-12-27.fbx`. Bandit, Guard, Remnant and King share that FBX and still have the old three clips until they are built again. Geron was built again on 2026-12-29: only his `GetUp_Back` changed (the newer version, one arm lies differently), and it looks right on him.

### Straight sword (`Combat/Straightsword.blend`, `__Orin_Armature`)

The user asked (2026-12-27) to polish `SwordSeq1`, `SwordSeq2` and `SwordHeavy`, one and two handed: **keep the sword tip where it is**, smooth the stiffness, and give the legs real recovery steps. `Riposte` comes last. `SwordIdle`, `SwordIdle_2H` and `WeaponBlock` stay as they are.

**Source of truth:** `Movements/orin_anim/sword.py` (method), `sword_clips.py` (numbers per clip) and `original_sword.json` (the old poses, which every bake starts from). `sword.bake("SwordSeq1")` replaces the keys of one clip. The body is built twice: once with the old lean, then with the `lean` from `sword_clips.py`. Hips and feet are the same in both, and arms and sword move along with the shoulders. Backups: `Combat/Backups/Straightsword_before_polish_2026-12-27.blend`, `Straightsword_after_<clip>_2026-12-27.blend` (first version, too much lean) and `Straightsword_upright_after_<clip>_2026-12-27.blend`. The scripts of the first version are in `Movements/Backups/orin_anim_sword_before_upright_2026-12-27/`.

**Keep the torso upright** (user review, 2026-12-27: "body leaning too intensely", "unnatural"). The old clips, and my first polish of them, tipped the chest up to 45° sideways or forward. Now it is at most 18° forward in the light attacks, 21° in Heavy, and 6° sideways; `SwordIdle` stands at 5°. The user allowed the sword tip to move for this and approved the leg steps ("they're all great"), so don't change those.

| Clip | State | Notes |
| :--- | :--- | :--- |
| `SwordSeq1`, `SwordSeq1_2H` | Polished, approved by user and in the game (2026-12-27). | Front foot lands on 10. Recovery: left foot steps up on 28 to 39, right foot steps back on 39 to 49. Two-handed, his head leans away from the left arm in the wind-up and the hands are further out, because the forearm went through the helmet. |
| `SwordSeq2` | Polished, approved by user and in the game (2026-12-27) | Left foot stamps down on 9. Recovery: right foot 29 to 38, left foot 39 to 49. The blade went through the helmet on frames 1 to 7, so head and blade lean apart there. |
| `SwordSeq2_2H` | Polished, approved by user and in the game (2026-12-27). New ending approved, exported and built into Orin the same day (see below) | Steps back on 41 to 51 (left) and 49 to 57 (right). The blade drifts on a little instead of hanging still on 14 to 32. The elbows used to turn 100° in the last 5 frames, now it takes 20. Ends exactly on `SwordIdle_2H` 1. |
| `SwordHeavy`, `SwordHeavy_2H` | Faster version, approved by the user and in the game (2026-12-27), with the timing in `iron_shortsword.js` | `orin_anim/heavy.py`, 46 frames (was 56). Wind-up 1 to 9 (was 15), thrust 10 to 13 (was 17 to 22), front foot lands on 13. Recovery: left foot 23 to 32, right foot 31 to 43, at the old speed. Two-handed (second version): the user wants the right hand not to move from the one-handed clip and the left hand to follow it, untwisted. His arms are 1.26 units long, so it can't match exactly: the right hand is about 0.45 units (15 cm) off in the wind-up and 0.3 (10 cm) in the thrust, with the same blade direction. The body moves up behind the sword and the lunge goes 0.4 to 0.6 units further. The left hand holds the handle square and is turned the way its forearm comes in; the first version kept the old clip's grip and had the wrist folded 110° and the forearm rolled 170°. Check that roll, not only the bend. It starts and ends in the arms of `SwordIdle_2H`. |
| Heavies in the game | Done (2026-12-27) | Both heavies in `iron_shortsword.js`: the hit is 0.31 to 0.52 s (was 0.55 to 0.76), the lunge starts at 0.28 s and is shorter and faster over the same distance, and everything after the thrust comes 0.33 s earlier. Only Orin was built. `sword_knight.js` (Hollow Knight and the training boss, both on Orin's model) keeps its old times and slows the start of the clip with `windup`, so its thrust still lands at 0.55 s. |
| `Riposte` | Reworked, approved by the user and in the game (2026-12-27) | `orin_anim/riposte.py`, see below. |

- **`SwordSeq2_2H` ends with the edge up** (user, 2026-12-27): the flat of the blade faced up in the end pose. Only the end changes, by `orin_anim/cuts.py` on top of the approved clip: from 9 to 14 the sword keeps rolling about its own blade until the edge is upright and the right palm faces right, it stays like that until 36, and turns back until 46. Body, legs, head, blade direction and timing are the approved ones, and so are frames 1 to 9 and 46 to 60. The right arm follows. The right arm is a little too short for it, so both fists come up to 7 cm closer in the hold. The left hand doesn't turn.
  - **Rejected:** a version with both two-handed cuts narrow and vertical, Seq2 ending with the hands beside the helmet. The user wanted the approved cuts back and only the end of Seq2 changed. It is kept in `Straightsword_vertical_after_SwordSeq2_2H_2026-12-27.blend` and `Movements/Backups/cuts_vertical_version_2026-12-27.py`.
  - Backups in `Combat/Backups/`: `Straightsword_fast_second_version_after_SwordHeavy_2H_2026-12-27.blend` has the old ending, `Straightsword_edge_up_after_SwordSeq2_2H_2026-12-27.blend` this one.
- **Tip:** it moved with the shoulders, by up to about 1 unit (33 cm) in the cuts and 1.25 units after them. The reach in front of him during the hits hardly changed: `SwordHeavy` 2.26 m as before, `SwordHeavy_2H` 1.98 m (was 2.10), the others 1 to 7 cm less.
- **Arms after straightening the body:** the chest comes closer to the hands, so they went into it. `hand` in `sword_clips.py` moves the sword hand out on those frames.
- **Key the shoulder positions in every clip.** `SwordHeavy` had none, so the export gave it the ones left over from `SwordSeq2_2H`, and in the game both shoulders sit 0.39 and 0.59 units out of their sockets. The polished clip has them, and so does the reworked `Riposte`.
- **The back foot was 7 cm inside the floor** in every lunge. A heel-up foot has to turn on its ball, with the ankle raised.
- The feet do travel backward during the lunge (frames 6 to 14, or 15 to 23 for Heavy). The game moved him about 2.3 m forward then. Since 2026-12-27 the user wants 0.75 of that, and faster (`attackStepScale: 0.75`, `attackStepTime: 0.6` in `Game/config/player/config.json`, for all player attacks), so check the clips for sliding feet.

The six attacks were exported to `Straightsword.fbx` and built into `Orin.glb` on 2026-12-27; the FBX from before is `Combat/Backups/Straightsword_before_polish_2026-12-27.fbx`. `Riposte` followed later the same day, in its own export and Orin build.

**`Riposte`** (2026-12-27). The user wants the **original motion**, polished, with the sword pulled out "straight and not to the side". Two versions with a kick (left foot on the enemy's body) were made on request and then dropped ("not it still. Lets just revert to the first version, repolish that"), so don't bring the kick back. After the next review: "pull the sword out fast that he got knocked back a little, like a recoil", and then: "instead of making him 'jump', make him step backwards with his right leg first then the left one adjusts. His body will make the pull first, then his arms follow", and: "make the impale faster, currently it's like penetrating something soft and slowly". 125 frames as before, first and last frame are the old ones. The game's beats stay: the stab hurts at frame 17.5, the rip-out at 91.25 (14% and 73% of the clip), and that second hit throws the enemy back.

| Frames | What happens |
| :--- | :--- |
| 1 to 14 | Wind-up. The left foot steps forward while the sword arm stays coiled at the hip |
| 15 to 19 | One-handed stab: the tip moves about 1 unit per frame, touches the enemy just after 16, is through at 18 and stops dead on 19. The left foot lands on 17, the back foot follows and lands on 22 |
| 22 to 35 | The left hand joins on the grip |
| 36 to 47 | Both hands draw back a little (39), then shove the blade deeper on 40 to 43, with the enemy's rock at 43 |
| 58 to 82 | He strains against the stuck sword, hips low, the blade only gives a little |
| 82 to 89 | The body pulls first: hips and chest go back while the blade lags and the arms stretch. The right foot steps back 0.7 units and lands on 89 |
| 86 to 91 | The arms follow and rip the sword out, along its own line and always pointing forward (at most 14° yaw, it used to swing out to 75°). The tip leaves the enemy just before 90. The left hand lets go at 85 to 90 |
| 91 to 99 | The left foot lifts only now, steps back 1.05 units and lands on 99. The hips drift 0.13 units past the stance, which is what is left of the recoil |
| 99 to 125 | He settles into the original clip's last pose, a guard stance close to `SwordIdle` but not the same: the left hand is turned about 124° differently. The game's fade covers it, as before |

- **Changed from the original:** at most 18° lean forward in the pushes (was 38°) and 8° sideways (was 21°), 18° back in the rip, real steps instead of sliding feet, and the left arm comes down after the rip instead of hanging in the air.
- Backups in `Combat/Backups/`: `Straightsword_upright_after_SwordHeavy_2H_2026-12-27.blend` has the original clip, `Straightsword_after_Riposte_2026-12-27.blend` and `..._second_version_...` the two with the kick, `..._third_version_...` the one without the recoil, `..._fourth_version_...` the one that hops back, `..._fifth_version_...` the one with the slow stab, `..._sixth_version_...` this one. The scripts of the older versions are in `Movements/Backups/orin_anim_riposte_<first to fifth>_version_2026-12-27/`. `riposte.json` keeps the original poses.
- **The original's right forearm makes a full turn around its own axis** between frames 31 and 76 (the user saw it: "the forearm rotates 360 degrees"). At 8° per frame no speed check finds that. So add up the roll of both forearms over the whole clip; anything over 200° is a fault. Here the original poses from 32 to 76 are not used for the right arm any more. No other clip in `Straightsword.blend` has it.
- **What made the stab look soft:** the tip moved only 0.5 units per frame, slowed down over 4 frames instead of stopping, and slid 1 unit sideways inside the enemy. Now the arm stays coiled until 14, the blade always points through one entry point, and it stops within one frame.
- **A recoil that lifts both feet reads as a jump.** Check on every frame that at least one sole is on the floor, and let the second foot lift only after the first one has landed.
- **Two hands on the grip:** his arms are only 1.26 units long, so the hands stay close to the middle of the chest and the chest turns square to the enemy. The left hand is turned 65° around the handle, so its wrist comes from his left instead of from above.
- **Keep the arm slightly bent before a fast pull.** At full reach the elbow stays locked and then swings round by 48° in one frame.
- **Draw it with the armour on before fixing a shoulder gap.** The bare body shows a dark armhole behind the right shoulder, but the armour layer (`HandleWrapLayer`) covers it.
- **Backstabs play the same clip** at 1.35 m instead of 1.55 m (`offsetDist` in `PlayerCombat.startCritical()`). It fits at both distances.
- `GreatswordRiposte` is a separate clip in `Greatsword.fbx`. Since 2026-12-27 it's a copy of the polished `Riposte`, so a change to one has to be copied to the other.

### Greatsword (`Combat/Greatsword.blend`, `__Orin_Armature`)

**Source of truth:** `Movements/orin_anim/greatsword.py` (body-frame upright lean for 360° spins, `tip_pin` + floor-clearance clamp, post-lag cutting-edge alignment, exact 2-bone leg IK with `ball_pivot` ground-contact locking, `hand_follows_hips_xy`, `hand_chest` chest-local hand offset, `right_sh`/`left_sh` shoulder protraction, `left_grip` 2H hilt lock, `right_elbow`/`left_elbow` chest-local elbow poles, exact start/end settling, temporary `Greatsword.glb` preview attach/cleanup, and Pass-5 verifier with AABB + 3-ray majority-vote BVH overlap check), `greatsword_clips.py` (configs), and `original_greatsword.json` (all 10 original Actions snapshotted before polish). Action fingerprints: `greatsword_fingerprints_before.json`. Backups in `Combat/Backups/`: `Greatsword_before_polish_2026-12-27.blend`, `Greatsword_after_GreatswordSeq1_2026-12-27.blend` (v1), `Greatsword_after_GreatswordSeq2_2026-12-27.blend` (v1), `Greatsword_v2_after_GreatswordSeq2_2026-12-27.blend` (v2), `Greatsword_v3_after_GreatswordSeq2_2026-12-27.blend` (v3, Batch 1 approved), `Greatsword_after_GreatswordSeq1_2H_2026-12-27.blend`, `Greatsword_after_GreatswordSeq2_2H_2026-12-27.blend`.

| Clip | State | Notes |
| :--- | :--- | :--- |
| `GreatswordSeq1` | Polished (v2), **approved by user** and in the game (2026-12-27) | 1H overhead slam (`f1–53`, lunge `f6–14`, active `f7–12`, state end `f31`, exact end `GreatswordIdle f1`). Broad low heroic stance (`2.24 × 1.35 BU`, `hips Z = 1.21–1.31`: `RF (-0.68, -1.30)` flat, `LF` ankle `(+0.68, +0.94)` heel-up `28°`); body-leads-arm cascade (`lower_lead = 2.0`, `hand_lag` up to `2.0f` cleave / `3.2f` ground hoist). Upright torso (`LT max (14.5°, 2.5°)`, `UT max (21.0°, 4.0°)`, min fwd `3.0°`); `min_tip_z = 0.050 @ f17`; edge errs `f7=4.7°, f8=0.8°, f10=5.8°, f11=1.5°, f12=0.3°`; locked 2-step recovery (`LF f33–41`, `RF f42–50`, stand drifts `<= 0.0023`); wrists L `29.7°` / R `76.6° @ f14`, forearm roll L `2.9°` / R `-43.1°`, 0 IK warnings, 0 crossed/both-airborne/blade hits/overlaps, `f53 = GreatswordIdle f1` (`0.04°`). |
| `GreatswordSeq2` | Polished (v3), **approved by user** and in the game (2026-12-27) | 1H 360° left ground-drag spin into overhead slam (`f1–64`, lunge `f4–11`, active `f7–13`, overhead slam `f17–20`, state end `f46`). Pure single-pivot `LF` 360° spin — `LF` ball pinned at `(0.658, 0.552)` `f1–42` (zero lift/adjust at `f17–21`, `0.0000 BU` drift `f3–42`); `RF` continuously airborne `f4–19` (zero leg crossing) stomping at `(-0.68, -1.30)` on `f20` into `2.24 × 1.35`, `hips Z = 1.21–1.30`. Body-first → arm-follows (`lower_lead = 2.2`, `hand_lag = 1.8–1.9f` spin / `3.2f` hoist, `hand_follows_hips_xy = True`). Starts exact on `GreatswordSeq1 f31` (`0.04°`), ends exact on `GreatswordIdle f1` (`0.04°`). Upright centered spin (`UT max (20.5°, 4.5°)`); `min_tip_z = 0.055 @ f37`; edge errs `f8–20: 0.4°–8.1°` (`f7=19.5°` turn start); wrists L `29.7°` / R `85.0° @ f19`, 0 IK warnings, 0 crossed/both-airborne/blade hits/overlaps; 2-step recovery `LF f43–51`, `RF f52–61` (`drifts <= 0.0022`). |
| `GreatswordSeq1_2H` | Polished & wind-up refined, **approved by user** and in the game (2026-12-27) | R→L forehand, palm up. The user wanted the tip in the starting stance more to the back, not to the side: it now points 28° off straight back (17° at `f4`; it was 59°, drifting to the side). Only the sword and both arms on `f1–8` changed (`greatsword_cuts.py`, `BACK`); from `f9` on it's the earlier cut (`f60 = GreatswordIdle_2H f1`). Edge errs `f7=6°, f8=3°, f9=9°`, wrists L `85° @ f7` / R `82° @ f40`, no blade hits, no IK warnings. |
| `GreatswordSeq2_2H` | Reworked (`FLIP`), **approved by user** and in the game (2026-12-27) | L→R backhand, palm down (`f1–60`, active `f7–14`). `greatsword_cuts.py` (`FLIP`) makes the sword's path and both arms, see below. Starts exactly on `GreatswordSeq1_2H f31`, feet included, and ends on `GreatswordIdle_2H f1`. Edge errs `f7–10: 7–9°`, palm `-0.92..-0.95`, wrists L `46° @ f7` / R `78° @ f1`, largest turn `64°/f`, arms at least 0.30 apart, forearm mesh overlap up to `0.24 @ f10`, no blade hits, no sliding feet, no IK warnings. |
| `SwordHeavy` (`GreatswordHeavy`) | Polished and baked in, **approved by user** and in the game (2026-12-27) | 1H heavy thrust (`f1–56`, lunge `f16–26`, active `f18–25`, state end `f41`, `orin_anim/greatsword_heavy.py`). Referenced from Straightsword `heavy.py` (`46f`: wind-up `8f`, thrust `4f`) but slower & heavier for the 2.1 m greatsword: **16f wind-up (`f1–17`)** unseating the blade cleanly over the top off his right shoulder into a deep hip coil (`yaw = 0°`), **7f straight thrust (`f17–24`, peak `0.84 BU/f` vs Straightsword `1.60 BU/f`, `tip.y = -8.52`, `yaw = -0.1°..+3.5°`, `up = +2.9°..+5.8°`)**, heavy moving hold (`f24–32`), lifted 2-step recovery (`LF f33–42`, `RF f43–53`) back onto right shoulder. Broad low heroic stance `2.16 × 1.31 BU`, `hips Z = 1.26–1.29`, upright torso (`LT (14.5°, 3.0°)`, `UT (21.0°, 4.0°)`), dynamic off-hand counterweight; wrists L `30.9°` / R `77.9°`, forearm roll L `16.3°` / R `86.5°`, max turn `32.6°/f`, 0 IK warnings, 0 overlaps, 0 blade hits, `min_tip_z = 2.203`, `f1 = f56 = GreatswordIdle f1` (`0.04°`). |
| `SwordHeavy_2H` (`GreatswordHeavy_2H`) | Polished and baked in, **approved by user** and in the game (2026-12-27) | 2H heavy thrust (`f1–56`, lunge `f16–26`, active `f18–25`, state end `f41`, `orin_anim/greatsword_heavy.py`). Mirrors `heavy.py`'s 2H structure on our slower 1H Greatsword heavy clock (`16f` wind-up, `7f` thrust, peak `0.68 BU/f` vs Straightsword `1.31 BU/f`, `tip.y = -8.74`, `yaw = -0.1°..+3.6°`): deeper right coil (`-78°`), squared chest (`0°`) in thrust, shifted broad heroic lunge `2.15 × 1.28 BU`, `hips Z = 1.25–1.27`, upright (`UT (20.0°, 2.0°)`), `LeftHand` spaced `0.50–0.54 BU` on lower `Greatsword.glb` hilt solved via closed-form 2-bone elbow-to-grip `(l1, l2 + FIST.y)` (eliminates fixed-point wrist oscillation & elbow flips). Wrists L `84.9°` / R `80.0°`, forearm roll L `37.0°` / R `-34.5°`, max turn `36.8°/f`, 0 IK warnings, 0 helmet/blade hits, `LeftHand->RightLowerArm 0.027`, `LeftHand->UpperTorso 0.158`, `LeftLowerArm->UpperTorso 0.238 @ f13`, `f1 = f56 = GreatswordIdle_2H f1` (`0.04°`). |
| `Riposte` (`GreatswordRiposte`) | Copied from polished `Straightsword.blend`, **approved by user** and in the game (2026-12-27) | `f1–125` (79 fcurves, 9509 kps, `use_fake_user = True`). Verified with `Greatsword.glb`: impale beat at `14%` (`f17.5`), straight pull-out beat at `73%` (`f91.25`), `min_tip_z = 1.11 BU`, `0` blade hits, `0` crossed/both-airborne/toe-up/static/quat-flip frames. |

Backups for Batch 3 in `Combat/Backups/`: `Greatsword_before_heavy_riposte_2026-12-27.blend`, `Greatsword_after_SwordHeavy_2H_2026-12-27.blend`, `Greatsword_after_Riposte_2026-12-27.blend`. Fingerprints: `greatsword_fingerprints_pre_batch3.json`. All 3 untreated clips (`GreatswordIdle`, `GreatswordIdle_2H`, `WeaponBlock`) and all 4 approved combo clips (`GreatswordSeq1`, `GreatswordSeq2`, `GreatswordSeq1_2H`, `GreatswordSeq2_2H`) verified bit-identical.

- **Note on open-bottom helmet BVH check:** `Accessory (Knight Helmet).MeshPart` has an open neck hole at the bottom, so a single upward raycast in `_inside()` gives false-positive "inside" detections for hands/forearms well below the helmet. `greatsword.py`'s `_depth()` now rejects non-overlapping AABBs, requires `BVHTree.overlap()`, and uses a 3-ray majority vote in `_inside()`.
- **`GreatswordSeq2_2H` flips the sword first** (user, 2026-12-27: the hands were twisting and spinning; it's an off hand swing with the right palm down). What was wrong: `Seq1_2H` ends palm up, but the clip started palm down, the right forearm was rolled 150 to 178° around itself, and the way back to the idle rolled the sword almost a full turn the long way round.
  - `f1–6`: the tip goes up and over while the right forearm turns palm up → neutral → palm down, into a wind-up behind his left shoulder. `f7–13`: nearly level cut to his right, the point slightly up at the end. `f32–60`: the blade rises in front of him, then settles on the right shoulder.
  - The right forearm must turn through neutral (`PALM`). Left alone, the solver takes the other elbow side and then has to spin the forearm on the way back.
  - Palm down with two hands needs the grip out to his right and the finish level: a finish pointing down raises the pommel, and the left forearm hits the right elbow.
  - Backups in `Combat/Backups/`: `Greatsword_after_GreatswordSeq2_2H_2026-12-27.blend` has the old pair, `Greatsword_flip_after_GreatswordSeq2_2H_2026-12-27.blend` the new one. Old scripts: `Movements/Backups/greatsword_before_flip_2026-12-27.py` and `greatsword_clips_before_flip_2026-12-27.py`.

---

## 6. What we learned

### Two-handed sweeps

- **Keep the same grip through a whole combo.** `Combo3Seq2` used to turn the palm down in the wind-up. That crosses the arms, so either the hands overlapped or the blade tilted. Staying palm up, as `Combo3Seq1` ends, solved both. The timing sheet says left to right is palm down; that no longer applies to this clip. `ChargedPair` is the exception: the user asked for the palm down in its second swing.
- **The chest leads the blade by about 20°, not 40°.** When it runs further ahead, the arm that reaches across is pushed into the body or through the other arm. The hips can lead much more; the twist between hips and chest reaches about 65°.
- **A palm-down cut from left to right needs the right shoulder forward.** The user confirmed that **all left-to-right sweeps should have the palm facing down** (`roll ≈ -180°`). The knuckles point along the cut, so the forearm has to point along it too, or the wrist breaks (it reached 152° in `ChargedPair`). Verified clean recipe (used in `StanceLeap` v2 for `0°–5°` edge error, `80°` max wrists, `≤ 0.06` arm overlaps, and zero armhole gap): let the hips lead by ~20–30°, turn `chest` together with the blade (`chest_yaw ≈ sw_yaw + 8°`, `chest_roll ≈ +22°..+24°`), place `rhl.right ≈ 0.62` (`rhl.forward ≈ 1.50`, `lslide ≈ -0.61`, `lsh ≈ (-0.20, 0.50, -0.14)`), and drive `elbow_paths` with `RightElbow` high/forward `(0.05, 1.50, -0.90)` and `LeftElbow` at `(-0.55, 0.65, -0.95)`. On palm-up turnover back into a right-side guard, match the exact baked target elbows at the join frame so `joins` adds zero blend offset.
- **Fix the cause, not the hands.** Moving the hands alone never solved an overlap. The chest timing or the grip did.

### Arms

- **When a hand lets go of the sword, turn the joints instead of moving the hand along a path.** A path bent the wrist by up to 168°. Shoulder first, then the forearm, then the hand, one frame apart.
- Too many keys on the arms make them jitter. Few keys and smooth elbow paths look better.
- Check the forearm's roll on every frame. It can flip the long way round while the hand looks fine.
- Raising the right arm high and forward opens the coat's armhole, which shows as a dark gap at the shoulder.
- **Aim an arm above the shoulder by direction**, with `oneshot.aimed()` in `orin_anim/`. `ua_pitch` and `ua_abduct` mix up there: 100 and 72 leaves the arm level instead of raised. Keep the elbow nearly straight, or the shield passes in front of the visor and touches the helmet.
- **Check the speed on every frame, not only the poses.** The snap in `GuardBreak` was a drop from 25° to 7° per frame between two good poses. A loose limb slows down over 8 to 10 frames, and the shoulder, elbow and wrist don't stop together. `oneshot.soften()` evens out the speed after the keys are placed.

### Legs

- **Key planted feet at both ends of the hold.** `lf`, `lfr`, `rf` and `rfr` slide slowly toward the next key if the hold has no key at its end. The per-frame check doesn't see that, so also compare the foot at the first and last frame of every stand.
- **Arms that cross:** the solver's own left grip (`lfree` 0) turns the wrist away from the shoulder, so it can't come over the top. Use `lock_left`: a fixed angle on the hilt (about `-40°` against the right hand). When the sword turns over, the arms then uncross by themselves.
- Measure contact with the **helmet** mesh, not the head inside it. A small head tilt away from the hilt makes the room.
- A foot that is on the floor may not slide. If he has to travel, lift the foot and give it a real step.
- When you make a stance narrower, change both feet and lift the hips a little, or the knees look cramped.

### Walking and running

- **Time the arms to the legs, not to the landing.** In a run with both feet off the floor, the legs are furthest apart well before the foot lands. The rejected clips timed the arms to the landing, so they came 5 to 7 frames late and swung with the leg on their own side. The arms should trail the legs by less than one frame. `verify.py` prints this as "Arms vs legs" and lists the frames where an arm and a leg on the same side are both in front. That list must be empty.
- **Good numbers can still look wrong.** The rejected clips passed every check on foot speed, floor contact, wrists and the loop. Look at stills with the left and right limbs in different colours.
- **Take the arms from the original clips** and retime them. Made-up angles gave elbows that hardly bent.
- **The boots are long and stiff** (the toe is 0.73 in front of the ankle). Lift the foot off the floor at about 30°. More than that pushes the ankle up too early. On the way forward, the toes have to flex up to clear the floor.
- **Slower steps need longer steps or a lower speed.** His legs are only 0.6 m long, so in a walk a foot can stay on the floor for about 2.25 units of travel, and 1.55 m/s already looks rushed. For a calm walk, lower `walkSpeed`. A jog can also stay in the air longer, but then lower the hips and the bounce, or he leaps.
- **Keep the pushing foot on the floor in a turn.** The user noticed at once when the right foot of `SprintPivot` hung in the air.
- **Check the arms with real weapons in the hands.** The straight sword (right hand) and the shields (left hand) follow the arm swing of `Jog` and `Sprint`; the greatsword has its own carry pose. A forearm that points up at the front of the swing tips the blade back into his face. Load the item models with their `attachConfig` (one unit is 3.07 Blender units), add the arm offset from `updateSwordCarryPose()`, and measure the distance to the helmet in every frame.
- **All loops start on the left foot's landing**, like the original clips. `SprintPivot` hands over to `Sprint` 1, so a different start swaps the legs in the blend.

### Falls

- **The hips never rise in a fall**, and they reach the floor before the body-drop sound does. The old `Death` floated up by 0.34 units and landed 7 frames late.
- **Break the fall into landings:** seat, back, then arms and head, one or two frames apart. One tilt from the ankles looks like a plank.
- **Drop the arms about the spine.** For an arm that slaps down beside the body, start from the pose on the floor and lift it about the spine (`oneshot.lifted()`). Swinging it with `ua_pitch` turns the shield on its edge and pushes it 0.7 units through the floor.
- **Check the weapons on the floor**, not only the body. In the old clip the shield stood 1.4 units deep in the floor and the sword pointed straight up.

### Holds and thrusts

- **A brace or a hold doesn't bob.** The user noticed the hips rising, sinking and rising again by 0.05 during the chop's brace. Let a held pose drift slowly in one direction instead.
- **Dark patches on the right shoulder come from the elbow, not the shoulder.** In an extended thrust they disappear with the elbow out to the side (`relbow (0.70, -0.25, -0.65)`, listed in the `elbows` setting). Then turn the grip (`sw` roll about -30) until the wrist is straight again.
- **Two hands lifting something heavy:** keep the edges vertical (roll `-90`) and the hands lower than feels natural: the grip `0.4` above the hips when he loads, about `1.4` when he holds, with the right shoulder forward. The right wrist stays under `82°`. An earlier note here said to roll the grip to `-33`; that tilts the blade, which the user rejected.
- **A one-handed guard at shoulder height with the blade level:** elbow high and back (`relbow (0.28, -0.42, 0.86)`), hand below it, roll about `-103`. The wrist stays under 40°.
- **Paired clips:** check them together. Build the pair from a scratch copy (`REMNANT_PAIRED` sets where `grab_victim.py` saves) and measure how far the player drifts from the start and whether they touch the boss. A flatter blade (about 55° up) keeps the player's head off his helmet and the body near the start. On an upright blade the body has to lie over it (`body_pitch` about 55°), and it hangs closer to the boss. If the player drifts back toward the boss, slide them up the blade (`slide` in `grab_victim.py`); the grab's blast shoves them up by almost one unit and they sink back.
- **Geron's grab is shared with the King.** The King holds his sword in the right hand, so the left hand does the grabbing and must never go back to the weapon in these clips. Check them on the King's model too (same skeleton).
- **Real sizes for pairs:** Geron 0.4686 m per unit, the King and the First Remnant 0.54, Orin 0.3256. Beside Geron, Orin has scale 0.695 and stands 2.881 units (1.35 m) away. `geron_anim/grab_victim.py` uses these (`GERON_PAIRED` sets where it saves, `BOSS_M` and `DISTANCE` fit it to another boss).
- **A high guard with the point forward** (hands beside the helmet, blade level) only works with the knuckles up, roll `+90`. A thrust needs `-90`. From the idle grip, take the blade up and over his head from his left side (`sw` yaw `182 → 5`, roll about `97 → 90`), so the hand turns inwards. Going round his right side turns it outwards, which the user rejected. The turn on to the thrust continues the same way, through palm down (`90 → 180 → 273`), in the fast frames where the arms straighten. A low guard at the hip keeps the idle grip.
- **Measure how far the hand is twisted against the forearm, not only the wrist bend.** The rejected version had good wrists (under 82°) but a twist of 172°. Keep it under about 90°, and look at which way it turns.
- **A join in the middle of a clip can be off in the arm rolls only.** `smooth_rolls` lags a few frames after a fast turn, so elbows and hands match but a forearm is rolled by 13°. Compare the rotations of every bone, and use the `landing` setting to fix it.

### Known bug

`plan_elbows()` in `solver.py` mixes up left and right in its `across` value, so it pulls the elbows inward. It was left alone, because fixing it changes other clips when they are baked again. The polished `Combo3Seq2` sets its elbows directly and isn't affected.

---

## 7. Checks before showing a clip

| Check | Target |
| :--- | :--- |
| Edge off the direction of the cut, in the fast and hit frames | Under 10° |
| Hand in hand | Up to about 0.12 (the gloves touch) |
| Hand or forearm in the other arm | Under 0.10 |
| Hand in the body | Under 0.15 |
| Wrist bend | Best under 65°, up to about 85° on the fastest frames |
| A planted foot | Moves less than 0.05 per frame, and 0 in total over a stand, sole at z 0. Up to 0.1 is fine on the one frame where it lands or lifts |
| Matching poses (section 4) | 0.1° or less |
| Blade | Doesn't pass through the body, the helmet or the floor |
| Hit frames | Inside `activeStart` to `activeEnd` in the moveset |

Numbers don't replace looking. Look at stills from the front, from the side and from behind (the player's view), at the wind-up, the hit and the recovery. The overlaps, the tilted blade and the armhole gap were all visible in stills.

This script measures the first six. It changes nothing in the file, and puts the clip and frame you had back at the end.

```python
import bpy, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

CLIP, CUT_FRAMES = "FirstRemnantCombo3Seq2", range(17, 28)  # the clip, and the frames of its cut
ARM_PAIRS = [("LeftHand", "RightHand"), ("LeftHand", "RightLowerArm"), ("LeftLowerArm", "RightHand"), ("LeftLowerArm", "RightLowerArm"),
             ("LeftHand", "RightUpperArm"), ("RightHand", "LeftUpperArm"), ("LeftHand", "UpperTorso"), ("RightHand", "UpperTorso")]
MATCHES = [("FirstRemnantCombo3Seq1", 34, "FirstRemnantCombo3Seq2", 0), ("FirstRemnantCombo3Seq2", 70, "FirstRemnantIdle", 0)]

scene, arm = bpy.context.scene, bpy.data.objects["__Orin_Armature"]
before = (arm.animation_data.action, scene.frame_current)
bone = lambda n: arm.matrix_world @ arm.pose.bones[n].matrix


def use(clip):
    arm.animation_data.action = bpy.data.actions[clip]
    arm.animation_data.action_slot = arm.animation_data.action.slots[0]


def mesh(n):
    o = bpy.data.objects[f"Orin.model/{n}.MeshPart"].evaluated_get(bpy.context.evaluated_depsgraph_get())
    points = [o.matrix_world @ v.co for v in o.data.vertices]
    return points, BVHTree.FromPolygons(points, [tuple(p.vertices) for p in o.data.polygons])


def inside(tree, p):  # a ray from inside a closed mesh leaves through an odd number of faces
    count, way = 0, Vector((0.31, 0.22, 0.93)).normalized()
    while count < 20:
        hit = tree.ray_cast(p, way)[0]
        if hit is None:
            break
        count, p = count + 1, hit + way * 1e-4
    return count % 2 == 1


def depth(a, b):
    deepest = 0.0
    for points, tree in ((a[0], b[1]), (b[0], a[1])):
        for p in points[::max(1, len(points) // 400)]:
            near, normal, _, far = tree.find_nearest(p, 0.6)
            if near and far > deepest and (p - near).dot(normal) < 0 and inside(tree, p):
                deepest = far
    return deepest


use(CLIP)
print("EDGE: frame, degrees off the cut")
for f in CUT_FRAMES:
    ends = []
    for t in (f - 0.5, f + 0.5):
        scene.frame_set(math.floor(t), subframe=t % 1)
        ends.append(bone("RightHand") @ Vector((0, 0.45, -4)))
    scene.frame_set(f)
    hand, move = bone("RightHand").to_3x3().normalized(), ends[1] - ends[0]
    move -= hand.col[2] * move.dot(hand.col[2])
    if move.length > 0.5:  # slower than this, the blade isn't cutting
        off = math.degrees(move.angle(hand.col[1]))
        print("  ", f, round(min(off, 180 - off)))

deep, bend, slides, last = {}, {"Left": (0, 0), "Right": (0, 0)}, [], None
for f in range(int(bpy.data.actions[CLIP].frame_range[1]) + 1):
    scene.frame_set(f)
    parts = {n: mesh(n) for n in {n for pair in ARM_PAIRS for n in pair} | {"LeftFoot", "RightFoot"}}
    for a, b in ARM_PAIRS:
        deep[a, b] = max(deep.get((a, b), (0, 0)), (round(depth(parts[a], parts[b]), 2), f))
    now = {}
    for side in bend:
        lower, hand = (bone(side + n).to_3x3().col[1] for n in ("LowerArm", "Hand"))
        bend[side] = max(bend[side], (round(math.degrees(lower.angle(hand))), f))
        now[side] = (bone(side + "Foot").translation.to_2d(), min(p.z for p in parts[side + "Foot"][0]))
        if last and now[side][1] < 0.02 and (now[side][0] - last[side][0]).length > 0.05:
            slides.append((f, side, round((now[side][0] - last[side][0]).length, 2)))
    last = now
print("OVERLAP: deepest, at frame")
for (a, b), worst in deep.items():
    print("  ", a, "in", b, *worst)
print("WRIST BEND: degrees, at frame", bend)
print("FOOT ON THE FLOOR MOVES:", slides or "no")

for a, fa, b, fb in MATCHES:
    poses = []
    for clip, f in ((a, fa), (b, fb)):
        use(clip)
        scene.frame_set(f)
        poses.append({p.name: bone(p.name).to_quaternion() for p in arm.pose.bones})
    gap = max(math.degrees(2 * math.acos(min(1.0, abs(poses[0][n].dot(poses[1][n]))))) for n in poses[0])
    print("MATCH", a, fa, "=", b, fb, "off by", round(gap, 1))

arm.animation_data.action = before[0]
if before[0]:
    arm.animation_data.action_slot = before[0].slots[0]
scene.frame_set(before[1])
```

**In Blender through MCP:** a call that takes longer than about 100 seconds loses its connection. Split long work into smaller calls, or run it on a saved copy in a separate Blender without a window (`blender -b file.blend --factory-startup --python script.py`).
